"""Parts of animals on machines and parts of machines on animals."""
from copy import deepcopy

import pytest

from backend import asked, choices as C, compile as M, edits as E, library as L, machines, questions as Q, revise as R
from backend.phenotype import build
from jev_stub import forged, jev  # noqa: F401

ROBOT = dict(kind="thing", thing="alive_robot", body="alive_robot")
SLOTS = machines.slots()
DEFAULT = L.load()["things"]["robot"]["machine"]


def edit(done, words, **answers):
    p = {k: {"probabilities": {v: 1} if isinstance(v, str) else v} for k, v in answers.items()}
    asked = [{}, machines.changes(E.choice, E.NOT)] if all(k.startswith("machine_") and k != "machine_parts" for k in answers) else None
    return E.apply_answers(done["genome"], p, history=done["decisions"], instruction=words, asked=asked)


@pytest.fixture(scope="module")
def plain():
    return M.compile(dict(description="a robot", asked={}, answers={"body": {"alive_robot": 1}}))


@pytest.mark.parametrize("slot,option", [(k, o) for k, row in SLOTS.items() for o in row["options"]])
def test_every_piece_in_words_by_tap_and_back(plain, slot, option):
    row = SLOTS[slot]; part = row["part"]; entry = row["options"][option]; forms = row["options"]
    base = next((o for o, e in forms.items() if e.get("bare")), DEFAULT[slot])
    if base == option: base = next(o for o in forms if o != option)
    before = {**plain, "genome": {**plain["genome"], "edits": [{"do": "machine", "part": slot, "value": base}]}}
    key = f"machine_{slot}"; assert option in machines.questions(3, Q.q, L.load())[key]["options"]
    done = edit(before, entry["looks"], **{key: option}); ph = done["phenotype"]
    assert machines.is_there(ph, slot, option) and done["changes"][0]["text"] == machines.said(entry)
    tap = next(s for s in C.pieces(part, before["genome"], build(before["genome"])) if s["kind"] == row["title"] and s["id"] == option)
    assert tap["looks"] == entry["looks"] and R.valid(tap["orders"])
    after = R.revise(build(before["genome"]), tap["orders"]); assert machines.is_there(after, slot, option)
    # Paint has no size. Signs, hubs and flags grow with the head.
    size = "muzzle" if slot == "face" else "head" if slot == "sides" and option in {"hubs", "flag"} else part
    if not entry.get("bare") and slot != "finish":
        for by in (.8, 1.3):
            changed, report = C.attempt(ph, {"do": "scale", "part": size, "by": by})
            assert changed and machines.is_there(changed, slot, option), report
    back = edit(done, forms[base]["looks"], **{key: base})
    assert machines.is_there(back["phenotype"], slot, base) and not machines.is_there(back["phenotype"], slot, option)


@pytest.mark.parametrize("slot,option,part,key", [
    ("face", "beak", "beak", "beak"), ("face", "flat_bill", "beak", "bill"), ("face", "trunk", "trunk", "trunk"),
    ("face", "whiskers", "muzzle", "whiskers"), ("sides", "mane", "mane", "mane"), ("pack", "shell", "shell", "shell"),
    ("pack", "clear_wings", "wings", "gauze"), ("pack", "dragon_wings", "wings", "bat"), ("tail", "fish_fin", "fin", "fin")])
def test_animal_names_work_in_edits_and_menus(plain, slot, option, part, key):
    made = edit(plain, f"give it a {part}", **{f"machine_{slot}": option})
    big = edit(made, f"make the {part} bigger", **{f"has_{part}": "yes", f"size_{part}": "more"})
    assert big["phenotype"]["plan"]["machine"][key] > 1 and not big["note"]
    panel = C.choices(part, big["genome"], big["decisions"])
    assert panel["there"] and panel["remove"] and panel["sizes"]
    assert not R.there(R.revise(big["phenotype"], panel["remove"]), part)
    gone = edit(big, f"remove the {part}", **{f"has_{part}": "no"})
    assert not R.there(gone["phenotype"], part) and not gone["note"]


def test_colours_counts_and_missing_parts(plain):
    made = edit(plain, "a shell, four paws and a furry tail", machine_pack="shell", machine_ride="four_paws", machine_tail="woolly_ball")
    green = edit(made, "paint the shell green", has_shell="yes", colour_shell="emerald")
    assert green["phenotype"]["plate"]["parts"]["back"][1] > .1
    assert C.counts("legs", made["phenotype"])["now"] == 4
    two = edit(green, "two tails", has_tail="yes", count_tail="two")
    assert asked.have(two["phenotype"], "tail") == 1 and "one tail" in two["note"] and "legs" not in two["note"]


def test_a_robot_that_borrows_a_part_is_a_robot_and_a_robot_animal_is_that_animal(jev):
    judged = deepcopy(forged("a robot with the trunk of an elephant", **ROBOT)["genome"]["judged"]); judged["answers"] |= {"kind": {Q.ANIMAL: .65, Q.THING: .34}, "group_1": {"giants": .7, "none": .3}, "speaks_trunk": {"yes": .99, "unsaid": .01}}
    judged["asked"]["group_1"]["options"] = {"giants": "", "none": ""}; assert Q.drawn(judged) == Q.THING and Q.kind_of(judged) == Q.IDEA
    judged["answers"]["speaks_trunk"] = {"unsaid": 1.0}; assert Q.drawn(judged) == Q.ANIMAL and Q.kind_of(judged) == Q.REAL


def test_one_pair_of_ears_is_enough(jev):
    now = forged("a robot with big ears", **ROBOT, machine_crown="animal_ears", machine_sides="sail_ears")["phenotype"]["plan"]["machine"]; assert bool(now["tall_ears"]) != bool(now["sails"])


@pytest.mark.parametrize("animal,thing", [(.79, .21), (.45, .55)])
def test_saved_animal_keeps_its_body_when_a_part_was_spoken(jev, animal, thing):
    done = forged("a fox with metal legs", kind=Q.ANIMAL, group_1="dogs", animal_1="red_fox", speaks_legs="yes", made_legs="metal")
    genome = done["genome"]; saved = genome["judged"]; saved["description"] = "a fox with robot legs"
    saved["answers"]["kind"] = {Q.ANIMAL: animal, Q.THING: thing}
    assert "machine_parts" not in saved["answers"] and Q.kind_of(saved) == Q.REAL
    assert "stance" in Q.trusted(saved)["answers"]
    assert build(M.compile(saved)["genome"] | {"card": genome["card"]}) == build(genome)
    assert E.drawn(build(M.exchanged(genome, "made_legs", "metal")["genome"])) == E.drawn(build(genome))


def test_saved_machine_keeps_its_body_without_a_face_question(jev):
    done = forged("a robot fox", **ROBOT, group_1="dogs", animal_1="red_fox")
    genome = done["genome"]; saved = genome["judged"]
    for key in ("asked", "answers"): del saved[key]["machine_face"]
    saved["answers"]["kind"] = {Q.ANIMAL: .46, Q.THING: .54}
    assert Q.kind_of(saved) == Q.IDEA and "thing" in Q.trusted(saved)["answers"]
    assert "machine" in build(M.exchanged(genome, "thing", "alive_robot")["genome"])["plan"]


@pytest.mark.parametrize("words,answers", [
    ("a robot with a trident", ROBOT),
    ("a fox with robot legs and a trident", dict(kind=Q.ANIMAL, group_1="dogs", animal_1="red_fox", machine_parts="legs"))])
def test_questions_and_edits_fit_saved_creatures(jev, words, answers):
    from backend.app import GenomeBody
    done = forged(words, **answers); saved = done["genome"]["judged"]
    assert "beyond" in saved["asked"] and M.sound(saved)
    if "machine_parts" in answers: assert done["phenotype"]["looks"]["legs"]["material"] == "metal"
    for key, row in saved["asked"].items():
        assert max(len(q["ask"]) for q in [row, *row.get("ways", [])]) <= 3200, key
        assert max(map(len, row["options"].values())) <= 400, key
    red = edit(done, "make it red", has_coat="yes", colour_coat="crimson")
    assert red["changes"] and GenomeBody(genome=red["genome"], history=red["decisions"]).genome == red["genome"]


@pytest.mark.parametrize("words", [
    "mechanical wings", "ein mechanischer Fuchs", "mechanisch", "chat mécanique", "mecanique", "perro mecánico", "mecanico",
    "bionic arms", "clockwork cat", "animatronic fox", "half machine", "猫のロボットです", "الروبوت الصغير", "روبوت", "一只机器人猫", "хвост робота", "робот"])
def test_machine_words_offer_a_choice_of_parts(words):
    assert machines.MACHINES.search(words) and "machine_parts" in Q.metal(Q.begin(words))


@pytest.mark.parametrize("words", ["a washing machine", "a coffee machine", "a machine tool", "works like clockwork", "mechanically", "a mechanic", "symbiotic", "a cat called \"Robot\""])
def test_other_words_do_not_ask_for_metal(words):
    assert not Q.metal(Q.begin(words))


def test_half_machine_keeps_the_animal_and_can_be_replayed(jev):
    fox = forged("a fox", kind=Q.ANIMAL, group_1="dogs", animal_1="red_fox")
    assert "machine_parts" not in E.later_questions({}, fox["phenotype"], "make it blue")
    half = edit(fox, "turn it into a half robot", turns="kind", into="alive_robot", machine_parts={"body": .8, "head": .2}, has_coat="yes", made_coat="metal")
    assert "thing" not in half["phenotype"]["plan"] and half["phenotype"]["cover"] == fox["phenotype"]["cover"]
    assert {o["part"] for o in half["genome"]["edits"] if o["do"] == "cover"} == {"body", "legs", "tail"}
    red = edit(half, "make it red", has_coat="yes", colour_coat="crimson")
    other = E.exchanged(red["genome"], red["decisions"], "edit1.machine_parts", "head")
    assert [(o["do"], o["part"]) for o in other["genome"]["edits"]] == [("cover", "head"), ("paint", "coat")]
    back = E.exchanged(other["genome"], other["decisions"], "edit1.machine_parts", "body")
    assert E.drawn(back["phenotype"]) == E.drawn(red["phenotype"])


def test_metal_arms_survive_paint_and_can_be_furry_again(jev):
    fox = forged("a fox", kind=Q.ANIMAL, group_1="dogs", animal_1="red_fox")
    arms = edit(fox, "give it robot arms", has_arms="yes", made_arms="metal", machine_parts="arms")
    red = edit(arms, "make it red", has_coat="yes", colour_coat="crimson")
    assert red["phenotype"]["looks"]["arms"]["material"] == "metal"
    assert len([o for o in red["genome"]["edits"] if o.get("value") == "metal"]) == 1
    fur = edit(red, "make the arms furry again", has_arms="yes", made_arms="fur")
    assert fur["phenotype"]["looks"]["arms"]["material"] == "fur"
    assert not any(o.get("value") == "metal" for o in fur["genome"]["edits"])


def test_wheels_to_paws_and_back(plain):
    wheels = edit(plain, "four wheels", machine_ride="four_wheels")
    paws = edit(wheels, "swap them for paws", machine_ride={"four_paws": .8, "four_hooves": .2})
    assert machines.legs(paws["phenotype"]) == 4 and not machines.rides(paws["phenotype"])
    back = edit(paws, "wheels again", machine_ride="four_wheels")
    again = E.exchanged(back["genome"], back["decisions"], "edit2.machine_ride", "four_hooves")
    assert machines.rides(again["phenotype"]) and machines.legs(again["phenotype"]) == 0
    assert len(again["genome"]["edits"]) == 1 and E.drawn(again["phenotype"]) == E.drawn(wheels["phenotype"])


def test_notes_describe_the_parts_that_show(jev):
    done = forged('a robot called "BEE" on wheels', **ROBOT, machine_ride="four_wheels", machine_gauge="clock", machine_sides="flag", machine_face="clear_window")
    said = {r["id"]: r["did"] for level in done["tree"] for r in level["items"]}
    assert "legs" not in said["stands"] and "name" in said["machine_gauge"] and "slot" not in said["machine_sides"]
    assert "window" in said["machine_face"] and "face of a clock" not in machines.now(done["phenotype"]).lower()
    assert all(said[f"machine_{slot}"] for slot in SLOTS)


def test_a_machine_piece_can_be_missing_on_a_living_body(jev):
    done = forged("a robot fox with a propeller", kind=Q.ANIMAL, group_1="dogs", animal_1="red_fox", machine_parts="all", beyond="propeller", on_it=.99)
    assert "on this body" in done["note"]


def test_big_eyes_leave_an_animal_its_own_head(jev):
    asked_for = {"speaks_head": "yes", "speaks_eyes": "yes", "size_eyes": "large"}; frog = lambda sure: forged("a frog with big round eyes on top of its head", kind="animal", group_1="amphibians", whole_1="marsh_frog", **asked_for, kind_head={"eyes_that_meet": sure, "unsaid": 1 - sure})["phenotype"]["plan"]["heads"][0]["part"]
    assert frog(.65) == "head_marshfrog" and frog(.95) == "head_dragonfly"
