"""What a stranger could do to the hosted site with one browser and bad intentions: stop it for everybody, or spend what belongs to all. No network."""
import asyncio
import copy
import json
import sqlite3
import time
from contextlib import closing
from pathlib import Path

import httpx
import httpx2
import pytest

import backend.app as server
from backend import compile, door, forge, hosted, line, money, phenotype, questions as Q, visitors
from jev_stub import QUIET

ROOT = Path(__file__).resolve().parents[1]
READY = json.loads((ROOT / "static/gallery/tideling.json").read_text("utf-8"))


@pytest.fixture
def site(monkeypatch, tmp_path):
    monkeypatch.setattr(hosted, "MONEY", tmp_path / "money.sqlite3"); monkeypatch.setattr(money, "trouble", {"failures": 0, "until": 0.0}); monkeypatch.setattr(hosted, "ON", True); monkeypatch.setattr(visitors, "PUBLIC", True); monkeypatch.setattr(forge, "folder", lambda run: tmp_path / "passing" / run)
    for name, value in (("DAY_USD", 1.0), ("TOTAL_USD", 3.9), ("PER_VISITOR", 15), ("PER_ADDRESS", 100), ("ADDRESS_USD", .15), ("COOKIE_SECRET", "")): monkeypatch.setattr(hosted, name, value)
    money.start(); money.public(); return tmp_path


def rows(sql):
    with closing(sqlite3.connect(hosted.MONEY)) as db: return db.execute(sql).fetchall()


# --- questions that Jev must refuse ----------------------------------------------------------------------------------

def answered() -> dict:
    """A creature with all its answers, as the page keeps them and sends them back for "ask again from here"."""
    judged = Q.begin("a lonely lighthouse that sings")
    for level in Q.ROUNDS:
        state, asked = Q.ask(level, judged); judged = Q.settle(level, judged); quiet = lambda q: next((k for k in QUIET if k in q["criteria"]), next(k for k in q["criteria"] if not k.endswith("robot")))          # a living one: a machine has no skin to ask about
        if asked: judged = Q.add(judged, asked, {k: {"noul": .1} if q["type"] == "noul" else {"choice": quiet(q), "probabilities": {quiet(q): 1.0}} for k, q in Q.wire(asked).items()})
    return judged


def asked_again(judged: dict, says=lambda request: httpx2.Response(400, json={"error": "too long"})) -> tuple[list, dict]:
    """The real kit and the real ledger, and a Jev that refuses. Returns what reached it."""
    sent, purse = [], money.Purse("v", "a"); one = server.WhatIfRequest(genome={"judged": judged}, id="against_one", option="skin", again=True)
    async def run():
        run_id = None; line._lines[asyncio.get_running_loop()] = httpx2.AsyncClient(transport=httpx2.MockTransport(lambda request: sent.append(len(request.content)) or says(request)))
        visitors.use("pretend", True, purse); told, last = Q.back_to(one.genome["judged"], one.id, one.option)
        try:
            async for event in forge.generate(told["description"], told, last): run_id = event.get("run_id") or run_id
        except Exception: pass
        purse.excuse(run_id)
    asyncio.run(run()); return sent, purse.left()


BAD = {"half a letter in an answer": lambda j: j["asked"]["skin"]["options"].update(x="\ud800"), "half a letter in the words": lambda j: j.update(description="a \ud800 wolf"),
       "a book among the answers": lambda j: j["asked"]["skin"]["options"].update({f"o{i}": "word " * 110 for i in range(1000)}), "a book in one name": lambda j: j["asked"]["skin"]["options"].update({"k" * 500_000: "x"})}


@pytest.mark.parametrize("how", BAD)
def test_a_question_that_cannot_be_asked_costs_nothing_and_stops_nobody(site, how):
    judged = answered(); BAD[how](judged); assert compile.sound(judged)
    for _ in range(money.PAUSE_AFTER + 1): sent, left = asked_again(judged); assert not sent
    assert rows("SELECT count(*) FROM calls") == [(0,)] and money.trouble == {"failures": 0, "until": 0.0} and left["why"] is None


def test_what_jev_refuses_counts_for_who_sent_it_and_stops_nobody_else(site):
    """Refused is not "cannot be reached": the others go on, and who sends such things has no more of them than of anything else."""
    judged = answered()
    for n in range(money.PAUSE_AFTER + 1): sent, left = asked_again(judged); assert len(sent) == 1 and left["left"] == 14 - n and left["why"] is None
    assert money.trouble["until"] == 0.0


# --- creatures that keep the server busy ------------------------------------------------------------------------------

def crowded(n: int) -> dict:
    """A history that claims Jev was in doubt n times."""
    g = READY["genome"]; close = {"gene": "voice", "primitive": "choice", "origin": "inferred", "value": g["voice"], "label": "voice", "probabilities": {g["voice"]: .5, "roar": .49}}
    return {"genome": g, "history": [*READY["decisions"], *[close] * n]}


def test_a_made_up_history_does_not_make_the_server_draw_for_minutes(monkeypatch):
    drawn, real = [], phenotype.build; monkeypatch.setattr(phenotype, "build", lambda *a, **k: drawn.append(1) or real(*a, **k))
    made_up = crowded(2000); phenotype.alternatives(made_up["genome"], made_up["history"]); assert len(drawn) <= 20          # an honest creature needs five at most; a few are the animals it is measured from


FREE = {"/api/phenotype": ("build", {}), "/api/choices": ("choices", {"part": "head"}), "/api/versus": ("versus", {}), "/api/switch": ("switch", {"gene": "voice", "value": "roar"}), "/api/whatif": ("exchanged", {"id": "kind", "option": "real"})}


@pytest.mark.parametrize("path", FREE)
def test_a_slow_creature_keeps_nobody_else_waiting(monkeypatch, path):
    name, more = FREE[path]; monkeypatch.setattr(server, name, lambda *a, **k: time.sleep(1) or {})
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app, raise_app_exceptions=False), base_url="http://localhost", headers={"x-creature-forge": "1"}) as one:
            await one.get("/api/schema"); began = time.perf_counter(); slow = asyncio.create_task(one.post(path, json={**crowded(1), **more})); await asyncio.sleep(.2); await one.get("/api/schema"); waited = time.perf_counter() - began; await slow; return waited, time.perf_counter() - began
    waited, whole = asyncio.run(run()); assert whole >= 1 and waited < .8, f"somebody else waited {waited:.1f} s"


def test_one_address_never_takes_every_place(monkeypatch):
    """Thirty heavy creatures at once from one address: a few are worked on, the others wait for their place and are told so when it takes too long. Everybody else goes on."""
    monkeypatch.setattr(hosted, "ON", True); monkeypatch.setattr(door, "PATIENCE", .7); monkeypatch.setattr(door, "wait", lambda request, kind: 0); monkeypatch.setattr(server, "choices", lambda *a, **k: time.sleep(.5) or {}); sheet = {"x-creature-forge": "1", "x-creature-files": server.FILES.state}
    async def crowd(address, n):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app, client=(address, 1)), base_url="http://localhost", headers=sheet) as one:
            return [r.status_code if r.status_code != 429 else r.json()["code"] for r in await asyncio.gather(*(one.post("/api/choices", json={**crowded(0), "part": "head"}) for _ in range(n)))]
    async def run(): first = asyncio.create_task(crowd("10.0.0.1", 30)); await asyncio.sleep(.1); return await crowd("10.0.0.2", 2), await first, await crowd("10.0.0.1", 2)
    others, mine, later = asyncio.run(run()); assert others == later == [200, 200] and mine.count(200) == 2 * door.WORKING["mine"] and mine.count("too_fast") == 30 - mine.count(200) and not door._working


def test_a_request_that_never_ends_does_not_keep_its_place(monkeypatch):
    """The first bytes come, the rest never does."""
    monkeypatch.setattr(hosted, "ON", True); monkeypatch.setattr(door, "wait", lambda request, kind: 0); monkeypatch.setattr(door, "SLOWEST", .2); said = []
    async def run():
        asked = [{"type": "http.request", "body": b'{"genome":', "more_body": True}]
        async def receive(): return asked.pop() if asked else await asyncio.Event().wait()
        async def send(message): said.append(message.get("status"))
        head = {"host": "localhost", "x-creature-forge": "1", "x-creature-files": server.FILES.state, "content-type": "application/json", "content-length": "5000"}
        await asyncio.wait_for(server.app({"type": "http", "asgi": {"version": "3.0", "spec_version": "2.3"}, "http_version": "1.1", "method": "POST", "scheme": "http", "path": "/api/choices", "raw_path": b"/api/choices", "query_string": b"", "root_path": "", "headers": [(k.encode(), v.encode()) for k, v in head.items()], "client": ("10.0.0.1", 1), "server": ("localhost", 80)}, receive, send), 3)
    asyncio.run(run()); assert said[0] == 408 and not door._working


def test_a_page_that_was_turned_away_leaves_nothing_behind(monkeypatch):
    """When every place is taken, each new name of a page was kept for ever: a slow way to fill the memory."""
    monkeypatch.setattr(hosted, "ON", True); monkeypatch.setattr(server.visitors, "PUBLIC", True); monkeypatch.setattr(server.visitors, "AT_ONCE", 0); monkeypatch.setattr(server.visitors, "LINE", 0, raising=False); monkeypatch.setattr(server, "run_lock", server.Turns()); monkeypatch.setattr(server, "typed", lambda *a: None); monkeypatch.setattr(door, "wait", lambda *a: 0)
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app), base_url="http://localhost", headers={"x-creature-forge": "1", "x-creature-files": server.FILES.state}) as one:
            return {(await one.post("/api/generate", json={"prompt": "a red fox"}, headers={"x-creature-page": f"page{n}"})).status_code for n in range(120)}
    assert asyncio.run(run()) == {503} and len(server.run_lock.pages) <= 51


@pytest.mark.parametrize("at", [0, 1, 2, "while Jev thinks"])
def test_whoever_hangs_up_gives_the_place_back_at_once(monkeypatch, at):
    """While the first word, or any line, is on its way. Before, the place was held until Python next tidied up its memory: minutes, on a quiet site. Twelve of them, and nobody could make anything."""
    monkeypatch.setattr(server.visitors, "PUBLIC", True); monkeypatch.setattr(server.visitors, "pays", lambda request: ("key", False)); monkeypatch.setattr(server, "run_lock", server.Turns()); ended, stuck = [], asyncio.Event()
    async def creature():
        try:
            for n in range(5):
                if at == "while Jev thinks": stuck.set(); await asyncio.Event().wait()
                yield {"type": "landed", "n": n}
        finally: await asyncio.sleep(.02); ended.append(True)
    async def run():
        request = server.Request({"type": "http", "method": "POST", "path": "/api/generate", "headers": [], "client": ("10.0.0.1", 1)}); answer = await server.begin(creature(), request); sent = []
        async def send(message):
            if len(sent) == at: stuck.set(); await asyncio.Event().wait()                                # the line to the visitor is full
            sent.append(message)
        talk = asyncio.ensure_future(answer({"type": "http", "asgi": {"spec_version": "2.4"}}, None, send)); await stuck.wait(); assert server.run_lock.locked()
        talk.cancel(); await asyncio.sleep(.005); talk.cancel(); [out] = await asyncio.gather(talk, return_exceptions=True); await asyncio.sleep(.05); assert isinstance(out, asyncio.CancelledError) and not server.run_lock.locked() and (ended or not at) and answer
    asyncio.run(run())


def test_every_answer_the_server_has_to_make_is_counted_as_work(monkeypatch):
    """Files are cheap and may be asked for 1500 times a minute. What is put together anew for each request may not."""
    monkeypatch.setattr(hosted, "ON", True); asked = []; monkeypatch.setattr(door, "wait", lambda request, kind: asked.append((request.url.path, kind)) or 0)
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app), base_url="http://localhost", headers={"x-creature-forge": "1"}) as one:
            for path in ("/api/schema", "/"): await one.get(path)
            for path in FREE: await one.post(path, json={})
    asyncio.run(run()); assert dict(asked) == {"/": "read", "/api/schema": "work", **dict.fromkeys(FREE, "work")}


def test_the_owner_sees_whether_everybody_seems_to_come_from_one_address(site):
    """A proxy that does not pass the addresses on makes all visitors one connection, with one limit for the whole world."""
    for n in range(4): purse = money.Purse(f"v{n}", f"a{n % 2}"); purse.settle(purse.reserve(f"r{n}", 10), 900)
    assert "4 by 4 visitors on 2 internet connections." in money.show()


# --- when Jev cannot be reached ---------------------------------------------------------------------------------------

def test_an_hour_without_jev_does_not_use_up_the_money_of_the_day(site, monkeypatch):
    """Nobody knows whether a lost question is billed, so it counts at the highest price. After a pause one question finds out whether Jev is back, not four."""
    now = [0.0]; monkeypatch.setattr(money, "clock", lambda: now[0])
    for second in range(0, 3600, 5):                                                                         # somebody new every five seconds, two attempts each
        now[0] = float(second); purse = money.Purse(f"v{second}", f"a{second}")
        for _ in range(2):
            try: purse.failed(purse.reserve(f"r{second}", 10), 503)
            except money.Refused: break
        purse.excuse(f"r{second}")
    lost = rows("SELECT sum(reserved) FROM calls")[0][0] / money.NANO; assert lost < .35, f"${lost:.2f}"          # two attempts a minute instead of four
    now[0] += money.PAUSE; purse = money.Purse("w", "b"); purse.settle(purse.reserve("back", 10), 900); assert money.trouble["failures"] == 0          # it is back: four in a row are needed again
