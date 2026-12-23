"""Every question Jev is asked about a new creature, made from the library. ARCHITECTURE.md lists them round by round.

  ask(level, judged)      the state and the questions of one round: a pure function of what was answered before
  wire(asked)             the same questions as the API wants them
  heard(asked, answers)   the answers as they are kept: {id: {option: probability}}

`judged` grows round by round and is saved with the creature. What a round asks depends only on it and on the library, so the same
answers always lead to the same questions. No entry of the library is named here: a new one is offered as soon as it is in the data.
"""
from __future__ import annotations

import re

from . import library as L
from .rules import policy

UNSAID, NONE, YES, NO = "unsaid", "none", "yes", "no"
ANIMALS = ("first", "second", "third")
BY_NAME = "by_name"          # a red panda is red by name, not by wish
REAL, MIXTURE, BEING, IDEA, NOTHING = "real", "mixture", "being", "idea", "nothing"
KIND = {REAL: "One real animal or person, perhaps with something changed: its colour, its size, what it is made of, or an extra part",
        MIXTURE: "A mixture of two or more animals or people in one body, also one known from legends",
        BEING: "A being that does not exist and is not made from animals people know",
        IDEA: "Something that is no living being at all: a feeling, a thought, a thing, a place, a time or a job, to be shown as a creature",
        NOTHING: "Nothing that could be shown as a creature"}
NUMBERS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve".split())} | {"single": 1, "both": 2, "double": 2, "pair": 2, "triple": 3}
COUNTS = {"one": "One", "more": "More than twelve, or simply many"}
SIZES = {"long": {"small": "Short", "large": "Long", "very_large": "Very long"}, "big": {"small": "Small", "large": "Big", "very_large": "Very big"}}

# One question each about the whole creature: id, file of the library, the question.
REAL_LOOKS = (("colour", "colours", "Which colour covers most of the body of the animal in `description` in real life?"), ("second_colour", "colours", "Which other colour is the animal in `description` known for in real life: that of its spots, its stripes or its belly?"),
              ("pattern", "patterns", "Which pattern does the animal in `description` have in real life?"), ("skin", "skins", "What covers the body of the animal in `description` in real life?"))
SURFACE = (("skin", "skins", "What should the body of `creature` be covered with or made of, so that people see what it is there for and feel what they should feel?"),
           ("colour", "colours", "Which colour should most of `creature` have, so that people feel what they should feel?"),
           ("second_colour", "colours", "Which second colour should `creature` have on its details, one that people remember?"),
           ("pattern", "patterns", "Which pattern suits the body of `creature` best?"),
           ("growth", "growths", "What, if anything, grows on `creature` or lies on its body?"),
           ("size", "sizes", "How big is `creature`?"), ("weight", "weights", "How heavily is `creature` built?"))
CHARACTER = (("age", "ages", "How old does `creature` look?"), ("temper", "tempers", "Which temper does `creature` have?"), ("voice", "voices", "Which voice does `creature` have?"),
             ("movement", "movements", "How does `creature` carry itself when it moves?"), ("dance", "dances", "If `creature` had to dance, which dance would be most like it?"), ("habitat", "habitats", "Where is `creature` at home?"))
ESSENCE = (("purpose", "purposes", "What is the creature in `description` there to do?"), ("feeling", "feelings", "How should people feel when they meet the creature in `description`?"),
           ("feature", "features", "What about the creature in `description` should nobody forget?"), ("believable", "beliefs", "What must people believe about the creature in `description`?"))
JOINED = {"stacked": "One half on top of another: the upper body of one rises from the lower body of another. Not for a single borrowed head, wing or tail", "swapped": "One body with whole parts exchanged, such as the head, the wings, the limbs or the tail. Each part is recognisably from one of them",
          "blended": "Mixed all the way through: no single part is recognisably from one of them"}


# --- reading what is known so far ---------------------------------------------------------------------------------

def won(judged: dict, key: str) -> str | None:
    """The winner of a question that was asked."""
    if own := (judged.get("instead") or {}).get(key): return own
    row = judged["answers"].get(key); return policy(row, len(judged["asked"][key]["options"]))["winner"] if row else None


def near(judged: dict, key: str) -> list[str]:
    """The winner, and the second one when the two are close."""
    row = judged["answers"].get(key)
    if own := (judged.get("instead") or {}).get(key): return [own]
    if not row: return []
    p = policy(row, len(judged["asked"][key]["options"])); return [p["winner"], p["second"]] if p["state"] == "close" and p["second"] else [p["winner"]]


def sure(judged: dict, key: str) -> bool:
    """Whether one answer stands clearly above the others."""
    return policy(judged["answers"].get(key) or {}, len((judged["asked"].get(key) or {}).get("options") or {}))["state"] == "clear" or key in (judged.get("instead") or {})


def text(judged: dict, key: str) -> str | None:
    """An answer in words, with the second one when they were close."""
    options = (judged["asked"].get(key) or {}).get("options") or {}; words = [options[k] for k in near(judged, key) if k in options]
    return "; also: ".join(words) if words else None


def kind_of(judged: dict) -> str:
    """Nothing is refused: what is no creature is shown as an idea. A real animal or a mixture needs animals."""
    p = {own: 1.0} if (own := (judged.get("instead") or {}).get("kind")) else dict(judged["answers"].get("kind") or {}); p[IDEA] = p.get(IDEA, 0) + p.pop(NOTHING, 0); kind = max(p, key=p.get); n = len(named(judged, "group"))
    if not own and kind in {REAL, MIXTURE} and "meant" in judged["answers"] and (won(judged, "meant") == NO or not sure(judged, "meant") or p.get(REAL, 0) + p.get(MIXTURE, 0) <= p.get(BEING, 0) + p[IDEA]): return BEING if p.get(BEING, 0) > p[IDEA] else IDEA
    return BEING if kind in {REAL, MIXTURE} and not n else REAL if kind == MIXTURE and n < 2 and not animals(judged) else kind


def named(judged: dict, what: str) -> list[str]:
    out = []
    for i in range(1, len(ANIMALS) + 1):
        k = won(judged, f"{what}_{i}")
        if k in {None, NONE}: break
        out.append(k)
    return out


def animals(judged: dict) -> list[str]:
    """The animals and people the creature is made from, in the order of the words, each once."""
    return list(dict.fromkeys(named(judged, "animal")))


def people(judged: dict, lib: dict) -> bool: return any(lib["groups"].get(g, {}).get("wears") for g in named(judged, "group"))


def touched(judged: dict, lib: dict) -> list[str]:
    """The parts the words speak of."""
    return [p for p in lib["parts"] if won(judged, f"speaks_{p}") == YES]


def settled(judged: dict, lib: dict) -> set[str]:
    """Regions whose shape the words already gave or took away. Nobody asks about them again."""
    out = {r for r in L.regions(lib=lib) if won(judged, f"kind_{r}") not in {None, UNSAID}}
    for p, row in lib["parts"].items():
        if row["region"] and won(judged, f"whose_{p}") not in {None, UNSAID} or p == row["region"] and won(judged, f"speaks_{p}") == NO: out.add(row["region"])
    return out


def body(judged: dict, lib: dict) -> dict | None: return lib["bodies"].get(won(judged, "body"))


def creature(judged: dict, lib: dict) -> dict:
    """What is decided so far, in words, for the questions that build on it."""
    said = {"it_is_there_to": "purpose", "people_should_feel": "feeling", "nobody_should_forget": "feature", "people_must_believe": "believable", "how_it_stands": "stands", "how_it_moves": "moves", "how_it_notices_the_world": "senses", "its_body": "body"}
    out = {name: text(judged, key) for name, key in said.items()}; who = [label(k) for k in animals(judged)]
    if who and kind_of(judged) in {REAL, MIXTURE}: out["it_is_made_from"] = who
    return {k: v for k, v in out.items() if v}


def label(animal: str) -> str:
    from .crosses import animals as known
    return next((g["names"][animal] for g in L.load()["groups"].values() if animal in g.get("names", {})), None) or known().get(animal) or animal.replace("_", " ").capitalize()


def the(animal: str) -> str:
    name = label(animal).lower(); return name if name.startswith(("a ", "an ")) else f"the {name}"


# --- making questions ----------------------------------------------------------------------------------------------

def q(level: int, ask: str, options: dict[str, str], region: str | None = None) -> dict: return {"level": level, "region": region, "ask": ask, "options": options}


def yes_no(level: int, ask: str, yes: str, no: str, region: str | None = None) -> dict: return q(level, ask, {YES: yes, NO: no}, region)


def listed(level: int, rows, lib: dict) -> dict: return {key: q(level, ask, L.texts(file, lib=lib)) for key, file, ask in rows if file in lib}


def numbers(description: str) -> list[tuple[str, int]]:
    """The numbers in the words. What they count is for Jev to say."""
    found = [(w, int(w) if w.isdigit() else NUMBERS[w]) for w in re.findall(r"\d+|[a-z]+", description.lower()) if w.isdigit() and int(w) <= 100 or w in NUMBERS]
    return list(dict.fromkeys(found))[:4]


def first(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 1: what is asked for, what it is about, and which parts the words speak of."""
    ask = {"kind": q(1, "What does `description` ask for?", KIND), "meant": yes_no(1, "Does `description` say itself that the creature is, or is partly, a real animal, a person or a being known from legends?", "Yes: it names or clearly means one", "No: it only says what the creature does, how it is or what it stands for")}; groups = L.texts("groups", lib=lib)
    nobody = "None: no such animal or person is part of its body. Also when one is only met, hunted, eaten, feared or guarded by it"
    for i, nth in enumerate(ANIMALS, 1):
        ask[f"group_{i}"] = q(1, "Which kind of animal or person is the creature in `description`, or the first of those its body is made from?" if i == 1 else f"Which kind is the {nth} animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one?", {NONE: nobody if i == 1 else f"There is no {nth} one. Also when only a part is mentioned, such as wings or horns, and not whose it is", **groups})
    ask |= listed(1, ESSENCE, lib)
    for p, row in lib["parts"].items():
        ask[f"speaks_{p}"] = q(1, f"Does `description` itself say anything about the creature's {row.get('mentions') or row['looks']}?", {UNSAID: "No: these words do not mention this part", YES: "Yes: that it has this part, or what it is like", NO: "Yes: that it does not have this part"}, p)
    counted = {p: row["looks"].capitalize() for p, row in lib["parts"].items() if row["counted"]}
    for n, (word, _) in enumerate(numbers(judged["description"]), 1): ask[f"number_{n}"] = q(1, f"What does \"{word}\" count in `description`?", {**counted, NONE: "Something else, or nothing"})
    return {}, ask


def details(part: str, lib: dict, level: int = 2, word: str = "description", said_number: bool = False, lenders: int = 0, animal: bool = False) -> dict:
    """What the words say about one part. The first option always means that they do not say it."""
    row = lib["parts"][part]; name = row["looks"]; region = row["region"]; quiet = lambda what: {UNSAID: f"`{word}` does not say {what}"}
    ask = {f"colour_{part}": q(level, f"Which colour does `{word}` give to the creature's {name}?", {**quiet("which colour"), **({BY_NAME: row["by_name"]} if animal and row.get("by_name") else {}), **L.texts("colours", lib=lib)}, part)}
    if not row.get("measure"): return ask
    ask[f"made_{part}"] = q(level, f"What does `{word}` say the creature's {name} is made of, covered with or overgrown with?", {**quiet("what it is made of"), **L.texts("skins", lib=lib), **{k: t for k, t in L.texts("growths", lib=lib).items() if lib["growths"][k]["build"]}}, part)
    ask[f"size_{part}"] = q(level, f"How {row['measure']} does `{word}` say the creature's {name} is?", {**quiet("how " + row["measure"]), **SIZES[row["measure"]]}, part)
    if row["counted"] and not said_number: ask[f"count_{part}"] = q(level, f"How many does `{word}` say the creature has of this part: {name}?", {**quiet("how many"), **COUNTS}, part)
    if lenders: ask[f"whose_{part}"] = q(level, f"Whose {name} does `{word}` give to the creature?", {**quiet("whose"), **{n: f"That of the {n} animal or person it names" for n in ANIMALS[:lenders]}}, part)
    if region: ask[f"kind_{region}"] = q(level, f"Which of these does `{word}` describe as the creature's {lib['regions'][region]['looks']}?", {**quiet("what it looks like, or it is none of these"), **{k: e["looks"] for k, e in L.attachable(region, lib=lib).items()}}, region)
    return ask


def second(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 2: which animals, what the words say about the parts they name, and how a being nobody has seen gets through its life."""
    kind, ask = kind_of(judged), {}; groups = named(judged, "group") if kind_of(judged) in {REAL, MIXTURE} or sure(judged, "group_1") else []; known = lib["groups"]; counted = bool(numbers(judged["description"]))
    for i, _ in enumerate(groups, 1):
        members = list(dict.fromkeys(m for g in near(judged, f"group_{i}") if g in known for m in known[g]["members"])); nth = ANIMALS[i - 1]
        ask[f"animal_{i}"] = q(2, f"Which of these is the {nth} animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it?", {m: label(m) for m in members})
        ask[f"animal_{i}_same"] = yes_no(2, f"Is the {nth} animal or person of `description` really one of these: {', '.join(label(m).lower() for m in members)}?", "Yes, by this name or by a more general one", "No, it is another one")
    for p in touched(judged, lib): ask |= details(p, lib, said_number=counted, lenders=len(groups) if len(groups) > 1 else 0, animal=bool(groups))
    if kind == REAL: return {"creature": creature(judged, lib)}, {**ask, "stance": q(2, "Do the words of `description` themselves say how the creature holds itself up, other than its kind does by nature?", {UNSAID: "No: they do not say it, or it is the natural way of its kind", **L.ways("stands", lib=lib)}), **listed(2, CHARACTER, lib), **plain_size(2, lib), **garment(2, people(judged, lib), judged, lib), **card(judged)}
    if kind == MIXTURE: return {}, {**ask, "rest": rest(len(groups)), "stands": q(2, "How does the creature in `description` hold itself up?", L.ways("stands", lib=lib))}
    return {"creature": creature(judged, lib)}, {**ask, "stands": q(2, "How should `creature` hold itself up, to do what it is there for?", L.ways("stands", lib=lib)), "moves": q(2, "How should `creature` get from place to place?", L.ways("moves", lib=lib)), "senses": q(2, "How should `creature` notice what happens around it?", L.ways("senses", lib=lib))}


def rest(n: int) -> dict:
    """An animal that only lends a part, or two animals in one body? The answer says who has everything the words do not name."""
    return q(2, "Does one animal or person of `description` have the whole body, except for single parts that come from another one?", {NONE: "No: they are mixed, crossed or half and half, or no part is named", **{nth: f"Yes: the body is that of the {nth} one, and the words name what comes from another" for nth in ANIMALS[:n]}})


def whole(judged: dict) -> str | None:
    """The one animal that has everything the words do not name: when that is clear, and each of the others gives a part by the words."""
    own = won(judged, "rest"); lends = {won(judged, k) for k, q_ in judged["asked"].items() if k.startswith("whose_") and q_["level"] == 2}
    return own if own not in {None, NONE} and sure(judged, "rest") and {n for n, _ in zip(ANIMALS, named(judged, "animal"))} - {own} <= lends else None


def lacking(judged: dict, lib: dict) -> dict:
    """What the animal that was meant has, and the measured one that stands in for it has not: wings, a horn, a rounder body. Only what the stand-in really lacks is offered."""
    out = {}
    for n, a in enumerate(named(judged, "animal"), 1):
        if won(judged, f"animal_{n}_same") == NO:
            who = "the animal in `description`" if n == 1 and kind_of(judged) == REAL else f"the {ANIMALS[n - 1]} animal or being that `description` names"
            out[f"lacks_{n}"] = q(3, f"What does {who} have that a {label(a).lower()} does not have?", {**{k: e["looks"] for k, e in (lib.get("traits") or {}).items() if not (e["part"] and has(a, e["part"]))}, "none": "Nothing of these"})
    return out


def real_looks(judged: dict, lib: dict) -> dict:
    """An animal that was never measured stands on the body of the closest one. What it really looks like, Jev knows. What the words say about it is not asked again."""
    if won(judged, "animal_1_same") != NO: return {}
    traits = lacking(judged, lib)
    said = {"colour": won(judged, "colour_coat"), "skin": won(judged, "made_coat")}; return {**{k: v for k, v in listed(3, REAL_LOOKS, lib).items() if said.get(k) in {None, UNSAID, BY_NAME}}, **traits}


def third(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 3: the body and what each part of it is there for. In a mixture: whose part it is, and what it is like."""
    kind = kind_of(judged); state = {"creature": creature(judged, lib)}
    if kind == REAL: return {}, real_looks(judged, lib)
    if kind == MIXTURE and whole(judged): return state, {**lacking(judged, lib), **listed(3, CHARACTER, lib), **plain_size(3, lib), **garment(3, people(judged, lib), judged, lib), **card(judged)}
    if kind == MIXTURE:
        who = animals(judged); ask = {"joined": q(3, "How are the animals or people in `description` joined into one body?", JOINED)}; done = {p for p in lib["parts"] if won(judged, f"whose_{p}") not in {None, UNSAID}}
        done |= {lib["parts"][p]["with"] for p in done if lib["parts"][p].get("with")}                      # whose hooves it has is said: then the legs are settled too
        for i, a in enumerate(who, 1): ask[f"known_{i}"] = q(3, f"Which part shows people at once that the creature in `description` is partly {the(a)}?", {p: f"Its {row['looks']}" for p, row in lib["parts"].items() if has(a, p)})
        for p, row in lib["parts"].items():
            lend = [a for a in who if has(a, p)]; can_miss = row.get("mixed") == "possible"                 # what a mixture has from one or the other; the rest comes with these parts
            if not row.get("mixed") or p in done or won(judged, f"speaks_{p}") == NO or not lend or len(lend) == 1 and not can_miss: continue
            ask[f"whose_{p}"] = q(3, f"Whose {row['looks']} should the creature in `description` have?", {**{a: f"That of {the(a)}" for a in lend}, **({L.WITHOUT: "Nobody's: it has none"} if can_miss else {})}, p)
        return state, {**ask, **lacking(judged, lib), **listed(3, CHARACTER, lib), **plain_size(3, lib), **garment(3, people(judged, lib), judged, lib), **card(judged)}
    ways = set(near(judged, "stands")); could = L.bodies(ways, lib) or L.bodies(lib=lib); ask = {"body": q(3, "Which of these bodies suits `creature` best?", could)}
    for r, row in L.regions(lib=lib).items():
        jobs = {j: t for b in could if r in lib["bodies"][b]["has"] for j, t in L.jobs(r, lib["bodies"][b], lib).items()}
        if r in settled(judged, lib) or not jobs: continue
        ask[f"job_{r}"] = q(3, f"What should the {row['called']} of `creature` be able to do, above all?", {**jobs, **({L.WITHOUT: row["without"]} if row.get("without") else {})}, r)
    return state, ask


def fourth(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 4: the shape that does each job best, what covers the body, and what the creature is like."""
    if kind_of(judged) in {REAL, MIXTURE}: return {}, {}
    ask, own = {}, body(judged, lib)
    for r in L.regions(own, lib):
        job = won(judged, f"job_{r}")
        if r in settled(judged, lib) or job in {None, L.WITHOUT}: continue
        fit = L.shapes(r, own, lib); wanted = set(near(judged, f"job_{r}")); doing = {k: t for k, t in fit.items() if k == L.OWN or wanted & set((L.attachable(r, own, lib).get(k) or {}).get("good_for", ()))}
        if len(doing) < 2: doing = {k: t for k, t in fit.items() if k != L.WITHOUT}                      # nothing here does this job: then everything that can grow there is offered
        if len(doing) > 1: ask[f"shape_{r}"] = q(4, f"The {lib['regions'][r]['called']} of `creature` should above all {job}. Which of these does that best and suits `creature`?", doing, r)
    said = {"colour": won(judged, "colour_coat"), "skin": won(judged, "made_coat")}
    ask |= {k: v for k, v in listed(4, (*SURFACE, *CHARACTER), lib).items() if said.get(k) in {None, UNSAID, BY_NAME}}
    return {"creature": creature(judged, lib)}, {**ask, **garment(4, bool((own or {}).get("wears")), judged, lib), **card(judged)}


def second_look(region: str, judged: dict, lib: dict) -> dict[str, str]:
    """What stands there now, what came next, and up to two shapes that do Jev's next best job and were not on offer for that reason. In the order of the library, so nothing shows which one it has.
    The plain part a body has by nature does no job of its own: it was weighed against the job in round 4 and is only here when it won."""
    own, key = body(judged, lib), f"shape_{region}"; could = L.shapes(region, own, lib); grows = L.attachable(region, own, lib); now = won(judged, key)
    keep = [now, *sorted((k for k in judged["answers"][key] if k in could and k not in {now, L.OWN}), key=lambda k: (-judged["answers"][key][k], k))[:3]]
    jobs = judged["answers"].get(f"job_{region}") or {}; new = [k for job in sorted(jobs, key=lambda x: (-jobs[x], x)) for k, e in grows.items() if job in e["good_for"] and k not in judged["asked"][key]["options"]]
    keep += list(dict.fromkeys(new))[:2]; return {k: t for k, t in could.items() if k in keep}


def fifth(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 5: a second look at every main part, now that the whole creature is known. Its shape is offered again among others."""
    if kind_of(judged) in {REAL, MIXTURE}: return {}, {}
    ask, seen = {}, {"its_skin": "skin", "its_main_colour": "colour", "its_size": "size", "its_age": "age", "its_temper": "temper", "where_it_lives": "habitat"}
    for r, row in L.regions(lib=lib).items():
        if row.get("main") and won(judged, f"shape_{r}") and len(options := second_look(r, judged, lib)) > 1:
            ask[f"again_{r}"] = q(5, f"`creature` is now known as a whole. Which {row['called']} suit{'' if row.get('many') else 's'} it best, so that it does what it is there for and people feel what they should?", options, r)
    if place := text(judged, "habitat"): ask["habitat_fits"] = yes_no(5, f"Does `creature` really belong in this place: \"{place}\"?", "Yes", "No, it belongs somewhere else")
    more = [t for r, row in L.regions(lib=lib).items() if not row.get("main") and (t := text(judged, f"shape_{r}"))]
    return {"creature": {**creature(judged, lib), **{name: t for name, key in seen.items() if (t := text(judged, key))}, **({"it_also_has": more} if more else {})}}, ask


TITLES = {1: "What is asked for", 2: "How it lives", 3: "Its body, and what each part is for", 4: "Shapes, surface and character", 5: "Does it hold together?"}
ROUNDS = {1: first, 2: second, 3: third, 4: fourth, 5: fifth}


def has(animal: str, part: str) -> bool:
    """Whether this animal has such a part at all. A fact about the animal, not a judgment."""
    from .special import can_lend
    return part in can_lend(animal)


def plain_size(level: int, lib: dict) -> dict:
    """A known animal has its own size. Only words that say so change it."""
    return {"usual_size": q(level, "Does `description` say how big the creature is as a whole, against others of its kind?", {UNSAID: "No", "small": "Smaller than usual", "large": "Bigger than usual", "very_large": "Many times bigger than usual"}), "usual_weight": q(level, "Does `description` say how heavily the creature is built, against others of its kind?", {UNSAID: "No", "small": "Thinner than usual", "large": "Heavier or stronger than usual"})}


def garment(level: int, wears: bool, judged: dict, lib: dict) -> dict:
    """Whoever has the body of a person wears clothes: that is a rule. Which colour they have is Jev's to say, unless the words said it."""
    return {"garment": q(level, "Which colour should the clothes of `creature` have, thinking of what it does and where it lives?", L.texts("colours", lib=lib))} if wears and won(judged, "colour_clothes") in {None, UNSAID} else {}


def card(judged: dict) -> dict:
    """Its name and its card. The names are drawn by code from the library; which one fits is Jev's to say. A rating is one of five steps, not a measurement."""
    from .card import RATINGS, names
    level = max((row["level"] for row in judged["asked"].values()), default=0) + 1
    return {"name": q(level, "Which of these names fits `creature` best?", {n: n for n in names(judged["description"])}), **{f"rate_{k}": q(level, ask.replace("the creature in `description`", "`creature`"), {str(i): t for i, t in enumerate(steps)}) for k, (_, ask, steps) in RATINGS.items()}}


def ask(level: int, judged: dict, lib: dict | None = None) -> tuple[dict, dict]:
    """The state and the questions of one round. A question with a single possible answer is not among them: see settle()."""
    state, asked = ROUNDS[level](judged, lib or L.load())
    return {"description": judged["description"], **{k: v for k, v in state.items() if v}}, {k: row for k, row in asked.items() if len(row["options"]) > 1}


def settle(level: int, judged: dict, lib: dict | None = None) -> dict:
    """The questions of a round that have only one possible answer. Nobody is asked: the answer is written down, marked as a rule of the code."""
    only = {k: {**row, "only": True} for k, row in ROUNDS[level](judged, lib or L.load())[1].items() if len(row["options"]) == 1}
    return {**judged, "answers": {**judged["answers"], **{k: {o: 1.0 for o in row["options"]} for k, row in only.items()}}, "asked": {**judged["asked"], **only}} if only else judged


def back_to(judged: dict, key: str, option: str) -> tuple[dict, int]:
    """Another answer to one question, and everything that was asked after it forgotten. Returns the level that stays as the last one."""
    if option not in ((judged["asked"].get(key) or {}).get("options") or {}): raise KeyError(key)
    last = judged["asked"][key]["level"]; keep = {k for k, row in judged["asked"].items() if row["level"] <= last}
    return {**judged, "answers": {k: v for k, v in judged["answers"].items() if k in keep}, "asked": {k: v for k, v in judged["asked"].items() if k in keep}, "instead": {**{k: v for k, v in (judged.get("instead") or {}).items() if k in keep}, key: option}}, last


# --- to and from the API ----------------------------------------------------------------------------------------------

def wire(asked: dict) -> dict:
    return {k: {"type": "noul", "instructions": row["ask"], "criteria": {"true": row["options"][YES], "false": row["options"][NO]}} if set(row["options"]) == {YES, NO} else {"type": "choice", "instructions": row["ask"], "criteria": row["options"]} for k, row in asked.items()}


def heard(asked: dict, answers: dict) -> dict:
    out = {}
    for k in asked:
        got = answers.get(k) or {}
        if "noul" in got: p = round(float(got["noul"]), 4); out[k] = {YES: p, NO: round(1 - p, 4)}
        elif got.get("probabilities"): out[k] = {o: round(float(p), 4) for o, p in got["probabilities"].items() if p >= .001}
    return out


def begin(description: str) -> dict:
    return {"library": L.version(), "description": description, "answers": {}, "asked": {}, "numbers": {f"number_{i}": n for i, (_, n) in enumerate(numbers(description), 1)}, "reworked": None}


def add(judged: dict, asked: dict, answers: dict) -> dict:
    """The judged object with one more round in it. The old one is left as it was."""
    got = heard(asked, answers); return {**judged, "answers": {**judged["answers"], **got}, "asked": {**judged["asked"], **{k: asked[k] for k in got}}}
