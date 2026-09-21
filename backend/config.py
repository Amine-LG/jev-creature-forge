"""One portable filesystem layout; no implicit discovery of parent workspaces."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.environ.get("FORGE_DATA_DIR", str(ROOT / "artifacts"))).expanduser().resolve()
ARTIFACTS = DATA / "runs"
LEDGER = DATA / "budget.sqlite3"
MODEL = "jev-1.13.0"
PASS_ID = "takeover-2026-09-20"
PASS_SOFT_CAP = 3000
