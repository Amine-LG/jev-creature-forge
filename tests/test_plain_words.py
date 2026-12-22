"""Every sentence about a creature is one a person would say, and the way it dances comes from Jev or says that it does not."""
import pytest

from backend.card import DANCES
from backend.phenotype import build
from backend.plainly import plain
from backend.schema import GATE_GENE_IDS, GENES
from backend.species import library


@pytest.mark.parametrize("raw, said", [("Proportions measured from a arctic fox", "Proportions measured from an arctic fox"), ("Main colour cobalt", "Mostly blue"), ("6 eyes, each with its own lids", "Six eyes, each with its own lids"),
    ("Two legs of common frog", "Two legs of a frog"), ("Colours measured from a goliath birdeater", "Colours measured from a spider"), ("About 1.1 m at the shoulder", "About 1.1 m at the shoulder")])
def test_reasons_are_plain(raw, said): assert plain(raw) == said and plain(said) == said


def test_no_reason_of_any_real_animal_keeps_a_wrong_article():
    import re
    for animal in library():
        ph = build({"concept_type": "ordinary", "sources": [animal], **{k: animal for k in ("species_like", "head_like", "coat_like", "limb_like")}})
        for rows in ph["why"].values():
            for r in rows: assert not re.search(r"\ba (?:[aeio])", r["text"]) and not re.match(r"\d+ (?:jointed|eyes|free)", r["text"]), r["text"]


def test_the_dance_is_asked_with_the_temper_and_marked():
    assert "dance" in GATE_GENE_IDS and set(GENES["dance"].options) == {"groovy", "robot", "stomp", "elegant", "chaotic"} == set(DANCES.values()) and set(DANCES) == set(GENES["temperament"].options)
    old = build({"temperament": "noble"})["manner"]; assert (old["dance"], old["dance_from"], old["dance_sure"]) == ("elegant", "code", None)
    odds = {"stomp": .7, "groovy": .2, "robot": .1}; new = build({"temperament": "noble", "dance": "stomp"}, [{"gene": "dance", "value": "stomp", "origin": "inferred", "probabilities": odds}])["manner"]
    assert (new["dance"], new["dance_from"], new["dance_sure"], new["dance_odds"]) == ("stomp", "jev", .7, odds)
