"""A person wears something: plain cloth over chest, back, hips and legs, in the colour Jev found fitting or the words named."""
from __future__ import annotations

import re

WORN = r"clothes|clothing|outfit|shirt|t-shirt|suit|jacket|trousers|pants|dress|robe|tunic|uniform|jersey|sweater|cloak|garments?|overalls|raincoat|oilskins?"
BARE = r"naked|nude|undress\w*|topless|strip(?:ped)?"
TOP, LEGS = ("flank", "saddle", "belly"), ("leg_upper", "leg_lower")
FEMALE, MALE = r"wom[ae]n|lad(?:y|ies)|girls?|queens?|princess(?:es)?|witch(?:es)?|goddess(?:es)?|mothers?|grandmothers?|nuns?|duchess|mermaids?|\w+woman|she|her", r"m[ae]n|gentlem[ae]n|boys?|kings?|princes?|wizards?|gods?|fathers?|grandfathers?|monks?|merm[ae]n|\w+man|he|his|him"

PERSON = r"wom[ae]n|m[ae]n|gentlem[ae]n|lad(?:y|ies)|girls?|boys?|persons?|people|humans?|somebody|someone|child(?:ren)?|mothers?|fathers?|grand(?:mother|father|ma|pa)s?|queens?|kings?|princess(?:es)?|princes?"      # a postman is a job, a man is a person


def figure(prompt: str) -> str | None:
    """What the words say about the person: whichever is named first."""
    m = re.search(rf"\b(?:(?P<w>{FEMALE})|(?P<m>human|{MALE}))\b", prompt.lower()); return None if not m or m["m"] == "human" else "woman" if m["w"] else "human"


def wear(ph: dict, colour: str | None) -> None:
    """Remember the garment. It is drawn last, so nothing an edit does to the skin can take it off."""
    from .phenotype import COLORS, linear
    from .revise import person
    ph["clothes"] = {"color": [round(x, 5) for x in linear(COLORS.get(colour) or "59616b")]}


def bare(ph: dict) -> bool:
    """Whether a person's own skin or a woman's figure would show without the clothes. Those stay covered."""
    from .revise import person
    who = person(ph["plan"]); own = ph["second"] if who and who.get("owner") and ph["second"] else ph
    return bool(who) and (not who.get("beast") or own["cover"] in {"skin", "wet"} or who["part"].endswith("_woman"))


def dressed(ph: dict, named: bool, human_skin: bool) -> bool:
    """Whether this body wears something. An animal that only stands like a person (`beast`) wears its own coat, unless somebody named
    clothes for it, or what would show is a person's skin or a woman's figure: those stay covered."""
    from .revise import person
    who = person(ph["plan"]); return bool(who) and (not who.get("beast") or named or human_skin or who["part"].endswith("_woman"))


def drawn(ph: dict) -> dict:
    """Cloth over the trunk and thighs of every human body whose own bare skin would show there."""
    from .revise import person
    who, kept = person(ph["plan"]) if ph.get("plan") else None, ph.get("clothes")
    if not kept: return ph
    if not who: return shirt(ph)
    own = ph["second"]["coat"] if who.get("owner") and ph["second"] else ph["coat"]; bare = (ph["second"].get("cover") if own is not ph["coat"] else None) or ph["cover"]
    if bare not in {"skin", "wet"} and not ph["material"] and bare not in {"stone", "metal", "bark"}: return shirt(ph, own) if kept.get("always") else ph
    solid = ph["material"] or bare in {"stone", "metal", "bark"}; skin = {r: list(own[r]) for r in (*TOP, *LEGS, "paw", "pad")}; looks = ph.get("looks") or {}
    def cut(r):                                              # the cloth's colour here; none where the body itself was given another material
        part = {"flank": "body", "saddle": "back", "belly": "belly"}.get(r, "legs")
        if any((looks.get(q) or {}).get("material") for q in ({"body", part} if r in TOP else {"legs"})): return None
        return kept["parts"][r] if r in kept.get("parts", {}) else [x * (1.0 if r in TOP else .42) for x in kept["color"]]
    cloth = lambda r, c: [round(x * .5, 5) for x in own[r][:3]] + [0, *(round(x * .4, 5) for x in own[r][4:7]), own[r][7], *(round(x * .4, 5) for x in own[r][8:11]), own[r][11]] if solid else [round(x, 5) for x in c] + [0, *(round(x * .8, 5) for x in c), 0, *(round(x * .5, 5) for x in c), 0]
    new = {r: cloth(r, cut(r)) for r in (*TOP, *(LEGS if who is ph["plan"]["trunk"] else ())) if cut(r) is not None}
    if ph.get("looks") is None: ph["looks"] = {}
    arms = ph["looks"].setdefault("arms", {}); arms["coat"] = {**{r: skin[r] for r in (*LEGS, "paw", "pad")}, **{r: new.get(r) or skin[r] for r in TOP}, **(arms.get("coat") or {})}
    own.update(new); return ph


def shirt(ph: dict, own: dict | None = None) -> dict:
    """A plain shirt: cloth over chest, back and belly, the creature's own coat everywhere else."""
    own = own or (ph["second"]["coat"] if ph["plan"]["trunk"].get("owner") and ph["second"] else ph["coat"]); c = ph["clothes"]["color"]
    own.update({r: [*(round(x, 5) for x in c), 0, *(round(x * .8, 5) for x in c), 0, *(round(x * .5, 5) for x in c), 0] for r in TOP}); return ph
