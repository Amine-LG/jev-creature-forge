"""The body builder: blending, ecology, authority of explicit words, switching, edits and looks. No network."""
import base64
import json
from pathlib import Path

import pytest

from backend.edits import DIALS, PAINTS, SWITCHES, apply_answers, edit_questions, switch
from backend.errors import InvalidOperation
from backend.looks import decode_image, verdict
from backend.migrations import CURRENT_GENOME_VERSION, FAMILY_ANIMAL, migrate_genome
from backend.phenotype import ASSETS, AXES, COLORS, REGIONS, alternatives, build
from backend.schema import GENES
from backend.species import NONE, blend_weights, library, options, plan_of

ROOT = Path(__file__).resolve().parents[1]


def creature(species="grey_wolf", p=None, **genes):
    return {"species_like": species, "likeness": {"species_like": p or {species: 1.0}}, "concept_type": "ordinary", **genes}


def test_library_is_large_and_complete():
    animals = library()
    assert len(animals) >= 100
    for key, animal in animals.items():
        assert animal["measures"]["body_cm"] > 0 and animal["measures"]["mass_kg"] > 0, key
        assert animal["sources"]["url"].startswith("https://en.wikipedia.org/wiki/"), key
        assert set(animal["ecology"]) == {"habitat", "climate", "diet", "lifestyle"}
        assert animal["ecology"]["habitat"] in GENES["habitat"].options or animal["ecology"]["habitat"] == "lake"


def test_wolf_is_a_wolf_not_an_average_canine():
    weights = blend_weights({"grey_wolf": .93, "coyote": .04, "red_fox": .03})
    assert weights == {"grey_wolf": 1.0}


def test_probabilities_become_weights_within_one_family_only():
    weights = blend_weights({"horse": .5, "red_deer": .3, "donkey": .2})
    assert set(weights) == {"horse", "donkey"}
    assert weights["horse"] == pytest.approx(.5 / .7) and sum(weights.values()) == pytest.approx(1)


def test_blend_lies_between_its_parents():
    wolf, fox = build(creature()), build(creature("red_fox"))
    both = build(creature("grey_wolf", {"grey_wolf": .5, "red_fox": .5}))
    for axis in ("ear_length", "muzzle_width", "tail_thickness"):
        low, high = sorted((wolf["axes"][axis], fox["axes"][axis]))
        assert low < both["axes"][axis] < high
    assert wolf["height_m"] > both["height_m"] > fox["height_m"]


def test_the_base_animal_keeps_the_sculpted_proportions():
    assert all(abs(v) < .02 for v in build(creature())["axes"].values())


def test_phenotype_covers_every_axis_and_region():
    body = build(creature("arctic_fox"))
    assert set(body["axes"]) == set(AXES) and set(body["coat"]) == set(REGIONS)
    assert all(len(row) == 12 and all(0 <= x <= 1 for x in row) for row in body["coat"].values())


def test_ecology_changes_anatomy_only_where_it_differs_from_the_animals_own():
    same = build(creature(climate="cold")); hot = build(creature(climate="hot"))
    plain = build(creature())
    assert same["axes"] == plain["axes"]
    assert hot["axes"]["ear_length"] > plain["axes"]["ear_length"]
    assert hot["coat"]["flank"][3] < plain["coat"]["flank"][3]
    assert any(w["kind"] == "ecology" and "hot" in w["text"] for w in hot["why"]["ears"])


def test_explicit_words_win_over_species_and_ecology():
    genome = creature(climate="arctic", ear_scale=4.0, primary_color="orange")
    said = [{"gene": "ear_scale", "origin": "explicit"}, {"gene": "primary_color", "origin": "explicit"}]
    asked, silent = build(genome, said), build(genome, [])
    assert asked["axes"]["ear_length"] > .4 and silent["axes"]["ear_length"] < 0
    assert asked["coat"]["saddle"][0] > asked["coat"]["saddle"][2] * 3          # orange, not grey
    assert any(w["kind"] == "explicit" for w in asked["why"]["ears"])


def test_age_and_condition_are_visible():
    young, old = build(creature(life_stage="young")), build(creature(life_stage="old", condition="scarred"))
    plain = build(creature())
    assert young["axes"]["head_size"] > .2 and young["height_m"] < plain["height_m"] * .6
    assert old["state"]["scars"] == 1 and old["coat"]["forehead"][0] > plain["coat"]["forehead"][0]


def test_families_without_a_real_body_say_so():
    body = build(creature("red_king_crab"))
    assert body["asset"] is None and "2D drawing" in body["fallback"]
    assert build({"species_like": NONE})["asset"] is None


def test_every_declared_asset_exists():
    for asset, base, height in ASSETS.values():
        assert (ROOT / "static/assets3d/families" / f"{asset}.glb").is_file()
        assert base in library() and height > 0


def test_likeness_options_follow_the_body_plan():
    canines = options("canine")
    assert "grey_wolf" in canines and "lion" not in canines and NONE in canines
    assert all(plan_of(k) == "canine" for k in canines if k != NONE)


HISTORY = [{"gene": "species_like", "label": "Closest real animal", "primitive": "choice", "origin": "inferred", "probabilities": {"coyote": .46, "grey_wolf": .41, "dhole": .13}},
           {"gene": "primary_color", "label": "Primary color", "primitive": "choice", "origin": "explicit", "probabilities": {"black": .5, "gray": .5}}]


def test_runner_up_is_offered_and_switched_from_stored_probabilities():
    genome = creature("coyote", HISTORY[0]["probabilities"], head_like="coyote", primary_color="black")
    offers = alternatives(genome, HISTORY)
    assert [o["gene"] for o in offers] == ["species_like"] and offers[0]["options"][1]["value"] == "grey_wolf"
    switched, history = switch(genome, HISTORY, "species_like", "grey_wolf")
    assert switched["species_like"] == switched["head_like"] == "grey_wolf"
    assert history[-1]["origin"] == "switched" and len(history) == 3
    assert max(build(switched, history)["species"], key=build(switched, history)["species"].get) == "grey_wolf"


def test_switching_refuses_unasked_answers_and_explicit_words():
    with pytest.raises(InvalidOperation):
        switch(creature("coyote"), HISTORY, "species_like", "lion")
    with pytest.raises(InvalidOperation):
        switch(creature("coyote", primary_color="black"), HISTORY, "primary_color", "gray")


def answer(choice, p=.9):
    return {"choice": choice, "probabilities": {choice: p, "unchanged": 1 - p}, "confidence": p}


def test_plain_edit_moves_only_what_was_asked():
    genome = creature(ear_scale=2.0, leg_length=2.0, bulk=2.0, life_stage="unspecified")
    answers = {"how_much": {"score": 1.0}, "leg_length": answer("increase"), "bulk": answer("decrease"), "life_stage": answer("old"),
               "ear_scale": answer("unchanged"), "tail_length": answer("increase", .4)}
    updated, changes = apply_answers(genome, answers)
    assert {c["gene"] for c in changes} == {"leg_length", "bulk", "life_stage"}
    assert updated["leg_length"] > 2 > updated["bulk"] and updated["life_stage"] == "old"
    assert {k: v for k, v in updated.items() if k not in {"leg_length", "bulk", "life_stage"}} == {k: v for k, v in genome.items() if k not in {"leg_length", "bulk", "life_stage"}}
    before, after = build(genome), build(updated, changes)
    assert after["axes"]["leg_length"] > before["axes"]["leg_length"] and after["axes"]["bulk"] < before["axes"]["bulk"]
    assert after["axes"]["ear_length"] == before["axes"]["ear_length"]


def test_edit_questions_are_authored_genes():
    questions = edit_questions()
    assert set(questions) == {*DIALS, *SWITCHES, *PAINTS, "how_much"}
    assert all("unchanged" in q["criteria"] for k, q in questions.items() if k != "how_much")
    assert all(c in COLORS or c == "unchanged" for c in questions["primary_color"]["criteria"])


def test_version_three_creatures_open_as_real_animals():
    old = {"anatomy_family": "canine", "head_family": "canine", "body_family": "canine", "limb_family": "canine", "appendage_family": "canine", "needs_appearance": True, "neck_adornment": "none", "neck_adornment_scale": 0.0, "primary_color": "black"}
    new, version = migrate_genome(old)
    assert version == CURRENT_GENOME_VERSION == 4
    assert {k: new[k] for k in old} == old                                       # nothing recorded was touched
    assert new["species_like"] == "grey_wolf" and new["climate"] == "unspecified"
    assert build(new, [{"gene": "primary_color", "origin": "explicit"}])["asset"] == "canine"
    assert migrate_genome(new)[0] == new
    assert all(animal in library() for animal in FAMILY_ANIMAL.values())


def test_a_look_reports_and_never_edits():
    answers = {"reads_as": {"choice": "coyote", "probabilities": {"coyote": .7, "grey_wolf": .3}}, "limbs_attached": {"noul": .97}, "floating_parts": {"noul": .02}, "looks_real": {"score": 2.8}}
    result = verdict(answers, "grey_wolf")
    assert not result["ok"] and "coyote" in result["problems"][0] and "genome" not in result
    assert verdict({**answers, "reads_as": {"choice": "grey_wolf", "probabilities": {"grey_wolf": .9}}}, "grey_wolf")["ok"]


def test_only_real_pictures_are_accepted():
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 20
    assert decode_image("data:image/png;base64," + base64.b64encode(png).decode()) == png
    for bad in ("not base64!", base64.b64encode(b"<svg></svg>").decode()):
        with pytest.raises(InvalidOperation):
            decode_image(bad)


def test_species_file_is_valid_json_with_named_licence():
    raw = json.loads((ROOT / "backend/species.json").read_text(encoding="utf-8"))
    assert all(s["sources"]["licence"] == "CC BY-SA 4.0" for s in raw.values())
