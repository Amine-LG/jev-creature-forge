"""Beasts everybody knows from tales: every row of library/legends.json can be built, and a sentence about one gets that one."""
import json
from pathlib import Path

import pytest

from backend import library as L, revise as R
from backend.compile import compile
from backend.phenotype import build, described
from backend.revise import valid

ROWS = L.load()["legends"]


def test_every_beast_is_offered_by_name():
    group = L.load()["groups"]["legend_beasts"]; assert set(group["members"]) == set(group["names"]) == set(ROWS)


@pytest.mark.parametrize("id", ROWS)
def test_a_beast_is_laid_down_whole(id):
    orders = ROWS[id]["build"]; assert valid(orders); report = []; ph = R.revise(R.born("horse" if orders[0] == {"do": "whole", "from": "human"} else "human", None, None), json.loads(json.dumps(orders)), report)
    assert all(r["done"] for r in report), [r["note"] for r in report if not r["done"]]; assert ph["plan"]["heads"]


def made(name):
    done = compile(json.loads((Path(__file__).parent / f"fixtures/judged/{name}.json").read_text())); return described(done["genome"], done["decisions"]), done


def test_a_griffin_is_an_eagle_in_front_and_a_lion_behind():
    _, done = made("griffin"); assert set(done["genome"]["sources"]) == {"golden_eagle", "lioness"}; assert "wings" in {o["do"] for o in done["genome"]["built"]} and not done["notes"]


def test_the_horse_of_a_centaur_is_no_second_animal():
    _, done = made("centaur"); assert set(done["genome"]["sources"]) == {"human", "horse"} and done["genome"]["owner_head"] == "human"; assert not [o for o in done["genome"]["built"] if o["do"] == "head"]


def test_a_dragon_shows_in_a_mixture():
    _, done = made("half_cat_half_dragon"); assert {"wings", "horns", "back"} <= {o["do"] for o in done["genome"]["built"]}


@pytest.mark.parametrize("name", ["bus_of_penguins", "helicopter_big_nose"])
def test_a_thing_gets_no_head_and_no_feathers_from_whoever_is_in_it(name):
    _, done = made(name); assert not [o for o in done["genome"]["built"] if o["do"] == "head"]; assert not [o for o in done["genome"]["built"] if o["do"] == "cover" and o["value"] == "feathers"]


def test_feelers_and_flippers_go_where_they_belong():
    _, done = made("rabbit_feelers_flippers"); ph = build(done["genome"], done["decisions"]); assert ph["parts"].get("feelers") and "horns" not in ph["parts"]
    assert [l["part"] for l in ph["plan"]["limbs"]] == ["leg_sealfore", "hind_rabbit"]


def test_a_shark_lends_its_famous_fin():
    _, done = made("cow_shark_fins"); ph = build(done["genome"], done["decisions"]); assert [f["shape"] for f in ph["plan"]["fins"]] == ["shark"] and not done["notes"]


def test_a_minotaur_is_strong_unless_the_words_say_skinny():
    judged = lambda weight: {"description": "a minotaur", "answers": {"kind": {"legend": 1.0}, "group_1": {"legend_beasts": 1.0}, "animal_1": {"minotaur": 1.0}, "animal_1_same": {"yes": 1.0}, "usual_weight": {weight: 1.0}}, "asked": {k: {"level": 2, "options": {}, "ask": ""} for k in ("kind", "group_1", "animal_1", "animal_1_same", "usual_weight")}}
    from backend.revise import SCULPTED
    from backend.compile import Judged
    from backend.people import chosen
    J = lambda w: Judged(judged(w), L.load())
    assert chosen(J("unsaid"), ["human"])["to"]["strength"] == "massive"; thin = chosen(J("small"), ["human"])["to"]; assert thin["flesh"] == "skinny" and "strength" not in thin


def test_an_owlbear_stands_like_a_bear():
    _, done = made("owlbear"); ph = build(done["genome"], done["decisions"]); assert ph["plan"]["trunk"]["part"].startswith("trunk_bear") and ph["plan"]["heads"][0]["part"] == "head_owl" and len(ph["plan"]["limbs"]) == 2 and not done["genome"].get("folk")


def test_a_unicorn_with_the_tail_of_another_stays_white():
    _, done = made("unicorn_peacock_tail"); assert {"do": "paint", "part": "coat", "value": "white"}.items() <= next(o for o in done["genome"]["built"] if o["do"] == "paint").items()


def test_a_mermaid_is_a_woman_with_one_tail_and_no_fin_through_her_shirt():
    _, done = made("mermaid"); ph = build(done["genome"], done["decisions"]); assert done["genome"]["folk"]["value"] == "woman" and ph.get("hair") and not ph["plan"].get("fins") and not any(o["do"] == "fin" for o in done["genome"].get("built") or [])


def test_a_gorgon_keeps_her_snakes_and_nobody_else_gets_them_by_chance():
    from backend.people import drawn
    from test_questions import told
    said = lambda **hair: (lambda d: build(d["genome"], d["decisions"])["hair"])(compile(told("Medusa", kind="legend", group_1="legend_beasts", animal_1="gorgon", animal_1_same="yes", hair_colour="dark_brown", **hair)[0]))
    assert {(h["style"], h["colour"]) for h in (said(hair="snakes"), said(hair={"long_hair": .6, "snakes": .4}))} == {("snakes", "emerald")}
    assert {drawn({"value": "woman", "to": {}, "n": n}, "hair", {"bob": .55, "snakes": .45}) for n in range(40)} == {"bob"}
