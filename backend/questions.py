"""Every question Jev is asked about a new creature, made from the library. ARCHITECTURE.md lists them round by round.

  ask(level, judged)      the state and the questions of one round: a pure function of what was answered before
  wire(asked)             the same questions as the API wants them
  heard(asked, answers)   the answers as they are kept: {id: {option: probability}}

An important question is asked in several wordings, each with its options in another order, all in one request. Its answer is their average,
and every single one is kept with the question ("ways"). A design is the body with all its parts: designs() makes three, chosen() says which one is built.

`judged` grows round by round and is saved with the creature. What a round asks depends only on it and on the library, so the same
answers always lead to the same questions. No entry of the library is named here: a new one is offered as soon as it is in the data.
"""
from __future__ import annotations

import re

from .hair import WORDS as HAIR_WORDS, styles as hair_styles
from .clothes import NOTHING, PLACES, STUFFS, TINTED, choices, shelf_of_things, stands_for, things as everything_worn
from . import library as L, machines, people as folk
from .rules import HALF, policy
from .tales import beast, stand_in, tales

UNSAID, NONE, YES, NO, ANY = "unsaid", "none", "yes", "no", "any"
LIVING = "living"            # no thing stands for it: an answer like the others, not a silence
ANIMALS = ("first", "second", "third")
BY_NAME = "by_name"          # a red panda is red by name, not by wish
REAL, ROLE, MIXTURE, BEING, IDEA, NOTHING = "real", "role", "mixture", "being", "idea", "nothing"
# What the drawing has to show. Creatures from before were asked with KIND_BEFORE; kind_of() reads both.
ANIMAL, PERSON, LEGEND, UNKNOWN, THING = "animal", "somebody", "legend", "unknown", "thing"
KIND = {ANIMAL: "An animal of a kind people know, also when somebody's grandmother, boss or neighbour is said to be one, one that has a human job, a toy or a machine in the shape of such an animal, one that is made of another material, such as glass or wood, or one that is only described and has to be guessed",
        PERSON: "A person, also one with a strange job, a story, a fear or magic powers",
        LEGEND: "A being everybody knows from tales, such as a dragon, a ghost or a troll",
        MIXTURE: "One body with parts of two or more different animals or people",
        UNKNOWN: "A living being of a kind nobody has ever seen or named",
        THING: "A thing, a plant, food, a machine or a building, also when it walks, talks, wants or holds something, and when somebody or something is in it or on it",
        IDEA: "A feeling, a thought, a time, a place or an event, which has no body of its own"}
KIND_BEFORE = {REAL: "One real animal, or an ordinary person about whom nothing strange is said: only their kind, age, sex, clothes or everyday trade. Perhaps with something changed: its colour, its size, what it is made of, or an extra part",
        ROLE: "A role or a character with a story: somebody in a place where nobody works or lives, with a task, a fear, a grudge or a fate that makes people smile or wonder. Its whole body should show who it is",
        MIXTURE: "A mixture of two or more animals or people in one body, also one known from legends",
        BEING: "A being that does not exist and is not made from animals people know",
        IDEA: "Something that is no living being at all: a feeling, a thought, a thing, a place, a time or a job, to be shown as a creature",
        NOTHING: "Nothing that could be shown as a creature"}
NUMBERS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve".split())} | {"single": 1, "both": 2, "double": 2, "pair": 2, "triple": 3}
COUNTS = {"one": "One", "more": "More than twelve, or simply many"}
SIZES = {"long": {"small": "Short", "large": "Long", "very_large": "Very long"}, "big": {"small": "Small", "large": "Big", "very_large": "Very big"}}

# The other wordings of the questions that carry most of the creature. {called} and {thing} are filled in.
WAYS = {"kind": ("Going by what somebody would draw after reading `description`, what does it ask for?",),
        "who": ("Remember who did or suffered what `description` tells, or what people call by that name. Words such as mother, hero, passenger, messenger, companion or celebrity may well mean an animal. Which animal, person or being is the answer?",),
        "purpose": ("If the creature in `description` were alive, what would it do all day long?", "Which task fits the words of `description` best?"),
        "feeling": ("Somebody turns a corner and stands before the creature in `description`. What do they feel?", "Which feeling lies in the words of `description`?"),
        "thing": ("Somebody turns `description` into one single thing with a face. Which shape does that thing have?",),
        "feature": ("What would people tell others first after they have met the creature in `description`?", "What would a drawing of the creature in `description` have to show above all?"),
        "believable": ("What would people have to think of the creature in `description`, or else it would be the wrong one?", "Which of these is most true of what `description` speaks of?"),
        "stands": ("Think of what `description` is about, as a living body. How does it stand there?", "In which of these ways would `creature` make people feel what they should feel?"),
        "body": ("An artist turns `description` into one living body. In which of these would people recognise what it is about?", "Which of these bodies makes people feel and think what `description` is about?"),
        "shape": ("An artist turns `description` into a living body. Which {called} would tell people most about it?", "Which {called} would people remember, because it says what `description` is about?"),
        "design": ("A stranger sees only one of these creatures. For which would they come closest to saying `description`?", "Which of these creatures would an artist be proud to call `description`?"),
        # Asked what grows on a creature, Jev named moss again and again. So growth is asked by what would be missed, in both orders of the options.
        "growth": ("Which of these does the body of `creature` need, so that a stranger does not miss something about it?",),
        "surprise": ("Which of these creatures would nobody have expected, although it says very well what `description` is about?",)}
NAMED = .05          # the same when the sentence also names a piece that only machines have, such as wheels or an aerial
BUILT = .2          # a sentence that says robot, and this much of a thing in Jev's answer: it is a robot, whatever animals lend it their parts
ROBOT_KIN = .4          # a robot with a whale on its forehead and the tail of a whale is a robot; a robot dog, which Jev finds nearly as much a dog, is one
SURE_KIN, NEAR_KIN = .65, .2          # so sure a kind of animal must be to count although a thing was seen; and to count at all beside a person who was not meant
SOLVED, NEARLY, MAYBE = .75, .4, 14       # so sure Jev must be of the answer to a riddle; and else so many of the likeliest ones are asked about once more
STORY = .15                 # so sure Jev must be at least that it is a character with a story
SECOND = .15                # so much of both answers together another kind of animal needs, to be the second one of a mixture
WAY = "_way"                # kind_way2 is the second wording of kind
OFFER, MANY = 8, 24         # at least so many bodies, or shapes for one part, are on offer where the library has them, and more for a main part: a choice among two is no choice
DESIGNS = ("one", "two", "three")
SURPRISE, AGAINST = .5, .5  # what being surprising and yet right adds to a design, and what a part that goes against the rest takes from it

# One question each about the whole creature: id, file of the library, the question.
REAL_LOOKS = (("colour", "colours", "Which colour covers most of the body of the animal in `description` in real life?"), ("second_colour", "colours", "Which other colour is the animal in `description` known for in real life: that of its spots, its stripes or its belly?"),
              ("pattern", "patterns", "Which pattern does the animal in `description` have in real life?"), ("skin", "skins", "What covers the body of the animal in `description` in real life?"))
SURFACE = (("skin", "skins", "What should the body of `creature` be covered with or made of, so that people see what it is there for and feel what they should feel?"),
           ("colour", "colours", "Which colour should most of `creature` have, so that people feel what they should feel?"),
           ("second_colour", "colours", "Which second colour should `creature` have on its details, one that people remember?"),
           ("pattern", "patterns", "Which pattern suits the body of `creature` best?"),
           ("growth", "growths", "Is there something on the body of `creature` that a stranger would miss if it were left out? If so, what?"),
           ("size", "sizes", "How big is `creature`?"), ("weight", "weights", "How heavily is `creature` built?"))
# How big and how heavy an imagined creature is follows from what it is, so both are asked before its body is chosen, and the choice of the body knows them.
MASS = tuple(row for row in SURFACE if row[0] in {"size", "weight"})
CHARACTER = (("age", "ages", "How old does `creature` look?"), ("temper", "tempers", "Which temper does `creature` have?"), ("voice", "voices", "Which voice does `creature` have?"),
             ("movement", "movements", "How does `creature` carry itself when it moves?"), ("dance", "dances", "If `creature` had to dance, which dance would be most like it?"), ("habitat", "habitats", "Where is `creature` at home?"))
ESSENCE = (("purpose", "purposes", "What is the creature in `description` there to do?"), ("feeling", "feelings", "How should people feel when they meet the creature in `description`?"),
           ("feature", "features", "What about the creature in `description` should nobody forget?"), ("believable", "beliefs", "What must people believe about the creature in `description`?"))
FACE = "Which face does `creature` make, in the situation it is in?"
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


def lends(judged: dict) -> bool:
    """Whether the words name a part that an animal can lend to a robot."""
    return any(won(judged, f"speaks_{p}") == YES for p in machines.LENT)


def saved_path(judged: dict) -> str | None:
    """Before the separate questions about metal and faces, round two tells which body was chosen."""
    if "kind" in (judged.get("instead") or {}): return None
    if "_path" in judged: return judged["_path"]
    answers = judged["answers"]
    if "machine_parts" in answers or "machine_face" in answers: return None
    return REAL if "stance" in answers else MIXTURE if "rest" in answers else IDEA if "thing" in answers else BEING if "moves" in answers else None


def drawn(judged: dict) -> str | None:
    """What the drawing has to show, in the words of KIND. None for a creature from before this was asked."""
    if ANIMAL not in ((judged["asked"].get("kind") or {}).get("options") or {}): return None
    shows = won(judged, "kind"); p = judged["answers"]["kind"]
    if shows in {ANIMAL, MIXTURE} and (path := saved_path(judged)): return THING if path == IDEA else shows
    if shows == MIXTURE and "kind" not in (judged.get("instead") or {}) and p.get(THING, 0) >= BUILT and machines.mentions_robot(judged.get("description")): return THING          # a robot with parts of two animals is still a robot
    if shows == ANIMAL and "kind" not in (judged.get("instead") or {}) and p.get(THING, 0) >= BUILT and machines.mentions_robot(judged.get("description")) and lends(judged): return THING          # "a robot with the trunk of an elephant" is no elephant; "a robot dog" is a dog
    if shows in {MIXTURE, ANIMAL} and "kind" not in (judged.get("instead") or {}) and p.get(THING, 0) >= NAMED and machines.names_a_piece(judged.get("description")): return THING          # "a robot dog on wheels": no animal has wheels
    return shows


def solved(judged: dict) -> list[str]:
    """The animals and beings that can be the answer to a riddle: "the one with the red nose who leads the sleigh" names nobody, and everybody knows the reindeer.
    One when Jev is sure; else the few likeliest, and the next round chooses among them, which is easier than among all. None when it is no riddle or a person is meant: people are asked about in their own way."""
    asks, shows = (judged["answers"].get("riddle") or {}).get(YES, 0), drawn(judged)
    if not shows or "who" not in judged["answers"]: return []
    if asks < HALF and not (asks >= NEARLY and shows in {ANIMAL, PERSON} and judged["answers"]["kind"][shows] >= HALF) and not missed(judged): return []          # a keeper of some gate or other is nobody in particular
    known, own = L.load()["meant"], (judged.get("instead") or {}).get("who"); like, person = lambda k: known[k]["is"], lambda k: "anybody" in known[k]
    if own: return like(own) if own in known and not person(own) else []
    odds = {k: p for k, p in (judged["answers"].get("who") or {}).items() if k in known and not (person(k) and shows == ANIMAL)}; order = sorted(odds, key=odds.get, reverse=True)          # a passenger that is an animal is no person
    if not order or sum(odds.values()) < HALF: return []
    top, next_ = order[0], odds.get((order + order)[1], 0)
    if odds[top] >= SOLVED and odds[top] >= 3 * next_ or person(top) and next_ < NEAR_KIN: return [] if person(top) else like(top)
    return list(dict.fromkeys(m for k in order[:MAYBE] if odds[k] >= .01 for m in like(k)[:2]))


def missed(judged: dict) -> bool:
    """What people count when they cannot sleep: no riddle, says one answer, a person, says the next, and still everybody thinks of the same animal. But a knight who hunts a dragon is a knight, and a bus full of penguins a bus."""
    row, kind = judged["answers"]["who"], judged["answers"]["kind"]; top = max(row, key=row.get, default=NONE)
    if top == NONE or "anybody" in L.load()["meant"][top] or row[top] < .9 or max(kind.get(PERSON, 0), kind.get(THING, 0)) >= HALF: return False
    return all((judged["answers"].get("group_1") or {}).get(g, 0) < NEAR_KIN for g, r in L.load()["groups"].items() if L.load()["meant"][top]["is"][0] in r["members"])


def stories(options) -> dict[str, str]:
    """What each of these is known for: Jev compares two descriptions better than a description and a name."""
    return {m: f"Known for: {row['known_for']}" for row in L.load()["meant"].values() for m in row["is"][:2] if m in options and row.get("known_for")}


def groups_of(judged: dict) -> list[list[str]]:
    """The kinds of animals and people the creature is made from: for each one the likeliest, and the next when it is close.
    The first and the second are asked side by side and know nothing of each other, so what one answer leaves open the other one, and the drawing, can close."""
    if can := solved(judged): it = won(judged, "animal_1") or can[0]; return [[g for g, row in L.load()["groups"].items() if it in row["members"]]]
    shows = drawn(judged); rows = [near(judged, f"group_{i}") for i, _ in enumerate(named(judged, "group"), 1)]
    if not shows: return rows
    lib, one = L.load(), judged["answers"].get("group_1") or {}; wears = [g for g, row in lib["groups"].items() if row.get("wears")]
    if shows == PERSON and not rows: return [wears[:1]]                                      # a collector of lost dreams: a person, though no word says so
    both = {g: sum((judged["answers"].get(f"group_{i}") or {}).get(g, 0) for i in (1, 2, 3)) for g in one if g not in {*wears, NONE}}          # three answers that each doubt can agree
    if shows == ANIMAL and rows and rows[0][0] in wears and (other := max(both, key=both.get, default=None)) and both[other] >= NEAR_KIN: rows[0] = [other]          # a messenger that is an animal is no person
    if shows == PERSON and rows and rows[0][0] not in wears and (body := max(wears, key=lambda g: one.get(g, 0))) and one.get(body, 0) >= NEAR_KIN: rows[0] = [body]          # and a wedding planner for sheep is no sheep
    if shows in {ANIMAL, LEGEND} and not rows and (best := max((g for g in one if g not in {*wears, NONE}), key=one.get, default=None)) and one[best] >= NEAR_KIN and judged["answers"]["kind"].get(shows, 1) >= HALF: rows = [[best]]          # a rusty robot dog, the hydra: it is a kind of animal, so "none of these" cannot be right
    if len(rows) > 1 and any(tales(g[0]) for g in rows): rows = [g for i, g in enumerate(rows, 1) if tales(g[0]) or (judged["answers"].get(f"group_{i}") or {}).get(g[0], 0) >= SURE_KIN]          # a griffin is part lion by itself: only an animal that is surely named beside it is a second one
    if joins(judged) and len(rows) == 1 and not tales(rows[0][0]):                                                   # a wizard with the head of a cat: "cat or person" the first time, "no second one" the second time
        two = judged["answers"].get("group_2") or {}; rest = {g: one.get(g, 0) + two.get(g, 0) for g in {*one, *two} - {NONE, rows[0][0]}}
        if rest and rest[g := max(sorted(rest), key=rest.get)] >= SECOND: rows = [rows[0][:1], [g]]
    return rows


def joins(judged: dict) -> bool:
    """Whether several animals are one body here. A mermaid is known from tales, and still half a fish."""
    shows = drawn(judged); return shows == MIXTURE or shows == LEGEND and judged["answers"]["kind"].get(MIXTURE, 0) >= .25


def pictured(judged: dict) -> str:
    """The way through the questions, from what the drawing has to show and from which animals there are."""
    shows = drawn(judged); rows = groups_of(judged); wears = {g for g, row in L.load()["groups"].items() if row.get("wears")}; p = judged["answers"]["kind"]
    if shows in {THING, UNKNOWN} and (path := saved_path(judged)): return path
    beast = max((v for g, v in (judged["answers"].get("group_1") or {}).items() if g not in {*wears, NONE}), default=0)
    if shows in {THING, UNKNOWN} and "kind" not in (judged.get("instead") or {}) and not machines.names_a_piece(judged["description"]) and not (machines.mentions_robot(judged["description"]) and p.get(THING, 0) >= BUILT and lends(judged)) and beast >= SURE_KIN and p.get(ANIMAL, 0) >= (ROBOT_KIN if machines.mentions_robot(judged["description"]) else SECOND): return REAL                 # a wooden owl, a fish of lava, a rabbit in a wagon: it is that animal. But a car that wants to be a horse is a car, and a bus full of penguins a bus
    if shows in {THING, IDEA}: return IDEA
    if shows == UNKNOWN or not rows: return BEING
    if shows == PERSON and p.get(UNKNOWN, 0) >= .25: return BEING                 # "a hunter from a distant planet": somebody, but perhaps nobody of this world. Then it may surprise
    if shows == LEGEND and p.get(LEGEND, 1) + p.get(MIXTURE, 0) < HALF or shows == ANIMAL and rows[0][0] in wears: return BEING                 # "something that guards a bridge between two dreams": no tale that everybody knows, so it may be something nobody has seen
    return MIXTURE if len(rows) > 1 and joins(judged) else REAL


def kind_of(judged: dict) -> str:
    """Nothing is refused: what is no creature is shown as an idea. A real animal or a mixture needs animals."""
    if solved(judged): return REAL
    if drawn(judged): return pictured(judged)
    p = {own: 1.0} if (own := (judged.get("instead") or {}).get("kind")) else dict(judged["answers"].get("kind") or {}); p[IDEA] = p.get(IDEA, 0) + p.pop(NOTHING, 0); kind = max(p, key=p.get); n = len(named(judged, "group"))
    three = (p.get(REAL, 0) + p.get(MIXTURE, 0), (judged["answers"].get("meant") or {}).get(YES, 0), max((v for k, v in (judged["answers"].get("group_1") or {}).items() if k != NONE), default=0) if n else 0)          # three questions about one thing: is it an animal?
    if not own and kind in {BEING, MIXTURE} and p.get(BEING, 0) >= .25 and n == 1 and 1 - (judged["answers"].get("group_1") or {}).get(NONE, 0) >= .6 and won(judged, "meant") == YES and sure(judged, "meant"): return REAL                 # a dragon, a phoenix: a kind of animal everybody knows, though only tales tell of it. The closest measured one stands in and gets what it lacks
    if not own and kind in {REAL, MIXTURE} and "meant" in judged["answers"] and sum(three) <= 2 and (won(judged, "meant") == NO or not sure(judged, "meant") or p.get(REAL, 0) + p.get(MIXTURE, 0) <= p.get(BEING, 0) + p[IDEA]): return BEING if p.get(BEING, 0) > p[IDEA] else IDEA
    if not own and kind in {ROLE, BEING} and p.get(BEING, 0) >= .25 and n == 1 and people(judged, L.load()) and won(judged, "meant") == YES and sure(judged, "meant"): return REAL                  # a dwarf, a vampire: a person, though only tales tell of one
    if kind == ROLE and n and sure(judged, "group_1") and not people(judged, L.load()) and won(judged, "meant") == YES and sure(judged, "meant"): return REAL                 # a bee with a job is still a bee
    return BEING if kind in {REAL, MIXTURE} and not n else REAL if kind == MIXTURE and n < 2 and not animals(judged) else kind


def story(judged: dict) -> bool:
    """Whether the words may tell more than which animal it is: a fear, a job, a grudge. Then its face and one thing that gives it away are asked for; "nothing" is always among the answers."""
    if "tells" in judged["answers"]: return won(judged, "tells") == YES
    return ROLE in {kind_of(judged), won(judged, "kind")} or (judged["answers"].get("kind") or {}).get(ROLE, 0) >= STORY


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


def shaped(judged: dict, lib: dict) -> bool:
    """Whether it has the body of a person, whose build is asked for in the words for people: also a minotaur."""
    from .tales import beast
    return people(judged, lib) or any((beast(won(judged, f"animal_{n}")) or {}).get("physique") for n in (1, 2, 3))


def people(judged: dict, lib: dict) -> bool: return any(lib["groups"].get(g[0], {}).get("wears") for g in groups_of(judged) if g)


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
    said = {"it_is_there_to": "purpose", "people_should_feel": "feeling", "nobody_should_forget": "feature", "people_must_believe": "believable", "how_it_stands": "stands", "how_it_moves": "moves", "how_it_notices_the_world": "senses", "how_big_it_is": "size", "how_heavily_it_is_built": "weight", "its_body": "body"}
    out = {name: text(judged, key) for name, key in said.items()}; who = [label(k) for k in animals(judged)]
    if who and kind_of(judged) in {REAL, MIXTURE}: out["it_is_made_from"] = who
    return {k: v for k, v in out.items() if v}


def label(animal: str) -> str:
    from .crosses import animals as known
    return next((g["names"][animal] for g in L.load()["groups"].values() if animal in g.get("names", {})), None) or known().get(animal) or animal.replace("_", " ").capitalize()


def the(animal: str) -> str:
    name = label(animal).lower(); return name if name.startswith(("a ", "an ")) else f"the {name}"


# --- making questions ----------------------------------------------------------------------------------------------

def q(level: int, ask: str, options: dict[str, str], region: str | None = None, ways=(), about: dict[str, str] | None = None) -> dict:
    """One question. `ways` are further wordings of it, `about` is what Jev reads about an option besides its text."""
    return {"level": level, "region": region, "ask": ask, "options": options, **({"ways": list(ways)} if ways else {}), **({"about": about} if about else {})}


def reminds(rows: dict, options) -> dict[str, str]:
    """What the entries on offer make people think of, in the words of the library."""
    return {k: "It makes people think of " + ", ".join(rows[k]["suggests"]) for k in options if (rows.get(k) or {}).get("suggests")}


def yes_no(level: int, ask: str, yes: str, no: str, region: str | None = None) -> dict: return q(level, ask, {YES: yes, NO: no}, region)


def listed(level: int, rows, lib: dict) -> dict: return {key: q(level, ask, L.texts(file, lib=lib), ways=WAYS.get(key, ())) for key, file, ask in rows if file in lib}


MOOD = "Do the words of `description` themselves say what the animal feels or does with its face right now? If so, which face does it make?"


def makes_a_face(level: int, lib: dict, animal: bool = False) -> dict: return {"expression": q(level, MOOD if animal else FACE, {**L.texts("expressions", lib=lib), NONE: "The words say nothing about it: the calm face that its kind has by nature" if animal else "None: only the face that its kind has by nature"})} if "expressions" in lib else {}


def numbers(description: str) -> list[tuple[str, int]]:
    """The numbers in the words. What they count is for Jev to say."""
    description = machines.unnamed(description); found = [(w, int(w) if w.isdigit() else NUMBERS[w]) for w in re.findall(r"\d+|[a-z]+", description.lower()) if w.isdigit() and int(w) <= 100 or w in NUMBERS]
    return list(dict.fromkeys(found))[:4]


def first(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 1: what is asked for, what it is about, and which parts the words speak of."""
    ask = {"kind": q(1, "Somebody reads `description` and draws the one it speaks of. What must the drawing show?", KIND, ways=WAYS["kind"]), "tells": yes_no(1, "Does `description` tell something about the creature that nobody can see on its body: a trouble, a wish, a fear, a job, a habit or a story?", "Yes: it tells such a thing", "No: it only says what it is, what it looks like or where it is")}; groups = L.texts("groups", lib=lib)
    ask["riddle"] = yes_no(1, "Does one have to know a story, an event, a famous name, a book, a saying or a symbol to tell which animal, person or being `description` speaks of?", "Yes: it is a certain one that people know, and the words do not say which kind of animal or person it is", "No: the words say which kind of animal, person or thing it is, or they mean no certain one")
    ask["who"] = q(1, "`description` is a riddle about one creature that people know from history, science, a fable, a film, a book, a saying or a symbol. Who is it? Not somebody it beats, meets, serves, frightens or belongs to.", {**L.texts("meant", lib=lib), NONE: "Nobody that people know, or no creature at all"}, ways=WAYS["who"])
    nobody = "None: it is no animal and no person. Also when one is only met, hunted, eaten, feared or guarded by it"
    for i, nth in enumerate(ANIMALS, 1):
        ask[f"group_{i}"] = q(1, "To which kind belongs the first animal or person that `description` names? A trunk, a beak or a shell names none. Only when no animal and no person is named, as in a riddle: which kind is meant?" if i == 1 else f"Which kind is the {nth} animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one? \"Fox tail\" names a fox.", {NONE: nobody if i == 1 else f"There is no {nth} one. Also when another one is only met, owned, ridden, hunted, eaten or feared, and when only a part is mentioned, such as wings or horns, and not whose it is", **groups})
    ask |= listed(1, ESSENCE, lib)
    for p, row in lib["parts"].items():
        ask[f"speaks_{p}"] = q(1, f"Does `description` itself say anything about the creature's {row.get('mentions') or row['looks']}?", {UNSAID: "No: these words do not mention this part", YES: f"Yes: {row.get('given') or 'that it has this part, or what it is like'}", NO: f"Yes: {row.get('lacks') or 'that it does not have this part'}"}, p)
    ask["flies"] = q(1, "Does `description` itself say that the creature is flying, or can fly?", {UNSAID: "No: these words do not say so, even when its kind can fly by nature", YES: "Yes: it flies, hovers, soars or is up in the air"})
    counted = {p: row["looks"].capitalize() for p, row in lib["parts"].items() if row["counted"]}
    for n, (word, _) in enumerate(numbers(judged["description"]), 1): ask[f"number_{n}"] = q(1, f"What does \"{word}\" count in `description`?", {**counted, NONE: "Something else, or nothing"})
    return {}, ask


def details(part: str, lib: dict, level: int = 2, word: str = "description", said_number: bool = False, lenders: int = 0, animal: bool = False) -> dict:
    """What the words say about one part. The first option always means that they do not say it."""
    row = lib["parts"][part]; name = row["looks"]; region = row["region"]; quiet = lambda what: {UNSAID: f"`{word}` does not say {what}"}; hairy = ", or only to its hair, beard, moustache, eyes, ears or nose" if part == "head" else ""          # a pink mohawk is no pink face
    ask = {f"colour_{part}": q(level, f"Which colour does `{word}` give to the creature's {name}{', or to the socks or shoes on them' if part == 'feet' else ''}?", {**(quiet("which colour") if part == "clothes" else {UNSAID: f"`{word}` does not say which colour, or it gives a colour only to {"other " if part == "feet" else ""}clothes or to a thing that the creature wears or holds{hairy}"}), **({BY_NAME: row["by_name"]} if animal and row.get("by_name") else {}), **L.texts("colours", lib=lib)}, part)}
    if BY_NAME in ask[f"colour_{part}"]["options"]:
        ask["named_colour"] = q(level, f"Which colour is named in `{word}` for the creature, even if only inside the name of its kind?", {UNSAID: "No colour is named, or only one of clothes or of a thing", **L.texts("colours", lib=lib)}, part)
        ask[f"pattern_{part}"] = q(level, f"Which pattern does `{word}` itself give to the creature's coat?", {**quiet("which pattern, or it is the one its kind has by nature"), **L.texts("patterns", lib=lib)}, part)
        ask["pattern_colour"] = q(level, f"Which colour does `{word}` give to the creature's spots or stripes?", {UNSAID: f"`{word}` names no colour for spots or stripes", **L.texts("colours", lib=lib)}, part)
    if not row.get("measure"): return ask
    ask[f"made_{part}"] = q(level, f"What does `{word}` say the creature's {name} is made of, covered with or overgrown with?", {**quiet("what it is made of" + (", or it speaks only of hair, a beard or a moustache" if hairy else "")), **L.texts("skins", lib=lib), **{k: t for k, t in L.texts("growths", lib=lib).items() if lib["growths"][k]["build"]}}, part)
    ask[f"size_{part}"] = q(level, f"How {row['measure']} does `{word}` say the creature's {name} is?", {**quiet("how " + row["measure"]), **SIZES[row["measure"]]}, part)
    if row["counted"] and not said_number: ask[f"count_{part}"] = q(level, f"How many does `{word}` say the creature has of this part: {name}?", {**quiet("how many"), **COUNTS}, part)
    if lenders: ask[f"whose_{part}"] = q(level, f"Whose {name} does `{word}` give to the creature?", {**quiet("whose"), **{n: f"That of the {n} animal or person it names" for n in ANIMALS[:lenders]}}, part)
    if region: ask[f"kind_{region}"] = q(level, f"Which of these does `{word}` describe as the creature's {lib['regions'][region]['looks']}?" if not animal else f"Every animal and person has the {lib['regions'][region]['looks']} of its own kind. Does `{word}` say that this creature has another one instead, and which of these is it?", {**({UNSAID: f"Its own: `{word}` says nothing else, or only how it feels, what it does with it, or its colour, size, hair or age"} if animal else quiet("what it looks like, or it is none of these")), **{k: e["looks"] for k, e in L.attachable(region, lib=lib).items()}}, region)
    return ask


def apart(judged: dict, groups: list[str]) -> dict[int, list[str]]:
    """Two animals of a mixture, and the same kind for both although another one is likely as well: a centaur, "horse or person" twice. Then one of them is each."""
    if len(groups) != 2: return {}
    if groups[0] != groups[1]: return {i: [g for g in near(judged, f"group_{i}") if g != groups[2 - i]] for i in (1, 2)}          # and what one of them surely is, the other one is not
    other = {i: max(((p, g) for g, p in judged["answers"][f"group_{i}"].items() if g not in {groups[0], NONE}), default=(0, None)) for i in (1, 2)}; i = max(other, key=lambda i: other[i][0])
    return {i: [other[i][1]], 3 - i: [groups[0]]} if other[i][0] >= .25 else {}


def first_before(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 1 as creatures from before were asked it: another list of kinds, and "meant" in the place of "tells"."""
    state, ask = first(judged, lib); kind = q(1, "What does `description` ask for?", KIND_BEFORE); [ask.pop(k) for k in ("kind", "tells", "riddle", "who")]
    return state, {"kind": kind, "meant": yes_no(1, "Does `description` say itself that the creature is, or is partly, a real animal, a person or a being known from legends?", "Yes: it names or clearly means one", "No: it only says what the creature does, how it is or what it stands for"), **ask}


def second(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 2: which animals, what the words say about the parts they name, and how a being nobody has seen gets through its life."""
    kind, ask = kind_of(judged), {}; found = groups_of(judged) if kind in {REAL, MIXTURE} or sure(judged, "group_1") else []; groups = [g[0] for g in found]; known = lib["groups"]; counted = bool(numbers(judged["description"])); shared = apart(judged, groups) if kind == MIXTURE and len(named(judged, "group")) == 2 else {}
    for i, likely in enumerate(found, 1):
        members = solved(judged) or list(dict.fromkeys(m for g in shared.get(i) or likely if g in known for m in known[g]["members"])); nth = ANIMALS[i - 1]
        ask[f"animal_{i}"] = q(2, "Think of the story, the event, the experiment, the saying or the symbol that `description` speaks of. Which of these is it about?" if solved(judged) else f"Which of these is the {nth} animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it?", {**{m: label(m) for m in members}, **{m: text for g in shared.get(i) or likely for m, text in known.get(g, {}).get("others", {}).items() if m not in members and not solved(judged)}}, about=stories(members) if solved(judged) else None)
        if not solved(judged): ask[f"animal_{i}_same"] = yes_no(2, f"Is the {nth} animal or person of `description` really one of these: {', '.join(label(m).lower() for m in members)}?", "Yes, by this name or by a more general one", "No, it is another one")
    for p in touched(judged, lib): ask |= details(p, lib, said_number=counted, lenders=len(groups) if len(groups) > 1 else 0, animal=bool(groups))
    if kind == REAL: return {"creature": creature(judged, lib)}, {**ask, "stance": q(2, "Do the words of `description` themselves say how the creature holds itself up, other than its kind does by nature?", {UNSAID: "No: they do not say it, or it is the natural way of its kind", **L.ways("stands", lib=lib)}), **listed(2, CHARACTER, lib), **makes_a_face(2, lib, not story(judged)), **plain_size(2, lib, shaped(judged, lib)), **garment(2, people(judged, lib) or any(known.get(g, {}).get("others") for g in groups), judged, lib), **card(judged)}
    if kind == IDEA and drawn(judged) and "things" in lib:
        shapes = {b: lib["things"][row["thing"]]["looks"] for b, row in lib["bodies"].items() if row.get("thing")}
        return {"creature": creature(judged, lib)}, {**ask, "thing": q(2, "The thing in `description` comes to life. Which of these shapes is most like it, so that people see at once what it is?", {**shapes, **({} if surely_a_thing(judged) else {LIVING: "None of these: no thing stands for it, only a living body can show it"})}, ways=WAYS["thing"]), "stands": q(2, "If `description` were a living body, how would it hold itself up?", L.ways("stands", lib=lib)), **listed(2, MASS, lib)}
    if kind == MIXTURE: return {}, {**ask, "rest": rest(len(groups)), "stands": q(2, "How does the creature in `description` hold itself up?", L.ways("stands", lib=lib))}
    return {"creature": creature(judged, lib)}, {**ask, "stands": q(2, "How should `creature` hold itself up, to do what it is there for?", L.ways("stands", lib=lib), ways=WAYS["stands"]), "moves": q(2, "How should `creature` get from place to place?", L.ways("moves", lib=lib)), **listed(2, MASS, lib), "senses": q(2, "How should `creature` notice what happens around it?", L.ways("senses", lib=lib))}


def rest(n: int) -> dict:
    """An animal that only lends a part, or two animals in one body? The answer says who has everything the words do not name."""
    return q(2, "Does one animal or person of `description` have the whole body, except for single parts that come from another one?", {NONE: "No: they are mixed, crossed or half and half, or no part is named", **{nth: f"Yes: the body is that of the {nth} one, and the words name what comes from another" for nth in ANIMALS[:n]}})


def whole(judged: dict) -> str | None:
    """The one animal that has everything the words do not name: when that is clear, and each of the others gives a part by the words."""
    own = won(judged, "rest"); lends = {won(judged, k) for k, q_ in judged["asked"].items() if k.startswith("whose_") and q_["level"] == 2}
    return own if own not in {None, NONE} and sure(judged, "rest") and {n for n, _ in zip(ANIMALS, named(judged, "animal"))} - {own} <= lends else None


def told_in_tales(judged: dict) -> bool:
    """The hound of the underworld is a dog, and still no dog: what tales give to it is always asked."""
    return drawn(judged) == LEGEND and kind_of(judged) == REAL


def lacking(judged: dict, lib: dict) -> dict:
    """What the animal that was meant has, and the measured one that stands in for it has not: wings, a horn, a rounder body. Only what the stand-in really lacks is offered."""
    out = {}
    for n, a in enumerate(named(judged, "animal"), 1):
        if beast(a): continue                                        # what tales give to it, it has
        if won(judged, f"animal_{n}_same") == NO or told_in_tales(judged):
            who = "the animal in `description`" if n == 1 and kind_of(judged) == REAL else f"the {ANIMALS[n - 1]} animal or being that `description` names"
            out[f"lacks_{n}"] = q(3, f"What does {who} have that a {label(a).lower()} does not have?", {**{k: e["looks"] for k, e in (lib.get("traits") or {}).items() if not (e["part"] and has(a, e["part"]))}, "none": "Nothing of these"})
    return out


def real_looks(judged: dict, lib: dict) -> dict:
    """An animal that was never measured stands on the body of the closest one. What it really looks like, Jev knows. What the words say about it is not asked again."""
    famous = {"colour_coat": q(3, "Which colour does everybody know the one in `description` for, or does its name tell, though others of its kind have another? `it_is` says which kind it is, and what such ones are known for in stories.", {UNSAID: "None: it looks like the others of its kind, or nobody knows its colour", **L.texts("colours", lib=lib)}, "coat")} if solved(judged) and (it := won(judged, "animal_1")) and "colour_coat" not in judged["asked"] or solved(judged) and judged["asked"].get("colour_coat", {}).get("level") == 3 else {}
    return famous | other_looks(judged, lib)


def metal(judged: dict) -> dict:
    """"Half robot, half wolf": an animal whose words also say robot. Which of its parts are the machine is a judgment."""
    if not machines.mentions_robot(judged.get("description")) or thing_of(judged): return {}
    return {"machine_parts": q(3, "`description` speaks of a robot or a machine and of an animal in one body. Which parts of the creature are the machine? Where `description` names them, take those. Where it says half or a mixture, choose so that one sees at once that it is both.", {k: t for k, (t, _) in machines.METAL.items()})}


def other_looks(judged: dict, lib: dict) -> dict:
    """What is asked about the looks of an animal that was never measured."""
    if won(judged, "animal_1_same") != NO: return lacking(judged, lib) if told_in_tales(judged) and not people(judged, lib) else {}
    traits = lacking(judged, lib)
    if drawn(judged) and people(judged, lib): return traits if drawn(judged) == LEGEND else {}          # a person is no animal that was never measured: nobody has the fur of another kind of person
    said = {"colour": won(judged, "colour_coat"), "skin": won(judged, "made_coat")}; return {**{k: v for k, v in listed(3, REAL_LOOKS, lib).items() if said.get(k) in {None, UNSAID, BY_NAME}}, **traits}


def third(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 3: the body and what each part of it is there for. In a mixture: whose part it is, and what it is like."""
    kind = kind_of(judged); state = {"creature": creature(judged, lib)}
    if kind == REAL: it = won(judged, "animal_1") if solved(judged) else None; return {"it_is": f"{label(it)}. {stories([it]).get(it, '')}".strip()} if it else {}, {**real_looks(judged, lib), **metal(judged)}
    if kind == MIXTURE and whole(judged): return state, {**metal(judged), **lacking(judged, lib), **listed(3, CHARACTER, lib), **makes_a_face(3, lib), **plain_size(3, lib, shaped(judged, lib)), **garment(3, people(judged, lib), judged, lib), **card(judged)}
    if kind == MIXTURE:
        who = animals(judged); ask = {"joined": q(3, "How are the animals or people in `description` joined into one body?", JOINED)}; done = {p for p in lib["parts"] if won(judged, f"whose_{p}") not in {None, UNSAID}}
        done |= {lib["parts"][p]["with"] for p in done if lib["parts"][p].get("with")}                      # whose hooves it has is said: then the legs are settled too
        for i, a in enumerate(who, 1): ask[f"known_{i}"] = q(3, f"Which part shows people at once that the creature in `description` is partly {the(a)}?", {p: f"Its {row['looks']}" for p, row in lib["parts"].items() if has(a, p)})
        for p, row in lib["parts"].items():
            lend = [a for a in who if has(a, p)]; can_miss = row.get("mixed") == "possible"                 # what a mixture has from one or the other; the rest comes with these parts
            if not row.get("mixed") or p in done or won(judged, f"speaks_{p}") == NO or not lend or len(lend) == 1 and not can_miss: continue
            ask[f"whose_{p}"] = q(3, f"Whose {row['looks']} should the creature in `description` have?", {**{a: f"That of {the(a)}" for a in lend}, **({L.WITHOUT: "Nobody's: it has none"} if can_miss else {})}, p)
        return state, {**ask, **metal(judged), **lacking(judged, lib), **listed(3, CHARACTER, lib), **makes_a_face(3, lib), **plain_size(3, lib, shaped(judged, lib)), **garment(3, people(judged, lib), judged, lib), **card(judged)}
    if thing := thing_of(judged): return state, {**lively(judged, lib, thing), **listed(3, CHARACTER, lib), **makes_a_face(3, lib), **card(judged)}
    could = standing(judged, lib); ask = {"body": q(3, "Which of these bodies suits `creature` best?", could, ways=WAYS["body"], about=reminds(lib["bodies"], could))}
    for r, row in L.regions(lib=lib).items():
        jobs = {j: t for b in could if r in lib["bodies"][b]["has"] for j, t in L.jobs(r, lib["bodies"][b], lib).items()}
        if r in settled(judged, lib) or not jobs: continue
        ask[f"job_{r}"] = q(3, f"What should the {row['called']} of `creature` be able to do, above all?", {**jobs, **({L.WITHOUT: row["without"]} if row.get("without") else {})}, r)
    return state, ask


def surely_a_thing(judged: dict) -> bool:
    """A rusty bicycle became a bird, because no shape was quite a bicycle. What is surely a thing gets the closest shape, and the note says so."""
    return drawn(judged) == THING and ("kind" in (judged.get("instead") or {}) or judged["answers"]["kind"].get(THING, 0) >= SURE_KIN)


def thing_of(judged: dict) -> str | None:
    """The thing an idea comes to life as, if Jev thought of one."""
    thing = won(judged, "thing"); return None if thing in {None, LIVING} else thing


THING_LOOKS = {"skin": "What is the thing in `description` itself made of, so that people know it at once? Not the animals or people that are in it or that lend it a part.", "colour": "Which colour has most of the thing in `description`, or which one do people think of with it?", "second_colour": "Which second colour belongs to the thing in `description`?",
               "pattern": "Which pattern is on the thing in `description`?"}
# A feeling or a thought is made of nothing. Asked what it is made of, Jev says "glowing light, as if it had no body", every time. So what is asked for is the thing it is shown as.
SHOWN_AS = {"skin": "`description` is shown as one thing with a face: \"{looks}\". What is such a thing made of in a home or in the street, so that people know at once what it is?", "colour": "`description` is shown as one thing with a face: \"{looks}\". Which colour should it have, so that people feel what `description` is about?",
            "second_colour": "`description` is shown as one thing with a face: \"{looks}\". Which second colour should it have, one that people remember?", "pattern": "`description` is shown as one thing with a face: \"{looks}\". Which pattern suits it best?"}


def lively(judged: dict, lib: dict, thing: str) -> dict:
    """A thing that came to life is known by its shape and by what it is made of. It keeps its own plain limbs: a wing or a shell on it says nothing, and hides what it is.
    What makes people smile is its face, what it carries, and the one thing that gives its story away."""
    looks = SHOWN_AS if drawn(judged) == IDEA else THING_LOOKS
    said = {"colour": won(judged, "colour_coat"), "skin": won(judged, "made_coat"), "pattern": won(judged, "pattern_coat")}; ask = {"body": q(3, "Which body does it have?", {thing: lib["bodies"][thing]["looks"]})}; plain = machines.of(thing, lib)
    if plain: ask |= machines.questions(3, q, lib)          # what covers it, how it is built and what grows on it: for a machine these are questions of its own
    return {**ask, **{k: {**row, "ask": (machines.PAINT.get(k) if plain else None) or looks[k].format(looks=lib["bodies"][thing]["looks"]), "ways": []} if k in THING_LOOKS else row for k, row in listed(3, SURFACE, lib).items() if said.get(k) in {None, UNSAID, BY_NAME} and k not in judged["answers"] and not (plain and k in {"skin", "pattern", "growth", "weight"})}}


def ranked(judged: dict, key: str) -> list[str]:
    """Every answer, the likeliest first. One that was tapped comes before all of them."""
    row = judged["answers"].get(key) or {}; own = (judged.get("instead") or {}).get(key); return sorted(row, key=lambda k: (k != own, -row[k], k))


def standing(judged: dict, lib: dict) -> dict[str, str]:
    """The bodies on offer: those that stand the chosen way, then those of the next ways, until there is something to choose from."""
    ways = set(near(judged, "stands"))
    for way in dict.fromkeys([*ranked(judged, "stands"), *judged["asked"]["stands"]["options"]]):
        if len(L.bodies(ways, lib)) >= OFFER + len(lib.get("things") or {}): break
        ways.add(way)
    return L.bodies(ways, lib)


def doing(region: str, own: dict, judged: dict, lib: dict) -> dict[str, str]:
    """The shapes on offer for a part: those that do its job, then those that do the next best jobs, until there is something to choose from."""
    fit = L.shapes(region, own, lib); grows = L.attachable(region, own, lib); wanted = set(near(judged, f"job_{region}")); does = lambda: {k: t for k, t in fit.items() if k == L.OWN or wanted & set((grows.get(k) or {}).get("good_for", ()))}
    for job in dict.fromkeys([*ranked(judged, f"job_{region}"), *judged["asked"][f"job_{region}"]["options"]]):
        if len(does()) >= (MANY if lib["regions"][region].get("main") else OFFER): break
        wanted.add(job)
    return does() if len(does()) > 1 else {k: t for k, t in fit.items() if k != L.WITHOUT}


def fourth(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 4: the shapes for the best body and for the second best, what covers the body, and what the creature is like."""
    if kind_of(judged) in {REAL, MIXTURE} or thing_of(judged): return {}, {}
    ask, bodies = {}, [b for b in ranked(judged, "body") if b in lib["bodies"]][:2]
    for name, key in zip(SHAPES, bodies):
        own = lib["bodies"][key]; if_so = "" if name == SHAPES[0] else f"Suppose `creature` had this body: \"{own['looks']}\". "
        for r, row in L.regions(own, lib).items():
            job = won(judged, f"job_{r}")
            if r in settled(judged, lib) or job in {None, L.WITHOUT}: continue
            offer = doing(r, own, judged, lib)
            if len(offer) > 1: ask[f"{name}_{r}"] = q(4, f"{if_so}The {row['called']} of `creature` should above all {job}. Which of these does that best and suits `creature`?", offer, r, [if_so + w.format(called=row["called"]) for w in WAYS["shape"][:2 if name == SHAPES[0] else 1]] if row.get("main") else (), reminds(lib[row["file"]], offer))
    said = {"colour": won(judged, "colour_coat"), "skin": won(judged, "made_coat")}
    ask |= {k: v for k, v in listed(4, (*SURFACE, *CHARACTER), lib).items() if said.get(k) in {None, UNSAID, BY_NAME} and k not in judged["answers"]}
    if won(judged, "pattern_coat") not in {None, UNSAID}: ask.pop("pattern", None)
    if any(machines.of(b, lib) for b in bodies): ask |= machines.questions(4, q, lib)
    if kind_of(judged) == ROLE and won(judged, "speaks_clothes") in {None, UNSAID}: ask["dressed"] = yes_no(4, "How would an artist draw `creature`, so that people see at once who it is?", "Dressed, the way one expects of somebody in its role", "Without clothes: only its own skin, fur or shell")
    return {"creature": creature(judged, lib)}, {**ask, **makes_a_face(4, lib), **garment(4, kind_of(judged) == ROLE or any(lib["bodies"][b].get("wears") for b in bodies), judged, lib), **card(judged, things=False)}


# --- three designs -------------------------------------------------------------------------------------------------

SHAPES = ("shape", "other")                             # shape_head: for the best body; other_head: for the second best
OUTSIDE = {"skin": "What covers it", "colour": "Its main colour", "pattern": "Its pattern"}


def designs(judged: dict, lib: dict) -> dict[str, dict[str, str]]:
    """Up to three complete creatures from Jev's own probabilities: {design: {id of a question: option}}.
    one: the best of everything. two: the second best body with the parts that were best on it. three: the best body with the strongest runners-up that go together."""
    asked = judged["asked"]; bodies = [b for b in ranked(judged, "body") if b in lib["bodies"]][:2]; outside = {k: won(judged, k) for k in OUTSIDE if k in judged["answers"]}
    if not bodies: return {}
    parts = lambda name: {k: won(judged, k) for r in lib["regions"] if (k := f"{name}_{r}") in judged["answers"]}
    out = {"one": {"body": bodies[0], **parts(SHAPES[0]), **outside}}
    if len(bodies) > 1 and any(row["level"] == 4 and k.startswith(SHAPES[1] + "_") for k, row in asked.items()): out["two"] = {"body": bodies[1], **parts(SHAPES[1]), **outside}
    entry = lambda k, o: (lib[lib["regions"][asked[k]["region"]]["file"]] if asked[k]["region"] else lib[k + "s"]).get(o) or {}
    taken, idea = {}, set(); rest = {k: [o for o in ranked(judged, k)[1:4] if judged["answers"][k][o] >= .02] for k in out["one"] if k != "body"}
    for k in sorted((k for k in rest if rest[k]), key=lambda k: (-judged["answers"][k][rest[k][0]], k)):
        taken[k] = max(rest[k], key=lambda o: (judged["answers"][k][o] * (1 + len(idea & set(entry(k, o).get("suggests") or ()))), o)); idea |= set(entry(k, taken[k]).get("suggests") or ())
    if any(k.startswith(SHAPES[0]) for k in taken): out["three"] = {**out["one"], **taken}
    return out


def told(design: dict, judged: dict, lib: dict, but: str | None = None, short: bool | None = None) -> str:
    """A design in plain words, all of them from the library. short: only its body and its first part, which is what the tree shows; False: only the rest."""
    said = [f"Its body: {lib['bodies'][design['body']]['looks']}"]
    for k, o in design.items():
        if k == "body" or k == but or not (words := judged["asked"][k]["options"].get(o)): continue
        said.append(f"{OUTSIDE[k] if k in OUTSIDE else 'Its ' + lib['regions'][judged['asked'][k]['region']]['called']}: {words[0].lower() + words[1:]}")
    return ". ".join(t.rstrip(".") for t in (said if short is None else said[:2] if short else said[2:])) + "."


def weighed(judged: dict) -> dict[str, float]:
    """How good each design is: it fits the words, it is surprising and still right, and nothing in it goes against the rest."""
    a = judged["answers"]; return {k: round(p + SURPRISE * (a.get("surprise") or {}).get(k, 0) - AGAINST * (1 - (a.get(f"against_{k}") or {}).get(NONE, 1 if f"against_{k}" not in a else 0)), 4) for k, p in (a.get("design") or {}).items()}


def design_of(judged: dict) -> str | None:
    """The design that is built. One that was tapped counts, whatever was judged."""
    if own := (judged.get("instead") or {}).get("design"): return own
    marks = weighed(judged); return max(sorted(marks), key=lambda k: (marks[k], k == won(judged, "design"))) if marks else None


def clash(judged: dict) -> str | None:
    """The one part of the chosen design that goes against the rest, if Jev said there is one."""
    k = design_of(judged); part = won(judged, f"against_{k}") if k else None; return None if part in {None, NONE} else part


def chosen(judged: dict, lib: dict) -> dict[str, str]:
    """{id of a question: option} for the design that is built, with the part that was chosen once more. Empty for creatures from before there were designs."""
    k = design_of(judged); picks = dict(designs(judged, lib).get(k) or {}) if k else {}; tapped = judged.get("instead") or {}
    if "body" in tapped and picks.get("body") != tapped["body"]: picks = designs(judged, lib)["one"]
    if (part := clash(judged)) in picks and (new := won(judged, f"again_{part}")): picks[part] = new
    for k, o in tapped.items():                         # a shape tapped for the other body sits on this one now
        name, _, part = k.partition("_")
        if name in SHAPES and picks: picks = {**{x: v for x, v in picks.items() if x not in {f"{n}_{part}" for n in SHAPES}}, k: o}
        elif k in picks: picks[k] = o
    return picks


def fifth(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 5: three complete designs side by side. Which one is it, which one surprises, and does a part of one of them go against the rest?"""
    if kind_of(judged) in {REAL, MIXTURE} or thing_of(judged): return {}, {}
    made = designs(judged, lib); words = {k: told(d, judged, lib) for k, d in made.items()}; ask = {}
    brief, rest_ = ({k: told(d, judged, lib, short=x) for k, d in made.items()} for x in (True, False))
    if made: ask["design"] = q(5, "Which of these creatures comes closest to `description`, does what it is there for and makes people feel what they should?", brief, ways=WAYS["design"], about=rest_)
    if len(made) > 1:
        ask["surprise"] = q(5, "Which of these creatures is the most surprising one and still right for `description`?", brief, ways=WAYS["surprise"], about=rest_)
        for k, d in made.items():
            ask[f"against_{k}"] = q(5, f"Look at `design_{k}`. Does one part of it go against what `description` is about, what it is there for or what people should feel?", {NONE: "No: everything goes together", **{p: f"Yes, {(OUTSIDE[p] if p in OUTSIDE else 'its ' + lib['regions'][judged['asked'][p]['region']]['called']).lower()}: {judged['asked'][p]['options'][o]}" for p, o in d.items() if p != "body"}})
    if place := text(judged, "habitat"): ask["habitat_fits"] = yes_no(5, f"Does `creature` really belong in this place: \"{place}\"?", "Yes", "No, it belongs somewhere else")
    return {"creature": finished(judged, lib), **{f"design_{k}": t for k, t in words.items()}}, {**ask, **worn(5, judged)}          # here, where there is room: round 4 is full


def finished(judged: dict, lib: dict) -> dict:
    """What the creature is like, without its body and its parts."""
    seen = {"its_size": "size", "its_age": "age", "its_temper": "temper", "where_it_lives": "habitat"}
    return {**{k: v for k, v in creature(judged, lib).items() if k != "its_body"}, **{name: t for name, key in seen.items() if (t := text(judged, key))}}


def sixth(judged: dict, lib: dict) -> tuple[dict, dict]:
    """Round 6: only when a part of the chosen design goes against the rest. It is chosen once more, now that everything else is known."""
    if not (part := clash(judged)) or kind_of(judged) in {REAL, MIXTURE}: return {}, {}
    design = designs(judged, lib)[design_of(judged)]; row = judged["asked"][part]; name = OUTSIDE.get(part) or f"Its {lib['regions'][row['region']]['called']}"; rows = lib[lib["regions"][row["region"]]["file"]] if row["region"] else {}
    ask = f"One thing about `creature` did not go with the rest: {name[0].lower() + name[1:]}. Which of these goes best with everything else about it?"
    return {"creature": {**finished(judged, lib), "what_it_looks_like": told(design, judged, lib, part)}}, {f"again_{part}": q(6, ask, row["options"], row["region"], about=reminds(rows, row["options"]))}


TITLES = {1: "What is asked for", 2: "How it lives", 3: "Its body, and what each part is for", 4: "Shapes, surface and character", 5: "Three complete designs", 6: "Does it hold together?"}
ROUNDS = {1: first, 2: second, 3: third, 4: fourth, 5: fifth, 6: sixth}


def has(animal: str, part: str) -> bool:
    """Whether this animal has such a part at all. A fact about the animal, not a judgment."""
    from .special import can_lend
    return part in can_lend(stand_in(animal))


def plain_size(level: int, lib: dict, person: bool = False) -> dict:
    """A known animal has its own size. Only words that say so change it. A person has a whole build of its own (backend/people.py)."""
    if person: return {k: q(level, ask, options) for k, (ask, options) in folk.questions().items()}
    return {"usual_size": q(level, "Does `description` say how big the creature is as a whole, against others of its kind?", {UNSAID: "No", "small": "Smaller than usual", "large": "Bigger than usual", "very_large": "Many times bigger than usual"}), "usual_weight": q(level, "Does `description` say how heavily the creature is built, against others of its kind?", {UNSAID: "No", "small": "Thinner than usual", "large": "Heavier or stronger than usual"})}


def garment(level: int, wears: bool, judged: dict, lib: dict) -> dict:
    """Whoever has the body of a person wears clothes: that is a rule. Which colour they have is Jev's to say, unless the words said it."""
    if not (wears or won(judged, "speaks_clothes") == YES): return {}
    # Legs that the words name are to be seen: no garment that covers them. When what nobody should forget is on the coat, the clothes are chosen with that in mind, and one outfit that leaves it to be seen is offered.
    coat = (lib["features"].get(won(judged, "feature")) or {}).get("on_the_coat"); rows = lib["garments"]; legs = YES in {won(judged, "speaks_legs"), won(judged, "speaks_feet")}
    fit = {k: v for k, v in L.texts("garments", lib=lib).items() if (coat or legs or not rows[k].get("only")) and not (legs and rows[k].get("hides") == "legs")}
    ask = {"outfit": q(level, "If `creature` wears clothes, which clothes would it wear, thinking of what `description` says it is and does?" + (f" What nobody should forget about it is {coat}, so the clothes should leave that to be seen." if coat else ""), fit),
           "outfit_stuff": q(level, "If `creature` wears clothes, what are they made of, thinking of what `description` says it is and does?", dict(STUFFS))}
    if wears and won(judged, "colour_clothes") in {None, UNSAID}: ask["garment"] = q(level, "Which colour should the clothes of `creature` have, thinking of what it does and where it lives?", {**({ANY: "Any colour would do: `description` tells of no work, place or custom that has a colour of its own"} if people(judged, lib) else {}), **L.texts("colours", lib=lib)})          # then the person's own number chooses
    return ask


def card(judged: dict, things: bool = True) -> dict:
    """Its name and its card. The names are drawn by code from the library; which one fits is Jev's to say. A rating is one of five steps, not a measurement."""
    from .card import RATINGS, names
    level = max((row["level"] for row in judged["asked"].values()), default=0) + 1
    return {**(worn(level, judged) if things else {}), **locks(level, judged), "name": q(level, "Which of these names fits `creature` best?", {n: n for n in names(judged["description"])}), **{f"rate_{k}": q(level, ask.replace("the creature in `description`", "`creature`"), {str(i): t for i, t in enumerate(steps)}) for k, (_, ask, steps) in RATINGS.items()}}


def locks(level: int, judged: dict) -> dict:
    """Hair, beard and their colour. Asked of whoever may end up with a human head; code gives them to no other."""
    lib = L.load()
    if not (people(judged, lib) or kind_of(judged) == ROLE or any(row.get("wears") for key, row in lib["bodies"].items() if won(judged, "body") == key)): return {}
    lead_in = "If `creature` has a human head, "
    return {"hair": q(level, lead_in + "how is its hair, going by what `description` says it is and does?", {"none": "No hair: a bare head", **hair_styles("hair", lib)}),
            "beard": q(level, lead_in + "does it have a beard?", {"none": "No beard", **hair_styles("beard", lib)}),
            "hair_colour": q(level, lead_in + "which colour is its hair?", HAIR_WORDS), **({} if "flesh" in judged["asked"] else plain_size(level, lib, True))}


def can_be_made(word: str) -> bool:
    """Whether the library or a measured animal is called by this word, in the singular or the plural."""
    from .species import library
    forms = {word, word.removesuffix("s"), word.removesuffix("es"), re.sub("ies$", "y", word), re.sub("y$", "ies", word)}
    return bool(forms & L.vocabulary()) or any(name.lower().split()[-1] in forms for k, a in library().items() for name in (a["name"], k.replace("_", " ")))


def worn(level: int, judged: dict) -> dict:
    """Whether a thing worn or held tells who this is, which, and in which colour. Each place is judged by itself, and whatever beats "nothing" is put on."""
    out, description, machine = {}, machines.unnamed(judged["description"]), machines.of(thing_of(judged)); built = f" It is a machine. These can be built into it, and are then neither worn nor missing: {machines.built_in()}." if machine else ""
    for place, (_, do) in PLACES.items():
        out[f"worn_{place}"] = q(level, f"What does `creature` {do}? What `description` names counts first. Otherwise, is there something that those like it really use nearly every day for what `description` says they are or do, and that is hardly ever seen on others?{' What is built into the machine itself, such as an aerial, horns, a key, a rocket or a sign, is not worn.' if machine else ''}",
                                 {NOTHING: "Nothing: `description` names nothing of this kind, and those like it have nothing there or something else each time", **choices(place)})
        out[f"names_{place}"] = yes_no(level, f"Does `description` itself say that the creature has something to {do}?", f"Yes: `description` names such a thing, whatever kind it is", "No: `description` names nothing of the kind")
    itself = str(L.load()["bodies"][thing]["thing"]).split("_") if (thing := thing_of(judged)) else []          # what it is, it does not carry
    words = list(dict.fromkeys(w for w in re.findall(r"[^\W\d_][\w'’-]*", description.lower()) if 2 < len(w) <= 40 and not can_be_made(w) and not machines.MACHINES.fullmatch(w) and w not in itself))[:24]          # longer ones are no names of things: whole sentences in Chinese or Japanese, which have no spaces, or a key held down
    carried = {w for k, name in everything_worn().items() for w in re.findall(r"[a-z]+", f"{k} {name}".lower())} & set(re.findall(r"[a-z]{3,}", description.lower()))
    if words or carried and any(won(judged, f"speaks_{p}") in {YES, NO} for p in L.load()["parts"]):             # what the words ask for and nobody here can build is said, not passed over
        out["beyond"] = q(level, f"The creature in `description` can get all parts of animals and people, any colour and material, clothes, plants, ice, fire, light, and: {shelf_of_things()}. Which word of `description` names an object that an artist would have to draw on the creature or in its hands, and that is not among these?{built}",
                          {NOTHING: "None: everything it should have can be made, or the words only tell what it is, does, feels, likes or where it lives", **{w: f'"{w}"' for w in words}})
        out["on_it"] = yes_no(level, "Does `description` itself say that an object is on the creature: that it wears it, holds it, carries it, plays or uses it, rides on it, or has it in place of a part of its body?",
                              "Yes: the object is on the creature, as in a robe, a lamp in its hand, or keys for teeth", "No: `description` names no object, or only one that it wants, waits for, makes, takes, guards, sees, uses at its work, or is")
        out["closest"] = q(level, "If `description` gives the creature an object that is not in this list, which thing of the list is most like that object and used for the same, so that people would still see what is meant?",
                           {NOTHING: "Nothing in this list is like it", **{k: name.capitalize() for k, name in everything_worn().items()}})
        if parts := [p for p in L.load()["parts"] if won(judged, f"speaks_{p}") in {YES, NO}]:
            out["in_place"] = q(level, "Is there an object in `description` that takes the place of a part of the creature's body? Of which part?", {NOTHING: "No: no object stands in place of a part", **{p: f"In place of its {L.load()['parts'][p]['looks']}" for p in parts}})
    if story(judged) or kind_of(judged) in {IDEA, BEING}:        # a wolf who wants to be taken seriously looks like any wolf, until it wears a tie
        out["clue"] = q(level, "`description` tells of a trouble, a wish, a job or a habit that nobody can see on the creature's body. A cartoonist who may not write a word adds one single thing to the creature, so that people guess it and smile. Which thing helps most?",
                        {NOTHING: "Nothing of this helps: the body and the face say it already", **{k: f"{name.capitalize()}: makes people think of {stands_for(k)}" for k, name in everything_worn().items()}})          # by its bare name a fishing rod was as good as anything
    for place, what in TINTED.items():
        out[f"tint_{place}"] = q(level, f"If `creature` had a {what}, which colour would it be?", {"usual": "The usual colour of such a thing", **L.texts("colours")})
    return out


def ask(level: int, judged: dict, lib: dict | None = None) -> tuple[dict, dict]:
    """The state and the questions of one round. A question with a single possible answer is not among them: see settle()."""
    state, asked = ROUNDS[level](judged, lib or L.load())
    return {"description": machines.unnamed(judged["description"]), **{k: v for k, v in state.items() if v}}, {k: row for k, row in asked.items() if len(row["options"]) > 1}


def settle(level: int, judged: dict, lib: dict | None = None) -> dict:
    """The questions of a round that have only one possible answer. Nobody is asked: the answer is written down, marked as a rule of the code."""
    only = {k: {**bare(row), "only": True} for k, row in ROUNDS[level](judged, lib or L.load())[1].items() if len(row["options"]) == 1}
    return {**judged, "answers": {**judged["answers"], **{k: {o: 1.0 for o in row["options"]} for k, row in only.items()}}, "asked": {**judged["asked"], **only}} if only else judged


def trusted(judged: dict, lib: dict | None = None) -> dict:
    """Saved answers that came back from a browser, with every question written anew from our own library. What is sent to Jev again is then our words only:
    a question or an option that we would not ask is left out, whatever its text says."""
    lib = lib or L.load(); out = begin(judged["description"]); out["instead"] = {}; saved = judged.get("asked") or {}
    for level in ROUNDS:
        if not any(k in saved and saved[k].get("level") == level for k in saved): continue
        before = level == 1 and "kind" in saved and ANIMAL not in (saved["kind"].get("options") or {})
        current = {**out, "_path": saved_path(judged)} if level == 2 else out
        for k, row in (first_before if before else ROUNDS[level])(current, lib)[1].items():
            if k not in saved or not (odds := {o: p for o, p in (judged["answers"].get(k) or {}).items() if o in row["options"]}): continue
            words = [row["ask"], *row.get("ways", ())]; heard_ = [w for w in saved[k].get("ways") or [] if w["ask"] in words]
            out["answers"][k] = odds; out["asked"][k] = {**bare(row), **({"only": True} if len(row["options"]) == 1 else {}), **({"ways": heard_} if heard_ else {})}
            if (pick := (judged.get("instead") or {}).get(k)) in row["options"]: out["instead"][k] = pick
    return out


def back_to(judged: dict, key: str, option: str) -> tuple[dict, int]:
    """Another answer to one question, and everything that was asked after it forgotten. Returns the level that stays as the last one."""
    if option not in ((judged["asked"].get(key) or {}).get("options") or {}): raise KeyError(key)
    last = judged["asked"][key]["level"]; keep = {k for k, row in judged["asked"].items() if row["level"] <= last}
    return {**judged, "answers": {k: v for k, v in judged["answers"].items() if k in keep}, "asked": {k: v for k, v in judged["asked"].items() if k in keep}, "instead": {**{k: v for k, v in (judged.get("instead") or {}).items() if k in keep}, key: option}}, last


# --- to and from the API ----------------------------------------------------------------------------------------------

def turned(options: list[str], way: int) -> list[str]:
    """The options in another order for every wording: as they are, backwards, and from the middle on."""
    return options[::-1] if way == 2 else options[len(options) // 2:] + options[:len(options) // 2] if way == 3 else options


def wire(asked: dict) -> dict:
    out = {}
    for k, row in asked.items():
        options, about = row["options"], row.get("about") or {}
        if set(options) == {YES, NO}: out[k] = {"type": "noul", "instructions": row["ask"], "criteria": {"true": options[YES], "false": options[NO]}}; continue
        for way, words in enumerate([row["ask"], *row.get("ways", ())], 1): out[k if way == 1 else f"{k}{WAY}{way}"] = {"type": "choice", "instructions": words, "criteria": {o: f"{options[o].rstrip('.')}. {about[o]}" if o in about else options[o] for o in turned(list(options), way)}}
    return out


def heard(asked: dict, answers: dict) -> dict:
    """The answer to every question. Where it was asked in several wordings, their average."""
    out = {}
    for k in asked:
        got = answers.get(k) or {}
        if "noul" in got: p = round(float(got["noul"]), 4); out[k] = {YES: p, NO: round(1 - p, 4)}
        elif each := [p for _, p in ways_of(k, asked[k], answers)]: mean = {o: sum(p.get(o, 0) for p in each) / len(each) for o in asked[k]["options"]}; out[k] = {o: round(p, 4) for o, p in mean.items() if p >= .001}
    return out


def ways_of(key: str, row: dict, answers: dict) -> list[tuple[str, dict]]:
    """[(wording, {option: probability})]: every single answer to one question."""
    all_ = [(words, (answers.get(key if way == 1 else f"{key}{WAY}{way}") or {}).get("probabilities")) for way, words in enumerate([row["ask"], *row.get("ways", ())], 1)]
    return [(words, {o: float(p) for o, p in got.items()}) for words, got in all_ if got]


def begin(description: str) -> dict:
    return {"library": L.version(), "description": description, "answers": {}, "asked": {}, "numbers": {f"number_{i}": n for i, (_, n) in enumerate(numbers(description), 1)}, "reworked": None}


def bare(row: dict) -> dict:
    """A question as it is kept: without what only the request needed."""
    return {k: v for k, v in row.items() if k not in {"ways", "about"}}


def add(judged: dict, asked: dict, answers: dict) -> dict:
    """The judged object with one more round in it. The old one is left as it was. Of a question in several wordings each answer is kept, the six likeliest options of it."""
    got = heard(asked, answers); kept = {}
    for k in got:
        kept[k] = bare(asked[k])
        if asked[k].get("ways"): kept[k]["ways"] = [{"ask": words, "p": {o: round(p, 4) for o, p in sorted(one.items(), key=lambda kv: (-kv[1], kv[0]))[:6]}} for words, one in ways_of(k, asked[k], answers)]
    return {**judged, "answers": {**judged["answers"], **got}, "asked": {**judged["asked"], **kept}}
