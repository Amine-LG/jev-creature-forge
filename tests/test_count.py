from math import comb, prod
from pathlib import Path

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


def test_the_readme_tells_these_numbers():
    text, n = (Path(__file__).parents[1] / "README.md").read_text(), count(); c, p = n["combinations"], n["parts"]
    for said in (f"| {c['robot_shapes'] / 1e12:.0f} trillion |", f"| {c['invented_bodies'] / 1e9:.1f} billion |", f"| {c['three_animals'] / 1e9:.2f} billion |", f"| {c['living_things'] / 1e6:.0f} million |", f"| {c['two_animals'] / 1e6:.2f} million |",
                 f"| {p['animals'] + p['legends'] + p['people']} |", f"{c['robot_with_colours'] / 1e18:.0f} quintillion", f"{p['worn']} things to wear, in {c['ways_to_wear']:,} ways", f"{p['robot_options']} choices in {p['robot_places']} places"): assert said in text, said
