"""An edit in the user's own words, from the sentence to the changed creature.

  1. Code reads what is plain: names of animals, numbers, colours.
  2. Jev answers one batch of small questions: what happens to each part, which colour, which age, whose part.
  3. A table turns the answers into orders (see revise.py), which change the finished body and nothing else.
Whatever could not be done is said in one plain sentence (`note`); an edit never ends in silence.
"""
from __future__ import annotations

import asyncio
import json
import re
import time
import uuid

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now
from .clothes import BARE, WORN
from .config import ARTIFACTS, LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP
from .constraints import extract_constraints
from .crosses import HUMAN, animals, extras, family, mentions, strangers
from .errors import InvalidOperation
from .levels import settled, target
from .migrations import migrate_genome
from .phenotype import COLORS, alternatives, build
from .planning import NUMBER
from .revise import OVERS, add, belongs, called, there
from .runtime_settings import get_api_key
from .told import explain, typed
from .schema import GENES
from .revise import person
from .special import ALIAS, asked as words_for
from .revise import WORN_PARTS as SPECIALS
from .asked import counts as counts_in, have, many, number_notes
from .species import NONE, library

EDIT_CALL_CAP = 2                    # one question batch plus its single retry
REPLACE, ADD, REMOVE = "replace", "add", "remove"
# Part: how the question names it, which actions make sense for it, and the everyday words code recognises it by.
PARTS = {
    "head": ("head or face", "replace bigger smaller", r"heads?|faces?|skulls?"), "muzzle": ("snout, mouth or nose", "replace bigger smaller", r"muzzles?|snouts?|noses?|mouths?|jaws?|lips?"), "beak": ("beak", "replace add remove bigger smaller", r"beaks?|bills?"),
    "eyes": ("eyes", "replace add remove bigger smaller", r"eyes?|eyed|pupils?|gaze"), "ears": ("ears", "replace add remove bigger smaller", r"ears?|eared"), "neck": ("neck or throat", "replace longer shorter", r"necks?|throat"), "mane": ("mane, the long hair on its neck", "replace add remove longer shorter", r"manes?|ruff|hair"),
    "body": ("trunk as a whole, from chest to hips", "replace longer shorter", r"body|torso|chest"), "belly": ("belly", "replace bigger smaller", r"belly|stomach|tummy|underside"), "back": ("back, with any spikes, spines or plates on it", "replace add remove bigger smaller", r"back|spines?|spikes?|plates"),
    "legs": ("legs", "replace add remove longer shorter", r"legs?|legged|thighs?|knees?"), "feet": ("feet, paws, claws or hooves", "replace bigger smaller", r"feet|foot|paws?|claws?|hoof|hooves|talons?|toes?"), "arms": ("arms or hands", "replace add remove longer shorter", r"arms?|hands?|tentacles?|pincers"),
    "tail": ("tail, or the sting at the end of it", "replace add remove longer shorter", r"tails?|stings?|stingers?"), "wings": ("wings", "replace add remove bigger smaller", r"wings?|winged"), "horns": ("horns or antlers", "replace add remove bigger smaller", r"horns?|horned|antlers?"),
    "trunk": ("trunk, the long nose of an elephant", "add remove longer shorter", r"trunks?|proboscis"), "tusks": ("tusks", "add remove bigger smaller", r"tusks?"), "shell": ("shell, hump or quills on its back", "add remove bigger smaller", r"shells?|humps?|quills?|carapace"),
    "fin": ("fins, flippers or a sail on its back", "add remove bigger smaller", r"fins?|flippers?|sail"), "coat": ("fur, feathers or skin all over", "replace remove longer shorter", r"coat|fur|skin|hide|pelt|feathers|scales|everything|whole|entire|all over|creature"),
}
ACTIONS = {
    "replace": "Exchange it for the one of another animal or person, or turn it into another kind", "add": "Give the creature {p} it does not have, or say how many it should have", "remove": "Take it away, or leave the creature without it",
    "bigger": "Make it bigger", "smaller": "Make it smaller", "longer": "Make it longer or taller", "shorter": "Make it shorter",
}
PAINTS = {**{k: v[0] for k, v in PARTS.items()}, "coat": "whole creature, its fur, its skin or its coat"}
WITHIN = {"muzzle": "head", "beak": "head", "ears": "head", "mane": "neck", "belly": "body", "back": "body", "feet": "legs", "fin": "back"}      # the larger part each of these belongs to
PAINT_GENES = {"eyes": "eye_color", "head": "face_color", "ears": "ear_color", "belly": "belly_color", "legs": "leg_color", "tail": "tail_color", "wings": "wing_color", "horns": "horn_color", "back": "back_color", "arms": "arm_color", "feet": "foot_color"}
WOMAN = {"woman", "women", "lady", "girl"}
MADE = {"fur": "Fur or hair", "wool": "Thick curly wool", "feathers": "Feathers", "scales": "Scales, like a snake or a fish", "skin": "Bare skin", "chitin": "A hard shell, like a beetle", "stone": "Stone or rock", "bark": "Wood or bark", "metal": "Metal, iron, steel or machine parts", "gold": "Gold", "glass": "Clear glass",
        "crystal": "One solid crystal, diamond or gem", "ice": "Ice", "slime": "Slime or jelly", "energy": "Fire, lightning, light or glowing energy", "smoke": "Smoke, shadow or mist",
        "moss": "Moss, grass or leaves growing on it", "frost": "Frost or snow lying on it", "crystals": "Many crystals growing out of it", "armour": "Armour: plates a knight would wear", "flowers": "Flowers or blossoms growing on it", "clean": "Nothing any more: take off the moss, frost, crystals, armour or flowers"}


def edit_questions(instruction: str = "") -> dict:
    """One literal judgment per question. Every answer has a way to say that the request is about something else."""
    ask, C = {}, lambda text, **options: {"type": "choice", "instructions": text, "criteria": options}
    for part, (name, actions, _) in PARTS.items():
        ask[f"do_{part}"] = C(f"What does `edit_request` ask to happen to the creature's {name}?", nothing=f"`edit_request` is not about its {name}, or only asks for another colour or material", **{k: ACTIONS[k].format(p=name) for k in actions.split()})
    ask["do_whole"] = C("What does `edit_request` ask the creature as a whole to become?", nothing="Nothing: `edit_request` is about a part, a colour, an age, a mood or a place", bigger="Larger as a whole", smaller="Smaller as a whole", replace="A different animal or person altogether")
    ask["weight"] = C("What does `edit_request` ask about how fat or thin the creature is?", nothing="`edit_request` does not mention its weight or build", thinner="Thinner, leaner or bonier", heavier="Heavier, fatter, stronger or more muscular")
    ask["age"] = C("What does `edit_request` ask about the creature's age?", nothing="`edit_request` does not mention its age", old="Older, old or ancient", young="Younger, a baby, a cub or a child", adult="Grown up, an adult")
    ask["mood"] = C("How does `edit_request` ask the creature to feel to someone who sees it?", nothing="`edit_request` does not say how it should feel", frightening="More frightening, dangerous or evil", gentle="Gentler, friendlier or cuter")
    for part, name in PAINTS.items():
        ask[f"paint_{part}"] = C(f"Which colour does `edit_request` give to the creature's {name}?", nothing=f"`edit_request` gives no colour to its {name}", darker="A darker shade than now", lighter="A lighter or paler shade than now", **{k: v for k, v in GENES["primary_color"].options.items() if k in COLORS})
        ask[f"make_{part}"] = C(f"What does `edit_request` ask the creature's {name} to be made of or covered with?", nothing=f"`edit_request` names no material or covering for its {name}", **MADE)
    ask["pattern"] = C("Which pattern does `edit_request` ask for on the creature?", nothing="`edit_request` does not mention stripes, spots or a pattern", stripes="Stripes", spots="Spots", none="No pattern any more: plain")
    ask["place"] = C("Where does `edit_request` put the creature?", nothing="`edit_request` names no place, climate or season", **PLACES)
    ask["state"] = C("What does `edit_request` ask about the condition of the creature's skin or coat?", nothing="`edit_request` does not mention scars, wounds or water", scars="Scarred or wounded", wet="Wet or soaked", dry="Dry again")
    ask["wing_kind"] = C("Which kind of wings does `edit_request` ask for?", nothing="No wings, or no particular kind", feathered="Feathered, like a bird's or an angel's", bat="Bare skin over long fingers, like a bat's or a dragon's", insect="Thin and clear, like a dragonfly's or a fairy's")
    ask["horn_kind"] = C("Which kind of horns does `edit_request` ask for?", nothing="No horns, or no particular kind", curved="Curved, like a bull's", straight="Long and straight", branching="Branching antlers", spiral="Coiled, like a ram's", crown="A crown of many short horns")
    ask["back_kind"] = C("What does `edit_request` put along the creature's back?", nothing="Nothing on its back", spine="Spikes or spines", plate="Flat plates, like a stegosaurus", sail="A fin or a sail")
    if not mentions(instruction): ask["source"] = C("Which of these animals does `edit_request` name, or which is closest to the creature it names?", **{NONE: "`edit_request` names no animal, person or creature"}, **animals())
    else:
        for i, m in enumerate(mentions(instruction)[:3]):
            if m["kinds"]: ask[f"kind_{i}"] = C(f"Which particular kind of {m['word']} does `edit_request` point to?", plain=f"No particular kind: it only says {m['word']}", **animals(m["kinds"][1:]))
    ask["how_much"] = {"type": "score", "instructions": "How strong is the change asked for in `edit_request`?", "criteria": ["A slight change", "A clear change", "An extreme change"]}
    return ask


# The eight places that can be drawn, as an edit may name them.
PLACES = {"swamp": "A swamp, a river or a jungle", "desert": "A desert or a dry savanna", "forest": "A forest, a meadow or a garden", "snow": "Snow, ice, winter or high mountains", "water": "Under water, or in the sea", "cave": "A cave, or somewhere dark underground", "ruins": "Ruins, a castle, a temple or a city", "studio": "A plain studio, or nowhere in particular"}


def about(answers: dict, key: str) -> float:
    """How sure Jev is that the request is about this at all."""
    row = answers.get(key); return 1 - row["probabilities"].get("nothing", 0) if row else 0.0


def pick(answers: dict, key: str, quiet: str = "nothing") -> str | None:
    """The leading wish, once Jev finds it more likely than not that the request is about this at all."""
    row = answers.get(key)
    if not row: return None
    p = {k: v for k, v in row["probabilities"].items() if k != quiet}
    return max(p, key=p.get) if p and sum(p.values()) >= .5 and 1 - row["probabilities"].get(quiet, 0) >= .5 else None


NUMBER_WORDS = {**{k: v for k, v in NUMBER.items() if k != "many"}, "a": 1, "no": 0, "zero": 0}
NOUNS = {"horns": r"horns?|horned|antlers?", "legs": r"legs?|feet|foot|paws?", "arms": r"arms?|hands?|tentacles?", "eyes": r"eyes?|eyed", "wings": r"wings?|winged", "head": r"heads?|headed", "tail": r"tails?|tailed"}


def numbers(text: str) -> dict[str, tuple[int, bool]]:
    """Counts the words state: the number, and whether it is on top of what is there ("two more eyes")."""
    out = {}
    for part, noun in NOUNS.items():
        m = re.search(rf"\b(\d{{1,2}}|{'|'.join(NUMBER_WORDS)})[ -]+(more |extra |additional |other )?(?:[a-z]+ )?(?:{noun})\b", text.lower())
        if part in {"head", "tail"}:
            more = re.search(rf"\b(?:(second|third)|another|(?:an )?extra|one more) (?:[a-z]+ )?(?:{noun})\b", text.lower())
            if more: out[part] = (3, False) if more[1] == "third" else (2, False) if more[1] else (1, True); continue
            if m and m[1] in {"no", "zero", "0"}: continue
        if m and m[1] != "a": out[part] = (int(m[1]) if m[1].isdigit() else NUMBER_WORDS[m[1]], bool(m[2]) or bool(re.search(r"\badd\b", text.lower())))
    return out


def colours(text: str) -> list[str]:
    from .scopes import COLORS as WORDS
    return list(dict.fromkeys(WORDS[w] for w in re.findall(r"[a-z]+", text.lower()) if w in WORDS and WORDS[w] in COLORS))


def named_parts(text: str) -> set[str]:
    """The parts the words name outright."""
    return {p for p, (_, _, words) in PARTS.items() if re.search(rf"\b(?:{words})\b", text.lower())}


def lenders(instruction: str, answers: dict) -> tuple[dict, str | None, bool]:
    """Which animal each part comes from: named for that part, named at all, and whether Jev had to look for the closest one."""
    found = mentions(instruction); text = instruction.lower()
    if m := re.search(r"\b(?:replace|swap|exchange|change|turn|switch|instead of)\b.*?\b(?:with|for|to|into|by|,)\b", text):       # "replace the lion's head with an owl's": only what comes after counts
        found = [f for f in found if f["span"][0] >= m.end()] or found
    owned, loose = {}, None
    for i, f in enumerate(found[:3]):
        kind = answers.get(f"kind_{i}"); source = "woman" if f["word"] in WOMAN else kind["choice"] if kind and kind["choice"] in library() and len(found) == len(mentions(instruction)) else f["id"]
        for key in f["owns"]:
            part = {"owner_head": "head", "owner_torso": "body", "owner_front_limbs": "legs", "owner_hind_limbs": "legs", "owner_skin": "coat", "owner_tail": "tail", "owner_extras": "extras"}[key]; owned.setdefault(part, source)
        for part in named_parts(f["given"]) if f["given"] else (): owned.setdefault(part, source)                                     # "cat eyes", "the beak of an eagle"
        if not f["given"]: loose = loose or source
    if owned.get("extras"): owned["wings"] = owned["horns"] = owned.pop("extras")
    if found: return owned, loose or (next(iter(owned.values())) if len(set(owned.values())) == 1 else None), False
    row = answers.get("source"); best = row and max(row["probabilities"], key=row["probabilities"].get)
    return owned, best if best and (best in library() or best == HUMAN) and row["probabilities"][best] >= .2 else None, True


def for_parts(answers: dict, kind: str, bar: float, named: set[str], tapped: str | None) -> dict[str, str]:
    """One wish per part ("blue", "gold"). When the same wish lands on a part and on what surrounds it, the one the words name is meant."""
    got = {p: v for p in PARTS if about(answers, f"{kind}_{p}") >= (bar if p != "coat" else .5) and (v := pick(answers, f"{kind}_{p}"))}
    if tapped and tapped not in got and not named - {tapped, "coat"} and got: got = {tapped: next(iter(got.values()))}      # "make it blue" about a tapped tail
    meant = {p for p in got if (p in named or p == tapped) and p != "coat"}
    for p, v in list(got.items()):
        if p not in meant and p != "coat" and any(got[q] == v for q in meant): got.pop(p); continue                                # "the horns" are not also the head they grow on
        larger = [q for q in ("coat", WITHIN.get(p)) if q and got.get(q) == v and q != p]
        for q in larger:
            if p in named or p == tapped: got.pop(q, None) if q not in named - {"coat"} else None
            else: got.pop(p, None)
    return got


MULTIPLE = {"twice": 2.0, "double": 2.0, "triple": 3.0, "thrice": 3.0, "half": .5}


def factor(text: str, step: float) -> float:
    """ "Twice as big" is a fact, not a matter of taste. Always given as growth; a smaller wish turns it round."""
    m = re.search(r"\b(twice|double|triple|thrice|half)\b|\b(\w+) times\b", text)
    if not m: return step
    n = MULTIPLE.get(m[1] or "") or (float(m[2]) if m[2] and m[2].isdigit() else float(NUMBER_WORDS.get(m[2] or "", 0) or step)); return min(max(n if n >= 1 else 1 / n, 1.05), 4.0)


def orders(instruction: str, answers: dict, ph: dict, genome: dict, tapped: str | None = None) -> tuple[list[dict], dict, list[str]]:
    """Answers to orders. Returns the orders, the few answers that are kept as genes (age, mood), and sentences about what is not possible."""
    out, genes, notes = [], {}, []; owned, anyone, guessed = lenders(instruction, answers); counts = numbers(instruction); text = instruction.lower(); worn, text_left = overgrowth_colour(text); named = colours(text_left); said = extract_constraints(instruction); spoken = named_parts(instruction)
    level = settled((answers.get("how_much") or {}).get("probabilities"), (answers.get("how_much") or {}).get("score", 1)); step = factor(text, target((1.18, 1.42, 1.9), level)); every = [f"{k}_{p}" for p in PARTS for k in ("do", "paint", "make")]; clear = .8 if any(about(answers, k) >= .9 for k in every + ["weight", "age", "cover", "pattern"]) else .5; act = {p: pick(answers, f"do_{p}") if about(answers, f"do_{p}") >= clear else None for p in PARTS}; whole = pick(answers, "do_whole"); plan = ph["plan"]
    made = for_parts(answers, "make", clear, spoken, tapped); painted = for_parts(answers, "paint", .8 if any(about(answers, f"paint_{p}") >= .9 for p in PARTS) else .5, spoken, tapped)
    source = lambda part: owned.get(part) or anyone
    if any(l["part"] == "arm_pincer" for l in plan["limbs"]) and re.search(r"\b(?:claws?|pincers?)\b", text) and not re.search(r"\b(?:feet|foot|paws?)\b", text):      # the claws of a scorpion are its arms
        for row in (act, made, painted):
            if row.get("feet"): row["arms"] = row.get("arms") or row["feet"]; row["feet"] = None
            if row is not act and "feet" in row: row.pop("feet")
        spoken = (spoken - {"feet"}) | {"arms"}
    if re.search(rf"\b(?:{WORN}|{BARE})\b", text):                                                                                     # clothes are nobody's fur: the words alone decide
        for row in (act, made, painted):
            for p in [p for p in row if p not in spoken]: row[p] = None
        made, painted = ({p: v for p, v in t.items() if v} for t in (made, painted)); whole = None
        bare = re.search(rf"\b(?:{BARE}|remove|take|without|no|off)\b", text)
        if not ph.get("clothes") and not bare: out += [{"do": "dress"}, *([{"do": "paint", "part": "clothes", "value": named[0]}] if named and person(plan) else [])]
        elif not ph.get("clothes"): notes.append("It wears no clothes.")
        elif re.search(rf"\b(?:{BARE}|remove|take|without|no|off)\b", text): notes.append("People keep their clothes on here.")
        elif named: out.append({"do": "paint", "part": "clothes", "value": named[0]})
    if act["muzzle"] == REPLACE and act["beak"] in {REPLACE, REMOVE}: act["beak"] = None                                                 # the new muzzle takes its place
    if tapped and not spoken - {tapped, "coat"}:                                                                                     # a tapped part is what "it" means
        if whole in {"bigger", "smaller"} and not act[tapped]: act[tapped], whole = whole, None
        others = {p: v for p, v in act.items() if v and p != tapped}
        if others and not act[tapped] and next(iter(others.values())) in {REMOVE, "bigger", "smaller", "longer", "shorter", REPLACE}: act[tapped] = next(iter(others.values()))
        act = {p: v if p == tapped else None for p, v in act.items()}
        if whole == REPLACE and anyone: act[tapped], whole = REPLACE, None

    special = words_for(instruction, owned, lambda p: there(ph, p))
    for part, row in special.items():                                                                                                # "the nose of an elephant" is a trunk, not a muzzle; "tusks" are no horns
        whole = None if "from" in row or whole in {REPLACE, REMOVE} else whole
        for q in (part, *ALIAS[part]): act[q] = None; owned.pop(q, None) if "from" in row else None; made.pop(q, None) if q != part and q not in spoken else None; painted.pop(q, None) if q != part and q not in spoken else None
    for part in SPECIALS:                                                                                                            # and the other way round: what only these words named is about this part alone
        if part in spoken and not special.get(part) and (part in made or part in painted or act[part]):
            for q in ALIAS[part]:
                if q not in spoken: act[q] = None; made.pop(q, None); painted.pop(q, None)
    if whole == REPLACE and not owned:
        act = {p: None if v == REPLACE else v for p, v in act.items()}
        who = anyone or next(iter(owned.values()), None)
        if who in {HUMAN, "woman"}:
            if "human" in json.dumps(plan) or "woman" in json.dumps(plan): genes["human_build"] = "woman" if who == "woman" else "human"
            else: notes.append("I can give it a human head, but not turn the whole creature into a person; start a new creature for that.")
        elif who: out += [{"do": p, "from": who} for p in ("body", "legs", "tail", "head", "coat") if p != "tail" or donor_tail(who)]
        else: notes.append("I could not tell which animal it should become.")
    elif whole in {"bigger", "smaller"} and not any(v in {"bigger", "smaller", "longer", "shorter"} for v in act.values()): out.append({"do": "scale", "part": "size", "by": step if whole == "bigger" else round(1 / step, 4)})

    meant = {v for p, v in act.items() if p in spoken and p != "coat"}
    for p in PARTS:                                                                                                                    # "smaller antlers" is not also a smaller head
        if act[p] in meant and act[p] in {"bigger", "smaller", "longer", "shorter"} and p not in spoken and p != tapped: act[p] = None
    for p, q in WITHIN.items():                                                                                                        # "a bigger head" is not also a bigger muzzle
        if act[p] and act[p] == act[q] and p not in spoken and p != tapped: act[p] = None
        elif act[p] and act[q] == act[p] and q not in spoken and q != tapped: act[q] = None
    if act["coat"] in {REMOVE, "longer", "shorter"} and any(v == act["coat"] for p, v in act.items() if p != "coat") and "coat" not in spoken: act["coat"] = None
    for p in PARTS:
        if act[p] == REPLACE and p not in owned and p not in spoken and p != tapped and (owned or p in {"belly", "back", "neck", "muzzle"}): act[p] = None      # "cat eyes" is not a cat's head
        elif p in owned and not act[p] and p in spoken: act[p] = REPLACE if there(ph, p) else ADD
    for part in ("wings", "horns", "tail", "beak", "mane", "fin", *SPECIALS):                                                                    # "I want golden horns" on a head without any
        row = (answers.get(f"do_{part}") or {}).get("probabilities", {})
        if (part in made or part in painted) and not act[part] and not there(ph, part) and (row.get("add", 0) >= .2 or re.search(r"\b(?:want|give|add|grow|needs?|with|have|get|put)\b", text) or part in spoken and not re.search(rf"\b(?:its|the|his|her|their) (?:\w+ )?(?:{PARTS[part][2]})\b", text)): act[part] = ADD
    painted = {p: v for p, v in painted.items() if not (v == "gold" and made.get(p) == "gold")}
    if "energy" in made.values() and not named and re.search(r"\b(?:fire|flam\w*|burn\w*|lava|molten|blaz\w*)\b", text): painted.update({p: "ember" for p, v in made.items() if v == "energy" and p not in painted})      # fire is orange; other light is pale
    for part, value in list(made.items()):                                                                                             # fur on fur, or a covering no word speaks of
        if value in FLESH and (not re.search(FLESH[value], text) and about(answers, f"make_{part}") < .97 or ph["cover"] == value and not re.search(FLESH[value], text) and part in act and (part in painted or act[part])): made.pop(part)
    for part in PARTS:                                                                                                                 # "give it a fluffy tail" when it has a tail: only the fluff is new
        if act[part] == ADD and (part in made or part in painted) and there(ph, part) and part not in owned: act[part] = None
    glowing = [p for p in ([tapped] if tapped and not spoken - {tapped} else spoken - {"coat"}) if made.get(p) in OVERS]
    out += list(special.values())
    order = ("trunk", "tusks", "shell", "body", "neck", "legs", "feet", "arms", "tail", "coat", "wings", "horns", "head", "muzzle", "beak", "ears", "eyes", "mane", "belly", "back", "fin")      # the trunk first, so what joins it is placed on the new one
    for part in order:
        do = act[part]; n = counts.get(part)
        if n and part in {"legs", "arms", "eyes", "wings", "head", "tail", "horns"} and (do in {None, ADD, REMOVE, REPLACE}):
            if part == "arms" and act["legs"] and "legs" in counts and do is None: continue
            now = {"eyes": plan["eyes"]["count"], "wings": 2 * (ph["parts"].get("wings") or {}).get("pairs", 0), "head": len(plan["heads"]), "tail": there(ph, "tail") + len(plan.get("tails") or []), "horns": have(ph, "horns")}.get(part)
            if now is None: now = plan["ring"]["count"] if plan.get("ring") else 2 * sum(1 for l in plan["limbs"] if l["role"] == part[:-1] and l["part"] != "flipper")
            total = max(0, now - n[0]) if do == REMOVE and n[0] else now + n[0] if n[1] else n[0]
            if part == "horns" and total and (kind := pick(answers, "horn_kind")) and not there(ph, "horns"): out.append({"do": "horns", "on": True, "kind": kind})
            if part in {"legs", "head", "tail", "horns"} and do in {REPLACE, *({ADD} if part == "horns" else ())} and owned.get(part): out.append({"do": part, "from": owned[part]})
            out.append({"do": "count", "part": "arms" if part == "arms" and not plan.get("ring") else "legs" if part in {"arms", "legs"} else part, "n": total}); continue
        if not do: continue
        if do in {"bigger", "longer", "smaller", "shorter"}:
            out.append({"do": "scale", "part": part, "by": step if do in {"bigger", "longer"} else round(1 / step, 4)}); continue
        if do == REMOVE: out.append({"do": "count", "part": "eyes", "n": 0} if part == "eyes" else {"do": part, "on": False}); continue
        who = source(part); lent = part in owned or do == REPLACE
        if part == "coat":
            if who and "coat" not in made and not pick(answers, "cover"): out.append({"do": "coat", "from": who})
            continue                                                                                                               # a material or a plain colour is ordered below
        if part == "eyes":
            if who and lent: out.append({"do": "eyes", "from": who})
            else: out.append({"do": "count", "part": "eyes", "n": 2} if not plan["eyes"]["count"] else {"do": "scale", "part": "eyes", "by": step})
            continue
        if part in {"wings", "horns"}:
            kind = pick(answers, "wing_kind" if part == "wings" else "horn_kind"); lender = who if who in library() and (extras(who) == "wings" if part == "wings" else library()[who]["axes"].get("horns")) else None
            if do == REPLACE and part in made and not kind and not lender: continue                                                      # "turn the wings into glass" is about the material
            out.append({"do": part, "on": True, **({"kind": kind} if kind else {}), **({"from": lender} if lender else {})}); continue
        if part in SPECIALS:
            if part not in special: out.append({"do": part, **({"from": who} if who else {})})
            continue
        if part == "back":
            kind = pick(answers, "back_kind")
            if kind == "sail": act["fin"] = None; out.append({"do": "fin", "on": True}); continue
            if do == ADD: out.append({"do": "back", "on": True, "kind": kind or "spine"}); continue
        if part == "fin" and any(o["do"] == "fin" for o in out): continue
        if do == REPLACE and part in made and not who: continue
        row = {"do": part, **({"from": who} if who else {}), **({"on": True} if do == ADD and part in {"tail", "ears", "arms", "beak", "mane", "fin"} else {})}
        if guessed and who and part in {"head", "body", "legs", "tail"} and called(who) not in text: notes.append(f"The closest animal I have measured is {'the' if who != HUMAN else 'a'} {called(who)}, so I used {'its' if who != HUMAN else 'that'} {part}.")
        out.append(row)

    if w := pick(answers, "weight"): out.append({"do": "scale", "part": "weight", "by": {"thinner": (.88, .76, .62), "heavier": (1.14, 1.32, 1.6)}[w][level]})
    if "coat" not in made and (value := pick(answers, "cover")): made["coat"] = value
    for part in sorted(made, key=lambda p: p != "coat"):                                                                               # the whole creature first, then what differs from it
        value = made[part]
        if value in OVERS or value == "clean": out.append({"do": "over", "part": "all" if part == "coat" else part, "value": "none" if value == "clean" else value, **({"by": (.45, .8, 1.0)[level]} if value != "clean" else {}), **({"color": worn} if worn and value != "clean" else {})})
        else: out.append({"do": "cover", **({} if part == "coat" else {"part": part}), "value": value})
    if glowing and re.search(r"\b(?:glow\w*|shin(?:e|es|ing) like|luminous)\b", text): out = [{"do": "cover", "part": p, "value": "energy"} for p in glowing] + out                                 # moss and light at once
    if (value := pick(answers, "pattern")) and not any(o["do"] == "coat" for o in out): out.append({"do": "pattern", "value": value})
    for part in sorted(PARTS, key=lambda p: p != "coat"):
        value = painted.get(part); fixed = (said.get(PAINT_GENES.get(part, "")) or {}).get("value")
        if fixed in COLORS and named and part not in {tapped}: value = fixed if value or part in PAINT_GENES else value               # the user's own colour word is a fact
        elif value and value not in {"darker", "lighter"} and len(named) == 1: value = named[0]
        elif value and value not in {"darker", "lighter"} and not named and (part in made or part == "coat" and (made or any(o["do"] == "coat" for o in out))): continue      # stone brings its own grey, a tiger's coat its own orange
        if value and value not in {"darker", "lighter"} and worn and not named: continue                                                # "red flowers" are red, the creature is not
        if value: out.append({"do": "paint", "part": part, "value": value})
    if (value := pick(answers, "place")) and not (value == "snow" and "frost" in made.values() and not re.search(r"\b(?:in|into|to|onto|among)\b (?:the |a )?(?:\w+ )?(?:snow|winter|ice|mountain|arctic)", text)): out.append({"do": "place", "value": value})
    if value := pick(answers, "state"): out.append({"do": "scars"} if value == "scars" else {"do": "wet", "on": value == "wet"})

    sure = [o for o in out if (q := o.get("part") or o["do"]) not in PARTS or there(ph, q) or q in spoken or q == tapped or o.get("on") or any(x["do"] == q and x.get("on") is not False for x in out)]
    if sure: out = sure                                                                                                                # nobody asked about the horns it does not have

    if age := pick(answers, "age"):
        now = genome.get("life_stage")
        if age == "old" and now == "young" and re.search(r"\bolder\b", text): age = "adult"
        if now == age or age == "adult" and now in {None, "unspecified"}: notes.append(f"It is already {'an adult' if age == 'adult' else age}.")
        else: genes["life_stage"] = age
    if (mood := pick(answers, "mood")) and about(answers, "mood") >= clear and (not out or re.search(r"\b(?:scar|fright|fear|terr|evil|danger|menac|creep|gentl|friend|cut|kind|sweet|nice|soft|cuddl|calm)\w*", text)):
        now = (float(genome.get("menace") or 0), float(genome.get("comfort") or 0)); up = lambda v: float(min(4, max(3, round(v) + 1))); down = lambda v: float(max(0, min(1, round(v) - 1)))
        want = (up(now[0]), down(now[1])) if mood == "frightening" else (down(now[0]), up(now[1]))
        if want == now: notes.append("It is already as frightening as I can make it." if mood == "frightening" else "It is already as gentle as I can make it.")
        else: genes.update(menace=want[0], comfort=want[1])
    return out, genes, notes


FLESH = {"fur": r"fur|hair|fluff|shag|wool", "wool": r"wool|curl|sheep", "feathers": r"feather|plum|bird", "scales": r"scal|snake|fish|reptil", "skin": r"skin|bare|naked|shav|bald|hairless", "chitin": r"shell|chitin|beetle|carapace|insect"}
GROWTH_WORDS = r"(?:flowers?|blossoms?|roses?|crystals?|gems?|armou?r|moss|frost|plates)"


def overgrowth_colour(text: str) -> tuple[str | None, str]:
    """ "Red flowers": the colour belongs to the flowers. Returns it, and the words without it."""
    from .scopes import COLORS as WORDS
    shades = "|".join(sorted(WORDS, key=len, reverse=True)); m = re.search(rf"\b({shades})\s+{GROWTH_WORDS}\b", text) or re.search(rf"\b{GROWTH_WORDS}(?:,| in| that are)? ({shades})\b", text)
    return (WORDS[m[1]], text[:m.start(1)] + text[m.end(1):]) if m and WORDS[m[1]] in COLORS else (None, text)


def donor_tail(source: str) -> bool:
    from .crosses import body
    return body(source)["tail"] != "none"


def drawn(ph: dict) -> dict: return {k: v for k, v in ph.items() if k not in {"why", "explain"}}


# Things people ask for that no kit part can show yet, each with one sentence about what does work.
NOT_YET = ((r"tooth|teeth|fangs?|tongue", "Its mouth stays closed here, so I cannot change what is inside it yet."),
           (r"crown|hat|cap|helmet|glasses|sunglasses|scarf|shoes?|boots?|gloves?|necklace|collar|backpack|bag|sword|umbrella|earrings?|tie|bow ?tie|cape|cloak", "I cannot give it things to wear or carry yet, but it can have armour, flowers, crystals, frost or moss."))
UNCLEAR = "I did not find a change I can make in those words. Try a part, a colour, an animal or a number, such as “give it a longer tail”."


def apply_answers(genome: dict, answers: dict, *, history: list[dict] | None = None, instruction: str = "", part: str | None = None) -> dict:
    """The edited creature. Everything the request does not mention comes out exactly as it went in."""
    history = [d for d in history or [] if d.get("gene") in GENES]; before = build(genome, history); wanted, genes, notes = orders(instruction, answers, before, genome, part); updated, decisions, changes = dict(genome), list(history), []
    if (no := next((s for words, s in NOT_YET if re.search(rf"\b(?:{words})\b", instruction.lower())), None)) and not re.search(rf"\b(?:{WORN})\b", instruction.lower()):
        named = {p for p, (_, _, words) in PARTS.items() if re.search(rf"\b(?:{words})\b", instruction.lower())}; wanted = [o for o in wanted if (o.get("part") or o["do"]) in {*named, "coat", "size", "weight", "all", "place"}]; notes.append(no)      # gold teeth are not a gold head
    for gene, value in genes.items():
        updated[gene] = value; text = {"old": "Older", "young": "Younger", "adult": "Grown up"}.get(value) if gene == "life_stage" else "A woman" if value == "woman" else "A man" if gene == "human_build" else "More frightening" if gene == "menace" and value >= 3 else "Gentler" if gene == "menace" else None
        if gene in GENES:
            decisions.append({"index": len(decisions) + 1, "gene": gene, "label": GENES[gene].label, "primitive": GENES[gene].primitive, "previous": genome.get(gene), "value": value, "origin": "edit", "probabilities": (answers.get("age" if gene == "life_stage" else "mood") or {}).get("probabilities", {}), "wave": "edit", "wave_label": "Your edit", "evidence": instruction})
        if text: changes.append({"part": "body" if gene != "human_build" else "head", "text": text, "gene": gene, "value": value, "origin": "edit"})
    if genes.get("human_build"): updated["edits"] = [{**o, "from": genes["human_build"]} if o.get("from") in {HUMAN, "woman"} else o for o in updated.get("edits") or []]
    for one in wanted:                                          # each order is tried on the creature as it now stands; only those that worked are kept
        old = list(updated.get("edits") or []); trial = {**updated, "edits": add(old, [one])}; report = []; build(trial, decisions, report); mine = next(r for r in reversed(report) if r["order"] is one)
        if not mine["done"] and len(trial["edits"]) <= len(old):                                   # it undoes an earlier edit: taking that one back is all there is to do
            undone = {**updated, "edits": trial["edits"][:-1]}
            if drawn(build(undone, decisions)) != drawn(build(updated, decisions)): trial, mine = undone, {"done": True, "part": belongs(one), "text": "Back to how it was", "note": None}
        if not mine["done"] and one["do"] == "cover" and (mine["note"] or "").count("already made of") and any(c["part"] == one.get("part") for c in changes): continue      # a borrowed part came in its own covering
        if mine["note"] and mine["note"] not in notes: notes.append(mine["note"])
        if mine["done"]: updated = trial; changes.append({"part": mine["part"], "text": mine["text"], "order": one, "origin": "edit"})
    if not updated.get("edits"): updated.pop("edits", None)
    phenotype = build(updated, decisions) if changes else before
    if changes and not notes and drawn(phenotype) == drawn(before): notes.append("It already looks like that.")
    wanted_numbers = counts_in(instruction)
    for part, n in wanted_numbers.items():                      # a number is met, or it is said what there is instead
        if n and not any(re.search(rf"\b{re.escape(many(part, 2))}\b", x, re.I) for x in notes): notes += number_notes(instruction, phenotype, only=part)
    if not changes and not notes: notes.append(UNCLEAR)
    return {"genome": updated, "decisions": decisions, "changes": changes, "phenotype": phenotype, "note": " ".join(notes) or None}


def asked(instruction: str, part: str | None) -> str:
    """The sentence Jev reads. After a tap, "it" is the part that was tapped, unless the words name another one."""
    return f"{instruction.rstrip('.')} (“it” is the creature's {PARTS[part][0].split(',')[0].split(' or ')[0]})" if part in PARTS and part != "coat" and not named_parts(instruction) - {part, "coat"} else instruction


async def edit(prompt: str, instruction: str, genome: dict, history: list[dict], part: str | None = None):
    from .forge import public_receipt, totals
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("A TypeSafe API key is not configured")
    yield {"type": "stage", "stage": "understanding"}
    genome, _ = migrate_genome(genome)
    run_id = "edit-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]
    output = ARTIFACTS / run_id
    output.mkdir(parents=True, exist_ok=False)
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=EDIT_CALL_CAP, output=output, api_key=api_key, concurrency=1)
    try:
        row = await engine.evaluate({"id": "plain-edit", "group": "forge-edit", "state": {"edit_request": asked(instruction, part)}, "questions": edit_questions(instruction)}, MODEL)
        if row.get("status") != "ok":
            raise JevRequestError(row)
        yield {"type": "stage", "stage": "choosing"}
        receipt = public_receipt(row)
        result = await asyncio.to_thread(apply_answers, genome, row["response"]["answers"], history=history, instruction=instruction, part=part)
        for d in result["decisions"]:
            if d.get("origin") == "edit" and "request_id" not in d: d["request_id"] = receipt["request_id"]
        summary = {"run_id": run_id, "prompt": prompt, "instruction": instruction, **result, "model": MODEL, "alternatives": alternatives(result["genome"], result["decisions"]), "explain": explain(result["genome"], result["decisions"], result["phenotype"], build), "receipt": receipt,
                   "totals": totals([receipt], ledger, run_id), "completed_at": utc_now()}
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
