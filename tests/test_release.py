"""The version, the names and the promises of SECURITY.md. No network."""
import asyncio
import json
import logging
import os
import re
import socket
import subprocess
import sys
import time
import tomllib
from pathlib import Path

import httpx
import pytest

import backend.app as server
from backend import about, config, quiet, visitors

ROOT = Path(__file__).resolve().parents[1]
OWN = {"x-creature-forge": "1"}


def call(method, path, *, app=None, **rest):
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app or server.app, raise_app_exceptions=False)) as c: return await c.request(method, "http://localhost" + path, **rest)
    return asyncio.run(run())


def saved() -> dict:
    return json.loads(next((ROOT / "tests/fixtures/older/ready").glob("glassdeer.json")).read_text())


def test_one_version_everywhere():
    package, lock, project = json.loads((ROOT / "package.json").read_text()), json.loads((ROOT / "package-lock.json").read_text()), tomllib.loads((ROOT / "pyproject.toml").read_text())["project"]
    assert {about.VERSION, server.app.version, package["version"], lock["version"], lock["packages"][""]["version"], project["version"]} == {"2.0.0"}
    assert package["repository"]["url"] == about.ABOUT["repo"] + ".git" and project["urls"]["Repository"] == about.ABOUT["repo"] and f"Version {about.VERSION}, by [Amine-LG]" in (ROOT / "README.md").read_text()


def test_the_product_has_one_name():
    kept = [p for p in ROOT.rglob("*") if p.suffix in {".py", ".js", ".mjs", ".md", ".html", ".toml", ".json", ".sh", ".bat", ".command", ".yaml"} and not set(p.relative_to(ROOT).parts) & {"node_modules", ".venv", ".git", "artifacts", ".tools", "vendor"} and p != Path(__file__).resolve()]
    assert [str(p) for p in kept if "Jev Creature Forge" in p.read_text("utf-8", "replace")] == [] and len(kept) > 100


def test_licences_travel_with_the_container():
    licence, notice, packed, allowed = ((ROOT / f).read_text() for f in ("LICENSE", "NOTICE", "Dockerfile", ".dockerignore"))
    assert "Copyright (c) 2026 Amine-LG and contributors" in licence and "COPY LICENSE NOTICE ASSETS.md" in packed and all(f"!{f}" in allowed for f in ("LICENSE", "NOTICE", "ASSETS.md"))
    for source in json.loads((ROOT / "static/assets3d/credits.json").read_text())["sources"].values():
        if source["licence"].startswith("CC BY"): assert source["author"] in notice and source["title"] in notice


def test_the_image_gets_the_versions_that_were_tested():
    """Three packages are named, sixteen more come along with them. Unheld, an image built tomorrow has others inside than the one that was tested."""
    from importlib.metadata import requires
    plain, held = (lambda name: re.split(r"[^\w.-]", name)[0].lower().replace("_", "-")), {}
    for f in ("requirements.txt", "constraints.txt"): held.update(line.split("==") for line in (ROOT / f).read_text().splitlines() if "==" in line and not line.startswith("#"))
    found, todo = set(), [plain(line) for line in (ROOT / "requirements.txt").read_text().splitlines()]
    while todo:
        if (name := todo.pop()) not in found: found.add(name); todo += [plain(r) for r in requires(name) or [] if "extra ==" not in r and "emscripten' and" not in r and '"emscripten"' not in r and "== 'emscripten'" not in r and 'python_version < "3.11"' not in r]
    assert set(held) == found
    assert "-c constraints.txt" in (ROOT / "Dockerfile").read_text() and "!constraints.txt" in (ROOT / ".dockerignore").read_text()


def test_another_picture_for_shared_links_has_another_address(monkeypatch, tmp_path):
    """Cloudflare and the networks keep a picture for a day and longer: under the same address they would go on showing the old one."""
    shown = lambda: re.search(r'og:image" content="([^"]+)"', about.page("https://x.example", "v-1", False))[1]
    for f in ("static/index.html", about.PREVIEW): (tmp_path / f).parent.mkdir(parents=True, exist_ok=True); (tmp_path / f).write_bytes((ROOT / f).read_bytes())
    now = shown(); assert re.fullmatch(r"https://x\.example/static/ui/preview\.jpg\?v=[0-9a-f]{12}", now)
    monkeypatch.setattr(about, "ROOT", tmp_path); assert shown() == now                                 # the same picture, the same address
    (tmp_path / about.PREVIEW).write_bytes(b"another picture"); os.utime(tmp_path / about.PREVIEW, (1, 1)); assert shown() != now


def test_the_page_names_its_own_address(monkeypatch):
    monkeypatch.setattr(about, "ADDRESS", 'creatures.example"><script>'); about._page.cache_clear()
    text = call("GET", "/").text; about._page.cache_clear()
    assert 'name="forge-address" content="creatures.example&quot;&gt;&lt;script&gt;"' in text and '<meta property="og:image" content="http://localhost/static/ui/preview.jpg?v=' in text
    assert 'href="/static/ui/icon.svg"' in text and all((ROOT / "static/ui" / f).is_file() for f in ("icon.svg", "icon-180.png", "preview.jpg"))
    monkeypatch.setattr(about, "ADDRESS", ""); about._page.cache_clear(); assert 'name="forge-address" content=""' in call("GET", "/").text; about._page.cache_clear()


def test_the_page_and_the_server_allow_the_same_length(monkeypatch):
    longest = int(re.search(r"new: \{.*?max: (\d+)", (ROOT / "static/ui/ask.js").read_text()).group(1)); assert longest == 1000
    assert server.GenerateRequest(prompt="x" * longest)
    with pytest.raises(ValueError): server.GenerateRequest(prompt="x" * (longest + 1))
    assert call("POST", "/api/generate", json={"prompt": "x" * 1001}, headers=OWN).status_code == 422
    assert server.EditRequest(prompt="x" * 1000, instruction="make it red", genome=saved()["genome"]), "older creatures with longer words can still be changed"


def test_answers_are_compressed_and_still_come_one_by_one(monkeypatch):
    async def generate(prompt):
        yield {"type": "start", "run_id": "forge-x"}
        for i in range(3): yield {"type": "landed", "i": i, "text": "the same words again and again " * 40}
        yield {"type": "done", "prompt": prompt}
    monkeypatch.setattr(server, "generate", generate); monkeypatch.setattr(visitors, "pays", lambda request: ("key", False)); monkeypatch.setattr(server, "run_lock", server.Turns())
    pieces, heads = [], {}

    async def run():
        body = json.dumps({"prompt": "a wolf"}).encode(); asked = [{"type": "http.request", "body": body, "more_body": False}]; never = asyncio.Event()
        async def receive(): return asked.pop() if asked else await never.wait()
        async def send(m):
            if m["type"] == "http.response.start": heads.update({k.decode().lower(): v.decode() for k, v in m["headers"]})
            elif m.get("body"): pieces.append(m["body"])
        scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST", "path": "/api/generate", "raw_path": b"/api/generate", "root_path": "", "scheme": "http", "query_string": b"", "client": ("127.0.0.1", 1), "server": ("localhost", 80),
                 "headers": [(b"host", b"localhost"), (b"accept-encoding", b"gzip"), (b"content-type", b"application/json"), (b"content-length", str(len(body)).encode()), (b"x-creature-forge", b"1")]}
        await server.app(scope, receive, send)
    asyncio.run(asyncio.wait_for(run(), 10)); assert heads["content-encoding"] == "gzip" and "content-length" not in heads
    import zlib
    reader = zlib.decompressobj(31); after = [reader.decompress(p).decode() for p in pieces]; first = next(t for t in after if t)
    assert '"start"' in first and '"done"' not in first, "the first event is readable before the last one is made"
    text = "".join(after); assert [json.loads(l)["type"] for l in text.splitlines() if l.strip()][-1] == "done" and sum(map(len, pieces)) < len(text) / 3
    plain = call("POST", "/api/phenotype", json={"genome": saved()["genome"]}, headers={**OWN, "accept-encoding": "identity"}); small = call("POST", "/api/phenotype", json={"genome": saved()["genome"]}, headers={**OWN, "accept-encoding": "gzip"})
    assert "content-encoding" not in plain.headers and small.headers["content-encoding"] == "gzip" and small.json() == plain.json()


@pytest.fixture
def public(monkeypatch, tmp_path):
    monkeypatch.setattr(visitors, "PUBLIC", True); monkeypatch.setattr(config, "DATA", tmp_path); return tmp_path


CANARY = "CANARY-words-of-a-visitor"
BROKEN = [lambda g: {**g, "sources": {CANARY: [CANARY]}}, lambda g: {**g, "edits": [{"do": CANARY, "part": {CANARY: 1}}]}, lambda g: {**g, "edits": [{"do": "color", "part": [CANARY], "color": CANARY}]}, lambda g: {**g, "species_like": {CANARY: CANARY}}, lambda g: {**g, "body_scheme": [CANARY]},
          lambda g: {**g, "card": {"ratings": {CANARY: [1]}, "name": [CANARY]}}, lambda g: {**g, "judged": CANARY}, lambda g: {**g, "built": {CANARY: CANARY}}, lambda g: {CANARY: CANARY}, lambda g: {**g, "leg_count": CANARY}, lambda g: {**g, "head_like": [{CANARY: 1}]}, lambda g: {**g, "home": {"a": CANARY}}]


@pytest.mark.parametrize("n", range(len(BROKEN)))
def test_a_damaged_creature_gets_a_polite_answer_and_is_not_quoted_in_the_log(n, public, caplog, capsys):
    genome = BROKEN[n](saved()["genome"])
    with caplog.at_level(logging.DEBUG):
        for path, more in (("/api/phenotype", {}), ("/api/choices", {"part": "tail"})):
            r = call("POST", path, json={"genome": genome, **more}, headers=OWN); assert r.status_code in (200, 400, 422), (path, r.status_code, r.text[:200])
            if r.status_code != 200: assert r.json()["detail"] and "Traceback" not in r.text
    out = capsys.readouterr(); assert CANARY not in caplog.text + out.out + out.err and not list(public.rglob("*"))


def test_an_error_nobody_expected_is_told_without_its_words(public, monkeypatch, caplog, capsys):
    def breaks(*a, **k): raise KeyError(CANARY)
    monkeypatch.setattr(server, "build", breaks, raising=False); monkeypatch.setattr("backend.phenotype.build", breaks); monkeypatch.setattr(server, "described", breaks, raising=False)
    reply = call("POST", "/api/phenotype", json={"genome": saved()["genome"]}, headers=OWN); out = capsys.readouterr()
    assert reply.status_code in (422, 500) and CANARY not in reply.text + caplog.text + out.out + out.err


def test_an_error_inside_a_library_is_told_without_its_words():
    lines = []; own = logging.Handler(); own.emit = lambda r: lines.append(logging.Formatter().format(r)); own.addFilter(quiet.NoValues())
    log = logging.getLogger("some.library"); log.addHandler(own); log.propagate = False
    try:
        try: raise ValueError(CANARY)
        except ValueError: log.exception("failed with %s", CANARY)
        log.warning("strange: %s", CANARY)
    finally: log.removeHandler(own); log.propagate = True
    assert len(lines) == 2 and "ValueError at tests/test_release.py" in lines[0] and CANARY not in "".join(lines)


def test_a_public_site_keeps_no_questions_and_no_notes_of_a_killed_server(public, monkeypatch, tmp_path):
    left = tmp_path / "passing" / "forge-1"; left.mkdir(parents=True); (left / "words.txt").write_text(CANARY); (tmp_path / "budget.sqlite3").write_text("stays")
    visitors.sweep(); assert not (tmp_path / "passing").exists() and (tmp_path / "budget.sqlite3").exists()
    monkeypatch.setattr(visitors, "PUBLIC", False); left.mkdir(parents=True); visitors.sweep(); assert left.exists(), "on your own computer nothing is swept"


def test_the_output_of_a_public_server_is_kept_and_short(tmp_path):
    """Once a public server wrote 6,036 letters nobody could explain. All it says here is kept in artifacts/public-output, and more than a normal start is a failure that shows every letter."""
    with socket.socket() as s: s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]
    kept = ROOT / "artifacts/public-output"; kept.mkdir(parents=True, exist_ok=True); full = kept / "errors-in-full.txt"; full.write_text("")
    env = {**{k: v for k, v in os.environ.items() if k != "TYPESAFE_API_KEY"}, "FORGE_PUBLIC": "1", "FORGE_PORT": str(port), "FORGE_DATA_DIR": str(tmp_path), "FORGE_TEST_ERRORS": str(full)}
    with open(kept / "output.txt", "w") as out:
        server_ = subprocess.Popen([sys.executable, "-m", "backend.app"], cwd=ROOT, env=env, stdout=out, stderr=subprocess.STDOUT)
        try:
            with httpx.Client(base_url=f"http://127.0.0.1:{port}", headers=OWN, timeout=20) as c:
                until = time.monotonic() + 60                                    # a busy computer needs longer than ten seconds to start it
                while time.monotonic() < until:
                    try: c.get("/api/info"); break
                    except httpx.TransportError: time.sleep(.1)
                assert c.get("/").status_code == 200 and c.post("/api/generate", json={"prompt": CANARY}).status_code == 503
                assert c.post("/api/phenotype", json={"genome": saved()["genome"]}).status_code == 200
                for broken in BROKEN: assert c.post("/api/phenotype", json={"genome": broken(saved()["genome"])}).status_code in (200, 400, 422)
        finally: server_.terminate(); server_.wait(20)
    said = (kept / "output.txt").read_text(); assert CANARY not in said and not any(CANARY in f.read_text("utf-8", "replace") for f in tmp_path.rglob("*") if f.is_file())
    normal = [l for l in said.splitlines() if " at backend/" not in l and " at starlette/" not in l and " at fastapi/" not in l]; assert len("\n".join(normal)) < 900, f"{len(said)} letters:\n{said}\n--- in full ---\n{full.read_text()}"
