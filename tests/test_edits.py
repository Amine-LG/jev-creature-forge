"""Edits, from Jev's answers about the end state to the changed creature. No network.

`end(...)` writes an answer by hand, to check that a change touches its own part and nothing else. What Jev really answered to forty
sentences is in tests/edits40/answers.json. The creatures are real ones the forge made.
"""
import asyncio
import json
import sys
from pathlib import Path

import pytest

from jev_stub import parts as modelled_parts
from backend.edits import ELSEWHERE, NOT, apply_answers, edit, end_questions, later_questions, shown_decisions, state_of, steps
from backend.phenotype import COLORS, REGIONS, build
from backend.revise import add, measure, there, valid

HERE = Path(__file__).parent / "fixtures/edits"; ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).parent / "edits40"))
from run import EDITS, SAVED, carried_out, creature                          # noqa: E402

FORTY = json.loads(SAVED.read_text(encoding="utf-8"))


def end(**said):
    """The answers to a request that says exactly this: end(has_tail="yes", size_tail="large", first="lion")."""
    out = {k: {"noul": 0.0} if q["type"] == "noul" else {"probabilities": {next(o for o in (NOT, "nobody", "look") if o in q["criteria"]): 1.0}} for k, q in end_questions().items()}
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
    assert (without(before) != without(after)) if r["changes"] and r["note"] is None else r["note"]
    assert names(after["plan"]) <= PARTS and valid(r["genome"].get("edits") or [])
    assert set(after["coat"]) == set(REGIONS) and all(len(row) == 12 and all(0 <= x <= 1 for x in row) for row in after["coat"].values())
    assert build(r["genome"], r["decisions"]) == after                       # the stored creature draws the same again


# What each edit may touch. Everything else has to be the same to the last digit.
@pytest.mark.parametrize("who", CREATURES)
def test_a_new_head_touches_only_the_head(who):
    before, after, r = change(who, HEAD); head = after["plan"]["heads"][0]
    assert head["part"] == "head_dinosaur" and not head.get("beak") and head["owner"] == 1 and after["plan"]["eyes"]["count"] == 2 and after["second"]
    assert r["note"] is None and "The head of a" in r["changes"][0]["text"]
    allowed = ("plan/heads", "plan/eyes", "eye", "parts/whiskers", "second", "head_cover")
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
    before, after, r = change(who, AGE); p, q = before["plan"], after["plan"]; loose = ("plan", "coat", "second", "eye", "state/grey", "parts/wings", "parts/horns", "looks/arms")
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
    """An answer outside its own question's options made the server refuse a horse-human before Jev was even asked."""
    from backend.app import GenomeBody
    from backend.schema import GENES, WAVES
    from backend.semantics import inactive_value
    from backend.species import library
    for c in CREATURES.values(): GenomeBody(genome=c["genome"], history=c["decisions"])
    mixed = {"cross_kind": "swapped", "owner_torso": "horse", "owner_hind_limbs": "horse", "owner_front_limbs": "human", "owner_head": "human", "body_scheme": "stacked_torso", "contact": "hooves"}
    for g in [{"sources": [s]} for s in (*library(), "human")] + [{"sources": ["human", "horse"], **mixed}]:
        for _, _, genes in WAVES:
            for gene in genes:
                if gene.id in g or (value := inactive_value(gene.id, g)) is None: continue
                g[gene.id] = value; assert gene.primitive != "choice" or value in gene.options, (g["sources"], gene.id, value)


def test_a_clear_wish_is_not_drowned_by_a_doubtful_one():
    c = CREATURES["wolf"]
    bat = {**end(), "has_wings": {"probabilities": {"yes": .96, NOT: .04}}, "has_arms": {"probabilities": {"yes": .56, NOT: .44}}, "wing_kind": {"probabilities": {"bat": 1.0}}}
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
    shown = {"feeling": {"noul": 1.0}, "shows": {"probabilities": {"horns": .6, "eyes": .4}}, "show_horns": {"probabilities": {"big": 1.0}}, "show_eyes": {"probabilities": {"golden": 1.0}}}; before = change("wolf", end())[0]
    assert later_questions(end(feeling=1.0), before) and not later_questions(end(has_tail="no"), before)
    after = change("wolf", {**end(), **shown})[1]; assert after["parts"]["horns"] and after["eye"] != before["eye"]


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
    q = end_questions(); assert all(row["type"] == "noul" or {NOT, "nobody", "other"} & set(row["criteria"]) for row in q.values()); assert set(q["colour_coat"]["criteria"]) - {NOT, "natural", "darker", "lighter"} <= set(COLORS)
    ph = change("wolf", end())[0]; assert "tail" in str(state_of("make it blue", ph, CREATURES["wolf"]["genome"], "tail")) and steps(end(), ph, CREATURES["wolf"]["genome"]) == ([], {}, [])


@pytest.mark.parametrize("who", ("wolf", "human-horse", "owl-octopus"))
def test_every_part_of_every_animal_can_be_borrowed_and_really_exists(who):
    """Rows come from the lender's own plan, so a new kind of body works here without new code."""
    from backend.species import library
    c = CREATURES[who]
    for source in library():
        for part in ("head", "legs", "feet", "arms", "tail", "body"):
            ph = build({**c["genome"], "edits": [{"do": part, "from": source}]}, c["decisions"]); assert names(ph["plan"]) <= PARTS, (source, part, names(ph["plan"]) - PARTS)


def test_the_decisions_are_told_in_plain_words():
    """Only what was mentioned, the animal by its name, and never a word of the question's own machinery."""
    c = creature("wolf"); answers = {k: {**v, "type": "noul" if "noul" in v else "choice"} for k, v in FORTY["two-animals"].items()}; rows = {r["id"]: r for r in shown_decisions(end_questions(), answers, "tail")}
    assert rows["tapped"]["source"] == "tap" and rows["whose_tail"]["value"] == "Nile crocodile" and rows["wing_kind"]["source"] == "jev" and "has_neck" not in rows and len(rows) < 20
    for name in FORTY:
        for r in shown_decisions(end_questions(), {k: {**v, "type": "noul" if "noul" in v else "choice"} for k, v in FORTY[name].items()}):
            assert set(r) == {"id", "ask", "options", "more", "value", "sure", "second", "source"} and r["ask"].endswith("?") and r["value"] in r["options"] and not any("`" in x or "request names" in x for x in r["options"]), r
