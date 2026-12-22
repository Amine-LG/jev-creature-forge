"""Edits, from recorded answers of Jev to the changed creature. No network.

`answers.json` holds what jev-1.16.0 answered to each sentence; the creatures are real ones the forge made.
"""
import json
from pathlib import Path

import pytest

from backend.edits import UNCLEAR, apply_answers, edit_questions
from backend.phenotype import COLORS, REGIONS, build
from backend.revise import add, valid

HERE = Path(__file__).parent / "fixtures/edits"; ROOT = Path(__file__).resolve().parents[1]
ANSWERS = json.loads((HERE / "answers.json").read_text(encoding="utf-8"))
CREATURES = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in HERE.glob("*.json") if p.stem != "answers"}
ANSWERS["give it the head of a saiga"] = ANSWERS["give it the head of a camel"]      # recorded when the library held no camel; it still holds no tapir
PARTS = {p.stem for p in (ROOT / "static/assets3d/parts").glob("*.glb")} | {"flipper", "stalk", "head_dinosaur"}
HEAD, WINGS, AGE, TAIL, RED, EIGHT = SIX = ("change its head to a dinosaur", "give it wings", "make it older and thinner", "remove the tail", "make it red", "eight legs")
BARE = {"nose", "lid", "lip", "pad"}


def change(who, *sentences):
    """The creature before, after, and the last result."""
    c = CREATURES[who] if isinstance(who, str) else who; genome, history = c["genome"], c["decisions"]; before = build(genome, history); r = None
    for s in sentences: r = apply_answers(genome, ANSWERS[s], history=history, instruction=s); genome, history = r["genome"], r["decisions"]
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
@pytest.mark.parametrize("sentence", ANSWERS)
def test_an_edit_always_ends_in_a_change_or_a_sentence(who, sentence):
    before, after, r = change(who, sentence)
    assert (without(before) != without(after)) if r["changes"] and r["note"] is None else r["note"]
    assert names(after["plan"]) <= PARTS and valid(r["genome"].get("edits") or [])
    assert set(after["coat"]) == set(REGIONS) and all(len(row) == 12 and all(0 <= x <= 1 for x in row) for row in after["coat"].values())
    assert build(r["genome"], r["decisions"]) == after                       # the stored creature draws the same again


# What each edit may touch. Everything else has to be the same to the last digit.
@pytest.mark.parametrize("who", CREATURES)
def test_a_new_head_touches_only_the_head(who):
    before, after, r = change(who, HEAD); head = after["plan"]["heads"][0]
    assert head["part"] == "head_dinosaur" and not head.get("beak") and head["owner"] == 1 and after["plan"]["eyes"]["count"] == 2 and after["second"]
    assert r["note"] is None and r["changes"][0]["text"] == "The head of a dinosaur"
    allowed = ("plan/heads", "plan/eyes", "eye", "parts/whiskers", "second", "head_cover")
    assert without(before, *allowed) == without(after, *allowed)
    if before["second"]:                                                    # two skins stay two: only the regions of the head change inside the second
        neck = {k: v for k, v in before["second"]["coat"].items() if k in {"flank", "belly", "ruff", "nape", "throat", "saddle", "leg_lower"}}
        assert all(after["second"]["coat"][k] == v for k, v in neck.items()) and after["second"]["edge"] == before["second"]["edge"] and after["second"]["coat"]["cheek"] != before["second"]["coat"]["cheek"]
    else: assert after["second"]["cover"] == ("stone" if before["cover"] == "stone" else "scales")


@pytest.mark.parametrize("who", CREATURES)
def test_wings_touch_only_the_wings(who):
    before, after, r = change(who, WINGS); assert after["parts"]["wings"] and without(before, "parts/wings") == without(after, "parts/wings")
    if before["parts"].get("wings"): assert r["note"] == "It already has wings." and not r["changes"]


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
    if not before["plan"].get("tail"): assert r["note"] == "It has no tail to remove."


@pytest.mark.parametrize("who", CREATURES)
def test_red_all_over_but_not_the_eyes_or_the_nose(who):
    before, after, r = change(who, RED); loose = ("coat", "second/coat", "glass", "parts/wings", "looks/arms", "clothes"); assert without(before, *loose) == without(after, *loose)
    for old, new in [(before["coat"], after["coat"])] + ([(before["second"]["coat"], after["second"]["coat"])] if before["second"] else []):
        assert all(old[k] == new[k] for k in BARE) and all(row[0] > 1.8 * max(row[1], row[2]) for k, row in new.items() if k not in BARE)
        assert all(old[k][3] == new[k][3] for k in old)                     # the hair keeps its length


@pytest.mark.parametrize("who", CREATURES)
def test_eight_legs(who):
    before, after, r = change(who, EIGHT); loose = ("plan/limbs", "plan/stand"); assert without(before, *loose) == without(after, *loose)
    if before["plan"].get("ring"): assert r["note"] == "It already stands on eight arms."
    else: assert sum(l["role"] == "leg" for l in after["plan"]["limbs"]) == 4 and after["plan"]["limbs"][-1]["at"] == 0 and (not before["plan"].get("rise") or after["plan"]["rise"] == before["plan"]["rise"])


def test_many_legs_level_an_upright_body_and_two_legs_raise_a_level_one():
    c = CREATURES["wolf"]; two = build({**c["genome"], "edits": [{"do": "count", "part": "legs", "n": 2}]}, c["decisions"])["plan"]; assert two["trunk"]["pitch"] == .75 and len(two["limbs"]) == 1
    person = {"concept_type": "ordinary", "sources": ["human"], "body_scheme": "upright_two_legs", "leg_count": "two", "arm_count": "two", "surface": "skin", "has_tail": False, **{k: "human" for k in ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin")}}
    stands, walks = (build({**person, "edits": e})["plan"] for e in ([], [{"do": "count", "part": "legs", "n": 8}]))
    assert stands["trunk"]["part"] == "bust_human" and names(stands) <= PARTS and walks["rise"]["part"] == "bust_human" and [l["part"] for l in walks["limbs"]] == ["hind_human"] * 4 and names(walks) <= PARTS


def test_edits_add_up_and_the_later_one_wins():
    before, after, r = change("wolf", *SIX); plan = after["plan"]
    assert plan["heads"][0]["part"] == "head_dinosaur" and after["parts"]["wings"] and not plan.get("tail") and len(plan["limbs"]) == 4 and plan["trunk"]["width"] < 1 and after["coat"]["flank"][0] > 2 * after["coat"]["flank"][1] and after["second"]["coat"]["cheek"][0] > 2 * after["second"]["coat"]["cheek"][1]
    camel = change({"genome": r["genome"], "decisions": r["decisions"]}, "give it the head of a saiga")
    assert camel[1]["plan"]["heads"][0]["part"] != "head_dinosaur" and "giraffe" in camel[2]["note"] and sum(o["do"] == "head" for o in camel[2]["genome"]["edits"]) == 1


def test_an_edit_beats_the_words_of_the_first_prompt():
    c = CREATURES["wolf"]; locked = [{"gene": k, "origin": "explicit"} for k in ("primary_color", "leg_count", "head_like", "has_tail", "life_stage")]; said = {"genome": c["genome"], "decisions": [d for d in c["decisions"] if d["gene"] not in {x["gene"] for x in locked}] + locked}
    for s in SIX: assert without(change(said, s)[0]) != without(change(said, s)[1]), s


def test_an_edit_can_be_taken_back():
    calm = {k: {"choice": "nothing", "probabilities": {"nothing": 1.0}} for k in edit_questions() if k != "how_much"}; c = CREATURES["wolf"]
    first = apply_answers(c["genome"], ANSWERS[TAIL], history=c["decisions"], instruction=TAIL); back = apply_answers(first["genome"], {**calm, "do_tail": {"choice": "add", "probabilities": {"add": 1.0}}}, history=first["decisions"], instruction="give it a tail")
    assert back["phenotype"]["plan"].get("tail") and back["changes"]
    wings = apply_answers(c["genome"], ANSWERS[WINGS], history=c["decisions"], instruction=WINGS); off = apply_answers(wings["genome"], {**calm, "do_wings": {"choice": "remove", "probabilities": {"remove": 1.0}}}, history=wings["decisions"], instruction="remove the wings")
    assert "wings" not in off["phenotype"]["parts"] and off["changes"] and off["note"] is None


def test_what_cannot_be_done_is_said_in_a_sentence():
    assert change("wolf", "tell me a joke")[2]["note"] == UNCLEAR
    assert len(change("wolf", "give it three heads")[2]["phenotype"]["plan"]["heads"]) == 3
    assert "Three heads are the most" in apply_answers(CREATURES["wolf"]["genome"], ANSWERS["give it three heads"], history=CREATURES["wolf"]["decisions"], instruction="give it seven heads")["note"]
    assert "crocodile" in change("wolf", "make it look like stone, with a crocodile tail")[2]["note"]


def test_questions_are_small_and_each_can_be_declined():
    for text in ("make it red", "a lion's head"):
        q = edit_questions(text); assert all(row["type"] == "score" or {"nothing", "plain", "none_of_these"} & set(row["criteria"]) for row in q.values())
    assert "source" in edit_questions("make it red") and "source" not in edit_questions("a lion's head")
    assert set(edit_questions()["paint_coat"]["criteria"]) - {"nothing", "darker", "lighter"} <= set(COLORS)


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
    calm = {k: {"choice": "nothing", "probabilities": {"nothing": 1.0}} for k in edit_questions() if k not in {"how_much", "source"}}; c = CREATURES["wolf"]
    bat = {**calm, "do_wings": {"choice": "replace", "probabilities": {"replace": .96, "nothing": .04}}, "do_arms": {"choice": "add", "probabilities": {"add": .56, "nothing": .44}}, "wing_kind": {"choice": "bat", "probabilities": {"bat": 1.0}}}
    r = apply_answers(c["genome"], bat, history=c["decisions"], instruction="bat wings")
    assert [o["do"] for o in r["genome"]["edits"]] == ["wings"] and r["phenotype"]["parts"]["wings"]["kind"] == "bat"
