"""Keep temporary tests inside the ignored project data directory on every OS.

Tests must also never see a real credential, so the key file is pointed at a
path that does not exist before any test imports the backend.
"""
import os
import shutil
import tempfile
from pathlib import Path

import pytest


os.environ["FORGE_KEY_FILE"] = str(Path(__file__).with_name("no-such-key-file"))
os.environ.pop("TYPESAFE_API_KEY", None)


def pytest_configure(config):
    if not config.option.basetemp:
        folder = Path(__file__).resolve().parents[1] / "artifacts"
        folder.mkdir(exist_ok=True)
        config.option.basetemp = tempfile.mkdtemp(prefix="pytest-", dir=folder)
        config.forge_made = config.option.basetemp


def pytest_unconfigure(config):
    """What the tests wrote goes when they are done: only the folder made above, never one that was given."""
    if made := getattr(config, "forge_made", None):
        shutil.rmtree(made, ignore_errors=True)


@pytest.fixture(autouse=True)
def nobody_calls_jev(monkeypatch, request):
    """Opening the page opens the line to Jev (backend/line.py). A test never does; test_line.py has a network of its own."""
    if request.module.__name__ != "test_line": monkeypatch.setattr("backend.line.ready", lambda: None)
