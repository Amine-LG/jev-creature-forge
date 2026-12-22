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
HARD = {"arachnid", "crustacean", "insect"}                       # animals that wear their skeleton outside
OWLS = {"barn_owl", "great_horned_owl", "snowy_owl"}


def owner(a, part: str) -> str | None:
    v = a[f"owner_{part}"]; return None if v in NOBODY else v


def human_build(a) -> str:
    return "woman" if a["human_build"] == "woman" else "human"


def restage(plan: dict, a, state: dict) -> None:
    """Rewrites the plan in place for the two schemes that need another skeleton."""
    scheme = a["body_scheme"]; head, torso, lower = owner(a, "head"), owner(a, "torso"), owner(a, "hind_limbs"); state["owners"] = None
    if head == HUMAN: upper_head(plan, a)
    if scheme in {"stacked_torso", "swimmer", "long_limbless"} and torso == HUMAN and lower not in {None, HUMAN}: stacked(plan, a, state, lower)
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
    if a["body_scheme"] == "long_limbless": plan["tail"] = {"part": "stalk", "length": 1.9, "thick": .95}; plan["trunk"].update(length=.8, width=.8); plan["stand"] = .55; tail = None      # a person above, one long coil below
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


def hard_bodied(plan: dict, a, state: dict) -> None:
    """A skeleton worn outside: a round abdomen behind a small front body, thin legs that arch out from the front body and bend at hinges.
    Any owner may lend only its body, only its legs or only its pincers; a human torso may rise where the head would be."""
    natural = a["concept_type"] in {"ordinary", "modified"}; like = a["species_like"] if a["species_like"] not in NOBODY | {"none_of_these"} else None
    who = {k: owner(a, k) or (like if natural else None) for k in ("head", "torso", "front_limbs", "hind_limbs")}; kin = {k: family(v) if v else None for k, v in who.items()}; count = COUNT.get(a["leg_count"], 0)
    invented = not any(who.values()) and a["surface"] == "chitin" and count >= 6; rise = plan.get("rise"); below = kin["hind_limbs"]
    if plan.get("ring") or not (invented or below in HARD or kin["torso"] in HARD): return
    kind = "arachnid" if invented else below if below in HARD else kin["torso"]; mine = invented or kin["torso"] in HARD or rise and below in HARD; sting = a["tail_style"] == "scorpion" or a.said("tail_style") and state.get("stinger")
    pairs = max(3, min(6, (count + 1) // 2)) if count >= 5 or a.said("leg_count") and count else {"insect": 3}.get(kind, 4)
    if count and count < 5 and a.said("leg_count"): pairs = max(1, (count + 1) // 2)
    old = [l for l in plan["limbs"] if l["role"] == "leg"]; trunk = plan["trunk"]; bulk = trunk.get("width", 1.0) if natural else a.factor("bulk") * a.factor("torso_width") ** .5; owner_ = old[0].get("owner", 0) if old else 0
    if mine or below in HARD:
        plan["limbs"] = [{"part": "fore_arthropod", "at": round(1 - i / max(1, pairs - 1), 3), "role": "leg", "length": round((1.0 if mine else .92) * a.factor("leg_length") * {"insect": .84, "crustacean": .92}.get(kind, 1.0) * (.86 if sting else 1), 3), "thick": round({"insect": .72, "crustacean": 1.25}.get(kind, 1.0) * a.factor("bulk") ** .5, 3), "foot": 1, "splay": 0.0, "spread": 1.0, "owner": owner_} for i in range(pairs)] + [l for l in plan["limbs"] if l["role"] != "leg" and not mine]
    if (kin["front_limbs"] == "crustacean" or sting) and not rise: plan["limbs"].append({"part": "arm_pincer", "at": 1.0, "role": "arm", "length": round(1.0 * a.factor("arm_length"), 3), "thick": 1.35 if kind == "crustacean" else 1.0, "foot": 1, "spread": 1.0}); a.because("legs", "Two arms that end in pincers", "arm_count")
    if mine:
        shape = {"width": 1.75, "depth": .92, "length": .62, "hips": .42} if kind == "crustacean" else {"width": .92, "depth": .74, "length": 1.12, "hips": .74} if sting else {"width": .86, "depth": .92, "length": 1.12, "hips": .66} if kind == "insect" else {"width": 1.0, "depth": 1.0, "length": 1.0, "hips": 1.0}
        plan["trunk"] = {"part": "barrel_arachnid" if rise else "trunk_arachnid", "length": round(shape["length"] * a.factor("torso_length"), 3), "width": round(shape["width"] * max(.7, min(1.4, bulk)), 3), "depth": round(shape["depth"] * max(.8, min(1.3, bulk ** .5)), 3), "chest": 1.0, "hips": round(shape["hips"], 3), "arch": 0.0, "pitch": 0.0, "neck": {"length": a.factor("neck_length"), "girth": 1.0, "pitch": 0.0}, **({"owner": trunk["owner"]} if trunk.get("owner") else {})}
        plan["back"] = []; plan.pop("stand", None); head = plan["heads"][0]
        if not sting: plan.pop("tail", None)
        if rise: rise.update(size=1.95, seat=[.05, .03], arms={"drop": .42, "bend": .35}); head["size"] = 1.95
        elif invented or kin["head"] in HARD or kin["head"] is None:
            head.update(part="head_arachnid", axes={}, size=round(a.factor("head_ratio"), 3)); head.pop("beak", None); head.pop("ears", None); plan["eyes"] = {**plan["eyes"], "size": round(max(.7, min(1.3, a.factor("eye_scale"))), 3), "disc": 0.0, "forward": 0.0}; state["bare_face"] = True; a.why["head"] = []; a.because("head", "Jaws with fangs, and feelers beside them", "owner_head"); a.why["ears"] = []; a.because("ears", "No outer ears", "owner_head")
        else: head["size"] = round(head["size"] * (.55 if head["part"] not in {"head_human", "head_woman"} else 1.3), 3)
        a.why["body"] = []; a.because("body", {"crustacean": "A broad hard shell, wider than it is long", "insect": "A slim body in parts, worn hard on the outside"}.get(kind, "A round abdomen behind a small front body"), "species_like" if natural else "owner_torso")
        if rise: a.because("body", "A human torso rises where the head would be", "body_scheme")
    a.why["legs"] = [w for w in a.why.get("legs", []) if "pincers" in w["text"]]; a.because("legs", f"{pairs * 2} thin jointed legs that arch out from the body", "leg_count"); a.why["feet"] = []; a.because("feet", "Each leg ends in two small hooks", "contact"); state["crouch"] = 0.0


def edge(a, state: dict) -> dict:
    """How the two skins meet: how wide the mixed zone is and which owner pushes further."""
    first, second = state["owners"]["first"], state["owners"]["second"]; skin = a["owner_skin"]
    spread = target(SPREAD, a["cross_spread"] or 0); push = .10 if skin == second else -.10 if skin == first else 0.0
    if state["owners"]["seam"] == "waist" and human_build(a) == "woman" and second == HUMAN: push = min(push, -.27 * max(1.3, state.get("rise") or 0))      # the other animal's coat covers the chest
    return {"spread": spread, "shift": push}
