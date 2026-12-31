"""Who wears clothes, which, and the things worn and held. Nothing here is painted on the body: both are meshes of their own."""
from __future__ import annotations

PLAIN = "59616b"          # cloth nobody said a colour for


def wear(ph: dict, colour: str | None) -> None:
    """Remember the garment. It is a layer of its own over the skin (static/forge3d/skin/garments.js): nothing done to the skin can take it off."""
    from .phenotype import COLORS, linear
    ph["clothes"] = {"kind": "tee", "material": "cloth", "color": [round(x, 5) for x in linear(COLORS.get(colour) or PLAIN)]}


# What clothes can be made of; how each answers to light is in garments.js. Which outfits there are is in library/garments.json.
STUFFS = {"cloth": "Plain woven cloth", "leather": "Leather", "silk": "Silk, with a soft shine", "metal": "Metal"}


def outfit_name(clothes: dict) -> str:
    from .library import load
    row = load()["garments"].get(clothes.get("kind")) or {}
    return row.get("name") or "clothes"


def bare(ph: dict) -> bool:
    """Whether a person's own skin or a woman's figure would show without the clothes. Those stay covered."""
    from .revise import person
    who = person(ph["plan"]); own = ph["second"] if who and who.get("owner") and ph["second"] else ph
    return bool(who) and (not who.get("beast") or own["cover"] in {"skin", "wet"} or who["part"].endswith("_woman"))


def dressed(ph: dict, named: bool, human_skin: bool) -> bool:
    """Whether this body wears something. An animal that only stands like a person (`beast`) wears its own coat, unless somebody named
    clothes for it, or what would show is a person's skin or a woman's figure: those stay covered."""
    from .revise import person
    who = person(ph["plan"]); return bool(who) and (not who.get("beast") or named or human_skin or who["part"].endswith("_woman"))


# --- things worn and held -------------------------------------------------------------------------------------------
# library/worn.json says what there is; static/forge3d/skin/wear.js makes the shapes. One thing at each place, four at most
# (WORN_EVER), for a new creature as after edits; only what is in the way comes off.

WORN_EVER = 4


UPRIGHT = {"back", "waist"}                     # what hangs on the back or round the waist is cut for the body of a person


def upright(ph: dict) -> bool:
    from .revise import person
    return bool(person(ph["plan"]))


def own_tie(ph: dict) -> bool:
    """A suit comes with a tie, unless something else is worn round the neck or it was taken off."""
    c = ph.get("clothes") or {}; return c.get("kind") == "suit" and not c.get("no_tie") and not any(w["id"] in {"tie", "bow_tie"} or w["at"] == "neck" for w in ph.get("worn") or [])


def don(ph: dict, o: dict) -> tuple[str, str | None]:
    """Put a thing on, give it another colour, or take it (or everything) off."""
    from .library import load
    from .phenotype import COLORS, linear
    from .revise import SCULPTED, Cannot, there
    things, worn = load()["worn"], ph.get("worn") or []
    what, colour = o.get("value"), o.get("color")
    name = lambda i: what_it_is(i, things)
    if o.get("on") is False:
        left = [w for w in worn if what != "all" and w["id"] != what]
        tied = what in {"tie", "all"} and (ph.get("clothes") or {}).get("kind") == "suit" and not ph["clothes"].get("no_tie") and (own_tie(ph) or len(left) < len(worn))
        if len(left) == len(worn) and not tied: raise Cannot("It wears no such thing.")
        if tied: ph["clothes"]["no_tie"] = True          # nor does the one the suit comes with show up in its place
        ph["worn"] = left; return "Nothing worn" if what == "all" else f"No {name(what)}", None
    row = things[what]
    at = "hand" if row.get("mouth") and row["at"] in UPRIGHT and not upright(ph) and not there(ph, "arms") and there(ph, "muzzle") else row["at"]          # nothing to hang it on: it goes where a dog carries things
    pack = what == "backpack" and SCULPTED.get() and bool(ph["plan"]["heads"])          # it lies on the back of an animal too
    mouth = at == "hand" and not there(ph, "arms")                                     # no hands: it carries things as a dog does
    if mouth and not there(ph, "muzzle"): raise Cannot(f"It has no hand to hold {an(name(what))}.")
    if at in UPRIGHT and not upright(ph) and not pack: raise Cannot(f"Only a body that stands upright can wear {an(name(what))}.")
    if row["at"] != "hand" and not ph["plan"]["heads"] and "machine" not in ph["plan"] and not (ph["plan"].get("thing") and row["at"] in {"head", "eyes"}): raise Cannot(f"It has no head to carry {an(name(what))}.")
    if row["at"] == "eyes" and not ph["plan"]["eyes"]["count"]: raise Cannot(f"It has no eyes, so {an(name(what))} would hang on nothing.")
    had = next((w for w in worn if w["id"] == what), None)
    if had and (not colour or had["colour"] == colour): raise Cannot(f"It already has {an(name(what))}.")
    colour = colour or (had or {}).get("colour") or row["colour"]
    thing = {"id": what, "shape": row["shape"], "at": at, "colour": colour, "color": [round(x, 5) for x in linear(COLORS[colour])], "trim": [round(x, 5) for x in linear(COLORS[row["trim"]])], **({"lies": 1} if pack and not upright(ph) else {}), **({"much": 1.8} if at == "hand" and row["at"] in UPRIGHT and SCULPTED.get() else {})}
    if had: ph["worn"] = [thing if w["id"] == what else w for w in worn]; return f"Its {name(what)} is {colour.replace('_', ' ')} now", None
    # Only what sits where the new thing goes comes off: nothing is lost that nobody asked to lose. Where that would make five
    # things (both on the face, and one each elsewhere), the other thing on the face makes way, or a thing has to be taken off first.
    gone = [w for w in worn if w["at"] == at]
    if len(worn) - len(gone) >= WORN_EVER:
        gone = [w for w in worn if w["at"] in PLACES["face"][0] and row["at"] in PLACES["face"][0]]
        if not gone: raise Cannot("It wears four things already. One has to come off first.")
    ph["worn"] = [w for w in worn if w not in gone] + [thing]
    return f"It wears {an(name(what))}" if at != "hand" else f"It holds {an(name(what))}{(' with its trunk' if there(ph, 'trunk') and (ph['parts'].get('trunk') or {'kind': 'trunk'})['kind'] == 'trunk' else ' in its mouth') if mouth and not any(l["role"] == "arm" for l in ph["plan"].get("limbs") or []) else ''}", " ".join(f"The {name(w['id'])} came off." for w in gone) or None


# Two colours nearer than this (as the eye tells them apart: 0 the same, 1 black and white) and one is lost on the other.
NEAR = .30
DARK = .36          # below this lightness a garment is dark, and keeps being dark
# What lies behind a thing at each place, as regions of the coat. The rest of the skin behind it is what else is worn there.
BEHIND = {"head": ("forehead",), "eyes": ("eyering", "bridge", "cheek", "muzzle"), "lip": ("muzzle", "chin"), "neck": ("throat", "ruff", "belly", "flank"), "waist": ("flank", "belly", "leg_upper"), "back": ("saddle", "flank"), "hand": ("flank", "leg_upper")}
FACE = {"head", "eyes", "lip"}


def seen(c: list[float]) -> tuple[float, float, float]:
    """A linear colour as lightness and two hues (OKLab), the hues weighted so that red on black counts as different."""
    r, g, b = c[:3]; l, m, s = ((.4122 * r + .5363 * g + .0515 * b) ** (1 / 3), (.2119 * r + .6807 * g + .1074 * b) ** (1 / 3), (.0883 * r + .2817 * g + .6300 * b) ** (1 / 3))
    return .2105 * l + .7936 * m - .0041 * s, 1.6 * (1.9780 * l - 2.4286 * m + .4506 * s), 1.6 * (.0259 * l + .7828 * m - .8087 * s)


def apart(a: list[float], b: list[float]) -> float: return sum((x - y) ** 2 for x, y in zip(seen(a), seen(b))) ** .5


def distinct(colour: list[float], under: list[list[float]], was: tuple | None = None, enough: float = NEAR) -> tuple[list[float], str | None]:
    """This colour, or the nearest shade of it that nothing behind it swallows. A shade it had before an edit (`was`: the colour, its shade, the word for it) stays while it can still be seen."""
    least = lambda c: min((apart(c, u) for u in under), default=1)
    if was and was[0] == colour and least(was[1]) >= .6 * enough: return was[1], was[2]
    if least(colour) >= enough: return colour, None
    true = [([x * .22 for x in colour], "darker"), ([min(1, x * 2.2) for x in colour], "brighter"), ([x * min(4.5, 1 / max(*colour, .01)) for x in colour], "brighter")]; mixed = lambda t: ([x + (1 - x) * t for x in colour], "paler")
    best = lambda rows: max(rows, key=lambda q: least(q[0])); first = lambda rows, share=1.0: next((q for q in rows if least(q[0]) >= share * enough), None)
    # Its own colour, lighter or darker, comes first. Mixed with white it fades, and nearly white or nearly black it is lost: those come last.
    shade = first(true) or first([best([(colour, None), *true])], .75) or first([mixed(.30), mixed(.55)]) or first([best([*true, mixed(.30), mixed(.55)])], .5) or best([*true, mixed(.55), mixed(.85), ([x * .06 for x in colour], "darker")])
    return ([round(x, 5) for x in shade[0]], shade[1]) if least(shade[0]) > least(colour) + .03 else (colour, None)


def stand_out(ph: dict, said: set[str], was: dict | None = None) -> dict:
    """Clothes, or a thing worn, in nearly the colour of what lies behind them cannot be seen: they take a darker or a paler shade, and the
    tree says so. A colour the visitor named (`said`: the things it was named for, "clothes" among them) stays as it is.
    Returns what was chosen, so that an edit to something else does not choose again."""
    from .library import load
    from .revise import SCULPTED, person
    chosen, was = {}, was or {}
    if SCULPTED.get() and ph.get("material") == "energy": said = {*said, "clothes"}          # a body of light is seen beside any cloth
    plan = ph.get("plan") or {}; heads = plan.get("heads") or []; other = (ph.get("second") or {}).get("coat"); face = other if other and heads and heads[0].get("owner") else ph["coat"]; body = other if other and (person(plan) or plan.get("trunk") or {}).get("owner") else ph["coat"]
    skin = lambda coat, names: [coat[r][:3] for r in names if len(coat.get(r) or []) >= 3]; cloth = ph.get("clothes")
    tell = lambda part, text: ph["why"].setdefault(part, []).append({"text": text, "kind": "code", "gene": None})
    if cloth and cloth.get("parts") and was.get("clothes") and was["clothes"][0] == cloth["color"]:          # one piece of it was coloured by hand: the rest keeps the shade it had
        chosen["clothes"] = was["clothes"]; ph["clothes"] = cloth = {**cloth, "color": was["clothes"][1]}
    if cloth and "clothes" not in said and not cloth.get("parts"):
        under = skin(body, ("flank", "leg_upper", "throat")); near = lambda c: min((apart(c, u) for u in under), default=1)
        if seen(cloth["color"])[0] < DARK and near(cloth["color"]) < NEAR:          # black on black stays black: charcoal, drawn round by a lighter hem and with a sheen, never a light grey
            ph["clothes"] = cloth = {**cloth, "color": [round(x + (1 - x) * .022, 5) for x in cloth["color"]], "hem": [round(x + (1 - x) * .30, 5) for x in cloth["color"]]}; tell("body", "Its dark clothes have a lighter hem, so that they show against its dark skin"); shade, way = cloth["color"], None
        else: shade, way = distinct(cloth["color"], under, was.get("clothes")); chosen["clothes"] = (cloth["color"], shade, way)
        if way: ph["clothes"] = cloth = {**cloth, "color": shade}; tell("body", f"Its clothes are {way} than first chosen, so that they show against its skin")
    for i, w in enumerate(worn := ph.get("worn") or []):
        entry, at = load()["worn"][w["id"]], w["at"]
        if w["id"] in said or entry.get("keeps"): continue
        under = skin(face if at in FACE else body, BEHIND[at])
        if at == "hand": under += [cloth["color"]] if cloth else []          # it hangs before the legs and the body
        elif at not in FACE and cloth: under = [cloth["color"], *(skin(body, ("throat",)) if entry.get("high") else [])]          # `high`: it sits at the throat, above a collar
        under += [ph[k]["color"] for k in ("beard",) if at in {"neck", "lip"} and ph.get(k)]
        shade, way = distinct(w["color"], under, was.get(w["id"]), .6 * NEAR if at == "hand" else NEAR)          # in the hand it is seen mostly against the open
        chosen[w["id"]] = (w["color"], shade, way)
        if way: worn[i] = {**w, "color": shade}; name = what_it_is(w["id"], load()["worn"]); tell("head", f"Its {name} {'are' if many(name) else 'is'} {way} than {w['colour'].replace('_', ' ')}, so that {'they show' if many(name) else 'it shows'} against what is behind")
    return chosen


def what_it_is(key: str, things: dict) -> str:
    return things[key].get("name") or key.replace("_", " ")


def many(name: str) -> bool: first = name.split(" of ")[0]; return first.endswith("s") and not first.endswith("ss") and " and " not in name          # glasses, but a bunch of flowers


def an(name: str) -> str:
    return name if many(name) else f"{'an' if name[0] in 'aeiou' else 'a'} {name}"


# Where a thing sits, as the questions put it: the places of the entries, and the words for them.
PLACES = {"head": (("head",), "wear on its head"), "face": (("eyes", "lip"), "wear on its face"), "neck": (("neck",), "wear at its neck"), "body": (("back", "waist"), "wear on its back or at its waist"), "hand": (("hand",), "carry in its hand")}
NOTHING = "nothing"
TINTED = {"head": "hat", "neck": "thing at the neck", "hand": "thing in the hand"}      # the places whose colour is asked


def stands_for(key: str) -> str:
    """What a thing worn or carried makes people think of."""
    from .library import load
    return ", ".join(load()["worn"][key]["suggests"])


def things() -> dict[str, str]:
    """Everything it could wear or hold, by its name."""
    from .library import load
    return {k: what_it_is(k, load()["worn"]) for k in load()["worn"]}


def shelf_of_things() -> str: return ", ".join(things().values())


def choices(place: str) -> dict[str, str]:
    from .library import load
    return {k: f"{e['looks']}, to {e['good_for'][0]}" for k, e in load()["worn"].items() if e["at"] in PLACES[place][0]}
