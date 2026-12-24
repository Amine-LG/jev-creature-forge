"""An edit in the user's own words, on the same levels as a new creature.

  1. What do the words touch? For every part: do they speak of it, and should it be there afterwards? "Not mentioned" is always an answer.
     When they leave open what should change ("lonelier"): what is the creature there for now, and how should people feel?
  2. How should it be? Details only for what was touched. For an open wish: which shape, colour or covering of the library expresses it,
     where "leave it as it is" is always an answer.
Then the answers are carried out with the same functions as for a new creature (compile.py), every order tried on the creature that stands
there: missing is added, different is changed, unwanted is taken away, and what is already so is said kindly. Each decision says what became
of it (`tree`). No word of the request is looked up in a list here, and no answer is overruled without a named rule of rules.py in the tree.
"""
from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid
from copy import deepcopy

from jev_lab.core import JevRequestError, SemanticEngine, utc_now
from .hair import WORDS as HAIR_WORDS, human_head, styles as hair_styles
from . import library as shelf, questions, roles
from .asked import have, many, word
from .compile import HOLDS, Judged, Site, animal, genes as set_genes, places, rows as told_rows, words as spoken_words
from .config import MODEL
from .line import line
from .crosses import HUMAN, animals, body as anatomy
from .errors import InvalidOperation
from .migrations import migrate_genome
from .phenotype import alternatives, build
from .clothes import STUFFS, an, outfit_name
from .revise import a, add, belongs, called, there, valid
from .visitors import folder, get_api_key, ledger as open_ledger
from .told import explain, typed
from .schema import GENES
from .species import library

log = logging.getLogger("creature")
EDIT_CALL_CAP = 6                    # everything, what stays open, what would show it, and retries
SHOW = "show"             # the row of the last question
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
NOT, KEEP = "not_mentioned", "Leave it as it is"
HARD = {"stone", "metal", "glass", "bark", "crystal", "ice", "energy", "fire", "smoke", "water"}                                       # what no animal is made of
STEP = {"bit_less": 1 / 1.18, "less": 1 / 1.42, "much_less": 1 / 1.9, "bit_more": 1.18, "more": 1.42, "much_more": 1.9}      # against what it is now


# --- 1. what the words touch ------------------------------------------------------------------------------------------

def choice(text: str, **options) -> dict: return {"type": "choice", "instructions": text, "criteria": options}


def ends(part: str) -> str:
    """The part as a question names it."""
    return PARTS[part][0]


def sizes(part: str) -> dict:
    long = PARTS[part][1] == "long"; more, less, big, small = ("longer", "shorter", "Long", "Short") if long else ("bigger", "smaller", "Big", "Small")
    return {"bit_more": f"A little {more} than now", "more": f"{more.capitalize()} than now", "much_more": f"Much {more} than now, or several times as {'long' if long else 'big'}", "bit_less": f"A little {less} than now", "less": f"{less.capitalize()} than now", "much_less": f"Much {less} than now", "large": big, "very_large": f"Very {big.lower()} or enormous", "small": f"{small} or tiny"}


ESSENCE = {"purpose": "After `request`, what should the creature be there to do?", "feeling": "After `request`, how should people feel when they meet the creature?", "feature": "After `request`, what about the creature should nobody forget?", "believable": "After `request`, what must people believe about the creature?"}


def end_questions() -> dict:
    """What the creature should be like after the request, one literal judgment per question. Every list of options comes from the library."""
    ask, shades = {}, shelf.texts("colours"); coverings = {**shelf.texts("skins"), **{k: f"{t}, growing or lying on it" for k, t in shelf.texts("growths").items() if shelf.load()["growths"][k]["build"]}}
    for part, (name, _, most) in PARTS.items():
        if part == "coat": ask["has_coat"] = choice("Does `request` speak of the whole creature, or of its fur, feathers or skin all over?", **{NOT: "No: only of single parts, or of something else"}, yes="Yes: of the whole creature or its whole coat", no="Yes: its fur or feathers should be gone")
        elif part in ALWAYS: ask[f"has_{part}"] = choice(f"Does `request` speak of the creature's {name}?", **{NOT: f"No: `request` does not mention its {name}"}, yes="Yes: it says what this part should be like", no="Yes: this part should be gone")
        else: ask[f"has_{part}"] = choice(f"After `request`, should the creature have {name}?", **{NOT: f"`request` does not mention {name}"}, yes="Yes: `request` gives it this part, or says what this part should be like", no="No: `request` takes this part away")
        if most: ask[f"count_{part}"] = choice(f"How many {many(part, 2)} should the creature have after `request`? What it has now is in `creature_now`.", **{NOT: "`request` says nothing about their number", "none": "None"}, **{n: n.capitalize() for n in NUMBERS}, more="More than twelve")
        ask[f"size_{part}"] = choice(f"How {'long' if PARTS[part][1] == 'long' else 'big'} should the creature's {name} be after `request`?", **{NOT: f"`request` says nothing about how {'long' if PARTS[part][1] == 'long' else 'big'} this part should be"}, **sizes(part))
        ask[f"whose_{part}"] = choice(f"Whose {name} should the creature have after `request`?", **{NOT: "`request` does not say whose, or keeps its own"}, first="That of the first animal or person `request` names", second="That of the second animal or person `request` names", another="That of a third animal or person `request` names")
        ask[f"colour_{part}"] = choice(f"Which colour should the creature's {name} have after `request`?", **{NOT: "`request` says nothing about the colour of this part"}, darker="A darker shade than now", lighter="A lighter or paler shade than now", natural="Its natural colour again: `request` takes a colour away", **shades)
        ask[f"made_{part}"] = choice(f"What should the creature's {name} be made of or covered with after `request`?", **{NOT: "`request` names no material or covering for this part"}, **coverings, clean="Nothing any more: `request` takes off what grows or lies on it", natural="What such an animal is naturally made of: `request` takes a material away")
    ask["whole"] = choice("Should the whole creature become another animal or person?", **{NOT: "No: `request` is about a part, a colour, a material, a size, a feeling or a place"}, first="Yes: the first animal or person `request` names, whatever else it says", second="Yes: the second animal or person `request` names", both="Yes: a mixture of the two animals or persons `request` names")
    everybody = {**{k: v for k, v in animals().items() if k != HUMAN}, HUMAN: "A human being or a man", "woman": "A woman or a girl"}
    for n in ("first", "second"):
        ask[n] = choice(f"Which animal or person does `request` name {n}? When it is not in the list, which one has the body most like it?", nobody=f"`request` names no {'animal or person' if n == 'first' else 'second animal or person'}", **everybody)
        ask[f"{n}_fits"] = {"type": "noul", "instructions": f"Is the animal or person that `request` names {n} itself one of these: {', '.join(v.lower() for k, v in animals().items() if k != HUMAN)}, a human being?", "criteria": {"true": f"Yes, or `request` names no {n} one", "false": "No: it is another kind of animal or being, and only similar to one of these"}}
    ask["scale"] = choice("How big should the creature as a whole be after `request`?", **{NOT: "`request` says nothing about the size of the whole creature"}, **{**sizes("eyes"), "small": "Small"}, tiny="Tiny, as small as a mouse or an insect", giant="Gigantic, as big as a house or a mountain")
    ask["weight"] = choice("How fat, thin or strong should the creature be after `request`?", **{NOT: "`request` says nothing about its weight or build"}, thinner="Thinner, leaner or bonier", much_thinner="Very thin", heavier="Heavier, fatter, stronger or more muscular", much_heavier="Very fat or very strong")
    ask["age"] = choice("How old should the creature be after `request`?", **{NOT: "`request` says nothing about its age"}, **shelf.texts("ages"))
    ask["pattern"] = choice("Which pattern should the creature have after `request`?", **{NOT: "`request` says nothing about stripes, spots or a pattern"}, **shelf.texts("patterns"))
    ask["pattern_colour"] = choice("Which colour should the creature's stripes or spots have after `request`?", **{NOT: "`request` names no colour for stripes or spots"}, **shades)
    ask["place"] = choice("Which of these comes closest to the place where the creature should stand after `request`?", **{NOT: "`request` names no place, climate or season"}, **shelf.texts("habitats"))
    ask["skin_state"] = choice("In which condition should the creature's skin or coat be after `request`?", **{NOT: "`request` says nothing about scars, wounds or water"}, scars="Scarred or wounded", wet="Wet or soaked", dry="Dry again")
    ask["wearing"] = choice("After `request`, should what the creature wears on its head, face or neck, or holds in its hand, be another than now: a hat, a helmet, a crown, glasses, a moustache, a tie, a scarf, a medal, headphones, an umbrella, a bag? What it wears and holds now is in `creature_now`.", **{NOT: "`request` does not speak of such a thing"}, yes="Yes: `request` gives it such a thing, or says which one or which colour it should be", no="No: `request` takes such a thing away, or wants it put down or gone")
    ask["wears"] = choice("What should the creature wear on its body after `request`?", **{NOT: "`request` does not speak of clothes; hats, glasses and things in the hand do not count"}, clothes="Clothes, such as a shirt, a jacket, a dress, a robe or a cape", nothing="No clothes: `request` takes them off")
    ask["wears_colour"] = choice("Which colour should the creature's clothes have after `request`?", **{NOT: "`request` names no colour for clothes"}, **shades)
    ask["wears_kind"] = choice("Which kind of clothes should the creature wear after `request`?", **{NOT: "`request` names no kind of clothes"}, **shelf.texts("garments"))
    ask["wears_stuff"] = choice("What should the creature's clothes be made of after `request`?", **{NOT: "`request` does not say what clothes are made of"}, **STUFFS)
    for which, word in (("hair", "hair on its head"), ("beard", "beard")):
        ask[which] = choice(f"Which {word} should the creature have after `request`?", **{NOT: f"`request` does not speak of its {which}"}, none=f"No {which}", **hair_styles(which))
    ask["hair_colour"] = choice("Which colour should the hair or beard of the creature be after `request`?", **{NOT: "`request` names no colour for hair or beard"}, **shelf.texts("colours") | HAIR_WORDS)
    ask["thing"] = choice("Does `request` ask for a thing that is neither a part of a body nor clothes, or for something inside its mouth? Which of these comes closest to it?", **{NOT: "No: `request` asks for no such thing"}, **shelf.texts("stand_ins"), none="Another thing, such as a sword, glasses, wheels or a bag: nothing here comes close")
    ask["open"] = {"type": "noul", "instructions": "Does `request` leave open what should change? It does when it names a feeling, a character or a judgment (such as scarier, cuter, more royal or better), or only tells what has happened to the creature, where it goes, or what it has learned or found out, without saying what exactly should look different.", "criteria": {"true": "Yes: a feeling, a character, a judgment or an event, and what should change is left open", "false": "No: everything it asks for is a part, a number, a size, a colour, a material, an animal, an age, clothes or a place"}}
    ask |= {id: choice(ESSENCE[id], **shelf.texts(file)) for id, file, _ in questions.ESSENCE}
    ask["feeling_too"] = choice("Does `request` want two feelings at once, such as dangerous but still sweet? Which feeling should people have besides the strongest one?", **{NOT: "No: `request` wants one feeling only"}, **shelf.texts("feelings"))
    ask |= roles.first()
    ask["reach"] = choice("How much of the creature in `creature_now` has to be swapped for another shape before people see what `request` asks for?", none="Nothing: its eyes, expression, colours, skin, size, temper or the place around it can show it", one="One part, such as its head, its horns, its legs or its tail", several="Several parts: it has to become clearly another shape")
    ask["fresh"] = {"type": "noul", "instructions": "Is `request` a change to the creature in `creature_now`, or does it describe another creature altogether?", "criteria": {"true": "Another creature altogether: `request` reads as the whole description of a new one, with what it is and often what it does or where it lives, and does not speak of \"it\"", "false": "A change to this creature: a part, a look, a feeling, something that happened to it, or what it should turn into"}}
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
    worn = ["It wears or holds: " + ", ".join(shelf.load()["worn"][w["id"]]["looks"].lower() + " in " + w["colour"].replace("_", " ") for w in ph["worn"]) + "."] if ph.get("worn") else []
    return ["It has " + ", ".join(out) + ".", *worn, *(["It has no " + ", no ".join(none) + "."] if none else []), f"It is made of {substance(ph)}." if substance(ph) else f"It is covered in {'skin' if ph['cover'] == 'wet' else ph['cover']}.", *([f"It is made from {' and '.join(whose)}."] if whose else []), f"It wears {an(outfit_name(ph['clothes']))} of {ph['clothes'].get('material', 'cloth')}." if ph.get("clothes") else "It wears no clothes."]


def state_of(instruction: str, ph: dict, genome: dict, part: str | None, answers: dict | None = None) -> dict:
    """Everything Jev reads. A tapped part is only told; what "it" means is Jev's to say. Later it also reads what the creature should become."""
    lib = shelf.load(); was = questions.creature(genome["judged"], lib) if genome.get("judged") else {}
    become = {k: " ".join(lib[file][best]["looks"].split()) for id, file, k in (("purpose", "purposes", "it_is_there_to"), ("feeling", "feelings", "people_should_feel"), ("feature", "features", "nobody_should_forget"), ("believable", "beliefs", "people_must_believe")) if (best := leading(answers, id, "")) in lib[file]} if answers and felt(answers) else {}
    if become and (too := leading(answers, "feeling_too")) and too != leading(answers, "feeling", ""): become["people_should_feel"] += ". And at the same time: " + " ".join(lib["feelings"][too]["looks"].split())
    return {"request": instruction, "creature_now": now(ph, genome), **({"what_it_was_made_for": was} if was else {}), **({"what_it_should_become": become} if become else {}),
            **({"tapped_part": f"Before writing `request` the visitor touched the creature's {ends(part)}. \"It\" or \"this\" in `request` can mean that part."} if part in PARTS and part != "coat" else {})}


# --- 2. how it should be ----------------------------------------------------------------------------------------------

DETAILS = ("count", "size", "whose", "colour", "made")
SURFACE = (("skin", "skins", "what covers its body"), ("colour", "colours", "the main colour of its body"), ("pattern", "patterns", "the pattern on its body"), ("growth", "growths", "what grows on it"), ("temper", "tempers", "its temper"), ("habitat", "habitats", "the place around it"))
PLAIN = {"size": {"small": "Smaller", "large": "Bigger", "very_large": "Many times bigger"}, "weight": {"small": "Thinner", "large": "Heavier and stronger"}}


def level_of(key: str, answers: dict) -> int:
    """In which request a question belongs: 1 is what the words touch at all, 2 are details of what they touch, 0 is never asked here."""
    kind, _, part = key.partition("_")
    if key == "made_back": return 1                              # a back is also a place: moss can grow on it without anything standing there
    if kind in DETAILS and part in PARTS: return 2 if speaks(answers, part) or leading(answers, "whole") == "both" and kind == "whose" else 0
    if key in {"pattern_colour", "wears_colour", "wears_kind", "wears_stuff"}: return 2 if leading(answers, key.split("_")[0]) else 0
    return 1


def first_questions() -> dict: return {k: q for k, q in end_questions().items() if level_of(k, {}) == 1}


def carrier(ph: dict) -> dict:
    """This creature as the library describes a body: what it has, so that only what can sit on it is offered."""
    plan = ph["plan"]; has = {p for p in ("arms", "legs", "neck") if there(ph, p)} | {"back", "tail"} | ({"head", "crown", "eyes"} if plan["heads"] else set()) | ({"limbs"} if plan.get("limbs") else set()) | ({"water"} if plan.get("swims") else set())
    return {"has": sorted(has), "own": {}}


def swapped(region: str, key: str, ph: dict, lib: dict) -> bool:
    """This entry takes something away that people know the creature by. Eyes are part of its look, and what it does not have yet, such as horns, is only added."""
    row = lib["regions"][region]; return region != "eyes" and (bool(row.get("main")) or any(there(ph, belongs(o)) for o in (lib[row["file"]].get(key) or {"build": [{"do": p} for p in places(region, ph, lib)]})["build"]))


def cloth_shows(ph: dict) -> bool:
    """Whether its clothes are drawn at all: they are a layer of their own (static/forge3d/skin/garments.js), over whatever the skin is."""
    return bool(ph.get("clothes"))


def later_questions(answers: dict, ph: dict) -> dict:
    """Details of the parts the words touch. For an open wish also: which entries of the library express it."""
    lib, body = shelf.load(), carrier(ph); ask = {k: q for k, q in end_questions().items() if k not in answers and level_of(k, answers) == 2}; spoken = {p for p in PARTS if speaks(answers, p)}
    express = lambda what: f"The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does {what} have to change so that people see that, and to which of these?"
    for region, row in shelf.regions(body, lib).items():
        offered = {k: e["looks"] for k, e in shelf.attachable(region, body, lib).items()}
        if offered and not felt(answers) and spoken & {belongs(o) for k in offered for o in lib[row["file"]][k]["build"]}: ask[f"kind_{region}"] = choice(f"Which of these does `request` describe as the creature's {row['looks']}?", **{NOT: "`request` does not say what it looks like, or it is none of these"}, **offered)
        elif felt(answers) and offered:
            keeps = leading(answers, "reach", "") == "none"; offered = {k: t for k, t in offered.items() if not (keeps and swapped(region, k, ph, lib))}
            if not offered: continue
            ask[f"shape_{region}"] = choice(express(f"its {row['looks']}"), own=KEEP, **offered, **({shelf.WITHOUT: row["without"]} if row.get("without") and not (keeps and swapped(region, shelf.WITHOUT, ph, lib)) else {}))
    if felt(answers):
        ask |= {id: choice(express(what), own=KEEP, **shelf.texts(file)) for id, file, what in SURFACE if id not in answers} | {f"usual_{k}": choice(express(f"its {k}"), own=KEEP, **v) for k, v in PLAIN.items()}
        # Its own feeling is something else than what people feel in front of it, so its temper is asked from its side as well.
        if "temper" not in answers: ask["temper_again"] = choice("Not how people feel, but the creature itself: once `request` is true of it or has been done to it, what does it feel, and how does it then hold itself and look at others?", **dict(list(shelf.texts("tempers").items())[::-1]), own=KEEP)
        if leading(answers, "wears") == "clothes" and (cloth_shows(ph) or not ph.get("clothes")): ask["cloth"] = choice("Which colour would make the creature's clothes what `request` asks for?", **shelf.texts("colours"))
        elif ph.get("clothes") and cloth_shows(ph): ask["cloth"] = choice(express("the colour of its clothes"), own=KEEP, **shelf.texts("colours"))
    if (felt(answers) or leading(answers, "temper")) and there(ph, "eyes"): ask["expression"] = choice("Once `request` is true of the creature, or has been done to it: which face does it make?", **shelf.texts("expressions"), own=KEEP)
    if felt(answers) and ph.get("clothes") and leading(answers, "wears_kind", NOT) == NOT: ask["garments"] = choice(express("the kind of clothes it wears"), own=KEEP, **shelf.texts("garments"))
    if roles.role(answers): ask |= roles.questions(ph)
    wearing, can = leading(answers, "wearing"), {k: e["looks"] for k, e in lib["worn"].items() if roles.can_hold(e, ph)}
    if wearing == "yes" or wearing != "no" and leading(answers, "thing", NOT) == "none":          # "another thing": which one is asked too. What was asked for by name is always on the list: when this body cannot carry it, the builder says so
        can = {k: e["looks"] for k, e in lib["worn"].items()}
        have = {w["id"] for w in ph.get("worn") or []}
        ask["worn_add"] = choice("`request` speaks of something the creature should wear or hold. Which of these is it, or comes closest? When `request` does not say which kind, which one suits the creature in `creature_now` best? A thing it wears already is the answer only when `request` asks for that very thing in another colour.", none="Something else: `request` names a thing that none of these comes close to", **{k: v + (" (it wears this one already)" if k in have else "") for k, v in can.items()})
        ask["worn_tint"] = choice("Which colour should the thing on its head, face, neck or in its hand have after `request`?", **{NOT: "`request` names no colour for it"}, **shelf.texts("colours"))
    if wearing != "yes" and ph.get("worn") and (wearing == "no" or "worn_add" in ask):               # a thing of its own may be meant to go, also where that was not heard at first
        ask["worn_off"] = choice("Which of the things the creature wears or holds should it lose after `request`?", all="All of them", none="None of these: `request` takes nothing away, or names a thing that it does not wear", **{w["id"]: lib["worn"][w["id"]]["looks"] for w in ph["worn"]})
    elif felt(answers) and can: ask["worn"] = choice(express("what it wears on its head, face or neck, or holds in its hand"), own=KEEP, **can)
    return ask


def last_questions(answers: dict) -> dict:
    """Who the third animal is. Asked only when the words name three."""
    ask, everybody = {}, {**{k: v for k, v in animals().items() if k != HUMAN}, HUMAN: "A human being or a man", "woman": "A woman or a girl"}
    for p in PARTS:
        if speaks(answers, p) and leading(answers, f"whose_{p}") == "another": ask[f"lender_{p}"] = choice(f"Which animal or person should the creature's {ends(p)} come from after `request`? When it is not in the list, which one has the body most like it?", **everybody)
    return ask


def odds(answers: dict | None, key: str) -> dict: return ((answers or {}).get(key) or {}).get("probabilities") or {}


def leading(answers: dict | None, key: str, quiet: str = NOT) -> str | None:
    """The answer Jev gives, when it finds it more likely than not that the request says something about this."""
    p = odds(answers, key); rest = {k: v for k, v in p.items() if k != quiet}
    return max(rest, key=rest.get) if rest and p.get(quiet, 0) <= .5 else None


def speaks(answers: dict, part: str) -> bool: return bool(leading(answers, f"has_{part}")) or part == "back" and bool(leading(answers, "made_back"))


def felt(answers: dict) -> bool:
    """An open wish. A role is not one: what tells it is asked for by itself (roles.py)."""
    return float((answers.get("open") or {}).get("noul") or 0) >= .5 and not roles.role(answers)


# --- 3. the answers, carried out on the creature that stands there ---------------------------------------------------

IDS = {"first": "animal_1", "second": "animal_2", "first_fits": "animal_1_same", "second_fits": "animal_2_same", "wears": "speaks_clothes", "wears_colour": "colour_clothes", "scale": "grow", "weight": "build"}
KEYS = {NOT: "unsaid", "nobody": "none", "another": "third"}; OWN_KEYS = {"wears": {"clothes": "yes", "nothing": "no"}, "thing": {"none": "nothing_like_it"}, "reach": {"none": "look"}}
FREE = {*roles.IDS, roles.TURNS, "worn", "garments", SHOW, "reach", "feeling_too", "skin", "colour", "growth", "temper", "habitat", "cloth", *ESSENCE}                      # what Jev chose; everything else is what it read in the words
SHORT = {"hair": "Which hair?", "beard": "Which beard?", "hair_colour": "Hair of which colour?", "wears_kind": "Which clothes should it wear?", "wears_stuff": "Made of what?", "garments": "Should its clothes change to show it?", "wearing": "Should it wear or hold something else?", "worn_add": "Which thing?", "worn_add_too": "And which second thing?", "worn_tint": "In which colour?", "worn_off": "Which should come off?", "worn": "Should it wear or hold something to show it?", "whole": "Should all of it become somebody else?", "first": "Which animal is meant?", "second": "And which second animal?", "first_fits": "Do I know this animal?", "second_fits": "And the second one?", "scale": "How big should it be?", "weight": "How heavy should it be?", "age": "How old should it be?", "pattern": "Which pattern?", "pattern_colour": "In which colour?", "place": "Where should it stand?", "skin_state": "In which condition is its skin?", "wears": "Should it wear clothes?", "wears_colour": "In which colour?", "thing": "What comes closest to the thing you asked for?",
         "open": "Do your words leave open what should change?", "purpose": "What should it be there to do?", "feeling": "How should people feel when they meet it?", "feature": "What should nobody forget about it?", "believable": "What must people believe?", "feeling_too": "And should they feel something else as well?", "reach": "How much of its shape has to change for that?", "show": "Which change would show it at once?", "skin": "Should another skin show it?", "colour": "Should another colour show it?", "growth": "Should something grow on it?", "temper": "Should its temper change?", "habitat": "Should it stand somewhere else?", "cloth": "Should its clothes have another colour?", "usual_size": "Should its size show it?", "usual_weight": "Should its build show it?", **roles.SHORT}
SAY = {"muzzle": "mouth or nose", "mane": "mane or hair", "shell": "shell or hump", "fin": "fins"}           # what the page calls a part
PLURALS = {"eyes", "ears", "legs", "feet", "arms", "wings", "horns", "tusks", "fin"}


def asked_as(key: str) -> str:
    """The question in the few words the page has room for."""
    if key.startswith("keeps_"): return f"Does it keep its {shelf.load()['worn'][key.removeprefix('keeps_')].get('name') or key.removeprefix('keeps_').replace('_', ' ')}?"
    kind, _, part = key.partition("_"); name = SAY.get(part, part); are = part in PLURALS; region = shelf.load()["regions"].get(part, {}).get("called", part); the = f"the {region}" if " of its " in region else f"its {region}"
    if key in SHORT: return SHORT[key]
    if kind == "has": return f"Is this about its {name}?" if part in ALWAYS else f"Should it have {name if are or part == 'mane' else a(name)}?"
    if kind == "shape": return f"Should {the} show it?"
    if kind == "kind": return f"What should {the} look like?"
    if kind in {"whose", "lender"}: return f"Whose {name}?"
    if kind == "colour": return f"Which colour for its {name}?"
    return f"How many {many(part, 2)}?" if kind == "count" else f"How {PARTS[part][1]} should its {name} be?" if kind == "size" else f"What {'are' if are else 'is'} its {name} made of?"


def answered(text: str) -> str:
    """An answer as the page shows it: without the explanation Jev reads behind it."""
    text = text.replace("`request`", "your request"); return text.split(": ", 1)[0] if text.startswith(("Yes: ", "No: ")) else text


def heard(answers: dict, asked: list[dict], instruction: str) -> dict:
    """The answers in the form compile.py reads (see there), with the questions as the page shows them. What nobody spoke of is left out."""
    out, rows = {}, {}
    for level, ask in enumerate(asked, 1):
        for key, question in ask.items():
            row = answers.get(key); p = (row or {}).get("probabilities") or {}
            if not row or key in {"about", "fresh"} or level_of(key, answers) == 0 or p.get(NOT, p.get("nobody", 0)) >= .97 or key in {"open", "reach", "feeling_too", *ESSENCE} and not felt(answers) or key.endswith("_fits") and not leading(answers, key.removesuffix("_fits"), "nobody"): continue
            id = IDS.get(key) or ("animal_3" if key.startswith("lender_") else f"speaks_{key[4:]}" if key.startswith("has_") else key); swap = {**KEYS, **OWN_KEYS.get(key, {})}; part = key.partition("_")[2]
            if "noul" in row: out[id] = {"yes": round(row["noul"], 4), "no": round(1 - row["noul"], 4)}; options = {"yes": "Yes", "no": "No, but it is like one I know" if key.endswith("_fits") else "No"}
            else: out[id] = {swap.get(k, k): round(v, 4) for k, v in p.items() if v >= .001}; options = {swap.get(k, k): "Not mentioned" if k in {NOT, "nobody"} else answered(t) for k, t in question["criteria"].items() if p.get(k, 0) >= .001}
            rows[id] = {"level": level, "region": part or None, "ask": asked_as(key), "options": options, "of": len(question.get("criteria") or {}), "words": id not in FREE and not key.startswith(("shape_", "usual_")) and not (id == "pattern" and "own" in question["criteria"])}
    for q in (q for x, q in rows.items() if x.startswith("whose_")): q["options"] |= {k: t for k, t in {"first": "The first animal you named", "second": "The second animal you named", "third": "A third animal"}.items() if k in q["options"]}
    for id in ("animal_1", "animal_2", "animal_3"):                                              # whose part it is says "the first animal": the page names it
        if id in out:
            who = {"first": "animal_1", "second": "animal_2", "third": "animal_3"}
            for x, q in rows.items():
                if x.startswith("whose_") or x == "whole":
                    for key in q["options"]:
                        if who.get(key) == id: best = max((k for k in out[id] if k != "none"), key=out[id].get, default=None); q["options"][key] = ({HUMAN: "A person", "woman": "A woman"}.get(best) or a(called(best)).capitalize()) if best else q["options"][key]
    return {"library": shelf.version(), "description": instruction, "answers": out, "asked": rows}


def bodies(j: Judged) -> list[dict]:
    """The whole creature becomes somebody else. A role never does that."""
    who = j.pick("whole"); one, two = (animal(j, k) for k in ("first", "second"))
    if who and j.pick(roles.TURNS) == "role": j.did["whole"] = ["It is a role, so it stays who it is."]; return []
    if not who: return []
    if who != "both" or not (one and two): x = animal(j, who) or one; return [{"do": "whole", "from": x}] if x else []
    owners = {}
    for part, owner in (("head", "head"), ("body", "torso"), ("arms", "front_limbs"), ("legs", "hind_limbs"), ("coat", "skin"), ("tail", "tail"), ("horns", "extras")):
        p, tapped = j.all.get(f"whose_{part}") or {}, j.instead.get(f"whose_{part}"); owners[owner] = two if tapped == "second" or not tapped and p.get("second", 0) > p.get("first", 0) else one
    return [{"do": "whole", "from": one, "with": two, "owners": owners}]


def drawn(ph: dict) -> dict: return {k: v for k, v in ph.items() if k not in {"why", "explain"}}


class Wishes(Judged):
    """In an edit everything stays that nobody spoke of. So where it is a near tie whether the words speak of something at all, it only counts when they ask for nothing clearer."""
    def __init__(self, judged: dict, lib: dict):
        super().__init__(judged, lib); clear = lambda id: (p := self.policy(id))["state"] == "clear" and p["winner"] not in {"unsaid", "none", "no", None}
        self.clear = any(clear(id) for id, q in self.asked.items() if q["level"] == 1 and q["words"] and not id.startswith("animal_") or id.startswith("speaks_"))

    def pick(self, id: str) -> str | None:
        p = self.policy(id)
        if id != roles.TURNS and self.clear and p["state"] == "close" and "unsaid" in {p["winner"], p["second"]} and p["winner"] != "unsaid": self.did[id] = ["Your words hardly speak of this, next to what they clearly ask for, so it stays."]; return None
        return super().pick(id)


class Edited(Site):
    """The creature that stands there, changed order by order. Every order is tried first; only what worked is kept."""
    edited = True

    def __init__(self, j: Judged, genome: dict, history: list[dict], prefix: str = ""):
        self.j, self.genome, self.decisions, self.prefix = j, dict(genome), list(history), prefix; self.ph = self.before = build(genome, history); self.orders, self.changes, self.already = [], [], []

    def do(self, id: str, orders: list[dict], who: str = "jev", did: str | None = None) -> bool:
        done, told = False, self.j.did.setdefault(id, []); by = "you" if id in self.j.instead else who
        for one in orders:
            if one["do"] == "natural":
                one = self.again(id, one)
                if one is None: done = True; continue
            one = {**one, "who": by, "id": self.prefix + id}
            if not valid([one]): log.error("The library asks for something that cannot be built, for %s", id); told.append("I cannot build that yet, so I left it out."); continue
            old = list(self.genome.get("edits") or []); trial = {**self.genome, "edits": add(old, [one])}; report: list[dict] = []; ph = build(trial, self.decisions, report); mine = next((r for r in reversed(report) if r["order"] is one), {"done": False, "note": None, "part": belongs(one)})
            if not mine["done"] and len(trial["edits"]) <= len(old):                                   # it undoes an earlier edit: taking that one back is all there is to do
                undone = {**self.genome, "edits": trial["edits"][:-1]}; back = build(undone, self.decisions)
                if drawn(back) != drawn(self.ph): trial, ph, mine = undone, back, {"done": True, "part": belongs(one), "text": "Back to how it was", "note": None}
            if mine["done"]:
                self.genome, self.ph, done = trial, ph, True; told += [t for t in (mine["text"], mine["note"]) if t]; self.changed(id, mine["part"], mine["text"], order=one)
                if mine["note"] and who == "words": self.j.notes.append(mine["note"])
            elif mine["note"]: told.append(mine["note"]); self.already += [(belongs(one), mine["note"])] if who == "words" else []
        if did and done and who != "words": self.j.did[id] = [did]
        return done

    def changed(self, id: str, part: str, text: str, **more) -> None:
        self.j.part.setdefault(id, part)
        if not any(c["text"] == text and c["part"] == part for c in self.changes): self.changes.append({"part": part, "text": text, **more, "origin": "edit", "id": self.prefix + id})

    def again(self, id: str, one: dict) -> dict | None:
        """Its own colour or skin again: what earlier sentences put there is taken off. Returns an order when there was nothing to take off."""
        bare, home, whole = natural(self.genome, one), home_of(self.genome), one["part"] == "coat"; rows = self.decisions
        if bare.get("surface") != self.genome.get("surface"): rows = [*rows, gene_row(rows, "surface", self.genome.get("surface"), bare["surface"], self.j.judged["description"])]
        ph = build(bare, rows)
        if drawn(ph) != drawn(self.ph): self.genome, self.ph, self.decisions = bare, ph, rows; self.j.did[id].append(f"Its own {one['value']} again"); self.changed(id, belongs({"do": "paint", "part": one["part"]}), f"Its own {one['value']} again"); return None
        if home: return {"do": "coat", "from": home} if whole else {"do": "wear", "part": one["part"], "from": home}
        return {"do": "paint", "part": one["part"], "value": "tan"} if one["value"] == "colour" else {"do": "cover", **({} if whole else {"part": one["part"]}), "value": "skin"}

    def same(self, id: str, part: str) -> None:
        """The words ask for what is there."""
        if part in ALWAYS or part == "head" and have(self.ph, part) == 1 or part in {c["part"] for c in self.changes}: return
        text = f"It already has {article(part, self.ph)}."; self.j.did[id] = [text]; self.already.append((part, text))

    def relative(self, kind: str, part: str, key: str) -> list[dict]:
        """What only makes sense against something that stands there: darker, its own colour again, nothing growing any more."""
        if key == "natural": return [{"do": "natural", "part": part, "value": "material" if kind == "made" else "colour"}]
        if key == "clean": return [{"do": "over", "part": "all" if part == "coat" else part, "value": "none"}]
        return [{"do": "paint", "part": part, "value": key}] if key in {"darker", "lighter"} else []


def gene_row(rows: list[dict], gene: str, was, value, instruction: str, p: dict | None = None) -> dict:
    return {"index": len(rows) + 1, "gene": gene, "label": GENES[gene].label, "primitive": GENES[gene].primitive, "previous": was, "value": value, "origin": "edit", **({"probabilities": p} if p else {}), "wave": "edit", "wave_label": "Your edit", "evidence": instruction}


def article(part: str, ph: dict) -> str:
    n = have(ph, part) if PARTS[part][2] else 0
    return f"{word(n)} {many(part, n)}" if n > 1 or part in {"head", "eyes"} else {"tail": "a tail", "beak": "a beak", "mane": "a mane", "trunk": "a trunk", "shell": "something on its back", "fin": "fins", "back": "a back like that"}.get(part, part)


def natural(genome: dict, one: dict) -> dict:
    """The creature without the colour or material an earlier sentence gave it."""
    part, dos = one["part"], {"paint", "pattern"} if one["value"] == "colour" else {"cover", "over"}
    gone = lambda o: o["do"] in dos and (part == "coat" or (o.get("part") or "coat") == part)
    out = {**genome, **{k: [o for o in genome.get(k) or [] if not gone(o)] for k in ("edits", "said")}}
    if part == "coat" and one["value"] == "material" and genome.get("surface") in HARD and (home := home_of(genome)):                # it was forged of stone: every half gets the skin of its own animal back
        out |= {"surface": anatomy(home)["surface"], "unusual_material": False, "scoped_properties": [p for p in genome.get("scoped_properties") or [] if p.get("property") != "material"]}
    return out


def home_of(genome: dict) -> str | None: return next((s for s in [*(genome.get("sources") or []), genome.get("species_like")] if s == HUMAN or s in library()), None)


def attire(j: Judged, site: Edited) -> None:
    """The kind of clothes and the stuff the words name. After the words that dress it: there is nothing to refit before that."""
    kind, stuff = j.pick("wears_kind"), j.pick("wears_stuff")
    if not (kind or stuff) or j.pick("wears") == "no": return
    now = site.ph.get("clothes") or {}
    orders, stuffed = [], now.get("material")
    if kind and kind != now.get("kind"): orders.append({"do": "dress", "part": "clothes", "value": kind}); stuffed = j.lib["garments"][kind]["stuff"]
    if stuff and stuff != stuffed: orders.append({"do": "dress", "part": "clothes", "stuff": stuff})      # an order of its own: another stuff later keeps the outfit
    if orders: site.do("wears_kind" if kind else "wears_stuff", orders, "words")


def locks(j: Judged, site: Edited) -> None:
    """What the words say about its hair and beard. A colour on its own goes to what it has."""
    colour = j.pick("hair_colour"); colour = colour if colour in {*shelf.texts("colours"), *HAIR_WORDS} else None
    spoken = {w: v for w in ("hair", "beard") if (v := j.pick(w)) in {"none", *hair_styles(w)}}
    for which in ("hair", "beard"):
        style = spoken.get(which)
        if style and style != "none" or colour and not spoken and site.ph.get(which):
            site.do(which, [{"do": which, **({"value": style} if style else {}), **({"color": colour} if colour else {})}], "words")
        elif style and site.ph.get(which): site.do(which, [{"do": which, "value": "none"}], "words")


def things(j: Judged, site: Edited) -> None:
    """What the words say it should wear, hold or take off."""
    wearing = j.pick("wearing")
    lost = wearing != "yes" and wearing != "no" and j.pick("worn_off") in {w["id"] for w in site.ph.get("worn") or []} and not j.pick("worn_tint")         # "put the balloon down"
    what = None if lost else j.pick("worn_add") if wearing == "yes" or wearing != "no" and j.pick("thing") == "nothing_like_it" else None
    if what:
        tint = j.pick("worn_tint")
        order = lambda k: {"do": "don", "value": k, **({"color": tint} if tint in j.lib["colours"] else {})}
        site.do("worn_add", [order(what)], "words")
        # Words that name two things ("glasses and a moustache") are heard in the odds: a second one at another place with a good share.
        p = j.all["worn_add"]; rest = [k for k, v in sorted(p.items(), key=lambda kv: -kv[1]) if k not in {what, "none"} and v >= .22 and j.lib["worn"][k]["at"] != j.lib["worn"][what]["at"]]
        if rest: j.all["worn_add_too"] = p; j.asked["worn_add_too"] = j.asked["worn_add"]; site.do("worn_add_too", [order(rest[0])], "words")
    elif (wearing == "no" or lost) and site.ph.get("worn"):
        if (off := j.pick("worn_off")) or "worn_off" not in j.all: site.do("worn_off", [{"do": "don", "value": off or "all", "on": False}], "words")
        else: j.did["worn_off"] = ["It wears no such thing."]; j.notes += j.did["worn_off"]


def stand_in(j: Judged, site: Edited) -> None:
    """A thing that is no part of a body: what comes closest to it, with a sentence that says so. It has to be likelier than that no thing was meant at all."""
    if j.pick("wears_kind") and j.pick("thing") == "armour": return                                        # armour is clothes here, and they are built
    if (j.pick("worn_add") or "worn_off" in j.did) and j.pick("thing") == "nothing_like_it" or j.pick("wearing") == "no" and j.pick("thing") not in j.lib["stand_ins"]: return                             # the thing asked for is one it can wear, hold or lose
    if j.pick("thing") and (j.all["thing"].get(j.pick("thing"), 0) <= j.all["thing"].get("unsaid", 0)) and "thing" not in j.instead: j.did["thing"] = ["Your words probably ask for no thing."]; return
    if entry := j.lib["stand_ins"].get(j.pick("thing")):
        if site.do("thing", entry["build"], "words"): j.notes.append(entry["says"])
    elif j.pick("thing"): j.did["thing"] = ["I cannot make a thing like that yet: I can change its body, its clothes and where it stands."]; j.notes += j.did["thing"]


HEIGHTS = {"tiny": .06, "giant": 12}                             # metres at the shoulder; .625 undoes the power with which the builder grows a body


def all_over(j: Judged, site: Edited) -> None:
    """What the words say about all of it: its size, its build, its pattern, its skin, its age and its place."""
    lib = j.lib
    if size := j.pick("grow"): site.do("grow", [{"do": "scale", "part": "size", "by": round(min(max((HEIGHTS[size] / site.ph["height_m"]) ** .625, .1), 10) if size in HEIGHTS else {"large": 1.6, "very_large": 2.6, "small": .5, **STEP}[size], 4)}], "words")
    if build_ := j.pick("build"): site.do("build", [{"do": "scale", "part": "weight", "by": {"thinner": .76, "much_thinner": .6, "heavier": 1.32, "much_heavier": 1.7}[build_]}], "words")
    if (entry := lib["patterns"].get(j.pick("pattern"))) and j.asked["pattern"]["words"]: ink = j.pick("pattern_colour"); site.do("pattern", [{**o, **({"color": ink} if ink and o["do"] == "pattern" and o["value"] != "none" else {})} for o in entry["build"]], "words")
    if state := j.pick("skin_state"): site.do("skin_state", [{"do": "scars"} if state == "scars" else {"do": "wet", "on": state == "wet"}], "words")
    if place := lib["habitats"].get(j.pick("place")): site.do("place", [{"do": "place", "value": place["build"]["habitat"]}], "words")
    for id in ("age", "temper"): become(j, site, id, id, j.pick(id))


def become(j: Judged, site: Edited, id: str, kind: str, key: str | None) -> None:
    """How old it is, or how it carries itself: what is no order of the builder."""
    gene = {"age": "life_stage", "temper": "temperament"}[kind]
    if not (entry := j.lib[f"{kind}s"].get(key)): return
    now_, sets = site.genome.get(gene), dict(entry["sets"])
    if kind == "age": sets.setdefault(gene, "old" if sets["wear"] > 2 else "adult")
    if (now_ if now_ not in {None, "unspecified"} else "adult" if kind == "age" else None) == sets[gene]: text = f"It is already {'an adult' if sets[gene] == 'adult' else sets[gene]}."; j.did[id] = [text]; site.already += [("body", text)] if j.asked[id]["words"] else []; return
    if "wear" in sets and sets[gene] == "old": sets = {**sets, "wear": max(sets["wear"], site.genome.get("wear") or 0)}                   # what has already seen a lot is not made new by getting older
    for name, value in sets.items(): site.decisions.append(gene_row(site.decisions, name, site.genome.get(name), value, j.judged["description"], j.all[id])); site.genome[name] = value
    if entry.get("mood"): site.genome["carriage"] = {k: v for k, v in entry["mood"].items()}
    site.ph = build(site.genome, site.decisions)
    if entry.get("face") and site.ph["plan"].get("heads"): site.do(id, [{"do": "face", "value": entry["face"]}], "words" if j.asked[id]["words"] else "jev")
    text = {"old": "Older", "young": "Younger", "adult": "Grown up"}.get(sets[gene]) or f"{entry['looks'].split(':')[0].split(' and ')[0]}"; j.did[id] = [text]; site.changed(id, "body", text, gene=gene, value=sets[gene])


def orders_for(id: str, key: str, ph: dict, lib: dict) -> tuple[list[dict], str | None]:
    """What the builder is told for one answer of one row, and how that answer reads. Any other row reads the library file of its name."""
    kind, _, region = id.partition("_")
    if kind == "shape":
        row = lib["regions"][region]
        if key == shelf.WITHOUT: return [{"do": p, "on": False} for p in places(region, ph, lib) if there(ph, p)], row["without"]
        entry = lib[row["file"]].get(key)
    elif id in {"usual_size", "usual_weight"}:
        by = {"usual_size": {"small": .6, "large": 1.6, "very_large": 2.6}, "usual_weight": {"small": .74, "large": 1.32}}[id].get(key); what = kind and region
        return [{"do": "scale", "part": what, "by": by}] if by else [], PLAIN[what].get(key)
    elif id == "cloth": entry = lib["colours"].get(key); return [{**o, "part": "clothes"} for o in (entry or {}).get("build", [])], (entry or {}).get("looks")
    else:
        file = next((f for i, f, _ in SURFACE if i == id), None) or next((f for f in (id, f"{id}s", kind) if f in lib), None); entry = lib.get(file, {}).get(key)
        if entry and id == "habitat": return [{"do": "place", "value": entry["build"]["habitat"]}], entry["looks"]
    return list((entry or {}).get("build") or []) if id != "temper" else [], (entry or {}).get("looks")


# --- 4. nothing would be seen: which of the changes on offer would show it --------------------------------------------

UNSEEN = {"temper", "habitat", "place"}                        # these alone are hardly seen on the creature itself
OFFERS, NOTHING = 12, "nothing"
LEAD = {"skin": "Its whole skin or covering becomes", "colour": "Its body turns", "growth": "Growing on it", "temper": "How it holds itself and looks at people", "habitat": "The place around it becomes", "cloth": "Its clothes turn", "garments": "Its clothes become"}
WORDINGS = ("Which one or two of these changes would show people at once that `request`?",
            "Somebody meets the creature in `creature_now` and is not told anything. Which of these changes would make them think of `request` at first sight?")


def offer(id: str, key: str, ph: dict, lib: dict) -> str | None:
    """One change on offer as a short sentence."""
    text = orders_for(id, key, ph, lib)[1]
    if not text: return None
    text = " ".join(text.split()); kind, _, region = id.partition("_")
    if kind == "shape": return f"Its {lib['regions'][region].get('called', region)}: {text}"
    if kind == "usual": return f"All of it: {text.lower()}"
    return f"{LEAD.get(id, 'It gets')}: {text}"


def candidates(answers: dict, asked: dict, ph: dict, lib: dict) -> dict[str, str]:
    """The strongest change of every row that could leave the creature as it is, and then the next strongest ones: {row__answer: sentence}."""
    ranked = []
    for id, q in asked.items():
        if "own" not in (q.get("criteria") or {}) or id in UNSEEN: continue
        rows = sorted(((p, k) for k, p in odds(answers, id).items() if k not in {"own", NOT} and offer(id, k, ph, lib)), reverse=True)
        ranked += [(i, -p, id, k) for i, (p, k) in enumerate(rows[:2])]
    return {f"{id}__{k}": offer(id, k, ph, lib) for _, _, id, k in sorted(ranked)[:OFFERS]}


def seen(result: dict) -> bool:
    return any(c["id"].partition(".")[2] not in UNSEEN for c in result["changes"])


def show_questions(genome: dict, answers: dict, asked: list[dict], history: list[dict], instruction: str, part: str | None = None) -> dict:
    """Asked when the words are about the creature as a whole and the answers so far would leave it looking as it did."""
    if not felt(answers): return {}
    result = carried(genome, heard(answers, asked, instruction), history, about=leading(answers, "about", ""), part=part)
    if seen(result): return {}
    lib, ph = shelf.load(), build(genome, [d for d in history if d.get("gene") in GENES]); taken = {c["id"].partition(".")[2] for c in result["changes"]}; offers = candidates(answers, {k: q for k, q in asked[1].items() if k not in taken}, ph, lib)
    if not offers: return {}
    return {id: choice(text, **dict(rows), **{NOTHING: "Nothing visible fits"}) for id, text, rows in ((SHOW, WORDINGS[0], list(offers.items())), (f"{SHOW}_again", WORDINGS[1], list(offers.items())[::-1]))}


def averaged(answers: dict) -> dict:
    """A question asked in two wordings as one answer."""
    for one in (SHOW, roles.TURNS, "temper"):
        if one not in answers: continue
        both = [odds(answers, k) for k in (one, f"{one}_again") if k in answers]
        answers = {**{k: v for k, v in answers.items() if k != f"{one}_again"}, one: {"probabilities": {k: sum(p.get(k, 0) for p in both) / len(both) for k in {k for p in both for k in p}}}}
    return answers


def faced(j: Judged, site: Edited) -> None:
    """The face it makes once the wish is true of it: brows, lids and mouth together (library/expressions.json)."""
    if (key := j.pick("expression")) == "own": j.did["expression"] = ["It keeps its face."]
    elif key: site.do("expression", *orders_for("expression", key, site.ph, j.lib)[:1], "jev", j.lib["expressions"][key]["looks"].split(":")[0] + " look")


def shown(j: Judged, site: Edited) -> None:
    """The change Jev finds would show it best, and a second one on another part when Jev finds it nearly as good."""
    best = j.pick(SHOW)
    if not best: return
    if best == NOTHING: j.did[SHOW] = ["Nothing I can build would show it."]; return
    p = j.all[SHOW]; first = None
    for key in [best, *sorted((k for k in p if k not in {best, NOTHING}), key=p.get, reverse=True)]:
        id, _, value = key.partition("__")
        if any(c["id"] == site.prefix + id for c in site.changes): continue
        if first and (p[key] < .6 * p[first[0]] or p[key] <= p.get(NOTHING, 0)): break
        orders, text = orders_for(id, value, site.ph, j.lib); where = "body" if id == "temper" else belongs(orders[0]) if orders else None
        if where is None or first and where == first[1]: continue
        done = len(site.changes); name = f"{SHOW}_too" if first else SHOW
        if id == "temper": j.all[name] = j.all[SHOW]; become(j, site, name, "temper", value)
        else: site.do(name, orders, "jev", text)
        if len(site.changes) == done: continue
        if first: j.did[SHOW] = [*j.did.get(SHOW, []), *j.did.pop(name, [])]; return
        first = (key, where)


SAME_AGAIN = "It already looks like that."
def expressed(j: Judged, site: Edited) -> None:
    """An open wish: what Jev chose to show it. What the words ask for outright counts more."""
    said = {c["part"] for c in site.changes if (j.asked.get(c["id"].removeprefix(site.prefix)) or {"words": True})["words"]}; lib = j.lib          # hair is dyed under the name of the hair, also where only a colour was asked about
    def show(id: str, orders: list[dict], text: str | None = None) -> None:
        if said & {belongs(o) for o in orders}: j.rule[id] = ("words", j.policy(id)["winner"], None); j.did[id] = []; return
        site.do(id, orders, "jev", text)
    wanted = {r: j.all[f"shape_{r}"].get(k, 0) for r in lib["regions"] if (k := j.pick(f"shape_{r}")) not in {None, "own"} and f"shape_{r}" not in j.instead and swapped(r, k, site.before, lib)}; reach = j.pick("reach") or "look"
    new = set() if reach == "look" else set(wanted) if reach == "several" else set(sorted(wanted, key=wanted.get)[-1:])                        # Jev says how much may change shape; with one part it is the one Jev is surest of
    if "reach" in j.all: j.did["reach"] = [{"look": "So it keeps its shape.", "one": "So only the part that shows it best changes its shape.", "several": "So every part that shows it may change its shape."}[reach]]
    for region, row in lib["regions"].items():
        id = f"shape_{region}"; key = j.pick(id)
        if key == "own": j.did[id] = ["It stays as it is."]
        elif region in wanted and region not in new: j.did[id] = ["It keeps its own: " + ("its look is enough to show it." if reach == "look" else "another part shows it better.")]
        elif key: show(id, *orders_for(id, key, site.ph, lib))
    for id, file, _ in SURFACE:
        if j.pick(id) == "own": j.did[id] = ["It stays as it is."]
        if id != "temper" and j.pick(id) not in {None, "own"} and not j.asked[id]["words"]: show(id, *orders_for(id, j.pick(id), site.ph, lib))
    if j.pick("cloth"): show("cloth", *orders_for("cloth", j.pick("cloth"), site.ph, lib))
    if j.pick("garments") == "own": j.did["garments"] = ["It stays as it is."]
    elif j.pick("garments"): show("garments", *orders_for("garments", j.pick("garments"), site.ph, lib))
    if j.pick("worn") == "own": j.did["worn"] = ["It stays as it is."]
    elif j.pick("worn"): show("worn", *orders_for("worn", j.pick("worn"), site.ph, lib))
    for id in ("usual_size", "usual_weight"):
        if j.pick(id) == "own": j.did[id] = ["It stays as it is."]
        elif j.pick(id): show(id, *orders_for(id, j.pick(id), site.ph, lib))


NO_SIGN = "I understood that, but nothing I can build would show it on this creature yet. Try saying what should change."
UNCLEAR = "I did not find a change in those words. Try a part, a colour, an animal or a feeling, such as “give it a longer tail” or “make it more royal”."
ACTS = "I change how it looks. How it moves is yours to choose, with Walk and Dance."
ELSEWHERE = "That is not about a creature, so it stays as it is."
RESTORES = ("edits", "said", "surface", "unusual_material", "scoped_properties", "life_stage", "wear", "temperament", "carriage")      # everything an edit can change in a creature


def carried(genome: dict, judged: dict, history: list[dict], *, about: str | None = None, part: str | None = None) -> dict:
    """The answers of one edit, carried out. The same answers on the same creature give the same result: the page's "What if?" uses this again."""
    history = [d for d in history or [] if d.get("gene") in GENES]; n = len(genome.get("changes") or []) + 1; prefix = f"edit{n}."; j = Wishes(judged, shelf.load()); site = Edited(j, genome, history, prefix); before = site.before
    if human_head(before) and (j.pick("hair") in hair_styles("hair") or j.pick("beard") in hair_styles("beard") or j.pick("hair_colour") and (before.get("hair") or before.get("beard"))):
        # Words about a person's hair or beard are not about a mane, nor about fur of that colour on the face.
        heard = ["speaks_mane", "size_mane", "colour_mane", *(["made_head"] if j.pick("made_head") in {"fur", "wool"} else []), *(["colour_head"] if j.pick("colour_head") == j.pick("hair_colour") else [])]
        for id in heard: j.all.pop(id, None)
    if about != "other" or j.pick("open") == "yes" or j.pick("turns") in {"role", "kind"} or j.pick("worn_add") and j.policy("worn_add")["state"] == "clear":          # what happened to it, or what it became, is about the creature
        if whole := bodies(j): site.do("whole", whole, "words"); site.whole = "mixture" if whole[0].get("with") else whole[0]["from"]
        locks(j, site); things(j, site); stand_in(j, site); spoken_words(j, site); attire(j, site); all_over(j, site); expressed(j, site); faced(j, site); shown(j, site); roles.carry_out(j, site, become)
        for id, text in [("open", "So I asked which of its parts should show it.")] + [(id, "So I asked how it should be.") for id in j.all if id.startswith("speaks_")]:
            if j.pick(id) == "yes" and not j.did.get(id) and id not in j.rule: j.did[id] = [text]
    for i, key in ((1, "first"), (2, "second"), (3, "third")):
        x = animal(j, key)
        doubt = j.policy(f"animal_{i}_same")
        if x and doubt["winner"] == "no" and doubt["state"] == "clear" and any(o.get("from") == x or o.get("with") == x for c in site.changes for o in [c.get("order") or {}]):
            j.did[f"animal_{i}_same"] = [f"I do not know that animal well. The closest one I have measured is the {called(x)}, so I used that." if x not in {HUMAN, "woman"} else "The closest body I know for that is a person's, so I used that."]; j.notes += j.did[f"animal_{i}_same"]
    updated, changes, done, notes = site.genome, site.changes, {c["part"] for c in site.changes}, list(dict.fromkeys(j.notes))
    if not updated.get("edits"): updated.pop("edits", None)
    notes += [text for place, text in dict.fromkeys(site.already) if ("already" not in text or not {place, *(h for h, parts in HOLDS.items() if place in parts)} & set(done)) and text not in notes and not (changes and (j.pick("open") == "yes" or text == SAME_AGAIN))]
    if any(c["id"] == f"{prefix}worn_off" for c in changes): notes = [n for n in notes if n != "It wears no clothes."]          # the tie came off: that was all it had on
    if changes and not notes and drawn(site.ph) == drawn(before): notes.append(SAME_AGAIN)
    if not changes and not notes: notes.append(ACTS if about == "act" else ELSEWHERE if about == "other" else NO_SIGN if j.pick("open") == "yes" else UNCLEAR)
    rows = [{**r, "id": prefix + r["id"], "did": r["did"] or ("Its measured body lends what you asked for." if r["id"].startswith("animal_") else "Nothing had to change for this.")} for r in worth_telling(told_rows(judged, None, j.lib, j))]
    if part in PARTS: rows.insert(0, {"id": f"{prefix}tapped", "level": 1, "region": part, "ask": "Which part did you touch?", "options": [{"key": part, "text": SAY.get(part, part), "p": 1.0}], "winner": part, "second": None, "state": "clear", "source": "tap", "did": "", "part": part})
    if changes:
        was = {k: genome.get(k) for k in RESTORES if genome.get(k) != updated.get(k)}
        updated["changes"] = [*(genome.get("changes") or []), {"judged": judged, "was": was, "rows": len(history), **({"about": about} if about else {}), **({"part": part} if part in PARTS else {})}]
    kept = [SAY.get(p, p) for p in PARTS if p not in {"coat", "body", "belly", "neck", "muzzle"} and there(before, p) and there(site.ph, p) and p not in done] if done and not j.pick("whole") else []
    return {"genome": updated, "decisions": site.decisions, "changes": changes, "phenotype": site.ph, "note": " ".join(notes) or None, "rows": rows, "understood": understood(j, site), "stayed": kept}


def worth_telling(rows: list[dict]) -> list[dict]:
    """The rows somebody can learn something from. An animal only when a part or the whole creature really comes from it, and whether I know it only when I do not."""
    lends = {n for r in rows if r["id"] == "whole" or r["id"].startswith("whose_") for n in (("first", "second") if r["winner"] == "both" else (r["winner"],))}; used = {f"animal_{i}" for i, n in enumerate(("first", "second", "third"), 1) if n in lends}
    return [r for r in rows if r["winner"] not in {"unsaid", "none"} and (not r["id"].startswith("animal_") or r["id"] in used or r["id"].removesuffix("_same") in used and r["winner"] == "no")]


def understood(j: Judged, site: Edited) -> list[str]:
    """At most three short sentences for people: the feeling that was asked for, then what follows from it or from the words, part by part."""
    def text(id: str) -> str:
        t = ((j.asked.get(id) or {}).get("options") or {}).get(j.policy(id)["winner"]) or ""; t = t.split(": ")[0].strip(" ."); return t[:1].lower() + t[1:]
    too = f", and also {text('feeling_too')}" if j.pick("feeling_too") and j.pick("feeling_too") != j.pick("feeling") else ""
    said = [f"People should feel: {text('feeling')}{too}"] if j.pick("open") == "yes" and j.pick("feeling") else []; parts: dict[str, list[str]] = {}
    order = {"temper": 0, "place": 1, "habitat": 1} if said else {}
    for c in sorted(site.changes, key=lambda c: 3 if c["id"].removeprefix(site.prefix).startswith("keeps_") else order.get(c["id"].removeprefix(site.prefix), 2)):
        id = c["id"].removeprefix(site.prefix); kind, _, part = id.partition("_"); what = text(id)
        if id in {"place", "habitat"}: name, what = "Its place", c["text"].removeprefix("Now in ").removeprefix("Now ")
        elif id == "whole": name, what = c["text"], ""
        elif id in {"thing", "garments", "wears_kind", "wears_stuff"} or kind in {"speaks", "count", "worn", "role", "keeps", SHOW}: name, what = c["text"], ""
        elif id == "cloth": name = "Its clothes"
        elif id in SHORT: name = {"grow": "Its size", "build": "Its build", "usual_size": "Its size", "usual_weight": "Its build", "age": "Its age", "colour": "Its colour"}.get(id, f"Its {id.replace('_', ' ')}")
        elif id in {"grow", "build"}: name = {"grow": "Its size", "build": "Its build"}[id]
        else: mine = "clothes" if part == "clothes" else part if kind == "whose" else c["part"]; name = f"Its {SAY.get(mine, mine)}"; what = f"from {what}" if kind == "whose" else what
        if what.split(",")[0] not in parts.setdefault(name, []): parts[name].append(what.split(",")[0])
    return [*said, *(f"{name}: {', '.join(x for x in rows if x)}" if any(rows) else name for name, rows in parts.items())][:3]


def apply_answers(genome: dict, answers: dict, *, history: list[dict] | None = None, instruction: str = "", part: str | None = None, asked: list[dict] | None = None) -> dict:
    """The edited creature. Everything the request does not mention comes out exactly as it went in."""
    if asked is None:
        ph = build(genome, [d for d in history or [] if d.get("gene") in GENES]); asked = [first_questions(), later_questions({k: v for k, v in answers.items() if k in first_questions()}, ph), last_questions(answers)]
        if SHOW in answers: asked.append(show_questions(genome, answers, asked, history or [], instruction, part))
    result = carried(genome, heard(averaged(answers), asked, instruction), history or [], about=leading(answers, "about", ""), part=part)
    return {**result, "fresh": round(float((answers.get("fresh") or {}).get("noul") or 0), 3)}


def exchanged(genome: dict, history: list[dict], id: str, option: str) -> dict:
    """What if another answer had won in an edit? That edit is done again with it, and everything that came after it is done again on top."""
    n, _, own = id.removeprefix("edit").partition("."); changes = genome.get("changes") or []
    if not n.isdigit() or not 1 <= int(n) <= len(changes): raise InvalidOperation("That edit is not part of this creature any more.")
    n = int(n); one = deepcopy(changes[n - 1]); hand = lambda edits: [o for o in edits or [] if not str(o.get("id") or "").startswith("edit")]
    if option not in (one["judged"]["answers"].get(own) or {}): raise InvalidOperation("Jev did not weigh that answer, so it cannot be switched without a new question.")
    one["judged"]["instead"] = {**(one["judged"].get("instead") or {}), own: option}; now_ = {k: v for k, v in genome.items()}; last = hand(genome.get("edits"))
    for change in reversed(changes[n - 1:]):                                                    # back to how it was before that edit
        for k, v in change["was"].items():
            if v is None: now_.pop(k, None)
            else: now_[k] = v
    now_["changes"] = changes[:n - 1]; rows, out = history[:one["rows"]], None
    for i, change in enumerate([one, *changes[n:]]):
        if i: now_["edits"] = add(now_.get("edits") or [], [o for o in hand((change["was"]).get("edits")) if o not in (now_.get("edits") or [])])
        got = carried(now_, change["judged"], rows, about=change.get("about"), part=change.get("part")); now_, rows = got["genome"], got["decisions"]; out = out or got
        if len(now_.get("changes") or []) < n + i: now_["changes"] = [*(now_.get("changes") or []), {**change, "was": {}}]      # it changes nothing now, but it can be switched back
    now_["edits"] = add(now_.get("edits") or [], [o for o in last if o not in (now_.get("edits") or [])])
    if not now_["edits"]: now_.pop("edits")
    return {"genome": now_, "decisions": rows, "phenotype": build(now_, rows), "rows": out["rows"], "note": out["note"], "changes": out["changes"], "understood": out["understood"], "stayed": out["stayed"]}


STAGES = {"wish": "What your words touch", "express": "How it should be", "lender": "Who lends it", "show": "What people would see"}


async def edit(prompt: str, instruction: str, genome: dict, history: list[dict], part: str | None = None):
    from .forge import public_receipt, spent, totals
    api_key = get_api_key()
    if not api_key: raise RuntimeError("A TypeSafe API key is not configured")
    yield {"type": "stage", "stage": "understanding"}
    genome, _ = migrate_genome(genome); run_id = "edit-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]; output = folder(run_id); output.mkdir(parents=True, exist_ok=False)
    ledger = open_ledger(); engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=EDIT_CALL_CAP, output=output, api_key=api_key, concurrency=1, line=line())
    try:
        now_ = await asyncio.to_thread(build, genome, [d for d in history if d.get("gene") in GENES]); answers, receipts, asked = {}, [], []; prefix = f"edit{len(genome.get('changes') or []) + 1}."
        sent: set[str] = set()
        for level, (stage, asking) in enumerate((("wish", first_questions), ("express", lambda: later_questions(answers, now_)), ("lender", lambda: last_questions(answers)),
                                                 (SHOW, lambda: show_questions(genome, answers, asked[:], history, instruction, part))), 1):
            ask = asking(); asked.append(ask)
            if not ask: continue
            row = await engine.evaluate({"id": stage, "group": "forge-edit", "state": state_of(instruction, now_, genome, part, None if stage == SHOW else answers), "questions": ask}, MODEL)
            if row.get("status") != "ok": raise JevRequestError(row)
            answers.update(row["response"]["answers"]); receipts.append(public_receipt(row)); items = [{**r, "id": prefix + r["id"]} for r in worth_telling(told_rows(heard(averaged(answers), asked, instruction))) if r["id"] not in sent]; sent |= {r["id"].removeprefix(prefix) for r in items}
            yield {"type": "decisions", "level": level, "stage": stage, "title": STAGES[stage], "items": items, "spent": spent(receipts[-1])}
        yield {"type": "stage", "stage": "choosing"}
        result = await asyncio.to_thread(apply_answers, genome, answers, history=history, instruction=instruction, part=part, asked=asked); tree = result.pop("rows")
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
