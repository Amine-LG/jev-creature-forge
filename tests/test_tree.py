"""Who decides about a new creature: Jev, and nobody else. The answers here are authored, not Jev's."""
import json
import re
from pathlib import Path

import pytest

from backend import bodies, forge, tree
from backend.bodyplan import BOOKS  # noqa: F401  (every book of bodies loads)
from backend.revise import there
from backend.schema import GENES
from backend.species import library
from jev_stub import Jev, collect, forged, jev, parts  # noqa: F401  (fixture)

WOLF = dict(request_kind="real", source_1="grey_wolf")
CROSS = dict(request_kind="cross", source_1="human", source_2="domestic_goat", cross_kind="swapped", body_scheme="upright_two_legs", owner_head="human", owner_torso="human", owner_front_limbs="human", owner_hind_limbs="domestic_goat", owner_skin="human", owner_tail="none", owner_extras="domestic_goat")


def test_without_a_key_nothing_is_forged(monkeypatch):
    monkeypatch.setattr(forge, "get_api_key", lambda: "")
    with pytest.raises(RuntimeError, match="key"): collect(forge.generate("a grey wolf"))


@pytest.mark.parametrize("words", ["a red dragon with four horns and a blue tail", "a wolf crossed with an owl", "a giant glass deer in a red shirt"])
def test_words_alone_decide_nothing(jev, words):
    """The same quiet answers give the same creature, whatever stands in the sentence: no code reads it."""
    want = forged("nothing in particular", request_kind="invented", body_idea="beast"); got = forged(words, request_kind="invented", body_idea="beast")
    bare = lambda d: {k: v for k, v in d["genome"].items() if k != "card"}                  # the nine names on offer are drawn from the sentence
    assert bare(got) == bare(want) and got["phenotype"]["plan"] == want["phenotype"]["plan"]


def test_the_answers_of_another_creature_make_another_creature(jev):
    words = "a grey wolf"; mine = forged(words, **WOLF); other = forged(words, request_kind="real", source_1="common_octopus", dance="robot", home="water")
    assert mine["genome"]["sources"] == ["grey_wolf"] and other["genome"]["sources"] == ["common_octopus"]
    assert mine["phenotype"]["plan"] != other["phenotype"]["plan"] and other["phenotype"]["habitat"] == "water" and other["phenotype"]["manner"]["dance"] == "robot"


@pytest.mark.parametrize("says, most", [(WOLF, 2), (CROSS, 3), (dict(request_kind="idea", body_idea="bird"), 3), (dict(request_kind="invented", source_1="lion", tells_0="head", mostly_0=.1), 3)])
def test_calls(jev, says, most):
    done = forged("anything", **says); assert done["type"] == "done" and len(jev.calls) == most
    assert set(GENES) <= set(done["genome"]) and all(q.get("criteria") for c in jev.calls for q in c["questions"].values())


def test_what_is_no_creature_stops_after_one_call(jev):
    out = forged("write a sorting algorithm", request_kind="not_a_creature"); assert out["type"] == "rejected" and len(jev.calls) == 1 and "no creature" in out["reason"]


def test_later_questions_see_the_earlier_answers(jev):
    forged("a goat man", **CROSS, temperament="fierce", made_of="stone"); state = jev.calls[-1]["state"]
    assert "goat" in state["its_body"] and state["its_temper"].startswith("Fierce") and state["made_of"].startswith("Stone") and "dance" in jev.calls[-1]["questions"]
    assert set(jev.calls[0]["state"]) == {"description"}


@pytest.mark.parametrize("key", bodies.offered())
def test_every_imagined_body_can_be_chosen_and_built(jev, key):
    done = forged("whatever it is", request_kind="invented", body_idea=key, surface="scales", primary_color="violet"); own = bodies.built(key)
    assert done["type"] == "done" and done["genome"]["body_idea"] == key and done["phenotype"]["plan"]["trunk"]
    plan = done["phenotype"]["plan"]; used = {plan["trunk"]["part"], *(h["part"] for h in plan["heads"]), *(l["part"] for l in plan["limbs"]), *([plan["tail"]["part"]] if plan.get("tail") else [])}; assert used <= parts(), used - parts()
    if "like" in own: assert done["genome"]["sources"] == [own["like"]]
    if "scheme" in own: assert done["genome"]["body_scheme"] == own["scheme"] and done["genome"]["leg_count"] == own["legs"]


def test_an_idea_is_never_offered_a_person(jev):
    forged("Monday morning", request_kind="idea"); assert not {"person", "half_beast"} & set(jev.calls[1]["questions"]["body_idea"]["criteria"])
    forged("a sleepless king of moths", request_kind="invented"); assert "person" in jev.calls[1]["questions"]["body_idea"]["criteria"]


@pytest.mark.parametrize("says, check", [
    (dict(say_wings="bat"), lambda ph: ph["parts"]["wings"]), (dict(say_horns="branching"), lambda ph: ph["parts"]["horns"]), (dict(count_legs="six"), lambda ph: sum(l["role"] == "leg" for l in ph["plan"]["limbs"]) in {3, 6}),
    (dict(say_nose="trunk"), lambda ph: there(ph, "trunk")), (dict(say_tail="bare"), lambda ph: not there(ph, "tail")), (dict(colour_eyes="cobalt"), lambda ph: ph["eye"]["iris"][2] > ph["eye"]["iris"][0]), (dict(made_of="glass"), lambda ph: "glass" in json.dumps(ph.get("looks"))),
    (dict(say_pattern="stripes", colour_markings="white"), lambda ph: ph["pattern"] == "stripes" and min(ph["ink"][:3]) > .5)])
def test_what_jev_reads_in_the_words_arrives(jev, says, check): assert check(forged("a wolf as said", **WOLF, **says)["phenotype"])


HALVES = {"faun": ("domestic_goat", "upright_two_legs"), "centaur": ("horse", "stacked_torso"), "mermaid": ("atlantic_salmon", "swimmer"), "naga": ("king_cobra", "long_limbless"), "spider": ("goliath_birdeater", "stacked_torso"), "frog": ("common_frog", "upright_two_legs"), "octopus": ("common_octopus", "ring_of_arms")}
UPPER = dict(request_kind="cross", source_1="human", owner_head="human", owner_torso="human", owner_front_limbs="human")


@pytest.mark.parametrize("who", ["man", "woman"])
@pytest.mark.parametrize("skin", ["human", "animal", "mix"])
@pytest.mark.parametrize("half", HALVES)
def test_a_person_is_always_covered(jev, half, skin, who):
    """Nobody mentions clothes and Jev names no colour for them: a person's chest is covered all the same."""
    animal, stance = HALVES[half]; says = {**UPPER, "source_2": animal, "cross_kind": "blended" if half == "frog" else "swapped" if stance == "upright_two_legs" else "stacked", "body_scheme": stance, "owner_hind_limbs": animal, "owner_skin": {"human": "human", "animal": animal}.get(skin, "mix")}
    covered(forged("someone", **says, figure=who)["phenotype"])


@pytest.mark.parametrize("stuff", ["flesh", "stone", "glass", "energy", "smoke", "slime"])
@pytest.mark.parametrize("surface", ["skin", "fur", "scales", "feathers"])
@pytest.mark.parametrize("says", [dict(request_kind="real", source_1="human"), dict(request_kind="real", source_1="human", figure="woman"), dict(request_kind="invented", body_idea="person"), dict(request_kind="invented", body_idea="half_beast")], ids=["man", "woman", "invented person", "invented half"])
def test_a_person_of_any_kind_is_covered(jev, says, surface, stuff): covered(forged("someone", **says, surface=surface, made_of=stuff)["phenotype"])


def covered(ph: dict) -> None:
    from backend.clothes import drawn
    from backend.revise import person
    if not person(ph["plan"]): return                                       # the builder gave it no person's trunk
    assert ph.get("clothes"), ph["plan"]["trunk"]
    bare = {**json.loads(json.dumps(ph)), "clothes": None}; other = drawn({**json.loads(json.dumps(ph)), "clothes": {**ph["clothes"], "color": [.9, .1, .7]}}); rows = lambda p: [(p["second"] or p)["coat"][r] for r in ("flank", "saddle", "belly")] + [p["coat"][r] for r in ("flank", "saddle", "belly")]
    assert rows(other) != rows(bare)                                        # and the cloth really is on it


def test_an_animal_that_only_lends_a_part_leaves_the_body_alone(jev):
    says = dict(request_kind="cross", source_1="domestic_cat", source_2="african_elephant", cross_kind="swapped", body_scheme="standing_on_legs", tells_0="body", tells_1="trunk", **{r: "domestic_cat" for r in tree.REGIONS if r != "owner_extras"})
    done = forged("a cat with the trunk of an elephant", **says); assert done["genome"]["sources"] == ["domestic_cat"] and there(done["phenotype"], "trunk")


def test_animal_legs_start_slim_under_the_hips_of_a_person(jev):
    from backend.phenotype import build
    man = forged("a man", request_kind="real", source_1="human"); edited = build({**man["genome"], "edits": [{"do": "legs", "from": "domestic_goat"}]}, man["decisions"]); born = forged("a goat man", **CROSS, tells_1="legs")["phenotype"]
    for ph in (edited, born): assert [(l["part"], l["under"], l["thick"], l["root"]) for l in ph["plan"]["limbs"] if l["role"] == "leg"] == [("hind_ungulate", True, .62, .35)]


def test_a_cross_stands_as_jev_says(jev):
    up = forged("a goat man", **CROSS); down = forged("a goat man", **{**CROSS, "body_scheme": "standing_on_legs"})
    assert up["genome"]["body_scheme"] == "upright_two_legs" and down["genome"]["body_scheme"] == "standing_on_legs" and up["phenotype"]["plan"] != down["phenotype"]["plan"]


def test_where_nothing_fits_the_closest_is_built_and_said(jev):
    assert "closest" in forged("a quokka", request_kind="real", source_1="red_kangaroo", same_0=.1)["note"]
    assert "None of the bodies" in forged("a knot in time", request_kind="idea", body_fits=.1)["note"] and "no place" in forged("a wolf", **WOLF, home_fits=.1)["note"]
    assert "lantern" in forged("a wolf with a lantern", **WOLF, say_thing="lantern")["note"] and forged("a wolf", **WOLF)["note"] is None


def test_place_voice_and_dance_are_jevs(jev):
    done = forged("a wolf", **WOLF, home="volcano", voice="chime", dance="moonwalk", temperament="noble"); m = done["phenotype"]["manner"]
    assert done["phenotype"]["habitat"] == "volcano" and m["voice"] == "chime" and m["dance"] == "moonwalk"


def test_the_page_gets_the_questions_as_they_are_answered(jev):
    Jev.says = {**CROSS, "say_wings": "bat"}; events = collect(forge.generate("a goat man with wings")); rows = [e for e in events if e["type"] == "decisions"]
    assert [e["stage"] for e in rows] == ["request", "words", "body", "person"] and events[-1]["tree"] == [{k: v for k, v in e.items() if k != "type"} for e in rows]
    for item in (i for e in rows for i in e["items"]):
        assert item["value"] in item["options"] and item["ask"].endswith(("?", ".")) and "`" not in item["ask"] and item["source"] == "jev" and 0 <= item["sure"] <= 1 and all(len(o) <= 61 for o in item["options"])
    assert events[-1]["genome"]["dance"] in GENES["dance"].options


def test_every_animal_can_be_named_by_jev():
    options = tree.source_questions()["source_1"]["criteria"]; assert set(library()) <= set(options) and "human" in options and "none_of_these" in options


@pytest.mark.parametrize("animal", sorted(library()))
def test_every_animal_jev_can_name_is_built(jev, animal):
    done = forged("an animal", request_kind="real", source_1=animal); ph = done["phenotype"]; legs = {"none": 0, "two": 1, "four": 2, "six": 3, "eight": 4, "ten": 5}[done["genome"]["leg_count"]]
    assert done["genome"]["sources"] == [animal] and ph["plan"]["trunk"]["part"] and len([l for l in ph["plan"]["limbs"] if l["role"] == "leg"]) in {legs, legs - 1 if legs == 3 else legs}, (legs, ph["plan"]["limbs"])      # the front pair of a mantis grasps


def test_the_path_to_a_creature_holds_no_word_rules():
    root = Path(__file__).parents[1] / "backend"
    for name in ("forge.py", "tree.py", "bodies.py"):
        text = (root / name).read_text(); assert not re.search(r"from \.(constraints|scopes|firstwords) import|\bre\.(search|match|sub|fullmatch)\(", text), name
