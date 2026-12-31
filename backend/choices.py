"""Everything that is possible for one part of a finished creature, for the panel that opens on a tap. No model call.

Nothing here is a list of its own. The shapes are the entries of library/*.json and the animals; each of them, and every
colour, material and number, is tried on this very creature with the orders of revise.py. What cannot be carried out is
not offered. So a new entry or a new animal shows up by itself. First come the answers Jev found likely for this creature, from the odds that are stored with it.
"""
from __future__ import annotations

import json
import os
import pickle
import re
from collections import OrderedDict
from functools import lru_cache
from hashlib import sha1, sha256
from pathlib import Path
from threading import Lock, local

from .clothes import what_it_is
from .hair import SHADES, human_head, styles as hair_styles
from . import bodies_land, library as L, machines, revise as R
from .crosses import HUMAN
from .clothes import STUFFS
from .phenotype import COLORS, build, linear
from .species import library

# Which answers of Jev speak about which part: the words inside a question's name.
SPEAKS = {"head": ("head", "muzzle", "eyes", "ears", "beak", "trunk", "tusks", "mane"), "face": ("head", "muzzle"), "torso": ("body", "neck", "belly", "back", "shell"), "body": ("body", "belly", "back"), "front": ("arms", "legs", "feet"),
          "hind": ("legs", "feet"), "limb": ("legs", "feet", "arms"), "skin": ("coat", "mane"), "coat": ("coat", "mane"), "extras": ("wings", "horns", "fin"), "crown": ("horns", "ears"), "back": ("back", "wings", "shell", "fin"), "appendage": ("tail", "wings", "horns", "fin"),
          "eye": ("eyes",), "ear": ("ears",), "leg": ("legs",), "arm": ("arms",), "foot": ("feet",), "wing": ("wings",), "horn": ("horns",), **{p: (p,) for p in R.PARTS if p not in {"head", "body", "coat", "back"}}}
# How far a size can be pushed from what the creature was born with, and how each step is called.
STEPS = ((.3, "tiny"), (.55, "much smaller"), (.8, "smaller"), (1.0, "as it was born"), (1.3, "bigger"), (1.7, "much bigger"), (2.4, "huge"), (3.4, "gigantic"))
LONG = {"neck", "legs", "arms", "tail", "mane", "coat", "trunk", "body"}
SIZES = {"body": (("body", "Length"), ("belly", "Belly"), ("weight", "Weight"), ("size", "Whole creature")), "feet": (("feet", "Size"),)}
SKIP = {"main", "tip", "gloss", "color", "owner", "yaw", "material", "over"}


# Pictures: static/parts/<part>/<id>.webp, one for each part and id, drawn by tools/parts-pictures.mjs from the real part.
SHOTS = Path(__file__).resolve().parents[1] / "static/parts"
# The back is one place for everything that stands on it: its own shapes and those of the shell, the wings and the fins.
BACKWARDS = {"back": "Spines, sail and growth", "shell": "Shell, hump and plates", "wings": "Wings", "fin": "Fins"}


@lru_cache(maxsize=20000)
def _hash(path: str, stamp: tuple) -> str: return sha1(Path(path).read_bytes()).hexdigest()[:8]


def pic(part: str, key: str) -> str | None:
    """Where the picture of this part and id is, from static/parts, with a hash of the picture so that an old one is never shown."""
    path = f"{SHOTS}/{part}/{key}.webp"
    try: st = os.stat(path)
    except FileNotFoundError: return None
    return f"{part}/{key}.webp?v={_hash(path, (st.st_mtime_ns, st.st_size))}"


def marked(order: dict) -> dict:
    """The visitor chose this with a finger, not with words."""
    mine = {**order, "who": "you"}; return mine if R.valid([mine]) else order


def rough(x):
    """A shape without its colours, and only as exact as an eye can tell apart in a small picture."""
    if isinstance(x, dict): return tuple(sorted((k, rough(v)) for k, v in x.items() if k not in SKIP))
    if isinstance(x, (list, tuple)): return tuple(rough(v) for v in x)
    return round(x * 2.5) / 2.5 if isinstance(x, float) else x


def shape(ph: dict, part: str):
    """The record of one part in the plan of a creature: what a picture of it depends on."""
    plan, parts = ph["plan"], ph["parts"]; h = (plan.get("heads") or [{}])[0]; axes = h.get("axes") or {}
    if part == "eyes": return tuple(round(x * 4) for x in ph["eye"]["iris"]), str(ph["eye"].get("pupil"))
    if part in {"coat", "mane"}: return ph["cover"], ph["material"], ph["pattern"], tone(ph, ("saddle", "flank", "belly") if part == "coat" else ("ruff", "nape"))
    if part in {"head", "muzzle", "ears", "beak"}:
        if part == "ears": return rough([h.get("part"), h.get("ears"), {k: v for k, v in axes.items() if k.startswith("ear")}])
        return rough([h.get("part"), axes, h.get("beak"), {k: (parts.get(k) or {}).get("kind") for k in ("trunk", "tusks", "whiskers")}, plan["eyes"].get("size")])
    if part in {"legs", "feet", "arms"}: return rough([plan.get("ring"), [{k: l.get(k) for k in ("part", "role", "length", "thick", "foot")} for l in plan.get("limbs") or []]])
    if part == "tail": return rough([plan.get("tail"), parts.get("tail")])
    if part in {"wings", "horns", "trunk", "tusks", "shell"}: return rough([{k: v for k, v in (parts.get(part) or {}).items() if k != "scale"}])
    if part == "fin": return rough([R.fins(ph), (plan.get("tail") or {}).get("fin"), [l["part"] for l in plan.get("limbs") or [] if l["part"] == "flipper"]])
    if part == "back": return rough(plan.get("back"))
    return rough([plan["trunk"], plan.get("rise"), (parts.get("shell") or {}).get("kind")])


def tone(ph: dict, regions, steps: int = 4) -> tuple:
    """These regions of the skin in a few steps of colour: two that look alike give the same answer."""
    return tuple(round(ph["coat"][r][i] ** .45 * steps) for r in regions for i in (0, 1, 2))


def word(key: str) -> str:
    """The plain word for a group of animals, a material or a growth: library/words.json, or the key itself."""
    row = L.load().get("words", {}).get(key); return row["looks"] if row else key.replace("_", " ").capitalize()


def title(ph: dict, part: str) -> str: return MACHINE[part] if "machine" in ph["plan"] and part in MACHINE else "mouth" if part == "muzzle" and ph["plan"].get("thing") else part if part != "coat" else ph["cover"] if ph["cover"] in {"fur", "feathers", "scales"} else "skin"


MACHINE = {"tail": "tail", "coat": "surface", "back": "back", "horns": "top of its head", "muzzle": "face", "ears": "sides of its head", "belly": "chest"}          # what these places are called on a machine
_now = local()                                                  # the creatures already packed for the panel this thread is working on


def frozen(ph: dict) -> bytes | None:
    """This creature packed once, for all the orders that are tried on it. Only while a panel is made: nothing here changes a creature
    after it was tried."""
    memo = getattr(_now, "memo", None)
    if memo is None: return None
    if id(ph) not in memo: memo[id(ph)] = ph, R.dumps(ph)          # the creature is held too, so that its number is not given away
    return memo[id(ph)][1]


def attempt(ph: dict, order: dict) -> tuple[dict | None, dict]:
    """The creature with this order carried out, or None, and what revise.py says about it."""
    report: list = []
    try: after = R.revise(ph, [order], report, frozen(ph))
    except (LookupError, TypeError, ValueError): return None, {"done": False, "note": ""}            # not offered: a choice must never break the creature
    row = report[0] if report else {"done": False, "note": ""}
    return (after if row["done"] else None), row


def lends(source: str, part: str, note: str) -> bool:
    """Whether this animal has such a part itself. The wings of a cat are not a kind of wing, nor the legs of a cobra a kind of leg."""
    return " has no " not in note and not (part == "beak" and R.really(part, source) == "trunk") and (part == "wings" or all(R.there(x, part) for x in (R.donor(source) if source in {HUMAN, "woman"} else R._donor(source), *([R._born(source, None, ())] if source in library() and part in {"legs", "feet"} else []))))      # only looked at, so the cached ones need no copy


def already(row: dict) -> bool: return not row["done"] and str(row.get("note") or "").startswith("It already")


def weight(gene: str, part: str, arms: bool = False) -> float:
    """How much an answer about this gene says about this part: all, something, or nearly nothing."""
    about = [SPEAKS[w] for w in re.split(r"[_\d]+", gene) if w in SPEAKS]
    if arms and part in {"legs", "feet"}: about = [tuple(p for p in x if p not in {"legs", "feet"}) if x is SPEAKS["front"] else x for x in about]      # with free arms, what is in front is an arm
    return 1.0 if any(part in a for a in about) else .3 if about else .6


def answers(genome: dict) -> dict[str, dict]:
    """Jev's stored answers for this creature: {question: {option: probability}}."""
    rows = ((genome.get("judged") or {}).get("answers") or {}).items(); out = {}
    for ask, a in rows:
        p = a.get("probabilities") or a.get("p") or a if isinstance(a, dict) else None
        if isinstance(p, dict) and all(isinstance(v, (int, float)) for v in p.values()): out[ask] = p
    return out


def odds(part: str, genome: dict, decisions: list[dict], among, arms: bool = False) -> dict[str, float]:
    """How likely Jev found these answers for this creature, those about this very part first. Only odds that were stored when it was made."""
    out: dict[str, tuple[float, float]] = {}; plain = {"none", "mix", "neither", "other", "natural", "ordinary"}
    rows = [(str(d.get("gene") or d.get("id") or ""), d.get("probabilities")) for d in decisions if isinstance(d, dict)] + list((genome.get("likeness") or {}).items()) + list(answers(genome).items())
    rows = [(g, p) for g, p in rows if isinstance(p, dict) and p and sum(k in among for k in p) >= .6 * len(set(p) - plain)]      # "skin" is a material only where the other answers are materials too
    if any(weight(g, part, arms) == 1 and max(p.values()) < 1.01 for g, p in rows): rows = [(g, p) for g, p in rows if weight(g, part, arms) == 1]
    for gene, p in rows:
        for key, v in p.items():
            if key in among and isinstance(v, (int, float)) and v >= .05 and weight(gene, part, arms) >= .5: out[key] = max(out.get(key, (0, 0)), (v * weight(gene, part, arms), min(v, 1)))
    return {k: v[1] for k, v in sorted(out.items(), key=lambda x: (-x[1][0], -x[1][1]))}


def rank(likely: dict, key: str) -> int: return list(likely).index(key) if key in likely else len(likely)


def screen(c) -> str: return "#" + "".join(f"{round(255 * min(1, max(0, 12.92 * x if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055))):02x}" for x in c[:3])


def everybody() -> list[str]: return [*library(), HUMAN, "woman", *(k for k in getattr(bodies_land, "ALIENS", {}) if R.valid([{"do": "head", "from": k}]))]


def full(source: str) -> str: return library()[source]["name"] if source in library() else short(source)


@lru_cache(maxsize=1)
def groups() -> dict[str, str]:
    """{animal: the plain name of its group}, in the order of library/groups.json."""
    return {m: re.split(r":|, from ", g["looks"])[0] for g in L.load().get("groups", {}).values() for m in g.get("members", [])}


def group_of(source: str) -> str: return groups().get(source) or word("human" if source in {HUMAN, "woman"} else "other_worlds")


def short(source: str) -> str: return "man" if source == HUMAN else R.called(source)


def orders_of(genome: dict, part: str) -> list[int]:
    """Places in the list of edits that made this part what it is now. Without them it is as it was born."""
    grown = {*BACKWARDS} if part == "back" else {o["do"] for _, e in described(part).values() for o in e.get("build") or []}
    return [i for i, o in enumerate(genome.get("edits") or []) if (o.get("part") or "") == part or o["do"] in grown and "part" not in o or R.belongs(o) == part and not (part == "body" and o.get("part") == "clothes")]


def together(ph: dict, orders: list[dict]) -> tuple[dict | None, str]:
    """The creature with all these orders carried out, one after the other, or None when one of them cannot be."""
    note = ""
    for order in orders:
        after, said = attempt(ph, order)
        if after is None and not already(said): return None, ""
        ph, note = after or ph, note or after and said.get("note") or ""
    return ph, note


def described(part: str, body: dict | None = None, lib: dict | None = None) -> dict[str, tuple[str, dict]]:
    """{id: (question, entry)}: the library's shapes for this part. Its region says so, and within a region the building orders:
    antlers for horns, tall ears for ears, and feelers, which are neither, for both."""
    lib = lib or L.load(); out = {}
    for region, spec in L.regions(body, lib).items():
        parts = spec.get("parts") or [region]
        if part not in parts: continue
        for key, e in L.attachable(region, body, lib).items():
            changes = {R.belongs(o) for o in e.get("build") or [] if isinstance(o, dict)}
            if part in changes or not changes & set(parts): out[key] = f"shape_{region}", e
    return out


def present(ph: dict, orders: list[dict]) -> bool:
    """Whether the creature already has all of this."""
    return all(already(attempt(ph, o)[1]) for o in orders)


def removal(order: dict) -> dict:
    """The order that takes away what this order put on the back."""
    if order["do"] == "over": return marked({"do": "over", "part": order.get("part"), "value": "none"})
    return marked({"do": "fin" if order.get("kind") == "sail" else order["do"], "on": False})


def shelf(part: str, lib: dict, body: dict | None) -> list[tuple[str, str, str, dict]]:
    """(id, question, part it belongs to, entry) of every described shape of this panel."""
    if part != "back": return [(k, ask, part, e) for k, (ask, e) in described(part, body, lib).items()]
    rows = [(k, ask, p, e) for p in BACKWARDS for k, (ask, e) in described(p, body, lib).items()]
    return [*rows, ("plain_fin", "", "fin", {"looks": "A fin along its back", "name": "fin", "build": [{"do": "fin"}]})]


def entries(part: str, genome: dict, ph: dict, lib: dict | None = None) -> list[dict]:
    """The shapes the library describes for this part, with what they look like. An entry belongs to the parts its building orders change."""
    lib = lib or L.load(); told = answers(genome); body = (lib.get("bodies") or {}).get(str((genome.get("judged") or {}).get("body") or "")); done = [{k: v for k, v in o.items() if k != "who"} for o in genome.get("edits") or []]; rows = []; seen = set()
    for key, ask, of, e in shelf(part, lib, body):
        if key in seen or not e.get("build") or not R.valid(e["build"]): continue
        after, note = together(ph, e["build"]); p = told.get(ask, {}).get(key, 0)
        if after is None: continue
        seen.add(key); row = {"id": key, "name": e.get("name") or key.replace("_", " "), "looks": e["looks"], "for": e.get("good_for") or [], "words": e.get("suggests") or [], "group": "library", "orders": [marked(o) for o in e["build"]], "now": all(o in done for o in e["build"]), "pic": pic(part, key), "_": shape(after, of) if any(R.belongs(o) == of for o in e["build"]) else key, **({"sure": round(p, 2)} if p >= .05 else {})}
        if part == "back":                                            # several things stand on a back at once, and each can be taken off again
            row["kind"] = BACKWARDS[of]; row["now"] = row["now"] or present(ph, row["orders"])
            if row["now"]: row["off"] = [removal(o) for o in row["orders"] if o["do"] in {*BACKWARDS, "over"}]
        rows.append(row)
    return sorted(rows, key=lambda r: -r.get("sure", 0))


def forms(ph: dict, lib: dict | None = None) -> list[dict]:
    """The body of a thing that has come to life can become any other thing. Its face, its skin and what it holds stay."""
    now = ph["plan"]["thing"]; rows = []
    for key, e in (lib or L.load())["things"].items():
        order = {"do": "thing", "value": key}; after, _ = attempt(ph, order); same = (after or ph)["plan"]["thing"] == now
        rows.append({"id": key, "name": key.replace("_", " "), "looks": e["looks"], "for": [], "words": [], "group": "library", "orders": [marked(order)], "pic": None, **({"now": True, "sure": None} if same else {})})
    return sorted(rows, key=lambda r: "sure" not in r)


def pieces(part: str, genome: dict, ph: dict) -> list[dict]:
    """What can stand in this place of a machine (library/machines.json), group by group, with what Jev thought of it when the machine was made."""
    told = answers(genome); rows = []
    for slot, key, e, now in machines.options(part, ph):
        order = {"do": "machine", "part": slot, "value": key}; p = told.get(f"machine_{slot}", {}).get(key, 0)
        rows.append({"id": key, "name": key.replace("_", " "), "looks": e["looks"], "for": [], "words": [], "group": "library", "kind": machines.slots()[slot]["title"], "orders": [marked(order)], "pic": None, **({"now": True} if now else {}), **({"sure": round(p, 2)} if p >= .05 else {})})
    return rows + [{**r, "kind": "Another thing altogether"} for r in forms(ph) if part == "body" and not r.get("now")]


def shapes(part: str, genome: dict, decisions: list[dict], ph: dict, lib: dict | None = None) -> list[dict]:
    """Every shape this part can have: Jev's likely ones first, then what the library describes, then all animals by group, the creature's own group first."""
    if part not in R.DO: return []
    if "machine" in ph["plan"]: return pieces(part, genome, ph)
    if part == "body" and ph["plan"].get("thing"): return forms(ph, lib)
    made = entries(part, genome, ph, lib); last = next((o for o in reversed(genome.get("edits") or []) if o["do"] == part), {}); sources = [s for s in genome.get("sources") or [] if s in library() or s == HUMAN]
    born = shape(ph, part); likely = odds(part, genome, decisions, set(everybody()), R.there(ph, "arms") and not ph["plan"].get("ring")); own = {group_of(s) for s in sources}; order_of = {g: i for i, g in enumerate(dict.fromkeys(groups().values()))}; rows = []
    for s in everybody():
        order = {"do": part, "from": s}; after, said = attempt(ph, order)
        if not after and not already(said) or not lends(s, part, said.get("note") or ""): continue
        row = {"id": s, "name": short(s), "group": group_of(s), "now": last.get("from") == s or not last and R.there(ph, part) and (s in sources or s in likely) and shape(after or ph, part) == born, "pic": pic(part, s), "_": shape(after or ph, part), "own": group_of(s) in own}
        if R.lent(part, s): row["lent"] = True                        # not its own shape: found by name, and said to be only the nearest one
        if full(s).lower() != row["name"]: row["full"] = full(s)
        if after and said.get("note"): row["note"] = said["note"]
        if s in likely: row["sure"] = round(likely[s], 2)
        elif s in sources: row["sure"] = None
        rows.append(row)
    if len(rows) > 20 and len({r["_"] for r in rows}) == 1: rows = []           # whose it is makes no difference here
    place = {s: i for i, s in enumerate(dict.fromkeys([*likely, *sources]))}
    rows.sort(key=lambda r: (0, place[r["id"]]) if "sure" in r else (1, 0) if r.get("own") else (2, order_of.get(r["group"], 99)))
    if part != "back":
        for r in [r for r in [*made, *rows] if r["now"]][1:]: r["now"] = False
    look = lambda r: (r["pic"] or r["id"]).rsplit("=", 1)[-1]; seen: dict = {look(r): r["id"] for r in reversed(made)}
    for r in sorted(rows, key=lambda r: ("lent" in r, "note" in r)): seen.setdefault(look(r), r["id"])            # the one that is shown is one that needs no excuse
    for r in rows:                                                    # two animals whose pictures are the very same: one of them is shown, the other is found by name
        if seen[look(r)] != r["id"] and "sure" not in r and not r["now"]: r["like"] = seen[look(r)]
    for r in [*made, *rows]:
        for k in ("_", "own", *(() if r["now"] else ("now",))): r.pop(k, None)
    return sorted(made + rows, key=lambda r: "sure" not in r)


def colours(part: str, genome: dict, decisions: list[dict], ph: dict) -> list[dict]:
    likely = odds(part, genome, decisions, set(COLORS)); last = next((o["value"] for o in reversed(genome.get("edits") or []) if o["do"] == "paint" and o.get("part") == part), None); out = []
    if not attempt(ph, {"do": "paint", "part": part, "value": "magenta"})[0]: return []
    for value, code in sorted(COLORS.items(), key=lambda x: rank(likely, x[0])):
        out.append({"id": value, "name": R.called_shade(value).capitalize(), "hex": "#" + code, "order": marked({"do": "paint", "part": part, "value": value}), **({"sure": round(likely[value], 2)} if value in likely else {}), **({"now": True} if value == last else {})})
    return out + [{"id": v, "name": v.capitalize(), "order": marked({"do": "paint", "part": part, "value": v})} for v in ("darker", "lighter")]


def stuffs(part: str, genome: dict, decisions: list[dict], ph: dict) -> tuple[list[dict], list[dict]]:
    """What the part can be made of, and what can grow on it."""
    def rows(kind: str, values, name) -> list[dict]:
        likely = odds(part, genome, decisions, set(values)); last = next((o["value"] for o in reversed(genome.get("edits") or []) if o["do"] == kind and (o.get("part") or "coat") in {part, "all" if part == "coat" else part}), None); out = []
        for v in sorted(values, key=lambda v: rank(likely, v)):
            order = {"do": kind, "part": ("all" if part == "coat" else part) if kind == "over" else part, "value": v}; after, said = attempt(ph, order)
            if after or already(said): out.append({"id": v, "name": name(v), "pic": pic("ball", v), "hex": screen(linear(R.MATERIAL_TONE[v][0]) if v in R.MATERIAL_TONE else ph["coat"]["flank"]), "order": marked(order), **({"sure": round(likely[v], 2)} if v in likely else {}), **({"now": True} if v == last or already(said) or not last and kind == "cover" and v == (ph["cover"] if ph["material"] in {None, "none", "natural", ph["cover"]} else ph["material"]) else {})})
        return out
    made = rows("cover", R.MATERIALS, word); grows = rows("over", R.OVERS, word)
    if attempt(ph, {"do": "over", "part": "all" if part == "coat" else part, "value": "none"})[0]: grows.insert(0, {"id": "none", "name": "Nothing on it", "pic": pic("ball", "none"), "order": marked({"do": "over", "part": "all" if part == "coat" else part, "value": "none"})})
    return made, grows


def amount(ph: dict, part: str) -> int:
    if "machine" in ph["plan"]:
        from .asked import have
        return have(ph, part)
    plan = ph["plan"]; limbs = plan.get("limbs") or []
    if part == "eyes": return plan["eyes"]["count"]
    if part == "head": return len(plan.get("heads") or [])
    if part == "tail": return int(R.there(ph, "tail")) + len(plan.get("tails") or [])
    if part == "wings": return 2 * (ph["parts"].get("wings") or {}).get("pairs", 0)
    if part == "horns": row = ph["parts"].get("horns"); return 0 if not row else row.get("count", 2)
    if part in {"legs", "arms"} and plan.get("ring"): return plan["ring"]["count"]
    n = 2 * sum(1 for l in limbs if l["role"] == part[:-1] and l["part"] != "flipper"); return n + (2 if part == "arms" and "bust_" in (R.person(plan) or {"part": ""})["part"] else 0)


def counts(part: str, ph: dict) -> dict | None:
    """Every number of this part the body can really carry."""
    if part not in R.COUNTS: return None
    now = amount(ph, part); fits = []
    for n in range(0, 13):
        order = {"do": "count", "part": part, "n": n}; after, _ = attempt(ph, order)
        if n == now or after and amount(after, part) == n: fits.append({"n": n, "order": marked(order)})
    return {"now": now, "fits": fits} if len(fits) > 1 else None


def sizes(part: str, genome: dict, decisions: list[dict], ph: dict | None = None) -> list[dict]:
    """Sliders. The middle is the size the creature was born with, so the same step always means the same size."""
    out = []; edits = genome.get("edits") or []
    for key, title in SIZES.get(part, ((part, "Length" if part in LONG else "Size"),)):
        if key not in R.SCALES: continue
        rest = [o for o in edits if not (o["do"] == "scale" and o.get("part") == key)]; base = ph if ph and rest == edits else build({**genome, "edits": rest}, decisions); steps, before = [], None
        for by, word in STEPS:
            order = {"do": "scale", "part": key, "by": by}; after = base if by == 1 else attempt(base, order)[0]
            if after is None: continue
            plain = {k: v for k, v in after.items() if k != "why"}
            if plain == before:                                      # it cannot get any further in this direction
                if by <= 1: steps.pop()
                else: continue
            before = plain; words = word.replace("bigger", "longer").replace("smaller", "shorter").replace("huge", "very long").replace("tiny", "very short").replace("gigantic", "endless") if title == "Length" else word.replace("bigger", "heavier").replace("smaller", "thinner").replace("huge", "very heavy").replace("tiny", "skin and bone").replace("gigantic", "enormous") if key == "weight" else word
            steps.append({"by": by, "words": words, "order": marked(order) if by != 1 else None})
        if len(steps) < 2: continue
        now = 1.0
        for o in edits: now *= o.get("by", o.get("to", 1)) if o["do"] == "scale" and o.get("part") == key else 1
        out.append({"part": key, "title": title, "steps": steps, "now": min(range(len(steps)), key=lambda i: abs(steps[i]["by"] - now))})
    return out


def bare_back(ph: dict) -> list[dict]:
    """What has to go for the back to be bare."""
    return [marked(o) for o in ({"do": p, "on": False} for p in BACKWARDS) if attempt(ph, o)[0]]


# Which things worn or held are offered when a part is tapped: the places they sit at.
WEARS = {"head": ("head", "eyes", "lip"), "eyes": ("eyes",), "ears": ("head",), "muzzle": ("lip",), "beak": ("lip",), "neck": ("neck",), "body": ("neck", "back", "waist"), "arms": ("hand",), "horns": ("head",), "coat": ("head", "eyes", "lip", "neck", "back", "waist", "hand")}


def things(part: str, ph: dict, lib: dict | None = None) -> dict:
    """The group "Worn": everything that can sit at this part (what is on it can be taken off), and the colours of what is on it."""
    lib = lib or L.load(); worn = {w["id"]: w for w in ph.get("worn") or []}; rows, tints = [], []
    for key, entry in lib["worn"].items():
        if entry["at"] not in WEARS.get(part, ()): continue
        now = key in worn; order = {"do": "don", "value": key, **({"on": False} if now else {})}
        if attempt(ph, order)[0] is None: continue
        name = what_it_is(key, lib["worn"])
        rows.append({"id": key, "looks": entry["looks"], "name": name, "pic": pic("worn", key), "now": now, "order": marked(order), "note": f"{LABELS[entry['at']]}: {'no ' if now else ''}{name}. You chose this."})
        if now: tints.append({"id": key, "name": entry.get("name") or key.replace("_", " "), "colours": [{"id": c, "name": word(c), "hex": "#" + h, "now": worn[key]["colour"] == c, "order": marked({"do": "don", "value": key, "color": c})} for c, h in COLORS.items()]})
    hair, dyes = locks(part, ph, lib)
    return {"worn": rows, "hair": hair, "tints": tints + dyes, **clothing(part, ph, lib)}


LABELS = {"head": "Hat", "eyes": "Glasses", "lip": "On its face", "neck": "At its neck", "back": "On its back", "waist": "At its waist", "hand": "In its hand"}


def locks(part: str, ph: dict, lib: dict) -> tuple[list, list]:
    """Hair and beards, where a human head or its mouth is tapped: every style, taking it off, and the colours of what is there."""
    rows, tints = [], []
    if part not in {"head", "muzzle"} or not human_head(ph): return rows, tints
    for which in (("hair", "beard") if part == "head" else ("beard",)):
        had = ph.get(which)
        order = lambda style, colour: {"do": which, "value": style, **({"color": colour} if colour else {})}
        for key, looks in [*hair_styles(which, lib).items(), *([("none", f"No {which}")] if had else [])]:
            now = bool(had) and had["style"] == key; new = order(key, had["colour"] if had and key != "none" else None)
            if not now and attempt(ph, new)[0] is None: continue
            rows.append({"id": key if key != "none" else f"no_{which}", "looks": looks, "name": looks, "pic": pic("hair", key) if key != "none" else None, "now": now, "order": marked(new), "note": f"{which.capitalize()}: {looks[0].lower()}{looks[1:]}. You chose this."})
        if had: tints.append({"id": which, "name": which, "colours": [{"id": c, "name": word(c), "hex": "#" + SHADES.get(c, h), "now": had["colour"] == c, "order": marked(order(had["style"], c)), "note": f"{which.capitalize()}: {word(c).lower()}. You chose this."} for c, h in COLORS.items() if c in {*SHADES, "cobalt", "violet", "pink", "emerald"}]})
    return rows, tints


def clothing(part: str, ph: dict, lib: dict) -> dict:
    """The clothes, where a trunk, arm, leg or coat is tapped: which outfit, of what, and off where that is allowed."""
    if part not in {"body", "arms", "legs", "coat"}: return {"clothes": [], "stuffs": [], "dyes": []}
    had = ph.get("clothes") or {}; rows, stuffs = [], []
    for key, entry in lib["garments"].items():
        order = {"do": "dress", "value": key, "part": "clothes"}; now = had.get("kind") == key
        if now or attempt(ph, order)[0] is not None: rows.append({"id": key, "looks": entry["looks"], "now": now, "order": marked(order)})
    if had:
        off = {"do": "dress", "on": False}
        if attempt(ph, off)[0] is not None: rows.append({"id": "none", "looks": "No clothes", "now": False, "order": marked(off)})
        for key, looks in STUFFS.items():
            stuffs.append({"id": key, "name": looks, "now": had.get("material") == key, "order": marked({"do": "dress", "stuff": key, "part": "clothes"})})
    return {"clothes": rows, "stuffs": stuffs, "dyes": [{"id": c, "name": word(c), "hex": "#" + h, "now": False, "order": marked({"do": "paint", "part": "clothes", "value": c})} for c, h in COLORS.items()] if had else []}


# Whole answers, kept in memory only, never on disk and never in a log. Pickled, so every caller gets an object of its own.
CACHE_BYTES = 32 * 1024 * 1024
_answers: OrderedDict[bytes, bytes] = OrderedDict()
_held, _lock = 0, Lock()


def choices(part: str, genome: dict, decisions: list[dict] | None, phenotype: dict | None = None, lib: dict | None = None) -> dict:
    """`everything`, remembered for the same part, genome and history. With a creature or a library of the caller's own, nothing is remembered."""
    global _held
    if phenotype is not None or lib is not None: return everything(part, genome, decisions, phenotype, lib)
    key = sha256(json.dumps([part, genome, decisions or []]).encode()).digest()          # keys stay in their order: it can decide a tie
    with _lock:
        kept = _answers.get(key)
        if kept is not None: _answers.move_to_end(key)
    if kept is not None: return pickle.loads(kept)
    out = everything(part, genome, decisions); kept = pickle.dumps(out, -1); size = len(key) + len(kept)
    with _lock:
        if key not in _answers and size <= CACHE_BYTES:
            _answers[key] = kept; _held += size
            while _held > CACHE_BYTES: old, gone = _answers.popitem(last=False); _held -= len(old) + len(gone)
    return out


def everything(part: str, genome: dict, decisions: list[dict] | None, phenotype: dict | None = None, lib: dict | None = None) -> dict:
    _now.memo = {}; age = R.SCULPTED.set(genome.get("sculpted"))          # what is tried on a saved creature is borrowed from the sculptures of its own time
    try: return panel(part, genome, decisions, phenotype, lib)
    finally: _now.memo = None; R.SCULPTED.reset(age)


def panel(part: str, genome: dict, decisions: list[dict] | None, phenotype: dict | None, lib: dict | None) -> dict:
    """All a visitor can do to this part without asking anybody. `reset` names the edits to leave out."""
    decisions = decisions or []; ph = phenotype or build(genome, decisions); gone = {"do": part, "on": False}; made, grows = stuffs(part, genome, decisions, ph)
    mark = {k: v for k, v in marked({"do": "tail"}).items() if k != "do"}
    here = lambda p: p == "back" and "machine" not in ph["plan"] or R.there(ph, p)                     # every body has a back
    made, grows = ([], []) if "machine" in ph["plan"] else (made, grows)          # what a machine is made of is its finish, among the shapes of its surface
    off = bare_back(ph) if part == "back" and "machine" not in ph["plan"] else [marked(gone)] if R.there(ph, part) and part in R.DO and attempt(ph, gone)[0] else []
    return {"part": part, "name": title(ph, part), "mark": mark, "there": here(part), "parts": [{"part": p, "name": title(ph, p), "there": here(p)} for p in R.PARTS if "machine" not in ph["plan"] or here(p) or p in MACHINE], **({"places": True} if "machine" in ph["plan"] else {}),
            "shapes": shapes(part, genome, decisions, ph, lib), "sizes": sizes(part, genome, decisions, None if phenotype else ph) if R.there(ph, part) else [], "colours": colours(part, genome, decisions, ph), "materials": made, "coverings": grows, "count": counts(part, ph),
            "remove": off or None, "reset": orders_of(genome, part), **things(part, ph, lib)}


# --- what tools/parts-pictures.mjs has to draw -----------------------------------------------------------------------

# Plain creatures to try an order on when the animal itself cannot take it.
PLAIN = ("red_fox", HUMAN, "great_white_shark", "golden_eagle", "lion")


def jobs():
    """What the panel offers for a new creature, and after it what it offers only for one that was saved before the animals had bodies of their own."""
    seen = set()
    for age in (1, None):
        was = R.SCULPTED.set(age)
        try:
            for part, key, ph in drawn_of():
                if (part, key) not in seen: seen.add((part, key)); yield part, key, ph
        finally: R.SCULPTED.reset(was)


def drawn_of():
    """(panel part, id, plan of a creature that has exactly this): one picture for every part and every id that a panel can offer.
    An animal's part is drawn on that animal, after the very order the panel sends."""
    plain = [R.donor(s) for s in PLAIN]
    for part in R.PARTS:
        for s in everybody():
            own = R.donor(s); whole = R.born(s) if s in library() else own; order = {"do": part, "from": s}       # what lends the part stands on four legs; the picture shows the animal as it is
            for base in (own, *plain):
                after, said = attempt(base, order)
                if (after or already(said)) and lends(s, part, said.get("note") or ""):
                    # An animal that has the part is its own best picture, and one creature then serves all its parts: far fewer to build.
                    mine = s != "woman" and part not in {"wings", "fin"} and (part in {"coat", "eyes"} or R.there(own, part)); real = whole if part in {"coat", "eyes"} or R.there(whole, part) else own
                    if part == "wings" and whole is not own: after = attempt(whole, order)[0] or after
                    yield part, s, real if mine else after or base; break
        done = set(everybody())
        for key, _, _, e in shelf(part, L.load(), None):
            made = e.get("build") or []
            if key in done or not made or not R.valid(made): continue
            done.add(key); first = [R.donor(o["from"]) for o in made if o.get("from")]
            for base in (*first, *plain):
                after, _ = together(base, made)
                if after: yield part, key, after; break
    skin = next(ph for s in library() if (ph := R.donor(s))["cover"] == "skin")
    for kind, values in (("cover", R.MATERIALS), ("over", [*R.OVERS, "none"])):
        for v in values: yield "ball", v, attempt(skin, {"do": kind, "part": "coat" if kind == "cover" else "all", "value": v})[0] or skin
    # Somebody who stands upright, so that everything has its place.
    someone = build({"concept_type": "ordinary", "sources": ["human"], "body_scheme": "upright_two_legs", "leg_count": "two", "arm_count": "two", "surface": "skin", "human_build": "woman", **{f"owner_{k}": "human" for k in ("head", "torso", "front_limbs", "hind_limbs", "skin", "tail", "extras")}}, [])
    for key in L.load()["worn"]: yield "worn", key, attempt(someone, {"do": "don", "value": key})[0] or someone
    for which in ("hair", "beard"):
        for key in hair_styles(which): yield "hair", key, attempt(someone, {"do": which, "value": key})[0] or someone


if __name__ == "__main__":
    import json
    import sys
    for part, key, ph in jobs(): sys.stdout.write(json.dumps({"part": part, "id": key, "ph": {**ph, "why": {}, "explain": {}}}) + "\n")
