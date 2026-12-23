from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from backend.app import app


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
    assert len(TestClient(app).get("/api/schema").json()["levels"]) == 6 and len(response.content) < 1000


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


@pytest.mark.parametrize("genome", [{"primary_color": "<script>"}, {"bulk": float("inf")}, {"has_tail": "yes"}, {"bulk": True}])
def test_a_creature_from_outside_is_checked(genome):
    from backend.app import GenomeBody
    from pydantic import ValidationError
    with pytest.raises(ValidationError): GenomeBody(genome=genome)
