from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from backend.app import app
from backend.constraints import extract_constraints
from backend.forge import color_contexts, decode, question_with_scope, semantic_state
from backend.schema import GENE_DEPENDENCIES, GENES, VALIDITY, WAVES, nominal_combinations, public_schema


def test_schema_is_large_and_uses_all_three_primitives():
    assert len(GENES) >= 30
    assert [wave[0] for wave in WAVES] == ["concept", "routing", "structure", "morphology", "detail"]
    assert nominal_combinations() > 10**20
    assert {gene.primitive for gene in GENES.values()} == {"choice", "noul", "score"}


def test_recursive_state_contains_only_declared_stage_inputs():
    state = semantic_state("red dragon", {"cross_kind": "none", "medium": "land", "mouth": "tear", "eye_color": "gold"},
                           active_genes=[GENES["body_scheme"]])
    assert state["description"] == "red dragon"
    assert set(state["already_decided"]) == {GENES["medium"].label.lower()}      # a neutral answer and unrelated ones are left out
    assert "stage_inputs" not in state
    assert "semantic_genome_so_far" not in state
    assert "prior_jev_decisions_in_order" not in state
    assert set(state) <= {"description", "already_decided"}


def test_decode_keeps_probability_semantics_separate_from_values():
    gene = GENES["has_wings"]
    value, probabilities = decode(gene, {"noul": .77})
    assert value is True
    assert probabilities["true"] == .77
    noul, noul_distribution = decode(GENES["translucent"], {"noul": .77})
    assert noul is True
    assert noul_distribution["false"] == pytest.approx(.23)
    score, distribution = decode(GENES["size"], {"type": "score", "score": 3.4,
                                                "probabilities": {"0": 0, "1": 0, "2": .1, "3": .4, "4": .5}})
    assert score == 4.0 and isinstance(score, float)          # the most probable designed level, not the expectation 3.4
    assert distribution["4"] == .5


def test_public_info_never_exposes_environment_key(monkeypatch):
    from backend.runtime_settings import clear_runtime_api_key
    clear_runtime_api_key()
    secret = "api-key-that-must-not-leak"
    monkeypatch.setenv("TYPESAFE_API_KEY", secret)
    response = TestClient(app).get("/api/info")
    assert response.status_code == 200
    assert response.json()["key_configured"] is True
    assert response.json()["key_source"] == "environment"
    assert secret not in response.text
    assert len(TestClient(app).get("/api/schema").json()["waves"]) == len(WAVES) and len(response.content) < 1000


def test_runtime_api_key_is_process_local_clearable_and_never_echoed(monkeypatch):
    from backend.runtime_settings import clear_runtime_api_key, get_api_key
    environment_secret = "environment-fallback-that-must-not-leak"
    monkeypatch.setenv("TYPESAFE_API_KEY", environment_secret)
    clear_runtime_api_key()
    client = TestClient(app)
    headers = {"x-creature-forge": "1", "origin": "http://127.0.0.1:8050"}
    secret = "session-secret-that-must-not-leak"
    try:
        response = client.post("/api/settings/api-key", json={"api_key": secret}, headers=headers)
        assert response.status_code == 200
        assert response.json() == {"key_configured": True, "key_source": "session"}
        assert secret not in response.text
        assert get_api_key() == secret
        info = client.get("/api/info")
        assert info.json()["key_source"] == "session"
        assert secret not in info.text

        response = client.post("/api/settings/api-key", json={"api_key": ""}, headers=headers)
        assert response.json() == {"key_configured": True, "key_source": "environment"}
        assert environment_secret not in response.text
        assert get_api_key() == environment_secret
    finally:
        clear_runtime_api_key()


def test_api_key_validation_does_not_echo_rejected_secret(monkeypatch):
    from backend.runtime_settings import clear_runtime_api_key
    monkeypatch.delenv("TYPESAFE_API_KEY", raising=False)
    clear_runtime_api_key()
    secret = "x" * 4097
    response = TestClient(app).post(
        "/api/settings/api-key",
        json={"api_key": secret},
        headers={"x-creature-forge": "1", "origin": "http://localhost:8050"},
    )
    assert response.status_code == 400
    assert secret not in response.text


def test_post_guard_rejects_cross_site_or_missing_header(monkeypatch):
    monkeypatch.setenv("TYPESAFE_API_KEY", "dummy")
    client = TestClient(app)
    assert client.post("/api/generate", json={"prompt": "red dragon"}).status_code == 403
    response = client.post("/api/generate", json={"prompt": "red dragon"},
                           headers={"x-creature-forge": "1", "origin": "https://bad.example"})
    assert response.status_code == 403


def test_schema_is_json_serializable():
    json.dumps(public_schema(), allow_nan=False)


def test_literal_prompt_constraints_are_locked_before_inference():
    constraints = extract_constraints("blue sheep with six legs and golden horns")
    assert constraints["archetype"]["value"] == "ungulate"
    assert constraints["primary_color"]["value"] == "cobalt"
    assert constraints["leg_count"]["value"] == "six"
    assert constraints["horn_color"]["value"] == "gold"
    assert "secondary_color" not in constraints
    assert constraints["has_horns"]["value"] is True
    assert all(item["origin"] == "explicit" for item in constraints.values())


def test_lexicalized_great_color_name_is_not_a_false_body_lock():
    assert "primary_color" not in extract_constraints("a great white shark")
    assert extract_constraints("a black wolf")["primary_color"]["value"] == "black"


def test_hyphenated_counts_and_primate_proportions_are_explicit():
    bird = extract_constraints("four-winged pink bird")
    assert bird["wing_count"]["value"] == "four"
    assert bird["has_wings"]["value"] is True
    lizard = extract_constraints("six-legged transparent lizard")
    assert lizard["leg_count"]["value"] == "six"
    assert lizard["translucent"]["value"] is True
    ape = extract_constraints("ape with very long arms")
    assert ape["archetype"]["value"] == "primate"
    assert ape["arm_length"]["value"] == 4.0


def test_mane_magnitude_is_local_and_does_not_resize_the_creature():
    locked = extract_constraints("a feline with a huge mane")
    assert locked["neck_adornment"]["value"] == "mane"
    assert locked["neck_adornment_scale"]["value"] == 4.0
    assert "size" not in locked


@pytest.mark.parametrize("prompt,expected", [
    ("deep red dragon with matte black horns and pale gold eyes",
     {"primary_color": "deep_red", "horn_color": "black", "horn_finish": "matte", "eye_color": "pale_gold"}),
    ("blue sheep with white legs", {"primary_color": "cobalt", "leg_color": "white"}),
    ("black gorilla with silver fur on its back", {"primary_color": "black", "back_color": "silver"}),
    ("human with dark skin, black hair and green clothes", {"primary_color": "dark_brown", "hair_color": "black", "clothing_color": "emerald", "clothing": "tunic"}),
    ("transparent ice creature with glowing cyan veins", {"translucent": True, "marking_color": "cyan", "pattern": "veins"}),
    ("white wolf with red markings and golden antlers", {"primary_color": "white", "marking_color": "crimson", "horn_color": "gold", "horn_style": "branching"}),
])
def test_regional_colors_do_not_leak_between_parts(prompt, expected):
    locked = extract_constraints(prompt)
    for field, value in expected.items():
        assert locked[field]["value"] == value
        assert value in GENES[field].options if GENES[field].options else isinstance(value, bool)


@pytest.mark.parametrize("prompt,field", [
    ("wolf with blue eyes", "eye_color"),
    ("blue-eyed wolf", "eye_color"),
    ("lizard with blue legs", "leg_color"),
    ("blue-legged lizard", "leg_color"),
])
def test_a_local_color_never_becomes_a_global_palette_lock(prompt, field):
    locked = extract_constraints(prompt)
    assert locked[field]["value"] == "cobalt"
    assert "primary_color" not in locked
    assert "secondary_color" not in locked


def test_scoped_color_words_are_removed_from_global_evidence_without_banning_natural_colors():
    constraints = extract_constraints("wolf with blue eyes")
    primary = question_with_scope(GENES["primary_color"], constraints)
    leg = question_with_scope(GENES["leg_color"], constraints)
    assert "cobalt" in primary["criteria"]
    assert "cobalt" in leg["criteria"]
    context = color_contexts("wolf with blue eyes", constraints, [GENES["primary_color"]])
    assert "blue" not in context["primary_color"]
    assert "wolf" in context["primary_color"]
    assert "white" in primary["criteria"]


def test_color_before_a_counted_limb_is_global_not_local():
    locked = extract_constraints("transparent white six-legged lizard with cobalt legs and golden eyes")
    assert locked["primary_color"]["value"] == "white"
    assert locked["leg_color"]["value"] == "cobalt"
    assert locked["eye_color"]["value"] == "gold"


def test_dependency_graph_and_validity_gate_are_authored_semantics():
    assert set(GENE_DEPENDENCIES["leg_count"]) == {"body_scheme", "owner_hind_limbs"}
    assert "has_visible_eyes" in GENE_DEPENDENCIES["eye_color"]
    assert VALIDITY.primitive == "noul"
    schema = public_schema()
    eye = next(g for wave in schema["waves"] for g in wave["genes"] if g["id"] == "eye_color")
    assert "has_visible_eyes" in eye["depends_on"]


def test_negative_appendages_and_tail_length():
    locked = extract_constraints("dragon without horns and no wings with a long tail")
    assert locked["has_horns"]["value"] is False
    assert locked["has_wings"]["value"] is False
    assert locked["tail_length"]["value"] == 3  # long; very long occupies the final ordered level
    assert "torso_length" not in locked


@pytest.mark.parametrize("genome", [{"primary_color": "<script>"}, {"bulk": float("inf")}, {"has_tail": "yes"}, {"bulk": True}])
def test_mutation_rejects_invalid_typed_genomes(genome):
    from backend.app import MutateRequest
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        MutateRequest(prompt="human", genome=genome, mode="mutate")


def test_ledger_is_standalone():
    from backend.forge import LEDGER
    import jev_lab.core
    from pathlib import Path
    from backend.config import DATA
    assert LEDGER == DATA / "budget.sqlite3"
