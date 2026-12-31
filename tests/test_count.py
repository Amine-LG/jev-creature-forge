from math import comb, prod

from tools.count import count


def test_library_combinations():
    data = count()
    parts, slots, totals = data["parts"], data["robot_places"], data["combinations"]
    assert parts["animals"] == 230
    assert parts["robot_options"] == sum(slots.values()) == 180
    assert totals["robot_with_colours"] == prod(slots.values()) * parts["colours"] ** 2
    assert totals["two_animals"] == comb(230, 2) * 62
    assert totals["three_animals"] == comb(230, 3) * 540
    assert totals["invented_bodies"] + totals["living_things"] == sum(data["by_body"].values()) > 0
    assert list(data["by_number_worn"].values())[:2] == [1, parts["worn"]]
