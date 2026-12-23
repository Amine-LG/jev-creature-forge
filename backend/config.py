"""One portable filesystem layout; no implicit discovery of parent workspaces."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.environ.get("FORGE_DATA_DIR", str(ROOT / "artifacts"))).expanduser().resolve()
ARTIFACTS = DATA / "runs"
LEDGER = DATA / "budget.sqlite3"
MODEL = "jev-1.16.0"
PASS_ID = "2026-12-23-night"         # a new limit needs a new name: the ledger keeps every limit it was started with
PASS_SOFT_CAP = 15000
