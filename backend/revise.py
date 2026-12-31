"""Edits are a short list of plain orders kept with the creature and carried out, in order, on the finished plan.

The first description decides the creature; an edit then changes the drawn body itself. That is why a new instruction
always beats the old words, why everything an edit does not mention stays exactly the same, and why edits add up: a
later order of the same kind replaces the earlier one. No model call here: edits.py asks Jev what was meant.

Any part can be put on any body. What the kit has no shape for is built as the closest thing, and the sentence that comes back says so.
An order that asks for what is already there raises Cannot with one kind sentence.
"""
from __future__ import annotations

import logging
import re
from contextvars import ContextVar
from copy import deepcopy
from functools import lru_cache, wraps
from marshal import dumps, loads

from .figures import HEADS, HOME, act, pupil
from .hair import NONE, grow, styles as hair_styles
from .crosses import EARS, FLIERS, HUMAN, LEATHER, body as anatomy, family
from . import library as shelf, machines, people, tales
from .bodies_land import ALIENS
from .clothes import STUFFS, an, don, outfit_name
from .quiet import places
from .species import everyday, families, having, library, measures

log = logging.getLogger("creature")

PARTS = ("head", "muzzle", "eyes", "ears", "neck", "body", "legs", "feet", "tail", "coat", "wings", "horns", "arms", "belly", "back", "beak", "fin", "mane", "trunk", "tusks", "shell")      # the names every file of this app shares
PLACES = {p: p for p in PARTS} | {"size": "body", "weight": "body", "muscle": "body", "nose": "muzzle", "all": "coat", "clothes": "body"}      # which part of `why` an order belongs to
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
WHOLE_HEADS = {"head_owl", "head_dinosaur", "head_theropod", "head_serpent", "head_crocodile", "head_turtle", "head_elephant"}      # sculpted in one piece, with their own mouth and no place for other ears
OWLS = set(having("figure"))
SPREAD = {"spread": .16, "shift": 0.0}
WORD = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 10: "ten", 12: "twelve"}
SCALES = ("head", "ears", "eyes", "muzzle", "neck", "body", "legs", "arms", "tail", "wings", "horns", "size", "weight", "feet", "belly", "back", "beak", "fin", "mane", "trunk", "tusks", "shell", "coat", "muscle")
COUNTS = ("legs", "arms", "eyes", "wings", "head", "tail", "horns")
HABITATS = ("forest", "savanna", "grassland", "desert", "mountain", "tundra", "swamp", "river", "coast", "ocean", "cave", "ruins", "urban")
CLIMATES = ("arctic", "cold", "temperate", "hot", "tropical")
SETTINGS = ("swamp", "desert", "forest", "snow", "water", "cave", "ruins", "volcano", "studio")            # the nine places that can be drawn


class Cannot(Exception):
    """One plain sentence that says why nothing had to change: it is already so."""


def copied(x):
    """copy.deepcopy for a creature, which is plain data: the same result, shared rows stay shared, many times faster. Trying every
    choice of a part copies the creature hundreds of times."""
    try: return loads(dumps(x))
    except ValueError: return deepcopy(x)                  # something in it is not plain data


def a(word: str) -> str: return f"{'an' if word[0] in 'aeiou' and not word.startswith('uni') else 'a'} {word}"


def called(source: str) -> str:
    """The everyday name: "crocodile", not "Nile crocodile"."""
    if source in {HUMAN, "woman"}: return source
    if source in ALIENS: return ALIENS[source]["called"]
    if told := {**people.LEGENDS, **tales.names()}.get(source): return re.sub(r"^an? ", "", re.split(r"[:,(]| or ", told)[0].strip().lower())          # a dwarf, a dragon
    return everyday().get(source) or library()[source]["name"].lower()


NAME = re.compile(r"[a-z0-9_.:-]{1,80}")
WHOSE = ("head", "torso", "front_limbs", "hind_limbs", "skin", "tail", "extras")                         # which animal of a mixture gives what


def valid(orders) -> bool:
    """Only orders this file knows, with values inside their authored domain."""
    from .phenotype import COLORS, COVER, GLASSY
    animal = lambda x: x in {None, HUMAN, "woman"} or isinstance(x, str) and (x in library() or x in ALIENS)
    if not isinstance(orders, list) or len(orders) > 120: return False
    legend = lambda o: isinstance(o, dict) and o.get("do") == "whole" and isinstance(o.get("from"), str) and people.kin(o["from"]) and not o.get("with")          # "make it a dwarf": people.py
    orders = [{**o, "from": HUMAN} if legend(o) else o for o in orders]
    for o in orders:
        if not isinstance(o, dict) or not isinstance(o.get("do"), str) or set(o) - {"do", "part", "from", "on", "kind", "n", "by", "to", "value", "near", "color", "stuff", "and", "with", "owners", "who", "id", "named", "large"} or o.get("who") not in {None, "you", "jev", "words", "code"} or not NAME.fullmatch(str(o.get("id", "x"))) or o.get("and") not in {None, *COLORS}: return False
        do, part = o["do"], o.get("part")
        if "named" in o and (do != "don" or o["named"] is not True): return False                                      # the visitor wrote this colour
        if not animal(o.get("from")) or not animal(o.get("with")) or not isinstance(o.get("owners", {}), dict) or not all(isinstance(k, str) and k in WHOSE and animal(v) for k, v in o.get("owners", {}).items()) or not isinstance(o.get("on", True), bool) or o.get("kind") not in {None, "feathered", "bat", "insect", "curved", "straight", "branching", "spiral", "crown", "spine", "plate", "sail", "trunk", "snout", "bill", "elephant", "walrus", "narwhal", "boar", "shell", "snail", "hump", "quills", "plates", "rhino"} and not (o["do"] == "neck" and o["kind"] in neck_entries()) and not (o["do"] == "fin" and o["kind"] == "dorsal") or o.get("color") not in {None, *COLORS}: return False
        if do in {*PARTS, *MARKS, "scars", "wet", "stalks"} or do == "whole" and o.get("from") or do == "wear" and part in PAINTED and o.get("from"): continue
        if do == "count" and part in COUNTS and isinstance(o.get("n"), int) and not isinstance(o["n"], bool) and 0 <= o["n"] <= 100: continue
        if do == "scale" and part in SCALES and isinstance(x := o.get("by", o.get("to")), (int, float)) and not isinstance(x, bool) and .1 <= x <= 10: continue
        if do == "paint" and part in {*PARTS, "nose", "clothes"} and o.get("value") in {*COLORS, "darker", "lighter"}: continue
        if do == "cover" and part in {None, *PARTS} and o.get("value") in {*COVER, *GLASSY}: continue
        if do == "over" and part in {"all", *PARTS} and o.get("value") in {*OVERS, "none"} and isinstance(o.get("by", 1), (int, float)) and 0 <= o.get("by", 1) <= 1: continue
        if do == "pattern" and o.get("value") in {"stripes", "spots", "flowing", "none"}: continue
        if do == "place" and o.get("value") in {*HABITATS, *CLIMATES, *SETTINGS}: continue
        if do == "dress" and o.get("value") in {None, *shelf.load()["garments"]} and o.get("stuff") in {None, *STUFFS}: continue
        if do == "don" and o.get("value") in {*shelf.load()["worn"], "all"} and o.get("color") in {None, *COLORS}: continue          # a thing worn or held
        if do in {"hair", "beard"} and o.get("value") in {None, NONE, *hair_styles(do)} and o.get("color") in {None, *COLORS}: continue
        if do == "shape" and isinstance(o.get("to"), dict) and all(k in SHAPES and isinstance(v, (int, float)) and -2 <= v <= 12 for k, v in o["to"].items()) and isinstance(o.get("value", ""), str): continue
        if do == "face" and o.get("value") in FACES: continue
        if do == "mouth" and o.get("value") in shelf.load()["mouths"]: continue
        if do == "look" and o.get("value") in shelf.load()["expressions"] and o.get("large") in {None, True}: continue
        if do == "thing" and o.get("value") in shelf.load()["things"]: continue
        if do == "fly" or do == "machine" and machines.valid(o): continue
        if do == "form" and isinstance(o.get("value"), str) and o["value"] in form_names(): continue
        return False
    return True


def add(orders: list[dict], new: list[dict]) -> list[dict]:
    """A later order of the same kind on the same part replaces the earlier one; changes of size add up."""
    key = lambda o: (o["do"], o.get("part"), o.get("value") if o["do"] == "don" else ("style" if o.get("value") else "colour") if o["do"] in {"hair", "beard"} else "stuff" if o.get("stuff") else "outfit" if o["do"] == "dress" and o.get("value") else "tone" if o.get("value") in {"darker", "lighter"} else "season" if o.get("value") in CLIMATES else None)
    out = list(orders)
    for o in new:
        if o["do"] == "dress" and o.get("on") is not False and (off := [i for i, x in enumerate(out) if x["do"] == "dress" and x.get("on") is False]):   # dressed again: what was worn before it was taken off is gone
            out = [x for i, x in enumerate(out) if x["do"] != "dress" or i > off[-1]]
        if o["do"] == "whole": out = [x for x in out if x["do"] == "place"]                                        # somebody else stands there now
        if o["do"] == "scale" and "to" in o: out = [x for x in out if not (x["do"] == "scale" and x["part"] == o["part"])]
        if o["do"] != "scale" and key(o)[2] != "tone": out = [x for x in out if key(x) != key(o)]
        if o["do"] == "paint" and o["part"] == "coat" and key(o)[2] is None: out = [x for x in out if not (x["do"] == "paint" and x["part"] == "coat")]
        out.append(o)
    return out


SCULPTED: ContextVar[int | None] = ContextVar("sculpted", default=1)          # which sculptures a creature borrows from: a saved one from those of its own time


def remembered(fn):
    """A cache that keeps what old and new creatures borrow apart."""
    kept = lru_cache(maxsize=2048)(lambda age, *a: fn(*a)); return wraps(fn)(lambda *a: kept(SCULPTED.get(), *a))


@remembered
def earless() -> frozenset:
    """Heads that only animals without outer ears have: fish, frogs, crabs, whales ..."""
    heads: dict = {True: set(), False: set()}
    for s in (*library(), *ALIENS):
        if plan := donor(s)["plan"]["heads"]: heads[s in library() and family(s) in EARS].add(plan[0]["part"])
    return frozenset(heads[False] - heads[True])


@remembered
def _donor(source: str) -> dict:
    from .phenotype import build
    if source in ALIENS: return build({"sculpted": SCULPTED.get(), "concept_type": "invented", "species_like": "none_of_these", "body_idea": source, "has_ears": False, "has_tail": True}, [])
    facts = anatomy(source); animal = source in library(); like = source if animal else "none_of_these"
    kind = family(source); wide = kind in {"avian", "ratite", "penguin"}
    return build({"sculpted": SCULPTED.get(), "concept_type": "ordinary", **{k: like for k in ("species_like", "head_like", "coat_like", "limb_like", "appendage_like")}, "surface": "wool" if source == "sheep" else facts["surface"], "tail_style": "whip" if facts["tail"] == "none" else facts["tail"], "has_tail": True, **({"leg_count": "none", "arm_count": facts["arms"]} if kind == "cephalopod" else {"leg_count": "four", "arm_count": "none"}),
                  "has_wings": False, "has_ears": kind in EARS, "head_shape": "beaked" if wide else "blunt", "mouth": "hook" if wide else "graze" if kind in {"ungulate", "equine", "bovine"} else "tear", "owner_head": source}, [])


KIT = {"canine", "feline", "bear", "ungulate", "equine", "arthropod", "arachnid", "dinosaur", "human", "woman"}                       # the shapes many animals share


def shared(part: str) -> bool:
    """Whether this shape stands in for many animals. A shape that was made for one kind of animal is never only the closest one."""
    return part.split("_", 1)[-1] in KIT


def lent(part: str, source: str) -> bool:
    """Whether what this animal gives for this part is not its own shape: the kit only has one that many animals share, or it has none and a
    plain one is made. Read from the plans and families, so the sentence that is told and the part panel say the same. Only reads, so no copies."""
    if source in {HUMAN, "woman"} or source in ALIENS or part not in {"head", "muzzle", "body", "legs", "feet", "arms", "tail", "ears"}: return False
    kind = family(source); borrowed = lambda p: shared(p) and p.split("_", 1)[1] != kind
    if part == "head":
        p = _rows(source, "head")[0]["part"]
        return p == "head_dinosaur" and kind != "dinosaur" or kind in {"avian", "ratite", "penguin"} and source not in OWLS and shared(p) or borrowed(p) and p.split("_", 1)[1] not in {HUMAN, "woman"} and kind != "dinosaur"
    if part == "muzzle":                                          # a face sculpted in one piece has no mouth of its own to give away
        from .special import NOSES
        head = _donor(source)["plan"]["heads"][0]; return source not in NOSES and not head.get("beak") and head["part"] in {*WHOLE_HEADS, "head_arachnid"}
    if part == "body": return source not in OWLS and borrowed(_donor(source)["plan"]["trunk"]["part"])
    if part == "ears": return kind not in EARS
    if part == "tail":
        rows = _rows(source, "tail")
        if not rows or anatomy(source)["tail"] == "none" and shared(rows[0]["part"]): return True
        return borrowed(rows[0]["part"]) and not (_donor(source)["parts"].get("tail") or rows[0].get("fin") or anatomy(source)["tail"] in {"fish", "flukes"} or kind in {"avian", "ratite"})
    if kind == "cephalopod": return False
    rows = rows_from(source, "legs") if part != "arms" else rows_from(source, "arms") or rows_from(source, "legs")[:1]
    if not rows: return True
    if part != "arms" and anatomy(source)["legs"] == "none" and shared(rows[0]["part"]): return True
    return borrowed(rows[0]["part"]) and not (kind in {"insect", "arachnid", "crustacean"} and "arthropod" in rows[0]["part"])


@remembered
def _rows(source: str, what: str) -> tuple:
    own, plain = (d["plan"] for d in (_born(source, None, ()), _donor(source)))
    pick = {"legs": lambda p: [l for l in p["limbs"] if l["role"] == "leg" and l["part"] != "flipper"], "arms": lambda p: [l for l in p["limbs"] if l["role"] == "arm" and l["part"] != "flipper"], "head": lambda p: p.get("heads") or [], "tail": lambda p: [p["tail"]] if p.get("tail") else [], "body": lambda p: [p["trunk"]], "fins": lambda p: p.get("fins") or []}[what]
    mine = pick(own); return tuple(mine if mine and ("part" not in mine[0] or not shared(mine[0]["part"])) else pick(plain) or mine)


def rows_from(source: str, what: str) -> list[dict]:
    """The rows of a part as the lender's own plan holds them, so that a new kind of body needs no code here."""
    return copied(list(_rows("human" if source == "woman" else source, what)))


@remembered
def _native(trunk: str) -> str | None:
    """An animal whose body this is, to grow what is missing in the shape that belongs to it."""
    return next((s for s in library() if any(b["part"] == trunk for b in _rows(s, "body")) and _rows(s, "legs")), None)


def donor(source: str) -> dict:
    """The plain animal a part is taken from, built by the same rules as every other creature. A copy each time."""
    return loads(_packed_donor("human" if source == "woman" else source, source in {HUMAN, "woman"}))


@remembered
def _packed_donor(source: str, as_person: bool) -> bytes:
    d = _donor(source)
    if as_person:
        from .phenotype import human_coat, packed
        d = {**d, "coat": packed(human_coat())}
    return dumps(d)


@lru_cache(maxsize=1024)
def _facts(source: str, other: str | None, owners: tuple) -> dict:
    of = dict(owners) or dict.fromkeys(WHOSE, source); plain = lambda s: HUMAN if s == "woman" else s; people = {HUMAN, "woman"}; torso, legs = of["torso"], of["hind_limbs"]; facts = lambda s: anatomy(plain(s)); mixed = len(set(of.values())) > 1
    scheme = facts(torso)["scheme"] if torso not in people or legs in people or facts(legs)["legs"] in {"two", "none"} and facts(legs)["scheme"] == "winged_two_legs" else "ring_of_arms" if family(legs) == "cephalopod" else "stacked_torso"
    if torso in people and facts(legs)["scheme"] in {"swimmer", "long_limbless"}: scheme = facts(legs)["scheme"]
    arms = "two" if torso in people else facts(torso)["arms"]; tail = facts(of["tail"])["tail"] if of["tail"] not in people else "none"; skin = of["skin"]; like = lambda s: "none_of_these" if s in people else s
    hands = torso not in people and facts(torso)["legs"] == facts(torso)["arms"] == "two"; stood = "two" if hands and facts(legs)["legs"] == "four" else facts(legs)["legs"]          # the front pair of an ape or a kangaroo are its arms: lent hooves carry it as two legs, never as four beside them
    genome = {"concept_type": "hybrid" if mixed or torso in people else "ordinary", "sources": list(dict.fromkeys(plain(s) for s in of.values()))[:3], "body_scheme": scheme, "leg_count": stood, "arm_count": arms, "tail_style": "whip" if tail == "none" else tail, "has_tail": tail != "none", "surface": facts(skin)["surface"], "species_like": like(torso), "head_like": like(of["head"]), "coat_like": like(skin), "limb_like": like(legs), "appendage_like": like(of["extras"]),
              "has_ears": family(plain(of["head"])) in EARS, "human_build": "woman" if "woman" in of.values() else "human", **{f"owner_{k}": plain(v) for k, v in of.items()}}
    if of["extras"] in library(): genome |= {"has_wings": family(of["extras"]) in FLIERS or of["extras"] in LEATHER, "wing_style": "bat" if of["extras"] in LEATHER else "insect" if family(of["extras"]) == "insect" else "feathered", "has_horns": bool(library()[of["extras"]]["axes"].get("horns"))}
    return genome


def facts(source: str, other: str | None = None, owners: dict | None = None) -> dict:
    """The genome of a plain animal, person or mixture: what is known about it, and nothing anybody judged."""
    return copied(_facts(source, other, tuple(sorted((owners or {}).items()))))


@remembered
def _born(source: str, other: str | None, owners: tuple) -> dict:
    from .phenotype import build
    if source in ALIENS: return _donor(source)
    of = dict(owners) or dict.fromkeys(WHOSE, source); torso = of["torso"]; people = {HUMAN, "woman"}
    ph = build({**_facts(source, other, owners), "sculpted": SCULPTED.get()}, []); tall = [library()[s]["measures"].get("shoulder_cm") or (library()[s]["measures"].get("body_cm") or 60) * .45 for s in of.values() if s in library()]; ph["height_m"] = round(max(tall) / 100, 3) if tall and torso not in people else 1.7
    return ph


def born(source: str, other: str | None = None, owners: dict | None = None) -> dict:
    """A plain animal, person or mixture of two, from facts alone: nobody has judged anything about it yet."""
    return copied(_born(source, other, tuple(sorted((owners or {}).items()))))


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


def sails(ph: dict) -> list: return [b for b in ph["plan"].get("back") or [] if b["kind"] == "sail"]


def fins(ph: dict) -> list: return sails(ph) + (ph["plan"].get("fins") or [])


def feelers(ph: dict) -> list:
    """The soft arms and threads a squid or a jellyfish carries at its mouth. Antennae and lures are not arms."""
    return [f for h in ph["plan"].get("heads") or [] for f in h.get("feelers") or [] if f["kind"] in {"arms", "threads", "ribbons"}]


def there(ph: dict, part: str) -> bool:
    """Whether the creature has this part at all."""
    plan = ph["plan"]; h = (plan.get("heads") or [{}])[0]; limbs = plan.get("limbs") or []
    if "machine" in plan: return machines.there(ph, part)
    if part == "eyes": return bool(plan["eyes"]["count"])
    if part == "head": return bool(plan.get("heads"))
    if part == "clothes": return bool(ph.get("clothes"))
    if part in WORN_PARTS: return bool(ph["parts"].get(part)) or part == "shell" and plan["trunk"]["part"] == "trunk_turtle" or part in OWN and h.get("part") == "head_elephant" and plan.get(OWN[part]) != 0
    if part == "ears" and h.get("part") == "head_elephant": return h.get("ears") != 0
    if part == "ears" and isinstance(h.get("ears"), dict): return True
    if part == "ears": return h.get("ears") != 0 and h.get("part") not in {*WHOLE_HEADS, "head_arachnid"} | earless() and not h.get("beak")
    if part == "legs": return bool(plan.get("ring")) or any(l["role"] == "leg" for l in limbs)
    if part == "feet": return any(l["role"] == "leg" for l in limbs)
    if part == "arms": return bool(plan.get("ring")) or bool(feelers(ph)) or any(l["role"] == "arm" and l["part"] != "flipper" for l in limbs) or "bust_" in (person(plan) or {"part": ""})["part"]
    if part == "tail": return bool(plan.get("tail") or ph["parts"].get("tail"))
    if part in {"wings", "horns"}: return bool(ph["parts"].get(part))
    if part == "beak": return bool(h.get("beak")) or h.get("part") == "head_owl" or bool(SCULPTED.get()) and (ph["parts"].get("trunk") or {}).get("kind") == "bill"
    if part == "fin": return bool(fins(ph)) or bool((plan.get("tail") or {}).get("fin")) or any(l["part"] == "flipper" for l in limbs)
    if part == "mane": return max(max(c["ruff"][3], c["nape"][3]) for c in skins(ph)) >= .045
    return True


def need(ph: dict, part: str, what: str) -> None:
    """A part that should be coloured, resized or covered has to be there first: when it is missing, it grows."""
    if there(ph, part): return
    if ph["plan"].get("thing") and part in ON_HEAD - {"eyes"}: raise Cannot("Its face is on its body, so it has no head for that.")
    if what == "remove": raise Cannot(f"It has no {called_part(part)}, so there is nothing to take away.")
    if part == "wings" and ph["plan"]["trunk"]["part"] == "trunk_owl": wings(ph, {"on": True, "kind": "feathered"}); return
    if part == "clothes": dress_up(ph, {}); return
    if part in {"eyes", "legs", "feet"}: count(ph, {"part": "eyes" if part == "eyes" else "legs", "n": 2 if part == "eyes" or person(ph["plan"]) else 4}); return
    DO[part](ph, {"do": part, "on": True})


def beside(ph: dict) -> list: return [f for f in ph["plan"].get("fins") or [] if f["kind"] in {"pectoral", "pelvic"}]


def called_part(part: str) -> str: return {"fin": "fins", "eyes": "visible eyes", "ears": "outer ears", "back": "spikes on its back"}.get(part, part)


def measure(ph: dict, part: str) -> float:
    """How large this part is against what is usual for it. 1 is usual."""
    plan, h = ph["plan"], head_of(ph); T = plan["trunk"]; row = ph["parts"].get(part) or {}; limbs = [l for l in plan["limbs"] if l["role"] == {"legs": "leg", "arms": "arm", "feet": "leg"}.get(part)]
    if part == "tail" and not row: return (plan.get("tail") or {}).get("length", 1.0)
    if part == "ears": return h["ears"].get("scale", 1.0) if isinstance(h.get("ears"), dict) else 1 + (h.get("axes") or {}).get("ear_length", 0) / 1.6
    if part == "muzzle": return 1 + (h.get("axes") or {}).get("muzzle_length", 0) / 1.6
    if part == "beak": return (h.get("beak") or {}).get("size", .09) / .09
    if part == "neck": return ((plan.get("rise") or T).get("neck") or {}).get("length", 1.0)
    if part == "body": return T.get("length", 1.0)
    if part == "belly": return T.get("depth", 1.0)
    if part == "eyes": return plan["eyes"].get("size", 1.0)
    if part == "head": return h.get("size", 1.0) / ((person(plan) or {}).get("size", 1.0) * (.72 if person(plan) and not {"human", "woman"} & set(h.get("part", "").split("_")) else 1.0))
    if part in {"legs", "arms"} and plan.get("ring"): return plan["ring"].get("length", 1.0)
    if part == "arms" and not limbs and feelers(ph): return max(f.get("length", .4) for f in feelers(ph)) / .4
    if part == "arms" and not limbs and (who := person(plan)): return (who.get("arms") or {}).get("length", 1.0)
    if part in {"legs", "arms", "feet"} and limbs: return sum(l.get("foot" if part == "feet" else "length", 1.0) for l in limbs) / len(limbs)
    if part == "mane": return max(c["nape"][3] for c in skins(ph)) / .17 if h.get("part") in PEOPLE else max(c["ruff"][3] for c in skins(ph)) / .15
    if part == "coat": return max(ph["coat"]["flank"][3], .004) / .035
    if part == "back": return next((b.get("size", .14) / (.085 if b["kind"] == "plate" else .14) for b in plan.get("back") or [] if b["kind"] in {"spine", "plate"}), 1.0)
    return row.get("scale", 1.0) / (CROWN if part == "horns" and row.get("kind") == "crown" else 1.0)


def trimmed(ph: dict) -> dict: return (ph["plan"].get("thing") or {}).get("trim") or {}


def rows_of(ph: dict, part: str) -> list[dict]:
    """The rows of skin colour a part reads. Arms and legs share regions of skin, so arms get rows of their own once they differ."""
    if part in {"legs", "feet"} and ph["plan"].get("rise"): rows_of(ph, "arms")          # its arms keep what they wear now, before the legs change
    if part == "arms" and not ph["plan"].get("ring"):
        own = look(ph, "arms"); mine = ph["second"]["coat"] if ph["second"] and ph["plan"].get("rise") else ph["coat"]
        if "coat" not in own: own["coat"] = {r: list(mine[r]) for r in LEGS}
        return [own["coat"]]
    return [ph["coat"]] if part in {"legs", "feet", "tail", "arms"} and ph["plan"].get("rise") else skins(ph)


def skins(ph: dict) -> list[dict]: return [ph["coat"]] + ([ph["second"]["coat"]] if ph["second"] else [])


def lent_skin(ph: dict, part: str, d: dict) -> None:
    """A borrowed part arrives in its own covering: the feathers of a peacock's tail, the scales of a crocodile's legs."""
    if hard(ph) or part in {"tail", "legs"} and (ph["parts"].get(part) or {"kind": "feathers"})["kind"] not in {"feathers", "eyes"}: return          # a sting has a look of its own; the stump under a fan of feathers is feathered too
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
        own = [luma(row[i:i + 3])] * 3 if amount >= .9 else row[i:i + 3]      # a full coat keeps the light and dark of what was there, not its hue: black over green is black
        row[i:i + 3] = [round(x, 5) for x in toward(own, [min(1, c * level) for c in colour], amount)]


# --- whole parts from another animal -------------------------------------------------------------------------------

HEADLESS = True                      # the assembler closes the neck of a plan with `heads: []` and looks out of the chest
FACE_WEAR = {"head", "eyes", "lip"}    # what is worn on a head, and goes with it
ON_HEAD = {"head", "face", "form", "muzzle", "eyes", "ears", "horns", "beak", "trunk", "tusks"}


def head_of(ph: dict) -> dict: return (ph["plan"].get("heads") or [{}])[0]


def with_head(ph: dict) -> None:
    """Gives a headless creature the head it had."""
    lost = ph["state"].pop("lost_head"); ph["plan"]["heads"], ph["plan"]["eyes"] = [lost.pop("head")], lost.pop("eyes"); ph["plan"].update(lost.pop("plan", {}))
    worn = lost.pop("worn", None); ph.update({k: lost.pop(k) for k in ("hair", "beard") if k in lost}); ph["parts"].update(lost)
    if worn: ph["worn"] = [*(ph.get("worn") or []), *worn]


# How a whole figure is proportioned: what a body from the library needs to have a silhouette of its own. Only the library writes it.
SHAPES = ("chest", "hips", "width", "depth", "length", "pitch", "neck", "arms", "arm_thick", "legs", "leg_thick", "head")


def shape(ph: dict, o: dict) -> tuple[str, str | None]:
    """Multipliers on the figure (a pitch is added, in radians). The head and the legs keep theirs when another kind is put on later."""
    plan, to = ph["plan"], o["to"]; T = plan["trunk"]
    for key in ("chest", "hips", "width", "depth", "length"):
        if key in to: T[key] = round(T.get(key, 1.0) * to[key], 4)
    if "pitch" in to: T["pitch"] = round(T.get("pitch", 0.0) + to["pitch"], 4)
    if "neck" in to: n = T.setdefault("neck", {}); n["length"] = round(n.get("length", 1.0) * to["neck"], 4)
    for key, field in (("arms", "length"), ("arm_thick", "thick")):
        if key not in to: continue
        for row in ([T["arms"]] if isinstance(T.get("arms"), dict) else []) + [l for l in plan["limbs"] if l["role"] == "arm"]: row[field] = round(row.get(field, 1.0) * to[key], 4)
    plan["shape"] = {k: to[k] for k in ("legs", "leg_thick", "head") if k in to}
    shaped(plan, plan["limbs"], plan["heads"][:1])
    if to.get("leg_thick", 1) >= 1.5 and person(plan): plan["limbs"] = [pillar(l) if l["role"] == "leg" else l for l in plan["limbs"]]
    return o.get("value") or "A figure of its own", None


def thing(ph: dict, o: dict) -> tuple[str, str | None]:
    """The body takes the shape of a thing (library/things.json) and looks out of its front. It keeps its arms and what it stands on."""
    row = shelf.load()["things"][o["value"]]; plan = ph["plan"]; machines.end(ph)
    if plan.get("heads"): head(ph, {"on": False})
    for r in trimmed(ph):                                            # what was a flower has green legs: as a box they are the colour of the box
        for rows in skins(ph): rows[r] = [*rows["flank"]]
    plan["thing"] = {k: deepcopy(row[k]) for k in ("cut", "turned", "balls", "deep", "round", "square", "ribs", "size", "way", "more", "wheels", "tubes", "trim", "region", "slim", "face", "eyes", "brow", "gaze") if k in row}; plan["thing"].update({"perch": 1} if SCULPTED.get() else {}); plan["tail"], plan["back"] = None, []
    shape(ph, {"to": {"chest": .8, "depth": .7, "legs": .62, "leg_thick": .8, "arms": .92, "arm_thick": .72, **row.get("to", {})}}); plan["eyes"].update(count=2, size=1.0); ph.pop("clothes", None); ph["why"]["body"] = []
    if trim := row.get("trim"):                                      # wheels, leaves, a sail: they have a colour of their own, whatever colour the thing is
        from .phenotype import COLORS, linear
        for r, name in trim.items():
            c = [round(x, 5) for x in linear(COLORS[name])]
            for rows in skins(ph): rows[r] = [*c, 0, *c, 0, *c, 0]
    if "machine" in row: machines.begin(ph, row)
    return row["looks"].split(",")[0], None


def pillar(leg: dict) -> dict:
    """A short thick leg under an upright body: a thigh, a knee and a flat foot in one line. An animal's folded hind leg, that short and that
    thick, is a lump without a knee. Legs that are named or chosen later replace it."""
    if leg.get("under"): leg = {**{k: v for k, v in leg.items() if k != "under"}, "part": "hind_human", "length": round(leg["length"] / .74, 4)}
    return {**leg, "root": round(max(1.0, leg["thick"] * .92), 3), "foot": round(max(leg.get("foot", 1), min(1.8, leg["thick"] ** .75)), 3)} if leg["part"] in {"hind_human", "hind_woman"} else leg


def shaped(plan: dict, limbs: list, heads: list) -> None:
    own = plan.get("shape") or {}
    for l in limbs:
        if l["role"] != "leg": continue
        for key, field in (("legs", "length"), ("leg_thick", "thick")):
            if key in own: l[field] = round(l.get(field, 1.0) * own[key], 4)
    for h in heads: h["size"] = round(h.get("size", 1.0) * own.get("head", 1.0), 4)


# An expression is made by the lids and the brow: how far the eyes are open, which way they slant (up at the outer corners), how heavy the brow is
# and how far it is pulled down towards the nose. Only the library writes it.
FACES = {"glowering": {"open": .55, "slant": .12, "brow": 1.3, "frown": .55}, "stern": {"open": .65, "brow": 1.0, "frown": .2}, "tired": {"open": .2, "slant": -.14, "low": .75, "pop": 1.3},
         "smug": {"open": .3, "slant": .32, "low": .5, "pop": 1.3}, "mournful": {"open": .7, "slant": -.45, "brow": .6, "frown": -.6, "pop": 1.15}, "startled": {"open": 1.45, "low": 1.45, "pop": 1.45}}


def mouth(ph: dict, o: dict) -> tuple[str, str | None]:
    """The kind of mouth on a body that has none of its own (library/mouths.json). What it does with it is the expression."""
    row = shelf.load()["mouths"][o["value"]]
    if ph["plan"]["heads"]: raise Cannot("Its mouth is part of its head.")
    ph["mouth"] = dict(row["kind"]); return row["looks"], None


def stalks(ph: dict, o: dict) -> tuple[str, str | None]:
    """Eyes that stand above a body without a head."""
    plan = ph["plan"]
    if plan["heads"] or not plan.get("thing"): raise Cannot("Its eyes sit in its head.")
    if plan["eyes"].get("stalk"): raise Cannot("Its eyes are on stalks already.")
    plan["eyes"].update(count=2, stalk=1); return "Eyes on stalks", None


READABLE = .16                                                                   # an eye that shows a feeling, as a share of the width of the head


def expression(ph: dict, o: dict) -> tuple[str, str | None]:
    """The face it makes (library/expressions.json): the lids, the brows and, on a body without a mouth of its own, the mouth."""
    row = shelf.load()["expressions"][o["value"]]; need(ph, "eyes", "change"); heads = ph["plan"]["heads"]
    if heads and heads[0].get("acts"): ph["plan"]["eyes"].update(row["eyes"]); act(ph["plan"], row); ph["eye"]["pupil"] = pupil(ph["eye"]["pupil"], row); ph["look"] = {"mouth": dict(row["mouth"])}; carried(ph, row["neck"] * .6, False); return row["looks"].split(":")[0] + " look", None
    ph["plan"]["eyes"].update(row["eyes"], least=READABLE); ph["eye"] = {**ph["eye"], "size": ph["eye"].get("size", .5), "white": [.80, .77, .72]}; ph["look"] = {k: dict(row[k]) for k in ("brow", "mouth")}
    carried(ph, row["neck"], bool(o.get("large"))); return row["looks"].split(":")[0] + " look", None


CARICATURE = 1.34


def carried(ph: dict, lean: float, large: bool) -> None:
    """The neck joins in with the face: it sinks or it rises. An animal's face is a small part of it, so on a new creature (`large`) that has a feeling to show the head is drawn larger, as in a caricature."""
    plan = ph["plan"]
    if not plan["heads"] or person(plan) or plan.get("swims"): return
    if SCULPTED.get(): lean = round(lean * 2.1, 3)          # shame and grief hang the head: on a face covered with fur that is what is seen first
    if SCULPTED.get() and (plan.get("trunk") or {}).get("part") == "trunk_rabbit": lean = max(lean, -.3)          # it crouches: its head is low already, and bent further it would tear its nape
    if large: plan["heads"][0]["size"] = round(plan["heads"][0]["size"] * CARICATURE, 3)
    neck = plan["heads"][0].get("neck") if len(plan["heads"]) > 1 else (plan.get("rise") or plan["trunk"]).get("neck")
    if neck is not None: neck["pitch"] = round(max(-.9, min(1.1, neck.get("pitch", 0.0) + lean - ph.get("lean", 0.0))), 3); ph["lean"] = lean


def fitted(plan: dict, was: float) -> None:
    """A whole face takes the measure of the body it sits on, by the rule a borrowed head follows: a person's is smaller than
    an animal's, a big body carries a bigger one, and a body that had a small head keeps a smallish one."""
    head = plan["heads"][0]; figure = person(plan); trunk = plan.get("rise") or plan["trunk"]; human = head["part"] == "head_human"
    if figure: k = (1.0 if human else .68) * figure.get("size", 1.0) * figure.get("width", 1.0) ** (1.0 if human else .4)
    else: k = (1.45 if human else 1.0) * min(max(was, .8), 1.1) * min(plan["trunk"].get("size", 1.0) ** .75, 1.35) * trunk.get("width", 1.0) ** .4
    head["size"] = round(head["size"] * k, 3)


def alien_skin(ph: dict, key: str) -> None:
    """A being nobody has seen does not wear a person's skin or a person's hair. A colour that was asked for, and the coat of
    an animal or of a material, stay."""
    from . import forms
    from .phenotype import linear, luma
    colour = forms.forms()[key].get("skin"); plain = donor(HUMAN)["coat"]["forehead"][:3]
    if not colour or hard(ph) or any(abs(a - b) > .1 for a, b in zip(ph["coat"]["forehead"][:3], plain)): return
    for name, row in ph["coat"].items():
        tint(row, linear(colour), .96, luma(ph["coat"]["forehead"][:3]))
        row[3] = 0.0


def form(ph: dict, o: dict) -> tuple[str, str | None]:
    """A whole face of library/forms.json."""
    from . import forms
    need(ph, "head", "change"); was = head_of(ph).get("size", 1.0); forms.wear(ph["plan"], o["value"]); fitted(ph["plan"], was); alien_skin(ph, o["value"]); ph["parts"].pop("beak", None); fresh(ph, "head", "muzzle", "ears", "eyes"); ph["why"]["head"] = []
    if eye := forms.forms()[o["value"]].get("eye"): ph["eye"] = dict(eye)
    return forms.forms()[o["value"]]["looks"].split(":")[0].split(",")[0], None


def face(ph: dict, o: dict) -> tuple[str, str | None]:
    need(ph, "eyes", "change"); ph["plan"]["eyes"].update(FACES[o["value"]])
    return f"A {o['value']} look", None


def head(ph: dict, o: dict) -> tuple[str, str | None]:
    source = o.get("from"); plan = ph["plan"]
    if o.get("on") is False:
        if not HEADLESS: return least(ph, "head", "I cannot build a body without a head yet, so I made it as small as I can.")
        if not plan["heads"]: raise Cannot("It has no head already, and it does not seem to miss it.")
        lost = {"head": plan["heads"][0], "eyes": dict(plan["eyes"]), "plan": {}, **{k: ph["parts"].pop(k) for k in ("horns", "whiskers", "trunk", "tusks") if k in ph["parts"]}, **{k: ph.pop(k) for k in ("hair", "beard") if k in ph}}
        if worn := [w for w in ph.get("worn") or [] if w.get("at") in FACE_WEAR]: lost["worn"] = worn; ph["worn"] = [w for w in ph["worn"] if w not in worn]
        for part in ("head", "eyes", "ears", "muzzle", "beak", "horns", "trunk", "tusks", "mane", "hair", "beard"): ph["why"].pop(part, None)
        for own in ("trunk", "tusks"):
            if OWN[own] in plan: lost["plan"][OWN[own]] = plan.pop(OWN[own])
        ph["state"]["lost_head"] = lost; plan["heads"] = []          # its eyes stay: the chest looks out with them
        return "No head", "Its eyes are on its chest." if plan["eyes"].get("count") else None
    if not plan["heads"]:
        if plan.get("thing") and not source and SCULPTED.get(): raise Cannot("Its face is on its body, so it needs no head.")
        with_head(ph)
        if not source: return "Its head is back", None
    if not source: raise Cannot("It already has a head.")
    d = donor(source); old = (plan["heads"] or [{}])[0]; kind = family(source) if source != "woman" else HUMAN; figure = person(plan); room = plan["trunk"].get("size", 1.0)
    new = rows_from(source, "head")[0]
    if kind == HUMAN: new = {"part": "head_woman" if source == "woman" else "head_human", "size": round((figure.get("size", 1.0) if figure else 1.6 * max(1, room * .8)) * (2.1 if plan.get("thing") else 1), 3), "axes": {}}          # on a ball or a box a head of its own size is a button
    else: new["size"] = round(new["size"] * (1.0 if (new["part"], ph["plan"]["trunk"]["part"]) in HOME else HEADS.get(new["part"], 1.0)) * (figure.get("size", 1.0) * .68 if figure and new["part"] not in HEADS else room ** .75), 3)
    new["owner"] = 0 if source in ALIENS else 1 if ph["second"] is None else old.get("owner", 0)          # the head of a being nobody has seen has no colours of its own: it wears those of the body
    eyes, mine = plan["eyes"], d["plan"]["eyes"]; many = eyes["count"] if eyes["count"] not in {0, 2} else 2
    shaped(plan, [], [new]); plan["eyes"] = {**mine, "count": many}; plan["heads"] = [new, *plan["heads"][1:]]
    if new["part"] == "head_jelly": plan.pop("bell", None)
    elif old.get("part") == "head_jelly": plan["bell"] = {k: old[k] for k in ("part", "size", "feelers") if k in old}                  # its bell is its body: the new head grows on it
    ph["eye"] = {k: v for k, v in d["eye"].items()}
    if kind == HUMAN: from_human(ph)
    ph["parts"].pop("whiskers", None)
    for part in ("trunk", "tusks"):                              # they come and go with the face they grow in
        ph["parts"].pop(part, None); ph["why"].pop(part, None); plan.pop(OWN[part], None)
        if d["parts"].get(part): ph["parts"][part] = dress(ph, d["parts"][part]); ph["why"][part] = list(d["why"].get(part, []))
    if (d["parts"].get("horns") or {}).get("kind") == "rhino": ph["parts"]["horns"] = dress(ph, d["parts"]["horns"])
    if d["parts"].get("whiskers") and not hard(ph): ph["parts"]["whiskers"] = d["parts"]["whiskers"]
    for part in MARKS:
        ph["parts"].pop(part, None)
        if d["parts"].get(part): ph["parts"][part] = dress(ph, copied(d["parts"][part]))
    if d["parts"].get("beak"): ph["parts"]["beak"] = dress(ph, copied(d["parts"]["beak"]))
    if source in ALIENS: pass
    elif ph["second"] is None:
        coat = copied(d["coat"])
        if hard(ph): own = copied(ph["coat"]); lend(ph, own, d["coat"], [r for r in own if r not in {"nose", "lid", "lip", "pad"}]); coat = own
        ph["second"] = {"coat": coat, "cover": ph["cover"] if hard(ph) else d["cover"], "edge": dict(SPREAD)}
    else:                                                       # two skins already: the head takes its own colours inside the nearer one
        skin = ph["second"]["coat"] if new["owner"] else ph["coat"]; bare = {"nose", "lid", "lip"} if hard(ph) else set(); lend(ph, skin, d["coat"], [r for r in HEAD if r not in bare])
        if not hard(ph): ph["head_cover"] = d["cover"]
    ph["why"]["head"], ph["why"]["eyes"] = [], []; fresh(ph, "head", "muzzle", "eyes", "ears")
    if not d["parts"].get("beak"): ph["parts"].pop("beak", None)
    for part in ("ears", "muzzle"): ph["why"].pop(part, None)
    say(ph, "eyes", f"Eyes of {a(called(source))}"); name = called(source); note = None
    if lent("head", source): note = f"I have no sculpted {name} head yet, so I " + ("used the dinosaur head." if new["part"] == "head_dinosaur" else "set a beak into the closest one." if kind in {"avian", "ratite", "penguin"} else f"used the closest one in the colours of {a(name)}.")
    return f"The head of {a(name)}", note


def from_human(ph: dict) -> None:
    from .phenotype import HUMAN_EYE
    ph["eye"] = dict(HUMAN_EYE)


def trunk(ph: dict, o: dict) -> tuple[str, str | None]:
    source, plan = o.get("from"), ph["plan"]
    if o.get("on") is False: return least(ph, "body", "Everything else hangs on its body, so I made it as small as I can.")
    if not source: raise Cannot("It already has a body.")
    if plan.get("thing"): raise Cannot("Its body is a thing with a shape of its own, so the body of an animal has no place there.")
    if source in {HUMAN, "woman"}: return figure(ph, source)
    d = donor(source); new = d["plan"]["trunk"]; old = plan["trunk"]
    if source in OWLS: new = {"part": "trunk_owl", "size": 1.5, "pitch": .45}
    elif plan.get("rise"): new = {**new, "part": f"barrel_{new['part'].split('_', 1)[1] if shared(new['part']) else 'arachnid' if family(source) in {'insect', 'arachnid', 'crustacean'} else 'feline'}", "pitch": 0.0, "arch": 0.0, "neck": {}}; new.pop("chest", None)
    if "owner" in old: new["owner"] = old["owner"]
    ph["parts"].pop("shell", None); ph["why"].pop("shell", None)
    if d["parts"].get("shell"): ph["parts"]["shell"] = dress(ph, d["parts"]["shell"]); ph["why"]["shell"] = list(d["why"].get("shell", []))
    plan["trunk"] = new; lend(ph, ph["second"]["coat"] if old.get("owner") and ph["second"] else ph["coat"], d["coat"], TRUNK); kind = family(source); name = called(source); fresh(ph, "body", "belly", "back", "neck", "mane")
    return f"The body of {a(name)}", f"I have no sculpted {name} body yet, so I used the closest one." if lent("body", source) else None


def figure(ph: dict, source: str) -> tuple[str, str | None]:
    """The body of a person under whatever head is there: trunk, two arms and two legs, dressed."""
    from .clothes import wear as put_on
    from .phenotype import human_coat, packed
    plan, build = ph["plan"], "woman" if source == "woman" else "human"; h = head_of(ph) or {"part": "head_human"}; theirs = born(source); before = measure(ph, "head"); was = person(plan)
    if was and was is plan["trunk"] and not was.get("beast"): was["part"] = was["part"].rsplit("_", 1)[0] + "_" + build; ph["why"]["body"] = []; return "A woman's body" if build == "woman" else "A man's body", None
    skin = copied(ph["second"]["coat"] if ph["second"] and h.get("owner") else ph["coat"]); cover = ph["second"]["cover"] if ph["second"] and h.get("owner") else ph["cover"]; mine = h["part"] in {"head_human", "head_woman"}
    for k in ("trunk", "limbs"): plan[k] = copied(theirs["plan"][k])
    for k in ("ring", "rise", "stand", "tail", "tails", "relief"): plan.pop(k, None)
    plan["back"] = []; ph["parts"].pop("tail", None); ph["parts"].pop("shell", None); ph["material"] = None
    if mine: ph["second"] = None; h["owner"] = 0; h["size"] = 1.0
    else: ph["second"] = {"coat": skin, "cover": cover, "edge": dict(SPREAD)}; h["owner"] = 1; h["size"] = round(min(before, 1.35) * (.60 if h["part"] == "head_bear" else .72), 3); plan["trunk"]["neck"]["length"] = 1.35 if h["part"] == "head_bear" else 1.1
    ph["coat"], ph["cover"] = packed(human_coat()), "skin"; put_on(ph, None); fresh(ph, "all", "body", "belly", "back", "neck", "legs", "feet", "arms", "tail", "coat")
    for part in ("body", "legs", "feet", "arms", "tail", "neck", "belly", "back", "shell"): ph["why"].pop(part, None)
    return "The body of a " + ("woman" if build == "woman" else "person"), None


def least(ph: dict, part: str, why: str) -> tuple[str, str | None]:
    """A part that cannot go becomes as small as it can be."""
    if not there(ph, part): raise Cannot(f"It has no {called_part(part)}, so there is nothing to take away.")
    old = copied(ph["plan"]); text, _ = scale(ph, {"part": part, "by": .1})
    if ph["plan"] == old: raise Cannot(why.replace("I made it", "it is already"))
    return text, why


def whole(ph: dict, o: dict) -> tuple[str, str | None]:
    """Somebody else altogether: an animal, a person, or a mixture of two. Only the place stays."""
    name, source, other = o["from"], people.body_of(o["from"]), o.get("with"); new = born(source, other, o.get("owners")); stay = {k: ph[k] for k in ("scene", "habitat") if k in ph}; ph.clear(); ph.update(new); ph.update(stay)
    names = [("a woman" if s == "woman" else "a person" if s == HUMAN else a(s if people.kin(s) else called(s))) for s in (name, other) if s]; return f"Now it is {names[0]}" if not other else f"Now it is part {names[0].split(' ', 1)[1]}, part {names[1].split(' ', 1)[1]}", None


def legs(ph: dict, o: dict) -> tuple[str, str | None]:
    source, plan = o.get("from"), ph["plan"]
    if o.get("on") is False: return count(ph, {"part": "legs", "n": 0})
    if not source:
        if there(ph, "legs"): raise Cannot("It already has legs.")
        return count(ph, {"part": "legs", "n": 2 if person(plan) else 4})
    name, kind = called(source), family(source) if source != "woman" else HUMAN; d = donor(source); have = pairs(ph); fresh(ph, "legs", "feet")
    if kind == "cephalopod":
        n = 8 if source != "squid" else 10; plan["limbs"] = [l for l in plan["limbs"] if l["role"] == "arm" and l["part"] != "flipper"]; plan["ring"] = {"count": n, "stand": .46, "length": 1.55, "thick": 1.45, "radius": .19, "owner": 0}; plan.pop("stand", None); lend(ph, ph["coat"], d["coat"], LEGS); return f"The arms of {a(name)}, in a ring", None
    own = {"six": 3, "eight": 4}.get(anatomy("human" if source == "woman" else source)["legs"]); have = own or have or (1 if plan["trunk"]["part"] == "trunk_owl" else 2)      # the legs of a spider come eight at a time
    models = [{"part": "hind_human", "length": 1.0, "thick": 1.0, "foot": 1}] if kind == HUMAN else rows_from(source, "legs"); lend(ph, ph["coat"], d["coat"], LEGS)
    if not models or anatomy(source if kind != HUMAN else HUMAN)["legs"] == "none" and shared(models[0]["part"]):
        if not there(ph, "legs"): count(ph, {"part": "legs", "n": 2 if person(plan) else 4})
        return f"Legs in the colours of {a(name)}", f"{a(name).capitalize()} has no legs, so I gave them only its skin."
    stand(ph, have, models, keep=False)
    if plan["trunk"] is person(plan) and not models[0]["part"].endswith(("_human", "_woman")):              # under a person's hips the thighs of an animal start slim, as when such a creature is made
        for l in plan["limbs"]:
            if l["role"] == "leg": l.update(under=True, thick=.62, root=.35)
    shaped(plan, plan["limbs"], [])
    if plan.get("thing") and SCULPTED.get():          # asked for by name, they are not lost under a round thing
        for l in plan["limbs"]:
            if l["role"] == "leg": l.update(length=round(max(l["length"], .8), 3), thick=round(max(l["thick"], .6), 3))
    if there(ph, "legs"): lent_skin(ph, "legs", d)
    return f"The legs of {a(name)}", f"I have no sculpted {name} legs yet, so I used the closest ones." if kind != HUMAN and lent("legs", source) else None


def tail(ph: dict, o: dict) -> tuple[str, str | None]:
    plan, source = ph["plan"], o.get("from")
    if o.get("on") is False:
        if not plan.get("tail") and not ph["parts"].get("tail"): raise Cannot("It has no tail, so there is nothing to take away.")
        plan.pop("tail", None); ph["parts"].pop("tail", None); ph["why"].pop("tail", None); fresh(ph, "tail"); return "No tail", None
    if not source:
        if plan.get("tail") or ph["parts"].get("tail"): raise Cannot("It already has a tail.")
        mine = _native(plan["trunk"]["part"]); plan["tail"] = next(iter(rows_from(mine, "tail")), None) if mine and not shared(plan["trunk"]["part"]) else None; kind = plan["trunk"]["part"].split("_", 1)[1]
        plan["tail"] = plan["tail"] or {"part": f"tail_{kind}" if kind in {"canine", "feline", "bear", "ungulate", "equine"} else "tail_feline", "length": 1.0, "thick": 1.0, "lift": .3}; return "A tail", None
    given = rows_from(source, "tail") if source not in {HUMAN, "woman"} and (source not in library() or there(_born(source, None, ()), "tail")) else []          # apes and the koala have none, whatever body they are built on
    if not given or anatomy(source)["tail"] == "none" and shared(given[0]["part"]):
        if there(ph, "tail") and source in library(): raise Cannot(f"{a(called(source)).capitalize()} has no tail, so there is none to give.")
        if not there(ph, "tail"): plan["tail"] = {"part": "tail_feline", "length": .45, "thick": 1.0, "lift": .3}
        lend(ph, ph["coat"], donor(source)["coat"], ("tail",) if source in {HUMAN, "woman"} else ()); return "A small tail", f"{a(called(source)).capitalize()} has no tail, so I made a small plain one."
    d = donor(source); plan["tail"] = given[0]; ph["parts"].pop("tail", None); its = not shared(given[0]["part"]); fresh(ph, "tail"); ph["why"]["tail"] = []; fin = anatomy(source)["tail"]
    if fin in {"fish", "flukes"} and SCULPTED.get() and there(ph, "legs"):          # on a body with legs the end of a fish is a stump: it gets the length of a tail, and the fin at its end
        plan["tail"] = {"part": "tail_feline", "length": 1.0, "thick": 2.6, "lift": .25, "fin": {"flukes": "flukes"}.get(fin) or given[0].get("fin") or ("shark" if "shark" in source or "hammerhead" in source else "fork"), "fan": .7}; its = True
    if fin in {"fish", "flukes"} and not its: plan["tail"].update(fin=fin, thick=2.6, length=1.0, lift=.45)
    if SCULPTED.get() and person(plan) is plan["trunk"]:          # a cat's own tail was wider than the hips of a girl
        T = plan["tail"]; T.update(thick=round(T.get("thick", 1.0) * (.42 if its else .7), 3), length=round(T.get("length", 1.0) * (.45 if "rabbit" in T["part"] else .8 if its else 1.0), 3))
    if family(source) in {"avian", "ratite"} and not its and not d["parts"].get("tail"): plan["tail"].update(part="tail_canine", length=round(min(max(.8, .62 * library()[source]["axes"].get("tail_length", 1)), 2.2), 3), thick=1.5, lift=.5)      # a fan or a train of feathers
    if d["parts"].get("tail"): ph["parts"]["tail"] = dress(ph, d["parts"]["tail"])
    lend(ph, ph["coat"], d["coat"], TAIL); lent_skin(ph, "tail", d); name = called(source)
    return f"The tail of {a(name)}", f"I have no sculpted {name} tail yet, so I used the closest one." if lent("tail", source) else None


def coat(ph: dict, o: dict) -> tuple[str, str | None]:
    source = o.get("from")
    if o.get("on") is False:
        if ph["cover"] in {"skin", "wet"} and not ph["material"]: raise Cannot("Its skin is already bare.")
        cover(ph, {"value": "skin"}); return "Bare skin", None
    if not source: raise Cannot("It already has a coat.")
    d = donor(source); ph.pop("looks", None); ph["cover"], ph["material"] = d["cover"], None; ph["plan"].pop("relief", None)
    for r, row in d["coat"].items():
        if r not in {"nose", "lid", "lip", "pad"}: ph["coat"][r] = row
    ph["pattern"], ph["ink"] = d["pattern"], d["ink"]; ph["why"]["coat"] = []
    return f"The coat of {a(called(source))}", None


# --- parts that are there or not -----------------------------------------------------------------------------------

BROAD = {k for k, v in having("wings").items() if v == "broad"}                                                   # insects whose wings are wide sails


def wings(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import linear
    parts, source, kind = ph["parts"], o.get("from"), o.get("kind")
    if source in {HUMAN, "woman"} and o.get("on") is not False: text, _ = wings(ph, {k: v for k, v in o.items() if k != "from"}); return text, "A human has no wings, so I made some that suit it."          # "make him an angel": nobody can lend the wings of a person
    if o.get("on") is False:
        ph.pop("flies", None)          # without them it stands on the ground
        if parts.pop("wings", None) is None: return plucked(ph)
        ph["why"].pop("wings", None); return "No wings", None
    if source and family(source) == "insect": kind = "insect"
    elif source in LEATHER: kind = "bat"
    elif source and family(source) in {*FLIERS, "ratite", "penguin"}: kind = "feathered"
    bare = SCULPTED.get() and not source and not parts.get("wings") and person(ph["plan"]) and ph["cover"] == "skin"          # nobody has wings of human skin: without another word they are white feathers
    if bare and not kind: kind = "feathered"
    if kind not in {"feathered", "bat", "insect"}: kind = "bat" if ph["cover"] in {"scales", "skin", "wet", "chitin"} else "feathered"
    old, lends = parts.get("wings"), not source or source in library() and (family(source) in {*FLIERS, "ratite", "penguin"} or source in LEATHER)
    if old and old["kind"] == kind and not source: raise Cannot("It already has wings.")
    skin = ph["second"]["coat"] if ph["second"] and (ph["plan"].get("rise") or ph["plan"]["trunk"].get("owner")) else ph["coat"]
    main = donor(source)["coat"]["saddle"][:3] if source and source in library() else old["main"] if old else [round(x * .8, 5) for x in linear("5a4634")] if kind == "bat" and ph["cover"] in {"fur", "wool"} else skin["saddle"][:3]
    if bare and kind == "feathered": main = [.80, .79, .76]
    parts["wings"] = {"kind": kind, "scale": old["scale"] if old else 1.0, "main": list(main), "tip": [x * (.8 if bare and kind == "feathered" else .35) for x in main], "spread": 1, "pairs": old["pairs"] if old else 1, **({"shape": "broad"} if source in BROAD else {})}
    if not source or substance(ph) not in {"energy", "smoke", "slime"}: dress(ph, parts["wings"])                               # fire has no wings to lend: those of a butterfly keep its colours
    ph["why"]["wings"] = []
    return (f"The wings of {a(called(source))}" if source else f"{kind.capitalize()} wings") + ", joined above the shoulder blades" if lends else f"{kind.capitalize()} wings", None if lends else f"{a(called(source)).capitalize()} has no wings, so I made {'feathered' if kind == 'feathered' else kind} ones in its colours."


FLY = [{"do": "fly"}]
def takes_off(ph: dict) -> list[dict]:
    """The orders that bring this creature into the air: wings first, when it has none. They are an order of their own, so that it keeps them when it lands."""
    if "machine" in ph["plan"]: return machines.lifts(ph)
    return FLY if there(ph, "wings") else [{"do": "wings"}, *FLY]


def fly(ph: dict, o: dict) -> tuple[str, str | None]:
    """In the air, or on the ground again. Wings that lie folded along the body are opened: closed ones carry nobody."""
    if o.get("on") is False:
        if not ph.pop("flies", None): raise Cannot("It stands on the ground already.")
        return LANDED, None
    if ph.get("flies"): raise Cannot("It flies already.")
    if not there(ph, "wings"): wings(ph, {"do": "wings"})
    w = ph["parts"]["wings"]
    if w.get("shape") in {"resting", "folded"}: ph["parts"]["wings"] = {**{k: v for k, v in w.items() if k in {"kind", "scale", "main", "tip", "pairs", "material", "gloss"}}, "spread": 1}
    ph["flies"] = True; return "It flies", None


LANDED = "It stands on the ground again"


def plucked(ph: dict) -> tuple[str, str | None]:
    """An owl's folded wings are sculpted into its body. Without wings it needs the body of another animal, in its own feathers."""
    if ph["plan"]["trunk"]["part"] != "trunk_owl": raise Cannot("It has no wings, so there is nothing to take away.")
    old = ph["plan"]["trunk"]; ph["plan"]["trunk"] = {"part": "trunk_canine", "length": .62, "width": round(1.2 * old.get("width", 1.0), 3), "depth": 1.05, "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": .62, "neck": {"length": .7, "girth": 1.1, "pitch": .3}, **({"owner": old["owner"]} if "owner" in old else {})}
    ph["why"].pop("wings", None); return "No wings", "Its wings were part of its body, so it got a plain round one in the same feathers."


RHINO = {k for k, v in having("horns").items() if v == "rhino"}


def horns(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import linear
    parts, source, kind = ph["parts"], o.get("from"), o.get("kind")
    if o.get("on") is False:
        if parts.pop("horns", None) is None: raise Cannot("It has no horns, so there is nothing to take away.")
        ph["why"].pop("horns", None); return "No horns", None
    if source in library() and not donor(source)["parts"].get("horns") and donor(source)["parts"].get("feelers"): return mark("feelers")(ph, {"from": source})          # what an insect wears on its head
    lent = {"kind": "rhino", "scale": 1.0, "main": linear("6d655a"), "tip": linear("8d8474"), "gloss": .2} if source in RHINO else donor(source)["parts"].get("horns") if source in library() else None
    if kind == "rhino" and not lent: lent = {"kind": "rhino", "scale": 1.0, "main": linear("6d655a"), "tip": linear("8d8474"), "gloss": .2}
    none = source and not lent
    old = parts.get("horns"); style = {"straight": "straight_long", "branching": "antlers"}.get(kind, kind or "curved"); brown = linear("6a4a30" if style == "antlers" else "4a3c30")
    if old and not lent and (not kind or old["kind"] == style): raise Cannot("It already has horns.")
    parts["horns"] = lent or {"kind": style, "scale": CROWN if style == "crown" else old["scale"] if old and old["kind"] != "crown" else 1.0, "main": brown, "tip": linear("d8c8a8") if style == "antlers" else [x * .5 for x in brown], "gloss": .3}; dress(ph, parts["horns"]); ph["why"]["horns"] = []
    return {"antlers": "Antlers", "palmate": "Antlers", "crown": "A crown of spikes", "rhino": "Horns on its nose"}.get(parts["horns"]["kind"], "Horns") + (f" of {a(called(source))}" if source and not none else ""), f"{a(called(source)).capitalize()} has no horns, so I made plain curved ones." if none else None


COVERING = {k for k, row in measures("marks").items() if row["covers"] > .5}          # patterns that hide most of the skin
PEOPLE = {"head_human", "head_woman"}
CROWN = 1.8                          # the size at which its spikes stand clear of fur and ears
GREAT = having("ears")                                                          # ears with a shape of their own


def ears(ph: dict, o: dict) -> tuple[str, str | None]:
    """Ears sit on any head. A head that is sculpted with other ears, or without, gets ears that grow out of its own skin (`kind`, `scale`)."""
    h = ph["plan"]["heads"][0]; earless = not there(ph, "ears"); source = o.get("from"); own = h["part"] in SCULPTED_EARS and not h.get("beak")
    if o.get("on") is False:
        if earless and h.get("part") not in {"head_human", "head_woman"}: raise Cannot("It has no outer ears, so there is nothing to take away.")
        h["ears"] = 0; ph["why"].pop("ears", None); fresh(ph, "ears"); return "No outer ears", None
    if not source:
        if not earless: raise Cannot("It already has ears.")
        h.pop("ears", None); ph["why"]["ears"] = []
        if not own and SCULPTED.get(): h["ears"] = {"kind": "round", "scale": .9}; return "Outer ears", None
        if not own: h["ears"] = {"kind": "elephant", "scale": .4}; return "Outer ears", "I made broad flat ears, the only kind this head can carry so far."
        return "Outer ears", None
    d = donor(source); other = d["plan"]["heads"][0]; lends = source in {HUMAN, "woman"} or family(source) in EARS; h.pop("ears", None); fresh(ph, "ears"); h.setdefault("axes", {}); note = None if lends else f"{a(called(source)).capitalize()} has no outer ears, so I made round ones in its colours."
    if source in GREAT: h["ears"] = {"kind": GREAT[source], "scale": 1.0}; h["axes"].update(ear_length=0.0, ear_width=0.0)
    elif SCULPTED.get() and h["part"].startswith(("head_human", "head_woman")) and source not in {HUMAN, "woman"}: h["ears"] = {"kind": ear_shape(source), "scale": round(.95 * ear_size(source) ** .5, 3)}          # a cat's stand up through the hair
    elif SCULPTED.get() and not own and source not in {HUMAN, "woman"}: h["ears"] = {"kind": ear_shape(source), "scale": round(1.1 * ear_size(source) ** .5, 3)}          # a frog with the ears of a rabbit
    elif not own or not lends or source in {HUMAN, "woman"}: h["ears"] = {"kind": "elephant", "scale": round(.24 * ear_size(source), 3), "shape": ear_shape(source)}; note = f"I made broad flat ears in the colours of {a(called(source))}, the only kind this head can carry so far."
    else:
        from .bodyplan import MEASURED, ratio
        theirs = ratio(library()[source], h["part"].split("_", 1)[1]) if h["part"].split("_", 1)[1] in MEASURED and source in library() else {}
        for k, lo, hi in (("ear_length", -.6, 2.2), ("ear_width", -.45, 1.3)): h["axes"][k] = round(min(max(theirs[k] - 1, lo), hi), 3) if k in theirs else (other.get("axes") or {}).get(k, 0.0)
    for rows in skins(ph): lend(ph, rows, d["coat"], PAINTED["ears"])
    ph["why"]["ears"] = []; return f"The ears of {a(called(source))}" if lends else "Round ears", note


SCULPTED_EARS = {"head_canine", "head_feline", "head_bear", "head_ungulate", "head_equine"}                                          # heads whose own ears can take another size


def ear_shape(source: str) -> str:
    """The outline of an animal's ear, from its family and its measured length. The assembler draws it as soon as it knows more than the flat one."""
    if source in {HUMAN, "woman"}: return "round"
    kind, long = family(source), library()[source]["axes"].get("ear_length", 1.0) if source in library() else 1.0
    return "long" if isinstance(long, (int, float)) and long >= 1.5 else "pointed" if kind in {"canine", "feline", "ungulate", "equine", "bovine", "hyena"} else "round"


def ear_size(source: str) -> float:
    long = library()[source]["axes"].get("ear_length", 1.0) if source in library() else .8; return round(min(max(float(long) if isinstance(long, (int, float)) else 1.0, .6), 1.8), 2)


# --- parts of a part: they can be borrowed, but not always taken away ---------------------------------------------

STAYS = {"muzzle": "A face needs a mouth, so I made it as small as I can.", "neck": "Its head sits on its neck, so I made it as short as I can.", "body": "Everything else hangs on its body, so I made it as small as I can.", "belly": "The belly is part of the body, so I made it as flat as I can.", "feet": "It stands on its feet, so I made them as small as I can."}


CARRIED = {row.get("kind") or row["body"]: tuple(row["neck"]) for book in ("dinosaurs", "birds") for row in measures(book).values() if "neck" in row}          # animals with a very long neck of their own
NECKS = {k: tuple(v) for k, v in families("neck").items()}                                    # how long and how thick the sculpted trunks carry their necks


NECKLESS, STUB = {"trunk_owl", "trunk_arachnid", "trunk_penguin"}, "Its head sits right on its body, so there is little neck to stretch."


def snout(ph: dict, scale: float) -> None:
    DO["trunk"](ph, {"do": "trunk", "kind": "snout"}); row = ph["parts"].get("trunk")
    if not row: raise Cannot("The mouth and nose of this face are sculpted in one piece, so I left them as they are.")
    row["scale"] = scale


PERSON_NECK = (.62, 1.0)                                                                       # a person's neck is shorter than a dog's: stretched to the same length it has further to go


FINNED = {"fish", "goldfish", "angler", "dolphin", "eel", "puffer", "ray", "seahorse", "shark", "squid", "jelly"}


def form_names() -> set[str]:
    from . import forms
    return set(forms.forms())


def neck_entries() -> dict[str, dict]:
    from . import library as L
    return L.load()["necks"]


def neck_shape(ph: dict, kind: str) -> tuple[str, str | None]:
    """One neck of library/necks.json: its length and girth on whatever trunk this is, its bend and its lean. The colours stay."""
    entry = neck_entries().get(kind); plan = ph["plan"]
    if not entry: raise Cannot("I know no neck of that shape.")
    trunk = plan.get("rise") or plan["trunk"]; kin = trunk["part"].split("_", 1)[1]; own = CARRIED.get(kin) or NECKS.get(kin, PERSON_NECK if kin in {"human", "woman"} else (1.0, 1.0)); shape = entry["shape"]
    if kin in FINNED: shape = {"long": min(shape["long"], 1.8), "thick": min(max(shape["thick"], .85), 1.0), "curve": 0, "lean": 0, **({"slim": 20} if shape["long"] > 1 else {})}                  # a swimmer has no neck of its own: one that is added stays a gentle one, drawn in between head and body
    person_ = own is PERSON_NECK; long = shape["long"] ** 1.35 if person_ and shape["long"] > 1 else shape["long"]          # a person's neck is so short that a tall one needs far more: a giraffe's is three heads long
    trunk.setdefault("neck", {}).update(length=round(min(max(long / own[0], .3), 8.2 if person_ else 4.4 if kin == "bear" and SCULPTED.get() else 3.0), 3), girth=round(min(max(shape["thick"] / own[1] * (.8 if kin == "bear" and shape["long"] > 2 and SCULPTED.get() else 1), .4), 1.9), 3), curve=shape["curve"], lean=shape["lean"])
    for k in ("aim", "slim"): trunk["neck"].pop(k, None)
    if kin in CARRIED and shape["long"] > 1.5: trunk["neck"].update(length=round(max(1.1, min(1.3, long / own[0])), 3), girth=1.0, curve=0, lean=0); shape = {}          # a neck that is long by nature keeps the way it is carried and only grows a little
    if "slim" in shape: trunk["neck"]["slim"] = shape["slim"]
    if "aim" in shape and own is not PERSON_NECK: trunk["neck"]["aim"] = shape["aim"]
    fresh(ph, "neck"); ph["why"]["neck"] = []; return entry["looks"].split(",")[0], None


def neck_coat(ph: dict, d: dict) -> None:
    """A borrowed neck wears its own animal's colours and pattern from end to end; the rest of the creature keeps its own."""
    rows = {r: list(ph["coat"][r]) for r in PAINTED["neck"]}; lend(ph, rows, d["coat"], rows); own = look(ph, "neck"); own["coat"] = rows
    if not hard(ph) and (d["pattern"] or ph["pattern"]): own.update(pattern=d["pattern"], ink=copied(d.get("ink")))


def borrow(part: str):
    """Colours, and where the kit allows it the shape, of a part that belongs to a larger one."""
    def do(ph: dict, o: dict) -> tuple[str, str | None]:
        if part == "neck" and o.get("kind"): return neck_shape(ph, o["kind"])
        source, plan, h = o.get("from"), ph["plan"], head_of(ph)
        if o.get("on") is False: return least(ph, part, STAYS[part])
        if not source: raise Cannot(f"It already has a {part}.")
        d = donor(source); name = called(source); other = d["plan"]["heads"][0]
        if part == "muzzle":
            from .special import NOSES
            if source in NOSES and NOSES[source] != "bill": return DO["trunk"](ph, o)
            if other.get("beak"): return beak(ph, o)
            from .bodyplan import FEATURES
            if source in {HUMAN, "woman"}: h.pop("beak", None); ph["parts"].pop("beak", None); h.setdefault("axes", {}).update(muzzle_length=-.8, muzzle_width=-.2); lend(ph, skins(ph)[-1 if h.get("owner") else 0], d["coat"], PAINTED["muzzle"]); ph["why"]["muzzle"] = []; return "A flat face with a person's mouth", "I made its face as flat as I can, because a sculpted human mouth does not fit this head."
            if h["part"] in {*WHOLE_HEADS, "head_human", "head_woman", "head_arachnid"}: snout(ph, .6); ph["why"]["muzzle"] = []; return f"A snout like that of {a(name)}", f"I grew a snout on its own face, because the sculpted mouth of {a(name)} does not fit there."
            h.pop("beak", None); ph["parts"].pop("beak", None); long, broad, _ = FEATURES.get(family(source), {}).get("head", (.6, .5, 0)); shape = other.get("axes") or {"muzzle_length": round((long - .6) * 1.75, 3), "muzzle_width": round(broad - .5, 3)}
            for k in ("muzzle_length", "muzzle_width"): h["axes"][k] = shape.get(k, 0.0)
        if part == "neck":
            mine = (plan.get("rise") or plan["trunk"]).setdefault("neck", {}); theirs = d["plan"]["trunk"].get("neck") or {}
            own, new = (NECKS.get(t["part"].split("_", 1)[1], (1.0, 1.0)) for t in (plan.get("rise") or plan["trunk"], d["plan"]["trunk"])); long = 1.7 if family(source) == "ratite" else 1.3 if family(source) == "avian" else 1.0
            for k, i, lo, hi, more in (("length", 0, .45, 3.0, long), ("girth", 1, .6, 1.9, 1.0)): mine[k] = round(min(max(theirs.get(k, 1.0) * new[i] / own[i] * more, lo), hi), 3)      # measured against the neck this trunk is sculpted with
        fresh(ph, part)
        if part != "neck":
            for rows in rows_of(ph, part): lend(ph, rows, d["coat"], PAINTED[part])
        lent_skin(ph, part, d)
        if part == "neck" and (kind := next((k for k, e in neck_entries().items() if source in e["animals"]), None)): neck_shape(ph, kind)      # the neck this animal is known for, whatever trunk it was measured on
        if part == "neck": neck_coat(ph, d)
        ph["why"][part] = []; return f"The {part} of {a(name)}", STUB if part == "neck" and mine["length"] > 1.2 and plan["trunk"]["part"] in NECKLESS and not plan.get("rise") else None
    return do


def feet(ph: dict, o: dict) -> tuple[str, str | None]:
    if o.get("on") is False: return least(ph, "feet", STAYS["feet"])
    if not o.get("from"):
        if there(ph, "feet"): raise Cannot("It already has feet.")
        if SCULPTED.get() and (ph["plan"].get("ring") or "octopus" in ph["plan"]["trunk"]["part"]): raise Cannot("It stands on its arms, so it needs no feet.")
        if SCULPTED.get() and "snail" in ph["plan"]["trunk"]["part"]: raise Cannot("It glides on the only foot it has.")
        return count(ph, {"part": "legs", "n": 2 if person(ph["plan"]) else 4})
    above = [list(r) if (r := (at or {}).get("leg_upper")) else None for at in (ph["coat"], (ph.get("second") or {}).get("coat"))]; text, note = legs(ph, o)
    if SCULPTED.get():          # only the feet are somebody else's: a black cat keeps black thighs
        for at, row in zip((ph["coat"], (ph.get("second") or {}).get("coat")), above):
            if at and row: at["leg_upper"] = row
    return text, note or "Feet grow with their legs, so it got both."


def eyes(ph: dict, o: dict) -> tuple[str, str | None]:
    source, plan = o.get("from"), ph["plan"]
    if o.get("on") is False: return count(ph, {"part": "eyes", "n": 0})
    if not source:
        if plan["eyes"]["count"]: raise Cannot("It already has eyes.")
        return count(ph, {"part": "eyes", "n": 2})
    d = donor(source); size = plan["eyes"].get("size", 1.0); plan["eyes"]["count"] = plan["eyes"]["count"] or 2
    mine = {k: ph["eye"][k] for k in ("size", "white") if k in ph["eye"]}; ph["eye"] = {**{k: v for k, v in d["eye"].items() if k in {"iris", "pupil"}}, **mine}; plan["eyes"]["size"] = max(size, min(2.1, d["plan"]["eyes"].get("size", 1.0)))
    fresh(ph, "eyes"); ph["why"]["eyes"] = []; return f"The eyes of {a(called(source))}", None


def beak(ph: dict, o: dict) -> tuple[str, str | None]:
    h, source = ph["plan"]["heads"][0], o.get("from")
    if o.get("on") is False:
        if h["part"] == "head_owl": plan = ph["plan"]; h.update(part="head_feline", size=1.0, axes={"muzzle_length": -.3, "muzzle_width": 0.0, "cheek_width": 0.0, "ear_length": 0.0, "ear_width": 0.0}, ears=0); ph["why"].pop("beak", None); return "No beak", "The beak was part of its face, so I made a new round face in the same feathers."
        if SCULPTED.get() and not h.get("beak") and there(ph, "beak"): DO["trunk"](ph, {"on": False}); return "No beak", None          # a flat bill
        need(ph, "beak", "remove"); h.pop("beak"); h["axes"]["muzzle_length"] = 0.0; ph["parts"].pop("beak", None); ph["why"].pop("beak", None); return "No beak", None
    if h.get("part") == "head_owl" and not source: raise Cannot("It already has a beak.")
    lent = donor(source)["plan"]["heads"][0].get("beak") if source and source not in {HUMAN, "woman"} else None
    if there(ph, "beak") and not lent: raise Cannot("It already has a beak.")
    own = (measures("birds").get(source) or {}).get("beak") if SCULPTED.get() else None; low = {"low": 1} if SCULPTED.get() else {}          # its size, how far it is hooked, how thick and how long; low: it sits below the eyes
    h["beak"] = lent or {**(own or {"size": .09, "hook": 1.0, "depth": 1.05}), **low}; h.setdefault("axes", {}).update(muzzle_length=min(h.get("axes", {}).get("muzzle_length", 0.0), -.25) if low else -1.0); fresh(ph, "muzzle")
    for k in ("beak", "whiskers"): ph["parts"].pop(k, None)
    if own: horn = donor(source)["coat"]["nose"][:3]; ph["parts"]["beak"] = {"kind": "beak", "scale": 1.0, "main": horn, "tip": [round(x * .5, 5) for x in horn]}          # in the colours of that bird
    ph["why"]["beak"] = []; return "A beak" + (f" of {a(called(source))}" if lent or own else ", hooked at the tip"), f"{a(called(source)).capitalize()} has no beak, so I made a hooked one." if source and not lent and not own and donor(source)["plan"]["heads"][0]["part"] != "head_owl" else None          # an owl has one, as a part of its face


PADDLES = {"flipper", "leg_sealfore", "leg_sealionfore"}


def paddles(source: str) -> list[dict]:
    """The flippers this animal has for front legs, when it has any."""
    return [copied(l) for l in donor(source)["plan"].get("limbs") or [] if l["part"] in PADDLES] if source in library() else []


def fin(ph: dict, o: dict) -> tuple[str, str | None]:
    plan, source, flippers = ph["plan"], o.get("from"), [l for l in ph["plan"]["limbs"] if l["part"] == "flipper"]
    if o.get("on") is False:
        need(ph, "fin", "remove"); plan["back"] = [b for b in plan.get("back") or [] if b["kind"] != "sail"]; plan.pop("fins", None); (plan.get("tail") or {}).pop("fin", None); ph["parts"].pop("fin", None)
        plan["limbs"] = [l for l in plan["limbs"] if l["part"] != "flipper"]; ph["why"].pop("fin", None); return "No fins", None
    if o.get("kind") == "dorsal":
        if any(b.get("shape") == "dorsal" for b in plan.get("back") or []): raise Cannot("It already has that fin.")
        plan["back"] = [*[b for b in plan.get("back") or [] if b["kind"] != "sail"], {"kind": "sail", "shape": "dorsal", "from": .30, "to": .68, "size": .36}]; ph["why"]["fin"] = []; return "One tall fin on its back", None
    if not source:
        if fins(ph): raise Cannot("It already has fins.")
        plan["back"] = [*(plan.get("back") or []), {"kind": "sail", "from": .15, "to": .70, "size": .26}]; ph["why"]["fin"] = []; return "A fin along its back", None
    lent = donor(source)["plan"] if source not in {HUMAN, "woman"} else {}; walks = any(l["role"] == "leg" for l in plan["limbs"]); rows = copied(lent.get("fins") or []); flat = [copied(l) for l in lent.get("limbs") or [] if l["part"] in PADDLES]
    if walks and flat and not rows and SCULPTED.get():          # the flippers of a seal take the place of the front legs
        fore = [l for l in flat if l["at"] > .5][:1]; ph["why"]["fin"] = []; plan["limbs"] = [*({**{k: v for k, v in fore[0].items() if k not in {"haul", "owner"}}, "at": l["at"], "role": "leg", "foot": 2.3} if l["role"] == "leg" and l["at"] > .5 and fore else l for l in plan["limbs"])]; return f"The flippers of {a(called(source))}", None
    if walks: rows, flat = [f for f in rows if f["kind"] not in {"pectoral", "pelvic"}] or rows, []          # legs stand where the side fins would be
    end = {k: v for k, v in (lent.get("tail") or {}).items() if k in {"fin", "fan"}}; ph["why"]["fin"] = []
    if not rows and not end and SCULPTED.get() and "fins" in lent: rows = [{"kind": "dorsal", "from": .36, "to": .62, "size": .22, "shape": "shark"}]          # its own fins are one piece with its body: the famous one is made again
    if not rows and not flat and not end.get("fin"):
        if not fins(ph): fin(ph, {})
        return "A fin along its back", f"{a(called(source)).capitalize()} has no fins, so I made a plain one."
    plan["back"] = [b for b in plan.get("back") or [] if b["kind"] != "sail"]; plan["fins"] = rows
    if flat: plan["limbs"] = [l for l in plan["limbs"] if l["part"] != "flipper"] + flat
    elif flippers and any(f["kind"] == "pectoral" for f in rows): plan["limbs"] = [l for l in plan["limbs"] if l["part"] != "flipper"]
    if end.get("fin") and (plan.get("tail") or {}).get("fin"): plan["tail"].update(end)
    elif end.get("fin") and not rows and not flat: (plan.get("tail") or tail(ph, {"from": source}) and plan["tail"]).update(end)
    return f"The fins of {a(called(source))}", None


def back(ph: dict, o: dict) -> tuple[str, str | None]:
    plan = ph["plan"]; rough = [b for b in plan.get("back") or [] if b["kind"] != "sail"]
    if o.get("from"):                                                 # its colours, and whatever stands on its back: quills, a hump, plates
        text, note = borrow("back")(ph, o); d = donor(o["from"]); theirs = d["plan"].get("back") or []; shell = d["parts"].get("shell")
        if theirs: plan["back"] = [*[b for b in sails(ph) if not any(t["kind"] == "sail" for t in theirs)], *copied(theirs)]
        if shell: ph["parts"]["shell"] = dress(ph, copied(shell)); ph["why"]["shell"] = []
        return text, note
    if o.get("on") is False:
        if not rough: raise Cannot("Its back is already smooth.")
        plan["back"] = sails(ph); return "A smooth back", None
    if o.get("kind") == "sail":
        if sails(ph): raise Cannot("It already has a sail on its back.")
        plan["back"] = [*rough, {"kind": "sail", "from": .15, "to": .70, "size": .26}]; plan["fins"] = [f for f in plan.get("fins") or [] if f["kind"] != "dorsal"]
        if not plan["fins"]: plan.pop("fins")
        return "A tall sail along its back", None
    kind = "plate" if o.get("kind") == "plate" else "spine"
    if any(b["kind"] == kind for b in rough): raise Cannot(f"It already has {kind}s along its back.")
    plan["back"] = [*sails(ph), {"kind": "spine", "from": 0.0, "to": .88, "count": 18, "size": .14} if kind == "spine" else {"kind": "plate", "from": 0.0, "to": .85, "count": 13, "size": .085}]
    return "Spines along its back" if kind == "spine" else "Plates along its back", None


def mane(ph: dict, o: dict) -> tuple[str, str | None]:
    source = o.get("from")
    if o.get("on") is False:
        need(ph, "mane", "remove")
        for rows in skins(ph):
            for r in ("ruff", "nape", "throat"): rows[r][3] = round(min(rows[r][3], max(.004, rows["flank"][3] * .6)), 5)
        ph["why"].pop("mane", None); return "No mane", None
    if not source and max(c["ruff"][3] for c in skins(ph)) >= .15: raise Cannot("It already has a mane.")
    d = donor(source) if source and source not in {HUMAN, "woman"} else None
    for rows in skins(ph):
        for r, length in (("nape", .17),) if head_of(ph).get("part") in PEOPLE else (("ruff", .15), ("nape", .17), ("throat", .15)):
            if d: lend(ph, rows, d["coat"], [r])
            rows[r][3] = max(rows[r][3], length)
            if not d and not rows[r][7]: rows[r][7] = .3
    fresh(ph, "mane", "neck"); ph["why"]["mane"] = []
    if ph["cover"] not in {"fur", "feathers"}: look(ph, "mane")["material"] = "fur"
    return "A mane" + (f" like that of {a(called(source))}" if source else ""), None


def arms(ph: dict, o: dict) -> tuple[str, str | None]:
    done = count(ph, {"part": "arms", "n": 0 if o.get("on") is False else 2}, o.get("from")); T = ph["plan"]["trunk"]
    if SCULPTED.get() and T["part"].startswith("trunk_") and T.get("pitch", 0) < .3 and any(l["role"] == "leg" for l in ph["plan"]["limbs"]):          # on four legs its head is in the way: the pincers reach out to the sides, low before the chest
        for l in ph["plan"]["limbs"]:
            if l["part"] == "arm_pincer" and "turn" in l and "trunk_crab" != T["part"]: l.update(turn=[74, 52, 24, -2, -8], rise=[-14, 6, 14, 10, 6], length=round(l["length"] * 1.12, 3))
    if SCULPTED.get() and o.get("on") is not False and o.get("from") in {HUMAN, "woman"} and not person(ph["plan"]) and not ph["plan"].get("ring") and not ph["plan"].get("thing"):          # the arms of a person on a horse are bare, not a horse's
        d = donor(o["from"])
        for rows in rows_of(ph, "arms"): lend(ph, rows, d["coat"], PAINTED["arms"])
        lent_skin(ph, "arms", d)
    return done


# --- how many ------------------------------------------------------------------------------------------------------

def pairs(ph: dict) -> int | None:
    n = sum(1 for l in ph["plan"]["limbs"] if l["role"] == "leg"); return n or None


def stand(ph: dict, n: int, models: list[dict], keep: bool = True) -> None:
    """n pairs of legs spread evenly under the trunk, each a copy of the nearest of `models`, which go from front to back. The trunk changes only
    when it has to be carried differently: upright on two legs, level on more. The trunk of a person is upright already: reared once more it would
    fall over backwards, with its tail in front and its arms behind."""
    plan = ph["plan"]; T = plan["trunk"]; neck = T.get("neck") or {}
    if n > 1 and T is person(plan):                             # a person on many legs: the same trunk rises from a body long enough to carry them
        figure = {**T, "size": 1.42, "seat": [-.03, .03], "arms": {"drop": .42, "bend": .35}, "owner": T.get("owner", 0)}; plan["rise"] = figure; plan["trunk"] = {"part": "barrel_equine", "length": 1.0, "width": 1.0, "depth": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {}}
        for l in plan["limbs"]:
            if l.get("on") == "bust": l["on"] = "rise"                  # arms it already had ride with it, not with the legs
        if plan.get("thing"): figure.update(size=1.0, seat=[-.05, -.09]); plan["trunk"].update(length=.42, width=1.05, depth=.8)          # it rides on a short low body, which only carries the legs
        head_of(ph)["size"] = round(head_of(ph).get("size", 1.0) * 1.42, 3)
    elif n > 1 and T.get("pitch", 0) > .3 and T["part"] != "trunk_owl": T["pitch"] = 0.0; neck.update(pitch=0.0)
    elif n == 1 and T.get("pitch", 0) < .3 and T["part"].startswith("trunk_") and T["part"] not in {"trunk_owl", "trunk_human", "trunk_woman"}: T["pitch"] = .35 if ph["parts"].get("wings") else .75; neck.update(pitch=round(neck.get("pitch", 0) - .25, 3))
    old = [l for l in plan["limbs"] if l["role"] == "leg"]; others = [l for l in plan["limbs"] if l["role"] != "leg" and l["part"] != "flipper"]; rows = []
    splay = min(.55, round(.09 * (2 * n - 4), 3)) if n > 2 else 0.0
    for i in range(n):
        at = (.42 if plan["trunk"]["part"] == "trunk_owl" or ph["parts"].get("wings") else 0.0) if n == 1 else 1 - i / (n - 1)
        if n > 1 and any(l["role"] == "arm" and l.get("on") != "rise" for l in others): at *= .86        # free arms keep the shoulders to themselves
        if not keep and n == len(old): at = old[i]["at"]
        model = models[-1 if n == 1 else round(i * (len(models) - 1) / (n - 1))]; rows.append({"length": 1.0, "thick": 1.0, "foot": 1, **{k: v for k, v in model.items() if k not in {"at", "role", "splay", "owner"}}, "at": round(at, 3), "role": "leg", "splay": splay if keep or n != len(old) else old[i].get("splay", 0.0), "spread": 1.0})
    plan["limbs"] = rows + others
    for k in ("stand", "ring", "swims", "swim", "float"): plan.pop(k, None)                    # who has legs stands on them
    if plan.get("fins"): plan["fins"] = [f for f in plan["fins"] if f["kind"] not in {"pectoral", "pelvic"}]


def follow(ph: dict) -> None:
    """More than one head or tail: each is a full copy of the first, turned a little further round, so a change to one is a change to all."""
    from .special import mirror
    mirror(ph); plan = ph["plan"]; heads = plan.get("heads") or []; many = plan.get("tails") or []
    if len(heads) > 1:
        turn = {2: (-24, 24), 3: (0, -38, 38)}[len(heads)]; plan["heads"] = [{**copied(heads[0]), "neck": {**(heads[0].get("neck") or {}), "yaw": y, "k": .92}} for y in turn]
    elif heads and "yaw" in (heads[0].get("neck") or {}):
        left = {k: v for k, v in heads[0].pop("neck").items() if k not in {"yaw", "k"}}
        if left: heads[0]["neck"] = left
    if not plan.get("tail"): plan.pop("tails", None)
    elif many:
        n = len(many) + 1; spread = min(16 * (n - 1), 84); places = sorted((round(-spread + 2 * spread * i / (n - 1), 1) for i in range(n)), key=abs); rows = [{**copied(plan["tail"]), "yaw": y} for y in places]; plan["tail"], plan["tails"] = rows[0], rows[1:]
    elif "tails" in plan: plan.pop("tails"); plan["tail"].pop("yaw", None)


def count(ph: dict, o: dict, source: str | None = None) -> tuple[str, str | None]:
    part, n, plan = o["part"], o["n"], ph["plan"]; note = None
    if part == "eyes":
        if n > 11: note, n = "More than eleven eyes do not fit on one head, so it has eleven.", 11
        if plan["eyes"]["count"] == n: raise Cannot(f"It already has {WORD.get(n, n)} eye{'s' if n != 1 else ''}." if n else "It has no visible eyes, so there is nothing to take away.")
        plan["eyes"]["count"] = n; ph["why"]["eyes"] = []; return "No visible eyes" if not n else "One eye" if n == 1 else f"{WORD.get(n, str(n)).capitalize()} eyes, each with its own lids", note
    if part == "horns":
        if not n: return horns(ph, {"on": False})
        if not ph["parts"].get("horns"): horns(ph, {"on": True})
        row, want = ph["parts"]["horns"], n
        if row["kind"] == "crown" and n <= 2: row["kind"], row["scale"] = "curved", 1.0; row.pop("count", None)                                          # a comb of spikes is not a pair of horns
        elif row.get("count", 2) == want: raise Cannot(f"It already has {WORD.get(want, want)} horn{'s' if want > 1 else ''}.")
        if row["kind"] == "crown" and n == 8: raise Cannot("It already has a crown of eight spikes.")
        if row["kind"] == "crown": raise Cannot(f"I can build one horn, two horns or a crown of eight spikes so far, not {WORD.get(n, n)} horns, so it has the crown.")
        if want > 2: row["kind"], row["scale"] = "crown", CROWN; row.pop("count", None); ph["why"]["horns"] = []; return "A crown of eight spikes", f"I can build one horn, two horns or a crown of eight spikes so far, not {WORD.get(n, n)} horns, so I made the crown." if n != 8 else None
        row["count"] = want; ph["why"]["horns"] = []; return f"{WORD[want].capitalize()} horn{'s' if want > 1 else ''}", None
    if part == "wings":
        if not n: return wings(ph, {"on": False})
        if not ph["parts"].get("wings"): wings(ph, {"on": True})
        p = min(3, max(1, (n + 1) // 2)); ph["parts"]["wings"]["pairs"] = p; return f"{WORD[2 * p].capitalize()} wings", None if 2 * p == n else f"Wings come in pairs and three pairs is the most, so it has {WORD[2 * p]}."
    if part == "arms":
        have = [l for l in plan["limbs"] if l["role"] == "arm" and l["part"] != "flipper"]; rise = person(plan)
        if n == 0:
            if rise and "bust_" in rise["part"]: rise["part"] = rise["part"].replace("bust_", "trunk_"); rise.pop("arms", None)
            elif ring_ := plan.get("ring"): return count(ph, {"part": "legs", "n": 0})
            elif not have: raise Cannot("It has no arms, so there is nothing to take away.")
            plan["limbs"] = [l for l in plan["limbs"] if l not in have]; return "No arms", None
        if SCULPTED.get() and plan.get("ring") and not have and not source and not rise: return count(ph, {"part": "legs", "n": n})          # the arms of an octopus are what it stands on
        want = min(6, n + n % 2); there = 2 * len(have) + (2 if rise and "bust_" in rise["part"] else 0)
        if want != n: note = f"Arms come in pairs and six is the most, so it has {WORD[want]}."
        if rise and source in library():                               # the arms of somebody else, at the shoulders of a person
            lent = rows_from(source, "arms") or rows_from(source, "legs")[:1]
            if not lent: raise Cannot(f"{a(called(source)).capitalize()} has no arms to lend.")
            rise["part"] = rise["part"].replace("bust_", "trunk_"); rise.pop("arms", None); plan["limbs"] = [l for l in plan["limbs"] if l not in have]
            for i in range(want // 2): plan["limbs"].append({"length": .95, "thick": 1.0, "foot": 1, **{k: v for k, v in lent[0].items() if k != "owner"}, "on": "rise" if rise is plan.get("rise") else "bust", "at": round(1 - .16 * i, 3), "role": "arm", "drop": round(.34 + .1 * i, 3), "swing": round(.25 - .25 * i, 3), "bend": .3, "spread": .95})
            d = donor(source); fresh(ph, "arms")
            for rows in rows_of(ph, "arms"): lend(ph, rows, d["coat"], PAINTED["arms"])          # the arms alone: legs share these regions of skin
            lent_skin(ph, "arms", d); return f"The arms of {a(called(source))}", note
        if there == want and (source is None or rise and "bust_" in rise["part"]): raise Cannot(f"It already has {WORD[want]} arms.")
        if rise:                                                       # its own two hang from its shoulders; more of them grow below
            rise["part"] = rise["part"].replace("trunk_", "bust_"); rise.setdefault("arms", {"drop": .3, "bend": .24}); build = rise["part"].rsplit("_", 1)[1]; plan["limbs"] = [l for l in plan["limbs"] if l not in have]
            for i in range(1, want // 2): plan["limbs"].append({"part": f"fore_{build}", "on": "rise" if rise is plan.get("rise") else "bust", "at": round(1 - .16 * i, 3), "role": "arm", "length": .95, "thick": 1.0, "foot": 1, "drop": round(.34 + .1 * i, 3), "swing": round(.25 - .25 * i, 3), "bend": .3, "spread": .95})
            return f"{WORD[want].capitalize()} arms", note
        kind = family(source) if source in library() else HUMAN if source else None; own = rows_from(source, "arms") if source in library() else []; front = [l for l in have if not source] or own or (rows_from(source, "legs") if source in library() else [{"part": "fore_human"}] if source else [])
        plan["limbs"] = [l for l in plan["limbs"] if l not in have]; row = front[0] if front else {"part": "fore_feline"}
        if row.get("role") != "arm": row = {"part": row["part"], "length": .92, "thick": .92, "foot": 1.08, "spread": 1.25}
        for i in range(want // 2): plan["limbs"].append({**row, "at": round(row.get("at", 1.0) - .16 * i, 3), "role": "arm", **({"swing": round(row.get("swing", .55) - .2 * i, 3)} if not own else {})})
        return f"{WORD[want].capitalize()} free arms", note
    if part == "head":
        want = min(3, n)
        if not n: return head(ph, {"on": False})
        if not plan["heads"] and plan.get("thing"): raise Cannot("It has no head of its own: its face is on its body.")
        if len(plan["heads"]) == want: raise Cannot(f"It already has {WORD.get(want, 'one')} head{'s' if want > 1 else ''}." if n == want else "Three heads are the most that fit on one body, and it has three.")
        plan["heads"] = [plan["heads"][0]] * want; follow(ph); return {1: "One head", 2: "Two heads", 3: "Three heads"}[want], None if want == n else "Three heads are the most that fit on one body."
    if part == "tail":
        if not n: return tail(ph, {"on": False})
        if ph["parts"].get("tail") and not plan.get("tail"):                          # one sting, and plain tails beside it
            if n == 1: raise Cannot("It already has one tail.")
            plan["tail"] = {"part": "tail_feline", "length": 1.0, "thick": .9, "lift": .3}; plan["tails"] = [plan["tail"]] * min(7, max(1, n - 2)); follow(ph); return f"{WORD.get(min(9, n), str(min(9, n))).capitalize()} tails", "Only one of its tails can carry the sting."
        need(ph, "tail", "change")
        want = min(9, n); have = 1 + len(plan.get("tails") or [])
        if have == want: raise Cannot("It already has " + ("one tail." if want == 1 else f"{WORD.get(want, want)} tails.") if n == want else "Nine tails are the most that fit.")
        plan["tails"] = [plan["tail"]] * (want - 1); follow(ph); return f"{WORD.get(want, str(want)).capitalize()} tails" if want > 1 else "One tail", None if want == n else "Nine tails are the most that fit."
    ring = plan.get("ring"); have = pairs(ph)
    if ring:
        m = min(12, max(3, n))
        if n == 0: plan.pop("ring"); plan["stand"] = .30; ph["why"].pop("legs", None); ph["why"].pop("arms", None); return "No arms: it lies on the ground", None
        if ring["count"] == m: raise Cannot(f"It already stands on {WORD.get(m, m)} arms.")
        ring["count"] = m; ring["thick"] = round(1.45 * (8 / m) ** .35, 3); ph["why"]["legs"] = []; return f"{m} arms in a ring under the body", None if m == n else f"A ring needs between three and twelve arms, so it has {WORD.get(m, m)}."
    if n == 0:
        if not have: raise Cannot("It has no legs, so there is nothing to take away.")
        plan["limbs"] = [l for l in plan["limbs"] if l["role"] != "leg"]; plan["stand"] = .30; ph["why"].pop("legs", None); ph["why"].pop("feet", None); return "No legs: it lies on the ground", None
    want = min(12, n + n % 2)
    if want != n: note = f"Legs come in pairs and twelve is the most, so it has {WORD[want]}."
    if have == want // 2: raise Cannot(f"It already has {WORD[want]} legs.")
    old = [l for l in plan["limbs"] if l["role"] == "leg"]; trunk = plan["trunk"]["part"]; mine = _native(trunk); models = old or ([{"part": "hind_human"}] if person(plan) and not person(plan).get("beast") else rows_from(mine or "domestic_cat", "legs"))
    if not have and any(l["part"] == "flipper" for l in plan["limbs"]): note = note or "Its flippers made room for the legs."
    if want > 4 and (have or 2) <= 2: models = [{**m, "thick": round(m.get("thick", 1.0) * .9, 3)} for m in models]
    if want > 2 and any(l["role"] == "arm" and l["part"] != "flipper" for l in plan["limbs"]):          # an upright body comes down on all its feet
        plan["limbs"] = [l for l in plan["limbs"] if l["role"] != "arm" or l["part"] == "flipper"]; note = note or "It came down on all its feet, so its arms became legs."
    stand(ph, want // 2, models); ph["why"]["legs"] = []
    if want == 2 and (have or 0) > 1: note = note or "It stands upright on the two that are left."
    return f"{WORD[want].capitalize()} jointed legs", note


# --- how large -----------------------------------------------------------------------------------------------------

def scale(ph: dict, o: dict) -> tuple[str, str | None]:
    part, plan = o["part"], ph["plan"]
    if part == "muscle":
        mine = person(plan) if SCULPTED.get() else None
        if mine: mine["muscle"] = round(min(2.2, max(.4, mine.get("muscle", 1) * o.get("by", o.get("to", 1)))), 3)          # a person's come with the figure (people.grow)
        else: scale(ph, {**o, "part": "weight"})
        return "More muscles" if o.get("by", 1) > 1 else "Fewer muscles", None
    if part not in {"size", "weight"}: need(ph, part, "change")
    if part in {"muzzle", "beak"} and not plan["heads"]: raise Cannot("Its face is a part of its front, so there is no such part to change")
    if part == "back" and not [b for b in plan.get("back") or [] if b["kind"] != "sail"]: back(ph, {"on": True})
    if part == "beak" and not plan["heads"][0].get("beak") and (ph["parts"].get("trunk") or {}).get("kind") == "bill": text, note = scale(ph, {**o, "part": "trunk"}); return text.replace("Longer trunk", "Larger beak").replace("Shorter trunk", "Smaller beak"), note
    if part == "beak" and plan["heads"][0]["part"] == "head_owl": text, _ = scale(ph, {**o, "part": "head"}); return text, "Its beak is part of its face, so the whole head changed with it."
    if part == "coat" and (ph["material"] or ph["cover"] not in {"fur", "wool", "feathers"} or max(c["flank"][3] for c in skins(ph)) <= 0): cover(ph, {"value": "fur"})
    if part == "ears" and plan["heads"][0]["part"] not in {*SCULPTED_EARS, "head_elephant"} and not isinstance(plan["heads"][0].get("ears"), dict): plan["heads"][0]["ears"] = {"kind": "elephant", "scale": .4}      # sculpted ears of a person cannot grow; new ones can
    if part == "muzzle" and not plan["heads"][0].get("beak") and plan["heads"][0]["part"] not in {*SCULPTED_EARS, "head_human", "head_woman"} and not ph["parts"].get("trunk"):      # a crocodile has its big mouth already: the head grows with it, nothing is put on top
        scale(ph, {**o, "part": "head"}); return ("A larger mouth" if o.get("by", o.get("to", 1)) > 1 else "A smaller mouth"), "Its mouth is the shape of its whole head, so the head changed with it."
    if part == "muzzle" and not plan["heads"][0].get("beak") and plan["heads"][0]["part"] not in SCULPTED_EARS:
        if not ph["parts"].get("trunk"):
            if o.get("by", o.get("to", 1)) < 1: raise Cannot("The nose of this face is sculpted, so I can only make it longer.")
            snout(ph, .4)
        text, note = scale(ph, {**o, "part": "trunk"}); return ("A longer nose" if o.get("by", o.get("to", 1)) > 1 else "A shorter nose"), note or "The mouth of this face is sculpted, so I grew a small snout on it instead."
    if "to" in o:                                                    # "a long tail": against what is usual, whatever it has now
        was = max(measure(ph, part), .05); by = min(max(o["to"] / was, .2), 5.0)
        if o["to"] > 1 and by < 1.1 or o["to"] < 1 and by > .92: raise Cannot(f"Its {called_part(part)} {'is' if part in ONE else 'are'} already {('long' if o['to'] > 1 else 'short') if part in {'tail', 'neck', 'legs', 'arms', 'trunk', 'mane', 'coat', 'body'} else 'big' if o['to'] > 1 else 'small'}.")
    else: by = o["by"]
    more = by > 1; h = head_of(ph); T = plan["trunk"]; R = plan.get("rise"); P = person(plan) or {"part": ""}; ring = plan.get("ring"); moved = False
    leg, arm = [l for l in plan["limbs"] if l["role"] == "leg"], [l for l in plan["limbs"] if l["role"] == "arm"]

    def grow(row, key, factor, lo, hi, start=1.0):
        nonlocal moved
        old = row.get(key, start); new = round(min(max(old * factor, lo), hi), 4)
        if new != old: row[key] = new; moved = True
    size = "Larger" if more else "Smaller"; long = "Longer" if more else "Shorter"
    if part == "size": grow(ph, "height_m", by ** 1.6, .02, 60); text = f"{size}: about {ph['height_m']:.2g} m at the shoulder"
    elif part == "head":
        grow(h, "size", by, .5, 2.6); text = f"{size} head"
        if o.get("who") != "jev": grow(h, "said", min(by, o["to"]) if o.get("to", 2) < 1 else by, .4, 2.6)         # words about the head also move the smallest size it may have
    elif part == "eyes":
        grow(plan["eyes"], "size", by, .5, 2.4); text = f"{size} eyes"
    elif part == "ears" and (h["part"] == "head_elephant" and h.get("ears") != 0 or isinstance(h.get("ears"), dict)):
        if not isinstance(h.get("ears"), dict): h["ears"] = {"kind": "elephant", "scale": 1.0}
        grow(h["ears"], "scale", by, .4, 2.2); text = f"{size} ears"
    elif part in {"ears", "muzzle"}:
        if part == "muzzle" and h.get("beak"): grow(h["beak"], "size", by, .04, .3); text = f"{size} beak"
        else:
            for key, share in (("ear_length", 1), ("ear_width", .5)) if part == "ears" else (("muzzle_length", 1),):
                old = h["axes"].get(key, 0); new = round(min(max(old + (by - 1) * 1.6 * share, -.6 if part == "ears" else -.8), 2.2 if key == "ear_length" else 1.3 if key == "ear_width" else .7), 3); moved |= new != old; h["axes"][key] = new
            text = f"{size if part == 'ears' else long} {part}"
    elif part == "neck":
        neck = (R or T).setdefault("neck", {}); grow(neck, "length", by, .35, 2.6); text = f"{long} neck"; note = STUB if more and T["part"] in NECKLESS and not R else None
    elif part == "body": grow(T, "length", by, .45, 1.9); text = f"{long} body"
    elif part == "belly": grow(T, "depth", by ** .8, .6, 1.7); grow(T, "width", by ** .5, .45, 2.0); text = f"{size} belly"
    elif part == "back":
        rough = [b for b in plan.get("back") or [] if b["kind"] != "sail"]
        for b in rough: grow(b, "size", by, .02, .5)
        text = f"{size} {'plates' if rough[0]['kind'] == 'plate' else 'spines'} along its back"
    elif part == "feet":
        for l in leg: grow(l, "foot", by, .4, 2.4)
        text = f"{size} feet"
    elif part == "beak":
        grow(h["beak"], "size", by, .04, .3); text = f"{size} beak"
    elif part == "fin":
        for b in fins(ph): grow(b, "size", by, .03, .8)
        if (plan.get("tail") or {}).get("fin"): plan["tail"].setdefault("fan", 1.0); grow(plan["tail"], "fan", by, .3, 2.6)
        for l in plan["limbs"]:
            if l["part"] == "flipper": grow(l, "length", by, .4, 2.4)
        text = f"{size} fins"
    elif part in {"mane", "coat"}:
        for rows in skins(ph):
            for r in (("nape",) if h.get("part") in PEOPLE else ("ruff", "nape", "throat")) if part == "mane" else rows:          # long hair on a person is not a beard
                old = rows[r][3]; rows[r][3] = round(min(old * by, .5), 5) if old else old; moved |= rows[r][3] != old
        if part == "mane" and more and h.get("part") in PEOPLE: note = "The hair on a person's head is sculpted short, so it grows longer only down the neck."
        text = f"{long} {'mane' if part == 'mane' else 'feathers' if ph['cover'] == 'feathers' else 'fur'}"
    elif part == "legs":
        if ring: grow(ring, "length", by, .7, 3)
        for l in leg: grow(l, "length", by, .4, 2.4)
        text = f"{long} {'arms' if ring else 'legs'}"
    elif part == "arms":
        if "bust_" in P["part"]: grow(P.setdefault("arms", {}), "length", by, .5, 1.8)
        need(ph, "arms", "change")
        for l in arm:
            if l["part"] != "flipper": grow(l, "length", by, .4, 2.2)
            if l["part"] == "arm_pincer": grow(l, "thick", by, .4, 2.2)
        if ring: grow(ring, "length", by, .7, 3)
        for f in feelers(ph): grow(f, "length", by, .12, 1.6)
        text = f"{size} pincers" if any(l["part"] == "arm_pincer" for l in arm) else f"{long} arms"
    elif part == "tail":
        need(ph, "tail", "change")
        if ph["parts"].get("tail"): grow(ph["parts"]["tail"], "scale", by, .3, 2.6); text = f"{size} tail, sting and all" if ph["parts"]["tail"].get("kind") == "scorpion" else f"{size} tail"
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
    if not moved: raise Cannot(f"Its {'body' if part in {'size', 'weight'} else called_part(part)} {'is' if part in ONE | {'size', 'weight', 'coat'} else 'are'} already as {('large' if more else 'small') if part != 'weight' else 'heavy' if more else 'thin'} as I can make {'it' if part in ONE | {'size', 'weight', 'coat'} else 'them'}.")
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
    if colour and o.get("and"): colour = [round(x, 5) for x in toward(colour, linear(COLORS[o["and"]]), o.get("by", .5))]; name = f"{name} mixed with {spoken(o['and'])}"      # two answers were equally good
    change = lambda c: [round(x * .45, 5) for x in c] if value == "darker" else [round(x, 5) for x in toward(c, [.9, .88, .84], .45)] if value == "lighter" else [round(x, 5) for x in colour]
    if part == "clothes" and not ph.get("clothes"): dress_up(ph, {})
    if ph.get("clothes"):
        worn = ph["clothes"]; rows = [r for r in PAINTED.get(part, ()) if r in {"flank", "saddle", "belly", "leg_upper", "leg_lower"}] if part not in {"clothes", "coat", "arms", "feet"} else []
        if part == "clothes": worn["asked"] = True
        if part in {"clothes", "coat"}: worn["color"] = change(worn["color"]); worn.pop("parts", None)
        elif rows: worn["parts"] = {**worn.get("parts", {}), **{r: change(worn.get("parts", {}).get(r) or worn["color"]) for r in rows}}
    if part == "clothes": return f"{name.capitalize()} clothes", None
    if part not in {"coat", "nose"}: need(ph, part, "colour")
    if part not in {"coat", "nose", "eyes"} and (ph["state"].get("moss", 0) > .05 or (ph.get("looks") or {}).get("all", {}).get("over")):
        (own if (own := grown(ph, part)) is not None and part in {"wings", "horns", "tail"} else look(ph, part))["over"] = {}          # what is painted has to show: nothing grows over it any more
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
        for r in PAINTED.get(part) or [r for r in rows if r not in BARE and r not in trimmed(ph)]: repaint(rows[r], .72 if part == "coat" and r in PALE and value not in {"black", "white"} else .94, reference if part == "coat" else luma(rows[r][:3]))
    if part == "neck" and (mine := (ph.get("looks") or {}).get("neck", {})).get("coat"):
        for row in mine["coat"].values(): repaint(row, .94, luma(row[:3]))
        mine.pop("pattern", None); mine.pop("ink", None)
    if part == "coat":
        if colour and ph["pattern"] in COVERING:          # marks that cover most of the skin are what the eye sees: they take the colour, and the lines between them a pale one
            ph["ink"] = [round(x * .55, 5) for x in colour]
            for rows in rows_of(ph, part):
                for r in rows:
                    if r not in BARE:
                        for i in (0, 4, 8): rows[r][i:i + 3] = [round(x, 5) for x in toward(rows[r][i:i + 3], [.62, .60, .55], .6)]
        ph["glass"] = change(ph["glass"])
        for key, own in ph["parts"].items():                              # whatever grows on it takes the colour too; horn, tusk and whisker are not coat
            if key not in {"horns", "tusks", "whiskers"} and "main" in (own or {}): dye(own, dark.get(key, .5))
        for look_ in (ph.get("looks") or {}).values():
            for r, row in (look_.get("coat") or {}).items():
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
            if tone and r not in trimmed(ph): tint(row, linear(tone[0]), tone[1], reference)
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
    ph["pattern"] = o["value"]; ph.pop("flow", None)
    if o.get("near") and o["value"] == "flowing": ph["flow"] = "near"
    if o["value"] != "none": ph["ink"] = ink or [x * .9 for x in linear("1c130d")]
    return f"{(called_shade(o['color']) + ' ' + o['value']).capitalize() if ink else o['value'].capitalize()} around the body" if o["value"] != "none" else "One plain coat without a pattern", None


SETTING = {"forest": "forest", "savanna": "desert", "grassland": "forest", "desert": "desert", "mountain": "ruins", "tundra": "snow", "swamp": "swamp", "river": "swamp", "coast": "water", "ocean": "water", "cave": "cave", "ruins": "ruins", "urban": "ruins", "arctic": "snow", "cold": "snow", "temperate": "forest", "hot": "desert", "tropical": "swamp"}      # which of the eight comes closest
IN = {"swamp": "Now in a swamp", "desert": "Now in the desert", "forest": "Now in a forest", "snow": "Now in the snow", "water": "Now in deep water", "cave": "Now in a cave", "ruins": "Now among ruins", "volcano": "Now at a volcano", "studio": "Now in a plain studio"}


def place(ph: dict, o: dict) -> tuple[str, str | None]:
    from .phenotype import scene_for
    v = o["value"]; own = {"habitat": "unspecified", "climate": "unspecified"}; ph["habitat"] = v if v in SETTINGS else SETTING.get(v, "studio"); v = {"snow": "tundra", "water": "ocean", "studio": "forest"}.get(v, v)
    if v == "ocean": ph["scene"] = {**scene_for({"habitat": "ocean"}, own), "name": "deep water", "ground": "sand", "water": 1.0, "tint": [.34, .74, .82], "fog": [.030, .150, .185], "murk": .94}
    elif v == "cave": ph["scene"] = {**scene_for({"habitat": "ruins"}, own), "name": "lightless cave", "ground": "rock", "water": 0, "tint": [.46, .48, .54], "fog": [.012, .012, .015], "murk": .96}
    elif v == "volcano": ph["scene"] = {**scene_for({"habitat": "ruins"}, own), "name": "volcano", "ground": "rock", "water": 0, "tint": [.98, .62, .42], "fog": [.070, .022, .012], "murk": .62}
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
    """Clothes for a body that can wear them: put on, another outfit, another stuff, or off."""
    from .clothes import PLAIN, bare, wear as put_on
    from .phenotype import COLORS, linear
    if ph["plan"].get("thing"): raise Cannot("A thing wears no clothes.")
    if o.get("on") is False:
        if not ph.get("clothes"): raise Cannot("It wears no clothes.")
        if bare(ph) or ph["clothes"].get("always"): raise Cannot("People keep their clothes on here. Another colour is no trouble.")
        ph.pop("clothes"); return "No clothes", None
    if o.get("part") == "body":                                              # the rule for a person's body: cloth over fur and scales as well
        if not ph.get("clothes"): put_on(ph, None)
        ph["clothes"]["always"] = True; return "It wears clothes", None
    had, kind, stuff = ph.get("clothes"), o.get("value"), o.get("stuff")
    if had and not kind and not stuff: raise Cannot("It already wears clothes.")
    if not had: put_on(ph, None)
    worn = ph["clothes"]; worn["asked"] = True; plain = [round(x, 5) for x in linear(PLAIN)]
    if kind:
        was = worn.get("kind"); worn["kind"] = kind; worn["material"] = stuff or shelf.load()["garments"][kind]["stuff"]
        if had and was == kind and not stuff: raise Cannot(f"It already wears {an(outfit_name(worn))}.")
        if SCULPTED.get() and worn["color"] == plain and "parts" not in worn and (usual := shelf.load()["garments"][kind].get("colour")): worn["color"] = [round(min(x, .82), 5) for x in linear(COLORS[usual])]          # a doctor's coat is white, unless the words give it another colour
    elif stuff:
        if had and worn.get("material") == stuff: raise Cannot(f"Its clothes are {stuff} already.")
        worn["material"] = stuff
    note = None if person(ph["plan"]) else "Sleeves and trousers are cut for the body of a person, so it wears the part that goes round its trunk."
    if had: return f"It wears {an(outfit_name(worn))} of {worn['material']}" if stuff else f"It wears {an(outfit_name(worn))} now", None
    return f"It wears {an(outfit_name(worn))} now", note


MARKS = {"feelers": "feelers", "crest": "crest of feathers", "gills": "outer gills"}                    # what grows on a head besides horns and ears


def mark(part: str):
    def do(ph: dict, o: dict) -> tuple[str, str | None]:
        name = MARKS[part]
        if o.get("on") is False:
            if ph["parts"].pop(part, None) is None: raise Cannot(f"It has no {name}, so there is nothing to take away.")
            return f"No {name}", None
        lent = donor(o["from"])["parts"].get(part) if o.get("from") else None
        if not lent: raise Cannot(f"{a(called(o['from'])).capitalize()} has no {name} to lend." if o.get("from") else f"I do not know which animal should lend its {name}.")
        if not ph["plan"]["heads"]: raise Cannot(f"It has no head to carry {name}.")
        ph["parts"][part] = dress(ph, copied(lent)); ph["why"].setdefault("head", []); return f"The {name} of {a(called(o['from']))}", None
    return do


DO = {**{part: mark(part) for part in MARKS}, "whole": whole, "thing": thing, "look": expression, "mouth": mouth, "stalks": stalks, "dress": dress_up, "don": don, "hair": grow, "beard": grow, "muzzle": borrow("muzzle"), "neck": borrow("neck"), "belly": borrow("belly"), "back": back, "feet": feet, "eyes": eyes, "beak": beak, "fin": fin, "mane": mane, "over": over, "wear": wear, "head": head, "body": trunk, "shape": shape, "face": face, "form": form, "legs": legs, "tail": tail, "coat": coat, "wings": wings, "horns": horns, "ears": ears, "arms": arms, "count": count, "scale": scale, "paint": paint, "cover": cover, "pattern": pattern, "place": place, "scars": scars, "wet": wet, "fly": fly}
BELONGS = {**dict.fromkeys(MARKS, "head"), "face": "head", "form": "head", "whole": "body", "dress": "body", "don": "head", "hair": "head", "beard": "head", "pattern": "coat", "place": "place", "scars": "coat", "wet": "coat", "fly": "wings"}


def really(part: str, source: str) -> str:
    """What a borrowed part is by its anatomy: the nose of an elephant is a trunk, the beak of a duck a flat bill, the horn of a narwhal a tooth."""
    from .special import NOSES, TUSKS
    if part == "muzzle" and source in NOSES or part == "beak" and NOSES.get(source) == "bill": return "trunk"
    return "tusks" if part == "horns" and TUSKS.get(source) == "narwhal" else part


def belongs(o: dict) -> str: return machines.belongs(o) if o["do"] == "machine" else BELONGS.get(o["do"]) or PLACES.get(o.get("part") or ("coat" if o["do"] in {"cover", "over"} else o["do"]), "body")


def say(ph: dict, part: str, text: str, who: str | None = None, id: str | None = None) -> None:
    """The reason a part looks the way it does. `id` names the decision in the tree."""
    ph["why"].setdefault(part, []).append({"text": text, "kind": who if who in {"jev", "code"} else "words", "gene": None, **({"who": who} if who else {}), **({"id": id} if id else {})})


def revise(ph: dict, orders: list[dict] | None, report: list | None = None, saved: bytes | None = None) -> dict:
    """Carry out every order. One that no longer makes sense leaves the creature as it was and is reported.
    `saved` is `ph` already packed, for a caller that tries many orders on one creature."""
    if not orders or not ph.get("plan"): return ph
    for o in orders:
        trial = loads(saved) if saved else copied(ph); saved = None
        if o.get("part") == "shell" and ph["plan"]["trunk"]["part"] == "trunk_turtle": o = {**o, "part": "back"}                      # the shell of a turtle is its back
        tips = o.get("part") == "feet" and ph["plan"].get("ring"); back_on = not ph["plan"]["heads"] and o["do"] != "head" and (o.get("part") in ON_HEAD or o["do"] in ON_HEAD) and o.get("on") is not False and not trial["plan"].get("thing")          # a thing looks out of its own front: no order for a face gives it a head
        if back_on: with_head(trial)
        made = "machine" in trial["plan"]
        if not made and not trial["plan"]["heads"] and o["do"] in ON_HEAD - {"head"}:
            if report is not None: report.append({"order": o, "done": False, "note": "It has no head, so that is gone already."})
            continue
        try: text, note = machines.carry_out(trial, o) if made or o["do"] == "machine" else DO[o["do"]](trial, {**o, "part": "arms"} if tips else o); made or follow(trial); note = "It stands on the tips of its arms, so I changed the arms." if tips and not note else note
        except Cannot as no:
            if report is not None: report.append({"order": o, "done": False, "note": str(no)})
            continue
        except (KeyError, IndexError, TypeError, AttributeError, ValueError, ZeroDivisionError) as broken:                # the order needs something this body does not have (any more): said, and the creature stays whole. The log keeps the place.
            log.error("An order of the kind %s could not be carried out: %s", o["do"] if o["do"] in DO else "?", places(broken))
            if report is not None: report.append({"order": o, "done": False, "note": "That does not fit this body any more, so I left it as it was.", "broken": True})
            continue
        part = belongs(o); kind = (trial["parts"].get(part) or {}).get("kind") if part in {"trunk", "shell"} else None
        if kind in {"snout", "bill", "snail", "hump", "quills", "plates"} and o["do"] != part:                                          # said by its own name: a hump is not a shell
            own = {"snail": "spiral shell"}.get(kind, kind); text = text.replace(part.capitalize(), own.capitalize()).replace(part, own)
        if {k: v for k, v in trial.items() if k != "why" and v != {}} == {k: v for k, v in ph.items() if k != "why" and v != {}}:
            if report is not None: report.append({"order": o, "done": False, "note": "It already looks like that."})
            continue
        asked_for = o.get("part"); note = note or ("That needs a head, so it has its head back." if back_on else None)
        if note is None and asked_for in PARTS and o["do"] not in {asked_for, "count", "machine"} and not there(ph, asked_for) and there(trial, asked_for): note = f"It had no {called_part(asked_for)}, so I gave it {'one' if asked_for in ONE else 'some'}."
        if part != "fin" and beside(ph) and not beside(trial) and there(trial, "legs"): note = f"{note} Its side fins made room for the legs." if note else "Its side fins made room for the legs."
        say(trial, part, text, o.get("who"), o.get("id")); ph = trial
        if report is not None: report.append({"order": o, "done": True, "part": part, "text": text, "note": note})
    return ph
