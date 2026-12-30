"""From answers to a creature: pure, complete, and every decision says what became of it. No call anywhere."""
import copy, json, random

import pytest

from pathlib import Path

from fastapi.testclient import TestClient

from backend import library
from backend.app import app
from backend.compile import blend, compile, exchanged, rows
from backend.errors import InvalidOperation
from backend.phenotype import build
from backend.revise import there

LIB = library.load()


def judged(level: int = 3, **answers) -> dict:
    """Answers as Jev gives them; a plain word is a sure answer."""
    odds = {k: {v: 1.0} if isinstance(v, str) else v for k, v in answers.items()}
    return {"library": library.version(), "description": "words", "answers": odds, "asked": {k: {"level": level, "region": k.split("_", 1)[1] if "_" in k else None, "ask": f"{k}?", "options": {o: f"text of {o}" for o in v}} for k, v in odds.items()}}


def made(**answers): r = compile(judged(**answers)); return r, build(r["genome"], r["decisions"]), {row["id"]: row for row in r["rows"]}


def test_the_same_answers_give_the_same_creature_byte_for_byte():
    j = judged(body={"grey_mountain": .4, "tall_neck": .35}, shape_head="round_watcher", shape_tail="fluke", shape_back="bare_wings", colour_eyes="crimson"); texts = set()
    for seed in range(4):
        mixed = copy.deepcopy(j); random.Random(seed).shuffle(order := list(mixed["answers"]["body"])); mixed["answers"]["body"] = {k: j["answers"]["body"][k] for k in order}
        r = compile(mixed); r["genome"]["judged"] = None; texts.add(json.dumps([r["genome"], r["rows"], build(r["genome"], r["decisions"])], sort_keys=True))
    assert len(texts) == 1


@pytest.mark.parametrize("name", LIB["bodies"])
def test_every_body_carries_every_shape_that_attaches(name):
    body = LIB["bodies"][name]; plain = made(body=name)[1]
    for region in library.regions(body):
        for n, key in enumerate(library.attachable(region, body)):
            if (n + list(LIB["bodies"]).index(name)) % 6: continue                                        # all 3,692 pairs take a minute; every shape meets six bodies here
            r, ph, row = made(body=name, **{f"shape_{region}": key}); did = row[f"shape_{region}"]
            assert did["did"] and did["source"] == "jev" and not r["notes"], (name, key)
            if {k: v for k, v in ph.items() if k != "why"} == {k: v for k, v in plain.items() if k != "why"}: assert (body.get("own") or {}).get(region), (name, region, key)      # only what the body has by nature changes nothing


def test_without_and_own():
    r, ph, row = made(body="round_perch", shape_back="without", shape_tail="own"); assert not there(ph, "wings") and "nothing on its back" in row["shape_back"]["did"] and "by nature" in row["shape_tail"]["did"]


def test_one_part_changes_at_the_second_look_and_only_with_a_clear_lead():
    look = lambda **a: made(body="grey_mountain", shape_head="round_watcher", shape_legs="own", **a)
    lantern = made(body="grey_mountain", shape_head="lantern_jaw")[1]["plan"]["heads"][0]["part"]; watcher = made(body="grey_mountain", shape_head="round_watcher")[1]["plan"]["heads"][0]["part"]
    _, ph, row = look(again_head={"lantern_jaw": .6, "round_watcher": .3}, again_legs={"silent_paws": .9, "own": .1})
    assert ph["plan"]["heads"][0]["part"] == watcher and row["shape_legs"]["rule"]["name"] == "once" and "At a second look" in row["again_legs"]["did"] and "another one gained more" in row["again_head"]["did"]
    _, ph, row = look(again_head={"lantern_jaw": .8, "round_watcher": .1}, again_legs={"own": .9, "silent_paws": .1})
    assert ph["plan"]["heads"][0]["part"] == lantern and row["shape_head"]["source"] == "code" and row["again_legs"]["did"] == "Jev chose it again."
    _, ph, row = look(again_head={"lantern_jaw": .5, "round_watcher": .4}); assert ph["plan"]["heads"][0]["part"] == watcher and "rule" not in row["shape_head"] and "not by enough" in row["again_head"]["did"]


def test_words_win_over_taste():
    r, ph, row = made(body="grey_mountain", shape_tail="fluke", colour="black", whose_tail="lion", colour_tail="crimson", count_eyes="four")
    assert ph["plan"]["eyes"]["count"] == 4 and row["whose_tail"]["source"] == row["count_eyes"]["source"] == "words" and [o["id"] for o in r["genome"]["built"]][-1] in {"count_eyes", "colour_tail"}
    assert all(w["kind"] == "words" for w in ph["why"]["eyes"][-1:])


def test_close_colours_are_mixed_and_close_shapes_are_not():
    if "colours" not in LIB: pytest.skip("colours are on their way")
    r, ph, row = made(body="grey_mountain", colour={"crimson": .5, "gold": .45}); one = made(body="grey_mountain", colour="crimson")[1]
    assert row["colour"]["state"] == "close" and "between" in row["colour"]["did"] and ph["coat"]["flank"] != one["coat"]["flank"]


def test_blend():
    paint = lambda v: [{"do": "paint", "part": "coat", "value": v}]; assert blend(paint("navy"), paint("teal"), .4) == [{"do": "paint", "part": "coat", "value": "navy", "and": "teal", "by": .4}]
    assert blend(paint("black"), paint("yellow"), .47) == paint("black") and blend(paint("magenta"), paint("yellow"), .4) == paint("magenta"), "mud: the likelier colour alone"
    assert blend([{"do": "scale", "part": "eyes", "by": 1.0}], [{"do": "scale", "part": "eyes", "by": 4.0}], .5) == [{"do": "scale", "part": "eyes", "by": 2.0}] and blend(paint("gold"), [{"do": "scars"}], .5) is None


def test_what_if_needs_no_call_and_keeps_what_was_done_by_hand():
    r = compile(judged(body="grey_mountain", shape_head={"round_watcher": .7, "lantern_jaw": .3})); r["genome"]["edits"] = [{"do": "paint", "part": "tail", "value": "gold"}]
    new = exchanged(r["genome"], "shape_head", "lantern_jaw"); row = next(x for x in new["rows"] if x["id"] == "shape_head")
    assert row["source"] == "tap" and row["winner"] == "lantern_jaw" and row["second"] == "round_watcher" and new["genome"]["edits"] == r["genome"]["edits"] and [o["p"] for o in row["options"]] == [.7, .3]
    back = exchanged(new["genome"], "shape_head", "round_watcher"); assert back["genome"]["built"] == [{**o, "who": "you"} if o["id"] == "shape_head" else o for o in r["genome"]["built"]]
    with pytest.raises(InvalidOperation): exchanged(r["genome"], "shape_head", "a_head_nobody_weighed")


def test_people_stay_dressed():
    r, ph, row = made(animal_1="human"); assert ph["clothes"]
    r, ph, row = made(body="person", skin="bare_skin") if "skins" in LIB else made(body="person", made_coat="skin"); assert ph["clothes"] and row["decent"]["source"] == "code"


def test_half_the_answers_already_give_rows():
    j = judged(level=1, purpose={"guard": .7, "hunt": .2}, feeling="calm", speaks_tail={"yes": .1, "unsaid": .9}, speaks_head="yes"); got = rows(j, 1)
    assert [r["id"] for r in got] == ["purpose", "feeling", "speaks_head"] and got[0]["options"][0] == {"key": "guard", "text": "text of guard", "p": .7} and got[0]["second"] == "hunt" and got[2]["source"] == "words"


def test_nothing_to_stand_on_is_said():
    r = compile(judged(purpose="guard")); assert r["genome"]["built"] is not None and any("simplest one" in n for n in r["notes"]) and build(r["genome"], r["decisions"])["plan"]


def test_what_if_over_the_wire():
    """The page sends the creature back as it came. Anything that is not a creature or an answer that was weighed is turned away."""
    r = compile(judged(body="grey_mountain", size="house", temper="noble", shape_head={"round_watcher": .7, "lantern_jaw": .3})); page = TestClient(app, base_url="http://127.0.0.1", headers={"x-creature-forge": "1"}); send = {"genome": r["genome"], "history": r["decisions"]}
    got = page.post("/api/whatif", json={**send, "id": "shape_head", "option": "lantern_jaw"}); assert got.status_code == 200, got.text
    new = got.json(); same = page.post("/api/phenotype", json={"genome": new["genome"], "history": new["decisions"]}).json()
    assert next(x for x in new["tree"] if x["id"] == "shape_head")["source"] == "tap" and same["phenotype"] == new["phenotype"] != build(r["genome"], r["decisions"])
    assert page.post("/api/whatif", json={**send, "id": "shape_head", "option": "nobody"}).status_code == 409
    for wrong in ({"answers": {"x": 3}}, {"answers": {"x": {"a": 7}}}, {"spy": 1}, {"instead": {"a": 1}}): assert page.post("/api/whatif", json={"genome": {**r["genome"], "judged": wrong}, "id": "x", "option": "a"}).status_code == 422


def test_how_a_mixture_stands_is_jevs_answer():
    """A goat man and a centaur are both half person, half hoofed animal."""
    who = dict(animal_1="human", animal_2="horse", whose_body="first", whose_arms="first", whose_legs="second")
    legs = lambda ph: sum(2 for l in ph["plan"]["limbs"] if l["role"] == "leg"); assert legs(made(**who, stands="Upright on two legs")[1]) == 2 and legs(made(**who, stands="On four legs, its back level")[1]) == 4


def test_words_about_one_part():
    r, ph, row = made(animal_1="grey_wolf", speaks_tail="no", speaks_wings="yes", colour_wings="gold", made_back="moss", usual_size="very_large")
    assert not there(ph, "tail") and there(ph, "wings") and ph["looks"]["back"]["over"]["kind"] == "moss" and row["speaks_tail"]["did"] == "No tail." and ph["height_m"] > made(animal_1="grey_wolf")[1]["height_m"] * 2 and row["speaks_wings"]["source"] == "words"


def test_a_long_question_does_not_lock_its_creature():
    """A saved creature carries the questions Jev got. One that names every place is long, and refusing it made every tap on the creature fail."""
    from backend.compile import sound
    judged = {"library": "x", "description": "a fox", "answers": {"habitat": {"forest": .9}}, "asked": {"habitat": {"level": 3, "region": None, "ask": "Where? " * 250, "options": {"forest": "a forest"}}}}
    assert sound(judged) and not sound({**judged, "asked": {"habitat": {**judged["asked"]["habitat"], "ask": "x" * 5000}}})


def test_half_on_half_gives_the_whole_upper_half_to_one_animal():
    mix = {"kind": "mixture", "animal_1": "human", "animal_2": "goliath_birdeater", "joined": "stacked", "whose_head": "human", "whose_legs": "goliath_birdeater", "whose_arms": {"goliath_birdeater": .6, "human": .4}}
    r, ph, row = made(**mix, whose_body={"goliath_birdeater": .53, "human": .47}); g = r["genome"]
    assert (g["owner_torso"], g["owner_front_limbs"], g["owner_hind_limbs"]) == ("human", "human", "goliath_birdeater") and row["whose_body"]["source"] == "code" and row["whose_body"]["rule"]
    assert made(**mix, whose_body="goliath_birdeater")[0]["genome"]["owner_torso"] == "goliath_birdeater"                # a clear answer stands


def test_a_mixture_without_legs_rests_on_the_animal_that_never_had_any():
    """A jellyfish crossed with a peacock: no legs, and no clear answer whose body it is. The bell carries it; the coat stays with whom Jev gave it to."""
    crossed = dict(kind="mixture", animal_1="moon_jellyfish", animal_2="indian_peafowl", joined="swapped", known_1={"coat": .5, "body": .4}, known_2="tail", whose_head="indian_peafowl", whose_legs={"without": .8, "indian_peafowl": .2}, whose_tail="indian_peafowl", whose_coat={"indian_peafowl": .85, "moon_jellyfish": .15})
    r, ph, rows_ = made(**crossed, whose_body={"indian_peafowl": .55, "moon_jellyfish": .45}); g = r["genome"]
    assert (g["owner_torso"], g["owner_hind_limbs"], g["owner_skin"], g["owner_head"]) == ("moon_jellyfish", "moon_jellyfish", "indian_peafowl", "indian_peafowl")
    assert ph["plan"]["bell"] and not [l for l in ph["plan"]["limbs"] if l["role"] == "leg"] and not ph["plan"]["heads"][0].get("ears") and rows_["whose_body"]["rule"]["name"] == "no_legs"
    assert made(**crossed, whose_body="indian_peafowl")[0]["genome"]["owner_torso"] == "indian_peafowl"          # a sure answer stands


def test_a_mixture_without_legs_swims_on_the_tail_it_was_given():
    water = "Held up by the water around it"; assert water in library.ways("stands")
    r, ph, row = made(kind="mixture", animal_1="human", animal_2="goldfish", stands=water, joined="stacked", whose_head="human", whose_body="human", whose_arms="human", whose_legs=library.WITHOUT, whose_tail="goldfish")
    assert r["genome"]["body_scheme"] == "swimmer" and r["genome"]["owner_hind_limbs"] == "goldfish" and not there(ph, "legs") and "tail" in row["whose_legs"]["did"]


def test_words_can_make_an_animal_stand_in_another_way():
    up = "Upright on two legs"; assert up in library.ways("stands")
    r, ph, row = made(kind="real", animal_1="tiger", stance=up); assert r["genome"]["leg_count"] == "two" and row["stance"]["did"]
    assert made(kind="real", animal_1="tiger", stance="unsaid")[0]["genome"]["leg_count"] == "four"


def test_a_size_in_words_has_no_runner_up_in_the_old_scale():
    from backend.told import runner
    d = {"gene": "size", "value": 2, "origin": "inferred", "probabilities": {"house": .7, "person": .3}}
    assert runner({"size": 2}, [d], d, lambda *key: key) is None


@pytest.mark.parametrize("name", ["lobster_woman", "goat_man", "goat_horns"])
def test_the_builder_guesses_nothing_that_jev_was_asked(name, monkeypatch):
    """The old rule that lends a mark to every animal of a cross is for creatures saved before Jev was asked. It once gave a woman the ears of a lobster, and hid that Jev had given the horns."""
    import backend.phenotype as builder
    monkeypatch.setattr(builder, "both_show", lambda *a: pytest.fail("the old rule ran"))
    from pathlib import Path
    r = compile(json.loads((Path(__file__).parent / f"fixtures/judged/{name}.json").read_text())); ph = build(r["genome"], r["decisions"])
    if name == "lobster_woman": assert ph["second"]["coat"]["ear_out"] != ph["coat"]["ear_out"] and not ph["plan"]["heads"][0].get("ears")
    elif name == "goat_man": assert "horns" not in ph["parts"]          # only its hooves were named
    else: assert ph["parts"]["horns"] and any(o["do"] == "horns" and o["id"] in {"whose_horns", "known_2"} for o in r["genome"]["built"])


def test_a_sad_tired_or_grumpy_temper_is_seen_in_face_and_posture():
    from backend.library import load
    from backend.revise import FACES
    from backend.phenotype import build
    for key, entry in load()["tempers"].items():
        if not entry.get("face"): continue
        assert entry["face"] in FACES and entry["mood"]["droop"] > 0
        ph = build({"concept_type": "ordinary", "species_like": "red_fox", "temperament": key, "carriage": entry["mood"]}, [])
        assert ph["manner"]["droop"] == entry["mood"]["droop"]


def test_something_or_nothing_comes_before_which_thing():
    from backend.compile import Judged
    pick = lambda **row: Judged({"answers": {"worn_face": row}, "asked": {"worn_face": {"of": 9}}}, {}).pick("worn_face")
    assert pick(nothing=.47, round_glasses=.43, dark_glasses=.10) == "round_glasses"
    assert pick(nothing=.55, round_glasses=.45) == "nothing"
    assert pick(nothing=.40, round_glasses=.20, dark_glasses=.20, monocle=.20) == "nothing"                    # nobody can say which


def test_a_thing_whose_colour_the_words_name_is_put_on():
    """For a morning every red scarf was refused, because the order said that the visitor had written its colour."""
    for name, thing in (("wolf_in_a_red_scarf", "scarf"), ("clown_with_a_red_balloon", "balloon")):
        r = compile(json.loads((Path(__file__).parent / f"fixtures/judged/{name}.json").read_text())); worn = {w["id"]: w["colour"] for w in build(r["genome"], r["decisions"])["worn"]}
        assert worn[thing] == "crimson"


def test_every_order_a_judged_creature_gives_can_be_carried_out(caplog):
    for f in sorted((Path(__file__).parent / "fixtures/judged").glob("*.json")): compile(json.loads(f.read_text()))
    assert not [r for r in caplog.records if "cannot be built" in r.getMessage()]


def test_a_guitar_that_cannot_be_made_does_not_become_a_book():
    from backend.compile import Judged
    hand = lambda **missing: Judged({"answers": {"worn_hand": {"nothing": .99, "book": .01}, "names_hand": {"yes": .9, "no": .1}, "beyond": missing}, "asked": {"worn_hand": {"of": 9}}}, {}).pick("worn_hand")
    assert hand(nothing=.01, guitar=.99) == "nothing" and hand(nothing=.9, guitar=.1) == "book"


def test_something_that_stands_in_place_of_the_clothes_is_told_and_nothing_breaks():
    """"a mummy who can't find the end of the bandage": clothes are no part of a body, and looking for the part ended in an error."""
    from types import SimpleNamespace
    from backend.compile import Judged, beyond
    ph = json.loads((Path(library.__file__).parents[1] / "static/gallery/copper-quillbottom.json").read_text())["phenotype"]
    for clothes in (None, {"kind": "suit"}):
        j = Judged({"answers": {"beyond": {"bandage": .9, "nothing": .1}, "on_it": {"yes": .9, "no": .1}, "in_place": {"clothes": .9, "nothing": .1}}, "asked": {}}, LIB)
        beyond(j, SimpleNamespace(ph={**ph, "clothes": clothes}, do=lambda *a, **k: False)); assert j.notes == ["I cannot make a bandage yet, " + ("so it keeps its own clothes." if clothes else "so your creature has none.")]


def test_what_cannot_be_made_is_said_by_its_own_word():
    from backend.compile import Judged, beyond
    from backend.questions import worn
    say = lambda on, **row: (j := Judged({"answers": {"beyond": row, "on_it": {"yes": on, "no": 1 - on}}, "asked": {}}, {}), beyond(j), j.notes)[2]
    assert say(.8, guitar=.9, nothing=.1) == ["I cannot make a guitar yet, so your creature has none."] and say(.9, wheels=.8, nothing=.2) == ["I cannot make wheels yet, so your creature has none."]
    assert say(.01, email=.8, nothing=.2) == [] and say(.9, nothing=.7, guitar=.3) == []                       # it only waits for one; or everything can be made
    offered = worn(5, {"description": "a knight in armour with a guitar", "answers": {}, "asked": {}})["beyond"]["options"]
    assert "guitar" in offered and "armour" not in offered                                                       # the library knows armour, so nobody is asked about it


def test_what_cannot_be_made_gets_the_closest_thing_or_keeps_its_part():
    import json
    from test_questions import told
    from backend.compile import compile
    made = lambda words, **says: compile(told(words, kind="real", meant="yes", group_2="none", group_3="none", on_it="yes", **says)[0])
    goose = made("a goose with a knife", group_1="water_birds" if "water_birds" in library.load()["groups"] else "birds", beyond="knife", closest="sword"); assert "I cannot make a knife yet, so it has a sword instead, the closest thing I can make." in goose["notes"] and '"sword"' in json.dumps(goose["genome"]["built"])
    cat = made("a cat with wheels instead of legs", group_1="cats", speaks_legs="no", beyond="wheels", closest="walking_stick", in_place="legs"); assert "I cannot make wheels yet, so it keeps its own legs." in cat["notes"] and '"legs"' not in json.dumps(cat["genome"].get("built")) and "walking_stick" not in json.dumps(cat["genome"].get("built"))
    owl = made("an owl with a clock for a face", group_1="owls", speaks_head="yes", beyond="nothing", closest="alarm_clock", in_place="head"); assert "I cannot make its head out of an alarm clock yet, so it carries one." in owl["notes"]
    bare = made("a snake without legs", group_1="cats", speaks_legs="no", beyond="nothing", closest="nothing", in_place="nothing"); assert '"legs"' in json.dumps(bare["genome"].get("built"))          # nothing takes their place, so they go
    llave = made("a goose with a llave", group_1="water_birds" if "water_birds" in library.load()["groups"] else "birds", beyond="llave", closest="wrench", worn_hand="wrench", names_hand="yes"); assert not any("cannot make" in n for n in llave["notes"]) and '"wrench"' in json.dumps(llave["genome"]["built"])          # it is a wrench, in Spanish


def test_an_animal_that_can_be_made_is_never_missing():
    from backend.questions import can_be_made
    assert all(map(can_be_made, ("butterfly", "butterflies", "owl", "owls", "octopus", "shark", "penguin", "wings", "armour"))) and not any(map(can_be_made, ("guitar", "wheels", "accordion", "horseshoe", "shield", "hammer", "drums", "fan")))


def test_the_name_of_an_animal_says_nothing_about_its_parts():
    from backend.compile import Judged, only_a_name
    from backend import library as L
    say = lambda text, animal: only_a_name(Judged({"description": text, "answers": {"kind": {"real": 1}, "group_1": {"owls": 1}, "animal_1": {animal: 1}, "animal_1_same": {"yes": 1}}, "asked": {"group_1": {"options": {}, "level": 1}, "animal_1": {"options": {}, "level": 2}}}, L.load()))
    assert say("a great horned owl", "great_horned_owl") and say("Great Horned Owl!", "great_horned_owl")
    assert not say("a great horned owl with horns", "great_horned_owl") and not say("a horned owl", "barn_owl")


def test_a_backpack_needs_a_flat_back_unless_the_words_name_it():
    from types import SimpleNamespace as N
    from backend.compile import Judged, things
    from backend import library as L
    def put(back, names):
        j = Judged({"description": "x", "answers": {"worn_body": {"backpack": .9, "nothing": .1}, "names_body": {"yes": names, "no": 1 - names}}, "asked": {}}, L.load()); done = []
        things(j, N(ph={"plan": {"back": back}}, do=lambda key, orders, did="": done.append(orders[0]["value"]) or True)); return done, j.did["worn_body"] if "worn_body" in j.did else None
    assert put([], .1)[0] == ["backpack"] == put([{"kind": "snail"}], .9)[0]
    assert put([{"kind": "snail"}], .1) == ([], ["There is no room for it: it carries its house on its back."])


def test_what_the_words_name_is_put_on():
    from backend.compile import Judged
    row = {"nothing": .9, "top_hat": .1}
    assert Judged({"answers": {"worn_head": row, "names_head": {"yes": .9, "no": .1}}, "asked": {}}, {}).pick("worn_head") == "top_hat"
    assert Judged({"answers": {"worn_head": row, "names_head": {"yes": .1, "no": .9}}, "asked": {}}, {}).pick("worn_head") == "nothing"


def test_two_animals_of_a_mixture_stay_two():
    from backend.questions import apart
    j = lambda a, b: {"answers": {"group_1": a, "group_2": b}, "asked": {k: {"options": {x: x for x in ("horses", "people", "cats", "none")}} for k in ("group_1", "group_2")}}
    assert apart(j({"horses": .63, "people": .37}, {"horses": .67, "people": .29}), ["horses", "horses"]) == {1: ["people"], 2: ["horses"]}          # a centaur
    assert apart(j({"horses": .98, "people": .02}, {"horses": .97, "none": .03}), ["horses", "horses"]) == {}                                        # a horse crossed with a zebra
    assert apart(j({"people": .6, "horses": .4}, {"horses": .86, "none": .14}), ["people", "horses"])[1] == ["people"]                              # a man with the head of a horse


@pytest.mark.parametrize("name, legs", [("a_centaur", 2), ("a_mermaid", 0)])
def test_a_person_rises_from_the_body_of_another(name, legs):
    r = compile(json.loads((Path(__file__).parent / f"fixtures/judged/{name}.json").read_text())); plan = build(r["genome"], r["decisions"])["plan"]
    assert plan.get("rise") and sum(l["role"] == "leg" for l in plan["limbs"]) == legs and plan["tail"]["length"] < 1.8          # a mermaid's tail is not made longer twice


def test_a_colour_the_words_name_tints_what_it_is_made_of():
    """Glass is surer than its colour, but "green glass" names both."""
    def coat(text):
        j = judged(body="grey_mountain", has_coat="yes", made_coat="glass", colour_coat={"emerald": .8, "ivory": .2}); j["description"] = text; r = compile(j)
        return build(r["genome"], r["decisions"]), {row["id"]: row for row in r["rows"]}["colour_coat"]
    green, clear = coat("a cat made entirely of green glass"), coat("a cat made entirely of glass"); assert green[0]["glass"] and clear[0]["glass"] and green[0]["coat"] != clear[0]["coat"]


def test_whose_part_it_is_says_more_than_what_it_is_like():
    """The head of a crocodile stays one, whatever other shape comes near it."""
    r, ph, rows = made(body="grey_mountain", has_head="yes", whose_head="gharial", kind_head="strong_jaws")
    assert ph["plan"]["heads"][0]["part"] == "head_croc"


def test_an_octopus_has_the_head_of_an_octopus_and_eight_arms():
    from backend.revise import donor, revise
    ph = donor("common_octopus"); assert ph["plan"]["heads"][0]["part"] == "head_octopus" and ph["plan"]["ring"]["count"] == 8 and not ph["plan"]["limbs"]
    got = revise(donor("grey_wolf"), [{"do": "head", "from": "common_octopus"}]); got = got[0] if isinstance(got, tuple) else got; assert got["plan"]["heads"][0]["part"] == "head_octopus" and "ring" not in got["plan"]


def test_only_animals_with_outer_ears_have_ears_to_lend():
    from backend.revise import EARS, donor, family, there
    from backend.species import library as animals
    assert not [s for s in animals() if there(donor(s), "ears") != (family(s) in EARS)]


def test_a_named_tail_grows_on_a_bird_too():
    """A bird's own fan hid the tail that the words gave to it."""
    from backend.defaults import creature
    for name, tail in (("puffin_with_a_chameleon_tail", "tail_chameleon"), ("pelican_and_red_panda", "tail_feline")):
        assert creature(json.loads((Path(__file__).parent / "fixtures" / "tails" / f"{name}.json").read_text()))["phenotype"]["plan"]["tail"]["part"] == tail


def test_a_coloured_giraffe_has_coloured_patches():
    from backend.revise import donor, revise
    plain = donor("giraffe"); got = revise(plain, [{"do": "paint", "part": "coat", "value": "cyan"}]); got = got[0] if isinstance(got, tuple) else got
    assert got["pattern"] == plain["pattern"] and got["ink"][2] > got["ink"][0]


def test_three_questions_together_say_whether_an_animal_is_meant():
    from backend.questions import IDEA, REAL, kind_of
    def said(real, meant, group): return kind_of({"answers": {"kind": {"real": real, "idea": 1 - real}, "meant": {"yes": meant, "no": 1 - meant}, "group_1": {"fish": group, "none": 1 - group}}, "asked": {k: {"options": dict.fromkeys(o, "")} for k, o in {"kind": ("real", "idea"), "meant": ("yes", "no"), "group_1": ("fish", "none")}.items()}})
    assert said(.94, .42, .96) == REAL and said(.7, .05, .6) == IDEA


def test_a_person_of_tales_is_a_person():
    """A dwarf is read as a role or an invented being, and yet as a person: it once got the head of a fox. Who only has a job at the end of the universe stays an invention."""
    from backend.questions import BEING, REAL, ROLE, kind_of
    dwarf = json.loads((Path(__file__).parent / "fixtures/judged/grumpy_dwarf.json").read_text()); r = compile(dwarf); ph = build(r["genome"], r["decisions"])
    assert kind_of(dwarf) == REAL and ph["plan"]["heads"][0]["part"].endswith("_human") and ph.get("beard")
    asked = {"kind": {"options": dict.fromkeys("abcdef")}, "group_1": {"options": dict.fromkeys("abcd")}, "meant": {"options": dict.fromkeys("ab")}}
    say = lambda kind, meant, people=.9: kind_of({"answers": {"kind": kind, "meant": {"yes": meant, "no": 1 - meant}, "group_1": {"people": people, "none": 1 - people}}, "asked": asked})
    assert say({ROLE: .97, BEING: .03}, .83) == ROLE and say({ROLE: .53, BEING: .44}, .4) == ROLE and say({BEING: .65, ROLE: .35}, .5) == BEING and say({BEING: .6, REAL: .3}, .99) == REAL


def test_a_person_is_not_told_to_have_a_muzzle():
    """The panel of the dwarf's head once said: a tearing mouth, strong jaw, medium muzzle."""
    judged = json.loads((Path(__file__).parent / "fixtures/judged/grumpy_dwarf.json").read_text()); r = compile(judged); ph = build(r["genome"], r["decisions"])
    assert ph["plan"]["heads"][0]["part"].endswith("_human") and "muzzle" not in json.dumps(ph["why"]["head"]) and "human face" in json.dumps(ph["why"]["head"])


def test_what_grows_all_over_a_body_needs_more_than_half():
    """Moss won one idea in four or five with a third of the answers behind it."""
    most = lambda ph: (ph.get("growth"), json.dumps(ph.get("over")), json.dumps(ph.get("state")), json.dumps(ph.get("looks")))
    bare, sure, split = (made(body="grey_mountain", growth=g) for g in ("clean", {"moss": .7, "clean": .3}, {"moss": .45, "clean": .3, "scars": .25}))
    assert most(split[1]) == most(bare[1]) != most(sure[1]); assert "stays clean" in split[2]["growth"]["did"] and "This grows" not in split[2]["growth"]["did"]


def test_only_a_creature_without_a_colour_of_its_own_flows_through_the_whole_rainbow():
    from backend.compile import one_family
    from types import SimpleNamespace as S
    assert one_family(S(all={"colour": {"ember": .5, "orange": .3, "blue": .2}}))
    assert not one_family(S(all={"colour": {"ember": .3, "blue": .4, "green": .3}}))
    assert not one_family(S(all={"colour": {"black": .9, "orange": .1}})) and not one_family(S(all={"colour": {}}))


def test_a_saved_creature_stays_one_of_its_own_time(monkeypatch):
    """`sculpted` marks creatures made with the newer sculptures. Neither another answer nor the panel of parts may move an older one over to them."""
    from backend import choices, revise as R
    r = compile(judged(kind="real", group_1={"cats": .8, "none": .2}, animal_1="domestic_cat", animal_1_same="yes")); new = r["genome"]; old = {k: v for k, v in new.items() if k != "sculpted"}
    id, options = next((k, a) for k, a in new["judged"]["answers"].items() if len(a) > 1); option = min(options, key=options.get)
    assert "sculpted" not in exchanged(old, id, option)["genome"] and exchanged(new, id, option)["genome"]["sculpted"] == 1
    head = lambda g: build(g, r["decisions"])["plan"]["heads"][0]["part"]; assert head(old) != head(new)
    monkeypatch.setattr(choices, "panel", lambda *a: R.SCULPTED.get()); assert [choices.everything("head", g, []) for g in (old, new)] == [None, 1] and R.SCULPTED.get() == 1


@pytest.mark.parametrize("name, clothes, skin", [("elf_green_tunic", "emerald", None), ("fox_green_coat", "emerald", None), ("purple_ogre_white_shirt", "white", "violet"), ("blue_man", None, "cobalt")])
def test_the_colour_of_clothes_is_not_the_colour_of_the_skin(name, clothes, skin):
    """An elf with a green tunic had green skin: the questions about body and skin did not say that clothes do not count, so Jev gave the colour to both."""
    judged = json.loads((Path(__file__).parent / f"fixtures/judged/{name}.json").read_text()); made = compile(judged)["genome"]["built"]; told = {o["part"]: o["value"] for o in made if o["do"] == "paint" and o["who"] == "words"}
    assert told.get("clothes") == clothes and {told.get(p) for p in ("coat", "body")} - {None} == ({skin} if skin else set())
    from backend import questions as Q
    from backend.library import load
    for part in ("coat", "body", "head", "legs"): assert "only to clothes" in Q.details(part, load())[f"colour_{part}"]["options"]["unsaid"]


def test_a_mixture_has_the_tail_of_the_animal_that_gives_it():
    """A sculpted body kept its own tail, and the tail of a crocodile or a scorpion was lost."""
    from backend.phenotype import build
    from backend.revise import WHOSE, facts
    def made(body, tail, **more): return build({**facts(body, tail, {**dict.fromkeys(WHOSE, body), "tail": tail}), **more}, [])
    fish = made("domestic_cat", "goldfish", sculpted=1)["plan"]["tail"]; assert fish["fin"] == "veil" and fish["part"] == "tail_feline"
    assert made("lion", "great_white_shark", sculpted=1)["plan"]["tail"]["fin"] == "shark"
    assert made("wolf", "komodo_dragon", sculpted=1)["plan"]["tail"]["part"] == "tail_monitor" and made("lion", "emperor_scorpion", sculpted=1)["parts"]["tail"]["kind"] == "scorpion"
    assert made("domestic_cat", "goldfish")["plan"]["tail"] != fish          # a creature that was saved before stays as it is


def test_a_thing_has_a_mouth():
    from backend.phenotype import build
    from backend.revise import facts
    order = [{"do": "thing", "value": "box"}]; assert build({**facts("human"), "sculpted": 1, "built": order}, [])["look"]["mouth"] and not build({**facts("human"), "built": order}, []).get("look")


def test_a_four_legged_body_stays_one_on_the_legs_of_a_bird():
    """A cat with chicken legs stood up on the chest of a person, and a horse with four flamingo legs became a centaur."""
    from backend.phenotype import build
    from backend.revise import facts
    owners = {"head": "horse", "torso": "horse", "front_limbs": "horse", "skin": "horse", "tail": "horse", "extras": "horse", "hind_limbs": "greater_flamingo"}
    genome = {**facts("horse", "greater_flamingo", owners), "sculpted": 1, "leg_count": "four", "body_scheme": "standing_on_legs", "arm_count": "none"}; ph = build(genome, []); horse = build({**facts("horse"), "sculpted": 1}, [])
    assert ph["plan"]["trunk"]["part"] == "trunk_equine" and len(ph["plan"]["limbs"]) == 2 and {l["part"] for l in ph["plan"]["limbs"]} == {"leg_bird"} and not ph["plan"].get("rise")
    assert ph["coat"]["leg_lower"][:3] != horse["coat"]["leg_lower"][:3] and ph["coat"]["flank"][:3] == horse["coat"]["flank"][:3]


def test_a_goldfish_is_not_cast_in_gold():
    from types import SimpleNamespace
    from backend import compile as C
    from backend.library import load
    j = lambda animal, colour: SimpleNamespace(lib=load(), pick=lambda id: {"named_colour": colour, "animal_1": animal}.get(id), judged={}, all={}, asked={})
    from unittest.mock import patch
    with patch.object(C, "named", lambda j: [j.pick("animal_1")]): assert C.own_colour(j("goldfish", "gold")) and not C.own_colour(j("domestic_cat", "gold"))


def test_the_little_arms_of_a_tyrannosaur_can_be_seen():
    from backend.phenotype import build
    from backend.revise import facts
    rex = {**facts("tyrannosaurus"), "sculpted": 1}; arm = lambda *orders, **g: next(l for l in build({**rex, **g, "built": list(orders)}, [])["plan"]["limbs"] if l["role"] == "arm")
    plain, tiny, long = arm(), arm({"do": "scale", "part": "arms", "by": .5}), arm({"do": "scale", "part": "arms", "by": 2.2}); saved = arm(sculpted=None)
    assert 1.2 < tiny["length"] < plain["length"] < long["length"] and all(l["thick"] >= .65 * l["length"] for l in (plain, tiny, long)) and saved["length"] < 1


def test_an_animal_of_two_colours_has_both():
    """ "a black and white cat" was black, and the riddle of the panda painted the panda black."""
    from test_questions import told
    from backend.compile import compile
    def made(words, animal, group, *two):
        r = compile(told(words, kind="animal", group_1=group, animal_1=animal, animal_1_same="yes", speaks_coat="yes", colour_coat=dict(two), named_colour=dict(two), age="grown")[0]); return [(o.get("part"), o["value"]) for o in r["genome"]["built"] if o["do"] == "paint"]
    from backend.library import load
    group = lambda a: next(g for g, row in load()["groups"].items() if a in row["members"])
    cat = made("a black and white cat", "domestic_cat", group("domestic_cat"), ("black", .56), ("white", .43)); assert ("coat", "black") in cat and {("belly", "white"), ("feet", "white"), ("muzzle", "white")} <= set(cat)
    assert not made("black and white, eats bamboo", "giant_panda", group("giant_panda"), ("black", .67), ("white", .32)) and not made("a red and blue parrot", "scarlet_macaw", group("scarlet_macaw"), ("crimson", .53), ("cobalt", .34))
    assert set(made("a black cat", "domestic_cat", group("domestic_cat"), ("black", .95), ("white", .05))) == {("coat", "black")}


def test_half_a_giraffe_has_its_long_neck_and_fun_makes_no_baby():
    from backend.phenotype import build
    from backend.compile import compile
    from test_questions import told
    half = {"concept_type": "hybrid", "species_like": "emperor_penguin", "head_like": "giraffe", "owner_head": "giraffe", "limb_like": "giraffe", "coat_like": "emperor_penguin", "sources": ["emperor_penguin", "giraffe"], "sculpted": 1}
    assert build(half, [])["plan"]["trunk"]["neck"]["length"] > 2.5
    stage = lambda young: compile(told("a frog having the time of his life", kind="animal", group_1="amphibians", animal_1="common_frog", animal_1_same="yes", age={"young": young, "grown": 1 - young})[0])["genome"].get("life_stage")
    assert stage(.57) != "young" and stage(.9) == "young"


def test_two_greens_are_one_colour():
    from backend.compile import Judged, other_colour
    from backend.library import load
    class J: lib = load(); all = {}
    j = J(); seen = lambda **odds: (setattr(j, "all", {"colour_coat": odds}), other_colour(j, "colour_coat", max(odds, key=odds.get)))[1]
    assert seen(emerald=.59, lime=.26) is None and seen(orange=.6, crimson=.4) is None and seen(violet=.66, emerald=.24) == "emerald" and seen(pink=.55, yellow=.45) == "yellow" and seen(black=.95, white=.05) is None
