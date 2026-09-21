import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FROZEN = json.loads((ROOT / "tests" / "frozen-evaluation.json").read_text())


def test_frozen_sets_have_declared_coverage_before_behavior_changes():
    regression = FROZEN["regression"]
    holdout = FROZEN["holdout"]
    assert 14 <= len(regression) <= 18
    assert 6 <= len(holdout) <= 8
    coverage = {tag for case in regression for tag in case["coverage"]}
    required = {
        "canine", "feline", "hoofed", "bear", "primate", "humanoid", "bird",
        "avian-compact", "avian-running", "crocodilian", "snake", "fish-or-shark",
        "cetacean", "insect", "arachnid", "crustacean-or-cephalopod", "dinosaur",
        "dragon", "explicit-constraints", "explicit-mutation", "hybrid",
        "non-creature", "gray-zone",
    }
    assert required <= coverage
    assert sum("implied" in case["coverage"] for case in regression) >= 4
    assert len({case["prompt"] for case in regression + holdout}) == len(regression) + len(holdout)


def test_anatomy_and_renderer_have_no_frozen_species_literals():
    sources = "\n".join((ROOT / path).read_text().lower() for path in (
        "static/anatomy.js", "static/renderer.js",
    ))
    species_literals = {
        "wolf", "leopard", "sheep", "orangutan", "archaeopteryx",
        "crocodile", "boa", "shark", "whale", "mantis", "tarantula", "crab",
        "dhole", "caracal", "okapi", "gibbon", "cassowary", "gharial", "dolphin",
    }
    assert not {name for name in species_literals if name in sources}
