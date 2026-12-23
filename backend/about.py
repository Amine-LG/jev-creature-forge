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


@lru_cache(maxsize=2)
def _page(stamp: int, site: str) -> str:
    text = (ROOT / "static/index.html").read_text("utf-8")
    return text.replace('name="forge-address" content=""', f'name="forge-address" content="{html.escape(ADDRESS, quote=True)}"').replace("http://127.0.0.1:8050/", f"{site}/")


def page(site: str) -> str:
    """The page with the address of this site in it: the preview of a link needs the whole address of its picture."""
    return _page((ROOT / "static/index.html").stat().st_mtime_ns, html.escape(site, quote=True))
