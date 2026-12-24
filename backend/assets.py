"""The files of the page: compressed once, kept in memory, and asked again only when they have changed.

On a public site every state of the files has an address of its own, /static/v-<sum of all files>/…, and the page names only that one. What a browser or
Cloudflare keeps can then never be taken for a file of another version. Files of a version that is gone are refused, not replaced by newer ones."""
from __future__ import annotations

import gzip
import hashlib
import os
import zlib
from pathlib import Path

from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse, Response
from starlette.staticfiles import StaticFiles

SMALLER = {".js", ".css", ".html", ".json", ".svg", ".glb", ".bin", ".wasm", ".txt"}      # pictures, sound and fonts are compressed already
OUTSIDE = {"ui/preview.jpg"}                                    # asked for by other sites that show a link to this one, also long after an update; about.py adds a sum of the picture
UPDATED = "Creature Forge was just updated. Reload the page to go on. Your creatures are kept."
LIMIT = 64 * 1024 * 1024
_packed: dict[str, tuple[str, bytes]] = {}


def pack(path: str, stamp: str) -> bytes:
    """The file in gzip, from memory when it has not changed since."""
    if (hit := _packed.get(path)) and hit[0] == stamp: return hit[1]
    body = gzip.compress(Path(path).read_bytes(), 6, mtime=0)
    if sum(len(b) for _, b in _packed.values()) + len(body) > LIMIT: _packed.clear()
    _packed[path] = (stamp, body); return body


class Smaller:
    """The answers of the server, compressed piece by piece: what Jev decided still arrives the moment it is decided."""
    def __init__(self, app): self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not (scope["path"] == "/" or scope["path"].startswith("/api/")) or "gzip" not in Headers(scope=scope).get("accept-encoding", ""): return await self.app(scope, receive, send)
        packer = start = None

        async def smaller(message):
            nonlocal packer, start
            if message["type"] == "http.response.start": start = message; return
            if message["type"] != "http.response.body": return await send(message)
            body, more = message.get("body", b""), message.get("more_body", False)
            if start:
                heads = MutableHeaders(raw=start["headers"] if isinstance(start.get("headers"), list) else list(start.get("headers", [])))
                if (more or len(body) > 1000) and "content-encoding" not in heads:
                    packer = zlib.compressobj(6, zlib.DEFLATED, 31); heads["Content-Encoding"] = "gzip"; heads.add_vary_header("Accept-Encoding")
                    if "content-length" in heads: del heads["content-length"]
                first, start = {**start, "headers": heads.raw}, None; await send(first)
            if packer: body = (packer.compress(body) + packer.flush(zlib.Z_SYNC_FLUSH) if body else b"") if more else packer.compress(body) + packer.flush()
            if body or not more: await send({"type": "http.response.body", "body": body, "more_body": more})
        await self.app(scope, receive, smaller)


def state_of(folder: Path) -> str:
    """One name for all files as they are now. Another byte in one of them, another name."""
    whole = hashlib.sha256()
    for f in sorted(p for p in folder.rglob("*") if p.is_file()): whole.update(f"{f.relative_to(folder).as_posix()}\0{f.stat().st_size}\0".encode()); whole.update(f.read_bytes())
    return f"v-{whole.hexdigest()[:12]}"


class Assets(StaticFiles):
    def __init__(self, *, public: bool = False, **rest): super().__init__(**rest); self.state = state_of(Path(rest["directory"])) if public else ""

    async def get_response(self, path: str, scope):
        keep = "no-cache"
        if self.state:
            state, _, inside = path.replace(os.sep, "/").partition("/")
            if state == self.state and inside != "index.html": path, keep = inside, "public, max-age=31536000, immutable"
            elif path.replace(os.sep, "/") in OUTSIDE: keep = "public, max-age=86400"
            else: return JSONResponse({"detail": UPDATED, "code": "updated"}, status_code=410, headers={"Cache-Control": "no-store"})
        reply = await super().get_response(path, scope); file = getattr(reply, "path", None); asked = Headers(scope=scope)
        if file and reply.status_code == 200 and Path(file).suffix in SMALLER and "gzip" in asked.get("accept-encoding", "") and "range" not in asked:
            seen = os.stat(file); stamp = f'"{seen.st_mtime_ns:x}-{seen.st_size:x}-g"'; heads = {"ETag": stamp, "Cache-Control": keep, "Vary": "Accept-Encoding"}
            if stamp in asked.get("if-none-match", ""): return Response(status_code=304, headers=heads)
            body = await run_in_threadpool(pack, str(file), stamp)
            if len(body) < seen.st_size * .95: return Response(b"" if scope["method"] == "HEAD" else body, media_type=reply.media_type, headers={**heads, "Content-Encoding": "gzip", "Content-Length": str(len(body))})
        reply.headers["Cache-Control"] = keep; return reply
