"""What each measured animal is built like, and what it can lend to another body: facts in tables. Which animals a sentence
speaks of is Jev's to say (questions.py); no name is looked for here."""
from __future__ import annotations

from .bodies_water import SMOOTH, form
from .species import library, special

HUMAN, MIX, LIMIT = "human", "mix", 3
OWNERS = ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin", "owner_tail", "owner_extras", "owner_posture", "owner_behaviour")


# What each family's body is. scheme, legs, free arms, tail style, covering.
BODY = {
    "human": ("upright_two_legs", "two", "two", "none", "skin"), "ape": ("upright_two_legs", "two", "two", "none", "fur"), "tailed_primate": ("upright_two_legs", "two", "two", "whip", "fur"), "marsupial": ("upright_two_legs", "two", "two", "whip", "fur"),
    "avian": ("winged_two_legs", "two", "none", "feathered", "feathers"), "ratite": ("winged_two_legs", "two", "none", "feathered", "feathers"), "penguin": ("winged_two_legs", "two", "none", "short", "feathers"), "dinosaur": ("upright_two_legs", "two", "two", "whip", "scales"),
    "cetacean": ("swimmer", "none", "none", "flukes", "skin"), "fish": ("swimmer", "none", "none", "fish", "scales"), "serpent": ("long_limbless", "none", "none", "whip", "scales"), "cephalopod": ("ring_of_arms", "none", "eight", "none", "skin"),
    "crocodilian": ("standing_on_legs", "four", "none", "armored", "scales"), "squamate": ("standing_on_legs", "four", "none", "whip", "scales"), "generalized": ("standing_on_legs", "four", "none", "none", "skin"), "amphibian": ("standing_on_legs", "four", "none", "none", "skin"), "insect": ("standing_on_legs", "six", "none", "none", "chitin"),
    "arachnid": ("standing_on_legs", "eight", "none", "none", "chitin"), "crustacean": ("standing_on_legs", "eight", "two", "none", "shell"), "feline": ("standing_on_legs", "four", "none", "whip", "fur"), "canine": ("standing_on_legs", "four", "none", "fluffy", "fur"),
    "proboscidean": ("standing_on_legs", "four", "none", "short", "skin"), "equine": ("standing_on_legs", "four", "none", "fluffy", "fur"), "bovine": ("standing_on_legs", "four", "none", "whip", "fur"),
    "jelly": ("ring_of_arms", "none", "eight", "none", "skin"), "gastropod": ("long_limbless", "none", "none", "none", "skin"),
}
EXCEPTIONS = {"ground_pangolin": ("standing_on_legs", "four", "none", "armored", "scales"), "triceratops": ("standing_on_legs", "four", "none", "whip", "scales"), "emperor_scorpion": ("standing_on_legs", "eight", "two", "scorpion", "chitin"), "axolotl": ("standing_on_legs", "four", "none", "fish", "skin"), "goliath_birdeater": ("standing_on_legs", "eight", "none", "none", "fur"), "komodo_dragon": ("standing_on_legs", "four", "none", "whip", "scales"), "large_flying_fox": ("winged_two_legs", "two", "none", "none", "fur"), "harbour_seal": ("swimmer", "none", "none", "flukes", "fur"), "walrus": ("swimmer", "none", "none", "flukes", "skin"), "koala": ("standing_on_legs", "four", "none", "none", "fur")}
FLIERS, FLIGHTLESS, LEATHER = {"avian", "insect"}, {k for k, v in special("wings").items() if v == "hidden"}, {k for k, v in special("wings").items() if v == "bare_skin"}
EARS = {"canine", "feline", "bear", "ungulate", "equine", "bovine", "small_mammal", "marsupial", "hyena", "proboscidean", "ape", "tailed_primate", "human"}


def family(source: str) -> str:
    return HUMAN if source == HUMAN else library()[source]["family"] if source in library() else "generalized"


def body(source: str) -> dict:
    row = EXCEPTIONS.get(source) or BODY.get(family(source), ("standing_on_legs", "four", "none", "short", "fur"))
    known = dict(zip(("scheme", "legs", "arms", "tail", "surface"), row)); return {**known, "surface": "skin"} if form(source) in SMOOTH else known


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


def animals(ids=None) -> dict[str, str]:
    rows = {k: name(k).capitalize() for k in (ids or library())}
    return rows if ids else {**rows, HUMAN: "A human being"}
