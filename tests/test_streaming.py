"""One creature at a time: a newer request replaces the one before it, and nothing keeps running after a page is gone. No network."""
import asyncio

import httpx
import pytest
from starlette.requests import Request

import backend.app as server

HEADERS = {"x-creature-forge": "1"}


@pytest.fixture
def slow(monkeypatch):
    state = {"started": [], "stopped": []}
    async def generate(prompt):
        state["started"].append(prompt)
        try:
            yield {"type": "stage", "stage": "understanding"}
            await asyncio.sleep(30 if "slow" in prompt else 0)
            yield {"type": "done", "prompt": prompt}
        finally: state["stopped"].append(prompt)
    monkeypatch.setattr(server, "generate", generate); monkeypatch.setattr(server.visitors, "own_key", lambda: "test"); monkeypatch.setattr(server, "run_lock", server.Turns())
    return state


async def ask(client, prompt, wait=0, page="a"):
    await asyncio.sleep(wait); r = await client.post("http://localhost/api/generate", json={"prompt": prompt}, headers={**HEADERS, "x-creature-page": page}); return r.text


def test_a_new_request_replaces_the_running_one(slow):
    async def both():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app)) as c: return await asyncio.wait_for(asyncio.gather(ask(c, "slow one"), ask(c, "quick one", .05)), 5)
    first, second = asyncio.run(both())
    assert '"cancelled"' in first and '"done"' in second and slow["stopped"] == ["slow one", "quick one"] and not server.run_lock.locked()


def test_a_dropped_connection_stops_the_work(slow):
    async def drop():
        gen = server.generate("slow one"); response = await server.begin(gen, Request({"type": "http", "headers": [], "client": ("127.0.0.1", 1)})); body = response.body_iterator; assert "understanding" in await anext(body)
        waiting = asyncio.ensure_future(anext(body)); await asyncio.sleep(.02); waiting.cancel(); await asyncio.gather(waiting, return_exceptions=True); await asyncio.sleep(.02)
    asyncio.run(drop()); assert slow["stopped"] == ["slow one"] and not server.run_lock.locked()


def test_two_pages_never_stop_each_other(slow, monkeypatch):
    real = asyncio.sleep; monkeypatch.setattr(server.asyncio, "sleep", lambda t: real(.2 if t == 30 else t))
    async def both():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app)) as c: return await asyncio.wait_for(asyncio.gather(ask(c, "slow one", page="a"), ask(c, "quick one", .05, page="b")), 5)
    first, second = asyncio.run(both()); assert '"done"' in first and '"done"' in second and "cancelled" not in first + second and not server.run_lock.locked()
