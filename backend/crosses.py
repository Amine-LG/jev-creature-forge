"""What each measured animal is built like, and what it can lend to another body: facts in tables. Which animals a sentence
speaks of is Jev's to say (questions.py); no name is looked for here."""
from __future__ import annotations

from .bodies_water import SMOOTH, form
from .species import families, having, library

HUMAN, MIX, LIMIT = "human", "mix", 3
OWNERS = ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin", "owner_tail", "owner_extras", "owner_posture", "owner_behaviour")


# What the data says about families (library/measures/families.json) and about single animals (tools/species/rows.txt).
BODY = {k: tuple(v) for k, v in families("body").items()}                                       # scheme, legs, free arms, tail style, covering
EXCEPTIONS = {k: tuple(v.split("+")) for k, v in having("build").items()}                       # animals built unlike the rest of their family
FLIERS, FLIGHTLESS, LEATHER = set(families("lends_wings")), {k for k, v in having("wings").items() if v == "hidden"}, {k for k, v in having("wings").items() if v == "bare_skin"}
EARS = set(families("outer_ears"))


def family(source: str) -> str:
    return HUMAN if source == HUMAN else library()[source]["family"] if source in library() else "generalized"


def body(source: str) -> dict:
    row = EXCEPTIONS.get(source) or BODY.get(family(source), ("standing_on_legs", "four", "none", "short", "fur"))
    known = dict(zip(("scheme", "legs", "arms", "tail", "surface"), row))
    if source not in EXCEPTIONS and source in library() and known["surface"] in {"fur", "skin"}: known["surface"] = "fur" if library()[source]["coat"].get("hair_mm") else "skin"          # its own measured hair decides, not its family
    return {**known, "surface": "skin"} if form(source) in SMOOTH else known


# What people know an animal by when its measurements alone would not tell: parts it can lend, most telling first.
SPECIAL = {k: tuple(v.split("+")) for k, v in having("known").items()}


def extras(source: str) -> str | None:
    """What a source can lend besides its body: wings, horns or neither."""
    if source in LEATHER or family(source) in FLIERS and source not in FLIGHTLESS: return "wings"
    return "horns" if source in library() and library()[source]["axes"].get("horns") else None


def wings(source: str) -> str:
    """How the wings a source lends are built."""
    return "bat" if source in LEATHER else "insect" if family(source) == "insect" else "feathered"


def name(source: str) -> str:
    return "human" if source == HUMAN else library()[source]["name"].lower()


def a(word: str) -> str: return f"{'an' if word[0] in 'aeiou' else 'a'} {word}"


def animals(ids=None) -> dict[str, str]:
    rows = {k: name(k).capitalize() for k in (ids or library())}
    return rows if ids else {**rows, HUMAN: "A human being"}
