"""An edit in the user's own words, from the sentence to the changed creature.

  1. Jev describes the result: for every part the end state after the request. Should it have a tail? How many, how long, whose, which colour?
     "Not mentioned" is always an answer. All parts are asked about together, in one request.
  2. Code compares that with the creature that stands there and works out the steps: missing is added, different is changed, unwanted is
     taken away, and what is already so is said kindly (`steps`).
  3. A second request only when it is needed: a wish that is only a feeling ("scarier", "more royal"), where Jev picks the parts that show
     it, or a part of an animal that is neither the first nor the second one named.
No word of the request is looked up in a list here. What could only be done nearly is said in one plain sentence (`note`).
"""
from __future__ import annotations

import asyncio
import json
import time
import uuid

from jev_lab.core import JevRequestError, SemanticEngine, utc_now
from .asked import have, many, word
from .config import MODEL
from .crosses import HUMAN, animals, body as anatomy
from .errors import InvalidOperation
from .migrations import migrate_genome
from .phenotype import COLORS, alternatives, build
from .revise import OVERS, a, add, belongs, called, there
from .visitors import folder, get_api_key, ledger as open_ledger
from .told import explain, typed
from .schema import GENES
from .special import NOSES, TUSKS
from .species import library

EDIT_CALL_CAP = 4                    # one request about everything, one for what stays open, and a retry for each
CLEAR = .8                           # size and weight of the whole creature follow from much; only a clear answer changes them
HOLDS = {"head": ("ears", "eyes", "horns", "beak", "muzzle", "mane", "tusks", "trunk"), "body": ("belly", "back"), "legs": ("feet",)}      # parts that are part of another one
SURE = .5                            # Jev finds it more likely than not that the request speaks of this
# Part: how the questions name it, how its size is asked for ("long" or "big"), and the most a body can carry.
PARTS = {
    "head": ("head or face", "big", 3), "muzzle": ("snout, mouth or nose", "big", 0), "beak": ("beak", "big", 0),
    "eyes": ("eyes", "big", 11), "ears": ("ears", "big", 0), "neck": ("neck or throat", "long", 0), "mane": ("mane, or the long hair on its head and neck", "long", 0),
    "body": ("trunk, from chest to hips", "long", 0), "belly": ("belly", "big", 0), "back": ("spikes, spines or plates along its back", "big", 0),
    "legs": ("legs", "long", 12), "feet": ("feet, paws, claws or hooves", "big", 0), "arms": ("arms, hands, tentacles or pincers", "long", 6),
    "tail": ("tail, or the sting at its end", "long", 9), "wings": ("wings", "big", 6), "horns": ("horns or antlers", "big", 6),
    "trunk": ("trunk, the long nose of an elephant", "long", 0), "tusks": ("tusks", "big", 0), "shell": ("shell, hump or quills on its back", "big", 0),
    "fin": ("fins, flippers or a sail on its back", "big", 0), "coat": ("fur, feathers or skin all over, or the creature as a whole", "long", 0),
}
ALWAYS = {"neck", "body", "belly", "muzzle", "coat"}                          # nobody is without these, so nobody is asked whether it should have one
NUMBERS = ("one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve")
MADE = {"fur": "Fur or hair", "wool": "Thick curly wool", "feathers": "Feathers", "scales": "Scales, like a snake or a fish", "skin": "Bare skin", "chitin": "A hard shell, like a beetle", "stone": "Stone or rock", "bark": "Wood or bark", "metal": "Metal, iron, steel or machine parts", "gold": "Gold", "glass": "Clear glass",
        "crystal": "One solid crystal, diamond or gem", "ice": "Ice", "slime": "Slime or jelly", "energy": "Fire, lightning, light or glowing energy", "smoke": "Smoke, shadow or mist",
        "moss": "Moss, grass or leaves growing on it", "frost": "Frost or snow lying on it", "crystals": "Many crystals growing out of it", "armour": "Armour: plates a knight would wear", "flowers": "Flowers or blossoms growing on it",
        "clean": "Nothing any more: `request` takes off the moss, frost, crystals, armour or flowers", "natural": "What such an animal is naturally made of: `request` takes a material away"}
# The places that can be drawn, as an edit may name them.
PLACES = {"swamp": "A swamp, a river or a jungle", "desert": "A desert or a dry savanna", "forest": "A forest, a meadow or a garden", "snow": "Snow, ice, winter or high mountains", "water": "Under water, or in the sea", "cave": "A cave, or somewhere dark underground", "ruins": "Ruins, a castle, a temple or a city", "volcano": "A volcano, among lava and fire", "studio": "A plain studio, or nowhere in particular"}
NOT = "not_mentioned"
HARD = {"stone", "metal", "glass", "bark", "crystal", "ice", "energy", "fire", "smoke", "water"}                                       # what no animal is made of
STEP = {"bit_less": 1 / 1.18, "less": 1 / 1.42, "much_less": 1 / 1.9, "bit_more": 1.18, "more": 1.42, "much_more": 1.9}      # against what it is now
SIZE = {"small": .6, "large": 1.6, "very_large": 2.3}                         # against what is usual for such a part


# --- 1. the end state, asked ----------------------------------------------------------------------------------------

def choice(text: str, **options) -> dict: return {"type": "choice", "instructions": text, "criteria": options}


def ends(part: str) -> str:
    """The part as a question names it."""
    return PARTS[part][0]


def sizes(part: str) -> dict:
    long = PARTS[part][1] == "long"; more, less, big, small = ("longer", "shorter", "Long", "Short") if long else ("bigger", "smaller", "Big", "Small")
    return {"bit_more": f"A little {more} than now", "more": f"{more.capitalize()} than now", "much_more": f"Much {more} than now, or several times as {'long' if long else 'big'}", "bit_less": f"A little {less} than now", "less": f"{less.capitalize()} than now", "much_less": f"Much {less} than now", "large": big, "very_large": f"Very {big.lower()} or enormous", "small": f"{small} or tiny"}


def end_questions() -> dict:
    """What the creature should be like after the request, one literal judgment per question."""
    ask, shades = {}, {k: v for k, v in GENES["primary_color"].options.items() if k in COLORS}
    for part, (name, _, most) in PARTS.items():
        if part == "coat": ask["has_coat"] = choice("Does `request` speak of the whole creature, or of its fur, feathers or skin all over?", **{NOT: "No: only of single parts, or of something else"}, yes="Yes: of the whole creature or its whole coat", no="Yes: its fur or feathers should be gone")
        elif part in ALWAYS: ask[f"has_{part}"] = choice(f"Does `request` speak of the creature's {name}?", **{NOT: f"No: `request` does not mention its {name}"}, yes="Yes: it says what this part should be like", no="Yes: this part should be gone")
        else: ask[f"has_{part}"] = choice(f"After `request`, should the creature have {name}?", **{NOT: f"`request` does not mention {name}"}, yes="Yes: `request` gives it this part, or says what this part should be like", no="No: `request` takes this part away")
        if most: ask[f"count_{part}"] = choice(f"How many {many(part, 2)} should the creature have after `request`? What it has now is in `creature_now`.", **{NOT: "`request` says nothing about their number", "none": "None"}, **{n: n.capitalize() for n in NUMBERS}, more="More than twelve")
        ask[f"size_{part}"] = choice(f"How {'long' if PARTS[part][1] == 'long' else 'big'} should the creature's {name} be after `request`?", **{NOT: f"`request` says nothing about how {'long' if PARTS[part][1] == 'long' else 'big'} this part should be"}, **sizes(part))
        ask[f"whose_{part}"] = choice(f"Whose {name} should the creature have after `request`?", **{NOT: "`request` does not say whose, or keeps its own"}, first="That of the first animal or person `request` names", second="That of the second animal or person `request` names", another="That of a third animal or person `request` names")
        ask[f"colour_{part}"] = choice(f"Which colour should the creature's {name} have after `request`?", **{NOT: "`request` says nothing about the colour of this part"}, darker="A darker shade than now", lighter="A lighter or paler shade than now", natural="Its natural colour again: `request` takes a colour away", **shades)
        ask[f"made_{part}"] = choice(f"What should the creature's {name} be made of or covered with after `request`?", **{NOT: "`request` names no material or covering for this part"}, **MADE)
    ask["whole"] = choice("Should the whole creature become another animal or person?", **{NOT: "No: `request` is about a part, a colour, a material, a size, a feeling or a place"}, first="Yes: the first animal or person `request` names, whatever else it says", second="Yes: the second animal or person `request` names", both="Yes: a mixture of the two animals or persons `request` names")
    everybody = {**{k: v for k, v in animals().items() if k != HUMAN}, HUMAN: "A human being or a man", "woman": "A woman or a girl"}
    for n in ("first", "second"):
        ask[n] = choice(f"Which animal or person does `request` name {n}? When it is not in the list, which one has the body most like it?", nobody=f"`request` names no {'animal or person' if n == 'first' else 'second animal or person'}", **everybody)
        ask[f"{n}_fits"] = {"type": "noul", "instructions": f"Is the animal or person that `request` names {n} itself one of these: {', '.join(v.lower() for k, v in animals().items() if k != HUMAN)}, a human being?", "criteria": {"true": f"Yes, or `request` names no {n} one", "false": "No: it is another kind of animal or being, and only similar to one of these"}}
    ask["scale"] = choice("How big should the creature as a whole be after `request`?", **{NOT: "`request` says nothing about the size of the whole creature"}, **sizes("eyes"))
    ask["weight"] = choice("How fat, thin or strong should the creature be after `request`?", **{NOT: "`request` says nothing about its weight or build"}, thinner="Thinner, leaner or bonier", much_thinner="Very thin", heavier="Heavier, fatter, stronger or more muscular", much_heavier="Very fat or very strong")
    ask["age"] = choice("How old should the creature be after `request`?", **{NOT: "`request` says nothing about its age"}, old="Old, older or ancient", young="Young, a baby, a cub or a child", adult="Grown up")
    ask["pattern"] = choice("Which pattern should the creature have after `request`?", **{NOT: "`request` says nothing about stripes, spots or a pattern"}, stripes="Stripes, bands or rings", spots="Spots, dots or patches", none="No pattern: plain")
    ask["pattern_colour"] = choice("Which colour should the creature's stripes or spots have after `request`?", **{NOT: "`request` names no colour for stripes or spots"}, **shades)
    ask["place"] = choice("Where should the creature stand after `request`?", **{NOT: "`request` names no place, climate or season"}, **PLACES)
    ask["skin_state"] = choice("In which condition should the creature's skin or coat be after `request`?", **{NOT: "`request` says nothing about scars, wounds or water"}, scars="Scarred or wounded", wet="Wet or soaked", dry="Dry again")
    ask["wing_kind"] = choice("Which kind of wings should the creature have after `request`?", **{NOT: "`request` asks for no wings, or for no particular kind"}, feathered="Feathered, like a bird's or an angel's", bat="Bare skin over long fingers, like a bat's or a dragon's", insect="Thin and clear, like a dragonfly's or a fairy's")
    ask["horn_kind"] = choice("Which kind of horns should the creature have after `request`?", **{NOT: "`request` asks for no horns, or for no particular kind"}, curved="Curved, like a bull's", straight="Long and straight", branching="Branching antlers", spiral="Coiled, like a ram's", rhino="On the nose, like a rhinoceros", crown="A crown of many short horns")
    ask["back_kind"] = choice("What should run along the creature's back after `request`?", **{NOT: "`request` puts nothing along its back"}, spine="Spikes or spines", plate="Flat plates, like a stegosaurus", sail="A fin or a sail")
    ask["shell_kind"] = choice("What should the creature carry on its back after `request`?", **{NOT: "`request` puts nothing on its back, or does not say what"}, shell="A round shell, like a turtle's", snail="A spiral shell, like a snail's", hump="One hump", two_humps="Two humps", quills="Quills, like a porcupine's")
    ask["wears"] = choice("What should the creature wear after `request`?", **{NOT: "`request` does not speak of clothes"}, clothes="Clothes, such as a shirt, a jacket, a dress, a robe or a cape", nothing="No clothes: `request` takes them off")
    ask["wears_colour"] = choice("Which colour should the creature's clothes have after `request`?", **{NOT: "`request` names no colour for clothes"}, **shades)
    ask["thing"] = choice("Does `request` ask for a thing that is neither a part of a body nor clothes, or for something inside its mouth? Which of these comes closest to it?", **{NOT: "No: `request` asks for no such thing"}, crown="A crown, a hat or a helmet: a crown of small horns", tusks="Teeth, fangs or a tongue: small tusks", armour="A shield or a machine part: armour plates", flowers="A garland or an ornament of plants: flowers", crystals="Jewels: crystals", none="Another thing, such as a sword, glasses, wheels or a bag: nothing here comes close")
    ask["feeling"] = {"type": "noul", "instructions": "Does `request` say how the creature should feel, look or come across as a whole or in one part, such as scarier, cuter, more royal, more beautiful or better, without saying what exactly should change?", "criteria": {"true": "Yes: it names a feeling, a character or a judgment, and leaves open what should change", "false": "No: everything it asks for is a part, a number, a size, a colour, a material, an animal, an age, clothes or a place"}}
    ask["about"] = choice("What is `request` about?", look="How the creature looks, feels, what it is, what it wears or where it is", act="Only what the creature does: how it moves, stands, sounds or behaves", other="Not about a creature at all")
    return ask


def now(ph: dict, genome: dict) -> list[str]:
    """What the creature has now, as a short literal list."""
    out, none, single = [], [], {"back": "spikes on its back", "tail": "tail", "mane": "mane", "fin": "fins"}
    for part in PARTS:
        if part in {"coat", "belly", "body", "feet", "neck", "muzzle"}: continue
        if not there(ph, part) or part == "back" and not [b for b in ph["plan"].get("back") or [] if b["kind"] in {"spine", "plate"}]: none.append(single.get(part) or many(part, 2)); continue
        n = have(ph, part) if PARTS[part][2] else 0; out.append(f"{word(n)} {many(part, n)}" if n else f"a {part}" if part in {"beak", "mane", "trunk", "shell"} else single.get(part, part))
    if ph["plan"]["trunk"]["part"] == "trunk_owl" and not there(ph, "wings"): none.remove("wings"); out.append("two folded wings")
    whose = [("a person" if s == HUMAN else a(called(s))) for s in genome.get("sources") or [] if s == HUMAN or s in library()]
    from .revise import substance
    return ["It has " + ", ".join(out) + ".", *(["It has no " + ", no ".join(none) + "."] if none else []), f"It is made of {substance(ph)}." if substance(ph) else f"It is covered in {'skin' if ph['cover'] == 'wet' else ph['cover']}.", *([f"It is made from {' and '.join(whose)}."] if whose else []), "It wears clothes." if ph.get("clothes") else "It wears no clothes."]


def state_of(instruction: str, ph: dict, genome: dict, part: str | None) -> dict:
    """Everything Jev reads. A tapped part is only told; what "it" means is Jev's to say."""
    return {"request": instruction, "creature_now": now(ph, genome), **({"tapped_part": f"Before writing `request` the visitor touched the creature's {ends(part)}. \"It\" or \"this\" in `request` can mean that part."} if part in PARTS and part != "coat" else {})}


# A wish that is only a feeling: the changes each part offers, as a name for Jev and the steps code would take. `coat_*` is about all of it.
P, C, S_, H = (lambda part: lambda v: [{"do": "paint", "part": part, "value": v}]), (lambda part, v: [{"do": "cover", "part": part, "value": v}]), (lambda part, to: [{"do": "scale", "part": part, "to": to}]), (lambda kind, to=1.0: [{"do": "horns", "on": True, "kind": kind}, *([{"do": "scale", "part": "horns", "to": to}] if to != 1 else [])])
SHOWS = {
    "eyes": ("eyes", {"glowing": ("Glowing eyes", C("eyes", "energy")), "big": ("Big round eyes", S_("eyes", 1.7)), "small": ("Small narrow eyes", S_("eyes", .62)), "many": ("Many eyes", [{"do": "count", "part": "eyes", "n": 6}]), "red": ("Red eyes", P("eyes")("crimson")), "golden": ("Golden eyes", P("eyes")("gold")), "blue": ("Blue eyes", P("eyes")("cobalt"))}),
    "horns": ("head, with horns or without", {"big": ("Big curved horns", H("curved", 1.5)), "crown": ("A crown of small horns", H("crown")), "antlers": ("Antlers", H("branching")), "none": ("No horns", [{"do": "horns", "on": False}])}),
    "back": ("back", {"spines": ("Spines along the back", [{"do": "back", "on": True, "kind": "spine"}]), "plates": ("Plates along the back", [{"do": "back", "on": True, "kind": "plate"}]), "none": ("A smooth back", [{"do": "back", "on": False}])}),
    "mane": ("mane or hair", {"long": ("A long full mane", [{"do": "mane", "on": True}, *S_("mane", 1.5)]), "none": ("No mane", [{"do": "mane", "on": False}])}),
    "colour": ("colour all over", {"black": ("Black", P("coat")("black")), "white": ("White", P("coat")("white")), "gold": ("Golden", P("coat")("gold")), "crimson": ("Deep red", P("coat")("crimson")), "violet": ("Purple", P("coat")("violet")), "pink": ("Pink", P("coat")("pink")), "yellow": ("Yellow", P("coat")("yellow")), "darker": ("A darker shade", P("coat")("darker")), "lighter": ("A lighter, softer shade", P("coat")("lighter"))}),
    "covering": ("skin or coat", {"soft": ("Soft fur", [{"do": "cover", "value": "fur"}, *S_("coat", 1.5)]), "scars": ("Scars", [{"do": "scars"}]), "armour": ("Armour", [{"do": "over", "part": "all", "value": "armour", "by": .85}]), "flowers": ("Flowers growing on it", [{"do": "over", "part": "all", "value": "flowers", "by": .7}]), "crystals": ("Crystals growing out of it", [{"do": "over", "part": "all", "value": "crystals", "by": .7}]), "gold": ("Made of gold", [{"do": "cover", "value": "gold"}])}),
    "wings": ("wings", {"feathered": ("Great feathered wings", [{"do": "wings", "on": True, "kind": "feathered"}, *S_("wings", 1.35)]), "bat": ("Great bat wings", [{"do": "wings", "on": True, "kind": "bat"}, *S_("wings", 1.35)]), "none": ("No wings", [{"do": "wings", "on": False}])}),
    "tail": ("tail", {"long": ("A long tail", [{"do": "tail", "on": True}, *S_("tail", 1.8)]), "small": ("A small tail", [{"do": "tail", "on": True}, *S_("tail", .5)])}),
    "size": ("size as a whole", {"bigger": ("Much bigger", [{"do": "scale", "part": "size", "by": 1.7}]), "smaller": ("Much smaller", [{"do": "scale", "part": "size", "by": .6}])}),
    "build": ("build", {"heavier": ("Heavier and stronger", [{"do": "scale", "part": "weight", "by": 1.32}]), "thinner": ("Thinner and bonier", [{"do": "scale", "part": "weight", "by": .72}])}),
    "face": ("face", {"big_head": ("A bigger, rounder head", [{"do": "scale", "part": "head", "by": 1.3}]), "short": ("A shorter face", [{"do": "scale", "part": "muzzle", "by": .7}]), "long": ("A longer face", [{"do": "scale", "part": "muzzle", "by": 1.35}]), "tusks": ("Tusks", [{"do": "tusks", "on": True}])}),
    "ears": ("ears", {"big": ("Big ears", [{"do": "ears", "on": True}, *S_("ears", 1.7)]), "small": ("Small ears", S_("ears", .6))}),
    "legs": ("legs and neck", {"long": ("Longer legs", [{"do": "scale", "part": "legs", "by": 1.35}]), "short": ("Shorter legs", [{"do": "scale", "part": "legs", "by": .7}]), "long_neck": ("A longer neck", [{"do": "scale", "part": "neck", "by": 1.4}])}),
    "clothes": ("clothes", {k: (f"{w} clothes", [{"do": "dress"}, {"do": "paint", "part": "clothes", "value": k}]) for k, w in (("crimson", "Deep red"), ("violet", "Purple"), ("gold", "Golden"), ("black", "Black"), ("white", "White"), ("cobalt", "Blue"), ("emerald", "Green"))}),
}
MOST_SHOWN = 4


DETAILS = ("count", "size", "whose", "colour", "made"); WITH = {"wing_kind": "wings", "horn_kind": "horns", "back_kind": "back", "shell_kind": "shell"}


def level_of(key: str, answers: dict) -> int:
    """In which request a question belongs: 1 is what the words touch at all, 2 are details of what they touch, 0 is never asked here."""
    kind, _, part = key.partition("_")
    if key == "made_back": return 1                              # a back is also a place: moss can grow on it without anything standing there
    if key in WITH: return 2 if speaks(answers, WITH[key]) else 0
    if kind in DETAILS and part in PARTS: return 2 if speaks(answers, part) or leading(answers, "whole") == "both" and kind == "whose" else 0
    if key in {"pattern_colour", "wears_colour"}: return 2 if leading(answers, key.split("_")[0]) else 0
    return 1


def first_questions() -> dict: return {k: q for k, q in end_questions().items() if level_of(k, {}) == 1}


def later_questions(answers: dict, ph: dict) -> dict:
    """Details of the parts the words touch, and how a feeling should show."""
    ask = {k: q for k, q in end_questions().items() if k not in answers and level_of(k, answers) == 2}
    if felt(answers):
        ask["shows"] = choice("Which part of this creature should change to make it what `request` asks for? Choose the one that would show it best.", **{k: v[0].capitalize() for k, v in SHOWS.items()})
        for slot, (name, changes) in SHOWS.items(): ask[f"show_{slot}"] = choice(f"If the creature is to become what `request` asks for, how should its {name} change?", leave=f"Not at all: leave its {name}, or `request` is not about that", **{k: text for k, (text, _) in changes.items()})
    return ask


def last_questions(answers: dict) -> dict:
    """Who the third animal is. Asked only when the words name three."""
    ask, everybody = {}, {**{k: v for k, v in animals().items() if k != HUMAN}, HUMAN: "A human being or a man", "woman": "A woman or a girl"}
    for p in PARTS:
        if speaks(answers, p) and leading(answers, f"whose_{p}") == "another": ask[f"lender_{p}"] = choice(f"Which animal or person should the creature's {ends(p)} come from after `request`? When it is not in the list, which one has the body most like it?", **everybody)
    return ask


# --- 2. the end state, read ------------------------------------------------------------------------------------------

def odds(answers: dict, key: str) -> dict: return (answers.get(key) or {}).get("probabilities") or {}


def yes(answers: dict, key: str) -> float: return float((answers.get(key) or {}).get("noul") or 0)


def leading(answers: dict, key: str, quiet: str = NOT) -> str | None:
    """The answer Jev gives, when it finds it more likely than not that the request says something about this."""
    p = odds(answers, key); rest = {k: v for k, v in p.items() if k != quiet}
    return max(rest, key=rest.get) if rest and 1 - p.get(quiet, 0) >= SURE and sum(rest.values()) >= SURE else None


def sure(answers: dict, key: str, value: str) -> float: return round(float(odds(answers, key).get(value, 0)), 3)


def speaks(answers: dict, part: str) -> bool: return bool(leading(answers, f"has_{part}"))


def felt(answers: dict) -> bool: return yes(answers, "feeling") >= SURE


def named(answers: dict, n: str) -> str | None:
    p = {k: v for k, v in odds(answers, n).items() if k != "nobody"}; return max(p, key=p.get) if p else None


def nearly(answers: dict, n: str) -> bool:
    """The animal is only the closest one: Jev doubts that it is in the library, and does not agree with itself which one it is."""
    p = odds(answers, n); return (1 - yes(answers, f"{n}_fits")) + (1 - max(p.values(), default=0)) > .9


def lender(answers: dict, part: str) -> str | None:
    """Whose part it should be."""
    who = leading(answers, f"whose_{part}")
    if who == "another": p = odds(answers, f"lender_{part}"); return max(p, key=p.get) if p else named(answers, "second")
    return named(answers, who) if who else None


def bodies(answers: dict) -> tuple[list[dict], set[str], list[str]]:
    """The whole creature becomes somebody else. Returns the step, whose parts are settled by it, and the animals it used."""
    who = leading(answers, "whole")
    if not who: return [], set(), []
    if who != "both": x = named(answers, who); return [{"do": "whole", "from": x}], {p for p in PARTS if lender(answers, p) in {None, x}}, [who]
    first, second = named(answers, "first"), named(answers, "second"); owners = {}
    for part, owner in (("head", "head"), ("body", "torso"), ("arms", "front_limbs"), ("legs", "hind_limbs"), ("coat", "skin"), ("tail", "tail"), ("horns", "extras")):
        p = odds(answers, f"whose_{part}"); owners[owner] = second if p.get("second", 0) > p.get("first", 0) else first
    return [{"do": "whole", "from": first, "with": second, "owners": owners}], set(PARTS), ["first", "second"]


ORDER = ("shell", "body", "neck", "legs", "feet", "arms", "tail", "coat", "wings", "horns", "head", "trunk", "tusks", "muzzle", "beak", "ears", "eyes", "mane", "belly", "back", "fin")


def shows_now(ph: dict, part: str, kind: str, value: str) -> bool:
    """Jev also repeats what the creature is made of already. That is no wish."""
    return kind == "made" and value in {ph["cover"], ph.get("material"), (ph["second"] or {}).get("cover")}


def steps(answers: dict, ph: dict, genome: dict) -> tuple[list[dict], dict, list[str]]:
    """The end state against the creature that stands there. Returns the steps, the few answers that are kept as genes, and what has to be said."""
    answers = {k: v for k, v in answers.items() if level_of(k, answers) or k.startswith(("show", "lender"))}               # what was not touched was not asked
    out, genes, notes = [], {}, []; become, settled, used = bodies(answers); out += become; new = bool(become)
    want = {p: leading(answers, f"has_{p}") for p in PARTS}
    if max((1 - sure(answers, f"has_{p}", NOT) for p in PARTS if want[p]), default=0) >= .95:                   # a clear wish is not drowned by a doubtful one
        for p in PARTS:
            if want[p] and 1 - sure(answers, f"has_{p}", NOT) < .65 and not any(max([v for k, v in odds(answers, f"{kind}_{p}").items() if k != NOT], default=0) >= .9 for kind in ("count", "size", "colour", "made")): want[p] = None
    for kind in ("made", "colour"):                             # moss on its back: Jev is sure of the moss, so the back is meant, even if it did not count that as speaking of the back
        taken = {leading(answers, f"{kind}_{p}") for p in PARTS if want[p]} | ({leading(answers, "wears_colour"), leading(answers, "pattern_colour")} if kind == "colour" else set())
        for p in PARTS:
            value = leading(answers, f"{kind}_{p}")
            if not want[p] and value and value not in taken and value != "natural" and sure(answers, f"{kind}_{p}", value) >= .8 and there(ph, p) and not shows_now(ph, p, kind, value): want[p] = "yes"
    def attribute(kind: str, p: str) -> str | None:
        value = leading(answers, f"{kind}_{p}") if want[p] or p == "coat" and new else None
        if value and kind in {"made", "colour"} and any(want[x] and leading(answers, f"{kind}_{x}") == value and sure(answers, f"has_{p}", want[p]) < sure(answers, f"has_{x}", want[x]) - .05 for x in HOLDS.get(p, ())): return None      # a white belly does not make the whole body white
        return value if not value or not (new and p in settled and p != "coat") or sure(answers, f"{kind}_{p}", value) >= CLEAR else None
    lend = {p: lender(answers, p) if want[p] and not (new and p in settled) else None for p in PARTS}
    if want["beak"] == "yes": want["muzzle"] = None                                         # a beak is its mouth
    if lend["beak"] in NOSES and NOSES[lend["beak"]] == "bill": want["muzzle"], lend["muzzle"], want["beak"] = "yes", lend["beak"], None           # the beak of a duck is a flat bill
    if lend["muzzle"] in NOSES and want["trunk"] != "no": want["trunk"], lend["trunk"], want["muzzle"] = "yes", lend["muzzle"], None      # the nose of an elephant is a trunk
    if lend["horns"] in TUSKS and TUSKS[lend["horns"]] == "narwhal": want["tusks"], lend["tusks"], want["horns"] = "yes", lend["horns"], None        # the horn of a narwhal is a tooth
    thing = next((k for k, v in odds(answers, "thing").items() if v > SURE and k != NOT), None); kind = {"wings": leading(answers, "wing_kind"), "horns": leading(answers, "horn_kind"), "back": leading(answers, "back_kind"), "shell": leading(answers, "shell_kind")}
    if thing == "crown": want["horns"], kind["horns"] = "yes", "crown"; notes.append("I made a crown of small gold horns, because hats and crowns cannot be worn here yet.")
    elif thing == "tusks": want["tusks"] = "yes"; notes.append("I made small tusks, because its mouth stays closed.")
    elif thing in OVERS and "over" not in str(out): out.append({"do": "over", "part": "all", "value": thing, "by": .8}); notes.append({"armour": "I made armour plates: they come closest to what I can build.", "flowers": "I let flowers grow on it: they come closest to what I can make.", "crystals": "I let crystals grow on it: they come closest to jewels."}[thing])
    elif thing == "none": notes.append("I cannot make a thing like that yet: I can change its body, its clothes and where it stands.")
    if lend["body"] in {HUMAN, "woman"}:                         # a person's body comes with its arms, legs and skin
        for p in ("arms", "legs", "feet", "neck", "belly", "back", "coat"):
            if lend[p] in {None, lend["body"]} and want[p] == "yes": want[p] = lend[p] = None
    if want["head"] == "no":
        for p in HOLDS["head"]: want[p] = lend[p] = None         # they go with it
    if kind["back"] == "sail" and want["back"] == "yes": want["fin"], want["back"] = "yes", None
    for part in ORDER:
        if part == "coat" or not want[part]: continue
        has, n, size, who = there(ph, part) and not (new and part in settled and part not in ALWAYS), attribute("count", part), attribute("size", part), lend[part]; looks = attribute("colour", part) or attribute("made", part)
        number = None if n is None else 0 if n == "none" else 20 if n == "more" else NUMBERS.index(n) + 1; have_now = have(ph, part) if PARTS[part][2] else 0
        if number == 0 and (want[part] == "yes" or part == "horns" and thing == "crown"): number = None          # both cannot be true; the plainer question wins
        if new and part in settled and part not in ALWAYS and want[part] == "yes" and not (number or size): continue
        if want[part] == "no" and not number or number == 0: out.append({"do": part, "on": False}); continue
        if who: out.append({"do": part, "from": who})
        elif not there(ph, part) or part in kind and kind[part] or part == "back" and want[part] == "yes" and not looks and not size: out.append({"do": part, "on": True, **({"kind": kind[part].removeprefix("two_").removesuffix("s") if part == "shell" and "hump" in kind[part] else kind[part]} if kind.get(part) else {}), **({"n": 2} if kind.get(part) == "two_humps" else {})})
        elif has and not (number and number != have_now) and not size and not looks and not felt(answers) and not thing and part not in ALWAYS and not any(want[x] for x in HOLDS.get(part, ())): notes.append(f"It already has {article(part, ph)}.")
        if number and (number != have_now or who or not there(ph, part)) and not (part in {"wings", "horns"} and number == 2 and not there(ph, part)): out.append({"do": "count", "part": part, "n": number})
        if thing == part == "tusks" and not size: out.append({"do": "scale", "part": part, "to": SIZE["large"]})                          # teeth that show at all
        if size and not (who and size in SIZE and sure(answers, f"size_{part}", size) < .9): out.append({"do": "scale", "part": part, **({"to": SIZE[size]} if size in SIZE else {"by": round(STEP[size], 4)})})
    out += worn(answers, ph); out += grown_or_shrunk(answers); out += covered(answers, want, attribute, lend, thing); out += surroundings(answers)
    if (age := leading(answers, "age")): genes["life_stage"] = age
    if (genes.get("life_stage") or "adult") == (genome.get("life_stage") if genome.get("life_stage") not in {None, "unspecified"} else "adult") and age: genes.pop("life_stage"); notes.append(f"It is already {'an adult' if age == 'adult' else age}.")
    shown_by, moods = feelings(answers); out += [o for o in shown_by if not clashes(o, out)]; genes.update({k: v for k, v in moods.items()})
    for n in ("first", "second"):
        if (n in used or any(leading(answers, f"whose_{p}") == n and lend[p] for p in PARTS)) and nearly(answers, n): x = named(answers, n); notes.append(f"I do not know that animal well. The closest one I have measured is the {called(x)}, so I used that." if x not in {HUMAN, "woman"} else "The closest body I know for that is a person's, so I used that.")
    return out, genes, notes


def article(part: str, ph: dict) -> str:
    n = have(ph, part) if PARTS[part][2] else 0
    return f"{word(n)} {many(part, n)}" if n > 1 or part in {"head", "eyes"} else {"tail": "a tail", "beak": "a beak", "mane": "a mane", "trunk": "a trunk", "shell": "something on its back", "fin": "fins", "back": "a back like that"}.get(part, part)


def worn(answers: dict, ph: dict) -> list[dict]:
    wears, colour = leading(answers, "wears"), leading(answers, "wears_colour")
    if wears == "nothing": return [{"do": "dress", "on": False}]
    if wears != "clothes" and not colour or wears is None: return []
    return ([] if ph.get("clothes") and colour else [{"do": "dress"}]) + ([{"do": "paint", "part": "clothes", "value": colour}] if colour else [])


def grown_or_shrunk(answers: dict) -> list[dict]:
    clear = lambda key: leading(answers, key) if 1 - sure(answers, key, NOT) >= CLEAR else None; out, size, weight = [], clear("scale"), clear("weight")
    if size: out.append({"do": "scale", "part": "size", "by": round({"large": 1.6, "very_large": 2.6, "small": .5, **STEP}[size], 4)})
    if weight: out.append({"do": "scale", "part": "weight", "by": {"thinner": .76, "much_thinner": .6, "heavier": 1.32, "much_heavier": 1.7}[weight]})
    return out


def covered(answers: dict, want: dict, attribute, lend: dict, thing: str | None) -> list[dict]:
    """Materials, coverings and colours: the whole creature first, then what differs from it."""
    out = []; whole = want["coat"] == "yes"
    if want["coat"] == "no": out.append({"do": "coat", "on": False})
    elif lend["coat"]: out.append({"do": "coat", "from": lend["coat"]})
    if whole and (size := attribute("size", "coat")): out.append({"do": "scale", "part": "coat", **({"to": SIZE[size]} if size in SIZE else {"by": round(STEP[size], 4)})})
    if pattern := leading(answers, "pattern"): colour = leading(answers, "pattern_colour"); out.append({"do": "pattern", "value": pattern, **({"color": colour} if colour and pattern != "none" else {})})
    for part in sorted(PARTS, key=lambda p: p != "coat"):
        if want[part] != "yes": continue
        made = attribute("made", part) or ("gold" if part == "horns" and thing == "crown" and not attribute("colour", part) else None)
        if made in {"fur", "wool", "feathers", "scales", "skin"} and lend[part] or made == "fur" and part == "mane": continue                             # it comes with the skin of its animal, and a mane is hair
        if made == "natural": out.append({"do": "natural", "part": part, "value": "material"})
        elif made in OVERS or made == "clean": out.append({"do": "over", "part": "all" if part == "coat" else part, "value": "none" if made == "clean" else made, **({} if made == "clean" else {"by": .85})})
        elif made: out.append({"do": "cover", **({} if part == "coat" else {"part": part}), "value": made})
    for part in sorted(PARTS, key=lambda p: p != "coat"):
        colour = attribute("colour", part) if want[part] == "yes" else None; made = attribute("made", part)
        if colour == "natural": out.append({"do": "natural", "part": part, "value": "colour"})
        elif part == "coat" and colour and colour == leading(answers, "pattern_colour"): continue              # purple stripes, not a purple animal with purple stripes
        elif part != "coat" and colour and want["coat"] == "yes" and colour == attribute("colour", "coat"): continue                     # all of it takes that colour already
        elif colour and not (colour == made == "gold"): out.append({"do": "paint", "part": part, "value": colour})
    return out


def surroundings(answers: dict) -> list[dict]:
    place, state = leading(answers, "place"), leading(answers, "skin_state")
    return ([{"do": "place", "value": place}] if place else []) + ([{"do": "scars"} if state == "scars" else {"do": "wet", "on": state == "wet"}] if state else [])


def feelings(answers: dict) -> tuple[list[dict], dict]:
    """The parts Jev picked to show a feeling, the most telling first, until most of its judgment is spent."""
    p = {slot: odds(answers, "shows").get(slot, 0) for slot in SHOWS}; out, spent, n = [], 0.0, 0
    for slot in sorted(p, key=p.get, reverse=True):
        change = leading(answers, f"show_{slot}", "leave")
        if not change or n >= MOST_SHOWN or spent >= .8 and n >= 2: continue
        out += SHOWS[slot][1][change][1]; spent += p[slot]; n += 1
    return out, {}


def clashes(o: dict, others: list[dict]) -> bool:
    """What the words ask for outright beats what would only show a feeling."""
    key = lambda x: x.get("part") or x["do"]; return any(key(x) == key(o) or o["do"] == x["do"] == "paint" for x in others)      # "a pink trunk, and sleepy" is not a pink animal


def drawn(ph: dict) -> dict: return {k: v for k, v in ph.items() if k not in {"why", "explain"}}


UNCLEAR = "I did not find a change in those words. Try a part, a colour, an animal or a feeling, such as “give it a longer tail” or “make it more royal”."
ACTS = "I change how it looks. How it moves is yours to choose, with Walk and Dance."
ELSEWHERE = "That is not about a creature, so it stays as it is."


def natural(genome: dict, one: dict) -> dict:
    """The creature without the colour or material an earlier sentence gave it."""
    part, dos = one["part"], {"paint", "pattern"} if one["value"] == "colour" else {"cover", "over"}
    gone = lambda o: o["do"] in dos and (part == "coat" or (o.get("part") or "coat") == part)
    out = {**genome, **{k: [o for o in genome.get(k) or [] if not gone(o)] for k in ("edits", "said")}}
    if part == "coat" and one["value"] == "material" and genome.get("surface") in HARD and (home := home_of(genome)):                # it was forged of stone: every half gets the skin of its own animal back
        out |= {"surface": anatomy(home)["surface"], "unusual_material": False, "scoped_properties": [p for p in genome.get("scoped_properties") or [] if p.get("property") != "material"]}
    return out


def home_of(genome: dict) -> str | None: return next((s for s in [*(genome.get("sources") or []), genome.get("species_like")] if s == HUMAN or s in library()), None)


def apply_answers(genome: dict, answers: dict, *, history: list[dict] | None = None, instruction: str = "", part: str | None = None) -> dict:
    """The edited creature. Everything the request does not mention comes out exactly as it went in."""
    history = [d for d in history or [] if d.get("gene") in GENES]; before = build(genome, history); about = leading(answers, "about", "")
    wanted, genes, notes = steps(answers, before, genome) if about != "other" or felt(answers) else ([], {}, []); updated, decisions, changes, already = dict(genome), list(history), [], []
    for gene, value in genes.items():
        updated[gene] = value; text = {"old": "Older", "young": "Younger", "adult": "Grown up"}[value]
        decisions.append({"index": len(decisions) + 1, "gene": gene, "label": GENES[gene].label, "primitive": GENES[gene].primitive, "previous": genome.get(gene), "value": value, "origin": "edit", "probabilities": {k: v for k, v in odds(answers, "age").items() if k != NOT}, "wave": "edit", "wave_label": "Your edit", "evidence": instruction})
        changes.append({"part": "body", "text": text, "gene": gene, "value": value, "origin": "edit"})
    for one in wanted:                                          # each step is tried on the creature as it now stands; only those that worked are kept
        if one["do"] == "natural":
            bare = natural(updated, one); home = home_of(updated); whole = one["part"] == "coat"
            if drawn(build(bare, decisions)) != drawn(build(updated, decisions)):
                if bare.get("surface") != updated.get("surface"): decisions.append({"index": len(decisions) + 1, "gene": "surface", "label": GENES["surface"].label, "primitive": "choice", "previous": updated.get("surface"), "value": bare["surface"], "origin": "edit", "wave": "edit", "wave_label": "Your edit", "evidence": instruction})
                updated = bare; changes.append({"part": belongs({"do": "paint", "part": one["part"]}), "text": f"Its own {one['value']} again", "origin": "edit"}); continue
            one = ({"do": "coat", "from": home} if whole else {"do": "wear", "part": one["part"], "from": home}) if home else {"do": "paint", "part": one["part"], "value": "tan"} if one["value"] == "colour" else {"do": "cover", **({} if whole else {"part": one["part"]}), "value": "skin"}
        old = list(updated.get("edits") or []); trial = {**updated, "edits": add(old, [one])}; report = []; build(trial, decisions, report); mine = next((r for r in reversed(report) if r["order"] is one), {"done": False, "note": None, "part": belongs(one)})
        if not mine["done"] and len(trial["edits"]) <= len(old):                                   # it undoes an earlier edit: taking that one back is all there is to do
            undone = {**updated, "edits": trial["edits"][:-1]}
            if drawn(build(undone, decisions)) != drawn(build(updated, decisions)): trial, mine = undone, {"done": True, "part": belongs(one), "text": "Back to how it was", "note": None}
        if mine["done"]: updated = trial; changes.append({"part": mine["part"], "text": mine["text"], "order": one, "origin": "edit"}); notes += [mine["note"]] if mine["note"] and mine["note"] not in notes else []
        elif mine["note"]: already.append((belongs(one), mine["note"]))
    if not updated.get("edits"): updated.pop("edits", None)
    phenotype = build(updated, decisions) if changes else before; done = {c["part"] for c in changes}
    notes += [text for place, text in dict.fromkeys(already) if place not in done and text not in notes and not (felt(answers) and changes)]
    if changes and not notes and drawn(phenotype) == drawn(before): notes.append("It already looks like that.")
    if not changes and not notes: notes.append(ACTS if about == "act" else ELSEWHERE if about == "other" else UNCLEAR)
    return {"genome": updated, "decisions": decisions, "changes": changes, "phenotype": phenotype, "note": " ".join(notes) or None}


STAGES = {"wish": "What your words touch", "express": "How it should be", "lender": "Who lends it"}
SHORT = {"whole": "Should all of it become somebody else?", "first": "Which animal is meant?", "second": "And which second animal?", "scale": "How big should it be?", "weight": "How heavy should it be?", "age": "How old should it be?", "pattern": "Which pattern?", "pattern_colour": "In which colour?", "place": "Where should it stand?", "skin_state": "In which condition is its skin?", "wing_kind": "Which kind of wings?", "horn_kind": "Which kind of horns?", "back_kind": "What runs along its back?", "shell_kind": "What does it carry on its back?",
         "wears": "What should it wear?", "wears_colour": "In which colour?", "thing": "What comes closest to the thing you asked for?", "shows": "Which part would show it best?"}


SAY = {"muzzle": "mouth or nose", "mane": "mane or hair", "shell": "shell or hump", "fin": "fins"}           # what the page calls a part
PLURALS = {"eyes", "ears", "legs", "feet", "arms", "wings", "horns", "tusks", "fin"}


def asked_as(key: str) -> str:
    """The question in the few words the page has room for."""
    kind, _, part = key.partition("_"); name = SAY.get(part, part); are = part in PLURALS
    if key in SHORT: return SHORT[key]
    if kind == "has": return f"Is this about its {name}?" if part in ALWAYS else f"Should it have {name if are or part == 'mane' else a(name)}?"
    if kind == "show": return f"How should its {SHOWS[part][0].split(',')[0]} change?"
    if kind in {"whose", "lender"}: return f"Whose {name}?"
    if kind == "colour": return f"Which colour for its {name}?"
    return f"How many {many(part, 2)}?" if kind == "count" else f"How {PARTS[part][1]} should its {name} be?" if kind == "size" else f"What {'are' if are else 'is'} its {name} made of?"


def answered(text: str) -> str:
    """An answer as the page shows it: without the explanation Jev reads behind it."""
    text = text.replace("`request`", "your request"); return text.split(": ", 1)[0] if text.startswith(("Yes: ", "No: ")) else text


def shown_decisions(ask: dict, answers: dict, part: str | None = None) -> list[dict]:
    """The judgments that say something about this request: the question, a few answers it could have had, and Jev's."""
    out = [{"id": "tapped", "ask": "Which part did you touch?", "options": [SAY.get(part, part)], "more": 0, "value": SAY.get(part, part), "sure": 1.0, "second": None, "source": "tap"}] if part in PARTS else []
    for key, q in ask.items():
        quiet = next((k for k in (NOT, "nobody", "leave") if k in q.get("criteria", {})), "")
        if q["type"] != "choice" or key == "about" or (best := leading(answers, key, quiet)) is None: continue
        kind, _, rest = key.partition("_")
        if kind in {"size", "whose", "colour", "made", "count"} and not speaks(answers, rest) or key in {"first", "second"} and not any(leading(answers, k) in {key, "both"} for k in ask if k == "whole" or k.startswith("whose_") and speaks(answers, k[6:])): continue
        if kind == "show" and key != "shows" and sure(answers, "shows", rest) < .05: continue
        p = odds(answers, key); ranked = sorted((k for k in q["criteria"] if k != best), key=lambda k: -p.get(k, 0)); animal = lambda x: {HUMAN: "A person", "woman": "A woman"}.get(x) or ask.get("first", {"criteria": {}})["criteria"].get(x) or called(x).capitalize()
        def label(k: str, key: str = key, q: dict = q, quiet: str = quiet) -> str:
            if key == "whole" and k == "both": return "Yes, a mixture of two"
            if k == "another": return "A third animal"
            if k in {"first", "second"} and (x := named(answers, k)): return f"Yes, {a(called(x)) if x not in {HUMAN, 'woman'} else animal(x).lower()}" if key == "whole" else animal(x)
            if (key in {"first", "second"} or key.startswith("lender_")) and k not in {quiet, "nobody"}: return animal(k)
            return answered(q["criteria"][k]) if k != quiet else "Not mentioned" if quiet != "leave" else "Leave it"
        out.append({"id": key, "ask": asked_as(key), "options": [label(k) for k in [best, *ranked[:3]]], "more": max(0, len(ranked) - 3), "value": label(best), "sure": round(p[best], 3), "second": label(ranked[0]) if ranked and p.get(ranked[0], 0) >= .02 and label(ranked[0]) != label(best) else None, "source": "jev"})
    return out


async def edit(prompt: str, instruction: str, genome: dict, history: list[dict], part: str | None = None):
    from .forge import public_receipt, totals
    api_key = get_api_key()
    if not api_key: raise RuntimeError("A TypeSafe API key is not configured")
    yield {"type": "stage", "stage": "understanding"}
    genome, _ = migrate_genome(genome); run_id = "edit-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]; output = folder(run_id); output.mkdir(parents=True, exist_ok=False)
    ledger = open_ledger(); engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=EDIT_CALL_CAP, output=output, api_key=api_key, concurrency=1)
    try:
        now_ = await asyncio.to_thread(build, genome, [d for d in history if d.get("gene") in GENES]); state = state_of(instruction, now_, genome, part); answers, receipts, tree = {}, [], []
        for stage, asking in (("wish", first_questions), ("express", lambda: later_questions(answers, now_)), ("lender", lambda: last_questions(answers))):
            questions = asking()
            if not questions: continue
            row = await engine.evaluate({"id": stage, "group": "forge-edit", "state": state, "questions": questions}, MODEL)
            if row.get("status") != "ok": raise JevRequestError(row)
            answers.update(row["response"]["answers"]); receipts.append(public_receipt(row)); tree.append({"stage": stage, "title": STAGES[stage], "items": shown_decisions(questions, answers, None if tree else part)})
            yield {"type": "decisions", **tree[-1]}
        yield {"type": "stage", "stage": "choosing"}
        result = await asyncio.to_thread(apply_answers, genome, answers, history=history, instruction=instruction, part=part)
        for d in result["decisions"]:
            if d.get("origin") == "edit" and "request_id" not in d: d["request_id"] = receipts[0]["request_id"]
        summary = {"run_id": run_id, "prompt": prompt, "instruction": instruction, **result, "tree": tree, "model": MODEL, "alternatives": alternatives(result["genome"], result["decisions"]), "explain": explain(result["genome"], result["decisions"], result["phenotype"], build), "receipt": receipts[0],
                   "totals": totals(receipts, ledger, run_id), "completed_at": utc_now()}
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
        (output / "edit-summary.json").write_text(json.dumps(summary, ensure_ascii=False) + "\n", encoding="utf-8")
    finally:
        await engine.close()


def switch(genome: dict, history: list[dict], gene: str, value: str) -> tuple[dict, list[dict]]:
    """Swap an uncertain answer for its runner-up using only probabilities already on record."""
    genome, _ = migrate_genome(genome)
    source = next((d for d in reversed(history) if d.get("gene") == gene and d.get("probabilities")), None)
    if source is None or value not in source["probabilities"]:
        raise InvalidOperation("Jev did not consider that answer, so it cannot be switched without a new question.")
    if source.get("origin") == "explicit":
        raise InvalidOperation("This was stated in your own words and stays as you said it.")
    updated = {**genome, gene: typed(gene, value)}
    if gene == "species_like":
        # Parts that simply followed the whole animal keep following it.
        for part in ("head_like", "coat_like", "limb_like", "appendage_like"):
            if genome.get(part) == genome.get(gene): updated[part] = value
    decision = {**source, "index": len(history) + 1, "value": typed(gene, value), "origin": "switched", "wave": "switch", "wave_label": "Runner-up chosen by you"}
    return updated, [*history, decision]
