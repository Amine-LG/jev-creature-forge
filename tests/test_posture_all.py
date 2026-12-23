"""Every part where it belongs: a rotating share of all bodies and parts, laid out by the page's own builder.

The whole set (1,100 creatures, about three minutes): python tests/posture_plans.py > plans.jsonl; node tools/test/posture.mjs plans.jsonl"""
import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
GRAVE = ("out of proportion", "not on the back", "below the shoulders", "behind the back", "uneven", "tipped over", "not level", "behind the head", "not in the middle", "between the legs", "comes forward", "above the hips", "point backwards")


@pytest.mark.parametrize("share", ["3/28", "17/28"])
def test_parts_sit_where_they_belong(share, tmp_path):
    plans = tmp_path / "plans.jsonl"
    plans.write_text(subprocess.run([sys.executable, "tests/posture_plans.py", "--share", share], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    out = subprocess.run(["node", "tools/test/posture.mjs", str(plans)], cwd=ROOT, capture_output=True, text=True, timeout=170).stdout
    bad, of = map(int, re.search(r"(\d+) of (\d+) creatures have a fault", out).groups())
    assert of >= 25 and bad <= of * .1, out
    assert not [line for line in out.splitlines() if any(g in line.split(":")[0] for g in GRAVE)], out
