"""Animals with a sculpture of their own: new creatures get it, saved ones keep the body they had."""
import json
from pathlib import Path

from backend.tales import stand_in
from backend.figures import FIGURES
from backend.phenotype import build

GALLERY = Path(__file__).resolve().parents[1] / "static/gallery"


def test_a_creature_from_before_keeps_its_parts():
    new = {part for row in FIGURES.values() for place in ("body", "head", "tail") if (part := (row.get(place) or {}).get("part")) and "feline" not in part}
    before = [(f, c) for f in GALLERY.glob("*.json") if isinstance(c := json.loads(f.read_text()), dict) and c.get("genome") and not c["genome"].get("sculpted")]; assert len(before) >= 20
    for f, c in before:
        assert not new & set(json.dumps(build(c["genome"], c["decisions"])["plan"]).split('"')), f.stem


def test_a_feeling_moves_the_face_and_draws_no_brow_on_the_fur():
    base = {"species_like": "domestic_cat", "anatomy_family": "feline", "body_plan": "quadruped", "concept_type": "ordinary", "sculpted": 1}
    calm = build(base, []); angry = build({**base, "edits": [{"do": "look", "value": "furious"}]}, []); head = angry["plan"]["heads"][0]
    assert calm["plan"]["heads"][0]["part"] == "head_cat" and head["axes"]["jaw"] > .5 and head["axes"]["snarl"] > .5 and head["fold"] > .5
    assert "brow" not in angry["look"] and angry["plan"]["eyes"]["frown"] > 0 and build({**base, "sculpted": None}, [])["plan"]["heads"][0]["part"] != "head_cat"


def test_an_animal_on_two_legs_keeps_its_arms():
    for animal in ("lion", "tiger", "domestic_cat"):
        base = {"species_like": animal, "anatomy_family": "feline", "body_plan": "biped", "stance": "upright", "concept_type": "ordinary", "sculpted": 1}; row = FIGURES[animal]
        plan = {"trunk": {"part": "bust_human", "beast": True, "arms": {}}, "limbs": [{"part": "hind_feline", "role": "leg", "at": 0.0, "length": .8, "thick": .9}], "heads": [{"part": "head_feline"}], "eyes": {}, "tail": {"part": "tail_feline", "lift": -.35}}
        from backend.bodyplan import Answers
        from backend.figures import shape
        state = {}; shape(plan, Answers(base, []), state); assert plan["trunk"]["part"] == "bust_human" and "arms" in plan["trunk"] and plan["limbs"][0]["length"] == .8
        assert plan["limbs"][0]["part"] == row["legs"]["hind"] and plan["heads"][0]["part"] == row["head"]["part"] and plan["tail"]["lift"] == -.35 and state["dress"]


def test_a_little_one_has_the_shape_of_a_little_one():
    base = {"species_like": "domestic_cat", "anatomy_family": "feline", "body_plan": "quadruped", "concept_type": "ordinary", "sculpted": 1}; grown, little = (build({**base, "life_stage": stage}, [])["plan"] for stage in ("unspecified", "young"))
    assert little["heads"][0]["size"] > 1.2 * grown["heads"][0]["size"] and little["trunk"]["length"] < .9 * grown["trunk"]["length"] and little["limbs"][0]["length"] < .8 * grown["limbs"][0]["length"] and little["tail"]["length"] < .7 * grown["tail"]["length"]


def test_every_cat_has_a_body_of_its_own():
    import itertools
    look = lambda n: {k: v for k, v in FIGURES[n].items() if k not in {"id", "words", "tall"}}
    cats = [m for g in json.loads((GALLERY.parents[1] / "library/groups.json").read_text()) if g["id"] == "cats" for m in g["members"]]; assert set(cats) <= set(FIGURES)
    for one, other in itertools.combinations(cats, 2): assert look(one) != look(other), (one, other)


def test_an_animal_on_its_own_body_has_the_sizes_of_its_row():
    look = lambda animal, family, **more: build({"species_like": animal, "anatomy_family": family, "body_plan": "quadruped", "concept_type": "ordinary", "sculpted": 1, **more}, [])["plan"]
    for animal in ("domestic_cat", "siamese_cat", "persian_cat", "lion", "tiger", "cheetah"): assert look(animal, "feline")["heads"][0]["size"] == FIGURES[animal]["head"].get("size", 1.0), animal
    from backend.figures import YOUNG
    assert look("domestic_cat", "feline", life_stage="young")["heads"][0]["size"] == round(FIGURES["domestic_cat"]["head"]["size"] * YOUNG["head"]["size"], 3)
    from tests.test_questions import compile, told
    made = compile(told("a T. rex", kind="real", meant="yes", group_1="dinosaurs", animal_1="tyrannosaurus", age="grown")[0]); rex = build(made["genome"], made["decisions"])["plan"]; arms = [l for l in rex["limbs"] if l["role"] == "arm"]
    assert rex["heads"][0]["size"] == 1.0 and rex["heads"][0]["pitch"] == FIGURES["tyrannosaurus"]["head"]["pitch"] and arms and all(l["length"] == 1.4 for l in arms)          # its own skull, and its small arms just long enough to be seen


def test_every_animal_that_can_be_chosen_is_described():
    species, groups = (json.loads((GALLERY.parents[1] / p).read_text()) for p in ("backend/species.json", "library/groups.json"))
    assert not [m for g in groups for m in g["members"] if stand_in(m) not in species and m not in {"human", "woman", "mermaid", "minotaur", "gorgon", "ghost"} and not g.get("wears")]          # the peoples of legend are people, measured in figures_people.json


def test_every_dog_is_a_dog_of_its_own():
    breeds = ("domestic_dog", "dachshund", "pug", "english_bulldog", "chihuahua", "golden_retriever", "german_shepherd", "poodle", "jack_russell_terrier", "beagle", "pembroke_corgi", "siberian_husky", "dalmatian"); seen = {}
    for n in breeds:
        ph = build({"species_like": n, "anatomy_family": "canine", "body_plan": "quadruped", "concept_type": "ordinary", "sculpted": 1}, []); p = ph["plan"]
        assert not ph["parts"].get("whiskers"), n                                     # a dog has no long whiskers of a cat
        seen[n] = (p["trunk"]["part"], p["trunk"]["length"], p["heads"][0]["part"], str(p["heads"][0]["axes"]), p["limbs"][0]["length"], p["tail"]["length"], p["tail"]["lift"])
    assert len(set(seen.values())) == len(breeds), "two breeds with one body"


def test_the_stripes_of_an_orange_tabby_can_be_seen():
    from backend.phenotype import seen_marks
    flank = [.55, .15, .026]; ph = {"pattern": "stripes", "ink": [.5487, .137, .0123], "coat": {"flank": [*flank, .01]}}; seen_marks(ph)
    assert max(ph["ink"]) < .6 * max(ph["coat"]["flank"][:3])
    clear = {"pattern": "stripes", "ink": [.01, .01, .01], "coat": {"flank": [*flank, .01]}}; seen_marks(clear); assert clear["ink"] == [.01, .01, .01]


def test_a_fat_animal_has_a_belly_of_its_own():
    base = {"species_like": "domestic_cat", "anatomy_family": "feline", "body_plan": "quadruped", "concept_type": "ordinary", "sculpted": 1}
    fat = build({**base, "built": [{"do": "scale", "part": "weight", "by": 1.7, "who": "words"}]}, [])["plan"]["trunk"]; assert fat["belly"] > 1.15 and "belly" not in build(base, [])["plan"]["trunk"]


def test_land_animals_stand_on_bodies_of_their_own():
    kind = lambda n, f, **k: build({"species_like": n, "anatomy_family": f, "body_plan": "quadruped", "concept_type": "ordinary", "sculpted": 1, **k}, [])
    one, two = kind("dromedary", "ungulate", appendage_like="dromedary"), kind("bactrian_camel", "ungulate", appendage_like="bactrian_camel")
    assert (one["plan"]["trunk"]["part"], two["plan"]["trunk"]["part"]) == ("trunk_camel", "trunk_bactrian")
    for ph in (one, two): assert not [b for b in ph["plan"].get("back") or [] if b["kind"] == "hump"] and "humped" not in ph["plan"]["trunk"]          # the sculpture has its hump: a second one is not put on top
    limbs = kind("red_kangaroo", "marsupial")["plan"]["limbs"]; assert sorted(l["role"] for l in limbs) == ["arm", "leg"] and next(l for l in limbs if l["role"] == "leg")["bounds"]
    for n in ("european_rabbit", "brown_hare"): assert all(l["bounds"] for l in kind(n, "small_mammal")["plan"]["limbs"]), n          # they hop
    low, high = kind("european_rabbit", "small_mammal"), kind("brown_hare", "small_mammal"); assert high["plan"]["limbs"][0]["length"] > 1.2 * low["plan"]["limbs"][0]["length"]
    assert kind("highland_cow", "bovine")["parts"]["horns"]["kind"] == "wide" and kind("cattle", "bovine")["parts"]["horns"]["kind"] == "cow"
    ape = kind("western_gorilla", "primate")["plan"]; assert ape["trunk"]["part"] == "trunk_gorilla" and not ape.get("tail")


def test_a_gorilla_walks_on_its_knuckles_until_it_has_something_to_do():
    base = {"species_like": "western_gorilla", "head_like": "western_gorilla", "limb_like": "western_gorilla", "concept_type": "ordinary", "body_scheme": "upright_two_legs", "leg_count": "two", "arm_count": "two", "has_tail": False, "sculpted": 1}
    calm = build(base, [])["plan"]; assert calm["trunk"]["part"] == "trunk_gorilla" and [l["part"] for l in calm["limbs"]] == ["fore_gorilla", "hind_gorilla"] and "figure" not in calm
    held = build({**base, "built": [{"do": "wear", "value": "hat"}]}, [])["plan"]; assert held["trunk"].get("beast") and held["trunk"]["width"] > 1.2          # with hands to hold and a chest to dress


def test_animals_sculpted_here_wear_their_own_armour():
    kind = lambda n, f, **k: build({"species_like": n, "anatomy_family": f, "body_plan": "quadruped", "concept_type": "ordinary", "sculpted": 1, **k}, [])
    shell = kind("nine_banded_armadillo", "small_mammal", appendage_like="nine_banded_armadillo"); assert shell["plan"]["trunk"]["part"] == "trunk_armadillo" and not [b for b in shell["plan"]["back"] if b["kind"] == "shell"] and shell["pattern"] == "none"          # its bands are carved, not painted
    for n, part in (("african_elephant", "elephant"), ("woolly_mammoth", "elephant"), ("brown_throated_sloth", "sloth"), ("ground_pangolin", "pangolin"), ("european_mole", "mole")): assert kind(n, "small_mammal")["plan"]["trunk"]["part"] == f"trunk_{part}", n
    assert kind("african_elephant", "proboscidean", surface="skin")["state"]["hide"] and "hide" not in kind("domestic_cat", "feline")["state"]
