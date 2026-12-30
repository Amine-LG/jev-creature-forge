"""Birds, animals of the shore and small animals with a body of their own: each stands on its own parts, and no saved creature changes."""
import json
import re
from pathlib import Path

from backend.tales import stand_in
from backend.bodies_air import BIRDS
from backend.crosses import body, extras, wings
from backend.phenotype import build
from backend.species import library

ROOT = Path(__file__).resolve().parents[1]
KNOWN = set(json.loads((ROOT / "static/assets3d/credits.json").read_text())["grown"]) | {p.stem for p in (ROOT / "static/assets3d/parts").glob("*.glb")}


def alone(animal: str, **more) -> dict:
    b = body(animal)
    return build({"concept_type": "ordinary", "sources": [animal], "body_scheme": b["scheme"], "leg_count": b["legs"], "arm_count": b["arms"], "tail_style": b["tail"], "has_tail": b["tail"] != "none", "surface": b["surface"], "has_wings": extras(animal) == "wings", "wing_style": wings(animal), "has_ears": False, "sculpted": 1,
                  **{f"{k}_like": animal for k in ("species", "head", "coat", "limb", "appendage")}, **{f"owner_{k}": animal for k in ("head", "torso", "front_limbs", "hind_limbs", "skin", "tail", "extras")}, **more}, [])


def parts(ph: dict) -> set:
    return set(re.findall(r'"((?:trunk|head|leg|fore|hind|tail)_\w+)"', json.dumps(ph["plan"])))


def test_every_animal_is_made_of_parts_that_exist():
    for animal in library(): assert parts(alone(animal)) <= KNOWN, animal


def test_a_bird_has_its_own_body_and_folds_its_wings():
    for animal, row in BIRDS.items():
        ph = alone(animal); hangs = bool(row.get("hover")); assert {f"trunk_{row['body']}", f"head_{row['head']}"} | ({row["leg"]} - {row["leg"] if hangs else None}) <= parts(ph), animal
        if hangs: assert ph["parts"]["wings"]["shape"] == "blade" and not ph["plan"]["limbs"]; continue
        assert ph["parts"]["wings"]["shape"] == "resting" if "wings" in ph["parts"] else extras(animal) != "wings", animal


def test_a_bird_from_before_keeps_the_body_it_was_saved_with():
    for animal in BIRDS: assert not {f"trunk_{r['body']}" for r in BIRDS.values()} & parts(alone(animal, sculpted=0)), animal


def test_animals_that_shared_a_body_differ_now():
    kinds = [alone(k)["plan"]["trunk"]["part"] for k in ("golden_eagle", "mallard", "greater_flamingo", "common_ostrich", "scarlet_macaw", "domestic_chicken", "american_cockroach", "giant_centipede", "house_mosquito", "common_wasp", "harbour_seal", "california_sea_lion", "common_toad", "common_starfish", "red_slug", "common_earthworm")]
    assert len(set(kinds)) == len(kinds)


def test_a_seal_ashore_hauls_itself_along():
    assert [l.get("haul") for l in alone("harbour_seal")["plan"]["limbs"]] == [True] and not any(l.get("haul") for l in alone("california_sea_lion")["plan"]["limbs"])


def test_every_animal_jev_can_choose_is_known():
    offered = {m for g in json.loads((ROOT / "library/groups.json").read_text()) if not g.get("wears") for m in g["members"]}
    assert not {stand_in(m) for m in offered} - {*library(), "human", "woman"}


def test_every_dinosaur_has_its_own_body_and_its_famous_part_can_be_borrowed():
    seen, book = [], json.loads((ROOT / "library/measures/dinosaurs.json").read_text())
    for row in book:
        ph = alone(row["id"]); plan = ph["plan"]; assert not ph.get("fallback") and plan["trunk"]["part"] == f"trunk_{row['kind']}" and plan["heads"][0]["part"] == f"head_{row['kind']}", row["id"]
        assert [l["role"] for l in plan["limbs"]] == (["leg", "arm"] if row.get("arms") else ["leg"] if row.get("at") else ["leg", "leg"]), row["id"]; seen += [plan["trunk"]["part"], (plan.get("tail") or {}).get("part")]
    assert len(set(seen)) == len(book) * 2 == 14
    assert [b["kind"] for b in alone("spinosaurus")["plan"]["back"]] == ["sail"] and alone("pteranodon")["parts"]["wings"]["kind"] == "bat" and alone("velociraptor")["cover"] == "feathers"
    long = {**alone("brachiosaurus")}; from backend.revise import revise; assert revise(long, [{"do": "neck", "kind": "towering_neck"}])["plan"]["trunk"]["neck"]["length"] <= 1.3          # its neck is long already
    assert [b["kind"] for b in alone("stegosaurus")["plan"]["back"]] == ["plates"]
    horse = alone("horse", concept_type="hybrid", sources=["horse", "triceratops"], owner_head="triceratops", head_like="triceratops"); assert horse["plan"]["heads"][0]["part"] == "head_triceratops" and horse["plan"]["trunk"]["part"] != "trunk_triceratops"
    assert alone("triceratops", sculpted=0)["plan"]["heads"][0]["part"] == "head_dinosaur"


def test_a_snake_lifts_its_head_and_only_the_rattlesnake_has_a_rattle():
    for k in ("boa_constrictor", "western_diamondback", "emerald_tree_boa", "king_cobra"):
        plan = alone(k)["plan"]; assert plan["trunk"]["pitch"] > .4 and ("rattle" in plan["tail"]) == (k == "western_diamondback"), k
    assert "rattle" not in alone("western_diamondback", sculpted=0)["plan"]["tail"]


def test_a_creature_from_before_keeps_its_head_its_water_and_its_pattern():
    plan = alone("komodo_dragon", sculpted=0)["plan"]; assert plan["heads"][0]["part"] == "head_serpent"
    assert "swims" not in alone("green_sea_turtle", sculpted=0, medium="deep_water")["plan"] and alone("green_sea_turtle", medium="deep_water")["plan"]["swims"]
    assert "marks" not in alone("boa_constrictor", sculpted=0) and alone("boa_constrictor")["marks"] == {"saddles": "snake_saddles"}
