"""Body plans that are not four legs under a back: a ring of arms, or one torso rising from another.

bodyplan.py first works out limbs, head and proportions. When Jev's answers say the body is organised differently, this
module lays it out again: which skeleton comes first, what stands on it, and which owner each part belongs to.
Owner 0 is the lower or carrying animal, owner 1 the other one; the skin uses it to let one coat invade the other.
"""
from __future__ import annotations

from .crosses import HUMAN, MIX, family
from .levels import target

NOBODY = {None, "none", MIX}
COUNT = {k: i for i, k in enumerate(("none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"))} | {"many": 8}
SPREAD = (.10, .16, .26, .42, .70)                    # how far one coat reaches into the other, in body heights
RISE = {"equine": 1.42, "ungulate": 1.30, "feline": 1.34, "canine": 1.30, "bear": 1.46}         # an upper body whose shoulders suit the chest it grows from
OWLS = {"barn_owl", "great_horned_owl", "snowy_owl"}


def owner(a, part: str) -> str | None:
    v = a[f"owner_{part}"]; return None if v in NOBODY else v


def human_build(a) -> str:
    return "woman" if a["human_build"] == "woman" else "human"


def restage(plan: dict, a, state: dict) -> None:
    """Rewrites the plan in place for the two schemes that need another skeleton."""
    scheme = a["body_scheme"]; head, torso, lower = owner(a, "head"), owner(a, "torso"), owner(a, "hind_limbs"); state["owners"] = None
    if head == HUMAN: upper_head(plan, a)
    if scheme == "stacked_torso" and torso == HUMAN and lower not in {None, HUMAN}: stacked(plan, a, state, lower)
    elif scheme == "ring_of_arms": ring(plan, a, state, torso, lower or owner(a, "front_limbs"))


def upper_head(plan: dict, a) -> None:
    head = plan["heads"][0]; head.update(part=f"head_{human_build(a)}", axes={}, size=1.0); head.pop("beak", None); head.pop("ears", None)
    plan["eyes"] = {"count": 2, "size": 1.0} if not a.said("eye_count") else {**plan["eyes"], "size": 1.0, "disc": 0}
    a.because("head", "A human face, of nobody in particular", "owner_head")


def stacked(plan: dict, a, state: dict, lower: str) -> None:
    part = plan["trunk"]["part"].split("_", 1)[1]; size = RISE.get(part, 1.35)
    plan["trunk"].update(part=f"barrel_{part}", pitch=0.0, arch=0.0, neck={}); plan["trunk"].pop("chest", None)
    plan["limbs"] = [l for l in plan["limbs"] if l["role"] == "leg"]; arms = bool(COUNT.get(a["arm_count"], 2))
    plan["rise"] = {"part": f"{'bust' if arms else 'trunk'}_{human_build(a)}", "size": size, "seat": [-.03, .03], "owner": 1, "arms": {"drop": .42, "bend": .35}}
    plan["heads"][0].update(size=size, owner=1); plan["back"] = []; tail = owner(a, "tail")
    if tail and plan.get("tail") and family(tail) in RISE: plan["tail"].update(part=f"tail_{family(tail)}", length=1.0, thick=1.0)
    state["owners"] = {"first": lower, "second": HUMAN, "seam": "waist"}
    a.why.pop("neck", None); a.because("body", f"Two bodies in one: a human torso rises from the chest of the {a.name(lower)}", "body_scheme"); a.because("body", "They meet at the waist, where muscle runs from one spine to the other", "cross_seam")


def ring(plan: dict, a, state: dict, torso: str | None, arms_from: str | None) -> None:
    count = COUNT.get(a["arm_count"], 0) or COUNT.get(a["leg_count"], 0) or 8; count = min(12, max(3, count))
    plan["limbs"], plan["back"] = [], []; plan.pop("tail", None); owl = torso in OWLS or torso and family(torso) == "avian"
    if owl:
        plan["trunk"] = {"part": "trunk_owl", "size": 1.5, "pitch": .45, "owner": 1}; state["folded"] = True; head = plan["heads"][0]; own = owner(a, "head")
        if own and family(own) == "avian": head.update(part="head_owl", size=1.5, axes={}); head.pop("beak", None); head.pop("ears", None); plan["eyes"] = {"count": 2 if not a.said("eye_count") else plan["eyes"]["count"], "size": 1.25 if own in OWLS else .9}
        head["owner"] = 1
    plan["ring"] = {"count": count, "stand": .46, "length": round(1.55 * a.factor("arm_length"), 3), "thick": round(1.45 * (8 / count) ** .35, 3), "radius": .19, "owner": 0}
    state["owners"] = {"first": arms_from, "second": torso, "seam": "waist"} if arms_from and torso and arms_from != torso else None
    a.why.pop("legs", None); a.why.pop("tail", None); a.because("legs", f"{count} arms spread in a ring under the body, joined by a web of skin", "body_scheme")


def edge(a, state: dict) -> dict:
    """How the two skins meet: how wide the mixed zone is and which owner pushes further."""
    first, second = state["owners"]["first"], state["owners"]["second"]; skin = a["owner_skin"]
    spread = target(SPREAD, a["cross_spread"] or 0); push = .10 if skin == second else -.10 if skin == first else 0.0
    if state["owners"]["seam"] == "waist" and human_build(a) == "woman" and second == HUMAN: push = min(push, -.34)      # the other animal's coat covers the chest
    return {"spread": spread, "shift": push}
