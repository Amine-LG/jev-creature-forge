"""Exercise the actual SDK transport without contacting TypeSafe or the live studio."""
import json

import httpx2
import pytest
from fastapi.testclient import TestClient
from typesafe_sdk import AsyncTypeSafeClient

import backend.app as server
import backend.forge as forge
import jev_lab.core as core
from backend.runtime_settings import clear_runtime_api_key


@pytest.fixture
def transport_client(monkeypatch, tmp_path):
    clear_runtime_api_key()
    monkeypatch.setenv("TYPESAFE_API_KEY", "offline-terminal-key")
    monkeypatch.setattr(server, "LEDGER", tmp_path / "budget.sqlite3")
    monkeypatch.setattr(forge, "LEDGER", tmp_path / "budget.sqlite3")
    monkeypatch.setattr(forge, "ARTIFACTS", tmp_path)
    requests = []

    def respond(request):
        requests.append(request)
        if request.headers["authorization"] == "Bearer offline-rejected-key":
            return httpx2.Response(401, json={"detail": "offline-rejected-key"})
        payload = json.loads(request.content)
        answers = {}
        for name, question in payload["questions"].items():
            if name == "is_creature_request":
                answers[name] = {"type": "noul", "noul": 0.0}
            elif question["type"] == "noul":
                answers[name] = {"type": "noul", "noul": 0.1}
            elif question["type"] == "score":
                answers[name] = {"type": "score", "score": 2.0, "legend": {"2": "middle"},
                                 "confidence": 1, "probabilities": {"2": 1}}
            else:
                choice = "cobalt" if "cobalt" in question["criteria"] else next(iter(question["criteria"]))
                answers[name] = {"type": "choice", "choice": choice, "confidence": 1,
                                 "probabilities": {choice: 1}}
        return httpx2.Response(200, json={"model": forge.MODEL, "answers": answers,
                                        "usage": {"input_tokens": 1, "output_tokens": 1}})

    monkeypatch.setattr(core, "AsyncTypeSafeClient", lambda **kwargs:
                        AsyncTypeSafeClient(**kwargs, transport=httpx2.MockTransport(respond)))
    with TestClient(server.app, base_url="http://127.0.0.1:18051",
                    headers={"x-creature-forge": "1", "origin": "http://127.0.0.1:18051"}) as client:
        yield client, requests, tmp_path
    clear_runtime_api_key()


def test_settings_and_terminal_keys_reach_real_sdk(transport_client):
    client, requests, path = transport_client
    for value, expected in [(None, "offline-terminal-key"),
                            (' "offline-session-key" ', "offline-session-key"),
                            ("", "offline-terminal-key")]:
        if value is not None:
            assert client.post("/api/settings/api-key", json={"api_key": value}).status_code == 200
        response = client.post("/api/generate", json={"prompt": "computer"})
        assert response.status_code == 200
        events = [json.loads(line) for line in response.text.splitlines()]
        assert not any(event["type"] == "error" for event in events), events
        assert requests[-1].headers["authorization"] == f"Bearer {expected}"
        assert expected not in response.text
    assert len(requests) == 3
    receipts = "".join(p.read_text() for p in path.rglob("results.jsonl"))
    assert "offline-terminal-key" not in receipts
    assert "offline-session-key" not in receipts


def test_mutation_uses_session_key_and_auth_failure_is_actionable(transport_client):
    client, requests, path = transport_client
    client.post("/api/settings/api-key", json={"api_key": "offline-rejected-key"})
    for route, body in [
        ("generate", {"prompt": "a creature"}),
        ("mutate", {"prompt": "a creature", "genome": {"eye_color": "cobalt", "has_visible_eyes": True},
                    "mode": "property", "property_id": "eye_color"}),
    ]:
        response = client.post(f"/api/{route}", json=body)
        assert response.status_code == 200, response.text
        events = [json.loads(line) for line in response.text.splitlines()]
        error = next(event for event in events if event["type"] == "error")
        assert error["code"] == "authentication", error
        assert "API settings" in error["message"]
        assert "offline-rejected-key" not in response.text
        assert requests[-1].headers["authorization"] == "Bearer offline-rejected-key"
    assert len(requests) == 2
    assert "offline-rejected-key" not in "".join(p.read_text() for p in path.rglob("results.jsonl"))


@pytest.mark.parametrize("value", ["key with spaces", "key\ninside", "clé", '\"\"', "''"])
def test_bad_pastes_are_rejected_without_echo(transport_client, value):
    client, requests, _ = transport_client
    response = client.post("/api/settings/api-key", json={"api_key": value})
    assert response.status_code == 400
    assert value not in response.text
    assert not requests


def test_valid_presence_genome_can_be_mutated(transport_client):
    client, requests, _ = transport_client
    response = client.post("/api/mutate", json={"prompt": "a creature",
        "genome": {"eye_color": "cobalt", "has_visible_eyes": True},
        "mode": "property", "property_id": "eye_color"})
    assert response.status_code == 200
    events = [json.loads(line) for line in response.text.splitlines()]
    assert not any(event["type"] == "error" for event in events), events
    assert any(event["type"] == "mutation" for event in events)
    assert len(requests) == 1


def test_blank_prompt_and_invalid_request_do_not_call_provider(transport_client):
    client, requests, _ = transport_client
    for body in [{"prompt": "   "}, {"prompt": "a wolf", "api_key": "offline-private-input"}]:
        response = client.post("/api/generate", json=body)
        assert response.status_code == 422
        assert "input" not in response.json()["detail"][0]
        assert "offline-private-input" not in response.text
    assert not requests


def test_invalid_mutation_is_readable_and_releases_lock(transport_client):
    client, requests, _ = transport_client
    response = client.post("/api/mutate", json={"prompt": "a creature",
        "genome": {"eye_color": "cobalt"}, "mode": "property", "property_id": "missing"})
    events = [json.loads(line) for line in response.text.splitlines()]
    error = next(event for event in events if event["type"] == "error")
    assert error["code"] == "invalid_operation"
    assert "property" in error["message"].lower()
    assert not requests
    assert not server.run_lock.locked()


def test_unwritable_ledger_has_safe_error(transport_client, monkeypatch):
    client, requests, path = transport_client
    monkeypatch.setattr(server, "LEDGER", path)  # A directory, not a database.
    response = client.get("/api/info")
    assert response.status_code == 503
    assert "FORGE_DATA_DIR" in response.json()["detail"]
    assert str(path) not in response.text
    assert not requests


def test_key_file_overrides_shell_and_stays_in_process(tmp_path, monkeypatch):
    from backend import runtime_settings as settings
    path = tmp_path / "env"
    path.write_text("# comment\nexport TYPESAFE_API_KEY='file-value'\nOTHER=$(touch should-not-run)\n")
    monkeypatch.setenv("FORGE_KEY_FILE", str(path))
    monkeypatch.setenv("TYPESAFE_API_KEY", "older-shell-value")
    monkeypatch.setattr(settings, "_runtime_api_key", None)
    assert settings.get_api_key() == "file-value"
    assert settings.api_key_status() == {"key_configured": True, "key_source": "file"}
    import os
    assert os.environ["TYPESAFE_API_KEY"] == "older-shell-value"  # never exported for children
    path.unlink()
    assert settings.get_api_key() == "older-shell-value"
