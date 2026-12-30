"""People: every one is somebody, and what the words say of a body reaches the whole body."""
import json

import pytest

from backend import people as P
from backend.app import GenomeBody
from backend.phenotype import build
from backend.revise import facts, valid


def person(words="a person", who="human", said=None, **more):
    return build({**facts(P.body_of(who)), "sculpted": 1, "folk": P.person_of(who, words, said), "built": [], "edits": [], **more}, [])


def test_the_same_words_give_the_same_person_and_other_words_another_one():
    one, again, other = (person(w) for w in ("a baker", "A baker!", "a baker from the north")); assert one["plan"]["figure"] == again["plan"]["figure"] != other["plan"]["figure"] and one["coat"] == again["coat"]
    tones = {tuple(person(f"a baker {i}")["coat"]["flank"][:3]) for i in range(40)}; assert len(tones) == len(P.BOOK["tones"]["rows"]["skin"])          # every skin there is, whatever the words are


def test_neither_skin_nor_face_follows_from_what_the_words_say_of_somebody():
    """The number comes from the letters alone, and what Jev said about the body changes only the body."""
    plain, fat = person("x"), person("x", said={"flesh": "fat"}); assert plain["coat"] == fat["coat"] and plain["eye"] == fat["eye"]
    a, b = plain["plan"]["figure"]["axes"], fat["plan"]["figure"]["axes"]; assert {k: v for k, v in a.items() if k.startswith(("nose", "eye", "ear", "lip", "face"))} == {k: v for k, v in b.items() if k.startswith(("nose", "eye", "ear", "lip", "face"))} and b["fat"] > a.get("fat", 0) + .5


@pytest.mark.parametrize("who", list(P.WHO))
def test_every_people_has_its_own_measures(who):
    ph = person("somebody", who); parts = {ph["plan"]["trunk"]["part"], ph["plan"]["heads"][0]["part"], *(l["part"] for l in ph["plan"]["limbs"])}; assert all(p.endswith(P.FOLK) for p in parts) and ph["clothes"]
    tall = {k: person("somebody", k)["height_m"] for k in ("dwarf", "human", "elf", "giant")}; assert tall["dwarf"] < tall["human"] < tall["giant"] and tall["dwarf"] < 1.4 < 1.6 < tall["elf"]


def test_ages_have_their_own_proportions_and_heights():
    tall = [person("somebody", said={"years": y})["height_m"] for y in ("baby", "small_child", "child", "teen", "young")]; assert tall == sorted(tall) and tall[0] < .95 < 1.5 < tall[-1]
    axes = lambda y: person("somebody", said={"years": y})["plan"]["figure"]["axes"]; assert axes("baby")["baby"] == 1 and "baby" not in axes("young") and axes("ancient")["old"] > axes("old")["old"] > 0 and abs(axes("baby").get("sex", 0)) < .01


def test_heavier_and_thinner_reach_the_whole_person():
    order = {"do": "scale", "part": "weight", "by": 1.6}; assert valid([order]); ph = person("a cook"); big = person("a cook", edits=[order])
    assert big["plan"]["figure"]["axes"]["fat"] > ph["plan"]["figure"]["axes"].get("fat", 0) + 1 and big["plan"]["trunk"]["width"] == 1


def test_a_creature_saved_before_there_were_peoples_keeps_its_figure():
    g = {**facts("human"), "sculpted": 1}; assert build(g, [])["plan"]["trunk"]["part"] == "bust_human" and "figure" not in build(g, [])["plan"]


def test_every_measure_is_a_shape_that_the_parts_know():
    """A misspelt axis would change nothing, in silence."""
    from backend.config import ROOT
    def extras(name): raw = (ROOT / f"static/assets3d/lite/{name}_folk_human.glb").read_bytes(); n = int.from_bytes(raw[12:16], "little"); return json.dumps(json.loads(raw[20:20 + n])).replace('\\"', '"')
    known = "".join(map(extras, ("head", "bust", "hind")))
    used = {k for who in P.WHO for words in ("a", "b", "c") for said in ({}, {"flesh": "fat", "strength": "strong"}, {"flesh": "skinny", "years": "baby"}) for k in person(words, who, said)["plan"]["figure"]["axes"]}; assert not {k for k in used if f'"{k}"' not in known}


def test_a_damaged_person_is_refused():
    good = P.person_of("dwarf", "a dwarf", {"flesh": "fat", "figure": "broad+hunched"}); assert P.sound(good)
    for bad in ({**good, "value": "wolf"}, {**good, "n": -1}, {**good, "n": True}, {**good, "to": {"flesh": "lead"}}, {**good, "to": {"x": "y"}}, {**good, "more": 1}, None): assert not P.sound(bad)


def test_a_creature_can_be_made_into_a_dwarf_afterwards():
    order = {"do": "whole", "from": "dwarf"}; assert valid([order]) and not valid([{**order, "from": "nobody"}]) and not valid([{"do": "head", "from": "dwarf"}])
    wolf = {**facts("grey_wolf"), "sculpted": 1, "built": []}; ph = build({**wolf, "edits": [order]}, []); assert ph["plan"]["trunk"]["part"] == "bust_folk_human" and ph["height_m"] < 1.45 and ph["plan"]["limbs"][0]["length"] < .7


def test_long_legs_are_made_long_once():
    """Jev may answer "long legs" twice, as a part and as a figure; a visitor's own edit still counts."""
    legs = {"do": "scale", "part": "legs", "by": 1.7}; tall = lambda built, edits=(): build({**facts("human"), "sculpted": 1, "folk": {"value": "woman", "to": {"figure": "narrow+long_legs"}, "n": 5}, "built": built, "edits": list(edits)}, [])["plan"]["limbs"][0]["length"]
    assert tall([{**legs, "id": "kind_legs"}]) == pytest.approx(tall([]), rel=.02) and tall([], [legs]) > 1.4 * tall([])


def test_dressed_people_wear_shoes_and_some_go_barefoot():
    shoes = lambda who, **to: (build({**facts(P.body_of(who)), "sculpted": 1, "folk": {"value": who, "to": to, "n": 9}, "built": []}, [])["clothes"]).get("shoes"); assert shoes("human")["kind"] == "trainers" and shoes("dwarf") and not shoes("goblin") and not shoes("human", years="baby")
    assert "shoes" not in (build({**facts("human"), "sculpted": 1, "built": []}, [])["clothes"])          # a creature saved before stays as it was


def _person(to=None, edits=(), built=(), **more): return {**facts("human"), "sculpted": 1, "folk": {"value": "human", "to": to or {}, "n": 5}, "built": list(built), "edits": list(edits), **more}


def test_a_scale_order_that_names_a_size_does_not_stop_the_builder():
    order = {"do": "scale", "part": "legs", "to": 1.7, "id": "kind_legs"}; assert valid([order]) and build(_person({"figure": "long_legs"}, built=[order]), [])["plan"]["limbs"][0]["length"] > 1
    assert build(_person({"figure": "long_legs"}, edits=[order]), [])["height_m"] < 3


def test_a_person_stays_inside_the_limits_of_height():
    big = {"do": "scale", "part": "size", "by": 10}; assert build(_person(edits=[big, big]), [])["height_m"] == 60 and build(_person(edits=[{**big, "by": .1}] * 4), [])["height_m"] == .02
    assert build(_person(metres=2.0), [])["height_m"] == 2 and build(_person(metres=2.0, edits=[{**big, "by": 1.5}]), [])["height_m"] == pytest.approx(2 * 1.5 ** 1.6, abs=.002)          # taller than it was told to be
    for wrong in ({"tall": 2}, "2", True):
        with pytest.raises(ValueError): GenomeBody.genome_valid(_person(metres=wrong))
    assert GenomeBody.genome_valid(_person(metres=2.0))


def test_at_most_two_different_figures_and_one_of_everything_else():
    said = lambda **to: P.sound({"value": "human", "to": to, "n": 1}); assert said(figure="broad+long_legs", flesh="fat") and not said(figure="long_legs+long_legs") and not said(figure="broad+long_legs+hunched") and not said(flesh="fat+slim")


def test_an_eye_colour_that_was_asked_for_stays():
    iris = lambda *edits: build(_person(edits=edits), [])["eye"]["iris"]; paint = lambda c: {"do": "paint", "part": "eyes", "value": c}; assert valid([paint("magenta")]) and iris(paint("magenta")) != iris() and iris(paint("magenta")) != iris(paint("teal"))


def test_only_a_creature_of_today_gets_a_figure():
    """Saved before: whatever stands in it, its people keep their bodies."""
    old = {k: v for k, v in _person().items() if k != "sculpted"}; assert "figure" not in build(old, [])["plan"] and build(old, [])["plan"]["trunk"]["part"] == "bust_human"


def test_where_nothing_is_said_people_differ_in_clothes_and_hair():
    """No answer and no order says anything: the person's own number draws clothes, colour and hair, and a people of legend has its own ways."""
    one = lambda who, n: build({**facts(P.body_of(who)), "sculpted": 1, "folk": {"value": who, "to": {}, "n": n}, "built": []}, []); men = [one("human", n * 7919 + 3) for n in range(24)]
    assert len({m["clothes"]["kind"] for m in men}) >= 4 and len({tuple(m["clothes"]["color"]) for m in men}) >= 6 and len({(m.get("hair") or {}).get("style") for m in men}) >= 5 and len({(m.get("hair") or {}).get("colour") for m in men}) >= 4
    for n in range(12):
        dwarf, gnome, elf = one("dwarf", n * 104729), one("gnome", n * 104729), one("elf", n * 104729); assert dwarf["beard"]["style"] == "long_beard" and dwarf["clothes"]["kind"] != "tee" and gnome["beard"] and [w["id"] for w in gnome["worn"]] == ["pointed_cap"] and elf["hair"]["style"] in {"long_hair", "braids"} and not elf.get("beard")


def test_what_the_words_say_of_clothes_wins():
    said = [{"do": "dress", "part": "clothes", "value": "suit"}, {"do": "paint", "part": "clothes", "value": "crimson"}, {"do": "hair", "value": "mohawk", "color": "white"}]; ph = build({**facts("human"), "sculpted": 1, "folk": {"value": "dwarf", "to": {}, "n": 4}, "built": said}, [])
    assert ph["clothes"]["kind"] == "suit" and ph["hair"]["style"] == "mohawk" and ph["clothes"]["color"][0] > 3 * ph["clothes"]["color"][1]


def test_a_moustache_has_the_colour_of_the_beard():
    ph = lambda **colour: next(w for w in build({**facts("human"), "sculpted": 1, "folk": {"value": "dwarf", "to": {}, "n": 4}, "built": [{"do": "beard", "value": "long_beard", "color": "deep_red"}, {"do": "don", "value": "moustache", **colour}]}, [])["worn"] if w["id"] == "moustache")
    assert ph()["colour"] == "deep_red" and ph(color="white")["colour"] == "white"


def test_clothes_are_set_against_the_skin_of_this_person():
    """Grey was turned into white on nearly everybody, because it was set against the skin of the plain figure and made brighter."""
    from backend.clothes import apart, seen
    for name in ("gray", "brown", "navy", "tan"):
        for n in range(20):
            ph = build({**facts("human"), "sculpted": 1, "folk": {"value": "human", "to": {}, "n": n * 7919}, "built": [{"do": "paint", "part": "clothes", "value": name, "who": "jev"}]}, []); c = ph["clothes"]["color"]
            assert seen(c)[0] < .92 and min(apart(c, ph["coat"][r][:3]) for r in ("flank", "leg_upper", "throat")) > .1, (name, n, c)
    ph = build({**facts("human"), "sculpted": 1, "folk": {"value": "human", "to": {}, "n": 1}, "built": [{"do": "paint", "part": "clothes", "value": "crimson", "who": "words"}]}, []); from backend.phenotype import COLORS, linear; assert ph["clothes"]["color"] == pytest.approx(list(linear(COLORS["crimson"])), abs=1e-3)          # what the visitor named stays


def test_a_fat_dwarf_with_a_belly_is_round_and_a_grandmother_has_hair():
    for flesh in ("fat", "huge"):
        a = P.axes(P.measured({"value": "dwarf", "to": {"flesh": flesh, "figure": "belly"}, "n": 7})); assert a["fat"] <= 1.6 and a["belly"] <= 1.1, "fat and belly at their most stood out like a shelf"
    assert P.axes(P.measured({"value": "human", "to": {"figure": "belly"}, "n": 7}))["belly"] > 1, "a big belly on a slim man stays big"
    odds = {"ring": .45, "bun": .3, "curly": .25}; old = lambda sex: {P.drawn({"value": "human", "to": {"years": "old", "sex": sex}, "n": n}, "hair", dict(odds)) for n in range(60)}
    assert "ring" in old("man") and "ring" not in old("woman") and P.drawn({"value": "human", "to": {"sex": "woman"}, "n": 1}, "hair", {"ring": .9}) == "ring"


def test_two_answers_together_say_that_somebody_is_a_child():
    """"Una niña": Jev was not sure that the words say her age, but sure that she is young."""
    from backend import library as L
    from backend.compile import Judged
    from tests.test_questions import told
    said = lambda age, **years: P.chosen(Judged(told("una niña", kind="somebody", group_1="people", animal_1="woman", age=age, years=years)[0], L.load()), ["woman"])["to"].get("years")
    assert said("young", unsaid=.61, child=.37, teen=.02) == "child" and said("grown", unsaid=.61, child=.37, teen=.02) is None and said("young", unsaid=.95, child=.05) is None and said("young", unsaid=.1, young=.9) == "young"


def test_a_woman_among_legends_does_not_get_a_mans_face():
    """A strong dwarf woman with red braids was taken for a bald man: brow, jaw and neck were those of the men the legends are measured on."""
    from backend.people import measured
    from backend.revise import SCULPTED
    row = lambda sex: measured({"value": "dwarf", "to": {"strength": "strong", "sex": sex}, "n": 5}); her, him = row("woman"), row("man")
    assert her["throat"] < .4 * him["throat"] and her["shoulders"] < .6 * him["shoulders"] and her["muscle"] > .9 and her["head"] == him["head"]
    age = SCULPTED.set(None)
    try: assert row("woman")["throat"] == him["throat"]          # one saved earlier keeps her looks
    finally: SCULPTED.reset(age)


def test_red_shoes_are_no_red_hands():
    from backend.phenotype import build
    from backend.revise import facts
    man = lambda *orders: build({**facts("human"), "sculpted": 1, "folk": {"value": "human", "to": {"sex": "man", "years": "grown"}, "n": 7}, "built": [*orders, {"do": "dress", "part": "clothes", "value": "tee"}]}, [])
    plain, red = man(), man({"do": "paint", "part": "feet", "value": "crimson"}); shoe = red["clothes"]["shoes"]["color"]
    assert shoe[0] > 3 * shoe[1] and red["coat"]["paw"][:3] == red["coat"]["leg_lower"][:3] and plain["clothes"]["shoes"]["color"] != shoe


def test_somebody_can_be_a_baby_and_old_at_once():
    both, baby, old = (P.measured({"value": "human", "to": {"years": y}, "n": 7}) for y in ("both", "baby", "ancient"))
    assert both["baby"] > .8 and both["old"] >= old["old"] and not baby.get("old")


def test_somebody_known_by_sight_has_the_skin_jev_knows_and_everybody_else_the_one_of_chance():
    one = P.person_of("human", "somebody", {"skin": "very_dark"}); assert P.sound(one) and P.shade(one, P.BOOK["tones"]["rows"]["skin"]) == 7; assert not P.sound({**one, "to": {"skin": "green"}})
    assert len(P.SKINS) == len(P.BOOK["tones"]["rows"]["skin"]); assert len({P.shade(P.person_of("human", f"person {n}"), P.BOOK["tones"]["rows"]["skin"]) for n in range(200)}) == 8          # nobody named: every skin is as likely as the next


def test_the_build_of_somebody_known_is_what_all_the_odds_say_together():
    assert P.flesh_of({"unsaid": .08, "ordinary": .45, "slim": .01, "plump": .28, "fat": .16, "huge": .02}) == "plump"; assert P.flesh_of({"ordinary": .32, "slim": .66}) == "slim"; assert P.flesh_of({"ordinary": .9, "plump": .1}) is None; assert P.flesh_of({"unsaid": 1.0}) is None
    assert P.middle({"small": 1.0}, P.ORDERED["height"]) == "small"; assert P.middle({"ordinary": .6, "small": .3, "large": .1}, P.ORDERED["height"]) is None; assert P.middle({"tan": .3, "brown": .3, "very_dark": .1}, tuple(P.SKINS)) == "brown"


def test_a_tie_taken_off_a_suit_leaves_no_other_tie():
    from backend.revise import revise
    man = build(_person(built=[{"do": "dress", "part": "clothes", "value": "suit"}]), []); off = {"do": "don", "value": "tie", "on": False}; bare = revise(man, [off]); assert bare["clothes"]["no_tie"]
    tied = revise(man, [{"do": "don", "value": "tie", "color": "crimson"}]); bare = revise(tied, [off]); assert not bare.get("worn") and bare["clothes"]["no_tie"]; assert revise(bare, [{"do": "don", "value": "tie"}])["worn"][0]["id"] == "tie"
    report = []; revise(build(_person(built=[{"do": "dress", "part": "clothes", "value": "tee"}]), []), [off], report); assert report[0]["note"] == "It wears no such thing."
