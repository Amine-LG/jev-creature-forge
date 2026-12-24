import asyncio
import time
from http.cookies import SimpleCookie

import pytest
from starlette.requests import Request
from starlette.responses import Response

from backend import door, hosted, visitors

SECRET = "s" * 40


@pytest.fixture(autouse=True)
def site(monkeypatch):
    now = [1_800_000_000.0]
    monkeypatch.setattr(hosted, "COOKIE_SECRET", SECRET)
    monkeypatch.setattr(hosted, "TURNSTILE_SECRET", "turnstile-secret")
    monkeypatch.setattr(visitors, "BEHIND_PROXY", False)
    monkeypatch.setattr(visitors, "HOSTS", ["forge.example.org"])
    monkeypatch.setattr(door, "clock", lambda: now[0])
    monkeypatch.setattr(door, "ticks", lambda: now[0])
    monkeypatch.setattr(door, "MINUTE", {"ask": 6, "work": 60, "check": 10, "read": 600})
    monkeypatch.setattr(door, "SITE_MINUTE", {"work": 600})
    door._buckets.clear(); door._site.clear()
    return now


def request(cookie=None, client="203.0.113.7", forwarded=(), host="forge.example.org"):
    headers = [(b"host", host.encode())] + [(b"x-forwarded-for", f.encode()) for f in forwarded]
    for value in [cookie] if isinstance(cookie, str) else cookie or []:
        headers.append((b"cookie", value.encode("latin-1")))
    return Request({"type": "http", "method": "GET", "path": "/", "query_string": b"", "scheme": "https",
                    "server": (host, 443), "client": (client, 1) if client else None, "headers": headers})


def given(visitor, checked=None):
    response = Response(); door.give(response, visitor, checked)
    jar = SimpleCookie(); jar.load(response.headers["set-cookie"])
    return f"forge_visitor={jar['forge_visitor'].value}", response.headers["set-cookie"]


def test_new_then_known_then_checked():
    first = door.who(request())
    assert first.new and not first.checked and len(first.id) == 32 and door.who(request()).id != first.id
    cookie, header = given(first)
    for part in ("HttpOnly", "SameSite=lax", "Path=/", "Secure", "Max-Age=2592000"): assert part in header
    again = door.who(request(cookie))
    assert (again.id, again.new, again.checked) == (first.id, False, False)
    checked = door.who(request(given(again, True)[0]))
    assert checked.checked and checked.id == first.id
    assert door.who(request(given(checked)[0])).checked                  # None keeps the check
    assert not door.who(request(given(checked, False)[0])).checked


@pytest.mark.parametrize("host", ["localhost", "127.0.0.1", "testserver"])
def test_no_secure_at_home(host):
    assert "Secure" not in given(door.who(request(host=host)))[1]


def test_forged_changed_swapped():
    a, b = (given(door.who(request()), True)[0] for _ in range(2))
    one, two = a.split("=")[1].split("."), b.split("=")[1].split(".")
    bad = [".".join([two[0], *one[1:]]), ".".join([*one[:3], two[3]]), ".".join([one[0], one[1], str(int(one[2]) + 1), one[3]]),
           ".".join([*one[:3], "0" * 64]), ".".join([*one[:3], door._mac("address", ".".join(one[:3]))]), "", "x", "é" * 64,
           "a.b.c.d", "1" * 5000, a.split("=")[1] + "x", '"' + a.split("=")[1]]
    for value in bad:
        v = door.who(request("forge_visitor=" + value))
        assert v.new and not v.checked, value


def test_two_cookies_of_one_name():
    cookie = given(door.who(request()), True)[0]
    for sent in (f"forge_visitor=junk; {cookie}", f"{cookie}; forge_visitor=junk", ["forge_visitor=junk", cookie], ";;;=; forge_visitor"):
        door.who(request(sent))
    assert door.who(request(f"other=1; forge_visitor=junk; {cookie}")).checked


def test_expiry_and_future(site):
    cookie = given(door.who(request()), True)[0]
    site[0] += door.CHECK_LASTS - 1; assert door.who(request(cookie)).checked
    site[0] += 1; assert not door.who(request(cookie)).checked and not door.who(request(cookie)).new
    site[0] += door.LASTS - door.CHECK_LASTS; assert door.who(request(cookie)).new
    site[0] -= door.LASTS + 3600; assert door.who(request(cookie)).new      # from the future


def test_secret_changed_or_too_short(monkeypatch):
    before = door.who(request()); cookie = given(before, True)[0]
    monkeypatch.setattr(hosted, "COOKIE_SECRET", "t" * 40)
    after = door.who(request(cookie))
    assert after.new and after.address != before.address
    for short in ("", "s" * 31):
        monkeypatch.setattr(hosted, "COOKIE_SECRET", short)
        assert not door.who(request(given(door.who(request()), True)[0])).checked
        assert not door.who(request(cookie)).checked


def test_addresses():
    at = lambda client, **kw: door.who(request(client=client, **kw)).address
    assert at("203.0.113.7") == at("203.0.113.7") == at("::ffff:203.0.113.7") != at("203.0.113.8")
    assert at("2001:db8:1:2::1") == at("2001:db8:1:2:ffff:ffff:ffff:ffff") == at("2001:db8:1:2::9%eth0") != at("2001:db8:1:3::1")
    assert at("nonsense") == at("") == at(None) == at("1.2.3.4:80")
    assert "203.0.113.7" not in at("203.0.113.7")
    assert at("203.0.113.7") == door._mac("address", "203.0.113.7")[:32]     # nothing of this process in it


def test_forwarded_for(monkeypatch):
    at = lambda *f: door.who(request(client="10.0.0.1", forwarded=f)).address
    direct = at()
    assert at("198.51.100.1") == direct                                      # not believed
    monkeypatch.setattr(visitors, "BEHIND_PROXY", True)
    real = at("198.51.100.1")
    assert real != direct and at("6.6.6.6, 198.51.100.1") == real and at("6.6.6.6", "198.51.100.1") == real
    assert at("") == direct


def answer(monkeypatch, result, token="token", asked=None, **kw):
    async def fake(data):
        if asked is not None: asked.append(data)
        if isinstance(result, BaseException): raise result
        return result
    monkeypatch.setattr(door, "siteverify", fake)
    return asyncio.run(door.verify(token, request(**kw)))


def test_verify_yes(monkeypatch):
    good = {"success": True, "hostname": "forge.example.org", "action": "make"}
    asked = []
    assert answer(monkeypatch, good, asked=asked)
    assert asked == [{"secret": "turnstile-secret", "response": "token", "remoteip": "203.0.113.7"}]
    assert answer(monkeypatch, {k: good[k] for k in ("success", "hostname")})
    monkeypatch.setattr(visitors, "HOSTS", [])
    assert answer(monkeypatch, {"success": True, "hostname": "example.com"})


@pytest.mark.parametrize("result", [
    {"success": False}, {"success": "true", "hostname": "forge.example.org"}, {"success": 1, "hostname": "forge.example.org"},
    {"success": True}, {"success": True, "hostname": "evil.example"}, {"success": True, "hostname": "forge.example.org", "action": "login"},
    {}, [], None, "yes", ValueError("not JSON"), TimeoutError(), OSError("down"), RuntimeError("token")])
def test_verify_no(monkeypatch, result):
    assert answer(monkeypatch, result) is False


def test_verify_asks_nothing_without_token_or_secret(monkeypatch):
    good, asked = {"success": True, "hostname": "forge.example.org"}, []
    for token in ("", "x" * 2049, None, 5): assert not answer(monkeypatch, good, token, asked)
    monkeypatch.setattr(hosted, "TURNSTILE_SECRET", "")
    assert not answer(monkeypatch, good, asked=asked) and not asked
    monkeypatch.setattr(hosted, "TURNSTILE_SECRET", "s")
    assert answer(monkeypatch, good, "x" * 2048)


def test_burst_and_refill(site):
    assert [door.wait(request(), "ask") for _ in range(6)] == [0] * 6
    assert door.wait(request(), "ask") == 10 == door.wait(request(), "ask")     # refusals are not counted
    assert door.wait(request(client="203.0.113.99"), "ask") == 0
    assert door.wait(request(), "read") == 0
    site[0] += 10; assert door.wait(request(), "ask") == 0 and door.wait(request(), "ask") > 0
    site[0] += 3600; assert [door.wait(request(), "ask") for _ in range(7)].count(0) == 6
    assert all(door.wait(request(), "read") == 0 for _ in range(150))


def test_whole_site_limit_and_zero(monkeypatch, site):
    monkeypatch.setattr(door, "SITE_MINUTE", {"work": 100})
    went = [door.wait(request(client=f"10.0.{i}.1"), "work") for i in range(150)]
    assert went.count(0) == 100 and went[-1] > 0
    site[0] += 60; assert door.wait(request(), "work") == 0
    monkeypatch.setattr(door, "MINUTE", {**door.MINUTE, "ask": 0})
    assert door.wait(request(), "ask") == 60


def test_memory_stays_bounded_in_a_flood(monkeypatch):
    monkeypatch.setattr(door, "address", lambda r: r)                        # the store only
    start = time.perf_counter()
    for i in range(100_000): door.wait(i, "read")
    assert len(door._buckets) == door.ADDRESSES and time.perf_counter() - start < 10
    assert next(reversed(door._buckets)) == 99_999


def test_the_proof_of_an_invitation_holds_for_one_visitor_and_one_link():
    visitor = door.who(request()); response = Response(); door.give_invite(response, visitor, "hash-of-the-link"); header = response.headers["set-cookie"]
    for part in ("HttpOnly", "SameSite=lax", "Path=/", "Secure", "Max-Age=2592000"): assert part in header
    value = header.split(";")[0].split("=")[1]; cookie = given(visitor)[0]
    back = door.who(request(f"{cookie}; forge_invite=junk; forge_invite={value}; forge_invite=é"))
    assert back.invites == (value,) and door.holds(back.id, back.invites, "hash-of-the-link")
    assert not door.holds(back.id, back.invites, "hash-of-a-new-link") and not door.holds("f" * 32, back.invites, "hash-of-the-link") and not door.holds(back.id, (), "hash-of-the-link")
