"""Every part keeps its own material and colour: nothing a part brings is painted onto another part.

All pairs of head and body through the page's painter (3,036 creatures, long): python tests/pair_plans.py > p.jsonl; node tools/test/owners.mjs p.jsonl"""
import re
import subprocess
import sys
from pathlib import Path

from backend import library
from backend.phenotype import build

sys.path.insert(0, str(Path(__file__).resolve().parent))
from posture_plans import based  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LEGS = ("leg_upper", "leg_lower", "paw")


def made(genome, orders):
    return build({**genome, "built": [{**o, "who": "jev"} for o in orders]}, [])


def test_lent_arms_do_not_paint_the_legs():
    lib = library.load(); wrong = []; seen = 0
    for name, body in lib["bodies"].items():
        if "arms" not in body["has"]: continue
        genome, rest = based(body); alone = made(genome, rest)
        if not alone["plan"].get("rise"): continue
        for arms in library.attachable("arms", body, lib):
            with_arms = made(genome, rest + lib["arms"][arms]["build"]); seen += 1
            wrong += [f"{name} + {arms}: {r}" for r in LEGS if with_arms["coat"][r] != alone["coat"][r]]
    assert seen >= 10 and not wrong, wrong[:8]


def test_heads_keep_their_own_paint(tmp_path):
    plans = tmp_path / "plans.jsonl"
    plans.write_text(subprocess.run([sys.executable, "tests/pair_plans.py", "--share", "3/80"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    out = subprocess.run(["node", "tools/test/owners.mjs", str(plans), "--detail", ".22"], cwd=ROOT, capture_output=True, text=True, timeout=170).stdout
    bad, of = map(int, re.search(r"(\d+) of (\d+) creatures have paint", out).groups())
    assert of >= 20 and not bad, out
