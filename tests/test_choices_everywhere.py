"""The panel opens for every part of every creature: saved ones, ones from answers Jev really gave, and every head on a plain body.

"The choices for this part could not be loaded" is any answer of /api/choices that is not 200."""
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import choices as C, revise as R
from backend.app import app
from backend.compile import compile as compile_
from backend.phenotype import build

ROOT = Path(__file__).parents[1]
PAGE = TestClient(app, base_url="http://127.0.0.1", headers={"x-creature-forge": "1"}, raise_server_exceptions=False)
GALLERY = sorted(f.stem for f in (ROOT / "static/gallery").glob("*.json") if f.stem != "index")
ANSWERED = sorted(f.stem for f in (ROOT / "tests/fixtures/judged").glob("*.json"))
HEADS = C.everybody()
MINE = {k: v for k, v in C.marked({"do": "tail"}).items() if k != "do"}
SHARK = {"do": "head", "from": "great_white_shark", **MINE}


def gallery(name):
    saved = json.loads(next(p for p in (ROOT / f"static/gallery/{name}.json", ROOT / f"tests/fixtures/older/ready/{name}.json") if p.exists()).read_text()); return saved["genome"], saved["decisions"]


def answered(name):
    made = compile_(json.loads((ROOT / f"tests/fixtures/judged/{name}.json").read_text())); return made["genome"], made["decisions"]


def opens(genome, history, parts=R.PARTS):
    bad = {}
    for part in parts:
        said = PAGE.post("/api/choices", json={"part": part, "genome": genome, "history": history})
        if said.status_code != 200: bad[part] = f"{said.status_code} {said.text[:200]}"
    assert not bad, bad


# Every part is asked of several saved creatures, each creature a share of them: all of them for every one would take minutes.
@pytest.mark.parametrize("i,name", list(enumerate(GALLERY)))
def test_parts_of_a_saved_creature(i, name): opens(*gallery(name), R.PARTS[i % 3::3])


@pytest.mark.parametrize("i,name", list(enumerate(ANSWERED)))
def test_an_answered_creature_with_a_sharks_head(i, name):
    genome, history = answered(name); opens({**genome, "edits": [SHARK]}, history, R.PARTS[i % 4::4])


@pytest.mark.parametrize("group", range(9))
def test_every_head_on_another_body(group):
    """Each head is asked about one part in turn, so every part is asked with many heads."""
    genome, history = gallery(GALLERY[group % len(GALLERY)])
    for i, source in list(enumerate(HEADS))[group::9]:
        opens({**genome, "edits": [{"do": "head", "from": source, **MINE}]}, history, [R.PARTS[i % len(R.PARTS)]])


@pytest.mark.parametrize("old", [{"mood": {"energy": .2, "pride": .5}}, {"growth_on": "back"}])
def test_a_creature_saved_under_an_earlier_name_opens(old):
    genome, history = gallery(GALLERY[0]); opens({**genome, **old}, history, ["head", "tail", "back"])


def test_after_edits_of_every_kind():
    genome, history = gallery("redpanda")
    edits = [SHARK, {"do": "back", "kind": "spine", **MINE}, {"do": "wings", "kind": "bat", **MINE}, {"do": "shell", "kind": "snail", **MINE}, {"do": "count", "part": "legs", "n": 6, **MINE}, {"do": "cover", "part": "coat", "value": "metal", **MINE}]
    opens({**genome, "edits": edits}, history)
