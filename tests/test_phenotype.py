"""The body builder: blending, ecology, authority of explicit words, switching, edits and looks. No network."""
import base64
import json
import re
from pathlib import Path

import pytest

from backend.edits import DIALS, PAINTS, SWITCHES, apply_answers, edit_questions, switch
from backend.errors import InvalidOperation
from backend.looks import decode_image, verdict
from backend.migrations import CURRENT_GENOME_VERSION, FAMILY_ANIMAL, migrate_genome
from backend.constraints import extract_constraints
from backend.phenotype import COLORS, REGIONS, alternatives, build, provenance, without_jev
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


def invented(**genes):
    """A creature nobody has seen, with every answer recorded as Jev's."""
    genome = {"concept_type": "described", "species_like": NONE, **genes}
    return genome, [{"gene": k, "origin": "inferred", "primitive": "choice", "probabilities": {}} for k in genome]


def test_measured_animals_differ_in_proportion_not_in_model():
    wolf, fox = build(creature()), build(creature("fennec_fox"))
    assert wolf["plan"]["trunk"]["part"] == fox["plan"]["trunk"]["part"]
    assert fox["plan"]["heads"][0]["axes"]["ear_length"] > wolf["plan"]["heads"][0]["axes"]["ear_length"] + .5
    assert fox["height_m"] < wolf["height_m"]


def test_no_finished_model_can_be_named_anywhere():
    """Every creature is a plan of parts. No file on disk, and no field in the answer, is a whole animal."""
    parts = {p.stem for p in (ROOT / "static/assets3d/parts").glob("*.glb")}
    assert not (ROOT / "static/assets3d/families").exists()
    assert all(re.match(r"(head|trunk|fore|hind|tail)_|antler$", p) for p in parts), parts
    for species in ("grey_wolf", "lion", "brown_bear", "red_deer", "horse"):
        body = build(creature(species)); text = json.dumps(body["plan"])
        assert "asset" not in body and species not in text and ".glb" not in text
        assert {body["plan"]["trunk"]["part"], body["plan"]["heads"][0]["part"], *(l["part"] for l in body["plan"]["limbs"])} <= parts


def test_every_plan_uses_known_parts():
    parts = {p.stem for p in (ROOT / "static/assets3d/parts").glob("*.glb")} | {"tentacle", "flipper", "stalk"}
    for role in GENES["role"].options:
        for medium in GENES["medium"].options:
            for legs in ("none", "two", "four", "six", "eight"):
                genome, history = invented(role=role, medium=medium, leg_count=legs)
                plan = build(genome, history)["plan"]
                used = {plan["trunk"]["part"], *(h["part"] for h in plan["heads"]), *(l["part"] for l in plan["limbs"])} | ({plan["tail"]["part"]} if plan.get("tail") else set())
                assert used <= parts, (role, medium, legs, used - parts)


def test_phenotype_covers_every_region():
    body = build(creature("arctic_fox"))
    assert set(body["coat"]) == set(REGIONS)
    assert all(len(row) == 12 and all(0 <= x <= 1 for x in row) for row in body["coat"].values())


def test_life_in_the_dark_closes_the_eyes_and_opens_the_ears():
    genome, history = invented(light_level="lightless", main_sense="hearing", role="ambusher", leg_count="six")
    dark = build(genome, history); genome, history = invented(light_level="bright", main_sense="sight", role="ambusher", leg_count="six"); day = build(genome, history)
    assert dark["plan"]["eyes"]["count"] == 0 and day["plan"]["eyes"]["count"] == 2
    assert dark["plan"]["heads"][0]["axes"]["ear_length"] > day["plan"]["heads"][0]["axes"]["ear_length"] + .3
    assert dark["coat"]["flank"][0] > day["coat"]["flank"][0]                       # pigment is lost
    assert len([l for l in dark["plan"]["limbs"] if l["role"] == "leg"]) == 3


def test_jevs_no_legs_is_respected_in_water():
    genome, history = invented(medium="deep_water", leg_count="none", movement="swim")
    body = build(genome, history)
    assert [l["part"] for l in body["plan"]["limbs"]] == ["flipper"] and body["plan"]["tail"]["fin"]
    assert body["scene"]["water"] > 0


@pytest.mark.parametrize("gene,one,other", [("menace", 0.0, 4.0), ("comfort", 0.0, 4.0), ("role", "guardian", "chaser"), ("defence", "spines", "speed"), ("mouth", "graze", "hook"), ("contact", "hooves", "claws"),
                                            ("quickness", 0.0, 4.0), ("light_level", "night", "bright"), ("main_sense", "hearing", "smell"), ("medium", "deep_water", "land"), ("bearing", "low", "reared"), ("display", "hide", "warn"), ("wear", 0.0, 4.0)])
def test_every_question_about_life_changes_the_creature(gene, one, other):
    base = {"habitat": "forest", "surface": "stone" if gene == "wear" else "fur"}
    a, b = (build(*invented(**{**base, gene: v})) for v in (one, other))
    assert {k: v for k, v in a.items() if k != "why"} != {k: v for k, v in b.items() if k != "why"}


def test_ecology_changes_anatomy_only_where_it_differs_from_the_animals_own():
    same, hot, plain = build(creature(climate="cold")), build(creature(climate="hot")), build(creature())
    assert same["plan"] == plain["plan"]
    assert hot["coat"]["flank"][3] < plain["coat"]["flank"][3]


def test_explicit_words_win_over_species_and_ecology():
    genome = creature(climate="arctic", ear_scale=4.0, primary_color="orange")
    said = [{"gene": "ear_scale", "origin": "explicit"}, {"gene": "primary_color", "origin": "explicit"}]
    asked, silent = build(genome, said), build(genome, [])
    ears = lambda b: b["plan"]["heads"][0]["axes"]["ear_length"]
    assert ears(asked) > .3 > ears(silent)
    assert asked["coat"]["saddle"][0] > asked["coat"]["saddle"][2] * 3          # orange, not grey
    assert any(w["kind"] == "words" for w in asked["why"]["ears"])


def test_without_jev_keeps_the_users_words_and_nothing_else():
    genome, history = invented(role="guardian", medium="deep_water", surface="stone", leg_count="none", menace=3.4, light_level="lightless")
    next(d for d in history if d["gene"] == "surface")["origin"] = "explicit"
    jev, plain = build(genome, history), without_jev(genome, history)
    assert plain["cover"] == jev["cover"] == "stone"
    assert plain["plan"] != jev["plan"] and plain["scene"] != jev["scene"]
    kinds = provenance(plain)
    assert not kinds["jev"] and any("stone" in x for x in kinds["words"]) and provenance(jev)["jev"]


def test_two_different_requests_are_the_same_creature_without_jev():
    first, second = invented(role="guardian", menace=3.5), invented(role="companion", comfort=3.6)
    strip = lambda b: {k: v for k, v in b.items() if k != "why"}
    assert strip(without_jev(*first)) == strip(without_jev(*second))
    assert strip(build(*first)) != strip(build(*second))


def test_every_reason_names_its_source():
    body = build(*invented(role="guardian", medium="deep_water", leg_count="eight", surface="scales"))
    rows = [r for part in body["why"].values() for r in part]
    assert rows and {r["kind"] for r in rows} <= {"jev", "words", "code"}
    assert all(r["gene"] in GENES for r in rows if r["kind"] == "jev")


def test_an_animal_borrowed_for_its_antlers_does_not_lend_its_legs():
    genome = {"concept_type": "hybrid", "species_like": "brown_bear", "head_like": "brown_bear", "coat_like": "brown_bear", "limb_like": "red_deer", "appendage_like": "red_deer", "has_horns": True, "leg_count": "four", "arm_count": "two"}
    history = [{"gene": k, "origin": "explicit" if k == "has_horns" else "inferred", "primitive": "choice", "probabilities": {}} for k in genome]
    body = build(genome, history)
    assert body["parts"]["horns"]["kind"] == "antlers"
    assert {l["part"] for l in body["plan"]["limbs"]} == {"fore_bear", "hind_bear"}


def test_age_and_condition_are_visible():
    young, old, plain = build(creature(life_stage="young")), build(creature(life_stage="old", condition="scarred")), build(creature())
    assert young["plan"]["heads"][0]["size"] > plain["plan"]["heads"][0]["size"] * 1.15 and young["height_m"] < plain["height_m"] * .6
    assert old["state"]["scars"] == 1 and old["coat"]["forehead"][0] > plain["coat"]["forehead"][0]


def test_real_animals_the_kit_cannot_build_say_so():
    body = build(creature("red_king_crab"))
    assert body["plan"] is None and "2D drawing" in body["fallback"]
    assert build({"species_like": NONE})["plan"]


def test_stated_materials_and_borrowed_adjectives():
    read = lambda p: {k: v["value"] for k, v in extract_constraints(p).items()}
    assert read("an owl crossed with an octopus, made of wet stone")["surface"] == "stone"
    assert "surface" not in read("a creature living under a stone bridge")
    assert "life_stage" not in read("something that guards an old drowned church")
    assert read("a six-legged predator that evolved in total darkness")["light_level"] == "lightless"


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
    assert build(switched, history)["label"] == "Measured from grey wolf"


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
    legs = lambda b: [l["length"] for l in b["plan"]["limbs"]]
    assert min(legs(after)) > max(legs(before)) and after["plan"]["trunk"]["width"] < before["plan"]["trunk"]["width"]
    assert after["plan"]["heads"][0]["axes"]["ear_length"] == before["plan"]["heads"][0]["axes"]["ear_length"]


def test_edit_questions_are_authored_genes():
    questions = edit_questions()
    assert set(questions) == {*DIALS, *SWITCHES, *PAINTS, "how_much"}
    assert all("unchanged" in q["criteria"] for k, q in questions.items() if k != "how_much")
    assert all(c in COLORS or c == "unchanged" for c in questions["primary_color"]["criteria"])


def test_version_three_creatures_open_as_real_animals():
    old = {"anatomy_family": "canine", "head_family": "canine", "body_family": "canine", "limb_family": "canine", "appendage_family": "canine", "needs_appearance": True, "neck_adornment": "none", "neck_adornment_scale": 0.0, "primary_color": "black"}
    new, version = migrate_genome(old)
    assert version == CURRENT_GENOME_VERSION == 5
    assert {k: new[k] for k in old} == old                                       # nothing recorded was touched
    assert new["species_like"] == "grey_wolf" and new["climate"] == "unspecified"
    assert build(new, [{"gene": "primary_color", "origin": "explicit"}])["plan"]["trunk"]["part"] == "trunk_canine"
    assert new["role"] == "wanderer" and new["medium"] == "land"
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
