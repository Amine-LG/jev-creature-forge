"""Keep temporary tests inside the ignored project data directory on every OS."""
import tempfile
from pathlib import Path


def pytest_configure(config):
    if not config.option.basetemp:
        folder = Path(__file__).resolve().parents[1] / "artifacts"
        folder.mkdir(exist_ok=True)
        config.option.basetemp = tempfile.mkdtemp(prefix="pytest-", dir=folder)
