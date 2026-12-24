"""Who made this and which version it is. Written down once, in static/about.js, where the page reads it too."""
from __future__ import annotations

import base64
import hashlib
import html
import os
import re
from functools import lru_cache

from .config import ROOT

ABOUT = dict(re.findall(r"^  (\w+): '([^']*)',$", (ROOT / "static/about.js").read_text("utf-8"), re.M))
VERSION = ABOUT["version"]
# What stands on cards and pictures, without https://. Empty: the address of the repository.
ADDRESS = re.sub(r"^https?://|/+$", "", os.environ.get("FORGE_ADDRESS", "").strip())[:80]

PREVIEW = "static/ui/preview.jpg"                                # its address carries a sum of it: another picture has another address, so nobody on the way shows the old one


@lru_cache(maxsize=4)
def _page(stamp: tuple, site: str, state: str, own_key: bool) -> str:
    text = (ROOT / "static/index.html").read_text("utf-8")
    if not own_key: text = re.sub(r"[ \t]*<!-- own key -->.*?<!-- /own key -->\n?", "", text, flags=re.S).replace("<html ", "<html data-hosted ", 1)
    if state: text = text.replace('"/static/', f'"/static/{state}/')
    return text.replace('name="forge-address" content=""', f'name="forge-address" content="{html.escape(ADDRESS, quote=True)}"').replace("http://127.0.0.1:8050/static/ui/preview.jpg", f"{site}/static/ui/preview.jpg?v={hashlib.sha256((ROOT / PREVIEW).read_bytes()).hexdigest()[:12]}").replace("http://127.0.0.1:8050/", f"{site}/")


@lru_cache(maxsize=4)
def policy(page: str, robot_check: bool = False) -> str:
    """What the page may load and run: its own files, the two short scripts written in it (known by their hashes) and, on the hosted site, the robot check.
    A creature file or a sentence that managed to bring a script along would find it refused by the browser."""
    own = " ".join(f"'sha256-{base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()}'" for s in re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", page, flags=re.S))
    check = "https://challenges.cloudflare.com" if robot_check else ""; frames = check or "'none'"
    return (f"default-src 'self'; script-src 'self' 'wasm-unsafe-eval' {own} {check}; frame-src {frames}; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; "
            "connect-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")


def page(site: str, state: str = "", own_key: bool = True) -> str:
    """The page with the address of this site in it: the preview of a link needs the whole address of its picture. `state` is the version of its files on a
    public site (assets.py). Without `own_key` nothing in it takes a key or speaks of one: the hosted site never sends that part."""
    return _page(tuple((ROOT / f).stat().st_mtime_ns for f in ("static/index.html", PREVIEW)), html.escape(site, quote=True), state, own_key)
