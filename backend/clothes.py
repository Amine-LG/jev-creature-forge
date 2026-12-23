"""Who wears clothes, which, and the things worn and held. Nothing here is painted on the body: both are meshes of their own."""
from __future__ import annotations

def wear(ph: dict, colour: str | None) -> None:
    """Remember the garment. It is a layer of its own over the skin (static/forge3d/skin/garments.js): nothing done to the skin can take it off."""
    from .phenotype import COLORS, linear
    ph["clothes"] = {"kind": "tee", "material": "cloth", "color": [round(x, 5) for x in linear(COLORS.get(colour) or "59616b")]}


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
# library/worn.json says what there is; static/forge3d/skin/wear.js makes the shapes. A new creature wears at most two, one at each
# place (WORN_MOST); edits may add up to four (WORN_EVER), and only what is in the way comes off.

WORN_MOST, WORN_EVER = 2, 4


UPRIGHT = {"back", "waist"}                     # what hangs on the back or round the waist is cut for the body of a person


def upright(ph: dict) -> bool:
    from .revise import person
    return bool(person(ph["plan"]))


def don(ph: dict, o: dict) -> tuple[str, str | None]:
    """Put a thing on, give it another colour, or take it (or everything) off."""
    from .library import load
    from .phenotype import COLORS, linear
    from .revise import Cannot, there
    things, worn = load()["worn"], ph.get("worn") or []
    what, colour = o.get("value"), o.get("color")
    name = lambda i: what_it_is(i, things)
    if o.get("on") is False:
        left = [w for w in worn if what != "all" and w["id"] != what]
        if len(left) == len(worn): raise Cannot("It wears no such thing.")
        ph["worn"] = left; return "Nothing worn" if what == "all" else f"No {name(what)}", None
    row = things[what]
    if row["at"] == "hand" and not there(ph, "arms"): raise Cannot(f"It has no hand to hold {an(name(what))}.")
    if row["at"] in UPRIGHT and not upright(ph): raise Cannot(f"Only a body that stands upright can wear {an(name(what))}.")
    if row["at"] != "hand" and not ph["plan"]["heads"]: raise Cannot(f"It has no head to carry {an(name(what))}.")
    had = next((w for w in worn if w["id"] == what), None)
    if had and (not colour or had["colour"] == colour): raise Cannot(f"It already has {an(name(what))}.")
    colour = colour or (had or {}).get("colour") or row["colour"]
    thing = {"id": what, "shape": row["shape"], "at": row["at"], "colour": colour, "color": [round(x, 5) for x in linear(COLORS[colour])], "trim": [round(x, 5) for x in linear(COLORS[row["trim"]])]}
    if had: ph["worn"] = [thing if w["id"] == what else w for w in worn]; return f"Its {name(what)} is {colour.replace('_', ' ')} now", None
    # Only what sits where the new thing goes comes off: nothing is lost that nobody asked to lose. Where that would make five
    # things (both on the face, and one each elsewhere), the other thing on the face makes way, or a thing has to be taken off first.
    gone = [w for w in worn if w["at"] == row["at"]]
    if len(worn) - len(gone) >= WORN_EVER:
        gone = [w for w in worn if w["at"] in PLACES["face"][0] and row["at"] in PLACES["face"][0]]
        if not gone: raise Cannot("It wears four things already. One has to come off first.")
    ph["worn"] = [w for w in worn if w not in gone] + [thing]
    return f"It wears {an(name(what))}" if row["at"] != "hand" else f"It holds {an(name(what))}", " ".join(f"The {name(w['id'])} came off." for w in gone) or None


# Nearer than this (as the eye sees two colours, 0 the same, 1.7 black and white) and a hat is lost in what it lies on.
NEAR = .22


def stand_out(ph: dict, said: set[str]) -> None:
    """A thing worn in nearly the colour of what lies under it cannot be seen: it takes a darker or a lighter shade of its colour, and
    the tree says so. A colour somebody named in an edit (`said`: the things it was named for) stays as it is."""
    from .library import load
    seen = lambda c: [x ** (1 / 2.2) for x in c]
    apart = lambda a, b: sum((x - y) ** 2 for x, y in zip(seen(a), seen(b))) ** .5
    for i, w in enumerate(worn := ph.get("worn") or []):
        entry = load()["worn"][w["id"]]
        if w["at"] == "hand" or w["id"] in said or entry.get("keeps"): continue
        under = (ph.get("clothes") or {}).get("color") if w["at"] == "neck" else None
        if not under: under = (ph["coat"].get("nape" if w["at"] == "neck" else "forehead") or [])[:3]
        if len(under) < 3 or apart(w["color"], under) >= NEAR: continue
        shades = ([x * .22 for x in w["color"]], [x + (1 - x) * .55 for x in w["color"]])
        shade = shades[0] if apart(shades[0], under) >= NEAR else max(shades, key=lambda c: apart(c, under))      # darker, unless that is lost too
        worn[i] = {**w, "color": [round(x, 5) for x in shade]}
        ph["why"].setdefault("head", []).append({"text": f"Its {what_it_is(w['id'], load()['worn'])} is a {'darker' if shade is shades[0] else 'lighter'} {w['colour'].replace('_', ' ')}, so that it shows against what is under it", "kind": "code", "gene": None})


def what_it_is(key: str, things: dict) -> str:
    return things[key].get("name") or key.replace("_", " ")


def an(name: str) -> str:
    return name if name.endswith("s") else f"{'an' if name[0] in 'aeiou' else 'a'} {name}"


# Where a thing sits, as the questions put it: the places of the entries, and the words for them.
PLACES = {"head": (("head",), "wear on its head"), "face": (("eyes", "lip"), "wear on its face"), "neck": (("neck",), "wear at its neck"), "body": (("back", "waist"), "wear on its back or at its waist"), "hand": (("hand",), "carry in its hand")}
NOTHING = "nothing"
TINTED = {"head": "hat", "neck": "thing at the neck", "hand": "thing in the hand"}      # the places whose colour is asked


def choices(place: str) -> dict[str, str]:
    from .library import load
    return {k: e["looks"] for k, e in load()["worn"].items() if e["at"] in PLACES[place][0]}
