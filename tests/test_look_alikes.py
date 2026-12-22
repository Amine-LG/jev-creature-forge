"""Close species must stay apart: by measurements, by whole names, and by asking Jev when a longer name is unknown."""
from backend.crosses import full_name, mentions, questions, resolve
from backend.constraints import extract_constraints
from backend.species import library


def sources(words, answers=None): return resolve(words, answers)[0]


def test_a_whole_name_beats_its_last_word():
    assert sources("a red panda") == ["red_panda"] and sources("a giant panda") == ["giant_panda"] and sources("a panda") == ["giant_panda"]
    assert sources("a siberian husky") == ["siberian_husky"] and sources("a grey wolf") == ["grey_wolf"] and sources("a dog") == ["domestic_dog"]
    assert "primary_color" not in extract_constraints("a red panda")


def test_look_alikes_differ_in_shape_and_not_only_in_colour():
    lib = library()
    for one, other in (("red_panda", "giant_panda"), ("siberian_husky", "grey_wolf"), ("european_rabbit", "sheep"), ("common_raccoon", "european_badger"), ("llama", "alpaca")):
        assert lib[one]["axes"] != lib[other]["axes"] and lib[one]["coat"] != lib[other]["coat"], (one, other)


def test_an_unknown_longer_name_is_a_question_and_a_description_is_not():
    for words, name in (("a guinea pig", "guinea pig"), ("a tiger shark", "tiger shark"), ("a honey badger", "honey badger")):
        assert name in [full_name(words, f) for f in mentions(words)] and any(k.startswith("full_") for k in questions(words)), words
    for words in ("a proud lion", "a big red dog", "a sleeping bear", "a wolf", "a glass horse", "half owl half cat"):
        assert not any(k.startswith("full_") for k in questions(words)), words


def test_the_answer_to_the_longer_name_decides():
    def say(key, choice, p=.9): return {key: {"choice": choice, "probabilities": {choice: p}}}
    assert sources("a guinea pig", say("full_0", "capybara")) == ["capybara"] and sources("a guinea pig", say("full_0", "plain")) == ["domestic_pig"]
    assert sources("a tiger shark", say("full_1", "plain")) == ["great_white_shark"] and set(sources("a tiger shark", say("full_1", "both"))) == {"tiger", "great_white_shark"}
    assert sources("a guinea pig", say("full_0", "capybara", .3)) == ["domestic_pig"]


def test_bats_and_dragons_bring_leather_wings():
    from backend.crosses import extras, wings
    assert extras("large_flying_fox") == "wings" and wings("large_flying_fox") == "bat" and wings("golden_eagle") == "feathered" and wings("monarch_butterfly") == "insect"
    assert "large_flying_fox" in sources("a dragon") and sources("a fox crossed with a bat") == ["red_fox", "large_flying_fox"]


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
