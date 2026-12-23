"""A role dresses the creature that is there; another kind of being replaces it. The answers are made up; no question leaves the house."""
import json
from pathlib import Path

from backend import roles
from backend.edits import GENES, apply_answers, end_questions, later_questions
from backend.phenotype import build

FIXTURES = Path(__file__).parent / "fixtures"


def creature(name: str) -> tuple[dict, list]:
    c = json.loads(next(FIXTURES.glob(f"*/{name}.json")).read_text(encoding="utf-8"))
    return c["genome"], [d for d in c.get("decisions") or c.get("history") or [] if d.get("gene") in GENES]


def answers(**said) -> dict:
    out = {}
    for k, q in end_questions().items():
        out[k] = {"noul": 0.0} if q["type"] == "noul" else {"probabilities": {next((o for o in ("not_mentioned", "nobody", "look") if o in q["criteria"]), next(iter(q["criteria"]))): 1.0}}
    return out | {k: {"noul": v} if isinstance(v, float) else {"probabilities": {v: 1.0}} for k, v in said.items()}


def made(name: str, **said):
    genome, history = creature(name)
    return build(genome, history), apply_answers(genome, answers(**said), history=history, instruction="words")


def test_both_wordings_are_one_answer():
    p = lambda **row: {"probabilities": row}
    assert roles.turns({"turns": p(role=.9, kind=.1), "turns_again": p(kind=.6, role=.4)}) == "role"
    assert roles.turns({"turns": p(not_mentioned=1.0), "turns_again": p(not_mentioned=.7, role=.3)}) is None


def test_a_role_keeps_the_body_and_a_kind_does_not():
    said = dict(whole="first", first="human")
    before, kept = made("wolf", turns="role", turns_again="role", **said)
    assert kept["phenotype"]["plan"]["trunk"] == before["plan"]["trunk"] and kept["phenotype"]["plan"]["heads"] == before["plan"]["heads"]
    before, other = made("wolf", turns="kind", turns_again="kind", **said)
    assert other["phenotype"]["plan"]["trunk"] != before["plan"]["trunk"]


def test_a_role_puts_on_what_tells_it_and_nothing_else_changes():
    said = dict(turns="role", turns_again="role", role_head="tricorn", role_face="eye_patch", role_neck=roles.OWN, open=1.0)
    before, got = made("wolf", **said)
    assert [w["id"] for w in got["phenotype"]["worn"]] == ["tricorn", "eye_patch"] and got["phenotype"]["coat"] == before["coat"]
    asked = later_questions(answers(**said), before)
    assert "role_head" in asked and "role_hand" in asked and "role_back" not in asked and not [k for k in asked if k.startswith("shape_")]          # a wolf holds a thing in its mouth, and a backpack needs a body that stands upright
    assert all("moustache" not in q.get("criteria", {}) for k, q in asked.items() if k.startswith("role_"))


def test_who_has_no_hands_carries_things_in_its_mouth():
    _, got = made("wolf", thing="none", worn_add="briefcase")
    assert [w["id"] for w in got["phenotype"]["worn"]] == ["briefcase"] and got["understood"] == ["It holds a briefcase in its mouth"] and not got["note"]


def test_a_thing_this_body_cannot_carry_is_said_and_never_swapped_for_another():
    before, got = made("wolf", thing="none", worn_add="backpack")
    assert got["phenotype"].get("worn") == before.get("worn") and got["note"] == "Only a body that stands upright can wear a backpack."
    before, _ = made("wolf"); assert {"backpack", "briefcase", "none"} <= set(later_questions(answers(thing="none"), before)["worn_add"]["criteria"])


def test_what_happened_to_it_is_about_the_creature():
    _, got = made("wolf", about="other", turns="role", turns_again="role", role_head="crown")
    assert [w["id"] for w in got["phenotype"]["worn"]] == ["crown"]
