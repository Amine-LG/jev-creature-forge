"""Bodies of insects and other land animals whose parts are sculpted by rule. Read by bodyplan.py, which explains what each name means.

Every part is chosen by its owner: a head by whoever gives the head, a body by whoever gives the body, legs, arms and wings likewise.
So a mantis lends its grasping arms to a horse, a dragonfly its wings to a cat, and an ant's body carries anybody's head."""
from __future__ import annotations

from .crosses import HUMAN, MIX, family
from .species import having, library, measures

COUNT = {k: i for i, k in enumerate(("none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"))} | {"many": 8}
# What each animal is made of stands in library/measures, region by region; this file only knows how to lay parts out.
# insects  head: jaws, tube, pads and eyes as sculpted; body: how thorax, waist and abdomen are built; legs: [length, girth]; front, hind: a pair
#          that is not made for walking; wings: how they are held; feelers: their shape; rises: the chest a person can rise from; walkers: how far
#          along the chest the walking legs reach; pairs, fan: how many pairs of legs, and which way the first and the last pair point
# land, dinosaurs  neck: how long and how thick it is already, next to a dog's; arms: the part that hangs from the chest of whoever walks on two legs; short: legs smaller than sculpted; legs: hind and fore; on: how much longer they grow under a foreign body; stand: how high a body without legs is carried
# fliers   head and foot of each kind of flier. grow: size of the skull; beak: length; bill, long: how small and slim the bill is
# ideas    bodies that no animal has. Jev chooses one for a being that is no animal; surface, colours, material and size stay Jev's own answers
# lent_head everywhere: the size of the head on a foreign body
INSECTS, LAND, FLIERS, ALIENS = (measures(k) for k in ("insects", "land", "fliers", "ideas"))
LAND.update(measures("dinosaurs")); FEATURES, NEAR = {}, {}                                     # its families stand in library/measures/families.json
HEAD_SIZE: dict = {f"head_{row.get('head') or row['kind']}": row["lent_head"] for book in (INSECTS, LAND) for row in book.values()}
# Fliers with a sculpted face of their own keep it.
FACED, LEATHER = set(having("figure")), {k for k, v in having("wings").items() if v == "bare_skin"}
# Parts of ordinary warm-blooded bodies, which a flier's own head and feet take the place of; and how long and thick the flier's legs are sculpted.
WARM = {"head_feline", "head_canine", "head_bear"}
WARM_LEGS = {"hind_canine", "hind_feline", "hind_bear", "hind_ungulate", "fore_ungulate", "fore_canine", "fore_feline", "fore_bear"}
LEG_OF, STUMP = {"leg_bird": (.56, .62), "leg_penguin": (.24, .52)}, "tail_canine"


def head(a, animal: str | None, natural: bool) -> str | None:
    """The head part that belongs to this library animal, or None."""
    mine = a["owner_head"]; animal = animal if natural or mine in {None, "none", MIX} else mine
    return f"head_{INSECTS[animal]['head']}" if animal in INSECTS else f"head_{LAND[animal]['kind']}" if animal in LAND and (a["sculpted"] or not LAND[animal].get("new")) else None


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
        form = rise and body.get("rises") or body["body"]          # a person does not rise from a thin upright chest
        wide = max(.75, min(1.4, a.factor("bulk") * a.factor("torso_width") ** .5)); trunk = {k: v for k, v in plan["trunk"].items() if k == "owner"}
        plan["trunk"] = {"part": f"trunk_{form}", "length": round(a.factor("torso_length"), 3), "width": round(wide, 3), "depth": round(wide ** .6, 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": 0.0}, **trunk}
        plan["back"] = [b for b in plan["back"] if a.said("adaptation")]; plan.pop("stand", None)
        if not a.said("tail_style") and not a.said("has_tail"): plan.pop("tail", None)
        a.why["body"] = []; a.because("body", f"{body['words'][1][0].upper()}{body['words'][1][1:]}", "species_like" if who["torso"] == a["species_like"] else "owner_torso")
    walkers = kin["hind_limbs"] or (body if not old else None)
    if walkers and (body or any(l["part"] == "fore_arthropod" for l in old)):
        ln, th = walkers["legs"]; grasp = walkers.get("front") and not said and body and kin["front_limbs"] is walkers; many = walkers.get("pairs", 3); pairs = max(1, (n + 1) // 2) if said and not (many > 4 and a["leg_count"] == "many") else 2 if grasp else many; spots = [1.0] if pairs == 1 else [1 - i / (pairs - 1) for i in range(pairs)]
        if body and body.get("walkers"): spots = [s * body["walkers"] for s in spots]                                    # the walking legs keep to the back of a long chest
        scale = 1.0 if body else 1.18
        plan["limbs"] = [leg(walkers["hind"] if walkers.get("hind") and i == pairs - 1 else "leg_insect", s, ln * long * scale * ((walkers.get("spring", 1.15) if a["sculpted"] else 1.15) if walkers.get("hind") and i == pairs - 1 else 1), th * thick * (1.25 if not body else 1), mark) for i, s in enumerate(spots)] + arms
        if walkers.get("fan") and len(spots) > 1: first, last = walkers["fan"]; [l.update(fan=round(last + (first - last) * l["at"])) for l in plan["limbs"][:len(spots)]]          # where the first and the last pair point, in degrees from straight ahead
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


def lands(a) -> bool:
    """Seals come ashore unless the words put them into the water. A creature from before they could keeps the body it was saved with."""
    return bool(a["sculpted"]) and a["medium"] not in {"deep_water", "shallow_water"}


def land(plan: dict, a, state: dict, who: dict) -> None:
    kin = {k: row if (row := LAND.get(v)) and (not row.get("ashore") or lands(a)) and (not row.get("new") or a["sculpted"]) else None for k, v in who.items()}
    if not any(kin.values()): return
    body, said, rise = kin["torso"], a.said("leg_count"), plan.get("rise"); gene = lambda k: "species_like" if who["torso"] == a["species_like"] and body else f"owner_{k}"
    legs, arms = [l for l in plan["limbs"] if l["role"] == "leg"], [l for l in plan["limbs"] if l["role"] == "arm"]; mark = legs[0].get("owner", 0) if legs else 0
    if body and body.get("ashore") and not a.said("arm_count"): arms = [l for l in arms if l["part"] != "flipper"]          # the swimming body's paddles: ashore its flippers are its legs
    if body:
        wide = max(.75, min(1.45, a.factor("bulk") * a.factor("torso_width") ** .5)); owner = {k: v for k, v in plan["trunk"].items() if k == "owner"}
        plan["trunk"] = {"part": f"trunk_{body['kind']}", "length": round(a.factor("torso_length"), 3), "width": round(wide, 3), "depth": round(wide ** .6, 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": 0.0}, **owner}
        state.update({k: body[k] for k in ("scales", "tall", "dress", "pattern") if k in body})
        if body.get("tall") and who["front_limbs"] in {None, who["torso"]} and not a.said("arm_count"): arms = [{"part": body["arms"], "at": 1.0, "role": "arm", "length": round(a.factor("arm_length"), 3), "thick": 1.0, "foot": 1, "spread": 1.0}] if body.get("arms") else []          # without arms all four are legs
        if body.get("arms"): a.why["arms"] = []; a.because("arms", body["arm_words"], gene("torso"))
        if body.get("lean") and kin["head"] is body: plan["trunk"].update(pitch=body["lean"]); plan["trunk"]["neck"]["pitch"] = round(body["lean"] * .65, 3); plan["heads"][0]["pitch"] = body["lean"]          # leans towards whoever looks, so that every arm shows; a head of another animal keeps it flat
        plan["back"] = [b for b in plan["back"] if a.said("adaptation")] + [dict(b) for b in body.get("back", [])]; [plan.pop(k, None) for k in ("stand", "swims", "swim", "fins")]; a.why["body"] = []; a.because("body", f"{body['words'][1][0].upper()}{body['words'][1][1:]}", gene("torso"))
        if not a.said("tail_style") and (natural_tail := who["torso"] == who["hind_limbs"] or not plan.get("tail")):
            plan.pop("tail", None)
            if body["tail"]: plan["tail"] = {**body["tail"], "length": round(a.factor("tail_length"), 3)}; a.why["tail"] = []; a.because("tail", body["tail_words"], gene("torso"))
    lender = kin["hind_limbs"] or (body if not legs and not arms else None)
    if body and body["legs"] is None and not said and (who["hind_limbs"] == who["torso"] or kin["hind_limbs"]):
        plan["limbs"] = arms; plan["stand"] = body["propped"] if plan["trunk"]["pitch"] and body.get("propped") else body["stand"]; a.why["legs"] = []; a.because("legs", body["stance"][0].upper() + body["stance"][1:], gene("torso")); a.why.pop("feet", None)
    elif lender and lender["legs"] and (legs or body):
        n = COUNT.get(a["leg_count"], 4) if said else 4 if body else max(2, len(legs) * 2); pairs = max(1, (n + 1) // 2); own = body is lender; spots = lender["at"] if own and lender.get("at") and not said else [0.0] if pairs == 1 else [1 - i / (pairs - 1) for i in range(pairs)]; scale = lender.get("short", 1.0) if body is lender else 1.0 if body else lender["on"]
        plan["limbs"] = [leg(lender["legs"][1 if s > .5 else 0], s, scale * (a.factor("leg_length") if not own else 1.0), scale ** .6 * a.factor("leg_length") ** .3 * (1 if own else .95), mark) for s in spots] + arms
        if own and lender.get("haul"): [l.update(haul=True) for l in plan["limbs"] if l["role"] == "leg"]
        a.why["legs"] = []; a.because("legs", lender["stance"][0].upper() + lender["stance"][1:], gene("hind_limbs")); state["crouch"] = 0.0
    if kin["head"] and not rise:
        name = f"head_{kin['head']['kind']}"; own = body is kin["head"]; h = plan["heads"][0]; h.update(part=name, axes={}, size=round(a.factor("head_ratio") * (1.0 if own else HEAD_SIZE[name]), 3)); h.pop("beak", None); h.pop("ears", None)
        size = a.factor("eye_scale"); plan["eyes"] = {"count": plan["eyes"]["count"], "size": round(size if a.said("eye_scale") else max(.75, min(1.27, size)), 3), "disc": 0.0, "forward": 0.0}; state["bare_face"] = True
        a.why["head"] = []; a.because("head", f"{kin['head']['words'][0][0].upper()}{kin['head']['words'][0][1:]}", gene("head")); a.why["ears"] = []; a.because("ears", "No outer ears", gene("head"))
        if kin["head"].get("blind") and not a.said("eye_count"): plan["eyes"]["count"] = 0; a.why["eyes"] = []; a.because("eyes", "No eyes: it feels its way", gene("head"))
        if kin["head"].get("tusked"): plan.pop("tusks", None)          # its own are sculpted with the head
        if kin["head"].get("whiskers"): state["whiskers"] = kin["head"]["whiskers"]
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
    """The kind of flier this library animal is, or None. Wings of bare skin come with the same kind of rule: their own head, small feet, a slim body."""
    if animal in {None, "none", MIX} or animal not in library(): return None
    return "bare_skin" if animal in LEATHER else family(animal) if family(animal) in FLIERS and animal not in FACED else None


def birds(plan: dict, a, state: dict, who: dict) -> None:
    from .special import NOSES
    kin = {k: feathered(v) for k, v in who.items()}; h = plan["heads"][0]; mixed = a["concept_type"] == "hybrid"
    if kin["head"] and not plan.get("rise") and h["part"] in WARM:
        kind = FLIERS[kin["head"]]; own_axes = {k: v for k, v in library()[who["head"]]["axes"].items() if isinstance(v, (int, float))}; bird = kind["beak"] is not None
        flat = NOSES.get(who["head"]) == "bill"          # a broad flat bill is set on later
        if flat: h.pop("beak", None)
        elif bird and not h.get("beak"): h["beak"] = {"size": round(kind["beak"] * own_axes.get("beak", 1.0), 3), "hook": own_axes.get("hook", .45), "depth": 1.05}
        slim = bird and not flat and h["beak"]["hook"] < .5
        h.update(part=f"head_{kind['head']}", axes={}, size=round(min(1.75, h["size"] * kind["grow"]), 3)); h.pop("ears", None)
        plan["eyes"] = {**plan["eyes"], "size": round(a.factor("eye_scale") * (kind["eyes"] if not a.said("eye_scale") else 1.0), 3), "disc": 0.0, "forward": 0.0}
        if h.get("beak"): b = h["beak"]; b["size"] = round(b["size"] * (kind["bill"] if kind.get("long") or not slim else .72), 3); b["long"] = kind.get("long") or (1.55 if slim else 1.0); b["hook"] = max(.12, b["hook"])
        state["bill"] = next((v for k in ("bill", "beak") if isinstance(v := library()[who["head"]]["axes"].get(k), str)), None)          # its own colour, where the bird is known for it
        if kind.get("ears"): state["bare_face"] = False; a.why["ears"] = []; a.because("ears", kind["ears"], "owner_head" if mixed else "species_like")
    if kin["hind_limbs"]:
        kind = FLIERS[kin["hind_limbs"]]; long, girth = LEG_OF[kind["leg"]]
        for l in plan["limbs"]:
            if l["role"] != "leg" or l["part"] not in WARM_LEGS: continue
            l.update(part=kind["leg"], length=round(l["length"] / long, 3), thick=round(l["thick"] / girth if girth < .6 else max(.6, l["thick"] / girth), 3), foot=1)
            if girth < .6: l.pop("round", None)
        a.why["feet"] = []; a.because("feet", kind["feet"], "owner_hind_limbs" if mixed else "species_like")
    if kin["torso"] and FLIERS[kin["torso"]].get("slim"):          # a light body under wide wings; the skin between them needs no tail
        plan["trunk"].update(length=.62, width=.80, depth=.78, pitch=.80); plan["trunk"]["neck"].update(length=.35, girth=.9)
        if not a.said("tail_style"): plan.pop("tail", None); a.why.pop("tail", None)
        for l in plan["limbs"]: l.update(length=round(max(.35, l["length"] * .75), 3))
    tail = a["owner_tail"] if a["owner_tail"] not in {None, "none", MIX} else who["torso"] if feathered(who["torso"]) else None
    if (kind := feathered(tail)) and FLIERS[kind].get("fan") and not a.said("tail_style"):          # a bird's tail is a stump with a fan of long feathers
        eyed = trained(tail); state["fan"] = tail; plan["tail"] = {"part": STUMP, "length": .30, "thick": 1.1, "lift": .9 if eyed else .5}
        a.why["tail"] = []; a.because("tail", "A great fan of feathers with an eye on every tip" if eyed else "A fan of long feathers", "owner_tail" if mixed else "species_like")
    if who["head"] in library() and trained(who["head"]): state["crest"] = True


def trained(animal: str) -> bool:
    """Its pattern is a train of feathers with eyes; such a bird also wears a small crest."""
    return library()[animal]["coat"].get("pattern") == "train"
