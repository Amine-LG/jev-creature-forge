"""Which living things a description is built from, and what each of them can lend. No model call here.

Code finds the names it knows and settles the plain cases ("half owl", "a wolf in winter"). A name that might only be
scenery ("would frighten a shark") becomes one yes-or-no question for Jev. An animal the library does not hold becomes
one question: which measured animal has the closest body? Everything that follows from the answers is a fact in a table.
"""
from __future__ import annotations

import re
from functools import lru_cache

from .species import NONE, library, plan_of

HUMAN, MIX, LIMIT = "human", "mix", 3
OWNERS = ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin", "owner_tail", "owner_extras", "owner_posture", "owner_behaviour")

# Everyday words and the plainest library animal each stands for. The other members are offered to Jev as particular kinds.
WORDS = {
    "human": "woman women man men person people human humans humanoid lady girl boy child",
    "grey_wolf": "wolf wolves", "domestic_dog": "dog dogs hound puppy labrador retriever", "siberian_husky": "husky malamute", "wild_boar": "boar hog", "domestic_pig": "pig pigs piglet", "hippopotamus": "hippo", "brown_rat": "rat rats", "house_mouse": "mouse mice", "striped_skunk": "skunk", "north_american_beaver": "beaver", "red_fox": "fox foxes vixen", "lion": "lioness lions", "tiger": "tigress tigers", "domestic_cat": "cat cats kitten", "puma": "cougar", "black_panther": "panther panthers", "leopard": "leopards", "brown_bear": "bear bears grizzly", "giant_panda": "panda",
    "red_deer": "deer stag doe elk", "sheep": "ram lamb ewe", "domestic_goat": "goat goats", "greater_kudu": "antelope kudu", "thomsons_gazelle": "gazelle", "alpine_ibex": "ibex", "horse": "horses mare stallion foal pony", "plains_zebra": "zebra", "donkey": "mule",
    "american_bison": "bison buffalo", "cattle": "cow bull ox cows calf", "golden_eagle": "eagle eagles bird birds hawk", "peregrine_falcon": "falcon", "great_horned_owl": "owl owls", "common_raven": "raven crow crows", "scarlet_macaw": "macaw parrot", "andean_condor": "condor vulture",
    "greater_flamingo": "flamingo", "grey_heron": "heron crane stork", "mute_swan": "swan goose", "mallard": "duck", "indian_peafowl": "peacock peafowl", "toco_toucan": "toucan", "common_ostrich": "ostrich emu", "southern_cassowary": "cassowary", "emperor_penguin": "penguin",
    "chimpanzee": "chimp ape monkey", "western_gorilla": "gorilla", "bornean_orangutan": "orangutan", "lar_gibbon": "gibbon", "ring_tailed_lemur": "lemur", "rhesus_macaque": "macaque", "common_bottlenose_dolphin": "dolphin porpoise", "orca": "", "humpback_whale": "whale whales",
    "great_white_shark": "shark sharks", "scalloped_hammerhead": "hammerhead", "atlantic_salmon": "fish salmon trout", "nile_crocodile": "crocodile alligator croc", "komodo_dragon": "", "green_iguana": "lizard iguana reptile", "panther_chameleon": "chameleon", "leopard_gecko": "gecko",
    "boa_constrictor": "snake snakes serpent boa python", "king_cobra": "cobra", "western_diamondback": "rattlesnake viper", "common_frog": "frog toad", "praying_mantis": "mantis", "stag_beetle": "beetle insect", "western_honey_bee": "bee wasp", "monarch_butterfly": "butterfly moth",
    "goliath_birdeater": "spider spiders tarantula", "emperor_scorpion": "scorpion scorpions", "red_king_crab": "crab lobster", "tyrannosaurus": "dinosaur", "african_elephant": "elephant elephants", "white_rhinoceros": "rhino rhinoceros", "red_kangaroo": "kangaroo", "european_rabbit": "rabbit hare bunny",
    "red_squirrel": "squirrel", "eurasian_otter": "otter", "european_badger": "badger", "common_raccoon": "raccoon", "spotted_hyena": "hyena", "large_flying_fox": "bat bats", "dromedary": "camels", "harbour_seal": "seal seals", "giant_anteater": "anteater", "least_weasel": "ferret stoat", "domestic_chicken": "hen rooster cockerel", "european_hedgehog": "hedgehogs", "woolly_mammoth": "mammoth mammoths", "green_sea_turtle": "turtle turtles terrapin", "galapagos_tortoise": "tortoise tortoises", "brown_throated_sloth": "sloth sloths", "beluga_whale": "beluga", "crested_porcupine": "porcupines", "north_island_kiwi": "kiwis", "great_white_pelican": "pelicans", "bactrian_camel": "", "common_octopus": "octopus octopuses squid cephalopod kraken",
}
# Words that cover several library animals: Jev may pick a particular one when the description points to it.
KINDS = {"fox": ("red_fox", "arctic_fox", "fennec_fox", "gray_fox"), "owl": ("great_horned_owl", "barn_owl", "snowy_owl"), "bear": ("brown_bear", "polar_bear", "american_black_bear", "sloth_bear"), "eagle": ("golden_eagle", "bald_eagle"), "deer": ("red_deer", "roe_deer", "fallow_deer", "reindeer", "moose"),
         "snake": ("boa_constrictor", "king_cobra", "western_diamondback", "emerald_tree_boa"), "wolf": ("grey_wolf", "ethiopian_wolf", "maned_wolf"), "shark": ("great_white_shark", "scalloped_hammerhead"), "whale": ("humpback_whale", "orca"), "dog": ("domestic_dog", "siberian_husky", "dalmatian", "african_wild_dog", "dingo"), "panda": ("giant_panda", "red_panda"),
         "bird": ("golden_eagle", "common_raven", "scarlet_macaw", "grey_heron", "mute_swan", "indian_peafowl"), "cat": ("domestic_cat", "sand_cat", "wildcat"), "leopard": ("leopard", "snow_leopard", "black_panther"), "panther": ("black_panther", "puma"), "seal": ("harbour_seal", "walrus"), "dinosaur": ("tyrannosaurus", "velociraptor", "triceratops"), "lizard": ("green_iguana", "komodo_dragon", "leopard_gecko")}
# Creatures of myth that are, by definition, crosses of living things.
MYTHS = {"centaur": ("human", "horse"), "minotaur": ("human", "cattle"), "werewolf": ("human", "grey_wolf"), "mermaid": ("human", "atlantic_salmon"), "merman": ("human", "atlantic_salmon"), "harpy": ("human", "golden_eagle"), "sphinx": ("human", "lion"), "satyr": ("human", "domestic_goat"), "faun": ("human", "domestic_goat"),
         "griffin": ("golden_eagle", "lion"), "gryphon": ("golden_eagle", "lion"), "hippogriff": ("golden_eagle", "horse"), "pegasus": ("horse", "golden_eagle"), "chimera": ("lion", "domestic_goat", "boa_constrictor"), "naga": ("human", "king_cobra"), "arachne": ("human", "goliath_birdeater"), "dragon": ("komodo_dragon", "large_flying_fox"), "wyvern": ("komodo_dragon", "large_flying_fox"), "jackalope": ("european_rabbit", "pronghorn"), "yeti": ("human", "polar_bear"), "kelpie": ("horse", "atlantic_salmon"), "hippocampus": ("horse", "atlantic_salmon")}

# What each family's body is. scheme, legs, free arms, tail style, covering.
BODY = {
    "human": ("upright_two_legs", "two", "two", "none", "skin"), "ape": ("upright_two_legs", "two", "two", "none", "fur"), "tailed_primate": ("upright_two_legs", "two", "two", "whip", "fur"), "marsupial": ("upright_two_legs", "two", "two", "whip", "fur"),
    "avian": ("winged_two_legs", "two", "none", "feathered", "feathers"), "ratite": ("winged_two_legs", "two", "none", "feathered", "feathers"), "penguin": ("winged_two_legs", "two", "none", "short", "feathers"), "dinosaur": ("upright_two_legs", "two", "two", "whip", "scales"),
    "cetacean": ("swimmer", "none", "none", "flukes", "skin"), "fish": ("swimmer", "none", "none", "fish", "scales"), "serpent": ("long_limbless", "none", "none", "whip", "scales"), "cephalopod": ("ring_of_arms", "none", "eight", "none", "skin"),
    "crocodilian": ("standing_on_legs", "four", "none", "armored", "scales"), "squamate": ("standing_on_legs", "four", "none", "whip", "scales"), "generalized": ("standing_on_legs", "four", "none", "none", "skin"), "amphibian": ("standing_on_legs", "four", "none", "none", "skin"), "insect": ("standing_on_legs", "six", "none", "none", "chitin"),
    "arachnid": ("standing_on_legs", "eight", "none", "none", "chitin"), "crustacean": ("standing_on_legs", "eight", "two", "none", "shell"), "feline": ("standing_on_legs", "four", "none", "whip", "fur"), "canine": ("standing_on_legs", "four", "none", "fluffy", "fur"),
    "proboscidean": ("standing_on_legs", "four", "none", "short", "skin"), "equine": ("standing_on_legs", "four", "none", "fluffy", "fur"), "bovine": ("standing_on_legs", "four", "none", "whip", "fur"),
}
EXCEPTIONS = {"ground_pangolin": ("standing_on_legs", "four", "none", "armored", "scales"), "triceratops": ("standing_on_legs", "four", "none", "whip", "scales"), "emperor_scorpion": ("standing_on_legs", "eight", "two", "scorpion", "chitin"), "axolotl": ("standing_on_legs", "four", "none", "fish", "skin"), "goliath_birdeater": ("standing_on_legs", "eight", "none", "none", "fur"), "komodo_dragon": ("standing_on_legs", "four", "none", "whip", "scales"), "large_flying_fox": ("winged_two_legs", "two", "none", "none", "fur"), "harbour_seal": ("swimmer", "none", "none", "flukes", "fur"), "walrus": ("swimmer", "none", "none", "flukes", "skin"), "koala": ("standing_on_legs", "four", "none", "none", "fur")}
FLIERS, FLIGHTLESS, LEATHER = {"avian", "insect"}, {"stag_beetle", "praying_mantis"}, {"large_flying_fox"}
EARS = {"canine", "feline", "bear", "ungulate", "equine", "bovine", "small_mammal", "marsupial", "hyena", "proboscidean", "ape", "tailed_primate", "human"}


def family(source: str) -> str:
    return HUMAN if source == HUMAN else library()[source]["family"] if source in library() else "generalized"


def body(source: str) -> dict:
    row = EXCEPTIONS.get(source) or BODY.get(family(source), ("standing_on_legs", "four", "none", "short", "fur"))
    return dict(zip(("scheme", "legs", "arms", "tail", "surface"), row))


# What people know an animal by when its measurements alone would not tell: parts it can lend, most telling first.
SPECIAL = {
    **dict.fromkeys(("african_elephant", "asian_elephant"), ("trunk", "tusks", "ears")), "woolly_mammoth": ("tusks", "trunk", "coat"), **dict.fromkeys(("green_sea_turtle", "galapagos_tortoise", "common_box_turtle"), ("shell", "head")),
    "platypus": ("trunk", "tail"), "aardvark": ("trunk", "ears"), "malayan_tapir": ("trunk", "coat"), "nine_banded_armadillo": ("shell", "ears"), "ground_pangolin": ("coat", "tail"), "crested_porcupine": ("shell",), "narwhal": ("tusks",), "warthog": ("tusks", "head"), "stegosaurus": ("shell", "tail"),
    "bactrian_camel": ("shell", "neck"), "great_white_pelican": ("neck", "wings"),
    "white_rhinoceros": ("horns",), "hippopotamus": ("head",), "walrus": ("tusks",), "wild_boar": ("tusks", "head"), "dromedary": ("shell", "neck"), "european_hedgehog": ("shell",),
    "giant_anteater": ("trunk", "tail"), "mallard": ("trunk", "wings"), "red_kangaroo": ("legs", "tail"), "european_rabbit": ("ears",), "house_mouse": ("ears", "tail"), "giraffe": ("neck", "coat"), "indian_peafowl": ("tail", "wings"), "north_american_beaver": ("tail", "head"), "koala": ("ears", "head"),
}


def extras(source: str) -> str | None:
    """What a source can lend besides its body: wings, horns or neither."""
    if source in LEATHER or family(source) in FLIERS and source not in FLIGHTLESS: return "wings"
    return "horns" if source in library() and library()[source]["axes"].get("horns") else None


def wings(source: str) -> str:
    """How the wings a source lends are built."""
    return "bat" if source in LEATHER else "insect" if family(source) == "insect" else "feathered"


def name(source: str) -> str:
    return "human" if source == HUMAN else library()[source]["name"].lower()


def a(word: str) -> str: return f"{'an' if word[0] in 'aeiou' else 'a'} {word}"


@lru_cache(maxsize=1)
def vocabulary() -> dict[str, tuple[str, ...]]:
    words = {v["name"].lower(): (k,) for k, v in library().items()}
    for key, text in WORDS.items():
        for w in text.split(): words[w] = KINDS.get({"wolves": "wolf", "foxes": "fox", "serpent": "snake", "dogs": "dog"}.get(w, w), (key,))
    return words | MYTHS


@lru_cache(maxsize=1)
def pattern() -> re.Pattern:
    return re.compile(r"\b(" + "|".join(re.escape(w) for w in sorted(vocabulary(), key=len, reverse=True)) + r")\b(?:'s)?")


PARTS = {"head": ("owner_head",), "face": ("owner_head",), "skull": ("owner_head",), "beak": ("owner_head",), "body": ("owner_torso",), "torso": ("owner_torso",), "chest": ("owner_torso",), "leg": ("owner_front_limbs", "owner_hind_limbs"), "feet": ("owner_front_limbs", "owner_hind_limbs"),
         "foreleg": ("owner_front_limbs",), "arm": ("owner_front_limbs",), "hand": ("owner_front_limbs",), "tentacle": ("owner_hind_limbs",), "hind leg": ("owner_hind_limbs",), "tail": ("owner_tail",), "wing": ("owner_extras",), "horn": ("owner_extras",), "antler": ("owner_extras",),
         "skin": ("owner_skin",), "fur": ("owner_skin",), "scales": ("owner_skin",), "coat": ("owner_skin",), "feathers": ("owner_skin",), "eye": (), "ear": (), "nose": (), "snout": (), "muzzle": (), "trunk": (), "neck": (), "mane": (), "tusk": (), "shell": (), "hump": (), "quill": (), "spine": (), "bill": (), "teeth": (), "claw": (), "spots": (), "stripes": ()}   # an empty one is a detail: it is applied to that part and does not make the animal a source
PART = "(" + "|".join(sorted(PARTS, key=len, reverse=True)) + r")(?:s|ed|d)?"
UPPER, LOWER = ("owner_head", "owner_torso", "owner_front_limbs"), ("owner_hind_limbs",)
SCENERY = r"\b(?:that|which|who|when|where|while|to|for|against|like|near|beside|under|behind|before|among|from|in|on|at|by|guard\w*|hunt\w*|eat\w*|chas\w*|frighten\w*|scar\w*|protect\w*|afraid|without|not|no)\b"
JOINS = r"(?:crossed with|cross between|mixed with|mix of|blend of|blended with|merged with|fused with|hybrid of|combined with|combination of|half|part|and|or|with|of|whose|is|,|/|-)"
AFTER = r"\s*(?:$|[,.;:!?/&-]|(?:and|with|without|whose|that|which|who|in|on|from|at|under|by|near|of|made|carved|crossed|mixed|hybrid|cross|blend|mix|combined|fused|merged|lower|upper|has|had|having|is|are|living|cub|pup|creature|monster|beast|\w+ing|\w+ed|" + PART + r")\b)"


# Words in front of an animal that only describe it. Any other word may make another animal of it: a guinea pig is no pig.
DESCRIBES = set("a an the one two three four five six some this that my your his her its their very more most quite rather with and or of half part from by on in at like as is are not no than into crossed mixed big small tiny little huge giant large great enormous massive tall short long fat thin slim heavy light old young baby adult elderly ancient newborn "
                "red orange yellow green blue purple violet pink white black grey gray brown golden silver gold dark pale bright glowing glass stone metal ice wooden crystal iron copper bronze marble fluffy furry hairy bald scaly feathered woolly winged horned headed legged eyed armed toothed tailed happy sad angry proud shy nervous brave gentle friendly fierce scary "
                "evil kind wise lazy sleepy hungry playful grumpy curious noble strange weird beautiful ugly cute magic magical mythical ghostly undead zombie robot mechanical armoured armored mossy frozen burning flaming wet muscular strong sick wounded scarred elegant graceful regular normal ordinary plain real wild male female pregnant humanoid anthropomorphic".split())


def full_name(prompt: str, found: dict) -> str | None:
    """The longer name an animal's word may belong to, such as "guinea pig" or "tiger shark"."""
    if found["myth"] or not found["span"] or found["id"] == HUMAN or found["word"] in {v["name"].lower() for v in library().values() if " " in v["name"]}: return None
    m = re.search(r"([a-z]{3,})[ -]$", prompt[:found["span"][0]].lower())
    return None if not m or m[1] in DESCRIBES or m[1] in PARTS or m[1].endswith(("ly", "ing", "ed")) or m[1] in myth_words() else f"{m[1]} {found['word']}"


@lru_cache(maxsize=1)
def myth_words() -> set[str]: return set(MYTHS)


def mentions(prompt: str) -> list[dict]:
    """Every known name in the words, with the parts it was given and whether it plainly belongs to the body."""
    text, found = prompt.lower(), []
    for m in pattern().finditer(text):
        before, after = text[:m.start()], text[m.end():]; owns, given = [], None
        if p := re.match(r"(?:'s)?[ -]+(?:(?!(?:with|without|and|or|has|have|having|but|plus|wearing|whose|on|in|of|minus|no|growing|grows)\b)\w+[ -]+)?" + PART + r"\b", after): owns, given = list(PARTS[p[1]]), prompt[m.start():m.end() + p.end()]
        if p := re.search(r"\b" + PART + r"\s+(?:and \w+\s+)?(?:of|from)\s+(?:an?\s+|the\s+)?(?:\w+\s+)?$", before): owns, given = list(PARTS[p[1]]), prompt[p.start():m.end()]
        for word, half in (("lower|bottom|back|rear|hind", LOWER), ("upper|top|front", UPPER)):
            down = "down" if half is LOWER else "up"
            if p := re.search(rf"\b(?:{word}) (?:half|body|part)\s+(?:(?:is|are|of|from|like)\s+)*(?:an?\s+|the\s+)?(?:\w+\s+)?$", before): owns, given = list(half), prompt[p.start():m.end()]
            elif p := re.match(rf"\s+(?:from|below|above)\s+the\s+(?:waist|hips|chest|neck)\s+{down}\b|\s+(?:{word})\s+(?:half|body)\b", after): owns, given = list(half), prompt[m.start():m.end() + p.end()]
        ids = vocabulary()[m[1]]; myth = m[1] in MYTHS
        before = re.sub(r"\b(?:that|which|who) (?:is|are|looks?)\s+(?=(?:an? )?(?:half|part|cross|mix|hybrid|blend)\b)", "", before)      # "that is half owl" describes the body itself
        joined = bool(re.search(JOINS + r"\s*(?:an?\s+|the\s+|one\s+)?(?:\w+\s+)?$", before)); scenery = bool(re.search(SCENERY, before))
        sure = bool(owns) or not scenery and bool(re.match(AFTER, after)) or joined and bool(re.search(r"(?:crossed with|mixed with|cross between|half|part|hybrid|and|,)\s*(?:an?\s+)?(?:\w+\s+)?$", before)) and any(f["sure"] for f in found) and bool(re.match(AFTER, after)) and not scenery
        for source in ids if myth else (ids[0],):
            found.append({"id": source, "word": m[1], "span": [m.start(), m.end()], "sure": sure, "owns": owns, "given": given, "kinds": list(ids) if not myth and len(ids) > 1 else [], "myth": myth})
    seen, out = {}, []
    for f in found:                                                    # one row per animal; a later mention may add parts
        if f["id"] in seen: seen[f["id"]]["sure"] |= f["sure"]; seen[f["id"]]["owns"] += [o for o in f["owns"] if o not in seen[f["id"]]["owns"]]; seen[f["id"]]["given"] = seen[f["id"]]["given"] or f["given"]; continue
        seen[f["id"]] = f; out.append(f)
    return out


def one_whole_body(prompt: str) -> bool:
    """False when the names in the words do not add up to one animal: scenery, several bodies, or two halves."""
    found = mentions(prompt); plain = [f for f in found if not f["given"]]
    halves = any(re.search(r"\b(?:half|waist|hips|lower|upper)\b", f["given"] or "", re.I) for f in found)
    return not found or not halves and (not plain or len(plain) == 1 and plain[0]["sure"])


CROSS = (r"(?:crossed with|cross between|mixed with|mix of|blend of|hybrid of|half|part|fused with|merged with)\s+(?:an?\s+|the\s+)?([a-z]+(?:[ -](?!and\b|or\b|with\b|half\b|part\b|made\b)[a-z]+)?)", r"\b([a-z]+)\s+(?:crossed with|mixed with|fused with|hybrid)\b")
PLAIN = {"creature", "creatures", "thing", "body", "way", "animal", "animals", "monster", "beast", "being", "made", "light", "dark", "size", "asleep", "awake", "hidden", "blind", "stone", "glass", "metal", "wood", "of", "a", "an", "the", "in", "machine", "elemental", "ghost", "spirit"}


def strangers(prompt: str) -> list[str]:
    """Names in cross wording that the library does not hold, such as a bat or a camel."""
    text = prompt.lower(); out = []; halves = len(re.findall(r"\b(?:half|part)\b", text)) > 1 or bool(pattern().search(text))
    for m in sorted((m for form in CROSS for m in re.finditer(form, text)), key=lambda m: m.start()):
        if m[0].startswith(("half", "part")) and not halves: continue
        word = (m[1] or "").strip(); last = word.split()[-1] if word else ""
        if not word or pattern().search(word) or last in PLAIN or word.split()[0] in PLAIN: continue
        if last not in out: out.append(last)
    return out[:LIMIT]


def animals(ids=None) -> dict[str, str]:
    rows = {k: name(k).capitalize() for k in (ids or library())}
    return rows if ids else {**rows, HUMAN: "A human being"}


def questions(prompt: str) -> dict:
    """What code could not settle about the sources, one judgment each. Empty when every name is plain."""
    found, out = mentions(prompt), {}
    for i, f in enumerate(found[:6]):
        who = a("human being" if f["id"] == HUMAN else f["word"])
        if not f["sure"]:
            out[f"source_{i}"] = {"type": "noul", "instructions": f"Is the creature asked for in `description` itself {who}, or partly {who}?",
                                  "criteria": {"true": f"Its own body is {who} or has parts of {who}", "false": f"The {f['word']} is only something it meets, hunts, eats, guards, frightens, comforts, protects or lives near"}}
        if full := full_name(prompt, f):
            first = full.split()[0]; pair = first in vocabulary()
            out[f"full_{i}"] = {"type": "choice", "instructions": f"Which animal does \"{full}\" name in `description`?",
                                "criteria": {"plain": f"An ordinary {f['word']}" + ("" if pair else f": the word {first} only describes it"), **({"both": f"No single animal: it is {a(first)} and {a(f['word'])} in one body"} if pair else {}), **{k: v if v.lower() == full else f"{v}, or an animal built like it" for k, v in animals().items() if k not in {f["id"], HUMAN}}}}
        if f["kinds"]:
            out[f"kind_{i}"] = {"type": "choice", "instructions": f"Which particular kind of {f['word']} does `description` point to?",
                                "criteria": {"plain": f"No particular kind: `description` only says {f['word']}, or gives no clue such as snow, desert or colour", **animals(f["kinds"][1:])}}
    for i, word in enumerate(strangers(prompt)):
        out[f"like_{i}"] = {"type": "choice", "instructions": f"Which of these animals has a body most like the body of {a(word)}?", "criteria": {**{k: v for k, v in animals().items() if word not in re.split(r"[ -]", v.lower())}, NONE: f"A {word} is not a living thing, or none of these is close"}}
    if not found and not strangers(prompt):
        out["is_real_animal"] = {"type": "noul", "instructions": "Does `description` say outright which real kind of animal the creature is, or that it is a human being?",
                                 "criteria": {"true": "It names a real species or kind of animal, or calls the creature a person or gives it a human job", "false": "It only describes traits, a role, a place or a feeling, or names an invented or mythical creature"}}
        out["which_animal"] = {"type": "choice", "instructions": "Which of these is the creature in `description`, or has the closest body to it?", "criteria": {**animals(), NONE: "None of these is close"}}
    return out


def named_being(prompt: str) -> bool:
    """A job with a world around it, "the baker of a village on the moon": somebody, but nobody says a human being. Its place, its element
    and its temper make the body. A job alone, "a tired nurse", is a person, and so is everybody the words call a man or a woman."""
    from .clothes import PERSON
    return not re.search(rf"\b(?:{PERSON})\b", prompt.lower()) and bool(re.search(r"\b(?:of|who|that|which|whose|from|in|under|on|at|for|beneath|behind|inside|between|beyond|where)\b", prompt.lower()))


def resolve(prompt: str, answers: dict | None = None) -> tuple[list[str], list[dict]]:
    """The final sources, at most three, and who settled each: the words or Jev."""
    answers, rows = answers or {}, []; found = mentions(prompt)[:6]; fulls = {}
    for i, f in enumerate(found):
        full = answers.get(f"full_{i}")
        if not full or full["probabilities"].get(full["choice"], 0) < .5: continue
        for g in found:                                             # "tiger shark" is one animal, so the tiger is only half of its name
            if g is f or not (g["span"] and f["span"] and 0 < f["span"][0] - g["span"][1] <= 1): continue
            if full["choice"] == "both": g["sure"] = f["sure"] = True
            else: fulls[id(g)] = None
        if full["choice"] not in {"plain", "both"}: fulls[id(f)] = full
    for i, f in enumerate(found):
        if id(f) in fulls and fulls[id(f)] is None: rows.append({**f, "accepted": False, "by": "jev", "p": None}); continue
        p = answers.get(f"source_{i}", {}).get("noul"); kind = answers.get(f"kind_{i}"); source = f["id"]
        if not f["sure"] and (p is None or p < .5): rows.append({**f, "accepted": False, "by": "jev" if p is not None else "code", "p": p}); continue
        chosen = kind and kind["choice"] != "plain"
        if chosen: source = kind["choice"]
        if named := fulls.get(id(f)): source, kind, chosen = named["choice"], named, True
        rows.append({**f, "id": source, "accepted": True, "by": "jev" if chosen or not f["sure"] else "words", "p": p if p is not None else kind["probabilities"].get(kind["choice"]) if chosen else None})
    for i, word in enumerate(strangers(prompt)):
        like = answers.get(f"like_{i}")
        if like and like["choice"] != NONE: rows.append({"id": like["choice"], "word": word, "span": None, "accepted": True, "by": "jev", "p": like["probabilities"].get(like["choice"]), "owns": [], "given": None})
    pick = answers.get("which_animal")
    if pick and pick["choice"] == HUMAN and named_being(prompt): pick = None
    # Two answers must agree: that a real being was named, and clearly which one. "A hunter from a dark world" passes the first by a hair.
    if pick and answers["is_real_animal"]["noul"] >= .5 and pick["choice"] != NONE and pick["probabilities"].get(pick["choice"], 0) >= .5:
        rows.append({"id": pick["choice"], "word": None, "span": None, "accepted": True, "by": "jev", "p": pick["probabilities"].get(pick["choice"]), "owns": [], "given": None})
    sources = list(dict.fromkeys(r["id"] for r in rows if r["accepted"] and (r["owns"] or not r["given"])))[:LIMIT]
    return sources, rows


def borrowed_only(rows: list[dict]) -> bool:
    """Every accepted animal only lends a named part, so the body itself has no owner: "a creature with eagle wings"."""
    kept = [r for r in rows if r["accepted"] and (r["owns"] or not r["given"])]
    return bool(kept) and all(r["given"] and not re.search(r"\b(?:half|waist|hips|lower|upper)\b", r["given"], re.I) for r in kept)


def locks(rows: list[dict]) -> dict[str, dict]:
    """Parts the user gave to an animal in so many words. These are facts, never questions."""
    out = {}; kept = [r for r in rows if r["accepted"]]
    if len({r["id"] for r in kept}) < 2 and not borrowed_only(rows): return out
    for r in kept:
        for owner in r["owns"]: out.setdefault(owner, {"value": r["id"], "evidence": r["given"], "origin": "explicit"})
    return out
