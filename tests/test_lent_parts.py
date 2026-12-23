"""A part the words borrow from an animal arrives in that animal's shape, colours and covering, or one sentence says why it cannot."""
import pytest

from backend.tree import REGIONS, can_lend
from backend.crosses import body, extras, family
FEATHERED = {"avian", "ratite", "penguin"}
from backend.revise import LEGS, TAIL, donor
from jev_stub import forged, jev  # noqa: F401  (fixture)

LENDERS = {"peacock": "indian_peafowl", "king cobra": "king_cobra", "crocodile": "nile_crocodile", "tarantula": "goliath_birdeater", "dolphin": "common_bottlenose_dolphin", "horse": "horse", "human": "human", "monarch butterfly": "monarch_butterfly", "red deer": "red_deer"}


@pytest.mark.parametrize("part", ["tail", "head", "legs", "wings", "horns", "skin"])
@pytest.mark.parametrize("word", LENDERS)
def test_every_part_from_every_kind_of_animal(jev, part, word):
    who = LENDERS[word]; region = {"tail": "owner_tail", "wings": "owner_extras", "horns": "owner_extras"}.get(part); told = {"skin": "coat"}.get(part, part)
    if told not in can_lend(who): pytest.skip("this animal has no such part, so Jev is not offered it")
    says = {"tells_0": "body", "tells_1": told, **{r: "eurasian_otter" for r in REGIONS if r != "owner_extras"}, **({region: who} if region else {}), **({"owner_skin": who} if part == "skin" else {}), **({"owner_front_limbs": who, "owner_hind_limbs": who} if part == "legs" else {})}
    done = forged(f"an otter with the {part} of a {word}", request_kind="cross", source_1="eurasian_otter", source_2=who, cross_kind="swapped", body_scheme="standing_on_legs", **says); ph, d, plain = done["phenotype"], donor(who), donor("eurasian_otter"); plan = ph["plan"]
    assert done["genome"]["sources"] == (["eurasian_otter", who] if part in {"skin", "legs"} else ["eurasian_otter"])
    if part == "tail": assert all(ph["coat"][r][:3] == d["coat"][r][:3] for r in TAIL) and (ph["parts"]["tail"] == d["parts"]["tail"] if d["parts"].get("tail") else (ph["looks"]["tail"]["material"] if d["cover"] != "fur" else "fur") == d["cover"]) and plan["tail"] and ph["coat"]["flank"][:3] == plain["coat"]["flank"][:3]
    if part == "legs": assert all(ph["coat"][r][:3] == d["coat"][r][:3] for r in LEGS) and ph["coat"]["flank"][:3] == plain["coat"]["flank"][:3] and {"two": 2, "four": 2, "six": 3, "eight": 4}[body(who)["legs"]] == len([l for l in plan["limbs"] if l["role"] == "leg"])
    if part == "wings": assert ph["parts"]["wings"]["kind"] == ("feathered" if family(who) in FEATHERED else "insect") and ph["parts"]["wings"]["main"] == d["coat"]["saddle"][:3]
    if part == "horns": assert ph["parts"]["horns"]["kind"] == d["parts"]["horns"]["kind"] and extras(who) == "horns"
    if part == "head": assert ph["second"]["cover"] == d["cover"] and ph["second"]["coat"]["cheek"][:3] == d["coat"]["cheek"][:3]
    if part == "skin": assert ph["cover"] == d["cover"] and ph["coat"]["flank"][:3] == d["coat"]["flank"][:3]


def test_a_peacock_brings_its_fan_with_an_eye_on_every_feather(jev):
    ph = forged("an otter with a peacock's tail", request_kind="real", source_1="eurasian_otter", say_tail="fan")["phenotype"]
    fan = ph["parts"]["tail"]; assert fan["kind"] == "eyes" and fan["scale"] >= 1 and fan["main"][1] > max(fan["main"][0], fan["main"][2]) and ph["plan"]["tail"]          # the train is a fan of feathers with eyes, and green
    assert ph["looks"]["tail"]["material"] == "feathers" and ph["cover"] == "fur" and any(r["kind"] == "words" and "peacock" in r["text"] for r in ph["why"]["tail"])


@pytest.mark.parametrize("who, change", [("giraffe", "longer"), ("horse", "longer"), ("brown_bear", "shorter")])
def test_a_borrowed_neck_is_as_long_as_its_animal_carries_it(who, change):
    from backend.phenotype import build
    base = {"concept_type": "ordinary", "sources": ["grey_wolf"], "species_like": "grey_wolf", "head_like": "grey_wolf", "coat_like": "grey_wolf", "limb_like": "grey_wolf"}
    before, after = build(base)["plan"]["trunk"]["neck"], build({**base, "edits": [{"do": "neck", "from": who}]})["plan"]["trunk"]["neck"]
    assert after["length"] > before["length"] * 1.3 if change == "longer" else after["length"] < before["length"] * .9 and after["girth"] > before["girth"] * 1.2
