"""What makes an animal unmistakable, as parts any creature can wear: a trunk, tusks, a shell, a hump, a horn on the nose.

The record of such a part lives in `parts` (kind, size, colour, material), as it does for horns; `mirror` copies what the body
builder needs into the plan. A part belongs to the head or the back that carries it, so it comes along with that owner. In a cross
every animal has to be recognised: when none of its own marks shows, the most likely one, by Jev's odds for that place, is added."""
from __future__ import annotations

from . import people, revise as R
from .crosses import EARS, HUMAN, SPECIAL, extras, family
from .revise import OWN, RHINO, Cannot, a, called, dress, need, there
from .species import families, having, library, measures

# Which animal carries what stands in its own row (tools/species/rows.txt), not here.
from .bodies_air import HEAD_SIZE as SCULPTED
NOSES, TUSKS, BACKS = having("nose"), having("tusks"), having("load")
HUMPS = {k: int(v) for k, v in having("humps").items()}
WORDS = {"trunk": "a trunk", "snout": "a long snout", "bill": "a flat bill", "shell": "a shell", "snail": "a spiral shell", "hump": "a hump", "quills": "quills", "plates": "plates"}
IVORY, HORN = "e6dabd", "7a6a4c"
CARRIES = {"trunk": "owner_head", "tusks": "owner_head", "ears": "owner_head", "head": "owner_head", "horns": "owner_extras", "wings": "owner_extras", "neck": "owner_torso", "shell": "owner_torso", "mane": "owner_torso", "tail": "owner_tail", "legs": "owner_hind_limbs", "arms": "owner_front_limbs", "coat": "owner_skin"}
WORN = ("trunk", "tusks", "ears", "horns", "wings", "neck", "shell", "tail", "mane")                 # marks that can be put on another body
LONG = {"ears": ("ear_length", 1.5), "neck": ("neck_length", 1.5), "tail": ("tail_length", 1.2)}


def elephant(ph: dict) -> bool: return any(h["part"] == "head_elephant" for h in ph["plan"]["heads"][:1])


def marks(source: str) -> tuple[str, ...]:
    """What people know this animal by, most telling first."""
    if source == HUMAN: return ("head", "legs", "arms")
    if source in SPECIAL: return SPECIAL[source]
    axes, kind = library()[source]["axes"], family(source); out = [part for part, (key, least) in LONG.items() if isinstance(axes.get(key), (int, float)) and axes[key] >= least]
    if extras(source): out.append(extras(source))
    if kind == "equine" or library()[source]["coat"].get("pattern") == "mane": out.append("mane")
    if library()[source]["coat"].get("pattern"): out.append("coat")
    return tuple(out + families("known_by").get(kind, ["head"]))


# --- the orders ----------------------------------------------------------------------------------------------------

def put(part: str, lenders: dict, plain: str, colour: str | None):
    def do(ph: dict, o: dict) -> tuple[str, str | None]:
        source, parts, plan = o.get("from"), ph["parts"], ph["plan"]; h = (plan["heads"] or [{}])[0]; own = part in OWN and elephant(ph)          # a body without a head can still have a shell
        if o.get("on") is False:
            need(ph, part, "remove")
            if part == "shell" and plan["trunk"]["part"] == "trunk_turtle":
                plan["trunk"] = {"part": "trunk_bear", "length": .8, "width": 1.0, "depth": .8, "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": 1.0, "girth": .8, "pitch": 0.0}, **({"owner": plan["trunk"]["owner"]} if "owner" in plan["trunk"] else {})}; return "No shell", "It was built into its shell, so I gave it a soft plain body in the same colours."
            gone = parts.pop(part, None); ph["why"].pop(part, None)
            if gone and gone["kind"] == "bill": parts.pop("beak", None)
            if own: plan[OWN[part]] = 0
            return f"No {named(part, gone['kind'] if gone else OWN_KIND[part], bare=True)}", None
        note = f"{a(called(source)).capitalize()} has no {part}, so I made a plain one." if source and source not in lenders and part != "tusks" else f"{a(called(source)).capitalize()} has no tusks, so I made plain ones." if source and source not in lenders else None
        kind = lenders.get(source) or o.get("kind") or plain; old = parts.get(part); name = named(part, kind)
        if own:
            if plan.get(OWN[part]) != 0: raise Cannot(f"It already has {name if kind in {'trunk', 'elephant'} or part == 'tusks' else 'a trunk'}.")
            plan.pop(OWN[part]); ph["why"][part] = []; return name.capitalize(), None
        if old and old["kind"] == kind and not source and int(o.get("n") or old.get("count") or 1) == (old.get("count") or 1): raise Cannot(f"It already has {name}.")
        if part == "tusks" and old and not source and not o.get("kind") and R.SCULPTED.get(): raise Cannot("It already has tusks.")          # those of a walrus stay those of a walrus
        trunk = plan["trunk"]["part"]
        if part == "shell" and trunk == "trunk_turtle" and kind == "shell": raise Cannot("It already lives in a shell.")
        if part == "shell" and trunk == "trunk_turtle": R.DO["shell"](ph, {"on": False})
        if part == "trunk" and h.get("beak"): h.pop("beak"); parts.pop("beak", None); ph["why"].pop("beak", None)
        row = {"kind": kind, "scale": old["scale"] if old else 1.0}
        if kind == "hump" and (o.get("n") or source in HUMPS): row["count"] = int(o.get("n") or HUMPS[source])
        if colour and kind != "hump":                                 # a trunk and a hump are skin and wear the coat around them; ivory and shell have a colour of their own
            from .phenotype import coat_of, linear
            main = coat_of(source)["saddle"]["main"] if source in library() and part == "shell" else linear(colour); row.update(main=[round(x, 5) for x in main], tip=[round(x * (.9 if part == "tusks" else .5), 5) for x in main], gloss=.4)
        if part == "trunk" and R.SCULPTED.get():
            parts.pop("beak", None); horn = ((measures("birds").get(source) or {}).get("skin") or {}).get("nose")
            if kind == "bill" and horn: from .phenotype import linear; main = [round(x, 5) for x in linear(horn)]; parts["beak"] = {"kind": "beak", "scale": 1.0, "main": main, "tip": [round(x * .5, 5) for x in main]}          # in the colour of that bird
        parts[part] = dress(ph, row); ph["why"][part] = []
        return (name.capitalize() if part != "shell" or row.get("count") != 2 else "Two humps") + (f" of {a(called(source))}" if source in lenders and kind != "narwhal" else ""), note
    return do


def named(part: str, kind: str, bare: bool = False) -> str:
    text = "the long tusk of a narwhal" if kind == "narwhal" else "tusks" if part == "tusks" else WORDS.get(kind, kind); return text.removeprefix("a ") if bare else text


def mirror(ph: dict) -> None:
    """Copies kind and size of these parts into the plan, the only thing the body builder reads."""
    plan, parts = ph["plan"], ph["parts"]
    for part, key in OWN.items():
        row = parts.get(part)
        if row and (not elephant(ph) or row["scale"] != 1): plan[key] = {"kind": row["kind"], "scale": row["scale"]}
        elif plan.get(key) != 0 or not elephant(ph): plan.pop(key, None)
    others = [b for b in plan.get("back") or [] if b["kind"] not in WORDS]; row = parts.get("shell")
    if row: plan["back"] = [*others, {k: row[k] for k in ("kind", "scale", "count") if k in row}]
    elif len(others) != len(plan.get("back") or []): plan["back"] = others


R.DO.update(trunk=put("trunk", NOSES, "trunk", None), tusks=put("tusks", TUSKS, "boar", IVORY), shell=put("shell", BACKS, "shell", HORN))


# --- who brings what -----------------------------------------------------------------------------------------------

def wear_marks(ph: dict, head: str | None, back: str | None) -> None:
    """The marks that belong to the head and to the back of these animals, put on."""
    for part, source, table in (("trunk", head, NOSES), ("tusks", head, TUSKS), ("shell", back, BACKS)):
        if source not in table or there(ph, part) or part == "trunk" and ph["plan"]["heads"] and ph["plan"]["heads"][0]["part"] in SCULPTED: continue          # a duck's own head has its bill already
        try: text, _ = R.DO[part](ph, {"do": part, "from": source}); ph["why"].setdefault(part, []).append({"text": text, "kind": "code", "gene": None})
        except Cannot: pass
    if head in RHINO and not ph["parts"].get("horns"): R.DO["horns"](ph, {"do": "horns", "from": head}); ph["why"].setdefault("horns", []).append({"text": "Two horns on the nose, the front one long", "kind": "code", "gene": None})


def born(ph: dict, genome: dict, answers) -> None:
    """An elephant's head has a trunk, a camel's back has a hump, whoever wears that head or that back."""
    known = lambda key: genome.get(key) if genome.get(key) in library() else None
    if answers["concept_type"] == "hybrid": head, back = answers["owner_head"], answers["owner_torso"]
    else: head, back = (known("head_like") or known("species_like")), known("species_like")
    if ph["plan"].get("rise") and answers["owner_hind_limbs"] in library(): back = answers["owner_hind_limbs"]          # a torso rises from it: its back is the back there is
    if answers["concept_type"] != "invented": wear_marks(ph, head if ph["plan"]["heads"] else None, back)
    if answers.said("has_tusks") and answers["has_tusks"] and not there(ph, "tusks"):
        try: R.DO["tusks"](ph, {"do": "tusks"}); ph["why"]["tusks"] = [{"text": "Tusks", "kind": "words", "gene": "has_tusks"}]
        except Cannot: pass


def showing(ph: dict, source: str, part: str, answers) -> bool:
    """Whether this mark of this animal can be seen on the creature."""
    for name, table in (("trunk", NOSES), ("tusks", TUSKS), ("shell", BACKS)):
        if part == name: return there(ph, name) and (ph["parts"].get(name) or {"kind": OWN_KIND.get(name)})["kind"] == table.get(source)
    if part == "horns" and source in RHINO: return (ph["parts"].get("horns") or {}).get("kind") == "rhino"
    if part == "horns": return answers["owner_extras"] == source or answers["owner_head"] == source and bool(ph["parts"].get("horns"))
    return answers[CARRIES[part]] == source


OWN_KIND = {"trunk": "trunk", "tusks": "elephant"}


def both_show(ph: dict, genome: dict, decisions: list[dict] | None, answers) -> None:
    """In a cross, every animal shows at least one of its marks."""
    sources = genome.get("sources") or []
    if answers["concept_type"] != "hybrid" or len(sources) < 2: return
    said = {d["gene"]: d for d in decisions or [] if d.get("gene") in CARRIES.values()}; asked_for = {d.get("value") for d in said.values() if d.get("origin") == "explicit"} | {o.get("from") for o in genome.get("said") or []}
    seen = {answers[f"owner_{p}"] for p in ("head", "torso", "hind_limbs")}                      # whoever gave the head, the body or what it stands on is seen by that
    for source in sources:
        if source == HUMAN or source not in library() or source in asked_for: continue                 # the words already say what this animal gives
        mine = marks(source)
        if any(showing(ph, source, p, answers) for p in mine): continue
        if library()[source]["axes"].get("form") and answers["owner_torso"] == source: continue          # a body with a form of its own, such as the bell of a jellyfish, is seen without any other mark
        odds = lambda p: ((said.get(CARRIES[p]) or {}).get("probabilities") or {}).get(source, 0)
        for part in sorted((p for p in mine if p in WORN and (ph["plan"]["heads"] or p not in R.ON_HEAD)), key=lambda p: (-round(odds(p), 2), mine.index(p))) + [p for p in (("ears", "tail") if ph["plan"]["heads"] else ("tail",)) if p not in mine and answers[CARRIES[p]] != source and source not in seen and (p != "ears" or family(source) in EARS)]:      # an animal without a mark of its own still lends its ears or its tail
            try: text, _ = R.DO[part](ph, {"do": part, "from": source})
            except Cannot: continue
            ph["why"].setdefault(part, []).append({"text": f"{text}, so that both animals show", "kind": "code", "gene": None}); break


# --- the words -----------------------------------------------------------------------------------------------------


def can_lend(source: str) -> set[str]:
    """The parts of this animal the builder can put on another body. A fact about the library, not a judgment."""
    from .crosses import EARS, HUMAN, body, extras, family
    if people.kin(source): return {"head", "arms", "legs", "body"}
    kind = family(source); has = {"head", "eyes", "legs", "coat", "body"}
    if source in NOSES: has.add("trunk")
    if source in TUSKS: has.add("tusks")
    if source in BACKS: has.add("shell")
    if kind in EARS: has.add("ears")
    if kind in {"avian", "ratite", "penguin"} or NOSES.get(source) == "bill": has.add("beak")
    if source in library():
        if body(source)["tail"] != "none": has.add("tail")
        if body(source)["legs"] == "none" and kind != "cephalopod": has.discard("legs")
        if (library()[source]["axes"].get("neck_length") or 1) >= 1.2: has.add("neck")
        if library()[source]["coat"].get("pattern") in {"mane", "mane_horse"} or kind == "equine": has.add("mane")
        if kind in {"crustacean", "arachnid", "ape"}: has.add("arms")
        if extras(source): has.add(extras(source))
    return has | ({"horns"} if having("horns").get(source) or kind == "insect" else set()) | ({"fin"} if kind in {"cetacean", "fish"} or source.endswith("sea_turtle") else set())
