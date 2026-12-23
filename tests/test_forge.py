from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from backend.app import app
from backend.forge import decode
from backend.schema import GENE_DEPENDENCIES, GENES, VALIDITY, WAVES, nominal_combinations, public_schema


def test_schema_is_large_and_uses_all_three_primitives():
    assert len(GENES) >= 30
    assert [wave[0] for wave in WAVES] == ["concept", "routing", "structure", "morphology", "detail"]
    assert nominal_combinations() > 10**20
    assert {gene.primitive for gene in GENES.values()} == {"choice", "noul", "score"}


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


def test_dependency_graph_and_validity_gate_are_authored_semantics():
    assert set(GENE_DEPENDENCIES["leg_count"]) == {"body_scheme", "owner_hind_limbs"}
    assert "has_visible_eyes" in GENE_DEPENDENCIES["eye_color"]
    assert VALIDITY.primitive == "noul"
    schema = public_schema()
    eye = next(g for wave in schema["waves"] for g in wave["genes"] if g["id"] == "eye_color")
    assert "has_visible_eyes" in eye["depends_on"]


@pytest.mark.parametrize("genome", [{"primary_color": "<script>"}, {"bulk": float("inf")}, {"has_tail": "yes"}, {"bulk": True}])
def test_a_creature_from_outside_is_checked(genome):
    from backend.app import GenomeBody
    from pydantic import ValidationError
    with pytest.raises(ValidationError): GenomeBody(genome=genome)
