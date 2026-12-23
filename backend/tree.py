"""The decision tree of a new creature: what Jev is asked, in which order, and what each answer means for the builder.

  1. The request   what kind of thing is asked for, which animals it is made of, and what the words say outright about each part
  2. The body      a cross: whose head, chest, limbs, skin and tail. An imagined being: which kind of body shows best what it is about
  3. The surface   only for imagined beings: what covers it, its colours and its proportions, with the body known
  4. The person    how it dances, what it sounds like and where it is at home, with body and temper known

No word of the request is interpreted here. Every question goes to Jev; this file only turns answers into orders for the builder.
"""
from __future__ import annotations

import re

from .bodies import IDEAS, offered
from .crosses import HUMAN, a, animals, body, extras, family, name
from .revise import called
from .schema import GENES
from .species import NONE, library

ANIMALS = 3
SAID = "The words, as Jev read them"

# The parts a sentence can say something about: how the question names them.
PARTS = {"head": "head or face", "eyes": "eyes", "ears": "ears", "mane": "mane or the hair on its neck", "horns": "horns or antlers", "wings": "wings", "tail": "tail", "legs": "legs", "feet": "feet, paws or hooves", "arms": "arms or hands", "belly": "belly", "back": "back"}
COLOURED = {"body": "body as a whole, its fur or its skin", **PARTS, "beak": "beak", "markings": "stripes, spots or other markings", "clothes": "clothes"}
SIZED = {"head": "head", "eyes": "eyes", "ears": "ears", "muzzle": "nose, snout or mouth", "neck": "neck", "body": "trunk of its body", "legs": "legs", "arms": "arms", "tail": "tail", "horns": "horns or antlers", "wings": "wings", "feet": "feet"}
COUNTED = {"legs": "legs", "arms": "arms", "eyes": "eyes", "wings": "wings", "horns": "horns or antlers"}
STUFF = {"fur": "Fur or hair", "wool": "Thick curly wool", "feathers": "Feathers", "scales": "Scales", "skin": "Bare skin", "chitin": "A hard shell, like a beetle's"}
MADE = {"stone": "Stone or rock", "metal": "Metal, iron or machine parts", "gold": "Solid gold", "glass": "Glass", "crystal": "Crystal or gems", "ice": "Ice", "bark": "Wood or bark", "slime": "Slime or jelly", "energy": "Fire, lava, lightning or light", "smoke": "Smoke or shadow"}
OVER = {"moss": "Moss, grass or leaves", "frost": "Frost or snow", "crystals": "Crystals growing out of it", "armour": "Armour plates", "flowers": "Flowers"}
SCALE = {"tiny": .5, "smaller": .75, "larger": 1.4, "huge": 1.95}
WORDS = ("zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve")
COUNT_GENE = {"legs": "leg_count", "arms": "arm_count", "eyes": "eye_count", "wings": "wing_count"}


def choice(ask: str, **options: str) -> dict: return {"type": "choice", "instructions": ask, "criteria": options}


def yes(ask: str, true: str, false: str) -> dict: return {"type": "noul", "instructions": ask, "criteria": {"true": true, "false": false}}


def are(called: str) -> str: return "are" if called.split(" or ")[0].split(",")[0].endswith("s") or called.startswith("feet") else "is"


def colours() -> dict:
    gene = GENES["primary_color"]; return {k: gene.options[k] for k in gene.asked}


# --- 1. the request -------------------------------------------------------------------------------------------------

def source_questions() -> dict:
    """Jev names the animals from the whole library. Nothing in the code looks for names."""
    all_of_them = animals(); nobody = "None of these: no known animal and no person is part of its body. Also when one is only met, hunted, eaten, feared or guarded by it"
    return {
        "source_1": choice("Which animal or person is the creature in `description`, or the first of those its body is made from? If only a general name is given, choose its most usual kind; if it is not on the list, the closest.", **{NONE: nobody}, **all_of_them),
        "source_2": choice("Which second animal or person gives the creature in `description` a part of its body, besides the first one? If only a general name is given, choose its most usual kind; if it is not on the list, the closest.", **{NONE: "There is no second one. Also when it is only met, hunted, eaten, feared or guarded by the creature"}, **all_of_them),
        "source_3": choice("Which third animal or person gives the creature in `description` a part of its body, besides the first two? If only a general name is given, choose its most usual kind; if it is not on the list, the closest.", **{NONE: "There is no third one"}, **all_of_them)}


def word_questions() -> dict:
    """What the sentence says outright about each part. The first option always means: nothing is said about it."""
    ask = {}
    for part, called in COLOURED.items():
        ask[f"colour_{part}"] = choice(f"Which colour does `description` give to the creature's {called}?", none="No colour is given to its body as a whole. Also when the colour only belongs to one part, or is the usual name of the animal, as in grey wolf" if part == "body" else f"No colour is given to its {called} in particular. Also when the colour belongs to the whole creature or to its name", **colours())
    for part, called in PARTS.items():
        ask[f"made_{part}"] = choice(f"What does `description` say only the creature's {called} {are(called)} made of or covered with?", none=f"Nothing is said about its {called}, or it is said about the whole creature", **STUFF, **MADE, **OVER)
    ask["covering"] = choice("Which covering does `description` give to the whole body of the creature?", none="No covering is mentioned, or it is the usual one for such an animal", **STUFF)
    for part, called in SIZED.items():
        ask[f"size_{part}"] = choice(f"How big or long does `description` say the creature's {called} {are(called)}?", none=f"Nothing is said about the size of its {called}, or only about the whole creature", tiny="Tiny or very short", smaller="Smaller, shorter or thinner than usual", larger="Bigger or longer than usual", huge="Huge or extremely long")
    for part, called in COUNTED.items():
        ask[f"count_{part}"] = choice(f"How many {called} does `description` say the creature has?", none=f"No number of {called} is given", **{w: f"{w.capitalize()}, or none at all" if w == "zero" else w.capitalize() for w in WORDS}, more="More than twelve")
    ask["say_wings"] = choice("Which wings does `description` say the creature has?", none="Wings are not mentioned", yes="Wings, without saying which kind", feathered="Feathered wings, like a bird's or an angel's", bat="Wings of bare skin, like a bat's or a dragon's", insect="Clear thin wings, like a dragonfly's or a fairy's")
    ask["say_horns"] = choice("Which horns does `description` say the creature has?", none="Horns are not mentioned", yes="Horns, without saying which kind", curved="Curved horns, like a bull's", straight="Long straight horns, or the horn of a unicorn", branching="Antlers", spiral="Coiled horns, like a ram's", crown="A crown of many horns")
    ask["say_nose"] = choice("Which of these does `description` say the creature has in its face?", none="None of these is mentioned", trunk="A trunk, the long nose of an elephant", snout="A very long snout", bill="A flat bill, like a duck's", beak="A beak")
    ask["say_tusks"] = yes("Does `description` say that the creature has tusks?", "It mentions tusks of the creature", "It mentions no tusks")
    ask["say_back"] = choice("What does `description` say the creature carries on its back?", none="Nothing on its back is mentioned, or only wings or its colour", shell="A shell, like a turtle's", snail="A spiral shell, like a snail's", hump="One hump", humps="Two humps", quills="Quills, like a porcupine's", plates="Plates, like a stegosaurus", spine="Spikes", sail="A fin or a sail")
    ask["say_tail"] = choice("Which tail does `description` say the creature has?", none="Its tail is not mentioned, or only its colour, size or number", bare="It has no tail", sting="A tail with a sting", fish="The tail of a fish", flukes="The tail of a whale", brush="A bushy tail", fan="A tail of long feathers", whip="A long thin tail")
    ask["say_mane"] = yes("Does `description` say that the creature has a mane?", "It mentions a mane or long hair on its neck", "It mentions no mane")
    ask["say_pattern"] = choice("Which markings does `description` say the creature has?", none="No markings are mentioned, or they belong to the usual look of the animal", stripes="Stripes", spots="Spots or dots", plain="It has no markings")
    ask["say_clothes"] = yes("Does `description` say that the creature wears clothes?", "It wears a piece of clothing, such as a shirt or a dress", "No clothing is mentioned, or only armour, a hat or jewellery")
    ask["figure"] = choice("If a person is part of the creature in `description`, is it a woman or a man?", woman="A woman or a girl", man="A man or a boy", open="A person, without saying which", nobody="No person is part of it")
    text, steps = USUAL["size"]; ask["usual_size"] = {"type": "score", "instructions": text, "criteria": list(steps)}
    text, steps = USUAL["bulk"]; ask["usual_bulk"] = {"type": "score", "instructions": text, "criteria": list(steps)}
    return ask


from .families import _USUAL as USUAL                      # the same two questions the older route asks about a known animal

LIFE = ("cross_kind", "made_of", "growth", "head_count", "tail_count", "role", "medium", "light_level", "main_sense", "mouth", "defence", "contact", "bearing", "display", "menace", "comfort", "wear", "quickness", "climate", "life_stage", "condition", "temperament")


def thing_question(prompt: str) -> dict:
    """Whether the creature should have an object with it. The options are the words of the sentence, so Jev can point at it."""
    words = list(dict.fromkeys(w for w in re.findall(r"[a-z][a-z'-]{2,}", prompt.lower())))[:40]
    return {"say_thing": choice("Which word of `description` is an object that the creature holds, carries or wears, and that is neither a part of its body nor clothes?", none="No such object: only its body, its clothes, its place or its story", **{w: w for w in words})} if words else {}


def first(prompt: str) -> dict:
    return {"request_kind": GENES["request_kind"].question(), **source_questions(), **word_questions(), **thing_question(prompt), **{k: GENES[k].question() for k in LIFE}}


def odds(answers: dict, key: str) -> dict: return (answers.get(key) or {}).get("probabilities") or {}


def pick(answers: dict, key: str, quiet: str = "none", bar: float = .5) -> str | None:
    """What Jev says about this part, once it is more likely than not that the words say anything about it at all."""
    p = odds(answers, key); rest = {k: v for k, v in p.items() if k != quiet}
    return max(rest, key=rest.get) if rest and 1 - p.get(quiet, 0) >= bar else None


def true(answers: dict, key: str, bar: float = .5) -> bool: return float((answers.get(key) or {}).get("noul") or 0) >= bar


def who(answers: dict) -> tuple[list[str], list[dict]]:
    """The animals and people Jev named, each once. Two questions may name the same one first, so a later answer steps aside."""
    out, rows = [], []; idea = answers["request_kind"]["choice"] == "idea"; bar = .8 if idea else .5            # a feeling only borrows from an animal when Jev is very sure of it, and it is never a person
    for i in range(1, ANIMALS + 1):
        p = odds(answers, f"source_{i}")
        if not p or i > 1 and not out: break
        taken = sum(p.get(s, 0) for s in out); left = {k: v for k, v in p.items() if k not in out and k != NONE and not (idea and k == HUMAN)}; best = max(left, key=left.get) if left else None
        if best and taken > max(p.get(NONE, 0), left[best]):                         # it named the first one again: then the other one stands in the first answer
            before = {k: v for k, v in odds(answers, "source_1").items() if k not in out and k != NONE}; other = max(before, key=before.get, default=None)
            if other and before[other] >= .12 and before[other] > left[best]: best, left = other, {other: 1.0}
        if not best or left[best] < .3 or 1 - p.get(NONE, 0) < bar: break
        out.append(best); rows.append({"id": best, "word": None, "accepted": True, "by": "jev", "p": round(p.get(best, 0), 3), "given": None})
    return out, rows


# --- 2. the body ----------------------------------------------------------------------------------------------------

REGIONS = ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin", "owner_tail", "owner_extras")
TELLING = {"head": "Its head", "trunk": "Its trunk or snout", "tusks": "Its tusks", "ears": "Its ears", "neck": "Its neck", "mane": "Its mane", "eyes": "Its eyes", "beak": "Its beak or bill", "shell": "Its shell, hump, quills or plates", "horns": "Its horns or antlers", "wings": "Its wings", "arms": "Its arms, claws or front legs", "legs": "Its legs", "tail": "Its tail", "coat": "Its fur, skin, scales or markings", "body": "Its whole body or half of it"}


def can_lend(source: str) -> dict[str, str]:
    """The parts of this animal the builder can put on another body. A fact about the library, not a judgment."""
    from .special import BACKS, NOSES, TUSKS
    from .crosses import EARS
    kind = family(source); has = {"head", "eyes", "legs", "coat", "body"}
    if source == HUMAN: has = {"head", "arms", "legs", "body"}
    if source in NOSES: has.add("trunk")
    if source in TUSKS: has.add("tusks")
    if source in BACKS: has.add("shell")
    if kind in EARS and source != HUMAN: has.add("ears")
    if kind in {"avian", "ratite", "penguin"} or NOSES.get(source) == "bill": has.add("beak")
    if source in library():
        if body(source)["tail"] != "none": has.add("tail")
        if body(source)["legs"] == "none" and kind != "cephalopod": has.discard("legs")
        if (library()[source]["axes"].get("neck_length") or 1) >= 1.2: has.add("neck")
        if library()[source]["coat"].get("pattern") in {"mane", "mane_horse"} or kind == "equine": has.add("mane")
        if kind in {"crustacean", "arachnid", "ape"}: has.add("arms")
        if extras(source): has.add(extras(source))
    return {k: v for k, v in TELLING.items() if k in has}


STANCE = {"standing_on_legs": "On four or more legs with a level back, like a horse, a lizard or a beetle", "upright_two_legs": "Upright on two legs with two free arms, like a person, or like an animal that walks as a person does",
          "stacked_torso": "An upright chest with arms on top of a body that walks on four or more legs, like a centaur", "winged_two_legs": "On two legs, with wings in place of arms, like a bird", "ring_of_arms": "On a ring of soft arms, like an octopus",
          "long_limbless": "Its lower body is one long tail without legs, like a snake", "swimmer": "It does not stand: it swims with a tail fin, like a fish or a whale"}


def body_questions(sources: list[str], free: bool) -> dict:
    """Which single part people would know each animal by, and whether the library's animal is the one that was meant."""
    ask = {"body_scheme": choice("How does the creature in `description` stand?", **STANCE)} if len(sources) > 1 else {}
    for i, s in enumerate(sources):
        ask[f"same_{i}"] = yes(f"Is {a('person' if s == HUMAN else called(s))} one of the animals or people that `description` names?", "Yes, by this name, by a more general name, or as part of a creature such as a centaur", "No: it names another animal instead")
        if len(sources) > 1 or free: ask[f"tells_{i}"] = choice(f"Which part of {a('human being' if s == HUMAN else name(s))} does the creature in `description` have? If no part is named, choose the one people would know it by at once.", **can_lend(s), **({"none": "No part of one: it is only compared with one"} if free else {}))
    return ask


def free_questions(sources: list[str], kind: str) -> dict:
    """An imagined being: one kind of body out of many, and whether an animal the words mention is really its body."""
    ask = {"body_idea": GENES["body_idea"].question()}; nobody = {"person", "half_beast"} if kind == "idea" else set()                      # a thing or a feeling is nobody, so it is not offered a person's body
    ask["body_idea"]["criteria"] = {k: v for k, v in ask["body_idea"]["criteria"].items() if k in offered() and k not in nobody}
    ask["head_like"] = choice("Which of these animals has the head that would show best what the creature in `description` is about?", **{NONE: "None of these: a plain head that reminds of no animal"}, **{k: v for k, v in animals().items() if k != HUMAN})
    for i, s in enumerate(sources): ask[f"mostly_{i}"] = yes(f"Is the body of the creature in `description` mostly that of {a('human being' if s == HUMAN else name(s))}?", "Yes, it is one, or mostly one", "No, it only has a part of one, or only reminds of one")
    return ask


LOOKS = {"surface": "Which covering would show best what the creature in `description` is about?", "primary_color": "Which colour of its body would show best what the creature in `description` is about? If a colour is given, that one.", "secondary_color": "Which second colour would go well with the creature in `description`?"}
SHAPE = ("neck_length", "leg_length", "torso_length", "head_ratio", "tail_style")


def surface_questions(own_body: bool, wings: bool = False) -> dict:
    """What covers an imagined body and which details show what it is about. Proportions only for a body the builder designs itself."""
    keys = [*LOOKS, "size", "bulk", "pattern", *SHOWS, *(SHAPE if own_body else ()), *(["wing_style"] if wings else [])]
    return {**{k: {**GENES[k].question(), **({"instructions": LOOKS[k]} if k in LOOKS else {})} for k in keys}, "body_fits": yes("Would the body in `its_body` really suit the creature in `description`?", "Yes, it suits it", "No, something quite different is needed")}


# --- 4. the person --------------------------------------------------------------------------------------------------

LAST = ("dance", "voice", "home")
SHOWS = ("mark", "accent", "marking")                    # what only an imagined being needs: the details that show what it is about


def portrait(genome: dict) -> dict:
    """Body, surface and temper in a few words: what the last questions depend on."""
    sources = genome.get("sources") or []; idea = genome.get("body_idea"); told = lambda key: (GENES[key].options or {}).get(genome.get(key), "").split(". ")[0]
    owned = {p: genome.get(f"owner_{p}") for p in ("head", "torso", "hind_limbs")}; call = lambda s: "person" if s == HUMAN else name(s)
    if len(sources) > 1: what = ", ".join(f"the {w} of {a(call(owned[p]))}" for p, w in (("head", "head"), ("torso", "chest"), ("hind_limbs", "legs")) if owned[p] in sources) or " and ".join(a(call(s)) for s in sources)
    elif idea in IDEAS: what = IDEAS[idea][0]
    else: what = a(call(sources[0])) if sources else None
    out = {"its_body": what, "its_temper": told("temperament") or None, "made_of": told("made_of") if genome.get("made_of") not in {None, "flesh"} else None}
    return {k: v for k, v in out.items() if v}


def last_questions(genome: dict) -> dict:
    ask = {k: GENES[k].question() for k in LAST}
    ask["home_fits"] = yes("Is one of these places really where the creature in `description` would live: swamp or jungle, desert or savanna, forest or meadow, snow or mountains, under water, a cave, ruins or a town, a volcano?", "Yes, one of them fits well", "No, it belongs somewhere quite different")
    return ask


# --- from answers to orders -----------------------------------------------------------------------------------------

REPRESENT = {"sting": "emperor_scorpion", "fish": "atlantic_salmon", "flukes": "common_bottlenose_dolphin", "brush": "red_fox", "fan": "indian_peafowl", "whip": "lion"}      # whose tail is used when only its shape was named


def read(answers: dict, sources: list[str]) -> dict:
    """What the words say outright, as Jev read them: locked answers, orders for the builder, and what cannot be exact."""
    locks, orders, notes = {}, [], []; lock = lambda key, value, asked: locks.setdefault(key, {"value": value, "evidence": SAID, "origin": "explicit", "probabilities": odds(answers, asked), "asked": asked})
    known = bool(sources)
    if c := pick(answers, "colour_body"): lock("primary_color", c, "colour_body")
    for part in COLOURED:
        if part in {"body", "markings", "clothes"}: continue
        if c := pick(answers, f"colour_{part}"):
            if part == "eyes": lock("eye_color", c, "colour_eyes")
            orders.append({"do": "paint", "part": part, "value": c})
    made = pick(answers, "made_of", quiet="flesh"); grown = pick(answers, "growth")
    for part in PARTS:
        v = pick(answers, f"made_{part}")
        if not v or v in {made, grown}: continue
        orders.append({"do": "over", "part": part, "value": v, "by": .9} if v in OVER else {"do": "cover", "part": part, "value": v})
    if (v := pick(answers, "covering")) and not made: lock("surface", v, "covering")
    for part in COUNTED:
        v = pick(answers, f"count_{part}")
        if not v: continue
        n = 13 if v == "more" else WORDS.index(v)
        if v == "more": notes.append(f"Twelve is the most {COUNTED[part].split(' or ')[0]} I can build.")
        if n and part == "legs" and sources == [HUMAN] and n == 2: continue
        if part in COUNT_GENE and not known: lock(COUNT_GENE[part], "none" if n == 0 else WORDS[min(n, 12)], f"count_{part}")
        if n == 0 and part in {"wings", "horns"}: orders.append({"do": part, "on": False}); lock(f"has_{part}", False, f"count_{part}"); continue
        if part in {"wings", "horns"}: lock(f"has_{part}", True, f"count_{part}")
        orders.append({"do": "count", "part": part, "n": min(n, 12)})
    if w := pick(answers, "say_wings"): orders.append(lent("wings", sources) or {"do": "wings", "on": True, **({"kind": w} if w != "yes" else {})}); lock("has_wings", True, "say_wings"); w != "yes" and lock("wing_style", w, "say_wings")
    if h := pick(answers, "say_horns"): orders.insert(0, lent("horns", sources) or {"do": "horns", "on": True, **({"kind": h} if h != "yes" else {})}); lock("has_horns", True, "say_horns"); h != "yes" and lock("horn_style", h, "say_horns")
    if n := pick(answers, "say_nose"): orders.append({"do": "beak", "on": True} if n == "beak" else {"do": "trunk", "kind": n})
    if true(answers, "say_tusks"): orders.append({"do": "tusks", "kind": "boar"})
    if b := pick(answers, "say_back"): orders.append({"do": "shell", "kind": "hump", "n": 1 if b == "hump" else 2} if b in {"hump", "humps"} else {"do": "back", "kind": "spine"} if b == "spine" else {"do": "fin", "on": True} if b == "sail" else {"do": "shell", "kind": b})
    if (t := pick(answers, "say_tail")) and (t == "bare" or pick(answers, "owner_tail", quiet="", bar=0) not in sources): orders.append({"do": "tail", "on": False} if t == "bare" else {"do": "tail", "from": next((s for s in sources[1:] if family(s) in {"fish", "cetacean", "arachnid", "avian"}), REPRESENT[t])})
    if true(answers, "say_mane"): orders.append({"do": "mane", "on": True})
    for part in SIZED:
        if v := pick(answers, f"size_{part}"): orders.append({"do": "scale", "part": part, "by": SCALE[v]})
    marks, ink = pick(answers, "say_pattern"), pick(answers, "colour_markings")
    if marks: orders.append({"do": "pattern", "value": "none" if marks == "plain" else marks, **({"color": ink} if ink and marks != "plain" else {})})
    if true(answers, "say_clothes"):
        orders.append({"do": "dress"}); c = pick(answers, "colour_clothes")
        if c: orders.append({"do": "paint", "part": "clothes", "value": c})
    for key in ("size", "bulk"):
        row = answers.get(f"usual_{key}"); level = max(row["probabilities"], key=row["probabilities"].get) if row else "2"
        if known and int(level) != 2: lock(key, float(level), f"usual_{key}")
    if (t := pick(answers, "say_thing")): notes.append(f"I cannot make the {t} yet, so that is missing.")
    counts = {**{p: min(WORDS.index(n), 99) for p in COUNTED if (n := pick(answers, f"count_{p}")) in WORDS}}
    return {"locks": locks, "orders": orders, "notes": notes, "counts": counts, "figure": "woman" if pick(answers, "figure", quiet="nobody") == "woman" else "human"}


def joined(answers: dict) -> str:
    """How the parts come together, once Jev has said how the creature stands: only an upper body on a lower one is stacked."""
    kind, stance = answers["cross_kind"]["choice"], answers["body_scheme"]["choice"]
    if stance == "stacked_torso": return "stacked"
    if kind == "stacked" and stance in {"upright_two_legs", "standing_on_legs", "winged_two_legs"}: return "swapped"
    return "swapped" if kind == "none" else kind


def lent(part: str, sources: list[str]) -> dict | None:
    """The wings or horns that were named belong to the second animal when it has any."""
    s = next((s for s in sources[1:] if s in library() and extras(s) == part), None); return {"do": part, "from": s} if s else None


def lenders(genome: dict, answers: dict, sources: list[str], free: bool) -> tuple[list[str], list[dict]]:
    """Which animals own a whole region of the body, and which only lend a single part to it."""
    if len(sources) < 2 and not free: return sources, []
    held = {s: [r for r in REGIONS if pick(answers, r, quiet="", bar=0) == s] for s in sources}; big = {"owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin"}
    whole = {s for i, s in enumerate(sources) if len(sources) > 1 and pick(answers, f"tells_{i}", quiet="", bar=0) == "body"}      # half of it, or all of it, is that animal, even when no single region is
    stay = [s for s in sources if big & set(held[s]) or s in whole and not free] or ([] if free else sources); orders = []
    for i, s in enumerate(sources):
        part = pick(answers, f"tells_{i}", quiet="", bar=0); small = [r for r in held[s] if r not in big]
        upright = pick(answers, "body_scheme", quiet="", bar=0) == "upright_two_legs"                             # there the builder has already set the legs under the hips
        if s in stay and part == "legs" and "owner_skin" not in held[s] and s != sources[0] and not upright: orders.append({"do": "legs", "from": s})      # borrowed legs keep the coat they grew in
        if s in stay and part in {None, "head", "legs", "arms", "coat", "body", "tail", "horns", "wings"}: continue
        if s not in stay:
            if "owner_tail" in small: orders.append({"do": "tail", "from": s})
            if "owner_extras" in small and extras(s): orders.append({"do": extras(s), "from": s})
            if part in {"head", "legs", "arms", "coat"} and part not in {o["do"] for o in orders}: orders.append({"do": part if part != "arms" else "legs", "from": s})
        if part in {"trunk", "tusks", "shell", "ears", "neck", "mane", "eyes", "beak", "horns", "wings", "tail"} and part not in {o["do"] for o in orders}: orders.append({"do": part, "from": s})
    if any(o["do"] == "trunk" for o in orders): answers.pop("size_muzzle", None)                                 # the long nose that was meant is the trunk itself
    return stay, [o for o in orders if o.get("from") != HUMAN or o["do"] in {"head", "legs"}]


def merge(orders: list[dict], better: list[dict]) -> list[dict]:
    """An order that knows the animal wins over the same order without one."""
    named = {o["do"] for o in better if "from" in o}
    return [*better, *(o for o in orders if o["do"] not in named or o["do"] not in {"horns", "wings", "trunk", "tusks", "shell", "beak", "mane", "tail"} or o.get("on") is False)]


# --- what the page shows --------------------------------------------------------------------------------------------

STAGES = {"request": "What is asked for", "words": "What your words say", "body": "The body", "surface": "What covers it", "person": "Its character"}
SHORT = {**{f"source_{i}": q for i, q in ((1, "Which animal is it, or is it made from?"), (2, "Which second animal is in it?"), (3, "And a third one?"))}}


def shown(items: list[tuple[str, dict, dict]], source: str = "jev", most: int = 6) -> list[dict]:
    """Questions as they were really asked, with the options that got the most of Jev's vote, for the tree on the page."""
    out = []
    for key, question, answer in items:
        if question["type"] == "noul": p = float(answer["noul"]); rows = {"yes": p, "no": 1 - p}; labels = {"yes": "Yes", "no": "No"}
        elif question["type"] == "score": rows = {k: float(v) for k, v in answer["probabilities"].items()}; labels = {str(i): t for i, t in enumerate(question["criteria"])}
        else: rows = {k: float(v) for k, v in answer["probabilities"].items()}; labels = question["criteria"]
        ranked = sorted(rows, key=lambda k: -rows[k]); kept = [k for i, k in enumerate(ranked[:most]) if i < 3 or rows[k] >= .01]; order = [k for k in labels if k in kept]
        clean = lambda k: short(labels.get(k, k))
        out.append({"id": key, "ask": SHORT.get(key) or plain(question["instructions"]), "options": [clean(k) for k in order], "more": max(0, len(rows) - len(order)), "value": clean(ranked[0]), "sure": round(rows[ranked[0]], 3), "second": clean(ranked[1]) if len(ranked) > 1 and rows[ranked[1]] >= .05 else None, "source": source})
    return out


def plain(text: str) -> str:
    for old, new in (("the creature in `description`", "it"), ("the creature's ", "its "), ("does `description` say the creature", "do your words say it"), ("oes `description` say that the creature", "o your words say that it"), ("oes `description`", "o your words"), ("`description`", "your words")): text = text.replace(old, new)
    return text[0].upper() + text[1:]


NAMED = {"One real animal or one ordinary person": "One real animal or person", "Two or more real animals or people joined": "Several animals in one body", "An imaginary being": "A being nobody has seen", "Something that is no living being": "A thing, a feeling or an idea", "Nothing to be made": "No creature at all"}


def short(label: str) -> str:
    """The option without its explanation."""
    if named := next((v for k, v in NAMED.items() if label.startswith(k)), None): return named
    text = label.split(". ")[0].split(": ")[0].split(", like ")[0].split(", because ")[0].split(". Also")[0].strip().rstrip(".")
    return text if len(text) <= 60 else text[:57].rsplit(" ", 1)[0] + "…"
