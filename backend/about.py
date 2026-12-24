"""Who made this and which version it is. Written down once, in static/about.js, where the page reads it too."""
from __future__ import annotations

import html
import os
import re
from functools import lru_cache

from .config import ROOT

ABOUT = dict(re.findall(r"^  (\w+): '([^']*)',$", (ROOT / "static/about.js").read_text("utf-8"), re.M))
VERSION = ABOUT["version"]
# What stands on cards and pictures, without https://. Empty: the address of the repository.
ADDRESS = re.sub(r"^https?://|/+$", "", os.environ.get("FORGE_ADDRESS", "").strip())[:80]


@lru_cache(maxsize=4)
def _page(stamp: int, site: str, state: str, own_key: bool) -> str:
    text = (ROOT / "static/index.html").read_text("utf-8")
    if not own_key: text = re.sub(r"[ \t]*<!-- own key -->.*?<!-- /own key -->\n?", "", text, flags=re.S).replace("<html ", "<html data-hosted ", 1)
    if state: text = text.replace('"/static/', f'"/static/{state}/')
    return text.replace('name="forge-address" content=""', f'name="forge-address" content="{html.escape(ADDRESS, quote=True)}"').replace("http://127.0.0.1:8050/", f"{site}/")


def page(site: str, state: str = "", own_key: bool = True) -> str:
    """The page with the address of this site in it: the preview of a link needs the whole address of its picture. `state` is the version of its files on a
    public site (assets.py). Without `own_key` nothing in it takes a key or speaks of one: the hosted site never sends that part."""
    return _page((ROOT / "static/index.html").stat().st_mtime_ns, html.escape(site, quote=True), state, own_key)
