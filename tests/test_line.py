"""One open line to Jev for every creature (backend/line.py). Offline: the network is a stand-in."""
import asyncio

import httpx2
import pytest

from backend import line
from jev_lab.core import BudgetLedger, SemanticEngine


@pytest.fixture
def heard(monkeypatch):
    requests, real = [], httpx2.AsyncClient
    def answer(request): requests.append(request); return httpx2.Response(404)
    monkeypatch.setattr(line.httpx2, "AsyncClient", lambda **kw: real(transport=httpx2.MockTransport(answer)))
    return requests


def test_every_creature_uses_the_same_line_and_leaves_it_open(heard, tmp_path):
    async def run():
        shared = line.line()
        for run_id in ("one", "two"):
            engine = SemanticEngine(ledger=BudgetLedger(tmp_path / "l.sqlite3"), run_id=run_id, cap=2, output=tmp_path, api_key="offline-key", line=line.line())
            assert engine.client._http_client is shared
            await engine.close(); assert not shared.is_closed
        await line.close(); assert shared.is_closed and line.line() is not shared
        await line.close()
    asyncio.run(run())


def test_opening_the_line_asks_nothing_and_sends_no_key(heard, monkeypatch):
    monkeypatch.setenv("TYPESAFE_API_KEY", "offline-key")
    async def run():
        line.ready(); line.ready(); await asyncio.sleep(.05); await line.close()
    asyncio.run(run())
    assert [(r.method, str(r.url), r.content) for r in heard] == [("HEAD", line.ADDRESS, b"")]
    assert not {"authorization", "x-api-key"} & set(heard[0].headers) and "offline-key" not in str(heard[0].headers)


def test_the_line_is_let_go_when_nobody_came_for_a_while(heard, monkeypatch):
    monkeypatch.setattr(line, "EVERY", .01); monkeypatch.setattr(line, "AT_MOST", .08)
    async def run():
        line.ready(); await asyncio.sleep(.3); assert line._watch["task"].done(); n = len(heard); assert n > 1
        await asyncio.sleep(.05); assert len(heard) == n; await line.close()
    asyncio.run(run())


def test_a_line_that_cannot_be_opened_stops_nothing(monkeypatch):
    def no(request): raise httpx2.ConnectError("offline")
    real = httpx2.AsyncClient; monkeypatch.setattr(line.httpx2, "AsyncClient", lambda **kw: real(transport=httpx2.MockTransport(no)))
    async def run(): line.ready(); await asyncio.sleep(.02); assert not line._watch["task"].done(); await line.close()
    asyncio.run(run())
