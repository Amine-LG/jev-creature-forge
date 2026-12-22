"""Edits are a short list of plain orders kept with the creature and carried out, in order, on the finished plan.

The first description decides the creature; an edit then changes the drawn body itself. That is why a new instruction
always beats the old words, why everything an edit does not mention stays exactly the same, and why edits add up: a
later order of the same kind replaces the earlier one. No model call here: edits.py asks Jev what was meant.

An order that cannot be carried out raises Cannot with one plain sentence for the person who asked.
"""
from __future__ import annotations

from copy import deepcopy
from functools import lru_cache

from .crosses import EARS, FLIERS, HUMAN, LEATHER, WORDS, body as anatomy, family
from .species import library

PARTS = ("head", "muzzle", "eyes", "ears", "neck", "body", "legs", "feet", "tail", "coat", "wings", "horns", "arms", "belly", "back", "beak", "fin", "mane", "trunk", "tusks", "shell")      # the names every file of this app shares
PLACES = {p: p for p in PARTS} | {"size": "body", "weight": "body", "nose": "muzzle", "all": "coat", "clothes": "body"}      # which part of `why` an order belongs to
HEAD = ("ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead")
LEGS, TAIL, TRUNK = ("leg_lower", "leg_upper", "paw", "pad"), ("tail", "tail_tip"), ("flank", "saddle", "belly", "ruff", "nape", "throat")
# The regions of skin each part owns. Wings, horns, fins and a sting are parts of their own and keep their look in `parts`.
PAINTED = {"head": ("bridge", "muzzle", "cheek", "forehead", "eyering", "browspot", "chin", "ear_out"), "muzzle": ("bridge", "muzzle", "chin"), "ears": ("ear_in", "ear_out"), "neck": ("ruff", "nape", "throat"), "mane": ("ruff", "nape"), "body": ("flank", "saddle", "belly"), "belly": ("belly",), "back": ("saddle",),
           "legs": ("leg_lower", "leg_upper", "paw"), "feet": ("paw", "pad"), "arms": ("leg_lower", "leg_upper", "paw"), "tail": TAIL, "nose": ("nose",), "beak": ("nose",)}
PALE = {"belly", "throat", "chin", "muzzle", "ear_in"}
MATERIAL_TONE = {"stone": ("85827e", .75), "bark": ("6a4a30", .75), "metal": ("b0b4b8", .8), "gold": ("d8a13a", .92), "ice": ("bcdcea", .85), "glass": ("c4dcd8", .6), "crystal": ("b9a8dc", .6), "slime": ("7ab648", .7), "energy": ("ffb347", .85), "smoke": ("5a5c62", .8)}
MATERIALS = ("fur", "wool", "feathers", "scales", "skin", "chitin", "shell", "stone", "bark", "metal", "gold", "glass", "crystal", "ice", "slime", "energy", "smoke")
MADE = {"stone", "bark", "metal", "gold", "glass", "crystal", "ice", "slime", "energy", "smoke"}      # a body is made of these; the others cover it
LOCKS = .05                                                                                     # hair longer than this, a mane or a tail, is still there in stone or gold
OVERS = ("moss", "frost", "crystals", "armour", "flowers")
WHOLE_HEADS = {"head_owl", "head_dinosaur", "head_serpent", "head_crocodile", "head_turtle", "head_elephant"}      # sculpted in one piece, with their own mouth and no place for other ears
OWLS = {"barn_owl", "great_horned_owl", "snowy_owl"}
SPREAD = {"spread": .16, "shift": 0.0}
WORD = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 10: "ten", 12: "twelve"}
SCALES = ("head", "ears", "eyes", "muzzle", "neck", "body", "legs", "arms", "tail", "wings", "horns", "size", "weight", "feet", "belly", "back", "beak", "fin", "mane", "trunk", "tusks", "shell", "coat")
COUNTS = ("legs", "arms", "eyes", "wings", "head", "tail", "horns")
HABITATS = ("forest", "savanna", "grassland", "desert", "mountain", "tundra", "swamp", "river", "coast", "ocean", "cave", "ruins", "urban")
CLIMATES = ("arctic", "cold", "temperate", "hot", "tropical")
SETTINGS = ("swamp", "desert", "forest", "snow", "water", "cave", "ruins", "studio")                       # the eight places that can be drawn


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
        if not isinstance(o, dict) or not isinstance(o.get("do"), str) or set(o) - {"do", "part", "from", "on", "kind", "n", "by", "value", "near", "color"}: return False
        do, part = o["do"], o.get("part")
        if not animal(o.get("from")) or not isinstance(o.get("on", True), bool) or o.get("kind") not in {None, "feathered", "bat", "insect", "curved", "straight", "branching", "spiral", "crown", "spine", "plate", "trunk", "snout", "bill", "elephant", "walrus", "narwhal", "boar", "shell", "snail", "hump", "quills", "plates", "rhino"} or o.get("color") not in {None, *COLORS}: return False
        if do in {*PARTS, "scars", "wet", "dress"} or do == "wear" and part in PAINTED and o.get("from"): continue
        if do == "count" and part in COUNTS and isinstance(o.get("n"), int) and not isinstance(o["n"], bool) and 0 <= o["n"] <= 100: continue
        if do == "scale" and part in SCALES and isinstance(o.get("by"), (int, float)) and .1 <= o["by"] <= 10: continue
        if do == "paint" and part in {*PARTS, "nose", "clothes"} and o.get("value") in {*COLORS, "darker", "lighter"}: continue
        if do == "cover" and part in {None, *PARTS} and o.get("value") in {*COVER, *GLASSY}: continue
        if do == "over" and part in {"all", *PARTS} and o.get("value") in {*OVERS, "none"} and isinstance(o.get("by", 1), (int, float)) and 0 <= o.get("by", 1) <= 1: continue
        if do == "pattern" and o.get("value") in {"stripes", "spots", "none"}: continue
        if do == "place" and o.get("value") in {*HABITATS, *CLIMATES, *SETTINGS}: continue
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
    d = deepcopy(_donor("human" if source == "woman" else source))
    if source in {HUMAN, "woman"}:
        from .phenotype import human_coat, packed
        d["coat"] = packed(human_coat())
    return d


def person(plan: dict) -> dict | None:
    """The human trunk in this body, whether it stands on its own legs or rises from another animal."""
    return next((t for t in (plan.get("rise"), plan["trunk"]) if t and t["part"].endswith(("_human", "_woman"))), None)


def hard(ph: dict) -> bool: return bool(ph["material"]) or ph["cover"] in {"stone", "bark", "metal"}


def substance(ph: dict) -> str | None:
    """What the whole creature is made of, when it is not flesh. New wings on a stone body are stone too."""
    return (ph.get("looks") or {}).get("all", {}).get("material") or ph["material"] or (ph["cover"] if ph["cover"] in {"stone", "bark", "metal"} else None)


def look(ph: dict, part: str) -> dict: return ph.setdefault("looks", {}).setdefault(part, {})


def fresh(ph: dict, *parts: str) -> None:
    """A part that was exchanged has lost whatever covered the old one."""
    for p in parts: (ph.get("looks") or {}).pop(p, None)


OWN, WORN_PARTS = {"trunk": "nose", "tusks": "tusks"}, ("trunk", "tusks", "shell")                    # what an elephant's head has of its own, and the name of it in the plan


def grown(ph: dict, part: str) -> dict | None:
    """The record of a part that is not skin: wings, horns, a sting, a beak, a fin."""
    if part in {"wings", "horns"}: return ph["parts"].get(part)
    if part == "tail": return ph["parts"].get("tail")
    if part in WORN_PARTS: return ph["parts"].get(part) or (ph["parts"].setdefault(part, {"kind": "trunk" if part == "trunk" else "elephant", "scale": 1.0}) if there(ph, part) else None)
    if part in {"beak", "fin"} and there(ph, part): return ph["parts"].setdefault(part, {"kind": part, "scale": 1.0})
    return None


def dress(ph: dict, row: dict) -> dict:
    """A part that joins a body of stone, glass or gold is made of the same."""
    made = substance(ph)
    if made: row["material"] = made; toned(row, made)
    return row


def toned(row: dict, material: str) -> None:
    """The colour a material brings with it. Flesh, scales and feathers keep the colour that was there."""
    from .phenotype import linear, toward
    if material not in MATERIAL_TONE: return
    code, amount = MATERIAL_TONE[material]; row["main"] = [round(x, 5) for x in toward(row.get("main") or linear(code), linear(code), amount)]; row["tip"] = [round(x * .6, 5) for x in row["main"]]


def fins(ph: dict) -> list: return [b for b in ph["plan"].get("back") or [] if b["kind"] == "sail"]


def there(ph: dict, part: str) -> bool:
    """Whether the creature has this part at all."""
    plan = ph["plan"]; h = (plan.get("heads") or [{}])[0]; limbs = plan.get("limbs") or []
    if part == "eyes": return bool(plan["eyes"]["count"])
    if part == "clothes": return bool(ph.get("clothes"))
    if part in WORN_PARTS: return bool(ph["parts"].get(part)) or part == "shell" and plan["trunk"]["part"] == "trunk_turtle" or part in OWN and h.get("part") == "head_elephant" and plan.get(OWN[part]) != 0
    if part == "ears" and h.get("part") == "head_elephant": return h.get("ears") != 0
    if part == "ears": return h.get("ears") != 0 and h.get("part") not in {*WHOLE_HEADS, "head_arachnid"} and not h.get("beak")
    if part == "legs": return bool(plan.get("ring")) or any(l["role"] == "leg" for l in limbs)
    if part == "feet": return any(l["role"] == "leg" for l in limbs)
    if part == "arms": return bool(plan.get("ring")) or any(l["role"] == "arm" and l["part"] != "flipper" for l in limbs) or "bust_" in (person(plan) or {"part": ""})["part"]
    if part == "tail": return bool(plan.get("tail") or ph["parts"].get("tail"))
    if part in {"wings", "horns"}: return bool(ph["parts"].get(part))
    if part == "beak": return bool(h.get("beak")) or h.get("part") == "head_owl"
    if part == "fin": return bool(fins(ph)) or bool((plan.get("tail") or {}).get("fin")) or any(l["part"] == "flipper" for l in limbs)
    if part == "mane": return max(max(c["ruff"][3], c["nape"][3]) for c in skins(ph)) >= .045
    return True


def need(ph: dict, part: str, what: str) -> None:
    """Stop with one sentence when the part an order speaks about is not there."""
    if there(ph, part): return
    if part == "wings" and ph["plan"]["trunk"]["part"] == "trunk_owl": raise Cannot("Its wings lie folded against its body and are part of it. Ask for open wings first.")
    raise Cannot({"eyes": f"It has no visible eyes to {what}.", "ears": f"It has no outer ears to {what}.", "beak": f"It has no beak to {what}.", "mane": f"It has no mane to {what}. Give it one first.", "feet": f"It has no feet to {what}."}.get(part, f"It has no {'fins' if part == 'fin' else part} to {what}."))


def rows_of(ph: dict, part: str) -> list[dict]:
    """The rows of skin colour a part reads. Arms and legs share regions of skin, so arms get rows of their own once they differ."""
    if part == "arms" and not ph["plan"].get("ring"):
        own = look(ph, "arms"); mine = ph["second"]["coat"] if ph["second"] and ph["plan"].get("rise") else ph["coat"]
        if "coat" not in own: own["coat"] = {r: list(mine[r]) for r in LEGS}
        return [own["coat"]]
    return [ph["coat"]] if part in {"legs", "feet", "tail", "arms"} and ph["plan"].get("rise") else skins(ph)


def skins(ph: dict) -> list[dict]: return [ph["coat"]] + ([ph["second"]["coat"]] if ph["second"] else [])


def lent_skin(ph: dict, part: str, d: dict) -> None:
    """A borrowed part arrives in its own covering: the feathers of a peacock's tail, the scales of a crocodile's legs."""
    if hard(ph) or part in {"tail", "legs"} and ph["parts"].get(part): return
    if d["cover"] != ph["cover"]: look(ph, part)["material"] = d["cover"]


def wear(ph: dict, o: dict) -> tuple[str, str | None]:
    """Only the skin of another animal's part, on a part that already has its shape."""
    part, source = o["part"], o["from"]; need(ph, part, "change"); d = donor(source); rows = rows_of(ph, part)
    for row in rows: lend(ph, row, d["coat"], LEGS if part == "legs" else PAINTED[part])
    fresh(ph, part); lent_skin(ph, part, d); return f"The {part} of {a(called(source))}", None


def lend(ph: dict, coat: dict, rows: dict, regions) -> None:
    """Copy one animal's skin onto these regions. A creature made of stone stays stone and only takes the tint."""
    from .phenotype import toward
    for r in regions:
        new = list(rows[r])
        if hard(ph): new = [*toward(rows[r][:3], coat[r][:3], .72), rows[r][3] if rows[r][3] > LOCKS else 0, *toward(rows[r][4:7], coat[r][4:7], .72), rows[r][7], *toward(rows[r][8:11], coat[r][8:11], .72), coat[r][11]]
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
    if o.get("on") is False: raise Cannot("It needs a head to be a creature.")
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
    for part in ("trunk", "tusks"):                              # they come and go with the face they grow in
        ph["parts"].pop(part, None); ph["why"].pop(part, None); plan.pop(OWN[part], None)
        if d["parts"].get(part): ph["parts"][part] = dress(ph, d["parts"][part]); ph["why"][part] = list(d["why"].get(part, []))
    if (d["parts"].get("horns") or {}).get("kind") == "rhino": ph["parts"]["horns"] = dress(ph, d["parts"]["horns"])
    if d["parts"].get("whiskers") and not hard(ph): ph["parts"]["whiskers"] = d["parts"]["whiskers"]
    if ph["second"] is None:
        coat = deepcopy(d["coat"])
        if hard(ph): own = deepcopy(ph["coat"]); lend(ph, own, d["coat"], [r for r in own if r not in {"nose", "lid", "lip", "pad"}]); coat = own
        ph["second"] = {"coat": coat, "cover": ph["cover"] if hard(ph) else d["cover"], "edge": dict(SPREAD)}
    else:                                                       # two skins already: the head takes its own colours inside the nearer one
        skin = ph["second"]["coat"] if new["owner"] else ph["coat"]; bare = {"nose", "lid", "lip"} if hard(ph) else set(); lend(ph, skin, d["coat"], [r for r in HEAD if r not in bare])
        if not hard(ph): ph["head_cover"] = d["cover"]
    ph["why"]["head"], ph["why"]["eyes"] = [], []; fresh(ph, "head", "muzzle", "eyes", "ears"); ph["parts"].pop("beak", None)
    for part in ("ears", "muzzle"): ph["why"].pop(part, None)
    say(ph, "eyes", f"Eyes of {a(called(source))}"); name = called(source); note = None
    if new["part"] == "head_dinosaur" and kind != "dinosaur": note = f"I have no sculpted {name} head yet, so I used the dinosaur head."
    elif kind in {"avian", "ratite", "penguin"} and source not in OWLS: note = f"I have no sculpted {name} head yet, so I set a beak into the closest one."
    elif new["part"].split("_", 1)[1] not in {kind, "human", "woman", "owl"} and kind != "dinosaur": note = f"I have no sculpted {name} head yet, so I used the closest one in the colours of {a(name)}."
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
    ph["parts"].pop("shell", None); ph["why"].pop("shell", None)
    if d["parts"].get("shell"): ph["parts"]["shell"] = dress(ph, d["parts"]["shell"]); ph["why"]["shell"] = list(d["why"].get("shell", []))
    plan["trunk"] = new; lend(ph, ph["second"]["coat"] if old.get("owner") and ph["second"] else ph["coat"], d["coat"], TRUNK); kind = family(source); name = called(source); fresh(ph, "body", "belly", "back", "neck", "mane")
    return f"The body of {a(name)}", None if source in OWLS or new["part"].split("_", 1)[1] == kind else f"I have no sculpted {name} body yet, so I used the closest one."


def legs(ph: dict, o: dict) -> tuple[str, str | None]:
    source, plan = o.get("from"), ph["plan"]
    if o.get("on") is False: return count(ph, {"part": "legs", "n": 0})
    if not source: raise Cannot("I could not tell which animal the new legs should come from.")
    name, kind = called(source), family(source) if source != "woman" else HUMAN; d = donor(source); have = pairs(ph); fresh(ph, "legs", "feet")
    if kind == "cephalopod":
        n = 8 if source != "squid" else 10; plan["limbs"] = [l for l in plan["limbs"] if l["role"] == "arm" and l["part"] != "flipper"]; plan["ring"] = {"count": n, "stand": .46, "length": 1.55, "thick": 1.45, "radius": .19, "owner": 0}; plan.pop("stand", None); lend(ph, ph["coat"], d["coat"], LEGS); return f"The arms of {a(name)}, in a ring", None
    own = {"six": 3, "eight": 4}.get(anatomy("human" if source == "woman" else source)["legs"]); have = own or have or (1 if plan["trunk"]["part"] == "trunk_owl" else 2)      # the legs of a spider come eight at a time
    row = {"fore_human": 1} if kind == HUMAN else None; models = [l for l in d["plan"]["limbs"] if l["role"] == "leg"]
    base = {"length": 1.0, "thick": 1.0, "foot": 1} if row else {k: models[0][k] for k in ("length", "thick", "foot")}; build = "human" if row else models[0]["part"].split("_", 1)[1]
    stand(ph, have, build, base, keep=False); lend(ph, ph["coat"], d["coat"], LEGS)
    if there(ph, "legs"): lent_skin(ph, "legs", d)
    return f"The legs of {a(name)}", None if build == kind else f"I have no sculpted {name} legs yet, so I used the closest ones."


def tail(ph: dict, o: dict) -> tuple[str, str | None]:
    plan, source = ph["plan"], o.get("from")
    if o.get("on") is False:
        if not plan.get("tail") and not ph["parts"].get("tail"): raise Cannot("It has no tail to remove.")
        plan.pop("tail", None); ph["parts"].pop("tail", None); ph["why"].pop("tail", None); fresh(ph, "tail"); return "No tail", None
    if not source:
        if plan.get("tail"): raise Cannot("It already has a tail; tell me what should change about it.")
        kind = plan["trunk"]["part"].split("_", 1)[1]; plan["tail"] = {"part": f"tail_{kind if kind in {'canine', 'feline', 'bear', 'ungulate', 'equine'} else 'feline'}", "length": 1.0, "thick": 1.0, "lift": .3}; return "A tail", None
    if source in {HUMAN, "woman"} or anatomy(source)["tail"] == "none": raise Cannot(f"{a(called(source)).capitalize()} has no tail to lend.")
    d = donor(source); plan["tail"] = d["plan"]["tail"]; ph["parts"].pop("tail", None); fresh(ph, "tail"); ph["why"]["tail"] = []; fin = anatomy(source)["tail"]
    if fin in {"fish", "flukes"}: plan["tail"].update(fin=fin, thick=2.6, length=1.0, lift=.45)
    if family(source) in {"avian", "ratite"}: plan["tail"].update(part="tail_canine", length=round(min(max(.8, .62 * library()[source]["axes"].get("tail_length", 1)), 2.2), 3), thick=1.5, lift=.5)      # a fan or a train of feathers
    if d["parts"].get("tail"): ph["parts"]["tail"] = dress(ph, d["parts"]["tail"])
    lend(ph, ph["coat"], d["coat"], TAIL); lent_skin(ph, "tail", d); kind, name = family(source), called(source); near = plan["tail"]["part"].split("_", 1)[-1]
    return f"The tail of {a(name)}", None if near == kind or ph["parts"].get("tail") or plan["tail"].get("fin") or kind in {"avian", "ratite"} else f"I have no sculpted {name} tail yet, so I used the closest one."


def coat(ph: dict, o: dict) -> tuple[str, str | None]:
    source = o.get("from")
    if o.get("on") is False:
        if ph["cover"] in {"skin", "wet"} and not ph["material"]: raise Cannot("Its skin is already bare.")
        cover(ph, {"value": "skin"}); return "Bare skin", None
    if not source: raise Cannot("I could not tell which animal the new coat should come from.")
    d = donor(source); ph.pop("looks", None); ph["cover"], ph["material"] = d["cover"], None; ph["plan"].pop("relief", None)
    for r, row in d["coat"].items():
        if r not in {"nose", "lid", "lip", "pad"}: ph["coat"][r] = row
    ph["pattern"], ph["ink"] = d["pattern"], d["ink"]; ph["why"]["coat"] = []
    return f"The coat of {a(called(source))}", None


# --- parts that are there or not -----------------------------------------------------------------------------------

BROAD = {"monarch_butterfly"}                                                                      # insects whose wings are wide sails


def wings(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import linear
    parts, source, kind = ph["parts"], o.get("from"), o.get("kind")
    if o.get("on") is False:
        if parts.pop("wings", None) is None: raise Cannot("Its folded wings are part of the body and cannot be taken off." if ph["plan"]["trunk"]["part"] == "trunk_owl" else "It has no wings to remove.")
        ph["why"].pop("wings", None); return "No wings", None
    if source and family(source) == "insect": kind = "insect"
    elif source in LEATHER: kind = "bat"
    elif source and family(source) in {*FLIERS, "ratite", "penguin"}: kind = "feathered"
    elif source and source in {*library(), HUMAN, "woman"}: raise Cannot(f"{a(called(source)).capitalize()} has no wings to lend.")
    if kind not in {"feathered", "bat", "insect"}: kind = "bat" if ph["cover"] in {"scales", "skin", "wet", "chitin"} else "feathered"
    old = parts.get("wings")
    if old and old["kind"] == kind and not source: raise Cannot("It already has wings.")
    skin = ph["second"]["coat"] if ph["second"] and (ph["plan"].get("rise") or ph["plan"]["trunk"].get("owner")) else ph["coat"]
    main = donor(source)["coat"]["saddle"][:3] if source and source in library() else old["main"] if old else [round(x * .8, 5) for x in linear("5a4634")] if kind == "bat" and ph["cover"] in {"fur", "wool"} else skin["saddle"][:3]
    parts["wings"] = {"kind": kind, "scale": old["scale"] if old else 1.0, "main": list(main), "tip": [x * .35 for x in main], "spread": 1, "pairs": old["pairs"] if old else 1, **({"shape": "broad"} if source in BROAD else {})}
    if not source or substance(ph) not in {"energy", "smoke", "slime"}: dress(ph, parts["wings"])                               # fire has no wings to lend: those of a butterfly keep its colours
    ph["why"]["wings"] = []
    return (f"The wings of {a(called(source))}" if source else f"{kind.capitalize()} wings") + ", joined above the shoulder blades", None


RHINO = {"white_rhinoceros"}


def horns(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import linear
    parts, source, kind = ph["parts"], o.get("from"), o.get("kind")
    if o.get("on") is False:
        if parts.pop("horns", None) is None: raise Cannot("It has no horns to remove.")
        ph["why"].pop("horns", None); return "No horns", None
    lent = {"kind": "rhino", "scale": 1.0, "main": linear("6d655a"), "tip": linear("8d8474"), "gloss": .2} if source in RHINO else donor(source)["parts"].get("horns") if source in library() else None
    if source and not lent: raise Cannot(f"{a(called(source)).capitalize()} has no horns to lend.")
    old = parts.get("horns"); style = {"straight": "straight_long", "branching": "antlers"}.get(kind, kind or "curved"); brown = linear("6a4a30" if style == "antlers" else "4a3c30")
    if old and not lent and (not kind or old["kind"] == style): raise Cannot("It already has horns.")
    parts["horns"] = lent or {"kind": style, "scale": old["scale"] if old else 1.0, "main": brown, "tip": linear("d8c8a8") if style == "antlers" else [x * .5 for x in brown], "gloss": .3}; dress(ph, parts["horns"]); ph["why"]["horns"] = []
    return {"antlers": "Antlers", "crown": "A crown of spikes"}.get(parts["horns"]["kind"], "Horns") + (f" of {a(called(source))}" if source else ""), None


GREAT = dict.fromkeys(("african_elephant", "asian_elephant"), "elephant")                                                          # ears with a shape of their own


def ears(ph: dict, o: dict) -> tuple[str, str | None]:
    h = ph["plan"]["heads"][0]; earless = not there(ph, "ears"); source = o.get("from")
    if o.get("on") is False:
        if earless: raise Cannot("It has no outer ears to remove.")
        h["ears"] = 0; ph["why"].pop("ears", None); fresh(ph, "ears"); return "No outer ears", None
    if h["part"] in {*WHOLE_HEADS, "head_arachnid"} or h.get("beak"): raise Cannot("This kind of head cannot carry outer ears.")
    if source:
        d = donor(source); other = d["plan"]["heads"][0]
        if family(source) not in EARS: raise Cannot(f"{a(called(source)).capitalize()} has no outer ears to lend.")
        if h["part"] in {"head_human", "head_woman"}: raise Cannot("A human head keeps its own ears so far.")
        h.pop("ears", None); fresh(ph, "ears")
        if source in GREAT: h["ears"] = {"kind": GREAT[source], "scale": 1.0}; h["axes"].update(ear_length=0.0, ear_width=0.0)
        from .bodyplan import MEASURED, ratio
        theirs = ratio(library()[source], h["part"].split("_", 1)[1]) if h["part"].split("_", 1)[1] in MEASURED and source in library() else {}
        for k, lo, hi in () if source in GREAT else (("ear_length", -.6, 2.2), ("ear_width", -.45, 1.3)): h["axes"][k] = round(min(max(theirs[k] - 1, lo), hi), 3) if k in theirs else (other.get("axes") or {}).get(k, 0.0)
        for rows in skins(ph): lend(ph, rows, d["coat"], PAINTED["ears"])
        ph["why"]["ears"] = []; return f"The ears of {a(called(source))}", None
    if not earless: raise Cannot("It already has ears; tell me what should change about them.")
    h.pop("ears", None); ph["why"]["ears"] = []; return "Outer ears", None


# --- parts of a part: they can be borrowed, but not always taken away ---------------------------------------------

STAYS = {"muzzle": "A face needs its muzzle. I can make it much shorter.", "neck": "The neck carries the head, so it stays. I can make it shorter.", "body": "The body is what everything else hangs on, so it stays.", "belly": "The belly is part of the body, so it stays. I can make it smaller.", "feet": "The feet are part of its legs, so they stay. I can make them smaller."}


NECKS = {"canine": (1.0, 1.0), "feline": (.9, 1.05), "bear": (.75, 1.5), "ungulate": (1.4, .9), "equine": (1.6, 1.3)}      # how long and how thick the sculpted trunks carry their necks


def borrow(part: str):
    """Colours, and where the kit allows it the shape, of a part that belongs to a larger one."""
    def do(ph: dict, o: dict) -> tuple[str, str | None]:
        source, plan, h = o.get("from"), ph["plan"], ph["plan"]["heads"][0]
        if o.get("on") is False: raise Cannot(STAYS[part])
        if not source: raise Cannot(f"I could not tell which animal the new {part} should come from.")
        d = donor(source); name = called(source); other = d["plan"]["heads"][0]
        if part == "muzzle":
            from .special import NOSES
            if source in NOSES and NOSES[source] != "bill": return DO["trunk"](ph, o)
            if other.get("beak"): return beak(ph, o)
            from .bodyplan import FEATURES
            if not h.get("axes") or source in {HUMAN, "woman"}: raise Cannot(f"This face cannot carry the snout of {a(name)}. Ask for the whole head instead.")
            h.pop("beak", None); ph["parts"].pop("beak", None); long, broad, _ = FEATURES.get(family(source), {}).get("head", (.6, .5, 0)); shape = other.get("axes") or {"muzzle_length": round((long - .6) * 1.75, 3), "muzzle_width": round(broad - .5, 3)}
            for k in ("muzzle_length", "muzzle_width"): h["axes"][k] = shape.get(k, 0.0)
        if part == "neck":
            if who := person(plan): raise Cannot("This upright body keeps its own neck. Ask for another head instead." if who.get("beast") else "A person keeps a person's neck. Ask for another head instead.")
            if plan["trunk"]["part"] in {"trunk_owl", "trunk_arachnid"}: raise Cannot("This body carries its head right on its shoulders, so there is no neck to replace.")
            mine = (plan.get("rise") or plan["trunk"]).setdefault("neck", {}); theirs = d["plan"]["trunk"].get("neck") or {}
            own, new = (NECKS.get(t["part"].split("_", 1)[1], (1.0, 1.0)) for t in (plan.get("rise") or plan["trunk"], d["plan"]["trunk"])); long = 1.7 if family(source) == "ratite" else 1.3 if family(source) == "avian" else 1.0
            for k, i, lo, hi, more in (("length", 0, .45, 3.0, long), ("girth", 1, .6, 1.9, 1.0)): mine[k] = round(min(max(theirs.get(k, 1.0) * new[i] / own[i] * more, lo), hi), 3)      # measured against the neck this trunk is sculpted with
        fresh(ph, part)
        for rows in rows_of(ph, part): lend(ph, rows, d["coat"], PAINTED[part])
        lent_skin(ph, part, d)
        ph["why"][part] = []; return f"The {part} of {a(name)}", None
    return do


def feet(ph: dict, o: dict) -> tuple[str, str | None]:
    if o.get("on") is False: raise Cannot(STAYS["feet"])
    if not o.get("from"): raise Cannot("I could not tell which animal the new feet should come from.")
    text, note = legs(ph, o); return text, note or "Feet grow with their legs, so it got both."


def eyes(ph: dict, o: dict) -> tuple[str, str | None]:
    source, plan = o.get("from"), ph["plan"]
    if o.get("on") is False: return count(ph, {"part": "eyes", "n": 0})
    if not source: raise Cannot("Tell me which animal the new eyes should come from, or a colour or a number.")
    d = donor(source); size = plan["eyes"].get("size", 1.0); plan["eyes"]["count"] = plan["eyes"]["count"] or 2
    mine = {k: ph["eye"][k] for k in ("size", "white") if k in ph["eye"]}; ph["eye"] = {**{k: v for k, v in d["eye"].items() if k in {"iris", "pupil"}}, **mine}; plan["eyes"]["size"] = max(size, min(2.1, d["plan"]["eyes"].get("size", 1.0)))
    fresh(ph, "eyes"); ph["why"]["eyes"] = []; return f"The eyes of {a(called(source))}", None


def beak(ph: dict, o: dict) -> tuple[str, str | None]:
    h, source = ph["plan"]["heads"][0], o.get("from")
    if o.get("on") is False:
        if h["part"] == "head_owl": raise Cannot("An owl's beak is part of its face. Ask for another head instead.")
        need(ph, "beak", "remove"); h.pop("beak"); h["axes"]["muzzle_length"] = 0.0; ph["parts"].pop("beak", None); ph["why"].pop("beak", None); return "No beak", None
    if h.get("part") in WHOLE_HEADS: raise Cannot("This kind of head cannot carry another beak. Ask for the whole head of a bird instead.")
    lent = donor(source)["plan"]["heads"][0].get("beak") if source and source not in {HUMAN, "woman"} else None
    if source and not lent: raise Cannot(f"{a(called(source)).capitalize()} has no beak to lend.")
    if there(ph, "beak") and not lent: raise Cannot("It already has a beak.")
    h["beak"] = lent or {"size": .09, "hook": 1.0, "depth": 1.05}; h.setdefault("axes", {}).update(muzzle_length=-1.0); fresh(ph, "muzzle")
    for k in ("beak", "whiskers"): ph["parts"].pop(k, None)
    ph["why"]["beak"] = []; return "A beak" + (f" of {a(called(source))}" if source else ", hooked at the tip"), None


def fin(ph: dict, o: dict) -> tuple[str, str | None]:
    plan = ph["plan"]
    if o.get("on") is False:
        need(ph, "fin", "remove"); plan["back"] = [b for b in plan["back"] if b["kind"] != "sail"]; (plan.get("tail") or {}).pop("fin", None); ph["parts"].pop("fin", None)
        plan["limbs"] = [l for l in plan["limbs"] if l["part"] != "flipper"]; ph["why"].pop("fin", None); return "No fins", None
    if fins(ph): raise Cannot("It already has a fin on its back; tell me what should change about it.")
    plan["back"] = [*(plan.get("back") or []), {"kind": "sail", "from": .15, "to": .70, "size": .26}]; ph["why"]["fin"] = []; return "A fin along its back", None


def back(ph: dict, o: dict) -> tuple[str, str | None]:
    plan = ph["plan"]; rough = [b for b in plan.get("back") or [] if b["kind"] != "sail"]
    if o.get("from"): return borrow("back")(ph, o)
    if o.get("on") is False:
        if not rough: raise Cannot("There is nothing on its back to remove, and the back itself is part of the body.")
        plan["back"] = fins(ph); return "A smooth back", None
    kind = "plate" if o.get("kind") == "plate" else "spine"
    if any(b["kind"] == kind for b in rough): raise Cannot(f"It already has {kind}s along its back.")
    plan["back"] = [*fins(ph), {"kind": "spine", "from": 0.0, "to": .88, "count": 18, "size": .14} if kind == "spine" else {"kind": "plate", "from": 0.0, "to": .85, "count": 13, "size": .085}]
    return "Spines along its back" if kind == "spine" else "Plates along its back", None


def mane(ph: dict, o: dict) -> tuple[str, str | None]:
    source = o.get("from")
    if o.get("on") is False:
        need(ph, "mane", "remove")
        for rows in skins(ph):
            for r in ("ruff", "nape", "throat"): rows[r][3] = round(min(rows[r][3], max(.004, rows["flank"][3] * .6)), 5)
        ph["why"].pop("mane", None); return "No mane", None
    if ph["material"] or ph["cover"] in {"stone", "bark", "metal", "chitin"}: raise Cannot("Hair cannot grow on a hard body. Give it fur first.")
    if not source and max(c["ruff"][3] for c in skins(ph)) >= .15: raise Cannot("It already has a mane.")
    d = donor(source) if source and source not in {HUMAN, "woman"} else None
    for rows in skins(ph):
        for r, length in (("ruff", .15), ("nape", .17), ("throat", .15)):
            if d: lend(ph, rows, d["coat"], [r])
            rows[r][3] = max(rows[r][3], length)
            if not d and not rows[r][7]: rows[r][7] = .3
    fresh(ph, "mane", "neck"); ph["why"]["mane"] = []
    if ph["cover"] not in {"fur", "feathers"}: look(ph, "mane")["material"] = "fur"
    return "A mane" + (f" like that of {a(called(source))}" if source else ""), None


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


def follow(ph: dict) -> None:
    """More than one head or tail: each is a full copy of the first, turned a little further round, so a change to one is a change to all."""
    from .special import mirror
    mirror(ph); plan = ph["plan"]; heads = plan.get("heads") or []; many = plan.get("tails") or []
    if len(heads) > 1:
        turn = {2: (-24, 24), 3: (0, -38, 38)}[len(heads)]; plan["heads"] = [{**deepcopy(heads[0]), "neck": {**(heads[0].get("neck") or {}), "yaw": y, "k": .92}} for y in turn]
    elif heads and "yaw" in (heads[0].get("neck") or {}):
        left = {k: v for k, v in heads[0].pop("neck").items() if k not in {"yaw", "k"}}
        if left: heads[0]["neck"] = left
    if not plan.get("tail"): plan.pop("tails", None)
    elif many:
        n = len(many) + 1; spread = min(16 * (n - 1), 84); places = sorted((round(-spread + 2 * spread * i / (n - 1), 1) for i in range(n)), key=abs); rows = [{**deepcopy(plan["tail"]), "yaw": y} for y in places]; plan["tail"], plan["tails"] = rows[0], rows[1:]
    elif "tails" in plan: plan.pop("tails"); plan["tail"].pop("yaw", None)


def count(ph: dict, o: dict, source: str | None = None) -> tuple[str, str | None]:
    part, n, plan = o["part"], o["n"], ph["plan"]; note = None
    if part == "eyes":
        if n > 11: note, n = "More than eleven eyes do not fit on one head, so it has eleven.", 11
        if plan["eyes"]["count"] == n: raise Cannot(f"It already has {n or 'no'} eye{'s' if n != 1 else ''}.")
        plan["eyes"]["count"] = n; ph["why"]["eyes"] = []; return "No visible eyes" if not n else "One eye" if n == 1 else f"{WORD.get(n, str(n)).capitalize()} eyes, each with its own lids", note
    if part == "horns":
        if not n: return horns(ph, {"on": False})
        if not ph["parts"].get("horns"): horns(ph, {"on": True})
        row, want = ph["parts"]["horns"], min(n, 2)
        if row["kind"] == "crown" and n <= 2: row["kind"] = "curved"; ph["why"]["horns"] = []; row.pop("count", None); return ("Two horns", None) if n == 2 else (row.update(count=1) or "One horn", None)      # a comb of spikes is not a pair of horns
        if row["kind"] == "crown": raise Cannot(f"{WORD.get(n, str(n)).capitalize()} horns do not fit here, so it keeps its crown of small spikes.")
        if row.get("count", 2) == want: raise Cannot(f"It already has {'one horn' if want == 1 else 'two horns'}." if n <= 2 else "Two horns are the most that fit, so it has two.")
        row.pop("count", None)
        if want == 1: row["count"] = 1
        return "One horn" if want == 1 else "Two horns", None if n <= 2 else "Two horns are the most that fit, so it has two."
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
    if part == "head":
        want = min(3, n)
        if not n: raise Cannot("It needs a head to be a creature.")
        if len(plan["heads"]) == want: raise Cannot(f"It already has {WORD.get(want, 'one')} head{'s' if want > 1 else ''}." if n == want else "Three heads are the most that fit on one body.")
        plan["heads"] = [plan["heads"][0]] * want; follow(ph); return {1: "One head", 2: "Two heads", 3: "Three heads"}[want], None if want == n else "Three heads are the most that fit on one body."
    if part == "tail":
        if not n: return tail(ph, {"on": False})
        if ph["parts"].get("tail"): raise Cannot("I can only give it one tail with a sting.")
        if not plan.get("tail"): need(ph, "tail", "change")
        want = min(9, n); have = 1 + len(plan.get("tails") or [])
        if have == want: raise Cannot("It already has " + ("one tail." if want == 1 else f"{WORD.get(want, want)} tails.") if n == want else "Nine tails are the most that fit.")
        plan["tails"] = [plan["tail"]] * (want - 1); follow(ph); return f"{WORD.get(want, str(want)).capitalize()} tails" if want > 1 else "One tail", None if want == n else "Nine tails are the most that fit."
    ring = plan.get("ring"); have = pairs(ph)
    if ring:
        m = min(12, max(3, n))
        if n == 0: raise Cannot("It stands on its arms, so it has to keep some.")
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
    if part not in {"size", "weight", "eyes", "ears", "muzzle", "legs", "arms", "tail"}: need(ph, part, "change")
    if part == "size": grow(ph, "height_m", by ** 1.6, .02, 60); text = f"{size}: about {ph['height_m']:.2g} m at the shoulder"
    elif part == "head": grow(h, "size", by, .5, 2.6); text = f"{size} head"
    elif part == "eyes":
        if not plan["eyes"]["count"]: raise Cannot("It has no visible eyes.")
        grow(plan["eyes"], "size", by, .5, 2.4); text = f"{size} eyes"
    elif part == "ears" and (h["part"] == "head_elephant" and h.get("ears") != 0 or isinstance(h.get("ears"), dict)):
        if not isinstance(h.get("ears"), dict): h["ears"] = {"kind": "elephant", "scale": 1.0}
        grow(h["ears"], "scale", by, .4, 2.2); text = f"{size} ears"
    elif part in {"ears", "muzzle"}:
        if h["part"] in {*WHOLE_HEADS, "head_human", "head_woman"} or part == "ears" and h.get("ears") == 0 or part == "muzzle" and h.get("beak") is None and not h.get("axes"): raise Cannot(f"The {part} of this head cannot be resized." if h.get("ears") != 0 or part == "muzzle" else "It has no outer ears.")
        if part == "muzzle" and h.get("beak"): grow(h["beak"], "size", by, .04, .3); text = f"{size} beak"
        else:
            for key, share in (("ear_length", 1), ("ear_width", .5)) if part == "ears" else (("muzzle_length", 1),):
                old = h["axes"].get(key, 0); new = round(min(max(old + (by - 1) * 1.6 * share, -.6 if part == "ears" else -.8), 2.2 if key == "ear_length" else 1.3 if key == "ear_width" else .7), 3); moved |= new != old; h["axes"][key] = new
            text = f"{size if part == 'ears' else long} {part}"
    elif part == "neck":
        if T["part"] in {"trunk_owl", "trunk_arachnid"} and not R: raise Cannot("This body carries its head right on its shoulders, so there is no neck to change.")
        neck = (R or T).setdefault("neck", {}); grow(neck, "length", by, .35, 2.6); text = f"{long} neck"
    elif part == "body": grow(T, "length", by, .45, 1.9); text = f"{long} body"
    elif part == "belly": grow(T, "depth", by ** .8, .6, 1.7); grow(T, "width", by ** .5, .45, 2.0); text = f"{size} belly"
    elif part == "back":
        rough = [b for b in plan.get("back") or [] if b["kind"] != "sail"]
        if not rough: raise Cannot("The back is as long as the body. Ask for a longer or wider body instead.")
        for b in rough: grow(b, "size", by, .02, .5)
        text = f"{size} {'plates' if rough[0]['kind'] == 'plate' else 'spines'} along its back"
    elif part == "feet":
        for l in leg: grow(l, "foot", by, .4, 2.4)
        text = f"{size} feet"
    elif part == "beak":
        if not h.get("beak"): raise Cannot("An owl's beak is part of its face, so I cannot resize it on its own.")
        grow(h["beak"], "size", by, .04, .3); text = f"{size} beak"
    elif part == "fin":
        for b in fins(ph): grow(b, "size", by, .05, .8)
        for l in plan["limbs"]:
            if l["part"] == "flipper": grow(l, "length", by, .4, 2.4)
        if not fins(ph) and not moved: raise Cannot("The fin of its tail grows with the tail. Ask for a bigger tail instead.")
        text = f"{size} fins"
    elif part in {"mane", "coat"}:
        if part == "coat" and (ph["material"] or ph["cover"] not in {"fur", "feathers"}): raise Cannot("It has no fur or feathers to grow longer or shorter.")
        for rows in skins(ph):
            for r in ("ruff", "nape", "throat") if part == "mane" else rows:
                old = rows[r][3]; rows[r][3] = round(min(old * by, .5), 5) if old else old; moved |= rows[r][3] != old
        text = f"{long} {'mane' if part == 'mane' else 'feathers' if ph['cover'] == 'feathers' else 'fur'}"
    elif part == "legs":
        if ring: grow(ring, "length", by, .7, 3)
        for l in leg: grow(l, "length", by, .4, 2.4)
        if not ring and not leg: raise Cannot("It has no legs to change.")
        text = f"{long} {'arms' if ring else 'legs'}"
    elif part == "arms":
        if "bust_" in P["part"]: grow(P.setdefault("arms", {}), "length", by, .5, 1.8)
        need(ph, "arms", "change")
        for l in arm:
            if l["part"] != "flipper": grow(l, "length", by, .4, 2.2)
            if l["part"] == "arm_pincer": grow(l, "thick", by, .4, 2.2)
        if ring: grow(ring, "length", by, .7, 3)
        text = f"{size} pincers" if any(l["part"] == "arm_pincer" for l in arm) else f"{long} arms"
    elif part == "tail":
        need(ph, "tail", "change")
        if ph["parts"].get("tail"): grow(ph["parts"]["tail"], "scale", by, .3, 2.6); text = f"{size} tail, sting and all"
        else: grow(plan["tail"], "length", by, .15, 2.8); text = f"{long} tail"
    elif part in WORN_PARTS: grow(grown(ph, part), "scale", by, .4, 2.2); text = f"{('Longer' if more else 'Shorter') if part == 'trunk' else size} {part}"
    elif part in {"wings", "horns"}:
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

NAMES = {"crimson": "red", "cobalt": "blue", "emerald": "green", "violet": "purple"}
ONE = {"trunk", "shell", "head", "muzzle", "neck", "body", "tail", "belly", "back", "beak", "mane"}      # "its tail is", but "its wings are"
GROWS = {"moss": "Moss grows on {p}", "frost": "Frost lies on {p}", "crystals": "Crystals grow out of {p}", "armour": "Armour plates over {p}", "flowers": "Flowers grow on {p}"}


def spoken(value: str) -> str: return NAMES.get(value, value.replace("_", " "))


def shown(part: str) -> str: return "fins" if part == "fin" else part


def paint(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import BARE, COLORS, linear, luma, toward
    part, value = o["part"], o["value"]; tone = value in {"darker", "lighter"}; colour = None if tone else linear(COLORS[value]); name = spoken(value)
    change = lambda c: [round(x * .45, 5) for x in c] if value == "darker" else [round(x, 5) for x in toward(c, [.9, .88, .84], .45)] if value == "lighter" else [round(x, 5) for x in colour]
    if part == "clothes" and not ph.get("clothes"): raise Cannot("It wears no clothes.")
    if ph.get("clothes"):
        worn = ph["clothes"]; rows = [r for r in PAINTED.get(part, ()) if r in {"flank", "saddle", "belly", "leg_upper", "leg_lower"}] if part not in {"clothes", "coat", "arms", "feet"} else []
        if part in {"clothes", "coat"}: worn["color"] = change(worn["color"]); worn.pop("parts", None)
        elif rows: worn["parts"] = {**worn.get("parts", {}), **{r: change(worn.get("parts", {}).get(r) or worn["color"]) for r in rows}}
    if part == "clothes": return f"{name.capitalize()} clothes", None
    if part not in {"coat", "nose"}: need(ph, part, "colour")
    if part == "eyes": ph["eye"]["iris"] = [round(x, 4) for x in change(ph["eye"]["iris"])]; ph["why"]["eyes"] = []; return f"{name.capitalize()} eyes", None

    def repaint(row: list, share: float, reference: float) -> None:
        if colour: tint(row, colour, share, reference)
        else:
            for i in (0, 4, 8): row[i:i + 3] = change(row[i:i + 3])

    def dye(own: dict, dark: float) -> None:
        own["main"] = change(own.get("main") or (ph["coat"]["nose"] if part == "beak" else ph["coat"]["saddle"])[:3]); own["tip"] = [round(x * dark, 5) for x in own["main"]]
    dark = {"wings": .35, "tail": .3}; own = grown(ph, part)
    if own is not None: dye(own, dark.get(part, .5))
    if part in {"wings", "horns", "fin", *WORN_PARTS}: return f"{name.capitalize()} {shown(part)}", None
    for rows in rows_of(ph, part):
        reference = luma(rows["flank"][:3]) if part == "coat" else 0
        for r in PAINTED.get(part) or [r for r in rows if r not in BARE]: repaint(rows[r], .72 if part == "coat" and r in PALE and value not in {"black", "white"} else .94, reference if part == "coat" else luma(rows[r][:3]))
    if part == "coat":
        ph["glass"] = change(ph["glass"])
        for key in ("wings", "tail", "fin"):
            if "main" in (ph["parts"].get(key) or {}): dye(ph["parts"][key], dark.get(key, .5))
        for r, row in ((ph.get("looks") or {}).get("arms") or {}).get("coat", {}).items():
            if r not in BARE: repaint(row, .94, luma(row[:3]))
        ph["why"]["coat"] = [r for r in ph["why"].get("coat", []) if "olour" not in r["text"]]
    return f"{'All over' if part == 'coat' else part.capitalize()}: {name}", None


def cover(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import BARE, COVER, FEATHERS, GLASSY, WOLF, linear, luma
    value, part = o["value"], o.get("part") or "coat"; kind = COVER.get(value, "fur"); glass = value if value in GLASSY else None; made = value in MADE
    if part != "coat": return made_of(ph, part, value)
    if (ph["cover"], ph["material"]) == (kind, glass) and substance(ph) == (value if made else None) and value != "wool": raise Cannot(f"It is already made of {value}." if made else f"It is already covered in {value}.")
    grows = (ph.get("looks") or {}).get("all", {}).get("over"); ph["looks"] = {"all": {**({"over": grows} if grows else {}), **({"material": value} if made or value == "wool" else {})}}      # the whole creature changes, so what single parts wore is gone
    for key in ("wings", "horns", "tail", "beak", "fin", *WORN_PARTS):
        if row := ph["parts"].get(key):
            row.pop("material", None)
            if made: row["material"] = value; toned(row, value)
    ph["cover"], ph["material"] = kind, glass
    if ph["second"]: ph["second"]["cover"] = kind
    ph.pop("head_cover", None); ph["plan"].pop("relief", None)
    if kind in {"stone", "bark"}: ph["plan"]["relief"] = {"amount": .01}
    tone = MATERIAL_TONE.get(value) if value in {"stone", "bark", "metal", "gold", "ice"} else None
    for rows in skins(ph):
        reference = luma(rows["flank"][:3])
        for r, row in rows.items():
            if r in BARE: continue
            row[3] = (row[3] if row[3] > LOCKS else 0) if glass or kind not in {"fur", "feathers"} else round(FEATHERS[r] if kind == "feathers" else max(.0032, WOLF[r][1]), 5); row[11] = 0
            if tone: tint(row, linear(tone[0]), tone[1], reference)
        if kind in {"stone", "bark", "metal", "scales", "chitin"}:
            for r, near in {"nose": "bridge", "lip": "muzzle", "lid": "eyering", "pad": "paw"}.items(): rows[r] = [*(round(x * .8, 5) for x in rows[near][:11]), 0]; rows[r][3] = 0
    if value == "ice": ph["glass"] = linear(MATERIAL_TONE["ice"][0])
    if kind != "fur" or glass: ph["parts"].pop("whiskers", None)
    ph["why"]["coat"] = []; return (f"Made of {value}" if made else f"Covered in {value}"), None


def made_of(ph: dict, part: str, value: str) -> tuple[str, str | None]:
    """A new material for one part. Its skin turns into it; the parts next to it stay as they were."""
    from .phenotype import FEATHERS, WOLF, linear, luma
    need(ph, part, "change"); own = grown(ph, part); skin = look(ph, part) if part not in {"wings", "horns", "fin", "beak", *WORN_PARTS} else None
    if (own if own is not None else skin).get("material") == value: raise Cannot(f"Its {shown(part)} {'is' if part in ONE else 'are'} already made of {value}.")
    if part == "wings" and value == "feathers":
        if own["kind"] == "feathered" and "material" not in own: raise Cannot("Its wings already have feathers.")
        own.pop("material", None); own["kind"] = "feathered"; return "Feathered wings", None
    if own is not None: own["material"] = value; toned(own, value)
    if skin is not None: skin["material"] = value
    for rows in rows_of(ph, part) if part in PAINTED else []:
        for r in PAINTED[part]:
            if part != "beak": rows[r][3] = (rows[r][3] if rows[r][3] > LOCKS and value in MADE else 0) if value not in {"fur", "wool", "feathers"} or r not in FEATHERS else round(FEATHERS[r] if value == "feathers" else max(.006, WOLF[r][1]), 5)
            if value in MATERIAL_TONE: tint(rows[r], linear(MATERIAL_TONE[value][0]), MATERIAL_TONE[value][1], luma(rows[r][:3]))
    return f"{shown(part).capitalize()} {'made of' if value in MADE else 'covered in'} {value}", None


def over(ph: dict, o: dict) -> tuple[str, str | None]:
    """Something that grows on the skin or lies over it: moss, frost, crystals, armour or flowers. The creature under it stays the same."""
    from .phenotype import COLORS, linear
    part, value = o.get("part") or "all", o["value"]; part = "all" if part == "coat" else part; whole = part == "all"
    if not whole: need(ph, part, "cover")
    own = None if whole else grown(ph, part); places = ([own] if own is not None else []) + ([look(ph, part)] if own is None or part == "tail" else []); joined = [ph["parts"][k] for k in ("wings", "horns", "tail") if ph["parts"].get(k)] if whole else []
    if value == "none":
        places += joined + [v for k, v in ph["looks"].items() if k != "all"] if whole else []
        if not any("over" in x for x in places): raise Cannot("Nothing grows on it that I could take away." if whole else f"Nothing grows on its {shown(part)} that I could take away.")
        for x in places: x.pop("over", None)
        return "Clean again" if whole else f"Nothing on its {shown(part)} any more", None
    row = {"kind": value, "amount": round(float(o.get("by", .8)), 2), **({"color": [round(x, 5) for x in linear(COLORS[o["color"]])]} if o.get("color") else {})}
    if all(x.get("over") == row for x in places): raise Cannot(f"It is already covered in {value}." if whole else f"Its {shown(part)} already {'has' if part in ONE else 'have'} {value}.")
    for x in places + (joined if value in {"moss", "frost"} else []): x["over"] = dict(row)      # plates, crystals and flowers sit on the skin, not on wings and horns
    return GROWS[value].format(p="it" if whole else f"its {shown(part)}"), None


def called_shade(value: str) -> str: return {"crimson": "red", "cobalt": "blue", "emerald": "green", "deep_red": "dark red", "ice_blue": "pale blue"}.get(value, value.replace("_", " "))


def pattern(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import COLORS, linear
    ink = [round(x * .95, 5) for x in linear(COLORS[o["color"]])] if o.get("color") else None
    if ph["pattern"] == o["value"] and (ink is None or ink == ph["ink"]): raise Cannot(f"It already has {o['value']}." if o["value"] != "none" else "It has no pattern to remove.")
    ph["pattern"] = o["value"]
    if o["value"] != "none": ph["ink"] = ink or [x * .9 for x in linear("1c130d")]
    return f"{(called_shade(o['color']) + ' ' + o['value']).capitalize() if ink else o['value'].capitalize()} around the body" if o["value"] != "none" else "One plain coat without a pattern", None


SETTING = {"forest": "forest", "savanna": "desert", "grassland": "forest", "desert": "desert", "mountain": "ruins", "tundra": "snow", "swamp": "swamp", "river": "swamp", "coast": "water", "ocean": "water", "cave": "cave", "ruins": "ruins", "urban": "ruins", "arctic": "snow", "cold": "snow", "temperate": "forest", "hot": "desert", "tropical": "swamp"}      # which of the eight comes closest
IN = {"swamp": "Now in a swamp", "desert": "Now in the desert", "forest": "Now in a forest", "snow": "Now in the snow", "water": "Now in deep water", "cave": "Now in a cave", "ruins": "Now among ruins", "studio": "Now in a plain studio"}


def place(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import scene_for
    v = o["value"]; own = {"habitat": "unspecified", "climate": "unspecified"}; ph["habitat"] = v if v in SETTINGS else SETTING.get(v, "studio"); v = {"snow": "tundra", "water": "ocean", "studio": "forest"}.get(v, v)
    if v == "ocean": ph["scene"] = {**scene_for({"habitat": "ocean"}, own), "name": "deep water", "ground": "sand", "water": 1.0, "tint": [.34, .74, .82], "fog": [.030, .150, .185], "murk": .94}
    elif v == "cave": ph["scene"] = {**scene_for({"habitat": "ruins"}, own), "name": "lightless cave", "ground": "rock", "water": 0, "tint": [.46, .48, .54], "fog": [.012, .012, .015], "murk": .96}
    elif v in {"temperate", "hot", "tropical"}: ph["scene"] = scene_for({"habitat": {"temperate": "forest", "hot": "savanna", "tropical": "swamp"}[v]}, own)
    else: ph["scene"] = scene_for({"climate": v} if v in CLIMATES else {"habitat": v, "climate": "temperate" if v != "tundra" else "unspecified"}, own)
    return IN[ph["habitat"]], None


def scars(ph: dict, o: dict) -> tuple[str, str | None]:
    if ph["state"]["scars"] == 1.0: raise Cannot("It is already scarred.")
    ph["state"]["scars"] = 1.0; return "Old wounds where hair no longer grows", None


def wet(ph: dict, o: dict) -> tuple[str, str | None]:
    on = o.get("on", True)
    if bool(ph["state"]["wet"] > .5) == on: raise Cannot("It is already wet." if on else "It is already dry.")
    ph["state"]["wet"] = 1.0 if on else 0.0
    if ph["cover"] in {"skin", "wet"}: ph["cover"] = "wet" if on else "skin"
    return "Soaked through" if on else "Dry", None


def dress_up(ph: dict, o: dict) -> tuple[str, str | None]:
    """Plain clothes for a body that can wear them."""
    from .clothes import wear as put_on
    if ph.get("clothes"): raise Cannot("It already wears clothes.")
    if not person(ph["plan"]): raise Cannot("My clothes only fit a body with the shape of a person.")
    put_on(ph, None); return "It wears clothes now", None


DO = {"dress": dress_up, "muzzle": borrow("muzzle"), "neck": borrow("neck"), "belly": borrow("belly"), "back": back, "feet": feet, "eyes": eyes, "beak": beak, "fin": fin, "mane": mane, "over": over, "wear": wear, "head": head, "body": trunk, "legs": legs, "tail": tail, "coat": coat, "wings": wings, "horns": horns, "ears": ears, "arms": arms, "count": count, "scale": scale, "paint": paint, "cover": cover, "pattern": pattern, "place": place, "scars": scars, "wet": wet}
BELONGS = {"dress": "body", "pattern": "coat", "place": "place", "scars": "coat", "wet": "coat"}


def belongs(o: dict) -> str: return BELONGS.get(o["do"]) or PLACES.get(o.get("part") or ("coat" if o["do"] in {"cover", "over"} else o["do"]), "body")


def say(ph: dict, part: str, text: str) -> None:
    ph["why"].setdefault(part, []).append({"text": text, "kind": "words", "gene": None})


def revise(ph: dict, orders: list[dict] | None, report: list | None = None) -> dict:
    """Carry out every order. One that no longer makes sense leaves the creature as it was and is reported."""
    if not orders or not ph.get("plan"): return ph
    for o in orders:
        trial = deepcopy(ph)
        if o.get("part") == "shell" and ph["plan"]["trunk"]["part"] == "trunk_turtle": o = {**o, "part": "back"}                      # the shell of a turtle is its back
        try: text, note = DO[o["do"]](trial, o); follow(trial)
        except Cannot as no:
            if report is not None: report.append({"order": o, "done": False, "note": str(no)})
            continue
        part = belongs(o); kind = (trial["parts"].get(part) or {}).get("kind") if part in {"trunk", "shell"} else None
        if kind in {"snout", "bill", "snail", "hump", "quills", "plates"} and o["do"] != part:                                          # said by its own name: a hump is not a shell
            own = {"snail": "spiral shell"}.get(kind, kind); text = text.replace(part.capitalize(), own.capitalize()).replace(part, own)
        if {k: v for k, v in trial.items() if k != "why" and v != {}} == {k: v for k, v in ph.items() if k != "why" and v != {}}:
            if report is not None: report.append({"order": o, "done": False, "note": "It already looks like that."})
            continue
        say(trial, part, text); ph = trial
        if report is not None: report.append({"order": o, "done": True, "part": part, "text": text, "note": note})
    return ph
