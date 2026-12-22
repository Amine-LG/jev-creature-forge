"""The script that adds a creature to the ready-made ones: it checks the file, works the creature out again, and never lets a bad one in."""
import json
import shutil
from pathlib import Path

import pytest

from scripts import add_to_catalogue as cat

GALLERY = Path(__file__).resolve().parent.parent / "static/gallery"
PICTURE = "data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA="


@pytest.fixture
def gallery(tmp_path):
    folder = tmp_path / "gallery"; shutil.copytree(GALLERY, folder); return folder


def saved(tmp_path, **more):
    old = json.loads((GALLERY / "mossbear.json").read_text("utf-8")); row = {"format": "creature-forge-catalogue", "version": 1, "prompt": "a bear who hums", "name": "Hummock", "genome": old["genome"], "decisions": old["decisions"], "landed": old["landed"], "picture": PICTURE, **more}
    path = tmp_path / "x.catalogue.json"; path.write_text(json.dumps(row), "utf-8"); return path


def index(gallery): return json.loads((gallery / "index.json").read_text("utf-8"))


def test_one_more_creature_with_its_own_picture_and_exact_prompt(tmp_path, gallery, capsys):
    before = index(gallery); assert cat.main([str(saved(tmp_path)), "--gallery", str(gallery)]) == 0; rows = index(gallery); assert rows[:-1] == before
    assert rows[-1] == {"id": "ready-hummock", "file": "hummock.json", "prompt": "a bear who hums", "name": "Hummock", "picture": "/static/gallery/hummock-small.webp"}; assert (gallery / "hummock-small.webp").read_bytes()[:4] == b"RIFF"
    row = json.loads((gallery / "hummock.json").read_text("utf-8")); assert row["prompt"] == "a bear who hums" and row["phenotype"]["plan"] and row["decisions"]; assert "Added: Hummock" in capsys.readouterr().out
    assert cat.main([str(saved(tmp_path)), "--gallery", str(gallery)]) == 0 and len(index(gallery)) == len(rows), "the same creature again replaces itself"
    assert cat.main([str(saved(tmp_path, prompt="another bear")), "--gallery", str(gallery)]) == 0 and index(gallery)[-1]["file"] == "hummock-2.json", "another creature of that name gets its own file"


@pytest.mark.parametrize("bad, said", [({"format": "x"}, "not a file from"), ({"genome": {"size": 99}}, "does not fit"), ({"genome": {"nonsense": 1}}, "does not fit"), ({"genome": None}, "does not fit"), ({"prompt": ""}, "no usable prompt"), ({"api_key": "x" * 20}, "contain a key")])
def test_a_bad_file_changes_nothing(tmp_path, gallery, capsys, bad, said):
    before = sorted(p.name for p in gallery.iterdir()), index(gallery); assert cat.main([str(saved(tmp_path, **bad)), "--gallery", str(gallery)]) == 1; assert said in capsys.readouterr().err; assert (sorted(p.name for p in gallery.iterdir()), index(gallery)) == before


def test_taking_one_out_and_the_list(gallery, capsys):
    assert cat.main(["--remove", "Muffinkin", "--gallery", str(gallery)]) == 0 and "Muffinkin" not in {r["name"] for r in index(gallery)}; assert cat.main(["--remove", "nobody", "--gallery", str(gallery)]) == 1; capsys.readouterr(); cat.main(["--list", "--gallery", str(gallery)]); assert "Cinderkin: A small red dragon" in capsys.readouterr().out


def test_everything_in_the_catalogue_is_there():
    for r in index(GALLERY): assert (GALLERY / r["file"]).exists() and (GALLERY / r["picture"].rsplit("/", 1)[1]).stat().st_size < 60_000 and r["prompt"] == json.loads((GALLERY / r["file"]).read_text("utf-8"))["prompt"]
