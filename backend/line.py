"""One open line to Jev, shared by every creature of this server.

Each creature used to open its own connection: about 0.2 s, and seconds when the address had to be looked up again. Now the line stays open,
and it is opened when somebody opens the page, so that the first question finds it ready. Opening it asks nothing, costs nothing and sends no key.
"""
from __future__ import annotations

import asyncio
import time
import weakref

import httpx2                                                   # comes with typesafe-sdk

ADDRESS = "https://api.typesafe.ai/"
EVERY, AT_MOST = 200, 900                                        # Jev keeps a quiet line open for more than four minutes: it is touched every so many seconds, for so long after the last visit
_lines: weakref.WeakKeyDictionary = weakref.WeakKeyDictionary()  # one for each event loop: the server has one, tests have many
_watch: dict = {"until": 0.0, "task": None}


def _context():
    try: from typesafe_sdk._core.client.aio.client import _ssl_context      # the kit's own, which is safe with several connections at once
    except ImportError: return httpx2.create_ssl_context()
    return _ssl_context()


def line() -> httpx2.AsyncClient:
    """The shared connections of this event loop. Each question brings its own key, so nothing of a visitor stays here."""
    loop = asyncio.get_running_loop(); held = _lines.get(loop)
    if held is None or held.is_closed:
        held = _lines[loop] = httpx2.AsyncClient(timeout=25, verify=_context(), limits=httpx2.Limits(max_connections=100, max_keepalive_connections=20, keepalive_expiry=EVERY * 3))
    return held


async def _knock() -> None:
    try: await line().head(ADDRESS, timeout=8)
    except Exception: pass                                       # the first question opens it then, as before


async def _stay() -> None:
    while time.monotonic() < _watch["until"]:
        await _knock(); await asyncio.sleep(EVERY)


def ready() -> None:
    """Somebody is here: open the line and keep it open for a while. Returns at once."""
    _watch["until"] = time.monotonic() + AT_MOST; task = _watch["task"]
    if task is None or task.done() or task.get_loop() is not asyncio.get_running_loop(): _watch["task"] = asyncio.get_running_loop().create_task(_stay())


async def close() -> None:
    task, _watch["task"], _watch["until"] = _watch["task"], None, 0.0
    if task and not task.done() and task.get_loop() is asyncio.get_running_loop(): task.cancel()
    if held := _lines.pop(asyncio.get_running_loop(), None): await held.aclose()
