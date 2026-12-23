"""A creature without a head: the edit that takes it off, what can be done to it afterwards, and the way back. No network."""
from __future__ import annotations

import pytest

from test_edits import CREATURES, change, end

GONE = end(has_head="no")


@pytest.mark.parametrize("who", CREATURES)
def test_the_head_comes_off_and_the_eyes_move_to_the_chest(who):
    if not change(who, end())[0]["plan"]["heads"]: pytest.skip("it was born without one")
    before = change(who, end())[1]; after = change(who, GONE)[1]
    plan = after["plan"]
    assert plan["heads"] == [] and plan["eyes"]["count"] == before["plan"]["eyes"]["count"]
    assert not [w for w in after.get("worn") or [] if w.get("at") in {"head", "eyes", "lip"}]
    assert "hair" not in after and "horns" not in after["parts"]


@pytest.mark.parametrize("wish", [end(has_tail="no"), end(age="old"), end(has_wings="yes")])
def test_a_body_without_a_head_can_still_be_changed(wish):
    _, after, _ = change("wolf", GONE, wish)
    assert after["plan"]["heads"] == []


def test_horns_bring_the_head_back_with_them():
    after = change("wolf", GONE, end(has_horns="yes"))[1]
    assert len(after["plan"]["heads"]) == 1 and after["parts"].get("horns")


def test_the_head_comes_back():
    before, after, _ = change("wolf", GONE, end(has_head="yes"))
    assert after["plan"]["heads"] == before["plan"]["heads"]
