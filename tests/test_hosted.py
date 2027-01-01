"""The hosted site as visitors meet it: a real server, a pretend Jev (pretend_site.py) that keeps its own bills. No network."""
import json
import os
import random
import re
import signal
import socket
import sqlite3
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path

import httpx
import pytest

from backend import config, price

ROOT = Path(__file__).resolve().parents[1]
KIND = {"x-creature-forge": "1"}
SECRET_WORD = "xylophonist"


def free_port() -> int:
    with closing(socket.socket()) as s: s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


class Site:
    def __init__(self, folder: Path, **settings):
        self.folder, self.port, self.process = folder, free_port(), None; self.bills = folder / "bills"; self.said = folder / "log"
        self.env = {**{k: v for k, v in os.environ.items() if not k.startswith(("FORGE_", "TYPESAFE"))}, "FORGE_KEY_FILE": "/dev/null", "TYPESAFE_API_KEY": "the-site's-pretend-key", "FORGE_HOSTED": "1", "FORGE_HOSTS": "forge.test", "FORGE_BEHIND_PROXY": "1", "FORGE_DATA_DIR": str(folder),
                    "FORGE_COOKIE_SECRET": "c" * 40, "FORGE_TURNSTILE_SITE_KEY": "site-key", "FORGE_TURNSTILE_SECRET_KEY": "turnstile-secret", "FORGE_PORT": str(self.port), "PRETEND_BILLS": str(self.bills), "FORGE_MINUTE_ASK": "1000", "FORGE_MINUTE_WORK": "1000", "FORGE_MINUTE_CHECK": "1000", **{k: str(v) for k, v in settings.items()}}
    def owner(self, *what) -> str: return subprocess.run([sys.executable, "-m", *what], cwd=ROOT, env=self.env, capture_output=True, text=True, timeout=60).stdout
    def up(self):
        self.process = subprocess.Popen([sys.executable, "-m", "tests.pretend_site"], cwd=ROOT, env=self.env, stdout=self.said.open("a"), stderr=subprocess.STDOUT)
        for _ in range(300):
            try: self.files = httpx.get(f"http://127.0.0.1:{self.port}/api/info", timeout=2).json()["hosted"]["files"]; return self
            except httpx.HTTPError: time.sleep(.1)
        raise AssertionError(self.said.read_text()[-2000:])
    def kill(self): self.process.send_signal(signal.SIGKILL); self.process.wait()
    def rows(self, sql):
        with closing(sqlite3.connect(self.folder / "money.sqlite3", timeout=60)) as db: return db.execute(sql).fetchall()
    def written(self) -> int: return self.rows("SELECT coalesce(sum(coalesce(settled, reserved)), 0) FROM calls")[0][0]
    def billed(self) -> int: return sum(int(x) for x in self.bills.read_text().split()) * round(price.per_million(config.MODEL) * 1000) if self.bills.exists() else 0
    def calls(self) -> int: return len(self.bills.read_text().split()) if self.bills.exists() else 0


class Person:
    def __init__(self, site: Site, address: str): self.site = site; self.http = httpx.Client(base_url=f"http://127.0.0.1:{site.port}", headers={**KIND, "x-creature-files": site.files, "x-forwarded-for": f"6.6.6.6, {address}"}, timeout=60)
    def check(self, token="person"): return self.http.post("/api/check", json={"token": token})
    def post(self, path, **body): return self.http.post(path, json=body)
    def make(self, words) -> dict:
        """The last thing the server says about this sentence."""
        reply = self.post("/api/generate", prompt=words); return json.loads(reply.text.strip().split("\n")[-1]) | {"status": reply.status_code}
    def info(self) -> dict: return self.http.get("/api/info").json()["hosted"]


@pytest.fixture
def site(tmp_path):
    made = []
    def begin(private=False, **settings):
        s = Site(tmp_path, **settings); s.owner("backend.money", "start"); made.append(s)
        if not private: s.owner("backend.money", "public")
        return s.up()
    yield begin
    for s in made:
        if s.process and s.process.poll() is None: s.kill()


def test_a_visit(site):
    """Everything one visitor can meet, in one server: the check, a creature, the same words again, an edit, the limits, the switch, a restart."""
    s = site(FORGE_DAY_PER_VISITOR=3, FORGE_DAY_PER_ADDRESS=4); a = Person(s, "203.0.113.5")
    assert a.info() == {"left": 3, "per_day": 3, "why": None, "back_at": None, "site_key": "site-key", "checked": False, "repo": a.info()["repo"], "files": s.files, "keep_days": 0} and a.info()["repo"].startswith("https://github.com/")
    no = a.make("a wolf"); assert (no["status"], no["code"]) == (403, "check_needed") and s.calls() == 0
    assert a.check("robot").json()["code"] == "check_failed" and a.make("a wolf")["code"] == "check_needed"
    yes = a.check(); assert yes.json() == {"checked": True, "left": 3} and "httponly" in yes.headers["set-cookie"].lower(); assert a.info()["checked"] is True
    own = a.http.post("/api/generate", json={"prompt": "a wolf"}, headers={"x-jev-key": "a-visitors-own-key"}); assert own.json()["code"] == "own_key" and s.calls() == 0
    assert a.post("/api/look", genome={}, image="x").json()["code"] == "not_here" and a.post("/api/settings/api-key", api_key="k").json()["code"] == "not_here"
    assert a.make("a naked porn star")["code"] == "not_allowed" and s.calls() == 0
    one = a.make(f"a wolf who is a {SECRET_WORD}"); assert one["type"] == "done" and one["left"] == 2 and one["free"] is False; first = s.calls(); assert first > 0
    again = a.make(f"A wolf who  is a {SECRET_WORD.upper()}."); assert again["type"] == "done" and again["free"] is True and again["left"] == 2 and s.calls() == first
    for reply in (yes, own, a.http.get("/api/info"), a.http.get("/api/nothing"), a.post("/api/phenotype", genome=one["genome"], history=one["decisions"]), a.post("/api/choices", part="head", genome={}), a.post("/api/generate", prompt="a wolf who is a " + SECRET_WORD)):
        assert reply.headers["cache-control"] == "no-store", reply.request.url                          # nothing on the way may keep an answer
    page = a.http.get("/"); assert page.headers["cache-control"] == "no-cache" and "set-cookie" not in page.headers and page.text == httpx.get(f"http://127.0.0.1:{s.port}/").text          # the page is the same for everybody
    # what never asks Jev
    for path, body in (("/api/choices", {"part": "head"}), ("/api/phenotype", {}), ("/api/versus", {})): assert a.post(path, genome=one["genome"], history=one["decisions"], **body).status_code == 200, path
    assert s.calls() == first
    change = a.post("/api/edit", prompt=one["prompt"], instruction="make it blue", genome=one["genome"], history=one["decisions"]).text.strip().split("\n")[-1]; assert json.loads(change)["left"] == 1
    assert "Finished today: 3 new creatures and 1 change." in str(s.owner("backend.money", "show"))      # the first, and the same words twice more; one change
    assert a.post("/api/edit", prompt="a wolf", instruction="a naked porn star", genome=one["genome"], history=[]).json()["code"] == "not_allowed"
    assert a.make("a fox")["left"] == 0; full = a.make("an owl"); assert full["code"] == "visitor_limit" and full["back_at"].endswith("T00:00:00Z")
    assert a.make(f"a wolf who is a {SECRET_WORD}")["free"] is True                                    # the limit does not touch what is free
    b = Person(s, "203.0.113.5"); b.check(); assert b.make("an ant")["type"] == "done" and b.make("a bee")["code"] == "address_limit"        # a new cookie, the same connection
    c = Person(s, "198.51.100.7"); c.check(); assert c.make("a bee")["type"] == "done"
    s.kill(); s.up(); assert a.info()["left"] == 0 and a.info()["checked"] is True and a.make("an owl")["code"] == "visitor_limit"        # counts after a restart
    before = s.calls(); s.owner("backend.money", "off"); assert c.make("a cat")["code"] == "jev_off" and c.info()["why"] == "jev_off" and s.calls() == before
    assert c.make(f"a wolf who is a {SECRET_WORD}")["free"] is True and c.post("/api/phenotype", genome=one["genome"], history=one["decisions"]).status_code == 200
    s.owner("backend.money", "on"); assert c.make("a cat")["type"] == "done"
    (s.folder / "money.sqlite3").unlink(); before = s.calls(); assert c.make("a dog")["code"] == "jev_down" and s.calls() == before and not (s.folder / "money.sqlite3").exists()
    kept = b"".join(p.read_bytes() for p in s.folder.rglob("*") if p.is_file() and p != s.bills); assert SECRET_WORD.encode() not in kept.lower() and b"203.0.113.5" not in kept and b"pretend-key" not in kept and b"turnstile-secret" not in kept


def test_before_there_is_a_key_then_a_test_key_then_the_real_one(site):
    """Opened without a key: everything but typing works. Then a key, a new budget with the next key, and the saved answers stay free."""
    s = site(TYPESAFE_API_KEY="", FORGE_DAY_PER_VISITOR=2); a = Person(s, "203.0.113.9"); assert (a.info()["why"], a.info()["back_at"]) == ("opens_soon", None)
    no = a.make("a wolf"); assert no["code"] == "opens_soon" and "opens soon" in no["message" if "message" in no else "detail"] and a.check().json()["checked"] is True and a.make("a wolf")["code"] == "opens_soon" and s.calls() == 0
    born = json.loads((ROOT / "static/gallery/professor-blaze.json").read_text(encoding="utf-8"))["genome"]
    for path, body in (("/api/choices", {"part": "head"}), ("/api/phenotype", {})): assert a.post(path, genome=born, history=[], **body).status_code == 200, path
    assert a.post("/api/edit", prompt="a wolf", instruction="make it blue", genome=born, history=[]).json()["code"] == "opens_soon" and s.rows("SELECT count(*) FROM calls") == [(0,)]
    s.kill(); s.env["TYPESAFE_API_KEY"] = "the-site's-pretend-key"; s.up(); assert a.info()["why"] is None and a.make("a wolf")["type"] == a.make("a fox")["type"] == "done" and a.make("an owl")["code"] == "visitor_limit"
    s.owner("backend.money", "off"); s.kill(); s.up(); s.owner("backend.money", "fresh"); assert a.info()["why"] == "jev_off" and a.make("an owl")["code"] == "jev_off" and s.written() == 0
    s.owner("backend.money", "on"); assert a.info()["left"] == 2 and a.make("a wolf")["free"] is True and a.info()["left"] == 2 and a.make("an owl")["left"] == 1 and s.written() > 0


def test_a_crowd_and_crashes_never_pass_the_limit(site):
    """Many visitors at the same instant, answers that get lost, and the server killed in the middle of them, until the money is gone.
    Each crash leaves about $0.055 of prices nobody can know any more, so five of them and some finished creatures fit the limit."""
    limit = .70; s = site(FORGE_TOTAL_USD=limit, FORGE_DAY_USD=9, PRETEND_BAD=.08, PRETEND_SLOW=.4, FORGE_AT_ONCE=40); ends, crashes, n = [], 0, 0; top = int(limit * 1e9)
    def visit(i):
        try: p = Person(s, f"10.1.{i // 250}.{i % 250 + 1}"); p.check(); return p.make(f"creature number {i} of {random.random()}").get("code") or "done"
        except (httpx.HTTPError, json.JSONDecodeError): return "cut off"
    with ThreadPoolExecutor(24) as crowd:
        while "total_budget" not in ends[-24:] and n < 1200:
            wave = [crowd.submit(visit, n + i) for i in range(24)]; n += 24
            if crashes < 5 and "done" in ends: time.sleep(random.uniform(.5, 1.2)); s.kill(); crashes += 1; assert s.billed() <= s.written() <= top; s.up()
            ends += [w.result() for w in wave]; assert s.billed() <= s.written() <= top, (s.billed(), s.written())
    owed, written = s.billed(), s.written(); print(f"{s.calls()} calls, {crashes} crashes, billed ${owed / 1e9:.4f}, written ${written / 1e9:.4f}, limit ${limit}", {e: ends.count(e) for e in set(ends)})
    assert crashes == 5 and "total_budget" in ends and "done" in ends and "cut off" in ends and owed <= written <= top
    # Prices lower than what was reserved give a little back, so one or two more may fit. Then it is really over, and stays over.
    until = time.time() + 90
    while time.time() < until and (last := visit(n)) != "total_budget": n += 1; assert s.billed() <= s.written() <= top; time.sleep(1 if last == "jev_down" else 0)
    before = s.calls(); assert last == "total_budget" and Person(s, "10.9.9.9").info()["why"] == "total_budget"; assert [visit(n + i) for i in range(1, 5)] == ["total_budget"] * 4 and s.calls() == before and s.billed() <= s.written() <= top


def test_who_leaves_half_way_still_costs_what_it_cost_and_frees_the_place(site):
    s = site(PRETEND_SLOW=1.2)
    for i in range(4):
        p = Person(s, f"10.2.0.{i + 1}"); p.check()
        with p.http.stream("POST", "/api/generate", json={"prompt": f"a visitor in a hurry, number {i}"}) as reply:
            for line in reply.iter_lines():
                if '"start"' in line: break
        time.sleep(.1)                                                                                    # gone, while Jev is still thinking
    for _ in range(100):
        if s.calls() and s.rows("SELECT count(*) FROM calls WHERE settled IS NULL") == [(0,)] and len(s.rows("SELECT 1 FROM calls")) == s.calls(): break
        time.sleep(.1)
    assert s.rows("SELECT count(*) FROM calls WHERE settled IS NULL") == [(0,)] and s.billed() == s.written() and 1 <= s.calls() <= 8, (s.calls(), s.rows("SELECT * FROM calls"))
    q = Person(s, "10.2.0.1"); q.check(); assert q.make("and one who stays")["type"] == "done"


def test_limits_for_each_minute_cover_every_route(site):
    s = site(FORGE_MINUTE_READ=5, FORGE_MINUTE_WORK=3); a = Person(s, "192.0.2.1"); replies = [a.http.get(f"/static/{s.files}/app.js").status_code for _ in range(8)]
    assert replies[:5] == [200] * 5 and 429 in replies[5:]; work = [a.post("/api/choices", part="head", genome={}) for _ in range(6)]; assert work[-1].status_code == 429 and work[-1].json()["code"] == "too_fast" and work[-1].json()["wait"] >= 1
    assert Person(s, "192.0.2.2").http.get(f"/static/{s.files}/app.js").status_code == 200


def test_nothing_that_was_sent_speaks_of_a_key(site):
    """The hosted page is sent without the key dialog: not hidden, not removed later by a script, but not there."""
    s = site(); page = httpx.get(f"http://127.0.0.1:{s.port}/").text; home = (ROOT / "static/index.html").read_text("utf-8")
    for word in ("api-key", "Jev key", "settings-dialog", "key-form", "save-key", "add-key", "i-key", "console.typesafe.ai", "own key", 'type="password"'): assert word in home and word not in page, word
    assert "<html data-hosted " in page and "data-hosted" not in home and page.count("<dialog") == home.count("<dialog") - 1
    for raw in ("/static/index.html", f"/static/{s.files}/index.html"): assert "api-key" not in httpx.get(f"http://127.0.0.1:{s.port}{raw}").text, raw


def test_a_page_never_gets_files_or_answers_of_another_version(site):
    s = site(); base = f"http://127.0.0.1:{s.port}"; get = lambda path: httpx.get(base + path); root = get("/"); mine = re.findall(r'"(/static/[^"]+)"', root.text); assert root.headers["cache-control"] == "no-cache"
    assert len(mine) > 9 and all(x.startswith(f"/static/{s.files}/") for x in mine) and re.fullmatch(r"v-[0-9a-f]{12}", s.files)
    now = get(f"/static/{s.files}/app.js"); assert now.status_code == 200 and "immutable" in now.headers["cache-control"] and now.headers["cache-control"].startswith("public, max-age=31536000")
    for gone in ("/static/v-000000000000/app.js", "/static/app.js", "/static/assets3d/credits.json", "/static/v-000000000000/ui/preview.jpg"):
        no = get(gone); assert (no.status_code, no.json()["code"], no.headers["cache-control"]) == (410, "updated", "no-store"), gone
    assert get("/static/ui/preview.jpg").status_code == 200                       # other sites ask for it when somebody shares the link
    shared = re.search(r'og:image" content="https?://[^/"]+(/static/ui/preview[.]jpg[?]v=[0-9a-f]{12})"', root.text)[1]; assert get(shared).content == (ROOT / "static/ui/preview.jpg").read_bytes()
    asked = httpx.head(base + "/"); assert (asked.status_code, asked.content) == (200, b"") and "text/html" in asked.headers["content-type"]                    # how programs check a link
    a = Person(s, "203.0.113.9"); assert a.check().json()["checked"]
    for old in ("v-000000000000", ""):
        no = a.http.post("/api/generate", json={"prompt": "a wolf"}, headers={"x-creature-files": old}); assert (no.status_code, no.json()["code"]) == (410, "updated") and "Reload" in no.json()["detail"]
        assert a.http.post("/api/choices", json={}, headers={"x-creature-files": old}).status_code == 410
    assert s.calls() == 0 and a.info()["left"] == a.info()["per_day"]


def test_no_file_of_the_page_names_another_one_by_a_fixed_address():
    """Such an address would leave the version of the page. The page itself is written anew by about.py, the gallery's list by ui/library/index.js."""
    for f in (ROOT / "static").rglob("*"):
        if f.suffix in {".js", ".css"} and "vendor" not in f.parts and "mock" not in f.parts: assert not re.findall(r"""['"`(]/static/(?!')""", f.read_text("utf-8")), f


def test_another_byte_is_another_version(tmp_path):
    from backend.assets import state_of
    (tmp_path / "ui").mkdir(); (tmp_path / "ui/a.js").write_text("one"); (tmp_path / "b.css").write_text("two"); first = state_of(tmp_path); assert first == state_of(tmp_path)
    (tmp_path / "ui/a.js").write_text("ono"); second = state_of(tmp_path); (tmp_path / "ui/a.js").rename(tmp_path / "a.js"); assert len({first, second, state_of(tmp_path)}) == 3


def test_private_until_said_otherwise_and_an_invite_link_opens_it_for_who_has_it(site):
    s = site(private=True); a, b = Person(s, "203.0.113.20"), Person(s, "203.0.113.21"); born = json.loads((ROOT / "static/gallery/professor-blaze.json").read_text(encoding="utf-8"))["genome"]; replies = []
    def link() -> str: return s.owner("backend.money", "private").strip().removeprefix("Invite link (shown once): https://forge.test/#invite=")
    def shut(p):
        assert p.info()["why"] == "opens_soon"
        for reply in (p.check("robot"), p.check(), p.post("/api/generate", prompt="a wolf"), p.post("/api/edit", prompt="a wolf", instruction="make it blue", genome=born, history=[])):
            assert (reply.status_code, reply.json()["code"]) == (503, "opens_soon") and "set-cookie" not in reply.headers, reply.request.url          # before Cloudflare, before anything
    def come(p, secret):
        reply = p.post("/api/invite", invite=secret); replies.append(reply); assert reply.status_code == 200 and reply.headers["cache-control"] == "no-store"; return reply.json()
    shut(a); assert s.rows("SELECT count(*) FROM calls") == s.rows("SELECT count(*) FROM asks") == [(0,)]
    for path, body in (("/api/choices", {"part": "head"}), ("/api/phenotype", {})): assert a.post(path, genome=born, history=[], **body).status_code == 200, path          # what is free stays
    secret = link(); assert len(secret) == 32
    for wrong in (secret[:-1], secret + "x", "x", "é" * 40, "\ud7ff"): assert come(a, wrong)["invited"] is False and "set-cookie" not in replies[-1].headers
    assert a.post("/api/invite", invite="x" * 101).status_code == 422 and a.post("/api/invite", invite="x", more=1).status_code == 422
    assert a.http.post("/api/invite", json={"invite": secret}, headers={"origin": "https://evil.example"}).status_code == 403 and a.http.post("/api/invite", json={"invite": secret}, headers={"x-creature-forge": "0"}).status_code == 403
    got = come(a, secret); assert got["invited"] is True and got["hosted"]["why"] is None and got["hosted"]["left"] == 15; cookies = replies[-1].headers.get_list("set-cookie")
    assert sorted(c.split("=")[0] for c in cookies) == ["forge_invite", "forge_visitor"] and all(word in c.lower() for c in cookies for word in ("httponly", "samesite=lax", "max-age=2592000"))          # Secure: test_door.py, this server is plain http
    mine = {c.split("=")[0]: c.split(";")[0] for c in cookies}
    def wears(p, *values): p.http.cookies.clear(); p.http.headers["cookie"] = "; ".join(values)
    wears(a, mine["forge_visitor"], mine["forge_invite"]); checked = a.check(); replies.append(checked); wears(a, checked.headers["set-cookie"].split(";")[0], mine["forge_invite"])
    assert a.info()["why"] is None and a.make("a wolf")["type"] == "done"
    other = b.post("/api/invite", invite="x"); assert other.json()["invited"] is False; wears(b, mine["forge_invite"]); shut(b)          # someone else's cookie
    s.kill(); s.up(); assert a.info()["why"] is None                                                                                      # holds after a restart
    second = link(); shut(a); assert come(a, secret)["invited"] is False and come(a, second)["invited"] is True
    s.owner("backend.money", "public"); assert come(b, second)["invited"] is False; wears(b); assert b.info()["why"] is None and b.check().status_code == 200
    s.owner("backend.money", "private"); shut(a)
    kept = b"".join(p.read_bytes() for p in s.folder.rglob("*") if p.is_file()); said = "".join(r.text + str(r.headers.multi_items()) for r in replies)
    for word in (secret, second): assert word.encode() not in kept and word not in said


def test_a_key_that_is_refused_switches_the_site_off(site):
    s = site(); a = Person(s, "203.0.113.30"); a.check(); refused = Path(f"{s.bills}.refused"); refused.write_text("")
    end = a.make("a wolf"); assert end["code"] == "jev_off" and a.info()["why"] == "jev_off" and len(s.rows("SELECT 1 FROM calls")) == 1 and s.written() > 0
    assert a.make("a fox")["code"] == "jev_off" and len(s.rows("SELECT 1 FROM calls")) == 1 and "Creating: OFF (TypeSafe refused the key)" in s.owner("backend.money", "show")
    refused.unlink(); s.owner("backend.money", "on"); assert a.make("a fox")["type"] == "done"
