"""Body plans that are not four legs under a back: a ring of arms, or one torso rising from another.

bodyplan.py first works out limbs, head and proportions. When Jev's answers say the body is organised differently, this
module lays it out again: which skeleton comes first, what stands on it, and which owner each part belongs to.
Owner 0 is the lower or carrying animal, owner 1 the other one; the skin uses it to let one coat invade the other.
"""
from __future__ import annotations

from .crosses import HUMAN, MIX, family
from .species import families, having, library
from .levels import target

NOBODY = {None, "none", MIX}
COUNT = {k: i for i, k in enumerate(("none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"))} | {"many": 8}
SPREAD = (.10, .16, .26, .42, .70)                    # how far one coat reaches into the other, in body heights
RISE = families("rise")                                                     # an upper body whose shoulders suit the chest it grows from
HARD = set(families("hard"))                                                # animals that wear their skeleton outside
MUZZLES = families("muzzle")                                                # families whose head is sculpted from code
LEAPERS = frozenset(having("stance"))                                       # animals that stand and travel on two long hind feet
TRUNKED = frozenset(k for k, v in having("nose").items() if v == "trunk")
OWLS = frozenset(having("figure"))                                          # birds whose head and folded body are sculpted in one piece


def owner(a, part: str) -> str | None:
    v = a[f"owner_{part}"]; return None if v in NOBODY else v


def human_build(a) -> str:
    return "woman" if a["human_build"] == "woman" else "human"


def restage(plan: dict, a, state: dict) -> None:
    """Rewrites the plan in place for the two schemes that need another skeleton."""
    scheme = a["body_scheme"]; head, torso, lower = owner(a, "head"), owner(a, "torso"), owner(a, "hind_limbs"); state["owners"] = None
    if head == HUMAN: upper_head(plan, a)
    if scheme in {"stacked_torso", "swimmer", "long_limbless"} and torso == HUMAN and lower not in {None, HUMAN}: stacked(plan, a, state, lower)
    elif scheme == "ring_of_arms" and torso == HUMAN and lower not in {None, HUMAN}: seated(plan, a, state, lower)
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
    if a["body_scheme"] == "swimmer" and not plan["limbs"] and (plan.get("tail") or {}).get("part") == "stalk":          # a person to the hips, then one tail: the assembler lets the spine run straight down into it, with no second belly in between
        plan["trunk"]["slim"] = True; plan["tail"].update(length=round(1.47 * (a.factor("tail_length") if a.said("tail_length") else min(1.2, max(.85, a.factor("tail_length")))), 3), thick=.64); plan["stand"] = 1.13
        state["owners"] = {"first": lower, "second": HUMAN, "seam": "waist"}; a.why.pop("neck", None); a.because("body", f"A person to the hips; below them the body runs on as the tail of the {a.name(lower)}", "body_scheme"); return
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


def seated(plan: dict, a, state: dict, lower: str) -> None:
    """A person to the waist, sitting on a ring of arms: the whole lower half of the animal that has them."""
    ring(plan, a, state, None, lower); part = plan["trunk"]["part"].split("_", 1)[1]; size = RISE.get(part, 1.35)
    plan["trunk"].update(part=f"barrel_{part}", pitch=0.0, arch=0.0, neck={}, length=.7); plan["trunk"].pop("chest", None)
    plan["rise"] = {"part": f"bust_{human_build(a)}", "size": size, "seat": [-.03, .03], "owner": 1, "arms": {"drop": .42, "bend": .35}}
    plan["heads"][0].update(size=size, owner=1); state["owners"] = {"first": lower, "second": HUMAN, "seam": "waist"}
    a.why.pop("neck", None); a.because("body", f"A person to the waist; below it, the arms of the {a.name(lower)}", "body_scheme")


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
    if (kin["front_limbs"] == "crustacean" or sting) and not rise: plan["limbs"].append({"part": "arm_pincer", "at": 1.0, "role": "arm", "length": round(1.0 * a.factor("arm_length"), 3), "thick": 1.35 if kind == "crustacean" else .92, "foot": 1, "spread": 1.0}); a.because("legs", "Two arms that end in pincers", "arm_count")
    if not mine and below in HARD and plan["trunk"]["part"].startswith("trunk_") and not rise:          # a warm body on hinged legs: its head stands up in front, or the legs are all one sees
        head = plan["heads"][0]; neck = trunk["neck"]; neck.update(pitch=round(max(neck.get("pitch", 0), .30), 3), length=round(neck.get("length", 1.0) * 1.1, 3))
        if head["part"] not in {"head_human", "head_woman"}: head["size"] = round(head.get("size", 1.0) * 1.28, 3)
        if kind == "crustacean": trunk.update(width=round(trunk["width"] * 1.22, 3), length=round(trunk["length"] * .78, 3))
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
    if rise and mine and (lower := who["hind_limbs"]): lower_half(plan, a, state, lower)


def lower_half(plan: dict, a, state: dict, lower: str) -> None:
    """A torso rises from a creature that wears its skeleton outside: all of that creature below comes with it, as its
    row in the library says: the claws in front of its first legs, a tail in rings with its fan, a sting."""
    from .bodies_water import FORMS
    row = library().get(lower) or {}; axes = row.get("axes") or {}; form = FORMS.get(axes.get("form")); built = axes.get("build", "").split("+")
    mark = {"owner": plan["trunk"]["owner"]} if plan["trunk"].get("owner") else {}; claws = form["claws"] if form and form.get("claws") else {"length": 1.0, "thick": .92} if "scorpion" in built else None
    if claws and not any(l["role"] == "arm" for l in plan["limbs"]):
        plan["limbs"].append({"part": "arm_pincer", "at": 1.0, "role": "arm", "length": round(claws["length"] * a.factor("arm_length"), 3), "thick": claws["thick"], "foot": 1, "spread": 1.0, **mark}); a.because("legs", "Claws in front of the first legs", "species_like")
    if form and form.get("tail"): plan["tail"] = {**form["tail"], **mark}; a.because("tail", "A tail in rings that ends in a fan", "species_like")
    elif "scorpion" in built: plan["tail"] = {"part": "tail_ungulate", "length": .3, "thick": 1.6, "lift": .6, **mark}; state["stinger"] = True; a.because("tail", "A jointed tail that ends in a sting", "species_like")


def sculpted_head(a, animal: str | None, natural: bool) -> str | None:
    """The head part made for this animal's family, when its face is nothing like a mammal's or a dinosaur's."""
    if not animal: return None
    if domed(animal) or shelled(a, natural) and family(animal) in {"squamate", "crocodilian"}: return "head_turtle"
    return "head_elephant" if animal in TRUNKED else f"head_{MUZZLES[family(animal)]}" if family(animal) in MUZZLES else None


def domed(animal: str | None) -> bool:
    """A turtle or a tortoise: its row in the library says that it lives in a shell."""
    return bool(animal and (library().get(animal) or {}).get("axes", {}).get("shell"))


def shelled(a, natural: bool) -> bool:
    """A scaly animal on four legs whose own defence is armour carries it as one domed shell."""
    return bool(natural and a["defence"] == "armour" and family(a["species_like"] or "") in {"squamate", "generalized"} and COUNT.get(a["leg_count"], 4) in {0, 4})


def low_and_long(plan: dict, a, state: dict) -> None:
    """Bodies that no mammal's trunk can stand for: a snake, a crocodile, a turtle, a penguin, an elephant. Each part follows its own owner."""
    if plan.get("ring") or plan.get("rise") or plan["trunk"]["part"].split("_")[0] == "bust": return
    natural = a["concept_type"] in {"ordinary", "modified"}; torso = owner(a, "torso") or (a["species_like"] if natural and a["species_like"] not in NOBODY | {"none_of_these"} else None)
    if not torso: return
    kin, trunk, neck, legs = family(torso), plan["trunk"], plan["trunk"]["neck"], [l for l in plan["limbs"] if l["role"] == "leg"]; long, bulk = a.factor("torso_length"), max(.7, min(1.5, a.factor("bulk") * a.factor("torso_width") ** .5)); alike = plan["heads"][0]["part"] in {"head_serpent", "head_crocodile", "head_turtle", "head_dinosaur"}
    def body(text, gene="species_like" if natural else "owner_torso"): a.why["body"] = []; a.because("body", text, gene)
    if kin == "serpent" and not legs and a["body_scheme"] in {"long_limbless", "swimmer"}:
        plan["trunk"] = {"part": "trunk_serpent", "length": round(.92 * long ** .5, 3), "width": round(bulk, 3), "depth": round(bulk, 3), "chest": 1.0, "hips": 1.0, "arch": -.42, "pitch": .62, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": .15}, **({"owner": trunk["owner"]} if trunk.get("owner") else {})}
        plan["tail"] = {"part": "stalk", "coil": round(1.55 * long * a.factor("tail_length") ** .5, 3), "thick": 1.0}; plan["limbs"] = []; plan["stand"] = round(.075 * bulk, 3); body("One long body in a coil, the head raised above it"); a.why["tail"] = []; a.because("tail", "The body runs on into a thin tip", "body_scheme"); a.why["legs"] = []; a.because("legs", "No legs: it slides on its belly", "leg_count")
        if not alike: plan["heads"][0]["size"] = round(plan["heads"][0]["size"] * .62, 3)
    elif domed(torso) or shelled(a, natural):
        fins = a["medium"] in {"deep_water", "shallow_water"} or bool(a["sculpted"] and torso in having("paddles") and (owner(a, "hind_limbs") or torso) == torso); plan["trunk"] = {"part": "trunk_turtle", "length": round(long, 3), "width": round(bulk, 3), "depth": 1.0, "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": .12}}; plan["back"] = []; plan["stand"] = .30
        if a["sculpted"] and fins and torso in having("paddles"): plan.update(swims=True, stand=.50)
        if fins: plan["limbs"] = [{"part": "flipper", "at": 1.0, "role": "arm", "length": round(.98 * a.factor("leg_length"), 3), "thick": .95, "sweep": True}, {"part": "flipper", "at": 0.0, "role": "arm", "length": round(.52 * a.factor("leg_length"), 3), "thick": .85, "sweep": True}]; a.why["legs"] = []; a.because("legs", "Four paddles: two long ones that pull, two short ones that steer", "medium"); a.why["feet"] = []; a.because("feet", "No feet: the limbs are blades", "medium")
        else:
            for l in legs:
                l.update(part=("fore" if l["at"] > .5 else "hind") + "_bear", length=round(.36 * a.factor("leg_length"), 3), thick=.62, foot=.62, splay=.22, round=True)
                if a["sculpted"]: l.update(part="leg_tortoise", length=round(a.factor("leg_length"), 3), thick=1.0, foot=1, splay=0.0, spread=1.0); l.pop("round")          # legs like columns, turned out from under the shell
        plan["tail"] = {"part": "tail_feline", "length": round(.24 * a.factor("tail_length"), 3), "thick": 1.1, "lift": .05}; body("A domed shell of plates over a low body", "defence")
    elif kin == "crocodilian" and len(legs) == 2:
        trunk.update(width=round(trunk["width"] * 1.45, 3), depth=round(trunk["depth"] * .84, 3), length=round(trunk["length"] * 1.60, 3)); neck.update(length=round(neck["length"] * .72, 3), girth=round(neck["girth"] * 1.5, 3), pitch=-.30); plan["heads"][0]["size"] = round(plan["heads"][0]["size"] * 1.05, 3)
        for l in legs: l.update(length=round(l["length"] * .80, 3), splay=.50, round=True, thick=round(l["thick"] * .72, 3), foot=round(l.get("foot", 1) * .8, 3))
        plan["tail"] = {"part": "stalk", "length": round(1.55 * a.factor("tail_length"), 3), "thick": .92}
        if not plan["back"]: plan["back"] = [{"kind": "plate", "from": 0.0, "to": .72, "count": 15, "size": .045}]
        body("Low and long: a broad back carried between sprawled legs")
    elif kin == "penguin" and len(legs) == 1 and not a["has_wings"]:
        if plan["heads"][0].get("beak"): plan["heads"][0]["beak"].update(hook=.12, depth=.85, size=round(1.45 * plan["heads"][0]["beak"]["size"], 3))          # a straight slim bill for fish, not a hook for meat
        plan["trunk"] = {"part": "trunk_penguin", "length": round(long, 3), "width": round(bulk, 3), "depth": round(bulk, 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 1.44, "neck": {"length": round(.8 * a.factor("neck_length"), 3), "girth": 1.0, "pitch": .16}}; legs[0].update(length=round(.24 * a.factor("leg_length"), 3), thick=.52, foot=.72, at=0.0, spread=1.0, round=True)
        plan["limbs"] = [legs[0], {"part": "flipper", "at": 1.0, "role": "arm", "length": round(.80 * a.factor("arm_length"), 3), "thick": .60, "hang": True}]; plan["tail"] = {"part": "tail_canine", "length": .22, "thick": .8, "lift": -.4}; plan["back"] = []; state["folded"] = True; body("An upright spindle of a body, the wings narrowed to paddles")
    elif torso in TRUNKED and len(legs) == 2:
        neck.update(length=round(neck["length"] * .62, 3), girth=round(neck["girth"] * 1.1, 3)); trunk["depth"] = round(trunk["depth"] * 1.10, 3)
        for l in legs: l.update(length=round(l["length"] * 1.06, 3))
        body("A deep heavy body on four pillars")


def edge(a, state: dict) -> dict:
    """How the two skins meet: how wide the mixed zone is and which owner pushes further."""
    first, second = state["owners"]["first"], state["owners"]["second"]; skin = a["owner_skin"]
    spread = target(SPREAD, a["cross_spread"] or 0); push = .10 if skin == second else -.10 if skin == first else 0.0
    if state["owners"]["seam"] == "waist" and human_build(a) == "woman" and second == HUMAN: push = min(push, -(.165 if a["body_scheme"] in {"swimmer", "long_limbless"} else .27) * max(1.3, state.get("rise") or 0))      # the other animal's coat covers the chest
    return {"spread": spread, "shift": push}
