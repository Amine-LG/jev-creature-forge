"""Bodies of insects and other land animals whose parts are sculpted by rule. Read by bodyplan.py, which explains what each name means.

Every part is chosen by its owner: a head by whoever gives the head, a body by whoever gives the body, legs, arms and wings likewise.
So a mantis lends its grasping arms to a horse, a dragonfly its wings to a cat, and an ant's body carries anybody's head."""
from __future__ import annotations

from .crosses import HUMAN, MIX, family
from .species import library, special

COUNT = {k: i for i, k in enumerate(("none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"))} | {"many": 8}
# The anatomy of the insects in the library, region by region. head: jaws, tube, pads and eyes as sculpted; body: how thorax, waist and
# abdomen are built; legs: [length, girth]; front, hind: a pair that is not made for walking; wings: how they are held; feelers: their shape.
INSECTS = {
    "red_wood_ant": {"head": "ant", "body": "ant", "legs": (1.05, .85), "feelers": "elbowed", "wings": None, "words": ("strong jaws that close sideways", "three clear sections, with a waist as thin as a thread")},
    "western_honey_bee": {"head": "bee", "body": "bee", "legs": (.86, 1.05), "feelers": "elbowed", "wings": "clear", "words": ("large eyes at the sides and a sucking tongue", "a round chest and a banded abdomen that ends in a point")},
    "housefly": {"head": "fly", "body": "fly", "legs": (.92, .85), "feelers": "short", "wings": "fly", "words": ("huge eyes and a mouth like a sponge", "a humped chest and a short round abdomen")},
    "stag_beetle": {"head": "beetle", "body": "beetle", "legs": (.86, 1.15), "feelers": "clubbed", "wings": None, "words": ("jaws like antlers", "a broad shield and two hard wing cases over the abdomen")},
    "emperor_dragonfly": {"head": "dragonfly", "body": "dragonfly", "legs": (.80, .7), "feelers": "short", "wings": "long", "words": ("two eyes so large that they meet on top", "a strong chest and an abdomen as long and thin as a stick")},
    "meadow_grasshopper": {"head": "grasshopper", "body": "grasshopper", "legs": (.80, .8), "hind": "leg_grasshopper", "feelers": "thread", "wings": "folded", "words": ("a long upright face with chewing jaws", "a saddle over the chest and a long ringed abdomen")},
    "monarch_butterfly": {"head": "butterfly", "body": "butterfly", "legs": (.72, .6), "feelers": "clubbed", "wings": "broad", "words": ("round eyes and a rolled-up tongue", "a small chest and a slim abdomen between great wings")},
    "praying_mantis": {"head": "mantis", "body": "mantis", "legs": (1.0, .8), "front": "arm_mantis", "feelers": "thread", "wings": "folded", "words": ("a three-cornered face with an eye at each upper corner", "a long chest that stands up, far in front of the walking legs")},
}
# Other land animals with parts of their own. legs: hind and fore; on: how much longer they grow under a foreign body.
LAND = {
    "common_frog": {"kind": "frog", "legs": ("leg_frog", "leg_frogfore"), "on": 1.75, "tail": None, "words": ("a wide mouth and two bulging eyes on top", "a squat body without a neck"), "stance": "long hind legs folded like springs, with skin between the toes"},
    "panther_chameleon": {"kind": "chameleon", "legs": ("leg_chameleon", "leg_chameleon"), "on": 1.0, "tail": {"part": "tail_chameleon", "length": 1.0, "thick": 1.0}, "words": ("a high casque, and eyes in turrets that turn on their own", "a tall narrow body with a crest along the back"), "stance": "thin legs that end in grasping mittens"},
    "axolotl": {"kind": "axolotl", "legs": ("leg_newt", "leg_newt"), "on": 2.4, "tail": {"part": "tail_axolotl", "length": 1.0, "thick": 1.0}, "gills": True, "words": ("a broad flat smile and feathery gills", "a long soft body with a low fin along the back"), "stance": "four short legs held out to the sides"},
    "garden_snail": {"kind": "snail", "legs": None, "on": 1.0, "tail": None, "shell": True, "stand": .0934, "words": ("eyes at the tips of two long stalks", "one long foot that glides over the ground"), "stance": "no legs: one broad foot"},
}
# Bodies that no animal has. Jev chooses one for a being that is no animal; surface, colours, material and size stay Jev's own answers.
ALIENS = {
    "alien_tripod": {"kind": "stilt", "called": "three-legged alien", "legs": [("leg_stilt", 1.0, 42, False), ("leg_stilt", 0.0, 180, True)], "words": ("a stalk with eight eyes in a ring, so it sees all round", "a round body carried high above the ground"), "stance": "three long thin legs, one of them at the back"},
    "alien_bell": {"kind": "lantern", "called": "floating alien", "legs": [], "floats": "pulse", "lamp": True, "words": ("one great eye under a soft hood", "a hollow bell that floats, with a light hanging inside"), "stance": "no legs: it floats"},
    "alien_crawler": {"kind": "prism", "called": "crawling alien", "legs": [("leg_prism", s, f, False) for s, f in ((1.0, 40), (.75, 65), (.5, 90), (.25, 115), (0.0, 140))], "tail": "tail_prism", "words": ("a blunt face under a hard brow", "a low body under rows of hard plates"), "stance": "ten short legs, bent outward"},
    "alien_worm": {"kind": "maw", "called": "standing alien", "legs": [], "stand": .2134, "words": ("a round mouth that opens like a flower, with four small eyes on its rim", "a standing column with a mouth on every side"), "stance": "no legs: it stands on the end of its own body"},
    "alien_coral": {"kind": "coral", "called": "branching alien", "legs": [("leg_coral", 1.0, 35, False), ("leg_coral", .5, 92, False), ("leg_coral", 0.0, 150, False)], "words": ("a ring of petals round a single eye", "a body that grows branches with a cup at every tip"), "stance": "six knotted legs like roots"},
}
FEATURES: dict = {"gastropod": {"head": (.2, .6, .2), "cover": "skin"}}
NEAR: dict = {"gastropod": ("bear", "bear", .5)}
HEAD_SIZE: dict = {f"head_{k['head']}": 1.15 for k in INSECTS.values()} | {"head_frog": 1.0, "head_chameleon": 1.15, "head_axolotl": 1.35, "head_snail": 1.5}
# Birds share one skull, one kind of foot and many bills: (size of the skull, how long and slim the bill is). Owls keep their own.
BIRDS, OWLS, LEATHER = {"avian", "ratite", "penguin"}, {k for k, v in special("shape").items() if v == "round_owl"}, {k for k, v in special("wings").items() if v == "bare_skin"}
INSECT_WINGS = {"clear", "fly", "long", "folded", "broad"}


def head(a, animal: str | None, natural: bool) -> str | None:
    """The head part that belongs to this library animal, or None."""
    mine = a["owner_head"]; animal = animal if natural or mine in {None, "none", MIX} else mine
    return f"head_{INSECTS[animal]['head']}" if animal in INSECTS else f"head_{LAND[animal]['kind']}" if animal in LAND else None


def owners(a) -> dict:
    """Who gives each region: the animal itself when there is only one, else whoever Jev named for that region."""
    like = a["species_like"] if a["concept_type"] in {"ordinary", "modified"} else None
    out = {}
    for k in ("head", "torso", "front_limbs", "hind_limbs", "extras"):
        v = a[f"owner_{k}"]; out[k] = like if v in {None, "none", MIX} else v
    if out["extras"] is None and a["has_wings"]: out["extras"] = a["appendage_like"]
    return out


def leg(part: str, at: float, length: float, thick: float, owner: int = 0) -> dict:
    return {"part": part, "at": round(at, 3), "role": "leg", "length": round(length, 3), "thick": round(thick, 3), "foot": 1, "splay": 0.0, "spread": 1.0, "owner": owner}


def shape(plan: dict, a, state: dict) -> None:
    """Lay the plan out for bodies of this book; leave all others alone."""
    if plan.get("ring"): return
    if a.g.get("body_idea") in ALIENS: aliens(plan, a, state, ALIENS[a.g["body_idea"]]); return
    who = owners(a); birds(plan, a, state, who); insects(plan, a, state, who); land(plan, a, state, who)


def insects(plan: dict, a, state: dict, who: dict) -> None:
    kin = {k: INSECTS.get(v) for k, v in who.items()}
    if not any(kin.values()): return
    said = a.said("leg_count"); n = COUNT.get(a["leg_count"], 6); long, thick = a.factor("leg_length"), a.factor("bulk") ** .5; head_, rise = plan["heads"][0], plan.get("rise"); body = kin["torso"] or (kin["hind_limbs"] if rise else None)
    old = [l for l in plan["limbs"] if l["role"] == "leg"]; arms = [l for l in plan["limbs"] if l["role"] == "arm"]; mark = old[0].get("owner", 0) if old else 0
    if body:
        form = body["body"] if not (rise and body["body"] == "mantis") else "grasshopper"          # a person does not rise from the thin upright chest of a mantis
        wide = max(.75, min(1.4, a.factor("bulk") * a.factor("torso_width") ** .5)); trunk = {k: v for k, v in plan["trunk"].items() if k == "owner"}
        plan["trunk"] = {"part": f"trunk_{form}", "length": round(a.factor("torso_length"), 3), "width": round(wide, 3), "depth": round(wide ** .6, 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": 0.0}, **trunk}
        plan["back"] = [b for b in plan["back"] if a.said("adaptation")]; plan.pop("stand", None)
        if not a.said("tail_style") and not a.said("has_tail"): plan.pop("tail", None)
        a.why["body"] = []; a.because("body", f"{body['words'][1][0].upper()}{body['words'][1][1:]}", "species_like" if who["torso"] == a["species_like"] else "owner_torso")
    walkers = kin["hind_limbs"] or (body if not old else None)
    if walkers and (body or any(l["part"] == "fore_arthropod" for l in old)):
        ln, th = walkers["legs"]; grasp = walkers.get("front") and not said and body and kin["front_limbs"] is walkers; pairs = max(1, (n + 1) // 2) if said else 2 if grasp else 3; spots = [1.0] if pairs == 1 else [1 - i / (pairs - 1) for i in range(pairs)]
        if body and body["body"] == "mantis": spots = [s * .42 for s in spots]                                    # the walking legs keep to the back of that long chest
        scale = 1.0 if body else 1.18
        plan["limbs"] = [leg(walkers["hind"] if walkers.get("hind") and i == pairs - 1 else "leg_insect", s, ln * long * scale * (1.15 if walkers.get("hind") and i == pairs - 1 else 1), th * thick * (1.25 if not body else 1), mark) for i, s in enumerate(spots)] + arms
        a.why["legs"] = []; a.because("legs", f"{len(spots) * 2} thin jointed legs" + (", all on the chest" if body else "") + (", the last two folded high for jumping" if walkers.get("hind") else ""), "leg_count"); a.why["feet"] = []; a.because("feet", "Each leg ends in two small hooks", "contact"); state["crouch"] = 0.0
    if kin["front_limbs"] and kin["front_limbs"].get("front"):                     # grasping arms belong to whoever gives the front limbs, on any body
        arm = {"part": kin["front_limbs"]["front"], "at": 1.0, "role": "arm", "length": round((1.0 if body else .86) * a.factor("arm_length"), 3), "thick": round(1.0 if body else 1.1, 3), "foot": 1, "spread": 1.0, **({"on": "rise"} if rise else {})}
        plan["limbs"] = [l for l in plan["limbs"] if l["role"] != "arm"] + [arm]; a.why["arms"] = []; a.because("arms", "Two arms with thorns, folded like a pocket knife and ready to grab", "owner_front_limbs" if not body else "species_like")
    if kin["head"] and not rise:
        head_.update(part=f"head_{kin['head']['head']}", axes={}, size=round(a.factor("head_ratio") * (1.0 if body else HEAD_SIZE[f"head_{kin['head']['head']}"]), 3)); head_.pop("beak", None); head_.pop("ears", None)
        plan["eyes"] = {"count": plan["eyes"]["count"], "size": round(max(.75, min(1.27, a.factor("eye_scale"))), 3) if not a.said("eye_scale") else round(a.factor("eye_scale"), 3), "disc": 0.0, "forward": 0.0}; state["bare_face"] = True
        a.why["head"] = []; a.because("head", f"{kin['head']['words'][0][0].upper()}{kin['head']['words'][0][1:]}", "owner_head" if not body else "species_like"); a.why["ears"] = []; a.because("ears", "No outer ears, feelers instead", "owner_head"); a.because("eyes", "Eyes made of many small ones", "owner_head")
        state["feelers"] = kin["head"]["feelers"]
    elif body and not rise and who["head"] != HUMAN: head_["size"] = round(1.05 * a.factor("head_ratio"), 3)          # a warm-blooded head keeps its weight on so slim a body
    lender = kin["extras"] or (kin["torso"] if who["extras"] in {None, who["torso"], HUMAN} else None) or next((INSECTS[s] for s in a.g.get("sources") or [] if s in INSECTS and INSECTS[s]["wings"]), None)
    if not lender: return
    if a.said("has_wings") and not a["has_wings"]: return
    if lender["wings"]:
        if not a["has_wings"] and kin["torso"] is lender: a.g["has_wings"] = True
        if a["has_wings"] and not (a.said("wing_style") and a["wing_style"] != "insect"): a.g["wing_style"] = "insect"; state["wing_shape"] = lender["wings"]; state["folded"] = False
    elif kin["torso"] is lender and not a.said("has_wings"): a.g["has_wings"] = False


def land(plan: dict, a, state: dict, who: dict) -> None:
    kin = {k: LAND.get(v) for k, v in who.items()}
    if not any(kin.values()): return
    body, said, rise = kin["torso"], a.said("leg_count"), plan.get("rise"); gene = lambda k: "species_like" if who["torso"] == a["species_like"] and body else f"owner_{k}"
    legs, arms = [l for l in plan["limbs"] if l["role"] == "leg"], [l for l in plan["limbs"] if l["role"] == "arm"]; mark = legs[0].get("owner", 0) if legs else 0
    if body:
        wide = max(.75, min(1.45, a.factor("bulk") * a.factor("torso_width") ** .5)); owner = {k: v for k, v in plan["trunk"].items() if k == "owner"}
        plan["trunk"] = {"part": f"trunk_{body['kind']}", "length": round(a.factor("torso_length"), 3), "width": round(wide, 3), "depth": round(wide ** .6, 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": 0.0}, **owner}
        plan["back"] = [b for b in plan["back"] if a.said("adaptation")]; plan.pop("stand", None); a.why["body"] = []; a.because("body", f"{body['words'][1][0].upper()}{body['words'][1][1:]}", gene("torso"))
        if not a.said("tail_style") and (natural_tail := who["torso"] == who["hind_limbs"] or not plan.get("tail")):
            plan.pop("tail", None)
            if body["tail"]: plan["tail"] = {**body["tail"], "length": round(a.factor("tail_length"), 3)}; a.why["tail"] = []; a.because("tail", {"chameleon": "A long tail rolled up like a watch spring", "axolotl": "A flat swimming tail with a fin above and below"}[body["kind"]], gene("torso"))
    lender = kin["hind_limbs"] or (body if not legs and not arms else None)
    if body and body["legs"] is None and not said and (who["hind_limbs"] == who["torso"] or kin["hind_limbs"]):
        plan["limbs"] = arms; plan["stand"] = body["stand"]; a.why["legs"] = []; a.because("legs", body["stance"][0].upper() + body["stance"][1:], gene("torso")); a.why.pop("feet", None)
    elif lender and lender["legs"] and (legs or body):
        n = COUNT.get(a["leg_count"], 4) if said else 4 if body else max(2, len(legs) * 2); pairs = max(1, (n + 1) // 2); own = body is lender; spots = [0.0] if pairs == 1 else [1 - i / (pairs - 1) for i in range(pairs)]; scale = 1.0 if body else lender["on"]
        plan["limbs"] = [leg(lender["legs"][1 if s > .5 else 0], s, scale * (a.factor("leg_length") if not own else 1.0), scale ** .6 * a.factor("leg_length") ** .3 * (1 if own else .95), mark) for s in spots] + arms
        a.why["legs"] = []; a.because("legs", lender["stance"][0].upper() + lender["stance"][1:], gene("hind_limbs")); state["crouch"] = 0.0
    if kin["head"] and not rise:
        name = f"head_{kin['head']['kind']}"; own = body is kin["head"]; h = plan["heads"][0]; h.update(part=name, axes={}, size=round(a.factor("head_ratio") * (1.0 if own else HEAD_SIZE[name]), 3)); h.pop("beak", None); h.pop("ears", None)
        size = a.factor("eye_scale"); plan["eyes"] = {"count": plan["eyes"]["count"], "size": round(size if a.said("eye_scale") else max(.75, min(1.27, size)), 3), "disc": 0.0, "forward": 0.0}; state["bare_face"] = True
        a.why["head"] = []; a.because("head", f"{kin['head']['words'][0][0].upper()}{kin['head']['words'][0][1:]}", gene("head")); a.why["ears"] = []; a.because("ears", "No outer ears", gene("head"))
    if kin["head"] and kin["head"].get("gills") or a["adaptation"] == "gills" and a.said("adaptation"): state["gills"] = True


def aliens(plan: dict, a, state: dict, idea: dict) -> None:
    long, thick = a.factor("leg_length"), a.factor("bulk") ** .5; wide = max(.75, min(1.4, a.factor("bulk") * a.factor("torso_width") ** .5)); up = lambda t: t[0].upper() + t[1:]
    plan["trunk"] = {"part": f"trunk_{idea['kind']}", "length": round(a.factor("torso_length"), 3), "width": round(wide, 3), "depth": round(wide, 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": 0.0}}
    plan["heads"] = [{"part": f"head_{idea['kind']}", "size": round(a.factor("head_ratio"), 3), "axes": {}}]; plan["eyes"] = {"count": 2, "size": 1.0, "disc": 0.0, "forward": 0.0} if not a.said("eye_count") else {**plan["eyes"], "size": 1.0, "disc": 0.0, "forward": 0.0}
    for k in ("rise", "ring", "stand", "tail", "nose", "tusks"): plan.pop(k, None)
    plan["back"] = []; plan["limbs"] = [{**leg(part, at, long, thick), "fan": fan, **({"one": True} if one else {})} for part, at, fan, one in idea["legs"]]
    if idea.get("tail"): plan["tail"] = {"part": idea["tail"], "length": 1.0, "thick": 1.0}
    if idea.get("floats"): plan["swims"] = True; plan["float"] = idea["floats"]; plan["stand"] = .80
    if idea.get("stand"): plan["stand"] = idea["stand"]
    state.update(bare_face=True, crouch=0.0, owners=None, lamp=bool(idea.get("lamp")), whiskers=None)
    for part, text in (("head", idea["words"][0]), ("body", idea["words"][1]), ("legs", idea["stance"])): a.why[part] = []; a.because(part, up(text), "body_idea")
    for part in ("ears", "neck", "feet", "arms", "tail", "back"): a.why.pop(part, None)
    if idea.get("tail"): a.because("tail", "The same face again at the other end: it has no front and no back", "body_idea")


def feathered(animal: str | None) -> str | None:
    """The kind of bird this library animal is, or None. The bat has the same kind of rule: its own head, small feet, a slim body."""
    if animal in {None, "none", MIX} or animal not in library(): return None
    return "bat" if animal in LEATHER else family(animal) if family(animal) in BIRDS and animal not in OWLS else None


def birds(plan: dict, a, state: dict, who: dict) -> None:
    from .special import NOSES
    kin = {k: feathered(v) for k, v in who.items()}; h = plan["heads"][0]
    if kin["head"] and not plan.get("rise") and h["part"] in {"head_feline", "head_canine", "head_bear"}:
        kind = kin["head"]; own_axes = {k: v for k, v in library()[who["head"]]["axes"].items() if isinstance(v, (int, float))}
        flat = NOSES.get(who["head"]) == "bill"          # a duck: its broad bill is set on later
        if flat: h.pop("beak", None)
        elif kind != "bat" and not h.get("beak"): h["beak"] = {"size": round({"avian": .085, "ratite": .10, "penguin": .09}[kind] * own_axes.get("beak", 1.0), 3), "hook": own_axes.get("hook", .45), "depth": 1.05}
        slim = kind != "bat" and not flat and h["beak"]["hook"] < .5; old = h["size"]; own = kin["torso"] == kind
        h.update(part=f"head_{ {'penguin': 'penguin', 'bat': 'bat'}.get(kind, 'bird')}", axes={}, size=round(min(1.75, old * (1.0 if kind == "penguin" else 1.25 if kind == "bat" else 1.12)), 3)); h.pop("ears", None)
        plan["eyes"] = {**plan["eyes"], "size": round(a.factor("eye_scale") * (1.27 if kind not in {"penguin", "bat"} and not a.said("eye_scale") else 1.0), 3), "disc": 0.0, "forward": 0.0}
        if h.get("beak"): b = h["beak"]; b["size"] = round(b["size"] * (.50 if kind == "penguin" else .72 if slim else .86), 3); b["long"] = 2.5 if kind == "penguin" else 1.55 if slim else 1.0; b["hook"] = max(.12, b["hook"])
        state["bill"] = next((v for k in ("bill", "beak") if isinstance(v := library()[who["head"]]["axes"].get(k), str)), None)          # its own colour, where the bird is known for it
        if kind == "bat": state["bare_face"] = False; a.why["ears"] = []; a.because("ears", "Tall thin ears that catch an echo", "owner_head" if a["concept_type"] == "hybrid" else "species_like")
    if kin["hind_limbs"]:
        kind = kin["hind_limbs"]
        for l in plan["limbs"]:
            if l["role"] != "leg" or l["part"] not in {"hind_canine", "hind_feline", "hind_bear", "hind_ungulate", "fore_ungulate", "fore_canine", "fore_feline", "fore_bear"}: continue
            if kind == "penguin": l.update(part="leg_penguin", length=round(l["length"] / .24, 3), thick=round(l["thick"] / .52, 3), foot=1); l.pop("round", None)
            else: l.update(part="leg_bird", length=round(l["length"] / .56, 3), thick=round(max(.6, l["thick"] / .62), 3), foot=1)
        a.why["feet"] = []; a.because("feet", "Webbed feet" if kind == "penguin" else "Thin legs with long toes and claws", "owner_hind_limbs" if a["concept_type"] == "hybrid" else "species_like")
    if kin["torso"] == "bat":          # a light body under wide wings; the skin between them needs no tail
        plan["trunk"].update(length=.62, width=.80, depth=.78, pitch=.80); plan["trunk"]["neck"].update(length=.35, girth=.9)
        if not a.said("tail_style"): plan.pop("tail", None); a.why.pop("tail", None)
        for l in plan["limbs"]: l.update(length=round(max(.35, l["length"] * .75), 3))
    tail = a["owner_tail"] if a["owner_tail"] not in {None, "none", MIX} else who["torso"] if feathered(who["torso"]) else None
    if feathered(tail) in {"avian", "ratite"} and not a.said("tail_style"):          # a bird's tail is a stump with a fan of long feathers
        eyed = library()[tail]["coat"].get("pattern") == "train"; state["fan"] = tail; plan["tail"] = {"part": "tail_canine", "length": .30, "thick": 1.1, "lift": .9 if eyed else .5}
        a.why["tail"] = []; a.because("tail", "A great fan of feathers with an eye on every tip" if eyed else "A fan of long feathers", "owner_tail" if a["concept_type"] == "hybrid" else "species_like")
    if who["head"] == "indian_peafowl": state["crest"] = True
