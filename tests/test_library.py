"""The library describes itself: whatever stands in the data can be offered to Jev, and nothing else has to change."""
import json
import re
from pathlib import Path

import pytest

from backend import library

ROOT = Path(__file__).resolve().parents[1]
NEW = {"id": "bell_mouth", "region": "head", "looks": "A wide brass bell where a face would be, open to the front", "good_for": ["call across a valley", "watch in darkness"],
       "suggests": ["echo", "warning"], "attaches": ["any"], "build": [{"do": "head", "from": "great_horned_owl"}]}


@pytest.fixture
def grown(tmp_path):
    """A copy of the library with one entry more. No line of code is different."""
    for f in library.FOLDER.glob("*.json"): (tmp_path / f.name).write_text(f.read_text("utf-8"), "utf-8")
    heads = json.loads((tmp_path / "heads.json").read_text("utf-8")); (tmp_path / "heads.json").write_text(json.dumps([*heads, NEW]), "utf-8")
    return library.load(tmp_path)


def test_the_data_says_everything_it_has_to_say():
    assert library.problems() == []


def test_a_new_part_is_offered_as_soon_as_it_is_in_the_data(grown):
    before, after = library.shapes("head"), library.shapes("head", lib=grown)
    assert after["bell_mouth"] == NEW["looks"] and set(after) - set(before) == {"bell_mouth"}
    assert "call across a valley" in library.jobs("head", lib=grown) and "call across a valley" not in library.jobs("head")


def test_what_a_body_cannot_carry_is_not_offered():
    fish = {"has": ["head", "tail"], "own": {"head": "A fish's face"}}
    offered = library.shapes("head", fish); assert next(iter(offered)) == library.OWN and offered[library.OWN] == "A fish's face"
    for region in library.regions():
        for k, e in library.attachable(region, fish).items(): assert "any" in e["attaches"] or set(e["attaches"]) <= {"head", "tail"}, k
    assert "legs" not in library.regions(fish) and "head" in library.regions(fish)


def test_the_version_follows_the_data(tmp_path):
    (tmp_path / "a.json").write_text('[{"id": "x", "looks": "x"}]'); one = library.version(tmp_path)
    (tmp_path / "a.json").write_text('[{"id": "x", "looks": "y"}]'); assert library.version(tmp_path) != one


def test_no_entry_is_named_in_the_code_that_asks():
    """The code that makes questions knows regions and files, never an entry of the library."""
    code = "\n".join((ROOT / "backend" / f).read_text("utf-8") for f in ("library.py", "questions.py", "rules.py") if (ROOT / "backend" / f).exists())
    for file, rows in library.load().items():
        if file not in {"regions", "parts", "words"}: assert not [k for k in rows if re.search(rf"[\"']{re.escape(k)}[\"']", code)], file
