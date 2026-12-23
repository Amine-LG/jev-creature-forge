"""Close species must stay apart: by their measurements, and by what is left of each in a cross."""
from backend.species import library


def test_look_alikes_differ_in_shape_and_not_only_in_colour():
    lib = library()
    for one, other in (("red_panda", "giant_panda"), ("siberian_husky", "grey_wolf"), ("european_rabbit", "sheep"), ("common_raccoon", "european_badger"), ("llama", "alpaca")):
        assert lib[one]["axes"] != lib[other]["axes"] and lib[one]["coat"] != lib[other]["coat"], (one, other)


def test_bats_and_dragons_bring_leather_wings():
    from backend.crosses import extras, wings
    assert extras("large_flying_fox") == "wings" and wings("large_flying_fox") == "bat" and wings("golden_eagle") == "feathered" and wings("monarch_butterfly") == "insect"


def test_a_half_way_cross_still_shows_both_animals():
    from backend.bodyplan import leaning
    parts = ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs"); g = {"sources": ["human", "common_frog"], "cross_kind": "blended", **{p: "mix" for p in parts}, "owner_skin": "mix"}
    odds = {"owner_head": (.04, .08), "owner_torso": (.17, .06), "owner_front_limbs": (.05, .08), "owner_hind_limbs": (.02, .33), "owner_skin": (.02, .26)}
    out = leaning(g, [{"gene": k, "probabilities": {"human": a, "common_frog": b, "mix": 1 - a - b}} for k, (a, b) in odds.items()])
    assert (out["owner_head"], out["owner_torso"], out["owner_skin"], out["head_like"]) == ("common_frog", "human", "common_frog", "common_frog")
    assert {leaning(g, [])[p] for p in parts} == {"human", "common_frog"}                       # even without odds, neither animal disappears
    assert leaning({**g, **{p: "human" for p in parts}}, []) == {"owner_skin": "human", "coat_like": None} or "owner_head" not in leaning({**g, **{p: "human" for p in parts}}, [])


def test_half_a_person_stands_like_one_and_a_mix_wears_the_other_ears():
    from backend.bodyplan import leaning
    parts = ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs"); mixed = {**{p: "mix" for p in parts}, "cross_kind": "blended", "body_scheme": "standing_on_legs"}
    wolf = [{"gene": p, "probabilities": {"grey_wolf": .3, "human": .02}} for p in parts]
    out = leaning({**mixed, "sources": ["human", "grey_wolf"]}, wolf)
    assert out["owner_torso"] == "human" and out["body_scheme"] == "upright_two_legs" and out["owner_head"] == "grey_wolf"
    assert "body_scheme" not in leaning({**mixed, "sources": ["human", "grey_wolf"]}, wolf + [{"gene": "leg_count", "origin": "explicit"}])      # four legs asked for stay four
    cat = leaning({**mixed, "sources": ["domestic_cat", "european_rabbit"]}, [{"gene": p, "probabilities": {"domestic_cat": .1, "european_rabbit": .2 if p == "owner_hind_limbs" else .02}} for p in parts])
    assert cat["owner_head"] == "domestic_cat" and cat["ears_from"] == "european_rabbit"
