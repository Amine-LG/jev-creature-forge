"""A part the words borrow from an animal arrives in that animal's shape, colours and covering, or one sentence says why it cannot."""
import pytest

from backend import forge
from backend.crosses import body, extras, family
from backend.firstwords import FEATHERED, LENDS
from backend.revise import LEGS, TAIL, donor
from test_scopes import ProtocolEngine, protocol  # noqa: F401  (fixture)
from test_semantics import collect

LENDERS = {"peacock": "indian_peafowl", "king cobra": "king_cobra", "crocodile": "nile_crocodile", "tarantula": "goliath_birdeater", "dolphin": "common_bottlenose_dolphin", "horse": "horse", "human": "human", "monarch butterfly": "monarch_butterfly", "red deer": "red_deer"}


@pytest.mark.parametrize("part", ["tail", "head", "legs", "wings", "horns", "skin"])
@pytest.mark.parametrize("word", LENDERS)
def test_every_part_from_every_kind_of_animal(protocol, part, word):
    who = LENDERS[word]; done = collect(forge.generate(f"an otter with the {part} of a {word}"))[-1]; ph, d, plain = done["phenotype"], donor(who), donor("eurasian_otter"); plan = ph["plan"]
    if part in LENDS and not LENDS[part](who):
        assert f"has no {part} to lend" in done["note"] and done["genome"]["sources"] == ["eurasian_otter"]
        assert part not in {"tail", "legs"} or bool(plan.get("tail")) and len([l for l in plan["limbs"] if l["role"] == "leg"]) == 2      # the otter keeps its own
        return
    assert done["genome"]["sources"] == ["eurasian_otter", who] and "to lend" not in (done["note"] or "")
    if part == "tail": assert all(ph["coat"][r][:3] == d["coat"][r][:3] for r in TAIL) and (ph["looks"]["tail"]["material"] if d["cover"] != "fur" else "fur") == d["cover"] and plan["tail"] and ph["coat"]["flank"][:3] == plain["coat"]["flank"][:3]
    if part == "legs": assert all(ph["coat"][r][:3] == d["coat"][r][:3] for r in LEGS) and ph["coat"]["flank"][:3] == plain["coat"]["flank"][:3] and {"two": 1, "four": 2, "six": 3, "eight": 4}[body(who)["legs"]] == len([l for l in plan["limbs"] if l["role"] == "leg"])
    if part == "wings": assert ph["parts"]["wings"]["kind"] == ("feathered" if family(who) in FEATHERED else "insect") and ph["parts"]["wings"]["main"] == d["coat"]["saddle"][:3]
    if part == "horns": assert ph["parts"]["horns"]["kind"] == d["parts"]["horns"]["kind"] and extras(who) == "horns"
    if part == "head": assert ph["second"]["cover"] == d["cover"] and ph["second"]["coat"]["cheek"][:3] == d["coat"]["cheek"][:3]
    if part == "skin": assert ph["cover"] == d["cover"] and ph["coat"]["flank"][:3] == d["coat"]["flank"][:3]


def test_a_peacock_brings_a_long_green_train_of_feathers(protocol):
    ph = collect(forge.generate("an otter with a peacock's tail"))[-1]["phenotype"]
    assert ph["plan"]["tail"]["length"] > 1.8 and ph["looks"]["tail"]["material"] == "feathers" and ph["cover"] == "fur" and any(r["kind"] == "words" and "peacock" in r["text"] for r in ph["why"]["tail"])


@pytest.mark.parametrize("who, change", [("giraffe", "longer"), ("horse", "longer"), ("brown_bear", "shorter")])
def test_a_borrowed_neck_is_as_long_as_its_animal_carries_it(who, change):
    from backend.phenotype import build
    base = {"concept_type": "ordinary", "sources": ["grey_wolf"], "species_like": "grey_wolf", "head_like": "grey_wolf", "coat_like": "grey_wolf", "limb_like": "grey_wolf"}
    before, after = build(base)["plan"]["trunk"]["neck"], build({**base, "edits": [{"do": "neck", "from": who}]})["plan"]["trunk"]["neck"]
    assert after["length"] > before["length"] * 1.3 if change == "longer" else after["length"] < before["length"] * .9 and after["girth"] > before["girth"] * 1.2
