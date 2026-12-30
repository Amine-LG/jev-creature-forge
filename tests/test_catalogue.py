"""The script that adds a creature to the ready-made ones: it checks the file, works the creature out again, and never lets a bad one in."""
import json
import re
import shutil
from pathlib import Path

import pytest

from scripts import add_to_catalogue as cat

GALLERY = Path(__file__).resolve().parent.parent / "static/gallery"
OLDER = Path(__file__).resolve().parent / "fixtures/older/ready"
# The ready-made creatures of version 2.0.0. They left the shelves, but an address somebody kept must still answer.
EARLIER = """baroness-shimmer omen-the-misunderstood captain-wobble captain-kindle wobblethorn scorchjaw plankbelly tideling uncle-soot professor-pickle
fathom-gizmobottom professor-blaze professor-glint midnightwick eclipse-the-well-meaning mumble-of-the-back-row gloom-who-knocks professor-waffle
gloom-the-slightly-damp hollow-the-reluctant""".split()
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
    assert rows[-1] == {"id": "ready-hummock", "file": "hummock.json", "shelf": cat.SHELVES[0], "prompt": "a bear who hums", "name": "Hummock", "picture": "/static/gallery/hummock-small.webp"}; assert (gallery / "hummock-small.webp").read_bytes()[:4] == b"RIFF"
    row = json.loads((gallery / "hummock.json").read_text("utf-8")); assert row["prompt"] == "a bear who hums" and row["phenotype"]["plan"] and row["decisions"]; assert "Added: Hummock" in capsys.readouterr().out
    assert cat.main([str(saved(tmp_path)), "--gallery", str(gallery)]) == 0 and len(index(gallery)) == len(rows), "the same creature again replaces itself"
    assert cat.main([str(saved(tmp_path, prompt="another bear")), "--gallery", str(gallery)]) == 0 and index(gallery)[-1]["file"] == "hummock-2.json", "another creature of that name gets its own file"


@pytest.mark.parametrize("bad, said", [({"format": "x"}, "not a file from"), ({"genome": {"size": 99}}, "does not fit"), ({"genome": {"nonsense": 1}}, "does not fit"), ({"genome": None}, "does not fit"), ({"prompt": ""}, "no usable prompt"), ({"api_key": "x" * 20}, "contain a key")])
def test_a_bad_file_changes_nothing(tmp_path, gallery, capsys, bad, said):
    before = sorted(p.name for p in gallery.iterdir()), index(gallery); assert cat.main([str(saved(tmp_path, **bad)), "--gallery", str(gallery)]) == 1; assert said in capsys.readouterr().err; assert (sorted(p.name for p in gallery.iterdir()), index(gallery)) == before


def test_taking_one_out_and_the_list(gallery, capsys):
    assert cat.main(["--remove", "Copper Quillbottom", "--gallery", str(gallery)]) == 0 and "Copper Quillbottom" not in {r["name"] for r in index(gallery)}; assert cat.main(["--remove", "nobody", "--gallery", str(gallery)]) == 1; capsys.readouterr(); cat.main(["--list", "--gallery", str(gallery)]); assert "Professor Blaze: A creature that evolved exclusively to win arguments on the internet (" in capsys.readouterr().out


def test_everything_in_the_catalogue_is_there():
    for r in index(GALLERY): assert (GALLERY / r["file"]).exists() and (GALLERY / r["picture"].rsplit("/", 1)[1]).stat().st_size < 60_000 and r["prompt"] == json.loads((GALLERY / r["file"]).read_text("utf-8"))["prompt"]


def frozen(): return [(r, json.loads((GALLERY / r["file"]).read_text("utf-8"))) for r in index(GALLERY)]


def test_the_shelves_in_their_order():
    rows = index(GALLERY); shelves = [r["shelf"] for r in rows]; assert tuple(dict.fromkeys(shelves)) == cat.SHELVES and shelves == sorted(shelves, key=cat.SHELVES.index); assert {shelves.count(s) for s in cat.SHELVES} == {7}, "one full row each"
    assert len({r["name"] for r in rows}) == len({r["id"] for r in rows}) == len(rows), "two of the same name"; kinds = [c["genome"]["sources"][0] for _, c in frozen()]; assert not [a for a, b in zip(kinds, kinds[1:]) if a == b != "human"], "two of a kind side by side"
    assert {p.name for p in GALLERY.iterdir()} == {"index.json"} | {r["file"] for r in rows} | {r["picture"].rsplit("/", 1)[1] for r in rows} | {f"{e}{end}" for e in EARLIER for end in (".json", "-small.webp")}, "a file that belongs to nobody"


@pytest.mark.parametrize("name", EARLIER)
def test_an_address_of_an_earlier_one_still_answers(name):
    c = json.loads((GALLERY / f"{name}.json").read_text("utf-8")); assert c["id"] == f"ready-{name}" and c["prompt"] and c["phenotype"]["plan"] and c["tree"] and c["decisions"]; assert (GALLERY / f"{name}-small.webp").read_bytes()[:4] == b"RIFF"


@pytest.mark.parametrize("row,c", [pytest.param(*x, id=x[0]["name"]) for x in frozen()])
def test_each_one_is_frozen_whole_and_its_answers_still_give_that_design(row, c):
    """If this fails because the code that builds creatures was changed on purpose: scripts/freeze-catalogue, then look at the new pictures."""
    assert (c["id"], c["prompt"], c["name"]) == (row["id"], row["prompt"], row["name"]) and re.fullmatch(r"\d+\.\d+\.\d+", c["version"]) and c["genome"] and c["decisions"] and c["tree"] and c["explain"]
    assert c["facts"]["cost"] > .0002 and c["facts"]["calls"] > 1, "its true price, not that of an answer kept from before"
    assert row.get("edits", []) == ([c["change"]["words"]] if c["change"] else []) and "cost" not in row; assert not re.search(r"/home/|/tmp/|/Users/|api_key|run_id", json.dumps(c))
    now = cat.built(c); changed = [k for k in c["phenotype"] | now["phenotype"] if c["phenotype"].get(k) != json.loads(json.dumps(now["phenotype"].get(k)))]; assert not changed, f"{c['name']} is built differently now: {', '.join(changed)}"


def test_working_them_out_again_keeps_words_answers_and_costs(gallery):
    def fixed(): return [{k: v for k, v in json.loads((gallery / r["file"]).read_text("utf-8")).items() if k in ("id", "prompt", "name", "genome", "decisions", "tree", "change", "facts", "landed")} for r in index(gallery)]
    before = fixed(); path = gallery / "copper-quillbottom.json"; c = json.loads(path.read_text("utf-8")); right = c["phenotype"]; path.write_text(json.dumps({**c, "phenotype": {"plan": None}}), "utf-8"); assert cat.freeze(gallery) == 1 and fixed() == before and json.loads(path.read_text("utf-8"))["phenotype"] == right
