"""The pictures of the part panel: one for each part and id, static/parts/<part>/<id>.webp, and the label, the picture and the order come from that one id."""
import json
from pathlib import Path

import pytest

from backend import choices as C, revise as R
from backend.compile import compile as compile_

ROOT = Path(__file__).parents[1]


def gallery(name):
    saved = json.loads((ROOT / f"tests/fixtures/older/ready/{name}.json").read_text()); return saved["genome"], saved["decisions"]


def answered(name):
    made = compile_(json.loads((ROOT / f"tests/fixtures/judged/{name}.json").read_text())); return made["genome"], made["decisions"]


@pytest.fixture(scope="module")
def drawn(): return {(part, key) for part, key, _ in C.jobs()}


def test_everything_a_panel_can_offer_has_been_drawn(drawn):
    missing = sorted(f"{part}/{key}" for part, key in drawn if not C.pic(part, key))
    assert not missing, f"{len(missing)} without a picture, run node tools/parts-pictures.mjs: {missing[:20]}"


def test_no_picture_is_left_that_nothing_shows(drawn):
    extra = sorted(f"{f.parent.name}/{f.stem}" for f in C.SHOTS.rglob("*.webp") if (f.parent.name, f.stem) not in drawn)
    assert not extra and not list(C.SHOTS.glob("*.webp")) and not (C.SHOTS / "pictures.json").exists(), extra[:20]


def test_the_pictures_are_small(drawn):
    sizes = [f.stat().st_size for f in C.SHOTS.rglob("*.webp")]
    assert max(sizes) < 6 * 1024 and sum(sizes) < len(sizes) * 2600, (max(sizes), sum(sizes) // len(sizes))


@pytest.mark.parametrize("made,name", [(gallery, "redpanda"), (gallery, "spiderwoman"), (answered, "owl_octopus")])
def test_every_row_shows_the_picture_of_its_own_part_and_id(made, name):
    genome, history = made(name)
    for part in R.PARTS:
        out = C.choices(part, genome, history)
        for folder, rows in ((part, out["shapes"]), ("ball", out["materials"] + out["coverings"])):
            for row in rows:
                pic = row["pic"]; assert pic and pic.startswith(f"{folder}/{row['id']}.webp?v="), (part, row["id"], pic)
                assert (C.SHOTS / pic.split("?")[0]).is_file()
                if folder == "ball": assert row["order"]["value"] == row["id"]
                elif "looks" not in row: assert row["name"] == C.short(row["id"]) and "order" not in row      # the page builds {do: part, from: id}
