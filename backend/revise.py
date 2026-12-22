"""Edits are a short list of plain orders kept with the creature and carried out, in order, on the finished plan.

The first description decides the creature; an edit then changes the drawn body itself. That is why a new instruction
always beats the old words, why everything an edit does not mention stays exactly the same, and why edits add up: a
later order of the same kind replaces the earlier one. No model call here: edits.py asks Jev what was meant.

An order that cannot be carried out raises Cannot with one plain sentence for the person who asked.
"""
from __future__ import annotations

from copy import deepcopy
from functools import lru_cache

from .crosses import EARS, FLIERS, HUMAN, WORDS, body as anatomy, family
from .species import library

PLACES = {"head": "head", "body": "body", "legs": "legs", "arms": "legs", "tail": "tail", "coat": "coat", "wings": "wings", "horns": "horns", "ears": "ears", "eyes": "eyes", "muzzle": "muzzle", "neck": "neck", "size": "body", "weight": "body", "belly": "coat", "back": "coat", "nose": "muzzle"}      # which part of `why` an order belongs to
HEAD = ("ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead")
LEGS, TAIL, TRUNK = ("leg_lower", "leg_upper", "paw", "pad"), ("tail", "tail_tip"), ("flank", "saddle", "belly", "ruff", "nape", "throat")
PAINTED = {"head": ("bridge", "muzzle", "cheek", "forehead", "eyering", "browspot", "chin", "ear_out"), "ears": ("ear_in", "ear_out"), "legs": ("leg_lower", "leg_upper", "paw"), "tail": TAIL, "belly": ("belly", "throat"), "back": ("saddle", "nape"), "nose": ("nose",)}
PALE = {"belly", "throat", "chin", "muzzle", "ear_in"}
MATERIAL_TONE = {"stone": ("85827e", .75), "bark": ("6a4a30", .75), "metal": ("b0b4b8", .8)}
OWLS = {"barn_owl", "great_horned_owl", "snowy_owl"}
SPREAD = {"spread": .16, "shift": 0.0}
WORD = {2: "two", 4: "four", 6: "six", 8: "eight", 10: "ten", 12: "twelve"}
SCALES = ("head", "ears", "eyes", "muzzle", "neck", "body", "legs", "arms", "tail", "wings", "horns", "size", "weight")
COUNTS = ("legs", "arms", "eyes", "wings")
HABITATS = ("forest", "savanna", "grassland", "desert", "mountain", "tundra", "swamp", "river", "coast", "ocean", "cave", "ruins", "urban")
CLIMATES = ("arctic", "cold", "temperate", "hot", "tropical")


class Cannot(Exception):
    """One plain sentence that says why an order was not carried out."""


def a(word: str) -> str: return f"{'an' if word[0] in 'aeiou' else 'a'} {word}"


def called(source: str) -> str:
    """The everyday name: "crocodile", not "Nile crocodile"."""
    if source in {HUMAN, "woman"}: return source
    full = library()[source]["name"].lower(); short = WORDS.get(source, "").split()
    return short[0] if short and (" " in full or source == "tyrannosaurus") else full


def valid(orders) -> bool:
    """Only orders this file knows, with values inside their authored domain."""
    from .phenotype import COLORS, COVER, GLASSY
    animal = lambda x: x in {None, HUMAN, "woman"} or isinstance(x, str) and x in library()
    if not isinstance(orders, list) or len(orders) > 120: return False
    for o in orders:
        if not isinstance(o, dict) or not isinstance(o.get("do"), str) or set(o) - {"do", "part", "from", "on", "kind", "n", "by", "value", "near"}: return False
        do, part = o["do"], o.get("part")
        if not animal(o.get("from")) or not isinstance(o.get("on", True), bool) or o.get("kind") not in {None, "feathered", "bat", "insect", "curved", "straight", "branching", "spiral", "crown"}: return False
        if do in {"head", "body", "legs", "tail", "coat", "wings", "horns", "ears", "arms", "scars", "wet"}: continue
        if do == "count" and part in COUNTS and isinstance(o.get("n"), int) and not isinstance(o["n"], bool) and 0 <= o["n"] <= 100: continue
        if do == "scale" and part in SCALES and isinstance(o.get("by"), (int, float)) and .1 <= o["by"] <= 10: continue
        if do == "paint" and part in {*PAINTED, "coat", "eyes", "wings", "horns"} and o.get("value") in {*COLORS, "darker", "lighter"}: continue
        if do == "cover" and o.get("value") in {*COVER, *GLASSY}: continue
        if do == "pattern" and o.get("value") in {"stripes", "spots", "none"}: continue
        if do == "place" and o.get("value") in {*HABITATS, *CLIMATES}: continue
        return False
    return True


def add(orders: list[dict], new: list[dict]) -> list[dict]:
    """A later order of the same kind on the same part replaces the earlier one; changes of size add up."""
    key = lambda o: (o["do"], o.get("part"), "tone" if o.get("value") in {"darker", "lighter"} else "season" if o.get("value") in CLIMATES else None)
    out = list(orders)
    for o in new:
        if o["do"] != "scale" and key(o)[2] != "tone": out = [x for x in out if key(x) != key(o)]
        if o["do"] == "paint" and o["part"] == "coat" and key(o)[2] is None: out = [x for x in out if not (x["do"] == "paint" and x["part"] == "coat")]
        out.append(o)
    return out


@lru_cache(maxsize=256)
def _donor(source: str) -> dict:
    from .phenotype import build
    facts = anatomy(source); animal = source in library(); like = source if animal else "none_of_these"
    kind = family(source); wide = kind in {"avian", "ratite", "penguin"}
    return build({"concept_type": "ordinary", **{k: like for k in ("species_like", "head_like", "coat_like", "limb_like", "appendage_like")}, "surface": "wool" if source == "sheep" else facts["surface"], "tail_style": "whip" if facts["tail"] == "none" else facts["tail"], "has_tail": True, "leg_count": "four", "arm_count": "none",
                  "has_wings": False, "has_ears": kind in EARS, "head_shape": "beaked" if wide else "blunt", "mouth": "hook" if wide else "graze" if kind in {"ungulate", "equine", "bovine"} else "tear", "owner_head": source}, [])


def donor(source: str) -> dict:
    """The plain animal a part is taken from, built by the same rules as every other creature."""
    return deepcopy(_donor("human" if source == "woman" else source))


def person(plan: dict) -> dict | None:
    """The human trunk in this body, whether it stands on its own legs or rises from another animal."""
    return next((t for t in (plan.get("rise"), plan["trunk"]) if t and t["part"].endswith(("_human", "_woman"))), None)


def hard(ph: dict) -> bool: return bool(ph["material"]) or ph["cover"] in {"stone", "bark", "metal"}


def skins(ph: dict) -> list[dict]: return [ph["coat"]] + ([ph["second"]["coat"]] if ph["second"] else [])


def lend(ph: dict, coat: dict, rows: dict, regions) -> None:
    """Copy one animal's skin onto these regions. A creature made of stone stays stone and only takes the tint."""
    from .phenotype import toward
    for r in regions:
        new = list(rows[r])
        if hard(ph): new = [*toward(rows[r][:3], coat[r][:3], .72), 0, *toward(rows[r][4:7], coat[r][4:7], .72), rows[r][7], *toward(rows[r][8:11], coat[r][8:11], .72), coat[r][11]]
        coat[r] = [round(x, 5) for x in new]


def tint(row: list, colour: list, amount: float, reference: float) -> None:
    """Repaint while keeping the region's own light and dark."""
    from .phenotype import luma, toward
    for i in (0, 4, 8):
        level = min(max((luma(row[i:i + 3]) + .02) / (reference + .02), .25), 1.8)
        row[i:i + 3] = [round(x, 5) for x in toward(row[i:i + 3], [min(1, c * level) for c in colour], amount)]


# --- whole parts from another animal -------------------------------------------------------------------------------

def head(ph: dict, o: dict) -> tuple[str, str | None]:
    source = o.get("from"); plan = ph["plan"]
    if not source: raise Cannot("I could not tell which animal the new head should come from.")
    if o.get("on") is False: raise Cannot("A creature without a head cannot be built here.")
    d = donor(source); old = (plan["heads"] or [{}])[0]; kind = family(source) if source != "woman" else HUMAN; figure = person(plan); room = plan["trunk"].get("size", 1.0)
    new = deepcopy(d["plan"]["heads"][0])
    if kind == HUMAN: new = {"part": "head_woman" if source == "woman" else "head_human", "size": figure.get("size", 1.0) if figure else round(1.6 * max(1, room * .8), 3), "axes": {}}
    else: new["size"] = round(new["size"] * (figure.get("size", 1.0) * .68 if figure else room ** .75), 3)
    new["owner"] = 1 if ph["second"] is None else old.get("owner", 0)
    eyes, mine = plan["eyes"], d["plan"]["eyes"]; many = eyes["count"] if eyes["count"] not in {0, 2} else 2
    plan["eyes"] = {**mine, "count": many}; plan["heads"] = [new, *plan["heads"][1:]]
    ph["eye"] = {k: v for k, v in d["eye"].items()}
    if kind == HUMAN: from_human(ph)
    ph["parts"].pop("whiskers", None)
    if d["parts"].get("whiskers") and not hard(ph): ph["parts"]["whiskers"] = d["parts"]["whiskers"]
    if ph["second"] is None:
        coat = deepcopy(d["coat"])
        if hard(ph): own = deepcopy(ph["coat"]); lend(ph, own, d["coat"], [r for r in own if r not in {"nose", "lid", "lip", "pad"}]); coat = own
        ph["second"] = {"coat": coat, "cover": ph["cover"] if hard(ph) else d["cover"], "edge": dict(SPREAD)}
    else:                                                       # two skins already: the head takes its own colours inside the nearer one
        skin = ph["second"]["coat"] if new["owner"] else ph["coat"]; bare = {"nose", "lid", "lip"} if hard(ph) else set(); lend(ph, skin, d["coat"], [r for r in HEAD if r not in bare])
        if not hard(ph): ph["head_cover"] = d["cover"]
    ph["why"]["head"], ph["why"]["eyes"] = [], []
    for part in ("ears", "muzzle"): ph["why"].pop(part, None)
    say(ph, "eyes", f"Eyes of {a(called(source))}"); name = called(source); note = None
    if new["part"] == "head_dinosaur" and kind != "dinosaur": note = f"There is no {name} snout in the kit yet, so I used the dinosaur head."
    elif kind in {"avian", "ratite", "penguin"} and source not in OWLS: note = f"There is no {name} head in the kit yet, so I set a beak into the nearest head."
    elif new["part"].split("_", 1)[1] not in {kind, "human", "woman", "owl"} and kind != "dinosaur": note = f"There is no {name} head in the kit yet, so I used the nearest one and gave it the colours of {a(name)}."
    return f"The head of {a(name)}", note


def from_human(ph: dict) -> None:
    from .phenotype import HUMAN_EYE
    ph["eye"] = dict(HUMAN_EYE)


def trunk(ph: dict, o: dict) -> tuple[str, str | None]:
    source, plan = o.get("from"), ph["plan"]
    if not source: raise Cannot("I could not tell which animal the new body should come from.")
    if source in {HUMAN, "woman"}: raise Cannot("I can give it a human head, but a human body needs a new creature.")
    d = donor(source); new = d["plan"]["trunk"]; old = plan["trunk"]
    if source in OWLS: new = {"part": "trunk_owl", "size": 1.5, "pitch": .45}
    elif plan.get("rise"): new = {**new, "part": new["part"].replace("trunk_", "barrel_"), "pitch": 0.0, "arch": 0.0, "neck": {}}; new.pop("chest", None)
    if "owner" in old: new["owner"] = old["owner"]
    plan["trunk"] = new; lend(ph, ph["second"]["coat"] if old.get("owner") and ph["second"] else ph["coat"], d["coat"], TRUNK); kind = family(source); name = called(source)
    return f"The body of {a(name)}", None if source in OWLS or new["part"].split("_", 1)[1] == kind else f"There is no {name} body in the kit yet, so I used the nearest one."


def legs(ph: dict, o: dict) -> tuple[str, str | None]:
    source, plan = o.get("from"), ph["plan"]
    if o.get("on") is False: return count(ph, {"part": "legs", "n": 0})
    if not source: raise Cannot("I could not tell which animal the new legs should come from.")
    name, kind = called(source), family(source) if source != "woman" else HUMAN; d = donor(source); have = pairs(ph)
    if kind == "cephalopod":
        n = 8 if source != "squid" else 10; plan["limbs"] = [l for l in plan["limbs"] if l["role"] == "arm" and l["part"] != "flipper"]; plan["ring"] = {"count": n, "stand": .46, "length": 1.55, "thick": 1.45, "radius": .19, "owner": 0}; plan.pop("stand", None); lend(ph, ph["coat"], d["coat"], LEGS); return f"The arms of {a(name)}, in a ring", None
    if have is None: have = 1 if plan["trunk"]["part"] == "trunk_owl" else 2
    row = {"fore_human": 1} if kind == HUMAN else None; models = [l for l in d["plan"]["limbs"] if l["role"] == "leg"]
    base = {"length": 1.0, "thick": 1.0, "foot": 1} if row else {k: models[0][k] for k in ("length", "thick", "foot")}; build = "human" if row else models[0]["part"].split("_", 1)[1]
    stand(ph, have, build, base, keep=False); lend(ph, ph["coat"], d["coat"], LEGS)
    return f"The legs of {a(name)}", None if build == kind else f"There are no {name} legs in the kit yet, so I used the nearest ones."


def tail(ph: dict, o: dict) -> tuple[str, str | None]:
    plan, source = ph["plan"], o.get("from")
    if o.get("on") is False:
        if not plan.get("tail") and not ph["parts"].get("tail"): raise Cannot("It has no tail to remove.")
        plan.pop("tail", None); ph["parts"].pop("tail", None); ph["why"].pop("tail", None); return "No tail", None
    if not source:
        if plan.get("tail"): raise Cannot("It already has a tail; tell me what should change about it.")
        kind = plan["trunk"]["part"].split("_", 1)[1]; plan["tail"] = {"part": f"tail_{kind if kind in {'canine', 'feline', 'bear', 'ungulate', 'equine'} else 'feline'}", "length": 1.0, "thick": 1.0, "lift": .3}; return "A tail", None
    if source in {HUMAN, "woman"} or anatomy(source)["tail"] == "none": raise Cannot(f"{a(called(source)).capitalize()} has no tail to lend.")
    d = donor(source); plan["tail"] = d["plan"]["tail"]; ph["parts"].pop("tail", None)
    if d["parts"].get("tail"): ph["parts"]["tail"] = d["parts"]["tail"]
    lend(ph, ph["coat"], d["coat"], TAIL); kind, name = family(source), called(source); near = plan["tail"]["part"].split("_", 1)[-1]
    return f"The tail of {a(name)}", None if near == kind or ph["parts"].get("tail") or plan["tail"].get("fin") else f"There is no {name} tail in the kit yet, so I used the nearest one."


def coat(ph: dict, o: dict) -> tuple[str, str | None]:
    source = o.get("from")
    if not source: raise Cannot("I could not tell which animal the new coat should come from.")
    d = donor(source); ph["cover"], ph["material"] = d["cover"], None; ph["plan"].pop("relief", None)
    for r, row in d["coat"].items():
        if r not in {"nose", "lid", "lip", "pad"}: ph["coat"][r] = row
    ph["pattern"], ph["ink"] = d["pattern"], d["ink"]; ph["why"]["coat"] = []
    return f"The coat of {a(called(source))}", None


# --- parts that are there or not -----------------------------------------------------------------------------------

def wings(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import linear
    parts, source, kind = ph["parts"], o.get("from"), o.get("kind")
    if o.get("on") is False:
        if parts.pop("wings", None) is None: raise Cannot("Its folded wings are part of the body and cannot be taken off." if ph["plan"]["trunk"]["part"] == "trunk_owl" else "It has no wings to remove.")
        ph["why"].pop("wings", None); return "No wings", None
    if source and family(source) == "insect": kind = "insect"
    elif source and family(source) in FLIERS: kind = "feathered"
    if kind not in {"feathered", "bat", "insect"}: kind = "bat" if ph["cover"] in {"scales", "skin", "wet", "chitin"} else "feathered"
    old = parts.get("wings")
    if old and old["kind"] == kind and not source: raise Cannot("It already has wings.")
    skin = ph["second"]["coat"] if ph["second"] and (ph["plan"].get("rise") or ph["plan"]["trunk"].get("owner")) else ph["coat"]
    main = donor(source)["coat"]["saddle"][:3] if source and source in library() else old["main"] if old else [round(x * .8, 5) for x in linear("5a4634")] if kind == "bat" and ph["cover"] in {"fur", "wool"} else skin["saddle"][:3]
    parts["wings"] = {"kind": kind, "scale": old["scale"] if old else 1.0, "main": list(main), "tip": [x * .35 for x in main], "spread": 1, "pairs": old["pairs"] if old else 1}; ph["why"]["wings"] = []
    return f"{kind.capitalize()} wings, joined above the shoulder blades" + (f", coloured like {a(called(source))}" if source else ""), None


def horns(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import linear
    parts, source, kind = ph["parts"], o.get("from"), o.get("kind")
    if o.get("on") is False:
        if parts.pop("horns", None) is None: raise Cannot("It has no horns to remove.")
        ph["why"].pop("horns", None); return "No horns", None
    lent = donor(source)["parts"].get("horns") if source in library() else None
    if source and not lent: raise Cannot(f"{a(called(source)).capitalize()} has no horns to lend.")
    old = parts.get("horns"); style = {"straight": "straight_long", "branching": "antlers"}.get(kind, kind or "curved"); brown = linear("6a4a30" if style == "antlers" else "4a3c30")
    if old and not lent and (not kind or old["kind"] == style): raise Cannot("It already has horns.")
    parts["horns"] = lent or {"kind": style, "scale": old["scale"] if old else 1.0, "main": brown, "tip": linear("d8c8a8") if style == "antlers" else [x * .5 for x in brown], "gloss": .3}; ph["why"]["horns"] = []
    return ("Antlers" if parts["horns"]["kind"] == "antlers" else "Horns") + (f" of {a(called(source))}" if source else ""), None


def ears(ph: dict, o: dict) -> tuple[str, str | None]:
    h = ph["plan"]["heads"][0]; earless = h.get("ears") == 0 or h["part"] in {"head_owl", "head_dinosaur"}
    if o.get("on") is False:
        if earless: raise Cannot("It has no outer ears to remove.")
        h["ears"] = 0; ph["why"].pop("ears", None); return "No outer ears", None
    if h["part"] in {"head_owl", "head_dinosaur"} or h.get("beak"): raise Cannot("This kind of head cannot carry outer ears.")
    if not earless: raise Cannot("It already has ears; tell me what should change about them.")
    h.pop("ears", None); ph["why"]["ears"] = []; return "Outer ears", None


def arms(ph: dict, o: dict) -> tuple[str, str | None]:
    return count(ph, {"part": "arms", "n": 0 if o.get("on") is False else 2}, o.get("from"))


# --- how many ------------------------------------------------------------------------------------------------------

def pairs(ph: dict) -> int | None:
    n = sum(1 for l in ph["plan"]["limbs"] if l["role"] == "leg"); return n or None


def stand(ph: dict, n: int, build: str, base: dict, keep: bool = True) -> None:
    """n pairs of legs spread evenly under the trunk. The trunk changes only when it has to be carried differently: upright on two legs, level on more."""
    plan = ph["plan"]; T = plan["trunk"]; neck = T.get("neck") or {}
    if n > 1 and T is person(plan):                             # a person on many legs: the same trunk rises from a body long enough to carry them
        figure = {**T, "size": 1.42, "seat": [-.03, .03], "arms": {"drop": .42, "bend": .35}, "owner": T.get("owner", 0)}; plan["rise"] = figure; plan["trunk"] = {"part": "barrel_equine", "length": 1.0, "width": 1.0, "depth": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {}}; plan["heads"][0]["size"] = round(plan["heads"][0]["size"] * 1.42, 3)
    elif n > 1 and T.get("pitch", 0) > .3 and T["part"] != "trunk_owl": T["pitch"] = 0.0; neck.update(pitch=0.0)
    elif n == 1 and T.get("pitch", 0) < .3 and T["part"].startswith("trunk_") and T["part"] != "trunk_owl": T["pitch"] = .35 if ph["parts"].get("wings") else .75; neck.update(pitch=round(neck.get("pitch", 0) - .25, 3))
    old = [l for l in plan["limbs"] if l["role"] == "leg"]; others = [l for l in plan["limbs"] if l["role"] != "leg" and l["part"] != "flipper"]; rows = []
    splay = min(.55, round(.09 * (2 * n - 4), 3)) if n > 2 else 0.0
    for i in range(n):
        at = (.42 if plan["trunk"]["part"] == "trunk_owl" or ph["parts"].get("wings") else 0.0) if n == 1 else 1 - i / (n - 1)
        if n > 1 and any(l["role"] == "arm" and l.get("on") != "rise" for l in others): at *= .86        # free arms keep the shoulders to themselves
        if not keep and n == len(old): at = old[i]["at"]
        rows.append({"part": "hind_human" if build == "human" else f"{'hind' if at < .3 or n == 1 else 'fore'}_{build}", "at": round(at, 3), "role": "leg", **base, "splay": splay if keep or n != len(old) else old[i].get("splay", 0.0), "spread": 1.0})
    plan["limbs"] = rows + others; plan.pop("stand", None); plan.pop("ring", None)


def count(ph: dict, o: dict, source: str | None = None) -> tuple[str, str | None]:
    part, n, plan = o["part"], o["n"], ph["plan"]; note = None
    if part == "eyes":
        if n > 11: note, n = "More than eleven eyes do not fit on one head, so it has eleven.", 11
        if plan["eyes"]["count"] == n: raise Cannot(f"It already has {n or 'no'} eye{'s' if n != 1 else ''}.")
        plan["eyes"]["count"] = n; ph["why"]["eyes"] = []; return "No visible eyes" if not n else "One eye" if n == 1 else f"{n} eyes, each with its own lids", note
    if part == "wings":
        if not n: return wings(ph, {"on": False})
        if not ph["parts"].get("wings"): wings(ph, {"on": True})
        p = min(3, max(1, (n + 1) // 2)); ph["parts"]["wings"]["pairs"] = p; return f"{WORD[2 * p].capitalize()} wings", None if 2 * p == n else f"Wings come in pairs and three pairs is the most, so it has {WORD[2 * p]}."
    if part == "arms":
        have = [l for l in plan["limbs"] if l["role"] == "arm" and l["part"] != "flipper"]; rise = person(plan)
        if n == 0:
            if rise and "bust_" in rise["part"]: rise["part"] = rise["part"].replace("bust_", "trunk_"); rise.pop("arms", None)
            elif not have: raise Cannot("It has no arms to remove.")
            plan["limbs"] = [l for l in plan["limbs"] if l not in have]; return "No arms", None
        want = min(6, n + n % 2); there = 2 * len(have) + (2 if rise and "bust_" in rise["part"] else 0)
        if want != n: note = f"Arms come in pairs and six is the most, so it has {WORD[want]}."
        if there == want: raise Cannot(f"It already has {WORD[want]} arms.")
        if rise: raise Cannot("Its upper body can carry only its own two arms.")
        kind = family(source) if source in library() else HUMAN if source else None; build = "human" if kind == HUMAN else kind if kind in {"canine", "feline", "bear"} else "feline"; plan["limbs"] = [l for l in plan["limbs"] if l not in have]
        for i in range(want // 2): plan["limbs"].append({"part": f"fore_{build}", "at": round(1.0 - .16 * i, 3), "role": "arm", "length": .92, "thick": .92, "foot": 1.08, "swing": round(.55 - .2 * i, 3), "spread": 1.25})
        return f"{WORD[want].capitalize()} free arms", note
    ring = plan.get("ring"); have = pairs(ph)
    if ring:
        m = min(12, max(3, n))
        if n == 0: raise Cannot("The arms carry this body, so they cannot all be removed.")
        if ring["count"] == m: raise Cannot(f"It already stands on {WORD.get(m, m)} arms.")
        ring["count"] = m; ring["thick"] = round(1.45 * (8 / m) ** .35, 3); ph["why"]["legs"] = []; return f"{m} arms in a ring under the body", None if m == n else f"A ring needs between three and twelve arms, so it has {WORD.get(m, m)}."
    if n == 0:
        if not have: raise Cannot("It has no legs to remove.")
        plan["limbs"] = [l for l in plan["limbs"] if l["role"] != "leg"]; plan["stand"] = .30; ph["why"].pop("legs", None); ph["why"].pop("feet", None); return "No legs: it lies on the ground", None
    want = min(12, n + n % 2)
    if want != n: note = f"Legs come in pairs and twelve is the most, so it has {WORD[want]}."
    if have == want // 2: raise Cannot(f"It already has {WORD[want]} legs.")
    old = [l for l in plan["limbs"] if l["role"] == "leg"]; kind = plan["trunk"]["part"].split("_", 1)[1]; build = old[0]["part"].split("_", 1)[1] if old else kind if kind in {"canine", "feline", "bear", "ungulate", "equine"} else "feline"
    if not have and any(l["part"] == "flipper" for l in plan["limbs"]): note = note or "Its flippers made room for the legs."
    base = {k: old[0].get(k, 1.0) for k in ("length", "thick", "foot")} if old else {"length": 1.0, "thick": 1.0, "foot": 1}
    if want > 4 and (have or 2) <= 2: base["thick"] = round(base["thick"] * .9, 3)
    if want > 2 and any(l["role"] == "arm" and l["part"] != "flipper" for l in plan["limbs"]):          # an upright body comes down on all its feet
        plan["limbs"] = [l for l in plan["limbs"] if l["role"] != "arm" or l["part"] == "flipper"]; note = note or "It came down on all its feet, so its arms became legs."
    stand(ph, want // 2, build, base); ph["why"]["legs"] = []
    return f"{WORD[want].capitalize()} jointed legs", note


# --- how large -----------------------------------------------------------------------------------------------------

def scale(ph: dict, o: dict) -> tuple[str, str | None]:
    part, by, plan = o["part"], o["by"], ph["plan"]; more = by > 1; h = plan["heads"][0]; T = plan["trunk"]; R = plan.get("rise"); P = person(plan) or {"part": ""}; ring = plan.get("ring"); moved = False
    leg, arm = [l for l in plan["limbs"] if l["role"] == "leg"], [l for l in plan["limbs"] if l["role"] == "arm"]

    def grow(row, key, factor, lo, hi, start=1.0):
        nonlocal moved
        old = row.get(key, start); new = round(min(max(old * factor, lo), hi), 4)
        if new != old: row[key] = new; moved = True
    size = "Larger" if more else "Smaller"; long = "Longer" if more else "Shorter"
    if part == "size": grow(ph, "height_m", by ** 1.6, .02, 60); text = f"{size}: about {ph['height_m']:.2g} m at the shoulder"
    elif part == "head": grow(h, "size", by, .5, 2.6); text = f"{size} head"
    elif part == "eyes":
        if not plan["eyes"]["count"]: raise Cannot("It has no visible eyes.")
        grow(plan["eyes"], "size", by, .5, 2.4); text = f"{size} eyes"
    elif part in {"ears", "muzzle"}:
        if h["part"] in {"head_owl", "head_dinosaur", "head_human", "head_woman"} or part == "ears" and h.get("ears") == 0 or part == "muzzle" and h.get("beak") is None and not h.get("axes"): raise Cannot(f"The {part} of this head cannot be resized." if h.get("ears") != 0 or part == "muzzle" else "It has no outer ears.")
        if part == "muzzle" and h.get("beak"): grow(h["beak"], "size", by, .04, .3); text = f"{size} beak"
        else:
            for key, share in (("ear_length", 1), ("ear_width", .5)) if part == "ears" else (("muzzle_length", 1),):
                old = h["axes"].get(key, 0); new = round(min(max(old + (by - 1) * 1.6 * share, -.6 if part == "ears" else -.8), 2.2 if key == "ear_length" else 1.3 if key == "ear_width" else .7), 3); moved |= new != old; h["axes"][key] = new
            text = f"{size if part == 'ears' else long} {part}"
    elif part == "neck":
        neck = (R or T).setdefault("neck", {}); grow(neck, "length", by, .35, 2.6); text = f"{long} neck"
    elif part == "body": grow(T, "length", by, .45, 1.9); text = f"{long} body"
    elif part == "legs":
        if ring: grow(ring, "length", by, .7, 3)
        for l in leg: grow(l, "length", by, .4, 2.4)
        if not ring and not leg: raise Cannot("It has no legs to change.")
        text = f"{long} {'arms' if ring else 'legs'}"
    elif part == "arms":
        if "bust_" in P["part"]: grow(P.setdefault("arms", {}), "length", by, .5, 1.8)
        for l in arm: grow(l, "length", by, .4, 2.2)
        if ring: grow(ring, "length", by, .7, 3)
        if not arm and not ring and "bust_" not in P["part"]: raise Cannot("It has no arms to change.")
        text = f"{long} arms"
    elif part == "tail":
        if not plan.get("tail"): raise Cannot("It has no tail to change.")
        grow(plan["tail"], "length", by, .15, 2.8); text = f"{long} tail"
    elif part in {"wings", "horns"}:
        if not ph["parts"].get(part): raise Cannot(f"It has no {part} to change.")
        grow(ph["parts"][part], "scale", by, .3, 2.6); text = f"{size} {part}"
    else:                                                        # weight: ribs, belly, neck and limbs together, every body the creature is built from
        for B in [T] + ([R] if R else []):
            grow(B, "width", by, .45, 2.0); grow(B, "depth", by ** .4, .6, 1.7)
            if B.get("neck"): grow(B["neck"], "girth", by ** .5, .35, 2.6)
        for l in leg + arm: grow(l, "thick", by ** .65, .4, 2.2)
        if ring: grow(ring, "thick", by ** .65, .5, 3)
        if "bust_" in P["part"]: grow(P.setdefault("arms", {}), "thick", by ** .65, .5, 1.8)
        text = "Heavier: more flesh on the bones" if more else "Thinner: little fat or muscle"
    if not moved: raise Cannot(f"Its {'body' if part in {'size', 'weight'} else part} cannot get any {('larger' if more else 'smaller') if part != 'weight' else 'heavier' if more else 'thinner'} than this.")
    return text, None


# --- what covers it ------------------------------------------------------------------------------------------------

def paint(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import BARE, COLORS, linear, luma, toward
    part, value = o["part"], o["value"]; tone = value in {"darker", "lighter"}; colour = None if tone else linear(COLORS[value]); name = {"crimson": "red", "cobalt": "blue", "emerald": "green", "violet": "purple"}.get(value, value.replace("_", " "))
    change = lambda c: [round(x * .45, 5) for x in c] if value == "darker" else [round(x, 5) for x in toward(c, [.9, .88, .84], .45)] if value == "lighter" else [round(x, 5) for x in colour]
    label = {"coat": "All over", "eyes": "Eyes", "belly": "Belly"}.get(part, part.capitalize())
    if part == "eyes":
        if not ph["plan"]["eyes"]["count"]: raise Cannot("It has no visible eyes to colour.")
        ph["eye"]["iris"] = [round(x, 4) for x in change(ph["eye"]["iris"])]; ph["why"]["eyes"] = []; return f"{name.capitalize()} eyes", None
    if part in {"wings", "horns"}:
        row = ph["parts"].get(part)
        if not row: raise Cannot(f"It has no {part} to colour.")
        row["main"] = change(row["main"]); row["tip"] = [x * (.35 if part == "wings" else .5) for x in row["main"]]; return f"{name.capitalize()} {part}", None
    if part == "tail" and not ph["plan"].get("tail"): raise Cannot("It has no tail to colour.")
    coats = [ph["coat"]] if part in {"legs", "tail"} and ph["plan"].get("rise") else skins(ph)
    for rows in coats:
        reference = luma(rows["flank"][:3])
        for r in PAINTED.get(part) or [r for r in rows if r not in BARE]:
            if tone:
                for i in (0, 4, 8): rows[r][i:i + 3] = change(rows[r][i:i + 3])
            else: tint(rows[r], colour, .72 if part == "coat" and r in PALE and value not in {"black", "white"} else .94, reference if part == "coat" else luma(rows[r][:3]))
    if part == "coat":
        ph["glass"] = change(ph["glass"])
        if ph["parts"].get("wings"): w = ph["parts"]["wings"]; w["main"] = change(w["main"]); w["tip"] = [x * .35 for x in w["main"]]
        ph["why"]["coat"] = [r for r in ph["why"].get("coat", []) if "olour" not in r["text"]]
    return f"{label}: {name}", None


def cover(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import BARE, COVER, FEATHERS, GLASSY, WOLF, linear, luma
    value = o["value"]; kind = COVER.get(value, "fur"); glass = value if value in GLASSY else None
    if (ph["cover"], ph["material"]) == (kind, glass): raise Cannot(f"It is already covered in {value}." if not glass and kind not in {"stone", "metal", "bark"} else f"It is already made of {value}.")
    ph["cover"], ph["material"] = kind, glass
    if ph["second"]: ph["second"]["cover"] = kind
    ph.pop("head_cover", None); ph["plan"].pop("relief", None)
    if kind in {"stone", "bark"}: ph["plan"]["relief"] = {"amount": .01}
    for rows in skins(ph):
        reference = luma(rows["flank"][:3])
        for r, row in rows.items():
            if r in BARE: continue
            row[3] = 0 if glass or kind not in {"fur", "feathers"} else round(FEATHERS[r] if kind == "feathers" else max(.0032, WOLF[r][1]), 5); row[11] = 0
            if kind in MATERIAL_TONE and not glass: tint(row, linear(MATERIAL_TONE[kind][0]), MATERIAL_TONE[kind][1], reference)
        if kind in {"stone", "bark", "metal", "scales", "chitin"}:
            for r, near in {"nose": "bridge", "lip": "muzzle", "lid": "eyering", "pad": "paw"}.items(): rows[r] = [*(round(x * .8, 5) for x in rows[near][:11]), 0]; rows[r][3] = 0
    if kind != "fur" or glass: ph["parts"].pop("whiskers", None)
    ph["why"]["coat"] = []; return (f"Made of {value}" if glass or kind in {"stone", "bark", "metal"} else f"Covered in {value}"), None


def pattern(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import linear
    if ph["pattern"] == o["value"]: raise Cannot(f"It already has {o['value']}." if o["value"] != "none" else "It has no pattern to remove.")
    ph["pattern"] = o["value"]
    if o["value"] != "none": ph["ink"] = [x * .9 for x in linear("1c130d")]
    return f"{o['value'].capitalize()} around the body" if o["value"] != "none" else "One plain coat without a pattern", None


def place(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import scene_for
    v = o["value"]; own = {"habitat": "unspecified", "climate": "unspecified"}
    if v == "ocean": ph["scene"] = {**scene_for({"habitat": "ocean"}, own), "name": "deep water", "ground": "sand", "water": 1.0, "tint": [.34, .74, .82], "fog": [.030, .150, .185], "murk": .94}
    elif v == "cave": ph["scene"] = {**scene_for({"habitat": "ruins"}, own), "name": "lightless cave", "ground": "rock", "water": 0, "tint": [.46, .48, .54], "fog": [.012, .012, .015], "murk": .96}
    elif v in {"temperate", "hot", "tropical"}: ph["scene"] = scene_for({"habitat": {"temperate": "forest", "hot": "savanna", "tropical": "swamp"}[v]}, own)
    else: ph["scene"] = scene_for({"climate": v} if v in CLIMATES else {"habitat": v, "climate": "temperate" if v != "tundra" else "unspecified"}, own)
    return f"Now in {ph['scene']['name']}", None


def scars(ph: dict, o: dict) -> tuple[str, str | None]:
    if ph["state"]["scars"] == 1.0: raise Cannot("It is already scarred.")
    ph["state"]["scars"] = 1.0; return "Old wounds where hair no longer grows", None


def wet(ph: dict, o: dict) -> tuple[str, str | None]:
    on = o.get("on", True)
    if bool(ph["state"]["wet"] > .5) == on: raise Cannot("It is already wet." if on else "It is already dry.")
    ph["state"]["wet"] = 1.0 if on else 0.0
    if ph["cover"] in {"skin", "wet"}: ph["cover"] = "wet" if on else "skin"
    return "Soaked through" if on else "Dry", None


DO = {"head": head, "body": trunk, "legs": legs, "tail": tail, "coat": coat, "wings": wings, "horns": horns, "ears": ears, "arms": arms, "count": count, "scale": scale, "paint": paint, "cover": cover, "pattern": pattern, "place": place, "scars": scars, "wet": wet}
BELONGS = {"cover": "coat", "pattern": "coat", "place": "body", "scars": "coat", "wet": "coat"}


def say(ph: dict, part: str, text: str) -> None:
    ph["why"].setdefault(part, []).append({"text": text, "kind": "words", "gene": None})


def revise(ph: dict, orders: list[dict] | None, report: list | None = None) -> dict:
    """Carry out every order. One that no longer makes sense leaves the creature as it was and is reported."""
    if not orders or not ph.get("plan"): return ph
    for o in orders:
        trial = deepcopy(ph)
        try: text, note = DO[o["do"]](trial, o)
        except Cannot as no:
            if report is not None: report.append({"order": o, "done": False, "note": str(no)})
            continue
        part = BELONGS.get(o["do"]) or PLACES.get(o.get("part") or o["do"], "body"); say(trial, part, text); ph = trial
        if report is not None: report.append({"order": o, "done": True, "part": part, "text": text, "note": note})
    return ph
