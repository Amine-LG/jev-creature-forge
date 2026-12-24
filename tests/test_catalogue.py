"""The script that adds a creature to the ready-made ones: it checks the file, works the creature out again, and never lets a bad one in."""
import json
import re
import shutil
from pathlib import Path

import pytest

from scripts import add_to_catalogue as cat

GALLERY = Path(__file__).resolve().parent.parent / "static/gallery"
OLDER = Path(__file__).resolve().parent / "fixtures/older/ready"
SHELVES = {"Beautifully Bizarre": "Baroness Shimmer, Omen the Misunderstood, Captain Wobble, Captain Kindle, Wobblethorn",
           "Evolutionary Mistakes": "Scorchjaw, Plankbelly, Tideling, Uncle Soot, Professor Pickle",
           "Too Relatable": "Fathom Gizmobottom, Professor Blaze, Professor Glint, Midnightwick, Eclipse the Well-Meaning",
           "Creatures With Problems": "Mumble of the Back Row, Gloom who Knocks, Professor Waffle, Gloom the Slightly Damp, Hollow the Reluctant"}
PICTURE = "data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA="


@pytest.fixture
def gallery(tmp_path):
    folder = tmp_path / "gallery"; shutil.copytree(GALLERY, folder); return folder


def saved(tmp_path, **more):
    old = json.loads((OLDER / "mossbear.json").read_text("utf-8")); row = {"format": "creature-forge-catalogue", "version": 1, "prompt": "a bear who hums", "name": "Hummock", "genome": old["genome"], "decisions": old["decisions"], "landed": old["landed"], "picture": PICTURE, **more}
    path = tmp_path / "x.catalogue.json"; path.write_text(json.dumps(row), "utf-8"); return path


def index(gallery): return json.loads((gallery / "index.json").read_text("utf-8"))


def test_one_more_creature_with_its_own_picture_and_exact_prompt(tmp_path, gallery, capsys):
    before = index(gallery); assert cat.main([str(saved(tmp_path)), "--gallery", str(gallery)]) == 0; rows = index(gallery); assert rows[:-1] == before
    assert rows[-1] == {"id": "ready-hummock", "file": "hummock.json", "shelf": "Beautifully Bizarre", "prompt": "a bear who hums", "name": "Hummock", "picture": "/static/gallery/hummock-small.webp"}; assert (gallery / "hummock-small.webp").read_bytes()[:4] == b"RIFF"
    row = json.loads((gallery / "hummock.json").read_text("utf-8")); assert row["prompt"] == "a bear who hums" and row["phenotype"]["plan"] and row["decisions"]; assert "Added: Hummock" in capsys.readouterr().out
    assert cat.main([str(saved(tmp_path)), "--gallery", str(gallery)]) == 0 and len(index(gallery)) == len(rows), "the same creature again replaces itself"
    assert cat.main([str(saved(tmp_path, prompt="another bear")), "--gallery", str(gallery)]) == 0 and index(gallery)[-1]["file"] == "hummock-2.json", "another creature of that name gets its own file"


@pytest.mark.parametrize("bad, said", [({"format": "x"}, "not a file from"), ({"genome": {"size": 99}}, "does not fit"), ({"genome": {"nonsense": 1}}, "does not fit"), ({"genome": None}, "does not fit"), ({"prompt": ""}, "no usable prompt"), ({"api_key": "x" * 20}, "contain a key")])
def test_a_bad_file_changes_nothing(tmp_path, gallery, capsys, bad, said):
    before = sorted(p.name for p in gallery.iterdir()), index(gallery); assert cat.main([str(saved(tmp_path, **bad)), "--gallery", str(gallery)]) == 1; assert said in capsys.readouterr().err; assert (sorted(p.name for p in gallery.iterdir()), index(gallery)) == before


def test_taking_one_out_and_the_list(gallery, capsys):
    assert cat.main(["--remove", "Wobblethorn", "--gallery", str(gallery)]) == 0 and "Wobblethorn" not in {r["name"] for r in index(gallery)}; assert cat.main(["--remove", "nobody", "--gallery", str(gallery)]) == 1; capsys.readouterr(); cat.main(["--list", "--gallery", str(gallery)]); assert "Hollow the Reluctant: An owl who is afraid of the dark (Creatures With Problems)" in capsys.readouterr().out


def test_everything_in_the_catalogue_is_there():
    for r in index(GALLERY): assert (GALLERY / r["file"]).exists() and (GALLERY / r["picture"].rsplit("/", 1)[1]).stat().st_size < 60_000 and r["prompt"] == json.loads((GALLERY / r["file"]).read_text("utf-8"))["prompt"]


def frozen(): return [(r, json.loads((GALLERY / r["file"]).read_text("utf-8"))) for r in index(GALLERY)]


def test_the_four_shelves_in_their_order():
    rows = index(GALLERY); assert tuple(SHELVES) == cat.SHELVES and {s: ", ".join(r["name"] for r in rows if r["shelf"] == s) for s in SHELVES} == SHELVES and [r["shelf"] for r in rows] == [s for s in SHELVES for _ in range(5)]
    assert {p.name for p in GALLERY.iterdir()} == {"index.json"} | {r["file"] for r in rows} | {r["picture"].rsplit("/", 1)[1] for r in rows}, "a file that belongs to nobody"


@pytest.mark.parametrize("row,c", [pytest.param(*x, id=x[0]["name"]) for x in frozen()])
def test_each_one_is_frozen_whole_and_its_answers_still_give_that_design(row, c):
    """If this fails because the code that builds creatures was changed on purpose: scripts/freeze-catalogue, then look at the new pictures."""
    assert (c["id"], c["prompt"], c["name"]) == (row["id"], row["prompt"], row["name"]) and re.fullmatch(r"\d+\.\d+\.\d+", c["version"]) and c["genome"] and c["decisions"] and c["tree"] and c["explain"]
    assert row.get("edits", []) == ([c["change"]["words"]] if c["change"] else []) and "cost" not in row; assert not re.search(r"/home/|/tmp/|/Users/|api_key|run_id", json.dumps(c))
    now = cat.built(c); changed = [k for k in c["phenotype"] | now["phenotype"] if c["phenotype"].get(k) != json.loads(json.dumps(now["phenotype"].get(k)))]; assert not changed, f"{c['name']} is built differently now: {', '.join(changed)}"


def test_working_them_out_again_keeps_words_answers_and_costs(gallery):
    def fixed(): return [{k: v for k, v in json.loads((gallery / r["file"]).read_text("utf-8")).items() if k in ("id", "prompt", "name", "genome", "decisions", "tree", "change", "facts", "landed")} for r in index(gallery)]
    before = fixed(); path = gallery / "scorchjaw.json"; c = json.loads(path.read_text("utf-8")); right = c["phenotype"]; path.write_text(json.dumps({**c, "phenotype": {"plan": None}}), "utf-8"); assert cat.freeze(gallery) == 1 and fixed() == before and json.loads(path.read_text("utf-8"))["phenotype"] == right
