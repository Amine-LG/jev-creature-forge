"""Machines: chosen piece by piece from library/machines.json, by Jev's answers when they are made, by hand or in words afterwards."""
import json
import re
from copy import deepcopy
from pathlib import Path

import pytest

from backend import choices as C, compile as M, edits as E, library as L, machines, questions as Q, revise as R
from backend.phenotype import build
from backend.told import explain
from jev_stub import Jev, collect, forged, jev  # noqa: F401  (fixture)

SLOTS = machines.slots(); OPTIONS = [(k, o) for k, r in SLOTS.items() for o in r["options"]]
ROBOT = dict(kind="thing", thing="alive_robot", body="alive_robot")
THINKER = dict(ROBOT, colour="white", second_colour="cobalt", expression="worried", machine_stature="slender", machine_skull="dome", machine_lights="two_round", machine_glow="ice", machine_crown="dish", machine_sides="phones", machine_gauge="lamps", machine_pack="nothing_there", machine_fingers="nimble", machine_finish="matt")
DIGGER = dict(ROBOT, colour="yellow", second_colour="black", expression="grumpy", machine_stature="heavy", machine_skull="block", machine_lights="visor", machine_glow="red", machine_crown="beacon", machine_sides="hubs", machine_gauge="speaker", machine_pack="jets", machine_fingers="tongs", machine_finish="worn")


def robot(*orders: dict, told: list | None = None) -> dict: return R.revise(R.revise(R.born("human", None, None), [{"do": "thing", "value": "robot"}]), list(orders), told)
def shown(ph: dict) -> dict: return {"machine": ph["plan"]["machine"], "plate": ph["plate"]}


def test_every_option_can_be_drawn_and_says_what_it_looks_like():
    known = set(re.search(r"const BUILD = \{(.*?)\n\};|const BUILD = \{(.*?)\};", Path("static/forge3d/machine/robot.js").read_text("utf-8"), re.S).group(0).replace(" ", "").replace("\n", "").replace("{", ",").split(",")); known = {k.split(":")[0] for k in known if ":" in k} | {"eyes"}
    for slot, option in OPTIONS:
        e = SLOTS[slot]["options"][option]; assert e["looks"] and set(e.get("set") or {}) <= known, (slot, option); assert set(e.get("paint") or {}) <= {"glow", "wear", "rust", "finish"}
    assert set(L.load()["things"]["robot"]["machine"]) == set(SLOTS)          # it begins with one option in every place


def test_two_descriptions_with_other_answers_give_two_other_robots(jev):
    one, two = forged("the first", **THINKER)["phenotype"], forged("the second", **DIGGER)["phenotype"]; a, b = one["plan"]["machine"], two["plan"]["machine"]
    assert sum(a.get(k) != b.get(k) for k in a) > 14 and one["plate"]["shell"] != two["plate"]["shell"] and one["plate"]["glow"] != two["plate"]["glow"] and a["face"] != b["face"]
    assert a["dish"] and not a["antenna"] and b["beacon"] and b["eyes"]["n"] == 1 and forged("the first", **THINKER)["phenotype"] == one          # and always the same one


def test_the_words_alone_make_no_robot(jev):
    assert "machine" not in forged("a robot, an android, a machine", kind="animal", group_1="dogs", animal_1="red_fox")["phenotype"]["plan"]
    assert forged("a red fox", **THINKER)["phenotype"]["plan"]["machine"]["dish"]


def test_a_machine_is_asked_about_its_pieces_and_not_about_fur(jev):
    forged("the first", **THINKER); asked = {k for call in jev.calls for k in call["questions"]}; late = set(jev.calls[-1]["questions"])
    assert {f"machine_{k}" for k in SLOTS} <= late and not {"skin", "pattern", "growth"} & late
    forged("a box", kind="thing", thing="alive_box", body="alive_box"); assert not {k for call in jev.calls for k in call["questions"] if k.startswith("machine_")} and asked


def test_a_being_that_no_animal_shows_can_become_a_machine(jev):
    done = forged("a mind made of numbers", kind="idea", thing=Q.LIVING, stands=L.load()["bodies"]["alive_robot"]["stands"][0], **{k: v for k, v in THINKER.items() if k not in {"kind", "thing"}})
    assert done["phenotype"]["plan"]["machine"]["dish"] and any("machine_skull" in c["questions"] for c in jev.calls)


@pytest.mark.parametrize("slot,option", OPTIONS)
def test_changing_one_place_keeps_all_the_others(slot, option):
    order = {"do": "machine", "part": slot, "value": option}; assert R.valid([order]); base = robot({"do": "paint", "part": "coat", "value": "cobalt"}, {"do": "machine", "part": "skull", "value": "ball"}, {"do": "machine", "part": "lights", "value": "visor"}); told = []; after = R.revise(base, [order], told); row = SLOTS[slot]["options"][option]; assert told[0]["done"] or shown(after) == shown(base)
    may = {k for e in SLOTS[slot]["options"].values() for k in e.get("set") or {}}; assert {k for k in after["plan"]["machine"] if after["plan"]["machine"][k] != base["plan"]["machine"].get(k)} <= may
    if not row.get("colour"): assert after["plate"]["shell"] == base["plate"]["shell"]


def test_an_unknown_piece_is_no_order(): assert not R.valid([{"do": "machine", "part": "skull", "value": "banana"}]) and not R.valid([{"do": "machine", "part": "hat", "value": "ball"}]) and not R.valid([{"do": "machine", "value": "ball"}])


def test_the_usual_orders_work_on_paint_light_and_size():
    base = robot(); told = []
    ph = R.revise(base, [{"do": "paint", "part": "coat", "value": "white"}, {"do": "paint", "part": "eyes", "value": "crimson"}, {"do": "paint", "part": "head", "value": "yellow"}, {"do": "scale", "part": "head", "by": 1.3}, {"do": "scale", "part": "size", "by": 1.5}, {"do": "count", "part": "eyes", "n": 1}, {"do": "look", "value": "beaming"}, {"do": "horns", "on": False}, {"do": "don", "value": "scarf"}, {"do": "cover", "part": "coat", "value": "metal"}], told)
    assert all(r["done"] for r in told), told; now = ph["plan"]["machine"]; assert max(ph["plate"]["glow"]) == 1 and now["head"] > base["plan"]["machine"]["head"] and ph["height_m"] > base["height_m"] and now["eyes"]["n"] == 1 and now["face"]["curve"] > .5 and not now["antenna"] and ph["worn"][0]["id"] == "scarf" and ph["plate"]["finish"]


def test_what_a_machine_cannot_have_is_said_in_one_kind_sentence():
    base = robot(); told = []
    after = R.revise(base, [{"do": "cover", "part": "coat", "value": "fur"}, {"do": "head", "from": "brown_bear"}, {"do": "hair", "value": "long"}, {"do": "pattern", "value": "stripes"}, {"do": "scale", "part": "tail", "by": 1.4}, {"do": "count", "part": "legs", "n": 7}, {"do": "wings", "on": False}, {"do": "paint", "part": "tail", "value": "white"}, {"do": "dress"}, {"do": "wet"}, {"do": "over", "part": "all", "value": "moss"}], told)
    assert shown(after) == shown(base); assert all(not r["done"] and re.fullmatch(r"[A-Z][^.]+\.", r["note"]) for r in told), told


def test_it_can_become_something_else_and_back():
    fox = R.revise(robot(), [{"do": "whole", "from": "red_fox"}]); box = R.revise(robot(), [{"do": "thing", "value": "box"}])
    for ph in (fox, box): assert "machine" not in ph["plan"] and "plate" not in ph
    assert shown(R.revise(fox, [{"do": "thing", "value": "robot"}])) == shown(robot())
    told = []; R.revise(fox, [{"do": "machine", "part": "skull", "value": "ball"}], told); assert not told[0]["done"] and told[0]["note"]


def test_the_panel_offers_every_piece_and_what_is_there_is_marked(jev):
    done = forged("the second", **DIGGER); genome, rows = done["genome"], done["decisions"]
    for part in {r["part"] for r in SLOTS.values()}:
        d = C.choices(part, genome, rows); mine = [k for k, r in SLOTS.items() if r["part"] == part]; assert d["places"] and not d["materials"] and not d["coverings"]
        for k in mine:
            told = [s for s in d["shapes"] if s["kind"] == SLOTS[k]["title"]]; assert [s["id"] for s in told] == list(SLOTS[k]["options"]); assert [s["id"] for s in told if s.get("now")] == [DIGGER.get(f"machine_{k}", next(iter(SLOTS[k]["options"])))], k
            for s in told: assert R.valid(s["orders"]) and build({**genome, "edits": s["orders"]}, rows)
    assert {p["part"] for p in C.choices("head", genome, rows)["parts"]} <= set(R.PARTS) and not any(p["part"] in {"beak", "wings", "mane"} for p in C.choices("head", genome, rows)["parts"])


def test_a_change_in_words_reaches_the_pieces_and_leaves_the_rest(jev, monkeypatch, tmp_path):
    from jev_stub import Ledger
    monkeypatch.setattr(E, "SemanticEngine", Jev); monkeypatch.setattr(E, "open_ledger", Ledger); monkeypatch.setattr(E, "folder", lambda run: tmp_path / run); monkeypatch.setattr(E, "get_api_key", lambda: "test-only")
    made = forged("the first", **THINKER); was = deepcopy(made["phenotype"]); Jev.says = {k: E.NOT for k in E.later_questions({}, made["phenotype"]) if k.startswith("machine_")} | {"machine_crown": "two_wires", "machine_finish": "rusty", "turns": E.NOT, "turns_again": E.NOT}
    done = collect(E.edit("the first", "two aerials, and rusty please", made["genome"], made["decisions"]))[-1]; now = done["phenotype"]
    assert now["plan"]["machine"]["wires"] == 2 and not now["plan"]["machine"]["dish"] and now["plate"]["rust"] == 1 and now["plate"]["shell"] == was["plate"]["shell"] and now["plan"]["machine"]["skull"] == was["plan"]["machine"]["skull"]
    from backend.app import GenomeBody
    GenomeBody(genome=done["genome"], history=done["decisions"])


def test_other_creatures_are_asked_nothing_about_machines():
    assert not any(k.startswith("machine_") for k in E.later_questions({}, R.born("red_fox"))) and "machine" not in R.born("red_fox")["plan"]


def test_the_finish_says_more_than_the_word_metal(jev):
    said = dict(ROBOT, speaks_coat="yes", made_coat="metal", colour_coat="orange", machine_finish="rusty", second_colour="orange"); plate = forged("rusty and orange", **said)["phenotype"]["plate"]
    assert plate["rust"] == 1 and plate["shell"][0] > plate["shell"][2] * 5 and plate["accent"] != plate["shell"]          # and a second colour that is the first one again is none


def test_a_size_that_was_chosen_survives_another_build():
    big = robot({"do": "scale", "part": "head", "by": 1.2}, {"do": "machine", "part": "stature", "value": "heavy"}); plain = robot({"do": "machine", "part": "stature", "value": "heavy"})
    assert big["plan"]["machine"]["head"] == pytest.approx(plain["plan"]["machine"]["head"] * 1.2, rel=.01) and machines.is_there(big, "stature", "heavy") and not machines.is_there(big, "stature", "toy")


# --- its name, its sign, its tail, what it moves on -------------------------------------------------------------------------------------------------
NAMED = [('a robot called "bolt"', "BOLT"), ("a robot named 'R2-D2' on wheels", "R2-D2"), ("a robot called \u201cZo\u00eb\u201d", "ZOE"), ("ein Roboter namens \u201eMax\u201c", "MAX"), ("un robot \u00ab Lumi \u00bb", "LUMI"), ("the robot \u2018v1.5\u2019", "V1.5"),
         ('one called "supercalifragilistic"', "SUPERCALIF"), ('it says "hello my friend" and is called "Bo"', "BO"), ("grandma's robot and the dog's bone", None), ('a robot called ""', None), ('a "???" robot', None), ('a robot called "<script>"', "SCRIPT"), ("a red robot", None), ('called "\u4e2d\u6587"', None), ('"-.-"', None), (None, None)]


@pytest.mark.parametrize("words,name", NAMED)
def test_a_word_in_quotation_marks_is_its_name(words, name): assert machines.quoted(words) == name and (name is None or machines.is_name(name))


def test_the_name_is_read_by_code_and_a_saved_robot_keeps_it(jev):
    done = forged('a robot called "bolt"', **THINKER); now = done["phenotype"]["plan"]["machine"]; assert now["name"] == "BOLT" and not any("name" in k and k.startswith("machine") for call in jev.calls for k in call["questions"])
    assert build(done["genome"], done["decisions"])["plan"]["machine"] == now and "name" not in forged("a robot without one", **THINKER)["phenotype"]["plan"]["machine"]
    assert "BOLT" in " ".join(r["text"] for r in done["phenotype"]["why"]["body"]) and "BOLT" in machines.now(done["phenotype"])


def test_only_letters_that_can_be_painted_are_a_name():
    for bad in ("bolt", "A B", "ABCDEFGHIJK", "", "<B>", "--", 7, None, ["A"], {"a": 1}): assert not R.valid([{"do": "machine", "part": "name", "value": bad}]), bad
    assert R.valid([{"do": "machine", "part": "name", "value": "R2-D2"}, {"do": "machine", "part": "name", "on": False}])
    told = []; named = robot({"do": "machine", "part": "name", "value": "BO"}, told=told); assert named["plan"]["machine"]["name"] == "BO" and told[0]["done"] and "gauge" in told[0]["note"]
    assert "name" not in R.revise(named, [{"do": "machine", "part": "name", "on": False}])["plan"]["machine"]


def test_a_name_can_be_given_in_words_afterwards(jev, monkeypatch, tmp_path):
    from jev_stub import Ledger
    monkeypatch.setattr(E, "SemanticEngine", Jev); monkeypatch.setattr(E, "open_ledger", Ledger); monkeypatch.setattr(E, "folder", lambda run: tmp_path / run); monkeypatch.setattr(E, "get_api_key", lambda: "test-only")
    made = forged("the first", **THINKER); Jev.says = {k: E.NOT for k in E.later_questions({}, made["phenotype"]) if k.startswith("machine_")} | {"machine_tail": "plug_on_a_cable", "turns": E.NOT, "turns_again": E.NOT}
    now = collect(E.edit("the first", 'write "Ada" on it and give it a plug', made["genome"], made["decisions"]))[-1]["phenotype"]["plan"]["machine"]; assert now["name"] == "ADA" and now["plug"]


def test_a_tail_a_long_neck_and_a_wheel_can_be_changed_like_everything_else():
    pick = lambda part, value: {"do": "machine", "part": part, "value": value}; told = []; ph = robot(pick("tail", "brush"), pick("neck", "long"), pick("ride", "one_wheel"), {"do": "scale", "part": "tail", "by": 1.2}, {"do": "scale", "part": "neck", "by": 1.2}, {"do": "paint", "part": "tail", "value": "white"}, told=told); now = ph["plan"]["machine"]
    assert all(r["done"] for r in told), told; assert now["brush"] == 1.2 and now["neck"] == pytest.approx(3.84) and now["wheel"] and ph["plate"]["parts"]["tail"] and machines.is_there(ph, "tail", "brush") and R.there(ph, "legs") and not R.there(ph, "feet")
    from backend.asked import have
    assert have(ph, "legs") == 0 and have(ph, "tail") == 1; told = []; gone = R.revise(ph, [{"do": "tail", "on": False}, {"do": "scale", "part": "feet", "by": 1.3}], told); assert not R.there(gone, "tail") and [r["done"] for r in told] == [True, False]


def test_a_name_costs_no_other_creature_anything(jev): assert "name" not in str(forged('a fox called "Rusty"', kind="animal", group_1="dogs", animal_1="red_fox")["phenotype"]["plan"].keys())


# --- a name is no description, and a piece of its own is nothing it wears ------------------------------------------------------------------------------
@pytest.mark.parametrize("words,left", [('A friendly robot called "TIGER", white and blue', "A friendly robot, white and blue"), ("ein Roboter namens \u201eMax\u201c, blau", "ein Roboter, blau"), ('"BOLT" is a small robot', "It is a small robot"), ('A "REX" robot', "A robot"),
    ('This robot is called "Bolt" and has a key', "This robot is given a name and has a key"), ('a robot called "Iron Lion", grey', "a robot, grey"), ('a robot shaped like a "whale"', 'a robot shaped like a "whale"'), ('A cat called "Tiger"', 'A cat called "Tiger"'), ("the robot's owner and the dog's bone", "the robot's owner and the dog's bone"), ("robot", "robot"), ("", "")])
def test_a_name_is_taken_out_of_the_words_that_describe_a_machine(words, left): assert machines.unnamed(words) == left


def test_jev_and_the_code_read_a_machine_without_its_name(jev):
    done = forged('a robot called "TWO TIGER" or "Tiger", with ears', **THINKER); assert jev.calls and all("tiger" not in json.dumps(call["state"]).lower() for call in jev.calls)
    from backend import questions as Q
    assert Q.numbers('a robot called "TWO"') == [] and Q.numbers('a robot called "TWO" with three eyes') == [("three", 3)] and done["phenotype"]["plan"]["machine"]["name"] == "TIGER"
    assert E.state_of('write "Tiger" on it', done["phenotype"], done["genome"], None)["request"] == "write a name on it"


@pytest.mark.parametrize("words,slots,extra,worn,note", [
    ("a robot with a big sunburst standing on its head like a crown and a key in its back", {"crown": "sunburst", "pack": "key"}, {"worn_head": "crown", "names_head": .97, "beyond": "key", "on_it": .97, "closest": "crown"}, [], False),
    ("a robot with a rosette of loops on its forehead", {"sign": "rosette"}, {"beyond": "rosette", "on_it": .97, "closest": "flowers"}, [], False),
    ("a robot with one huge rocket on its back", {"pack": "one_rocket"}, {"worn_body": "backpack", "names_body": .97, "beyond": "rocket", "on_it": .97, "closest": "backpack"}, [], False),
    ("a robot with one star on a stalk and no legs", {"crown": "star_on_stalk", "ride": "floating"}, {"beyond": "star", "on_it": .97, "in_place": "legs", "clue": "lantern"}, [], False),
    ("a robot with a sunburst on its head and a sword", {"crown": "sunburst"}, {"worn_hand": "umbrella", "names_hand": .97}, ["umbrella"], False),
    ("a robot with an aerial that wears a bowler", {"crown": "wire"}, {"worn_head": "bowler", "names_head": .97}, ["bowler"], False),
    ("a robot with a trident", {"crown": "bald"}, {"beyond": "trident", "on_it": .97, "closest": "nothing"}, [], True)])
def test_a_piece_of_its_own_is_neither_worn_nor_missing(jev, words, slots, extra, worn, note):
    done = forged(words, **{k: v for k, v in THINKER.items() if not k.startswith("machine_")}, **{f"machine_{k}": v for k, v in slots.items()}, **extra)
    assert [w["id"] for w in done["phenotype"].get("worn") or []] == worn; assert ("I cannot make" in (done["note"] or "")) == note, done["note"]


def test_the_question_for_what_is_missing_knows_the_pieces(jev):
    forged("a robot with a rosette and a trident", **{**THINKER, "machine_sign": "rosette"}); ask = next(call["questions"]["beyond"] for call in jev.calls if "beyond" in call["questions"]); text = json.dumps(ask)
    assert "built into it" in text and "rosette of loops" in text and "one huge rocket" in text and "trident" in ask["criteria"]; other = forged("a fox with a trident", kind="animal", group_1="dogs", animal_1="red_fox"); assert other["phenotype"]
    assert "built into" not in json.dumps([call["questions"] for call in jev.calls[-3:]])


def test_an_edit_gives_a_machine_its_piece_and_no_thing_beside_it(jev, monkeypatch, tmp_path):
    from jev_stub import Ledger
    monkeypatch.setattr(E, "SemanticEngine", Jev); monkeypatch.setattr(E, "open_ledger", Ledger); monkeypatch.setattr(E, "folder", lambda run: tmp_path / run); monkeypatch.setattr(E, "get_api_key", lambda: "test-only")
    made = forged("the first", **THINKER); Jev.says = {k: E.NOT for k in E.later_questions({}, made["phenotype"]) if k.startswith("machine_")} | {"machine_pack": "one_rocket", "wearing": "yes", "worn_add": "backpack", "thing": "none", "turns": E.NOT, "turns_again": E.NOT}
    done = collect(E.edit("the first", "give it one huge rocket", made["genome"], made["decisions"]))[-1]; assert done["phenotype"]["plan"]["machine"]["rocket"] and not done["phenotype"].get("worn") and "cannot" not in (done.get("note") or "")


def test_a_machine_put_on_the_body_of_an_animal_stays_a_machine(jev, monkeypatch, tmp_path):
    from jev_stub import Ledger
    monkeypatch.setattr(E, "SemanticEngine", Jev); monkeypatch.setattr(E, "open_ledger", Ledger); monkeypatch.setattr(E, "folder", lambda run: tmp_path / run); monkeypatch.setattr(E, "get_api_key", lambda: "test-only")
    made = forged("the first", **THINKER); quiet = {k: E.NOT for k in E.later_questions({}, made["phenotype"]) if k.startswith("machine_")} | {"thing": "none", "turns_again": E.NOT}
    Jev.says = quiet | {"machine_ride": "four_paws", "speaks_body": "yes", "whole": "first", "group_1": "cats", "animal_1": "lion", "whose_body": "first", "turns": "kind", "remake": "body"}
    done = collect(E.edit("the first", "put it on the body of a lion", made["genome"], made["decisions"]))[-1]; plan = done["phenotype"]["plan"]; assert plan["machine"]["stands"] == {"legs": 4, "foot": "paw"} and "living" not in (done.get("note") or "")


def test_a_piece_of_an_animal_comes_only_where_the_words_name_that_part(jev):
    said = dict(ROBOT, speaks_arms="yes", whose_arms="first", machine_fingers="hooves", machine_ride="eight_legs", **two("cattle")); m = forged("a robot with the hands of a cow", **said)["phenotype"]["plan"]["machine"]
    assert m["grip"] == "hoof" and not m["stands"]; m = forged("a robot with the hands and the legs of a cow", **said | {"speaks_legs": "yes", "whose_legs": "first", "machine_ride": "four_hooves"})["phenotype"]["plan"]["machine"]; assert m["grip"] == "hoof" and m["stands"]["legs"] == 4


@pytest.mark.parametrize("words,thing,animal,kind", [('A blue toy robot called "BO" with a whale on its forehead and the broad tail of a whale', .775, .21, Q.IDEA), ("a robot dog", .52, .47, Q.REAL), ("a wooden owl", .7, .28, Q.REAL)])
def test_an_animal_that_only_describes_a_part_does_not_take_over_a_robot(jev, words, thing, animal, kind):
    judged = deepcopy(forged(words, **THINKER)["genome"]["judged"]); judged["answers"] |= {"kind": {Q.THING: thing, Q.ANIMAL: animal}, "group_1": {"sea_mammals": .96, "none": .04}}; judged["asked"]["group_1"]["options"] = {"sea_mammals": "", "none": ""}
    assert Q.kind_of(judged) == kind


# --- what people really write --------------------------------------------------------------------------------------------------------------------------

def test_a_colour_for_one_part_is_not_the_colour_of_all_of_it(jev):
    said = dict(ROBOT, speaks_feet="yes", colour_feet="orange", colour="orange", second_colour="orange"); plate = forged("a small robot with orange boots", **said)["phenotype"]["plate"]
    assert plate["parts"]["feet"][0] > plate["parts"]["feet"][2] * 5 and plate["shell"] != plate["parts"]["feet"]
    two = forged("a robot with green eyes and red hands", **ROBOT, speaks_eyes="yes", colour_eyes="emerald", speaks_arms="yes", colour_arms="crimson", colour="emerald", second_colour="yellow")["phenotype"]["plate"]; assert two["parts"]["arms"] != two["shell"]
    whole = forged("an orange robot with orange boots", **said, speaks_coat="yes", colour_coat="orange")["phenotype"]["plate"]; assert whole["shell"] == whole["parts"]["feet"]          # said of all of it, it is all of it


def test_more_arms_than_a_machine_can_have_are_told(jev):
    done = forged("a robot with four arms", **ROBOT, speaks_arms="yes", number_1="arms"); assert "two arms" in done["note"]
    assert "two arms" not in (forged("a robot with one antenna", **ROBOT, speaks_horns="yes", number_1="horns")["note"] or "")


def test_a_machine_lifts_off_without_wings():
    base = robot(); up = R.revise(base, R.takes_off(base)); assert up["plan"]["machine"]["floats"] and not machines.lifts(up); assert not R.revise(up, machines.lifts(up, False))["plan"]["machine"]["floats"]
    assert R.takes_off(R.born("red_fox"))[-1] == {"do": "fly"}


def test_a_steam_engine_comes_with_its_chimney(jev):
    said = dict(kind="thing", thing="alive_train", body="alive_train", beyond="chimney", on_it=.95); assert "chimney" not in (forged("a steam engine with a chimney", **said)["note"] or "")


def test_every_reason_is_true_of_a_machine(jev):
    done = forged("a robot", **ROBOT, machine_skull="rounded_box"); told = {}
    for r in explain(done["genome"], done["decisions"], done["phenotype"], build): told.setdefault(r["part"], []).append((r["from"], r["text"]))
    assert ("jev", "A wide box with round corners, like an old television set") in told["head"]          # the usual head, and Jev chose it
    assert not re.search(r"human legs|soft pads|bare skin|human skin", str(told), re.I)


def test_nothing_is_not_a_reason():
    base = robot(); report = []; R.revise(base, R.takes_off(base), report); assert report[0]["text"] == "It floats in the air above a glowing ring"


def test_a_bunch_of_flowers_is_one_thing():
    from backend.clothes import an
    assert [an(x) for x in ("bunch of flowers", "glasses", "magnifying glass", "umbrella")] == ["a bunch of flowers", "glasses", "a magnifying glass", "an umbrella"]


# --- parts of animals ----------------------------------------------------------------------------------------------------------------------------------

def test_every_animal_can_lend_a_machine_its_body_its_hands_or_its_tail():
    """Four, six and eight legs, every kind of tail: a piece that is like it, or one sentence that there is none."""
    for who in sorted(M.animals()):
        plan = M.donor(who)["plan"]; rows = {l["at"] for l in plan.get("limbs") or [] if l.get("role") == "leg"}; found = machines.like("body", M.family(who, "body"))
        if 2 <= len(rows) <= 4 and M.family(who, "body") not in ({"bird"}, {"penguin"}): assert len(found) == 1 and machines.slots()["ride"]["options"][found[0][1]]["set"]["stands"]["legs"] in {4, 6, 8}, who
    for region, kinds in {"tail": "tails", "arms": "arms", "legs": "legs"}.items():
        names = {x for r in SLOTS.values() for e in r["options"].values() for x in (e.get("like") or {}).get(region, ())}; assert names & set(L.load()[kinds]) and len([k for k in names if len(machines.like(region, {k})) != 1]) == 0, region


PARTS_OF = [("tail", "emperor_scorpion", "sting", 1.0), ("tail", "horse", "strands", 1.0), ("tail", "nile_crocodile", "ridge", 1.0), ("tail", "domestic_cat", "curl", 1.0), ("arms", "edible_crab", "grip", "pincer"), ("arms", "brown_bear", "grip", "paw"), ("arms", "cattle", "grip", "hoof"),
            ("body", "lion", "stands", {"legs": 4, "foot": "paw"}), ("body", "plains_zebra", "stands", {"legs": 4, "foot": "hoof"}), ("body", "goliath_birdeater", "stands", {"legs": 8, "foot": "point"}), ("legs", "red_deer", "stands", {"legs": 2, "foot": "hoof"}), ("wings", "golden_eagle", "wings", 1.0)]


def two(animal: str) -> dict:
    """The answers when the words name this animal and another one: only then Jev is asked whose a part is."""
    group = next(g for g, row in L.load()["groups"].items() if animal in row["members"]); return dict(group_1=group, animal_1=animal, group_2="dogs", animal_2="red_fox")


@pytest.mark.parametrize("part,animal,key,value", PARTS_OF)
def test_a_part_of_an_animal_becomes_a_piece_of_the_machine(jev, part, animal, key, value):
    done = forged(f"a robot with the {part} of an animal and the back of another one", **ROBOT, **{f"speaks_{part}": "yes", f"whose_{part}": "first"}, **two(animal)); m = done["phenotype"]["plan"]["machine"]
    assert m[key] == value and "cannot" not in (done["note"] or ""), (m.get(key), done["note"])


def test_one_animal_is_enough(jev):
    done = forged("a robot with the tail of a donkey", **ROBOT, speaks_tail="yes", kind_tail="hanging_hair")["phenotype"]["plan"]["machine"]; assert done["strands"] and not done["fluke"]
    assert forged("a robot with the body of a bull", **ROBOT, speaks_body="yes", machine_ride="four_hooves")["phenotype"]["plan"]["machine"]["stands"]["legs"] == 4
    assert forged("a robot with a train of feathers", **ROBOT, speaks_tail="yes", kind_tail="feather_train")["phenotype"]["plan"]["machine"]["fan"]


def test_a_part_that_cannot_be_built_is_told(jev):
    done = forged("a robot with the arms of a mantis and the feet of a bird", **ROBOT, speaks_arms="yes", whose_arms="first", **two("praying_mantis")); assert re.search(r"I cannot build the hands of .+ on a machine yet", done["note"])


def test_the_colour_of_a_tail_does_not_run_over_the_whole_machine(jev):
    said = dict(ROBOT, speaks_tail="yes", colour_tail="crimson", kind_tail="raised_sting", colour={"crimson": .67, "deep_red": .18, "black": .1, "ember": .05}); plate = forged("a robot with a red sting", **said)["phenotype"]["plate"]
    assert plate["parts"]["tail"][0] > .3 and max(plate["shell"]) < .05


def test_wings_and_more_legs_come_in_words_afterwards():
    base = robot(); up = R.revise(base, [{"do": "wings", "on": True}, {"do": "count", "part": "legs", "n": 8}]); assert up["plan"]["machine"]["wings"] and machines.legs(up) == 8
    down = R.revise(up, [{"do": "wings", "on": False}, {"do": "count", "part": "legs", "n": 2}]); assert not down["plan"]["machine"]["wings"] and machines.legs(down) == 2 and shown(down) != shown(up)


def test_a_robot_with_parts_of_two_animals_is_no_mixture_of_them(jev):
    judged = deepcopy(forged("a robot with the paws of a bear and the tail of a cow", **THINKER)["genome"]["judged"]); judged["answers"] |= {"kind": {Q.MIXTURE: .6, Q.THING: .35}}
    assert Q.kind_of(judged) == Q.IDEA; judged["description"] = "a bear with the tail of a cow"; assert Q.drawn(judged) == Q.MIXTURE
