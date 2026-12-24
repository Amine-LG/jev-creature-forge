"""The five rounds, made from the library alone. The answers here are made up; no question leaves the house."""
import json

import pytest

from backend import library as L, questions as Q
from backend.compile import compile, rows, sound


def answer(asked, says):
    """What Jev would send back: the option a test wants, else a quiet one, else the first."""
    out = {}
    for k, row in asked.items():
        if isinstance(says.get(k), dict): out[k] = {"probabilities": says[k]}; continue
        options = list(row["options"]); want = says.get(k); quiet = [o for o in (Q.UNSAID, Q.NONE) if o in options]
        if set(options) == {Q.YES, Q.NO}: out[k] = {"noul": .9 if (want or Q.YES) == Q.YES else .1}; continue
        pick = want if want in options else quiet[0] if quiet else options[0]; others = [o for o in options if o != pick]
        out[k] = {"choice": pick, "probabilities": {pick: .9, **{o: (.06 if i == 0 and len(others) > 1 else .1 if len(others) == 1 else .04 / (len(others) - 1)) for i, o in enumerate(others)}}}
    return out


def told(description, lib=None, upto=6, **says):
    judged = Q.begin(description); rounds = {}
    for level in range(1, upto + 1):
        state, asked = Q.ask(level, judged, lib)
        judged = Q.settle(level, judged, lib)
        if asked: rounds[level] = (state, asked); judged = Q.add(judged, asked, answer(asked, says))
    return judged, rounds


IDEA = dict(kind="idea", purpose="guard", feeling="respect")
CHURCH = "something that guards a drowned church"


def test_an_idea_takes_five_rounds_and_a_wolf_two():
    assert list(told(CHURCH, **IDEA)[1]) == [1, 2, 3, 4, 5]
    assert list(told("a grey wolf", kind="real", group_1="dogs")[1]) == [1, 2]
    assert list(told("half owl, half bear", kind="mixture", group_1="owls", group_2="bears")[1]) == [1, 2, 3]


def test_each_round_sees_what_was_decided_before():
    _, rounds = told(CHURCH, **IDEA); essence = {"it_is_there_to", "people_should_feel", "nobody_should_forget", "people_must_believe"}
    assert set(rounds[1][0]) == {"description"} and set(rounds[2][0]["creature"]) == essence
    assert {"how_it_stands", "how_it_moves", "how_it_notices_the_world"} <= set(rounds[3][0]["creature"]) and "its_body" in rounds[4][0]["creature"] and rounds[5][0]["creature"]["its_temper"] and {"design_one", "design_two"} <= set(rounds[5][0])


def test_bodies_that_stand_the_chosen_way_come_first_and_there_is_always_a_choice():
    for way in L.ways("stands"):
        judged, rounds = told(CHURCH, **IDEA, stands=way, upto=3); offered = rounds[3][1]["body"]["options"]
        enough = Q.OFFER + len(L.load()["things"])                # a thing that came to life is offered whatever way of standing was chosen
        assert set(L.bodies({way})) <= set(offered) and enough <= len(offered) < len(L.bodies()) and (len(L.bodies({way})) < enough or offered == L.bodies({way}))


def test_the_shape_is_asked_with_the_job_that_was_chosen():
    """What does the job is on offer, and shapes that do the next best jobs until there is a choice."""
    job = next(iter(L.jobs("back"))); _, rounds = told(CHURCH, **IDEA, job_back=job); row = rounds[4][1]["shape_back"]
    assert job in row["ask"] and not any(job in w for w in row["ways"]) and {k for k, e in L.load()["backs"].items() if job in e["good_for"]} & set(row["options"]) and len(row["options"]) >= Q.OFFER


def test_a_part_without_a_job_is_not_asked_about_again():
    judged, rounds = told(CHURCH, **IDEA, job_back=L.WITHOUT); assert "shape_back" not in rounds[4][1] and "again_back" not in rounds[5][1]


def test_what_the_words_settle_is_not_a_matter_of_taste():
    judged, rounds = told("something with antlers that guards a drowned church", **IDEA, speaks_horns="yes", kind_crown="branching", speaks_tail="no", speaks_coat="yes", colour_coat="navy")
    assert "kind_crown" in rounds[2][1] and not {"job_crown", "job_tail"} & set(rounds[3][1]) and not {"shape_crown", "shape_tail", "colour"} & set(rounds[4][1]) and "skin" in rounds[4][1]


def test_a_number_is_found_by_code_and_what_it_counts_by_jev():
    judged, rounds = told("a watchman with eight eyes", **IDEA, number_1="eyes", speaks_eyes="yes")
    assert judged["numbers"] == {"number_1": 8} and '"eight"' in rounds[1][1]["number_1"]["ask"] and {"eyes", "legs", Q.NONE} <= set(rounds[1][1]["number_1"]["options"]) and "count_eyes" not in rounds[2][1]


def test_nothing_is_refused():
    assert Q.kind_of(told("asdf qwer", kind="nothing", upto=1)[0]) == Q.IDEA


def test_a_new_entry_is_asked_about_without_new_code():
    """One entry more in the data, and nothing else: its job is offered, and then the entry itself."""
    lib = json.loads(json.dumps(L.load())); lib["backs"]["bell_tower"] = {"id": "bell_tower", "looks": "A small tower with a bell in it", "good_for": ["call people together"], "suggests": ["church"], "attaches": ["back"], "build": [{"do": "shell", "on": True}]}
    _, rounds = told(CHURCH, lib, **IDEA, job_back="call people together"); assert "call people together" in rounds[3][1]["job_back"]["options"] and "bell_tower" in rounds[4][1]["shape_back"]["options"]


def test_the_same_answers_lead_to_the_same_questions():
    assert told(CHURCH, **IDEA) == told(CHURCH, **IDEA)


@pytest.mark.parametrize("says", [IDEA, dict(kind="being"), dict(kind="real", group_1="horses"), dict(kind="mixture", group_1="people", group_2="farm")])
def test_every_question_can_be_sent(says):
    for level, (state, asked) in told("a creature", **says)[1].items():
        size = len(json.dumps([state, Q.wire(asked)])) // 4; assert size < 16_000, (level, size)
        for k, row in Q.wire(asked).items(): assert row["instructions"].endswith("?") and (row["type"] == "noul" or 1 < len(row["criteria"]) <= 60), k


def test_a_question_with_one_answer_is_written_down_and_not_asked():
    judged, rounds = told("half owl, half bat", kind="mixture", group_1="owls", group_2="bats"); only = judged["asked"]["animal_2"]
    assert "animal_2" not in rounds[2][1] and only["only"] and judged["answers"]["animal_2"] == {next(iter(only["options"])): 1.0}
    row = next(r for r in rows(judged) if r["id"] == "animal_2"); assert row["source"] == "code" and row["rule"]["name"] == "only"


def test_each_animal_gives_the_part_it_is_known_by():
    """A man crossed with a heron: Jev gives nearly everything to the man, but the heron has to be seen."""
    mix = dict(kind="mixture", group_1="people", group_2="birds", animal_2="grey_heron", whose_head={"human": .6, "grey_heron": .4}, whose_legs="human", whose_body="human", stands="Upright on two legs")
    made = compile(told("a man crossed with a heron", **mix, known_1="arms", known_2={"head": .95, "legs": .05})[0]); g = made["genome"]; assert g["owner_head"] == "grey_heron" and g["owner_front_limbs"] == g["owner_torso"] == "human"
    row = {r["id"]: r for r in made["rows"]}; assert row["whose_head"]["source"] == "code" and row["whose_head"]["rule"]["was"] == "human"
    both = {"known_1": {"head": .6, "body": .4}, "known_2": {"head": .8, "legs": .2}}; g = compile(told("a man crossed with a heron", **mix, **both)[0])["genome"]; assert g["owner_head"] == "grey_heron" and g["owner_torso"] == "human"
    said = dict(speaks_head="yes", whose_head="first"); judged = told("a heron with the head of a man", kind="mixture", group_1="people", group_2="birds", animal_2="grey_heron", known_2="head", **said)[0]; assert compile(judged)["genome"]["owner_head"] == "human"


def test_an_important_question_is_asked_in_several_wordings_and_averaged():
    """Every single answer stays with the question; the options stand in another order each time."""
    _, asked = Q.ask(1, Q.begin(CHURCH)); sent = Q.wire(asked); three = [sent[k] for k in ("kind", "kind_way2", "kind_way3")]; orders = [list(x["criteria"]) for x in three]
    assert len({x["instructions"] for x in three}) == 3 and len({tuple(o) for o in orders}) == 3 and len({frozenset(o) for o in orders}) == 1 and "speaks_head_way2" not in sent
    got = {"kind": {"probabilities": {"being": .6, "idea": .4}}, "kind_way2": {"probabilities": {"idea": .9, "being": .1}}, "kind_way3": {"probabilities": {"idea": .8, "real": .2}}}
    judged = Q.add(Q.begin(CHURCH), {"kind": asked["kind"]}, got); assert judged["answers"]["kind"] == {"being": .2333, "idea": .7, "real": .0667} and [max(w["p"], key=w["p"].get) for w in judged["asked"]["kind"]["ways"]] == ["being", "idea", "idea"]
    row = rows(judged)[0]; assert row["winner"] == "idea" and [w["options"][0]["key"] for w in row["ways"]] == ["being", "idea", "idea"] and sound(judged)


def test_three_designs_are_complete_and_different():
    judged, rounds = told(CHURCH, **IDEA); made = Q.designs(judged, L.load()); body = Q.ranked(judged, "body"); assert list(made) == ["one", "two", "three"] == list(rounds[5][1]["design"]["options"])
    assert [d["body"] for d in made.values()] == [body[0], body[1], body[0]] and made["one"] != made["three"] and all(made["one"][k] != made["three"][k] for k in made["one"] if k.startswith("shape_"))
    parts = {r for r in L.regions() if f"shape_{r}" in judged["answers"]}; assert {k[6:] for k in made["three"] if k.startswith("shape_")} == parts and all(k in judged["answers"] for d in made.values() for k in d)
    assert all(rounds[5][0][f"design_{k}"] == text for k, text in Q.wire(rounds[5][1])["design"]["criteria"].items())
    for k, text in rounds[5][1]["design"]["options"].items(): assert L.load()["bodies"][made[k]["body"]]["looks"].rstrip(".") in text and "_" not in text


def test_the_design_that_fits_surprises_and_holds_together_is_built():
    from backend.revise import facts; from backend.phenotype import build
    for k in Q.DESIGNS:
        judged, _ = told(CHURCH, **IDEA, design=k, surprise=k); made = compile(judged); want = Q.designs(judged, L.load())[k]; row = {r["id"]: r for r in made["rows"]}
        assert Q.design_of(judged) == k and row["design"]["winner"] == k and build(made["genome"], made["decisions"])["plan"]
        body = L.load()["bodies"][want["body"]]["build"][0]; assert body["do"] != "whole" or facts(body["from"])["sources"] == made["genome"]["sources"]
    assert row["shape_head"]["rule"]["name"] == "design" and row["shape_head"]["winner"] == Q.designs(judged, L.load())["three"]["shape_head"] and "not chosen" in row["other_head"]["did"]
    near = dict(design={"one": .5, "two": .1, "three": .4}); assert Q.design_of(told(CHURCH, **IDEA, **near, surprise="one")[0]) == "one"
    judged, _ = told(CHURCH, **IDEA, **near, surprise="three"); row = {r["id"]: r for r in compile(judged)["rows"]}["design"]; assert Q.design_of(judged) == "three" and row["rule"]["was"] == "one" and row["source"] == "code"
    tapped = {**judged, "instead": {"design": "two"}}; assert Q.design_of(tapped) == "two" and compile(tapped)["genome"]["sources"] != compile(judged)["genome"]["sources"] or compile(tapped)["genome"]["body_scheme"] != compile(judged)["genome"]["body_scheme"]


def test_a_part_that_goes_against_the_rest_is_chosen_once_more():
    calm = dict(IDEA, design="one", surprise="one"); judged, rounds = told(CHURCH, **calm, against_one="none"); assert 6 not in rounds and Q.clash(judged) is None
    judged, rounds = told(CHURCH, **calm, against_one="shape_head"); state, asked = rounds[6]; now = judged["asked"]["shape_head"]["options"][Q.won(judged, "shape_head")]; assert list(asked) == ["again_shape_head"] and now not in json.dumps(state)
    other = [o for o in asked["again_shape_head"]["options"] if o != Q.won(judged, "shape_head")][3]; judged, _ = told(CHURCH, **calm, against_one="shape_head", again_shape_head=other); row = {r["id"]: r for r in compile(judged)["rows"]}
    assert row["shape_head"]["rule"]["name"] == "clash" and row["shape_head"]["winner"] == other and "took its place" in row["again_shape_head"]["did"] and sound(judged)


def test_a_being_from_legends_starts_from_the_closest_animal():
    """A dragon: half a being, half a mixture, and its animals split between two groups. It is a reptile with wings, not an invented bear."""
    judged, _ = told("a dragon", kind={"being": .5, "mixture": .5}, meant="yes", group_1={"reptiles": .5, "none": .33, "dinosaurs": .17}, group_2="none", group_3="none", animal_1="komodo_dragon", animal_1_same="no", lacks_1="skin_wings"); done = compile(judged)
    assert Q.kind_of(judged) == Q.REAL and done["genome"]["sources"] == ["komodo_dragon"] and "wings" in json.dumps(done["genome"]["built"]) and done["notes"] == ["Only tales tell of it, so it starts from the closest animal I have measured: a komodo dragon."]


def test_the_two_halves_of_a_centaur_and_of_a_satyr():
    judged, _ = told("a centaur", kind="mixture", meant="yes", group_1={"horses": .63, "people": .37}, group_2={"horses": .67, "people": .29, "none": .04}, group_3="none", rest="none"); assert sorted(compile(judged)["genome"]["sources"]) == ["horse", "human"]
    goat = dict(kind="mixture", meant="yes", group_1="people", group_2="farm", group_3="none", animal_1="human", animal_2="domestic_goat", animal_1_same="no", animal_2_same="no", rest="none", joined="stacked", whose_legs="domestic_goat", whose_horns="domestic_goat")
    done = compile(told("a satyr", **goat, whose_head={"domestic_goat": .68, "human": .32}, whose_body={"human": .88, "domestic_goat": .12})[0]); assert done["genome"]["owner_head"] == done["genome"]["owner_torso"] == "human" and done["genome"]["owner_hind_limbs"] == "domestic_goat" and not done["notes"]          # no unknown animal: a satyr


def test_an_invented_being_takes_nothing_from_an_animal_that_is_not_meant():
    """An alien that speaks by changing its colours: an octopus came to mind at .53, and it was not one."""
    judged, rounds = told("an alien that speaks by changing its colours", kind="being", group_1={"soft_sea": .53, "none": .45}); assert "animal_1" not in rounds[2][1] and "animal_1" not in judged["asked"]
    judged, _ = told("an alien", kind="being", meant="no", group_1="soft_sea", animal_1="common_octopus", animal_1_same="no", speaks_arms="yes", whose_arms="first"); done = compile(judged); assert not done["notes"] and "common_octopus" not in json.dumps(done["genome"].get("built"))


def test_another_early_answer_starts_the_later_rounds_again():
    judged, _ = told(CHURCH, **IDEA); again, last = Q.back_to(judged, "purpose", "comfort")
    assert last == 1 and {row["level"] for row in again["asked"].values()} == {1} and Q.won(again, "purpose") == "comfort"
    state, _ = Q.ask(2, again); assert state["creature"]["it_is_there_to"] == L.load()["purposes"]["comfort"]["looks"]
    with pytest.raises(KeyError): Q.back_to(judged, "purpose", "no such purpose")


def test_words_that_name_no_animal_are_never_a_real_one():
    """The guard of a church was taken for a dog, and a king for a lion, because one answer said "real"."""
    said = dict(kind={"real": .43, "being": .35, "idea": .17}, group_1={"dogs": .42, "none": .41}, animal_1_same="no"); guard = "something that guards an abandoned church"
    assert Q.kind_of(told(guard, meant="no", **said)[0]) == Q.BEING and Q.kind_of(told(guard, meant={"yes": .55, "no": .45}, **{**said, "kind": {"real": .57, "idea": .24, "being": .16}})[0]) == Q.IDEA
    judged, _ = told(guard, meant="no", **said); done = compile(judged); assert not done["notes"] and {r["id"]: r for r in done["rows"]}["kind"]["source"] == "code"
    assert Q.kind_of(told("a wolf", kind="real", group_1="dogs", animal_1="gray_wolf")[0]) == Q.REAL


def test_beside_one_real_animal_another_counts_only_for_its_own_part():
    """Eight legs made Jev think of a spider as well, but the creature is a horse."""
    said = dict(kind="real", group_1="horses", group_2="spiders", animal_1="horse", animal_2="goliath_birdeater", animal_2_same="no"); done = compile(told("a horse with eight legs", **said)[0])
    assert not done["notes"] and "goliath_birdeater" not in json.dumps(done["genome"].get("built"))


def test_a_stand_in_is_asked_what_it_lacks_and_gets_it():
    lib = L.load(); said = dict(kind="real", group_1="reptiles", animal_1="komodo_dragon"); judged, rounds = told("a dragon", animal_1_same="no", lacks_1="skin_wings", **said); offered = rounds[3][1]["lacks_1"]["options"]
    assert set(offered) - {Q.NONE} <= set(lib["traits"]) and any(o["do"] == "wings" and o["id"] == "lacks_1" for o in compile(judged)["genome"]["built"])
    assert "lacks_1" not in told("a komodo dragon", animal_1_same="yes", **said)[0]["asked"] and not any(o["id"] == "lacks_1" for o in compile(told("a dragon", animal_1_same="no", lacks_1="none", **said)[0])["genome"]["built"])
    lib["traits"]["glowing_crest"] = {"id": "glowing_crest", "looks": "a crest that glows", "part": None, "build": [{"do": "crest", "on": True}]}; assert "glowing_crest" in told("a dragon", lib=lib, animal_1_same="no", **said)[1][3][1]["lacks_1"]["options"]


def test_a_colour_in_a_name_and_a_guess_under_moss_paint_nothing():
    panda = dict(kind="real", group_1="bears", animal_1="red_panda", speaks_coat="yes"); judged, rounds = told("a red panda", colour_coat=Q.BY_NAME, **panda)
    assert Q.BY_NAME in rounds[2][1]["colour_coat"]["options"] and not any(o["do"] == "paint" for o in compile(judged)["genome"]["built"]) and Q.BY_NAME not in told("a red thing", kind="idea", speaks_coat="yes")[1][2][1]["colour_coat"]["options"]
    bear = dict(kind="real", group_1="bears", animal_1="brown_bear", speaks_coat="yes", made_coat={"moss": 1.0}); painted = lambda **c: [o["value"] for o in compile(told("a bear covered in moss", **bear, **c)[0])["genome"]["built"] if o["do"] == "paint"]
    assert not painted(colour_coat={"emerald": .7, Q.UNSAID: .2}) and painted(colour_coat={"emerald": .97, Q.UNSAID: .03}) == ["emerald"]


def test_who_would_not_be_seen_chooses_first():
    """A cat crossed with a shark: both are known by the head. The shark has nearly everything else, so the cat gets it."""
    mix = dict(kind="mixture", group_1="cats", group_2="fish", animal_1="domestic_cat", animal_2="great_white_shark", stands=list(L.ways("stands"))[0], whose_head="great_white_shark", whose_body="great_white_shark", whose_tail="great_white_shark", whose_coat="great_white_shark", whose_legs="without")
    g = compile(told("a cat crossed with a shark", **mix, known_1={"head": .45, "ears": .37}, known_2={"head": .62, "tail": .32})[0])["genome"]; assert g["owner_head"] == "domestic_cat" and g["owner_torso"] == "great_white_shark"


def test_an_eye_the_words_name_does_not_replace_the_head():
    bat = dict(kind="real", group_1="bats", animal_1="large_flying_fox", speaks_eyes="yes", kind_eyes="one_great_eye"); built = lambda says: {o["do"]: o["id"] for o in compile(told("a purple bat with one huge eye", **bat, speaks_head=says, kind_head="hooded_eye")[0])["genome"]["built"]}
    assert "head" not in built({"yes": .72, Q.UNSAID: .28}) and built("yes")["head"] == "kind_head"


def test_a_character_is_built_from_the_library_and_a_person_or_an_animal_stays_one():
    """The last bouncer at the end of the universe was an ordinary man in a black shirt."""
    role = dict(kind="role", meant="yes", group_1="people"); judged, rounds = told("the last bouncer at the end of the universe", **role)
    assert Q.kind_of(judged) == Q.ROLE and "design" in rounds[5][1] and set(rounds[4][1]["dressed"]["options"]) == {Q.YES, Q.NO} and "garment" in rounds[4][1]
    assert Q.kind_of(told("a man", kind="real", meant="yes", group_1="people", upto=1)[0]) == Q.REAL
    bee = told("a retired bee", kind="role", meant="yes", group_1="insects")[0]; row = rows(bee)[0]; assert Q.kind_of(bee) == Q.REAL and row["rule"]["name"] == "still_animal" and row["source"] == "code"
    unsure = Q.add(Q.begin("a landlord from the bottom of the ocean"), Q.ask(1, Q.begin("a landlord from the bottom of the ocean"))[1], {"kind": {"probabilities": {"role": 1}}, "group_1": {"probabilities": {"soft_sea": 1}}, "meant": {"noul": .52}}); assert Q.kind_of(unsure) == Q.ROLE


def test_a_colour_in_the_name_of_an_animal_counts_when_the_one_that_is_built_has_not_got_it():
    """The red wolf stayed grey: Jev knows its name, and the wolf that is built is the grey one. Which words a colour is called by stands in library/colours.json."""
    say = lambda animal, group, colour: compile(told("words", kind="real", meant="yes", group_1=group, animal_1=animal, speaks_coat="yes", colour_coat=Q.BY_NAME, named_colour=colour)[0]); paint = lambda made: [o["value"] for o in made["genome"]["built"] if o["do"] == "paint"]
    wolf = say("grey_wolf", "dogs", "crimson"); row = {r["id"]: r for r in wolf["rows"]}["colour_coat"]; assert paint(wolf) == ["crimson"] and row["rule"]["name"] == "other_animal" and row["source"] == "code"
    assert not paint(say("red_fox", "dogs", "crimson")) and not paint(say("grey_wolf", "dogs", "gray")) and not paint(say("brown_bear", "bears", "brown")) and not paint(say("red_panda", "bears", "crimson"))


def test_a_pattern_the_words_name_is_put_on_an_animal_known_by_its_colour():
    fox = dict(kind="real", meant="yes", group_1="dogs", animal_1="red_fox", speaks_coat="yes", colour_coat=Q.BY_NAME, named_colour="crimson"); drawn = lambda **says: [o for o in compile(told("a red fox", **fox, **says)[0])["genome"]["built"] if o["do"] == "pattern"]
    assert drawn(pattern_coat="spots", pattern_colour="emerald")[0]["color"] == "emerald" and not drawn()


def test_front_legs_become_arms_when_an_animal_stands_up():
    from backend.phenotype import build
    tiger = dict(kind="real", meant="yes", group_1="cats", animal_1="tiger", stance="Upright on two legs"); made = compile(told("a tiger standing upright", **tiger)[0]); plan = build(made["genome"], made["decisions"])["plan"]
    assert plan["trunk"]["part"].startswith("bust_") and [l["role"] for l in plan["limbs"]].count("leg") == 1 and plan["trunk"].get("arms")


def test_legs_that_the_words_name_are_not_dressed_away():
    from backend import library as L
    from backend.questions import garment
    offered = lambda said: set(garment(3, True, {"description": "x", "answers": {"speaks_legs": {said: 1}}, "asked": {"speaks_legs": {"options": {}, "level": 1}}}, L.load())["outfit"]["options"])
    assert offered("yes") & {"robe", "gown", "long_coat"} == set() and "vest" in offered("yes") and "tee" in offered("yes")
    assert {"robe", "gown", "long_coat", "tee"} <= offered("unsaid") and "vest" not in offered("unsaid")
