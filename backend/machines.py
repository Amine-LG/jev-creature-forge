"""Machines: robots and everything else that is put together from hard pieces, not grown.

What there is to choose from stands in library/machines.json, one entry for every place on a machine: its build, its head, its lights,
what stands on it, its finish. Each option says what it looks like, which is the text Jev reads, and what it sets: numbers for the builder
(`set`, read by static/forge3d/machine/robot.js) or paint (`paint`, read by plate.js). No option is named here, so a new one needs no code.

A thing of library/things.json is a machine when its entry has the field `machine`. Its body is then made from ph["plan"]["machine"] and ph["plate"],
and the orders of revise.py that ask for paint, a size or a material are carried out on these. An order for something that grows ends with one kind sentence.
"""
from __future__ import annotations

import re
import unicodedata
from copy import deepcopy

from . import library as shelf

SHELL, SECOND = "shell", "accent"
OWN = ("head", "neck", "body", "legs", "feet", "arms", "horns", "ears", "back", "tail")            # parts that can have a colour of their own
SIZED = {"head": ("head",), "eyes": ("eyes",), "body": ("body",), "belly": ("girth",), "weight": ("girth", "limb"), "muscle": ("limb",), "arms": ("arms",), "legs": ("legs",), "feet": ("feet",), "horns": ("antenna", "beacon", "dish", "nose", "burst", "star", "tall_ears", "spout", "chimney"), "ears": ("phones", "horned", "fins"), "back": ("key", "jets", "rocket", "cape", "wool"), "neck": ("neck",), "tail": ("fluke", "plug", "brush")}
BARE = ("horns", "ears", "back", "tail")          # places where nothing need stand
THERE = {k for part in BARE for k in SIZED[part]}          # what is there or not, whatever its size
LIMITS = {"head": (.5, 1.7), "body": (.7, 1.6), "girth": (.7, 1.7), "limb": (.6, 1.9), "arms": (.6, 1.7), "legs": (.55, 2.2), "feet": (.7, 1.7), "antenna": (.4, 2.4), "beacon": (.6, 1.7), "dish": (.6, 1.8), "phones": (.7, 1.4), "key": (.7, 1.9), "jets": (.7, 1.4),
          "nose": (.5, 1.6), "burst": (.6, 1.5), "star": (.6, 1.7), "tall_ears": (.5, 1.6), "spout": (.6, 1.6), "chimney": (.5, 1.6), "horned": (.6, 1.7), "fins": (.6, 1.6), "rocket": (.7, 1.25), "cape": (.85, 1.15), "wool": (.8, 1.25), "neck": (1.0, 7.0), "fluke": (.7, 1.4), "plug": (.7, 1.4), "brush": (.7, 1.6)}
GROWN = {"pattern": "A pattern does not go with its paint, so I left that out.", "over": "Nothing grows on a machine that I can build yet.", "scars": "Its paint can be worn or rusty, but a machine has no scars.", "wet": "Water runs off a machine, so nothing would be seen.", "hair": "A machine has no hair.", "beard": "A machine has no beard.",
         "dress": "I cannot dress a machine yet, but it can wear a hat, a scarf or a bag.", "fly": "This machine walks: it cannot fly yet.", "mouth": "It shows what it feels with its lights, so it has no mouth."}


def slots(lib: dict | None = None) -> dict[str, dict]: return (lib or shelf.load()).get("machines") or {}


def is_one(thing: str | None, lib: dict | None = None) -> bool:
    """Whether this entry of library/things.json is a machine."""
    return "machine" in ((lib or shelf.load())["things"].get(thing) or {})


def of(body: str | None, lib: dict | None = None) -> bool:
    """Whether this entry of the bodies is one."""
    lib = lib or shelf.load(); return is_one((lib["bodies"].get(body) or {}).get("thing"), lib)


NAME, LONGEST = "name", 10          # the letters on its chest and its back (static/forge3d/machine/letters.js draws these)
QUOTED = re.compile(r"""(?<!\w)(?:"([^"\n]{1,80})"|'([^'\n]{1,80})'(?!\w)|[\u201c\u201e\u201d]([^\u201c\u201d\u201e\n]{1,80})[\u201c\u201d]|[\u2018\u201a]([^\u2018\u2019\u201a\n]{1,80})\u2019(?!\w)|\u00ab\s?([^\u00ab\u00bb\n]{1,80}?)\s?\u00bb)""")


def quoted(text: str) -> str | None:
    """The name the visitor gave it: the first single word in quotation marks, as it can be painted on it. Letters, digits, - and . in capitals; no more than ten. Code reads it, Jev is not asked."""
    for found in QUOTED.finditer(str(text or "")):
        word = next(g for g in found.groups() if g is not None).strip()
        if re.search(r"\s", word): continue          # a saying, not a name
        plain = re.sub(r"[^A-Z0-9.-]", "", unicodedata.normalize("NFKD", word).upper())[:LONGEST].strip("-.")
        if plain: return plain
    return None


# Words that say a sentence is about a machine, whatever Jev will make of it: only there does code tell a name from the description. A cat called "Garfield" is described by its name.
MACHINES = re.compile(r"\b(?:robot\w*|robô|machines?|maschine|máquina|macchina|androids?|androide|droids?|bots?|automat(?:on|a|ons|e|en)|cyborgs?)\b", re.I)
CALLED = r"called|named|nicknamed|namens|genannt|nommée?|appelée?|llamad[oa]|chamad[oa]|chiamat[oa]"
IS_CALLED, INTRODUCED = re.compile(rf"\b(is|was|it's)\s+(?:{CALLED})\s*:?\s*$", re.I), re.compile(rf",?\s*\b(?:{CALLED}|by the name of|with the name)\s*:?\s*$", re.I)


def unnamed(text: str, machine: bool = False) -> str:
    """The words as they describe a machine: without its name in quotation marks. "TIGER" on a robot is no tiger, and "OCEAN" says nothing about the sea.
    A word without a capital that nobody calls it by ("a "happy" robot") stays, for it may well describe it. What a creature that lives is called stays too."""
    text = str(text or "")
    if not machine and not MACHINES.search(text): return text
    out, at = "", 0
    for found in QUOTED.finditer(text):
        word = next(g for g in found.groups() if g is not None).strip(); before, after = out + text[at:found.start()], text[found.end():]
        if hit := IS_CALLED.search(before): before = before[:hit.start()] + f"{hit[1]} given a name"
        elif hit := INTRODUCED.search(before): before = before[:hit.start()]
        elif re.search(r"\s", word) or not (word[:1].isupper() or word[:1].isdigit()): out = before + text[found.start():found.end()]; at = found.end(); continue
        elif not before.strip(): before = "It" if re.match(r"\s+(?:is|was|has|wears|stands|looks|can|does|likes)\b", after) else ""
        elif not re.search(rf"(?:\b(?:a|an|the|my|our|this|small|big)|{MACHINES.pattern})\s*$", before, re.I): before += "a name"
        out, at = before, found.end()
    out = re.sub(r"\s+([,.;:!?])", r"\1", re.sub(r"\s{2,}", " ", out + text[at:])).strip().lstrip(",;: ")
    return out if re.search(r"\w", out) else text


def is_name(value) -> bool: return isinstance(value, str) and re.fullmatch(r"[A-Z0-9.-]{1,10}", value) is not None and re.search(r"[A-Z0-9]", value) is not None


def valid(order: dict) -> bool:
    if order.get("part") == NAME: return is_name(order.get("value")) or order.get("on") is False and "value" not in order
    return order.get("value") in (slots().get(order.get("part")) or {"options": ()})["options"]


# Asked which colour people think of with a robot, Jev says gray, every time. A machine is painted: so what is asked for is its paint.
PAINT = {"colour": "The machine in `description` gets a coat of paint. Which colour suits its character, its work or its story best, so that people remember it? The gray of bare metal only if `description` speaks of bare metal.",
         "second_colour": "The machine in `description` is painted in one colour. Which second colour do its boots, its belt and its small parts get, one that stands out and suits its character?"}


def questions(level: int, q, lib: dict) -> dict:
    """One question for every place on it."""
    return {f"machine_{k}": q(level, row["ask"], {o: e["looks"] for o, e in row["options"].items()}) for k, row in slots(lib).items()}


def changes(choice, quiet: str) -> dict:
    """The same places, for a later wish in words."""
    return {f"machine_{k}": choice(f"{row['looks']}: which of these should the creature have after `request`?", **{quiet: "`request` says nothing about that"}, **{o: e["looks"] for o, e in row["options"].items()}) for k, row in slots().items()}


def begin(ph: dict, row: dict) -> None:
    """The body of a machine, as its entry in the library says it is before anything is chosen."""
    ph["plan"]["machine"] = {}; ph["plate"] = {}
    if why := ph.get("why"): ph["why"] = {part: left for part, rows in why.items() if (left := [r for r in rows if r["kind"] != "code"])}          # paws and skin were measured for the body it had before
    for slot, option in row["machine"].items(): fit(ph, slot, option)


def end(ph: dict) -> None:
    ph["plan"].pop("machine", None); ph.pop("plate", None)


def fit(ph: dict, slot: str, option: str) -> str:
    """One option in its place. What was painted since stays, unless the option brings a colour with it."""
    from .phenotype import COLORS, linear
    row = slots()[slot]["options"][option]; now = ph["plan"]["machine"]; now.update(deepcopy(row.get("set") or {})); plate = ph["plate"]
    for k, by in (now.get("by_hand") or {}).items():          # another build brings its own measures: what was made bigger before stays bigger
        if k in (row.get("set") or {}) and now[k]: now[k] = held(k, now[k] * by)
    for k, v in (row.get("paint") or {}).items():
        if v is None: plate.pop(k, None)
        else: plate[k] = deepcopy(v)
    if n := ((row.get("set") or {}).get("eyes") or {}).get("n"): ph["plan"]["eyes"]["count"] = n
    if colour := row.get("colour"): plate[SHELL] = shade(linear(COLORS[colour])); plate.pop("parts", None)
    return said(row)


def said(row: dict) -> str: text = row["looks"].removeprefix("Nothing: "); return text[0].upper() + text[1:]


def reasons(ph: dict, part: str, answers: dict) -> list[dict]:
    """Why a place looks as it does when nothing had to be changed for it: the piece every machine begins with was still chosen by Jev, if Jev was asked."""
    rows = [(o, {"text": said(e), "kind": "jev" if f"machine_{slot}" in answers else "code", "gene": None}) for slot, o, e, has in options(part, ph) if has]; bare = plain_ones()
    return [r for o, r in rows if o not in bare] or [r for _, r in rows]


# What stands where a thing could be worn: a sunburst on the head leaves no room for a hat, and big ears of rubber none for headphones.
STANDS = {"head": {"antenna", "beacon", "dish", "nose", "burst", "star", "tall_ears", "spout", "chimney"}, "back": {"key", "jets", "rocket", "cape"}, "neck": {"wool"}, "ears": {"phones"}}


STRIKING = ("crown", "sides", "sign", "gauge", "pack", "tail", "ride")          # the places whose pieces somebody could take for things it wears


def in_words(text: str) -> set[str]: return {w.removesuffix("s") for w in re.findall(r"[^\W\d_]{3,}", str(text).lower())}


def own_words(options: dict[str, str]) -> set[str]:
    """The words for the pieces that were chosen ({slot: option}), without what they are only compared with: a visor "like that of a knight" is no knight."""
    return {w for k, o in options.items() for w in in_words(f"{o.replace('_', ' ')} {re.split(r',? (?:like|as) ', slots()[k]['options'][o]['looks'])[0]}")}


def plain_ones() -> set[str]:
    """The options that put nothing there: a bald head, a bare back, no sign, the usual legs."""
    return {o for row in slots().values() for o, e in row["options"].items() if not any(v for k, v in (e.get("set") or {}).items() if k not in {"wires", "hubs"})}


def built_in() -> str:
    """Everything that can stand on a machine, in the words of the library, for the question about what is missing."""
    bare = plain_ones(); return "; ".join(dict.fromkeys(re.split(r",? (?:like|as) |:", e["looks"].removeprefix("Nothing: "))[0].lower() for k, row in slots().items() if k in STRIKING for o, e in row["options"].items() if o not in bare))


def in_its_place(options: dict[str, str], thing: str, at: str) -> tuple[str, str] | None:
    """Which of the chosen pieces stands where this thing would be worn: (slot, option)."""
    place = STANDS.get("ears" if thing in {"headphones", "headset"} else at) or set()
    return next(((k, o) for k, o in options.items() if any(v and x in place for x, v in (slots()[k]["options"][o].get("set") or {}).items())), None)


def belongs(order: dict) -> str: return "body" if order["part"] == NAME else slots()[order["part"]]["part"]


def rides(ph: dict) -> bool: return any(ph["plan"]["machine"].get(k) for k in ("wheel", "floats"))          # it has no legs


def lifts(ph: dict, up: bool = True) -> list[dict]:
    """The orders that bring a machine into the air or back on its legs. It has no wings: it floats. None when it does that already."""
    return [] if bool(ph["plan"]["machine"].get("floats")) == up else [{"do": "machine", "part": "ride", "value": "floating" if up else "legs"}]


def held(k: str, v: float) -> float: low, high = LIMITS[k]; return round(min(high, max(low, v)), 4)


def there(ph: dict, part: str) -> bool:
    """Whether it has this part. Where a place can be bare, it is when nothing that could stand there is set."""
    if part == "feet": return not rides(ph)
    if part in BARE:
        now = ph["plan"]["machine"]; rows = [r for r in slots().values() if r["part"] == part]
        return any(now.get(k) for r in rows for e in r["options"].values() for k, v in (e.get("set") or {}).items() if v and k in THERE | {"hubs", "flag", "slot"})
    return part in {"head", "eyes", "neck", "body", "belly", "legs", "arms", "coat"}


def shade(c) -> list: return [round(float(v), 4) for v in c]


# --- the orders of revise.py ----------------------------------------------------------------------------------------

def carry_out(ph: dict, o: dict) -> tuple[str, str | None]:
    from .revise import Cannot
    do = o["do"]
    if do in HOW: return HOW[do](ph, o)
    if do in GROWN: raise Cannot(GROWN[do])
    if o.get("on") is False: return bare(ph, do)
    raise Cannot("That belongs to a living body, and a machine has parts of its own.")


def choose(ph: dict, o: dict) -> tuple[str, str | None]:
    if o["part"] == NAME: return named(ph, o)
    return fit(ph, o["part"], o["value"]), None


def named(ph: dict, o: dict) -> tuple[str, str | None]:
    """Its name in big letters, on its chest and on its back."""
    now = ph["plan"]["machine"]
    if o.get("on") is False: now.pop(NAME, None); return "No name on it", None
    now[NAME] = o["value"]; return f"{o['value']} written on its chest and its back", "Its name stands where the gauge on its chest was." if any(now.get(k) for k in ("dial", "lamps", "grille")) else None


def bare(ph: dict, part: str) -> tuple[str, str | None]:
    from .revise import Cannot, called_part
    if not there(ph, part) or part not in BARE: raise Cannot({"horns": "Nothing stands on its head, so there is nothing to take away.", "back": "Its back is bare already.", "tail": "It has no tail, so there is nothing to take away."}.get(part, f"It has no {called_part(part)}, so there is nothing to take away.") if not there(ph, part) else f"A machine needs its {called_part(part)}, so I left that as it was.")
    slot, option = next((k, i) for k, r in slots().items() if r["part"] == part for i, e in r["options"].items() if e.get("bare")); return fit(ph, slot, option), None


def paint(ph: dict, o: dict) -> tuple[str, str | None]:
    """Its shell, its second colour, the light in its eyes, or one part alone."""
    from .phenotype import COLORS, linear, toward
    from .revise import Cannot, called_part, shown, spoken
    part, value, plate = o["part"], o["value"], ph["plate"]; tone = value in {"darker", "lighter"}; name = spoken(value); colour = None if tone else linear(COLORS[value])
    if colour and o.get("and"): colour = toward(colour, linear(COLORS[o["and"]]), o.get("by", .5)); name = f"{name} mixed with {spoken(o['and'])}"
    usual = {SHELL: [.64, .548, .4], SECOND: [.76, .088, .01], "glow": [1.0, .56, .16]}
    def new(was: list) -> list: return shade([x * .45 for x in was] if value == "darker" else toward(was, [.9, .88, .84], .45) if value == "lighter" else colour)
    if part == "eyes":
        c = new(plate.get("glow") or usual["glow"]); most = max(c) or 1; plate["glow"] = shade([max(.02, x / most) for x in c]) if value != "darker" else c; return f"{name.capitalize()} light in its eyes", None          # a light is as bright as it can be
    if part == "clothes": raise Cannot("A machine wears its paint, so there are no clothes to colour.")
    if part == "coat": plate[SHELL] = new(plate.get(SHELL) or usual[SHELL]); plate.pop("parts", None); return f"{name.capitalize()} paint", None
    if part == "belly": plate[SECOND] = new(plate.get(SECOND) or usual[SECOND]); return f"{name.capitalize()} on its details", None
    if part not in OWN or not there(ph, part): raise Cannot(f"It has no {called_part(part)} to paint.")
    base = SECOND if part in {"feet", *BARE} else SHELL; own = plate.setdefault("parts", {}); own[part] = new(own.get(part) or plate.get(base) or usual[base]); return f"{name.capitalize()} {shown(part)}", None


def cover(ph: dict, o: dict) -> tuple[str, str | None]:
    """What it is made of, as far as a machine is made of that: an option of its finish names the materials it stands for."""
    from .revise import Cannot
    found = [(k, i) for k, r in slots().items() for i, e in r["options"].items() if o["value"] in e.get("cover", ())]
    if not found: raise Cannot(f"A machine is made of metal and paint here, so I cannot make it of {'bare ' if o['value'] == 'skin' else ''}{o['value']} yet.")
    note = None if o.get("part") in {None, "coat"} else "A machine has one finish all over, so the whole of it changed."
    return fit(ph, *found[0]), note


def scale(ph: dict, o: dict) -> tuple[str, str | None]:
    from .revise import Cannot, called_part, shown
    part, now = o["part"], ph["plan"]["machine"]; by = o["by"] if "by" in o else o["to"]
    if part == "size": tall = ph["height_m"]; ph["height_m"] = round(min(60, max(.02, tall * by ** 1.6)), 3); return f"{'Bigger' if by > 1 else 'Smaller'}: about {ph['height_m']:.2g} m tall", None
    if part not in SIZED or not there(ph, part) and part not in {"weight", "muscle"}: raise Cannot(f"Its {called_part(part)} cannot change its size." if there(ph, part) else f"It has no {called_part(part)}.")
    was = deepcopy(now)
    if part == "eyes":
        e = now.setdefault("eyes", {})
        room = [(k, e.get(k, 1), low, high) for k, low, high in (("wide", .4, 3.0), ("high", .25, 1.35))]; by = min(by, min(high / v for _, v, _, high in room)) if by > 1 else max(by, max(low / v for _, v, low, _ in room))          # their form stays, so both sides stop together
        for k, v, *_ in room: e[k] = round(v * by, 4)
    else:
        for k in SIZED[part]:
            if k not in LIMITS or not now.get(k, 0 if part in BARE else 1): continue
            old = now.get(k, 1); now[k] = held(k, old * by ** (.6 if part == "weight" and k == "limb" else 1)); hand = now.setdefault("by_hand", {}); hand[k] = round(hand.get(k, 1) * now[k] / old, 4)
    if now == was: raise Cannot(f"Its {called_part(part)} cannot get any {'bigger' if by > 1 else 'smaller'}.")
    word = ("Longer" if by > 1 else "Shorter") if part in {"arms", "legs", "body", "neck", "tail"} else ("Heavier" if by > 1 else "Thinner") if part in {"weight", "belly", "muscle"} else "Bigger" if by > 1 else "Smaller"
    return f"{word} {'build' if part in {'weight', 'muscle'} else shown(part)}", None


def look(ph: dict, o: dict) -> tuple[str, str | None]:
    """The face on its screen: the numbers of the expression that a screen can show (library/expressions.json, `screen`)."""
    row = shelf.load()["expressions"][o["value"]]; ph["plan"]["machine"]["face"] = deepcopy(row["screen"]); ph["look"] = {"brow": row["brow"], "mouth": deepcopy(row["mouth"])}; return row["looks"].split(":")[0] + " look", None


def count(ph: dict, o: dict) -> tuple[str, str | None]:
    from .revise import Cannot, called_part
    part, n = o["part"], o["n"]; now = {"eyes": (ph["plan"]["machine"].get("eyes") or {}).get("n", 2), "legs": 0 if rides(ph) else 2, "arms": 2, "head": 1, "tail": int(there(ph, "tail"))}.get(part, 0)
    if n == now: raise Cannot(f"It already has that many {called_part(part)}.")
    if part != "eyes" or n not in {1, 2}: raise Cannot(f"I can only build machines with {'one or two eyes' if part == 'eyes' else 'two legs, two arms and one head'} yet.")
    slot, option = next((k, i) for k, r in slots().items() for i, e in r["options"].items() if ((e.get("set") or {}).get("eyes") or {}).get("n") == n); fit(ph, slot, option); return "One eye" if n == 1 else "Two eyes", None


def worn(ph: dict, o: dict) -> tuple[str, str | None]:
    from .clothes import don
    from .revise import Cannot
    if o.get("on") is not False and shelf.load()["worn"][o["value"]]["at"] == "lip": raise Cannot("It has no lip to carry that.")
    return don(ph, o)


def kept(ph: dict, o: dict) -> tuple[str, str | None]:
    from .revise import DO
    said = DO[o["do"]](ph, o)
    if o["do"] == "whole": end(ph)
    return said


HOW = {"machine": choose, "paint": paint, "cover": cover, "scale": scale, "look": look, "count": count, "don": worn, "place": kept, "whole": kept, "thing": kept}


def now(ph: dict) -> str:
    """What it is like at this moment, for Jev."""
    return "It is a machine. " + (f"Its name is {name}. " if (name := ph["plan"]["machine"].get(NAME)) else "") + " ".join(f"{r['title']}: {next((e['looks'] for k, _, e, has in options(r['part'], ph) if has and k == slot), 'changed since')}." for slot, r in slots().items())


def is_there(ph: dict, slot: str, option: str) -> bool: return any(has for k, i, _, has in options(slots()[slot]["part"], ph) if (k, i) == (slot, option))


def options(part: str, ph: dict) -> list[tuple[str, str, dict, bool]]:
    """(id, group, entry, whether it has this now) of everything that can stand in the places of this part."""
    now, plate = ph["plan"]["machine"], ph["plate"]
    same = lambda k, v: bool(now.get(k)) == bool(v) if isinstance(v, (int, float)) and k in THERE else now.get(k) == (held(k, v * (now.get("by_hand") or {}).get(k, 1)) if k in LIMITS else v)
    has = lambda e: all(same(k, v) for k, v in (e.get("set") or {}).items()) and all((plate.get(k) or None) == (v or None) for k, v in (e.get("paint") or {}).items() if k != "wear")
    return [(k, i, e, has(e)) for k, r in slots().items() if r["part"] == part for i, e in r["options"].items()]
