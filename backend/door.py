"""Who is asking on the hosted site (hosted.py): a signed cookie, a keyed hash of the internet address, the Turnstile
check that the visitor is a person, and limits for each minute. No address, token or secret is ever stored or logged."""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import ipaddress
import math
import re
import secrets
import threading
import time
from collections import Counter, OrderedDict
from typing import NamedTuple

import httpx2                                                   # comes with typesafe-sdk

from . import hosted, visitors

COOKIE, INVITE = "forge_visitor", "forge_invite"
LASTS, CHECK_LASTS, SKEW = 30 * 86400, 12 * 3600, 60            # seconds; SKEW lets the clock be set back a little
SHAPE = re.compile(r"([0-9a-f]{32})\.([0-9]{1,12})\.([0-9]{1,12})\.([0-9a-f]{64})")    # id, made, checked, signature
LOCAL = {"localhost", "127.0.0.1", "testserver"}                # plain http, so no Secure there
SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
ACTION = "make"
MINUTE = {kind: hosted.number(f"FORGE_MINUTE_{kind.upper()}", default) for kind, default in (("ask", 30), ("work", 300), ("check", 30), ("read", 1500))}
SITE_MINUTE = {"work": hosted.number("FORGE_MINUTE_WORK_ALL", 600)}     # so many addresses together cannot fill the processor
WORKING = {"mine": hosted.number("FORGE_WORK_AT_ONCE", 4), "all": hosted.number("FORGE_WORK_AT_ONCE_ALL", 12)}      # creatures being worked out at the same moment for one address, and for everybody: each takes memory and the processor
PATIENCE, SLOWEST = 8, 20                                       # seconds a request waits for its place, before anything of it is read; and seconds it then has to arrive whole
ADDRESSES = 5000                                                # remembered at most; the one unused longest goes first

clock, ticks = time.time, time.monotonic
_passing = secrets.token_bytes(32)                              # signs while there is no real secret; nobody is checked then
_buckets: OrderedDict[str, dict] = OrderedDict()                # address -> kind -> (tokens, when)
_site: dict[str, tuple[float, float]] = {}
_working: Counter = Counter()                                   # address -> requests being worked out now
_lock = threading.Lock()


class Visitor(NamedTuple):
    id: str
    address: str
    checked: bool
    new: bool
    made: int = 0                                               # the rest is what give() needs to write the cookie again
    checked_at: int = 0
    secure: bool = True
    invites: tuple = ()                                         # the proofs of an invitation that this request carries


def _real() -> bool: return len(hosted.COOKIE_SECRET) >= 32


def _mac(label: str, text: str) -> str:
    key = hosted.COOKIE_SECRET.encode("utf-8", "surrogateescape") if _real() else _passing
    return hmac.new(key, f"{label}:{text}".encode(), hashlib.sha256).hexdigest()


def scrambled(label: str, text: str) -> str:
    """Always the same for the same text, and nobody without the secret can tell which text it was."""
    return _mac(label, text)


def _host(request) -> str:
    """The internet address as the server sees it. X-Forwarded-For only from our own proxy, and only its last entry."""
    ahead = ",".join(request.headers.getlist("x-forwarded-for")).split(",")[-1].strip() if visitors.BEHIND_PROXY else ""
    return ahead or (request.client.host if request.client else "")


def _parsed(host: str):
    try: ip = ipaddress.ip_address(host.split("%")[0])
    except ValueError: return None
    return getattr(ip, "ipv4_mapped", None) or ip


def address(request) -> str:
    """One internet connection: the same after a restart, and nobody without the secret can tell which. IPv6 by /64,
    because one household holds all of it. What cannot be read shares one bucket."""
    ip = _parsed(_host(request))
    if ip is None: group = "unknown"
    elif ip.version == 6: group = str(ipaddress.ip_network((int(ip) >> 64 << 64, 64)))
    else: group = str(ip)
    return _mac("address", group)[:32]


def _cookie(request, now: float):
    """The first cookie of ours that holds: (id, made, checked_at). Anything else is as if it were not there."""
    for header in request.headers.getlist("cookie"):
        for pair in header.split(";"):
            name, _, value = pair.strip().partition("=")
            if name != COOKIE or len(value) > 200 or not (found := SHAPE.fullmatch(value)): continue
            body, mac = value.rsplit(".", 1)
            if not hmac.compare_digest(mac, _mac("cookie", body)): continue
            ident, made, checked = found[1], int(found[2]), int(found[3])
            if now - made < LASTS and made <= now + SKEW and checked <= now + SKEW: return ident, made, checked
    return None


def _invites(request) -> tuple:
    found = (value for header in request.headers.getlist("cookie") for name, _, value in (pair.strip().partition("=") for pair in header.split(";")) if name == INVITE)
    return tuple(value for value in found if re.fullmatch("[0-9a-f]{64}", value))[:8]


def proof(ident: str, stored: str) -> str:
    """That this visitor came with the invite link whose hash is kept. Worth nothing for another visitor or after a new link."""
    return _mac("invite", f"{ident}:{stored}")


def holds(ident: str, invites: tuple, stored: str) -> bool:
    return any(hmac.compare_digest(value, proof(ident, stored)) for value in invites)


def who(request) -> Visitor:
    now, secure = clock(), request.url.hostname not in LOCAL
    if found := _cookie(request, now):
        ident, made, at = found
        return Visitor(ident, address(request), _real() and at > 0 and now - at < CHECK_LASTS, False, made, at, secure, _invites(request))
    return Visitor(secrets.token_hex(16), address(request), False, True, int(now), 0, secure)


def give(response, visitor: Visitor, checked: bool | None = None) -> None:
    """Set the cookie. checked=True: the check was passed just now; False: forget it; None: leave it as it was."""
    now = int(clock())
    at = visitor.checked_at if checked is None else now if checked else 0
    body = f"{visitor.id}.{visitor.made or now}.{at}"
    response.set_cookie(COOKIE, f"{body}.{_mac('cookie', body)}", max_age=LASTS, path="/", httponly=True, samesite="lax", secure=visitor.secure)


def give_invite(response, visitor: Visitor, stored: str) -> None:
    response.set_cookie(INVITE, proof(visitor.id, stored), max_age=LASTS, path="/", httponly=True, samesite="lax", secure=visitor.secure)


async def siteverify(data: dict):
    """The one call to Cloudflare; tests put their own in its place."""
    async with httpx2.AsyncClient(timeout=6) as client:
        return (await client.post(SITEVERIFY, data=data)).json()


async def verify(token: str, request) -> bool:
    """True only when Cloudflare says so, for this site. Every doubt is a no."""
    if not hosted.TURNSTILE_SECRET or not isinstance(token, str) or not 0 < len(token) <= 2048: return False
    data = {"secret": hosted.TURNSTILE_SECRET, "response": token}
    if ip := _parsed(_host(request)): data["remoteip"] = str(ip)
    try:
        answer = await asyncio.wait_for(siteverify(data), 6)     # in all, not only for each read
        return (answer["success"] is True and (not visitors.HOSTS or answer.get("hostname") in visitors.HOSTS)
                and answer.get("action") in (None, "", ACTION))
    except Exception:                                            # no words of it: they could quote the token
        return False


def _filled(held, per_minute: int, now: float) -> float:
    """What a bucket holds now. It takes a minute's worth at once and refills evenly."""
    if held is None: return float(per_minute)
    return min(per_minute, held[0] + (now - held[1]) * per_minute / 60)


def wait(request, kind: str) -> int:
    """0: go, and it is counted. Otherwise the seconds until it would be allowed; a refusal is not counted."""
    mine, all_ = MINUTE[kind], SITE_MINUTE.get(kind)
    who_ = address(request)
    with _lock:
        now = ticks()
        held = _buckets.get(who_)
        if held is None:
            held = _buckets[who_] = {}
            while len(_buckets) > ADDRESSES: _buckets.popitem(last=False)
        else: _buckets.move_to_end(who_)
        wanted = [(held, mine)] + ([(_site, all_)] if all_ is not None else [])
        left = [_filled(bucket.get(kind), limit, now) for bucket, limit in wanted]
        seconds = max((math.ceil((1 - n) * 60 / limit) if limit else 60) if n < 1 else 0 for n, (_, limit) in zip(left, wanted))
        for n, (bucket, _) in zip(left, wanted): bucket[kind] = (n if seconds else n - 1, now)
        return seconds


async def begin_work(request) -> str | None:
    """A place for one request that has to be worked out. It waits while this address or all together have too many under way; None when that takes too long. To be given back with end_work()."""
    who_, until = address(request), time.monotonic() + PATIENCE
    while _working[who_] >= WORKING["mine"] or _working.total() >= WORKING["all"]:
        if time.monotonic() >= until: return None
        await asyncio.sleep(.05)
    _working[who_] += 1; return who_


def end_work(who_: str) -> None:
    _working[who_] -= 1
    if _working[who_] <= 0: del _working[who_]
