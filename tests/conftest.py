"""Keep temporary tests inside the ignored project data directory on every OS.

Tests must also never see a real credential, so the key file is pointed at a
path that does not exist before any test imports the backend.
"""
import os
import tempfile
from pathlib import Path


os.environ["FORGE_KEY_FILE"] = str(Path(__file__).with_name("no-such-key-file"))
os.environ.pop("TYPESAFE_API_KEY", None)


def pytest_configure(config):
    if not config.option.basetemp:
        folder = Path(__file__).resolve().parents[1] / "artifacts"
        folder.mkdir(exist_ok=True)
        config.option.basetemp = tempfile.mkdtemp(prefix="pytest-", dir=folder)
