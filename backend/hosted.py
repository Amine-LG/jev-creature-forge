"""The hosted site: the same app, open to everybody, with the site's own key behind limits. Off unless FORGE_HOSTED=1.

Every number is a setting of the server, so changing one needs no new build. What spends money lives in money.py, who is
asking in door.py, answers given before in saved.py, sentences we do not make in polite.py, the runs that are kept in runs.py."""
from __future__ import annotations

import os

from . import about, config
from .assets import UPDATED

ON = os.environ.get("FORGE_HOSTED") == "1"
number = lambda name, default: max(0, type(default)(os.environ.get(name) or default))

PER_VISITOR = number("FORGE_DAY_PER_VISITOR", 15)               # typed creations and edits, each UTC day
PER_ADDRESS = number("FORGE_DAY_PER_ADDRESS", 100)              # the same for one internet connection: an office, a school, a part of a mobile network
ADDRESS_USD = number("FORGE_DAY_USD_PER_ADDRESS", 0.15)         # and what one connection may spend each UTC day; whichever of the two comes first
DAY_USD = number("FORGE_DAY_USD", 1.00)                         # what everybody together may spend each UTC day
TOTAL_USD = number("FORGE_TOTAL_USD", 3.90)                     # and in all, until somebody raises it
KEEP_DAYS = number("FORGE_KEEP_DAYS", 0)                       # how long a run is kept with its sentence, to look into what went wrong (runs.py); 0 keeps none, and the page says which
MONEY = config.DATA / "money.sqlite3"                           # made once, on purpose: python -m backend.money start

COOKIE_SECRET = os.environ.get("FORGE_COOKIE_SECRET", "")       # at least 32 letters; without it nobody can type a creature
TURNSTILE_SITE = os.environ.get("FORGE_TURNSTILE_SITE_KEY", "")  # public, goes to the page
TURNSTILE_SECRET = os.environ.get("FORGE_TURNSTILE_SECRET_KEY", "")
REPO = about.ABOUT["repo"] if about.ABOUT["repo"].startswith("http") else "https://" + about.ABOUT["repo"]

# What the page is told when something is refused: a code it can act on and a sentence for the visitor.
SAYS = {
    "visitor_limit": "You have made your {per_visitor} creatures and changes for today. More tomorrow.",
    "address_limit": "Your internet connection has used its creatures and changes for today. More tomorrow.",
    "day_budget": "Today's budget for new creatures is used up. It refills at midnight UTC.",
    "total_budget": "The budget for new creatures on this site is used up.",
    "opens_soon": "Creating opens soon. Until then you can open the ready-made creatures, let them dance and change them by hand.",      # the site has no key yet
    "jev_off": "Jev is resting right now, so nothing new can be made here.",
    "jev_down": "Jev cannot be reached right now. Try again in a few minutes.",
    "check_needed": "One quick check that you are a person, then your creature is made.",
    "check_failed": "The check that you are a person did not work. Reload the page and try again.",
    "too_fast": "That was a lot at once. Wait a moment and try again.",
    "not_allowed": "Let's not make that one. Try another creature.",
    "own_key": "This site does not take keys. To use your own, run Creature Forge yourself.",
    "not_here": "This is only possible when you run Creature Forge yourself.",
    "updated": UPDATED,
}
STATUS = {"visitor_limit": 429, "address_limit": 429, "too_fast": 429, "check_needed": 403, "check_failed": 403, "own_key": 403, "not_here": 403, "not_allowed": 422, "updated": 410}
REFILLS = {"visitor_limit", "address_limit", "day_budget"}      # these end at midnight UTC


def says(code: str) -> str: return SAYS[code].format(per_visitor=PER_VISITOR)
