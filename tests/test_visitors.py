"""A public site: many visitors, each with their own key. Nobody sees, uses or pays for anybody else. No network."""
import asyncio
import json
import uuid

import httpx
import pytest

import backend.app as server
from backend import config, visitors

SERVER_KEY = "the-key-of-the-owner"


@pytest.fixture
def public(monkeypatch, tmp_path):
    used = []
    async def generate(prompt):
        run_id = "forge-" + uuid.uuid4().hex[:8]; place = visitors.folder(run_id); place.mkdir(parents=True); (place / "words.txt").write_text(prompt)
        yield {"type": "start", "run_id": run_id}
        for _ in range(4):
            visitors.ledger().reserve(run_id, 10); used.append((prompt, visitors.get_api_key())); await asyncio.sleep(.002)
        yield {"type": "done", "prompt": prompt}
    monkeypatch.setattr(visitors, "PUBLIC", True); monkeypatch.setattr(visitors, "own_key", lambda: SERVER_KEY); monkeypatch.setattr(config, "DATA", tmp_path); monkeypatch.setattr(config, "LEDGER", tmp_path / "budget.sqlite3")
    monkeypatch.setattr(server, "generate", generate); monkeypatch.setattr(server, "run_lock", server.Turns()); return used


async def ask(client, prompt, key=None, page="p"):
    return await client.post("http://localhost/api/generate", json={"prompt": prompt}, headers={"x-creature-forge": "1", "x-creature-page": page, **({"x-jev-key": key} if key else {})})


def together(*jobs, address=lambda i: f"10.0.0.{i}"):
    async def run():
        clients = [httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app, client=(address(i), 1))) for i in range(len(jobs))]
        try: return await asyncio.gather(*(ask(c, *job) for c, job in zip(clients, jobs)))
        finally: [await c.aclose() for c in clients]
    return asyncio.run(run())


def test_ten_visitors_at_once_each_use_only_their_own_key(public, tmp_path):
    replies = together(*((f"creature {i}", f"key-{i}") for i in range(10)))
    assert all(r.status_code == 200 and f'"creature {i}"' in r.text and "key-" not in r.text for i, r in enumerate(replies))
    assert len(public) == 40 and all(key == "key-" + prompt.split()[1] for prompt, key in public)
    assert not (tmp_path / "budget.sqlite3").exists() and not list((tmp_path / "passing").glob("*"))           # they pay themselves, and their words are not kept


def test_without_a_key_the_key_of_the_owner_is_never_used(public):
    reply, = together(("a wolf",)); assert reply.status_code == 503 and "key" in reply.json()["detail"] and not public and not server.run_lock.locked()


def test_a_shared_key_has_a_limit_for_each_and_for_all(public, monkeypatch):
    monkeypatch.setattr(visitors, "PER_DAY", 3); monkeypatch.setattr(visitors, "PER_VISITOR", 2)
    same = lambda i: "10.0.0.1"; codes = [together(("a wolf",), address=same)[0].status_code for _ in range(3)]
    assert codes == [200, 200, 503] and {key for _, key in public} == {SERVER_KEY}
    other = [together(("a fox",), address=lambda i: "10.0.0.2")[0] for _ in range(2)]
    assert [r.status_code for r in other] == [200, 503] and "tomorrow" in other[1].json()["detail"]
    assert together(("an owl", "key-9"))[0].status_code == 200                                                # an own key always works


def test_nobody_learns_about_the_owner_or_changes_the_key(public):
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app)) as c:
            return await c.get("http://localhost/api/info"), await c.post("http://localhost/api/settings/api-key", json={"api_key": "mine"}, headers={"x-creature-forge": "1"})
    info, change = asyncio.run(run()); assert not info.json()["key_configured"] and "budget" not in info.json() and SERVER_KEY not in info.text and change.status_code == 403


def test_one_visitor_cannot_take_all_the_places(public, monkeypatch):
    replies = together(*((f"creature {i}", "key-1", f"page {i}") for i in range(6)), address=lambda i: "10.0.0.1")
    codes = [r.status_code for r in replies]; assert codes.count(200) == 3 and codes.count(503) == 3
    assert together(("a wolf", "key-2"))[0].status_code == 200


def test_files_are_small_and_asked_for_only_once():
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app)) as c:
            first = await c.get("http://localhost/static/app.js"); return first, await c.get("http://localhost/static/app.js", headers={"if-none-match": first.headers["etag"]})
    first, second = asyncio.run(run()); assert first.headers["content-encoding"] == "gzip" and int(first.headers["content-length"]) < len(first.content) / 2
    assert second.status_code == 304 and not second.content


def test_too_much_is_refused():
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app)) as c:
            return await c.post("http://localhost/api/phenotype", content=json.dumps({"genome": {"x": "a" * 2_100_000}}), headers={"x-creature-forge": "1", "content-type": "application/json"})
    assert asyncio.run(run()).status_code == 413
