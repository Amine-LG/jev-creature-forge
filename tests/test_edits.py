"""Edits, from Jev's answers about the end state to the changed creature. No network.

`end(...)` writes an answer by hand, to check that a change touches its own part and nothing else. What Jev really answered to forty
sentences is in tests/edits40/answers.json. The creatures are real ones the forge made.
"""
import asyncio
import copy
import json
import sys
from pathlib import Path

import pytest

from jev_stub import parts as modelled_parts
from backend.edits import ELSEWHERE, ESSENCE, NO_SIGN, NOT, apply_answers, edit, end_questions, exchanged, later_questions, state_of
from backend.errors import InvalidOperation
from backend.phenotype import COLORS, REGIONS, build
from backend import revise as revising
from backend.revise import add, measure, there, valid

HERE = Path(__file__).parent / "fixtures/edits"; ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).parent / "edits40"))
from run import EDITS, SAVED, carried_out, creature                          # noqa: E402

FORTY = json.loads(SAVED.read_text(encoding="utf-8"))


def end(**said):
    """The answers to a request that says exactly this: end(has_tail="yes", size_tail="large", first="lion")."""
    out = {k: {"noul": 0.0} if q["type"] == "noul" else {"probabilities": {next((o for o in (NOT, "nobody", "look") if o in q["criteria"]), next(iter(q["criteria"]))): 1.0}} for k, q in end_questions().items()}
    for k, v in said.items(): assert k in out and (isinstance(v, float) or v in end_questions()[k]["criteria"]), (k, v); out[k] = {"noul": v} if isinstance(v, float) else {"probabilities": {v: 1.0}}
    return out


CREATURES = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in HERE.glob("*.json") if p.stem != "answers"}
PARTS = modelled_parts()
HEAD, WINGS, AGE, TAIL, RED, EIGHT = SIX = (end(has_head="yes", whose_head="first", first="tyrannosaurus", first_fits=.95), end(has_wings="yes"), end(age="old", weight="thinner"), end(has_tail="no"), end(has_coat="yes", colour_coat="crimson"), end(has_legs="yes", count_legs="eight"))
BARE = {"nose", "lid", "lip", "pad"}


def change(who, *wishes):
    """The creature before, after, and the last result."""
    c = CREATURES[who] if isinstance(who, str) else who; genome, history = c["genome"], c["decisions"]; before = build(genome, history); r = None
    for w in wishes: r = apply_answers(genome, w, history=history, instruction=""); genome, history = r["genome"], r["decisions"]
    return before, r["phenotype"], r


def without(ph, *paths):
    """The whole drawing as text, minus the places an edit is allowed to touch."""
    ph = json.loads(json.dumps({k: v for k, v in ph.items() if k not in {"why", "explain", "manner", "ratings", "name"}}))
    for path in paths:
        row, keys = ph, path.split("/")
        for k in keys[:-1]: row = (row or {}).get(k) or {}
        row.pop(keys[-1], None)
    return json.dumps(ph, sort_keys=True)


def names(plan): return {plan["trunk"]["part"], *(h["part"] for h in plan["heads"]), *(l["part"] for l in plan["limbs"])} | ({plan["tail"]["part"]} if plan.get("tail") else set()) | ({plan["rise"]["part"]} if plan.get("rise") else set())


@pytest.mark.parametrize("who", CREATURES)
@pytest.mark.parametrize("sentence", FORTY)
def test_an_edit_always_ends_in_a_change_or_a_sentence(who, sentence):
    """Any answer Jev gave, on any creature, also one it was not asked about."""
    before, after, r = change(who, FORTY[sentence])
    seen = lambda ph: (without(ph), ph["manner"])                              # a new temper is seen in how it stands, moves and dances
    assert (seen(before) != seen(after)) if r["changes"] and r["note"] is None else r["note"]
    assert names(after["plan"]) <= PARTS and valid(r["genome"].get("edits") or [])
    assert set(after["coat"]) == set(REGIONS) and all(len(row) == 12 and all(0 <= x <= 1 for x in row) for row in after["coat"].values())
    assert build(r["genome"], r["decisions"]) == after                       # the stored creature draws the same again


# What each edit may touch. Everything else has to be the same to the last digit.
@pytest.mark.parametrize("who", CREATURES)
def test_a_new_head_touches_only_the_head(who):
    before, after, r = change(who, HEAD); head = after["plan"]["heads"][0]
    assert head["part"] == "head_dinosaur" and not head.get("beak") and head["owner"] == 1 and after["plan"]["eyes"]["count"] == 2 and after["second"]
    assert r["note"] is None and "The head of a" in r["changes"][0]["text"]
    allowed = ("plan/heads", "plan/face", "plan/eyes", "eye", "parts/whiskers", "second", "head_cover")
    assert without(before, *allowed) == without(after, *allowed)
    if before["second"]:                                                    # two skins stay two: only the regions of the head change inside the second
        neck = {k: v for k, v in before["second"]["coat"].items() if k in {"flank", "belly", "ruff", "nape", "throat", "saddle", "leg_lower"}}
        assert all(after["second"]["coat"][k] == v for k, v in neck.items()) and after["second"]["edge"] == before["second"]["edge"] and after["second"]["coat"]["cheek"] != before["second"]["coat"]["cheek"]
    else: assert after["second"]["cover"] == ("stone" if before["cover"] == "stone" else "scales")


@pytest.mark.parametrize("who", CREATURES)
def test_wings_touch_only_the_wings(who):
    before, after, r = change(who, WINGS); assert after["parts"]["wings"] and without(before, "parts/wings") == without(after, "parts/wings")
    if before["parts"].get("wings"): assert "already has" in r["note"] and not r["changes"]


@pytest.mark.parametrize("who", CREATURES)
def test_older_and_thinner(who):
    before, after, r = change(who, AGE); p, q = before["plan"], after["plan"]; loose = ("plan", "coat", "second", "eye", "state/grey", "state/moss", "state/scars", "parts/wings", "parts/horns", "looks/arms")
    assert all(after["state"].get(k, 0) >= before["state"].get(k, 0) for k in ("moss", "scars"))                    # "old" in the library also means worn: more moss on stone, more scars, never less
    assert q["trunk"]["width"] < p["trunk"].get("width", 1) and after["state"]["grey"] > before["state"]["grey"] and without(before, *loose) == without(after, *loose)
    assert names(p) == names(q) and p["heads"] == q["heads"] and p.get("tail") == q.get("tail") and [l["at"] for l in p["limbs"]] == [l["at"] for l in q["limbs"]]
    if p.get("rise"): assert q["rise"]["width"] < 1                          # the human half is thinner too
    if p.get("ring"): assert q["ring"]["thick"] < p["ring"]["thick"] and q["ring"]["count"] == p["ring"]["count"]


@pytest.mark.parametrize("who", CREATURES)
def test_no_tail(who):
    before, after, r = change(who, TAIL); assert not after["plan"].get("tail") and without(before, "plan/tail", "parts/tail") == without(after, "plan/tail", "parts/tail")
    if not before["plan"].get("tail"): assert r["note"] == "It has no tail, so there is nothing to take away."


@pytest.mark.parametrize("who", CREATURES)
def test_red_all_over_but_not_the_eyes_or_the_nose(who):
    before, after, r = change(who, RED); loose = ("coat", "second/coat", "glass", "parts/wings", "looks/arms", "clothes"); assert without(before, *loose) == without(after, *loose)
    for old, new in [(before["coat"], after["coat"])] + ([(before["second"]["coat"], after["second"]["coat"])] if before["second"] else []):
        assert all(old[k] == new[k] for k in BARE) and all(row[0] > 1.8 * max(row[1], row[2]) for k, row in new.items() if k not in BARE)
        assert all(old[k][3] == new[k][3] for k in old)                     # the hair keeps its length


@pytest.mark.parametrize("who", CREATURES)
def test_eight_legs(who):
    before, after, r = change(who, EIGHT); loose = ("plan/limbs", "plan/stand"); assert without(before, *loose) == without(after, *loose)
    if before["plan"].get("ring"): assert "already" in r["note"] and "eight" in r["note"]
    else: assert sum(l["role"] == "leg" for l in after["plan"]["limbs"]) == 4 and after["plan"]["limbs"][-1]["at"] == 0 and (not before["plan"].get("rise") or after["plan"]["rise"] == before["plan"]["rise"])


def test_many_legs_level_an_upright_body_and_two_legs_raise_a_level_one():
    c = CREATURES["wolf"]; two = build({**c["genome"], "edits": [{"do": "count", "part": "legs", "n": 2}]}, c["decisions"])["plan"]; assert two["trunk"]["pitch"] == .75 and len(two["limbs"]) == 1
    person = {"concept_type": "ordinary", "sources": ["human"], "body_scheme": "upright_two_legs", "leg_count": "two", "arm_count": "two", "surface": "skin", "has_tail": False, **{k: "human" for k in ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin")}}
    stands, walks = (build({**person, "edits": e})["plan"] for e in ([], [{"do": "count", "part": "legs", "n": 8}]))
    assert stands["trunk"]["part"] == "bust_human" and names(stands) <= PARTS and walks["rise"]["part"] == "bust_human" and [l["part"] for l in walks["limbs"]] == ["hind_human"] * 4 and names(walks) <= PARTS


def test_edits_add_up_and_the_later_one_wins():
    before, after, r = change("wolf", *SIX); plan = after["plan"]
    assert plan["heads"][0]["part"] == "head_dinosaur" and after["parts"]["wings"] and not plan.get("tail") and len(plan["limbs"]) == 4 and plan["trunk"]["width"] < 1 and after["coat"]["flank"][0] > 2 * after["coat"]["flank"][1] and after["second"]["coat"]["cheek"][0] > 2 * after["second"]["coat"]["cheek"][1]
    camel = change({"genome": r["genome"], "decisions": r["decisions"]}, end(has_head="yes", whose_head="first", first="giraffe", first_fits=.02))
    assert camel[1]["plan"]["heads"][0]["part"] != "head_dinosaur" and "giraffe" in camel[2]["note"] and sum(o["do"] == "head" for o in camel[2]["genome"]["edits"]) == 1


def test_an_edit_beats_the_words_of_the_first_prompt():
    c = CREATURES["wolf"]; locked = [{"gene": k, "origin": "explicit"} for k in ("primary_color", "leg_count", "head_like", "has_tail", "life_stage")]; said = {"genome": c["genome"], "decisions": [d for d in c["decisions"] if d["gene"] not in {x["gene"] for x in locked}] + locked}
    for s in SIX: assert without(change(said, s)[0]) != without(change(said, s)[1]), s


@pytest.mark.parametrize("bad", [[{"do": "explode"}], [{"do": "scale", "part": "legs", "by": 1e9}], [{"do": "head", "from": "unicorn"}], [{"do": "paint", "part": "coat", "value": "url(x)"}], [{"do": "count", "part": "legs", "n": True}], "head", [{"do": "head", "extra": 1}]])
def test_only_known_orders_are_accepted(bad): assert not valid(bad)


def test_a_later_order_of_the_same_kind_replaces_the_first():
    assert add([{"do": "paint", "part": "coat", "value": "crimson"}], [{"do": "paint", "part": "coat", "value": "cobalt"}]) == [{"do": "paint", "part": "coat", "value": "cobalt"}]
    assert len(add([{"do": "scale", "part": "legs", "by": 1.4}], [{"do": "scale", "part": "legs", "by": 1.4}])) == 2


def test_every_creature_the_forge_makes_can_be_sent_back_for_an_edit():
    from backend.app import GenomeBody
    for c in CREATURES.values(): GenomeBody(genome=c["genome"], history=c["decisions"])



def test_a_clear_wish_is_not_drowned_by_a_doubtful_one():
    c = CREATURES["wolf"]
    bat = {**end(), "has_wings": {"probabilities": {"yes": .96, NOT: .04}}, "has_arms": {"probabilities": {"yes": .56, NOT: .44}}, "kind_back": {"probabilities": {"bare_wings": 1.0}}}
    r = apply_answers(c["genome"], bat, history=c["decisions"], instruction="bat wings")
    assert [o["do"] for o in r["genome"]["edits"]] == ["wings"] and r["phenotype"]["parts"]["wings"]["kind"] == "bat"


def test_an_edit_can_be_taken_back():
    c = CREATURES["wolf"]
    for there_, gone, part in ((end(has_tail="no"), end(has_tail="yes"), "tail"), (end(has_wings="yes"), end(has_wings="no"), "wings")):
        one = change(c, there_)[2]; back = change({"genome": one["genome"], "decisions": one["decisions"]}, gone)[2]; assert back["changes"] and back["note"] is None and bool(back["phenotype"]["plan"].get("tail") if part == "tail" else back["phenotype"]["parts"].get("wings")) == (part == "tail")


# The same words, whatever the creature has: missing is added, different is changed, unwanted goes, and what is already so is said kindly.
@pytest.mark.parametrize("who", CREATURES)
@pytest.mark.parametrize("part", ("tail", "wings", "horns", "ears", "mane", "beak", "trunk", "tusks", "neck", "legs", "arms", "eyes", "head", "coat"))
def test_large_works_with_or_without_the_part(who, part):
    before, after, r = change(who, end(**{f"has_{part}": "yes", f"size_{part}": "very_large"})); assert there(after, part), (r["changes"], r["note"])
    assert r["changes"] or "already" in r["note"], r["note"]
    if there(before, part) and r["changes"] and not r["note"]: assert measure(after, part) > measure(before, part), r["changes"]


@pytest.mark.parametrize("who", CREATURES)
def test_what_is_already_so_is_said_and_changes_nothing(who):
    before = change(who, end())[0]
    for part in ("tail", "wings", "ears", "eyes", "mane"):
        has = there(before, part); r = change(who, end(**{f"has_{part}": "yes" if has else "no"}))[2]
        if part == "wings" and not has and before["plan"]["trunk"]["part"] == "trunk_owl": continue                                # folded into its body: they can go
        assert not r["changes"] and ("already" in r["note"] if has else "nothing to take away" in r["note"]), (part, r["note"])


def test_several_wishes_in_one_sentence_are_all_carried_out():
    after, r = change("wolf", end(has_tail="no", has_wings="yes", colour_wings="crimson", has_legs="yes", count_legs="six", place="desert", wears="clothes", wears_colour="cobalt"))[1:]
    assert not after["plan"].get("tail") and after["parts"]["wings"]["main"][0] > 2 * after["parts"]["wings"]["main"][2] and len(after["plan"]["limbs"]) == 3 and after["habitat"] == "desert" and after["clothes"]["color"][2] > after["clothes"]["color"][0]


def test_a_feeling_is_shown_by_the_parts_jev_picks():
    sure = lambda v: {"probabilities": {v: 1.0}}; before = change("wolf", end())[0]; asked = later_questions(end(open=1.0, reach="several"), before)
    assert {"shape_head", "shape_eyes", "shape_back", "colour", "temper"} <= set(asked) and all("own" in q["criteria"] for q in asked.values()) and not later_questions(end(has_wings=NOT), before)
    shown = {"open": {"noul": 1.0}, "shape_crown": sure("coiled"), "shape_eyes": sure("golden_discs"), "shape_tail": sure("own"), "shape_head": sure("great_predator"), "reach": sure("none")}
    _, after, r = change("wolf", {**end(), **shown}); assert after["parts"]["horns"] and after["eye"] != before["eye"] and after["plan"]["tail"] == before["plan"]["tail"] and after["plan"]["heads"][0]["part"] == before["plan"]["heads"][0]["part"]
    told = {x["id"]: x["did"] for x in r["rows"]}; assert told["edit1.reach"] == "So it keeps its shape." and not {"edit1.shape_head", "edit1.shape_tail"} & set(told)      # with "nothing", another head or tail is not even asked about


def test_jev_says_how_much_of_the_body_a_feeling_may_change():
    sure = lambda v, p=1.0: {"probabilities": {v: p, "own": 1 - p}}; wish = {**end(), "open": {"noul": 1.0}, "shape_head": sure("great_predator", .7), "shape_legs": sure("pillars", .9), "shape_crown": sure("coiled")}; got = {}
    for much in ("none", "one", "several"):
        before, after, r = change("wolf", {**wish, "reach": {"probabilities": {much: 1.0}}}); new = lambda f: f(after["plan"]) != f(before["plan"])
        got[much] = (new(lambda p: p["heads"][0]["part"]), new(lambda p: p["limbs"])); assert after["parts"]["horns"] and not before["parts"].get("horns")      # what it did not have is only added
    assert got == {"none": (False, False), "one": (False, True), "several": (True, True)}


def test_two_feelings_reach_the_second_question_and_the_sentence():
    c = creature("wolf"); a = {**end(), "open": {"noul": 1.0}, "feeling": {"probabilities": {"afraid": 1.0}}, "feeling_too": {"probabilities": {"tender": .8, NOT: .2}}}
    from backend.edits import state_of
    felt = state_of("dangerous but still sweet", build(c["genome"], c["decisions"]), c["genome"], None, a)["what_it_should_become"]["people_should_feel"]; assert "at the same time" in felt
    assert "and also" in change("wolf", {**a, "temper": {"probabilities": {"fierce": 1.0}}})[2]["understood"][0]


def test_bigger_ears_are_not_another_head_and_a_mouse_is_a_mouse():
    ph = change("wolf", end())[0]; ask = lambda **a: {k for k in later_questions(end(**a), ph) if k.startswith("kind_")}
    assert "kind_head" not in ask(has_muzzle="yes") and "kind_head" in ask(has_head="yes") and "kind_legs" not in ask(has_feet="yes")
    assert .02 <= change("wolf", end(scale="tiny"))[1]["height_m"] <= .1 and change("wolf", end(scale="giant"))[1]["height_m"] > 5


def test_a_number_of_horns_it_cannot_have_is_said():
    _, after, r = change("wolf", end(has_horns="yes", count_horns="five")); assert "five" in r["note"]


def test_the_answers_decide_and_not_the_words():
    """The same sentence with the answers to another one gives the other creature. No word is read behind Jev's back."""
    c = creature("wolf"); words = "take the front legs off"; one, other = (apply_answers(c["genome"], FORTY[n], history=c["decisions"], instruction=words) for n in ("front-legs", "headless"))
    assert [x["text"] for x in one["changes"]] != [x["text"] for x in other["changes"]] and one["phenotype"]["plan"] != other["phenotype"]["plan"]
    assert apply_answers(c["genome"], end(), history=c["decisions"], instruction=words)["changes"] == []


def test_without_a_key_a_typed_edit_says_so(monkeypatch):
    monkeypatch.setattr("backend.edits.get_api_key", lambda: "")
    async def go(): return [e async for e in edit("a wolf", "no tail", CREATURES["wolf"]["genome"], CREATURES["wolf"]["decisions"])]
    with pytest.raises(RuntimeError, match="key"): asyncio.run(go())


def test_what_is_not_about_a_creature_changes_nothing():
    r = carried_out("joke", FORTY["joke"])[0]; assert r["note"] == ELSEWHERE and not r["changes"]


@pytest.mark.parametrize("name", list(EDITS))
def test_forty_real_edits(name): r, _, wrong = carried_out(name, FORTY[name]); assert not wrong, ([c["text"] for c in r["changes"]], r["note"])


def test_every_question_can_be_left_open():
    """`not mentioned` is always one of the answers, and nothing said means nothing done."""
    q = end_questions(); assert all(row["type"] == "noul" or {NOT, "nobody", "other", "none"} & set(row["criteria"]) or k in ESSENCE for k, row in q.items()); assert set(q["colour_coat"]["criteria"]) - {NOT, "natural", "darker", "lighter"} <= set(COLORS)
    ph = change("wolf", end())[0]; assert "tail" in str(state_of("make it blue", ph, CREATURES["wolf"]["genome"], "tail")) and not change("wolf", end())[2]["changes"]


@pytest.mark.parametrize("who", ("wolf", "human-horse", "owl-octopus"))
def test_every_part_of_every_animal_can_be_borrowed_and_really_exists(who):
    """Rows come from the lender's own plan, so a new kind of body works here without new code."""
    from backend.species import library
    c = CREATURES[who]
    for source in library():
        for part in ("head", "legs", "feet", "arms", "tail", "body"):
            ph = build({**c["genome"], "edits": [{"do": part, "from": source}]}, c["decisions"]); assert names(ph["plan"]) <= PARTS, (source, part, names(ph["plan"]) - PARTS)


def test_the_decisions_are_told_in_plain_words():
    """Only what was mentioned, the animal by its name, what became of it, and never a word of the question's own machinery."""
    r = carried_out("two-animals", FORTY["two-animals"])[0]; rows = {x["id"].removeprefix("edit1."): x for x in r["rows"]}; text = lambda x: next(o["text"] for o in x["options"] if o["key"] == x["winner"])
    assert "crocodile" in text(rows["whose_tail"]) and rows["whose_tail"]["source"] == "words" and rows["whose_tail"]["did"] == "The tail of a crocodile." and "speaks_neck" not in rows and len(rows) < 20 and r["stayed"]
    assert carried_out("tap-other", FORTY["tap-other"])[0]["rows"][0]["source"] == "tap"
    for name in FORTY:
        for x in carried_out(name, FORTY[name])[0]["rows"]:
            assert x["ask"].endswith("?") and x["winner"] in {o["key"] for o in x["options"]} and not any("`" in o["text"] or "request names" in o["text"] for o in x["options"]) and x["state"] in {"clear", "close", "flat"} and (x["did"] or x["id"].split(".")[1].startswith(("animal_", "tapped", "whole"))), (name, x)


def test_what_was_understood_is_said_in_three_short_sentences_at_most():
    for name in FORTY:
        r = carried_out(name, FORTY[name])[0]; assert len(r["understood"]) <= 3 and all(len(t) < 90 and "?" not in t and "`" not in t for t in r["understood"]) and bool(r["understood"]) == bool(r["changes"]), (name, r["understood"])
        lends = any(x["id"].split(".")[1].startswith(("whose_", "whole")) for x in r["rows"]); assert lends or not any("animal_" in x["id"] for x in r["rows"]), name          # an animal nobody borrows from is no decision
    said = carried_out("scarier", FORTY["scarier"])[0]["understood"]; assert said[0] == "People should feel: afraid" and said[1].startswith("Its temper: fierce")


def test_what_if_in_an_edit_does_it_again_and_keeps_what_came_later():
    """The answers of every edit are kept: exchanging one repeats that edit and all later ones, without a call, and exchanging it back gives the same creature."""
    c = CREATURES["wolf"]; first = {**end(has_tail="yes", size_tail="very_large"), "has_wings": {"probabilities": {"yes": 1.0}}, "kind_back": {"probabilities": {"bare_wings": .6, "feathered_wings": .39, NOT: .01}}}
    one = apply_answers(c["genome"], first, history=c["decisions"], instruction="bat wings and a long tail"); by_hand = {"do": "paint", "part": "tail", "value": "cobalt", "who": "you"}; touched = {**one["genome"], "edits": add(one["genome"]["edits"], [by_hand])}
    two = apply_answers(touched, end(has_legs="yes", count_legs="six", age="old"), history=one["decisions"], instruction="six legs, and older"); assert len(two["genome"]["changes"]) == 2
    other = exchanged(two["genome"], two["decisions"], "edit1.kind_back", "feathered_wings"); ph = other["phenotype"]
    assert two["phenotype"]["parts"]["wings"]["kind"] == "bat" and ph["parts"]["wings"]["kind"] == "feathered" and len(ph["plan"]["limbs"]) == 3 and other["genome"]["life_stage"] == "old" and ph["coat"]["tail"] == two["phenotype"]["coat"]["tail"] and measure(ph, "tail") == measure(two["phenotype"], "tail")
    row = next(x for x in other["rows"] if x["id"] == "edit1.kind_back"); assert row["source"] == "tap" and row["winner"] == "feathered_wings"
    back = exchanged(other["genome"], other["decisions"], "edit1.kind_back", "bare_wings"); drawn = lambda p: {k: v for k, v in p.items() if k not in {"why", "explain"}}; assert drawn(back["phenotype"]) == drawn(two["phenotype"])
    with pytest.raises(InvalidOperation): exchanged(two["genome"], two["decisions"], "edit1.kind_back", "sail")


def test_the_page_can_ask_what_if_about_an_edit():
    """The creature goes to the browser and comes back with the answers of its edits. Anything else in there is turned away."""
    from fastapi.testclient import TestClient
    from backend.app import app
    c = CREATURES["wolf"]; r = apply_answers(c["genome"], {**end(has_wings="yes"), "kind_back": {"probabilities": {"bare_wings": .6, "clear_wings": .4}}}, history=c["decisions"], instruction="wings"); page = TestClient(app, base_url="http://127.0.0.1", headers={"x-creature-forge": "1"}); send = json.loads(json.dumps({"genome": r["genome"], "history": r["decisions"]}))
    got = page.post("/api/whatif", json={**send, "id": "edit1.kind_back", "option": "clear_wings"}); assert got.status_code == 200, got.text
    new = got.json(); assert new["phenotype"]["parts"]["wings"]["kind"] == "insect" and next(x for x in new["tree"] if x["id"] == "edit1.kind_back")["source"] == "tap"
    assert page.post("/api/phenotype", json={"genome": new["genome"], "history": new["decisions"]}).json()["phenotype"]["parts"] == new["phenotype"]["parts"]
    assert page.post("/api/whatif", json={**send, "id": "edit9.kind_back", "option": "clear_wings"}).status_code == 409 == page.post("/api/whatif", json={**send, "id": "edit1.kind_back", "option": "dome"}).status_code
    for wrong in ({"spy": 1}, {"was": {"spy": 1}}, {"judged": {"answers": {"x": 7}}}, {"rows": -1}): assert page.post("/api/phenotype", json={"genome": {**r["genome"], "changes": [{**r["genome"]["changes"][0], **wrong}]}}).status_code == 422, wrong


def test_a_wish_that_would_show_nothing_asks_what_people_would_see():
    c = CREATURES["wolf"]; wish = end(open=1.0, fresh=.9, about="look"); asked = later_questions(wish, build(c["genome"], c["decisions"]))
    own = {k: {"probabilities": {"own": 1.0}} for k, q in asked.items() if "own" in q["criteria"]}
    own["shape_crown"] = {"probabilities": {"own": .9, next(k for k in asked["shape_crown"]["criteria"] if k != "own"): .1}}
    quiet = change("wolf", {**wish, **own})[2]; assert not quiet["changes"] and quiet["note"] == NO_SIGN and quiet["fresh"] == .9
    pick = "shape_crown__" + next(k for k in asked["shape_crown"]["criteria"] if k != "own")
    r = apply_answers(c["genome"], {**wish, **own, "show": {"probabilities": {pick: .8, "nothing": .2}}, "show_again": {"probabilities": {pick: .6, "nothing": .4}}}, history=c["decisions"], instruction="it just got promoted")
    assert [x["id"] for x in r["changes"]] == ["edit1.show"] and r["phenotype"] != build(c["genome"], c["decisions"]) and any(t["id"] == "edit1.show" for t in r["rows"])


def test_a_golden_coat_on_a_golden_skin_stays_gold():
    from backend.clothes import apart, distinct
    gold = [.65, .42, .06]; shade, way = distinct(gold, [gold]); assert way and shade[0] > 1.25 * shade[1] > 1.5 * shade[2]          # another shade of gold, never white
    brown = [.145, .07, .03]; shade, way = distinct(brown, [[.35, .26, .15], [.029, .028, .027]], enough=.18); assert shade[0] > 1.6 * shade[1] > 2 * shade[2]          # brown or tan, not grey


def test_every_order_on_a_body_without_a_head_is_done_or_refused_in_words(caplog):
    """A body without a head can get a shell and a person's body. Nothing stops in the middle."""
    ph = json.loads((Path(__file__).parent / "fixtures/hard/headless-bucket.json").read_text())
    for part in revising.PARTS:
        for o in ({"do": part, "from": "human"}, {"do": part, "from": "garden_snail"}, {"do": part, "on": True}, {"do": part, "on": False}, {"do": "scale", "part": part, "by": 1.7}, {"do": "paint", "part": part, "value": "gold"}): revising.revise(copy.deepcopy(ph), [o])
    assert not [r for r in caplog.records if r.exc_info]


def test_no_question_has_more_options_than_jev_takes():
    """With 260 animals and beings in one list Jev refused every change by words."""
    from backend import edits as E, looks
    ends = end_questions(); third = E.last_questions({"has_head": {"probabilities": {"yes": 1.0}}, "whose_head": {"probabilities": {"another": 1.0}}}); assert set(third) == {"lender_head"}
    for k, row in {**ends, **third, **looks.look_questions("lion")}.items(): assert len(row.get("criteria") or ()) <= E.MOST, (k, len(row["criteria"]))
    assert {"dragon", "unicorn", "griffin", "mermaid", "lion", "dwarf", "woman"} <= set(ends["first"]["criteria"])


def test_a_being_from_tales_can_be_named_in_a_change():
    """Its everyday name was missing, and a change that named a dragon or a dwarf stopped."""
    from backend import people, tales
    names = {k: revising.a(revising.called(k)) for k in (*people.LEGENDS, *tales.names())}; assert names["dragon"] == "a dragon" and names["dwarf"] == "a dwarf" and names["yeti"] == "a yeti" and names["unicorn"] == "a unicorn" and names["owlbear"] == "an owlbear"


def become(into, **more):
    """"Turn it into a toaster": another body, and no animal is named."""
    kind = {k: {"probabilities": {"kind": 1.0}} for k in ("turns", "turns_again")}; said = {"into": into, "into_skin": "metal", "into_colour": "silver"}
    return {**end(**more), **kind, **{k: {"probabilities": {v: 1.0}} for k, v in said.items()}}


def test_a_creature_can_become_a_thing():
    from backend import edits as E
    who = next(iter(CREATURES)); before, after, r = change(who, become("alive_box")); assert after["plan"].get("thing") and not after["plan"]["heads"] and after["looks"]["all"]["material"] == "metal", after["plan"]
    assert [c["text"] for c in r["changes"]] == ["Now it has the shape of a box with straight sides and sharp corners"] and valid(r["genome"]["edits"]) and not r["note"]
    assert exchanged(r["genome"], CREATURES[who]["decisions"], "edit1.into", "alive_box")["phenotype"]["plan"].get("thing")
    assert "into" in later_questions(become("alive_box"), before) and "into" not in later_questions(end(has_tail="no"), before) and "into" not in later_questions({**become("alive_box"), **end(whole="first", first="lion")}, before)
    _, other, r = change(who, become("living")); assert not other["plan"].get("thing")


def test_a_wish_for_the_whole_body():
    """A wish for the whole body gives it another outline, the body of another animal, or somebody else altogether."""
    said = lambda what, **more: {**end(remake=what, has_coat="yes"), **{k: {"probabilities": {v: 1.0}} for k, v in more.items()}}
    for who in CREATURES:
        before, after, r = change(who, said("outline", outline="alive_ball")); assert after["plan"].get("thing") and not after["plan"]["heads"] and [c["text"] for c in r["changes"]] == ["Now it has the shape of a perfectly round ball"] and valid(r["genome"]["edits"]) and not r["note"], (who, r["changes"], r["note"])
        _, again, r = change({"genome": r["genome"], "decisions": r["decisions"]}, said("outline", outline="alive_box")); assert after["plan"]["thing"] != again["plan"]["thing"] and again["coat"] == after["coat"]          # another shape in the same colours
        assert exchanged(r["genome"], CREATURES[who]["decisions"], "edit2.remake", "outline")["phenotype"]["plan"].get("thing")
    before, after, r = change("wolf", said("body", first="tyrannosaurus", first_fits="yes") | {"first_fits": {"noul": .95}}); assert after["plan"]["heads"][0]["part"] == before["plan"]["heads"][0]["part"] and after["plan"]["trunk"]["part"] != before["plan"]["trunk"]["part"] and len(r["changes"]) == 1 and "the body of a dinosaur" in r["changes"][0]["text"]
    worn = change("wolf", end())[2]; hat = {"genome": {**worn["genome"], "edits": [{"do": "don", "value": "dark_glasses"}]}, "decisions": worn["decisions"]}; assert [w["id"] for w in change(hat, said("outline", outline="alive_box"))[1]["worn"]] == ["dark_glasses"]
    before, after, r = change("wolf", {**said("anything", other="emperor_penguin"), "open": {"noul": .97}}); assert "penguin" in r["changes"][0]["text"] and after["plan"]["trunk"] != before["plan"]["trunk"]


def test_which_shape_or_who_is_only_asked_when_the_whole_body_changes():
    before = change("wolf", end())[0]; asked = lambda **said: set(later_questions(end(**said), before))
    assert "outline" in asked(remake="outline") and "other" in asked(remake="anything", open=.97) and not {"outline", "other"} & asked(has_tail="no") and not {"outline", "other"} & asked(whole="first", first="lion", remake="body")
    assert not any(k.startswith("shape_") for k in asked(remake="anything", open=.97)) and later_questions(end(remake="anything"), before)["other"] == later_questions(end(remake="anything"), before)["other"]          # the same creature is offered the same handful
    assert later_questions(end(remake="anything"), change("wolf", end(has_tail="no"))[1])["other"] != later_questions(end(remake="anything"), before)["other"]


def test_no_beard_takes_the_beard_off():
    """"none" is an answer about a beard, and was read as if nobody had spoken of one."""
    from backend.revise import facts
    man = {"genome": {**facts("human"), "sculpted": 1, "folk": {"value": "human", "to": {"sex": "man", "years": "old"}, "n": 1}, "built": [{"do": "beard", "value": "long_beard"}]}, "decisions": []}
    before, after, r = change(man, end(beard="none", weight="heavier", wearing="no")); assert before.get("beard") and not after.get("beard") and not r["note"] and {c["text"] for c in r["changes"]} == {"No beard", "Heavier: more flesh on the bones"}


def test_more_muscles_are_not_more_fat():
    from backend.revise import facts
    man = {"genome": {**facts("human"), "sculpted": 1, "folk": {"value": "human", "to": {"sex": "man", "years": "grown"}, "n": 1}}, "decisions": []}; axes = lambda ph: ph["plan"]["figure"]["axes"]
    before, after, r = change(man, end(weight="stronger")); assert axes(after)["muscle"] > axes(before).get("muscle", 0) + .5 and axes(after).get("belly", 0) <= axes(before).get("belly", 0) + .01 and [c["text"] for c in r["changes"]] == ["More muscles"]
    before, after, r = change(next(iter(CREATURES)), end(weight="stronger")); assert without(before) != without(after) and [c["text"] for c in r["changes"]] == ["More muscles"]


def test_ears_and_tails_of_animals_on_a_person():
    """Cat ears were two flat plates behind the head, and the tail was wider than the hips."""
    from backend.revise import facts
    girl = {**facts("woman"), "sculpted": 1, "folk": {"value": "woman", "to": {"years": "child"}, "n": 3}}; ph = build({**girl, "built": [{"do": "ears", "from": "domestic_cat"}, {"do": "tail", "from": "domestic_cat"}]}, [])
    assert ph["plan"]["heads"][0]["ears"]["kind"] == "pointed" and ph["plan"]["tail"]["thick"] < .5
    assert build({**girl, "built": [{"do": "ears", "from": "european_rabbit"}]}, [])["plan"]["heads"][0]["ears"]["kind"] == "long"


def test_growing_old_and_being_a_child_again_show_on_a_person():
    from backend.revise import facts
    man = {"genome": {**facts("human"), "sculpted": 1, "folk": {"value": "human", "to": {"sex": "man", "years": "old"}, "n": 1}, "built": [{"do": "hair", "value": "ring", "color": "white"}, {"do": "beard", "value": "long_beard"}]}, "decisions": []}; axes = lambda ph: ph["plan"]["figure"]["axes"]
    before, after, r = change(man, end(age="young", whole="first", first="human")); assert axes(after).get("child", 0) > .5 and not after.get("beard") and after["hair"]["style"] == "short" and "whole" not in {c["order"]["do"] for c in r["changes"] if c.get("order")}
    young = {**man, "genome": {**man["genome"], "folk": {"value": "human", "to": {"sex": "woman", "years": "young"}, "n": 2}, "built": [{"do": "hair", "value": "bun", "color": "brown"}]}}
    before, after, r = change(young, end(age="old")); assert axes(after)["old"] > axes(before).get("old", 0) and after["hair"]["style"] == "bun" and after["hair"]["color"] != before["hair"]["color"]


def test_an_open_wish_leaves_alone_what_could_as_well_stay():
    """"Surprised" grew moss on an old man: .42 for moss, .41 for leaving it as it is."""
    from backend import edits as E
    who = next(iter(CREATURES)); wish = {**end(open=1.0), "growth": {"probabilities": {"moss": .42, "own": .41}}, "skin": {"probabilities": {"gold": .8, "own": .1}}, "reach": {"probabilities": {"none": 1.0}}}
    before, after, r = change(who, wish); assert not any(c["order"]["do"] == "over" for c in r["changes"] if c.get("order")) and any(c["order"].get("value") == "gold" for c in r["changes"] if c.get("order"))


def test_what_the_words_name_is_done_once():
    """A blue scarf was also a blue coat, and a bunch of flowers in the hand also grew all over the nurse."""
    from backend.revise import facts
    fox = {"genome": {**facts("red_fox"), "sculpted": 1}, "decisions": []}
    before, after, r = change(fox, {**end(wearing="yes", wears="clothes"), **{k: {"probabilities": {v: 1.0}} for k, v in {"worn_add": "scarf", "worn_tint": "cobalt", "wears_colour": "cobalt"}.items()}})
    assert [w["id"] for w in after["worn"]] == ["scarf"] and not after.get("clothes")


def test_an_ice_one_instead_of_fire_is_still_a_bird():
    from backend.revise import facts
    bird = {"genome": {**facts("scarlet_macaw"), "sculpted": 1}, "decisions": []}
    odds = lambda a, b: {**become("living"), "into": {"probabilities": {"alive_snowflake": a, "living": b}}, "into_skin": {"probabilities": {"ice": 1.0}}, "into_colour": {"probabilities": {"ice_blue": 1.0}}}
    before, after, r = change(bird, odds(.52, .47)); assert not after["plan"].get("thing") and any(c["order"].get("value") == "ice" for c in r["changes"] if c.get("order"))
    before, after, r = change(bird, odds(.9, .1)); assert after["plan"].get("thing")


def test_only_the_part_of_a_tail_that_hangs_out_is_made_longer():
    from backend.revise import facts
    cat = {**facts("domestic_cat"), "sculpted": 1}; longer = [{"do": "scale", "part": "tail", "by": 2.0}]
    assert build({**cat, "built": longer}, [])["plan"]["tail"].get("neat") and not build(cat, [])["plan"]["tail"].get("neat") and not build({**cat, "sculpted": None, "built": longer}, [])["plan"]["tail"].get("neat")


def test_shorter_is_not_answered_with_stilts():
    from backend.revise import facts
    bird = {"genome": {**facts("greater_flamingo"), "sculpted": 1}, "decisions": []}; legs = lambda ph: ph["plan"]["limbs"][0]["length"]
    before, after, r = change(bird, {**end(has_legs="yes", size_legs="much_less"), "kind_legs": {"probabilities": {"stilts": .85, "not_mentioned": .15}}}); assert legs(after) < .8 * legs(before), r["changes"]


def test_folded_legs_are_not_drawn_out_to_the_length_of_the_body_they_carry():
    """Half a frog and half a giraffe was a heap of beams; a frog keeps its own."""
    from backend.revise import facts
    owl = {**facts("great_horned_owl"), "sculpted": 1, "built": [{"do": "legs", "from": "common_frog"}]}; long = [{"do": "scale", "part": "legs", "by": 2.5}]
    for l in build({**owl, "built": owl["built"] + long}, [])["plan"]["limbs"]: assert not l["part"].endswith("frog") or l["length"] <= 1


def test_a_flower_on_the_head_grows_on_the_head():
    """It grew all over, although the words say where."""
    from backend.revise import facts
    bear = {"genome": {**facts("brown_bear"), "sculpted": 1}, "decisions": []}
    before, after, r = change(bear, {**end(has_head="yes"), "thing": {"probabilities": {"flowers": 1.0}}, "made_head": {"probabilities": {"flowers": 1.0}}}); parts = [c["order"].get("part") for c in r["changes"] if c.get("order") and c["order"]["do"] == "over"]
    assert parts == ["head"], r["changes"]


def test_growing_up_and_getting_younger_can_be_seen():
    """A baby dinosaur, owl or crocodile was a small adult, and an old baker made younger kept his white hair."""
    from backend.phenotype import build
    from backend.revise import facts
    for animal in ("nile_crocodile", "mallard", "triceratops", "common_frog", "harbour_seal"):
        old, new = (build({**facts(animal), "sculpted": 1, "life_stage": s}, [])["plan"] for s in ("adult", "young")); assert new["heads"][0]["size"] > 1.25 * old["heads"][0]["size"] and new["eyes"]["size"] > old["eyes"]["size"], animal
    dragon = {"genome": {**facts("triceratops"), "sculpted": 1, "life_stage": "young"}, "decisions": []}; before, after, r = change(dragon, end(age="grown"))
    assert after["plan"]["heads"][0]["size"] < before["plan"]["heads"][0]["size"] and after["height_m"] > 1.5 * before["height_m"]
    baker = {"genome": {**facts("human"), "sculpted": 1, "life_stage": "old", "folk": {"value": "human", "to": {"sex": "man", "years": "old"}, "n": 1}, "built": [{"do": "hair", "value": "short", "color": "white"}]}, "decisions": []}
    before, after, r = change(baker, end(age="grown")); assert before["hair"]["colour"] == "white" and after["hair"]["colour"] == "brown" and after["hair"]["style"] == "short"


def test_legs_asked_for_a_thing_are_not_lost_under_it():
    from backend.phenotype import build
    from backend.revise import facts
    clock = {**facts("human"), "sculpted": 1, "built": [{"do": "thing", "value": "dial"}, {"do": "legs", "from": "golden_eagle"}, {"do": "scale", "part": "weight", "by": 1.32}, {"do": "legs", "from": "domestic_chicken"}]}
    legs = [l for l in build(clock, [])["plan"]["limbs"] if l["role"] == "leg"]; assert legs and all(l["length"] >= .8 for l in legs)


def test_a_backpack_lies_on_the_back_of_an_animal():
    from backend.phenotype import build
    from backend.revise import facts
    from backend.library import load
    from backend.roles import can_hold
    pack = [{"do": "don", "value": "backpack", "color": "crimson"}]
    for animal in ("red_fox", "garden_snail", "barn_owl", "green_sea_turtle"): ph = build({**facts(animal), "sculpted": 1, "built": pack}, []); assert [(w["id"], w.get("lies")) for w in ph["worn"]] == [("backpack", 1)] and can_hold(load()["worn"]["backpack"], ph), animal
    assert [w.get("lies") for w in build({**facts("human"), "sculpted": 1, "built": pack}, [])["worn"]] == [None] and not build({**facts("red_fox"), "built": pack}, []).get("worn")


def test_an_open_wish_gives_a_thing_to_hold_sooner_than_it_grows_moss():
    """"Make it funnier": the lighthouse keeper gets the balloon Jev chose with .57 against .34. "Surprised" still grows no moss on an old man (.42 against .41)."""
    from types import SimpleNamespace
    from backend.edits import torn
    says = lambda **answers: SimpleNamespace(all=answers, instead={})
    assert not torn(says(worn={"balloon": .57, "own": .34}), "worn") and torn(says(worn={"party_hat": .32, "own": .29}), "worn")
    assert torn(says(growth={"moss": .42, "own": .41}), "growth") and torn(says(colour={"yellow": .49, "own": .36}), "colour")


def test_make_it_fly_opens_its_wings_or_gives_it_some_and_it_keeps_them_when_it_lands():
    from backend.revise import add, facts, revise, takes_off, valid
    for who, orders, kind in (("golden_eagle", ["fly"], "feathered"), ("african_elephant", ["wings", "fly"], "bat"), ("human", ["wings", "fly"], "feathered")):
        ph = build({**facts(who), "sculpted": 1}, []); up = takes_off(ph); assert [o["do"] for o in up] == orders and valid(up); air = revise(ph, up); wings = air["parts"]["wings"]; assert air["flies"] is True and wings["kind"] == kind and wings.get("shape") != "resting" and wings["spread"] == 1
        report = []; down = revise(ph, add(up, [{"do": "fly", "on": False}]), report); assert "flies" not in down and down["parts"].get("wings"); assert "flies" not in revise(air, [{"do": "wings", "on": False}]), "without wings it stands"
        report = []; revise(air, [{"do": "fly"}], report); assert report[0]["note"] == "It flies already."
