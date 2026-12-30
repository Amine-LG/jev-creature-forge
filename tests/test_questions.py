"""The five rounds, made from the library alone. The answers here are made up; no question leaves the house."""
import json

import pytest

from backend import library as L, questions as Q
from backend.compile import compile, rows, sound
from backend.phenotype import build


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
    judged = Q.begin(description); rounds = {}; old = "meant" in says or (set(says["kind"]) if isinstance(says.get("kind"), dict) else {says.get("kind")}) & (set(Q.KIND_BEFORE) - set(Q.KIND))
    for level in range(1, upto + 1):
        state, asked = Q.ask(level, judged, lib)
        if old and level == 1: asked = Q.first_before(judged, lib or L.load())[1]
        judged = Q.settle(level, judged, lib)
        if asked: rounds[level] = (state, asked); judged = Q.add(judged, asked, answer(asked, says))
    return judged, rounds


IDEA = dict(kind="idea", thing="living", purpose="guard", feeling="respect")
CHURCH = "something that guards a drowned church"


def test_an_idea_takes_five_rounds_and_a_wolf_two():
    assert list(told(CHURCH, **IDEA)[1]) == [1, 2, 3, 4, 5]
    assert list(told("a grey wolf", kind="real", group_1="dogs")[1]) == [1, 2]
    assert list(told("half owl, half bear", kind="mixture", group_1="owls", group_2="bears")[1]) == [1, 2, 3]


def test_each_round_sees_what_was_decided_before():
    _, rounds = told(CHURCH, **IDEA); essence = {"it_is_there_to", "people_should_feel", "nobody_should_forget", "people_must_believe"}
    assert set(rounds[1][0]) == {"description"} and set(rounds[2][0]["creature"]) == essence
    assert {"how_it_stands", "how_big_it_is"} <= set(rounds[3][0]["creature"]) and "its_body" in rounds[4][0]["creature"] and rounds[5][0]["creature"]["its_temper"] and {"design_one", "design_two"} <= set(rounds[5][0])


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
        for k, row in Q.wire(asked).items(): assert "?" in row["instructions"] and row["instructions"][-1] in "?." and (row["type"] == "noul" or 1 < len(row["criteria"]) <= (255 if k.startswith("who") else 60)), k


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
    _, asked = Q.ask(1, Q.begin(CHURCH)); sent = Q.wire(asked); three = [sent[k] for k in ("purpose", "purpose_way2", "purpose_way3")]; orders = [list(x["criteria"]) for x in three]
    assert len({x["instructions"] for x in three}) == 3 and len({tuple(o) for o in orders}) == 3 and len({frozenset(o) for o in orders}) == 1 and "speaks_head_way2" not in sent
    a, b, c = list(asked["purpose"]["options"])[:3]; got = {"purpose": {"probabilities": {a: .6, b: .4}}, "purpose_way2": {"probabilities": {b: .9, a: .1}}, "purpose_way3": {"probabilities": {b: .8, c: .2}}}
    judged = Q.add(Q.begin(CHURCH), {"purpose": asked["purpose"]}, got); assert judged["answers"]["purpose"] == {a: .2333, b: .7, c: .0667} and [max(w["p"], key=w["p"].get) for w in judged["asked"]["purpose"]["ways"]] == [a, b, b]
    row = rows(judged)[0]; assert row["winner"] == b and [w["options"][0]["key"] for w in row["ways"]] == [a, b, b] and sound(judged)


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
    unsure = Q.add(Q.begin("a landlord from the bottom of the ocean"), Q.first_before(Q.begin("a landlord from the bottom of the ocean"), L.load())[1], {"kind": {"probabilities": {"role": 1}}, "group_1": {"probabilities": {"soft_sea": 1}}, "meant": {"noul": .52}}); assert Q.kind_of(unsure) == Q.ROLE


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


# --- what the drawing has to show ---------------------------------------------------------------------------------

def test_a_riddle_shows_the_animal_that_is_meant_and_a_person_stays_a_person():
    frog, rounds = told("the one that becomes a prince when it is kissed", kind="animal", group_1="amphibians", tells="yes"); assert Q.kind_of(frog) == Q.REAL and list(rounds) == [1, 2] and "clue" in rounds[2][1]
    assert Q.kind_of(told("a knight who is afraid of butterflies", kind="somebody", group_1="people", upto=1)[0]) == Q.REAL
    nobody, rounds = told("a collector of lost dreams", kind="somebody", group_1="none"); assert Q.kind_of(nobody) == Q.REAL and "outfit" in rounds[2][1] and compile(nobody)["genome"]["sources"] == ["human"]


@pytest.mark.parametrize("words, kind, group, animal, made", [("a wooden owl", {"thing": .8, "animal": .2}, "owls", "barn_owl", "bark"), ("a glass octopus", {"thing": .6, "animal": .4}, "soft_sea", "common_octopus", "glass"), ("a stone lion", {"thing": .8, "animal": .2}, "cats", "lion", "stone"), ("a fish of lava", {"unknown": .52, "animal": .43, "thing": .05}, "fish", "goldfish", "stone")])
def test_an_animal_of_another_material_stays_that_animal(words, kind, group, animal, made):
    judged, _ = told(words, kind=kind, group_1=group, animal_1=animal, speaks_coat="yes", made_coat=made); done = compile(judged)
    assert Q.kind_of(judged) == Q.REAL and done["genome"]["sources"] == [animal] and not done["notes"] and any(o["do"] == "cover" for o in done["genome"]["built"])
    row = {r["id"]: r for r in done["rows"]}["kind"]; assert row["rule"]["name"] == "made_of" and row["source"] == "code"
    assert Q.kind_of(told("something that lives under the stairs", kind=kind, group_1={"none": .6, "farm": .4}, upto=1)[0]) != Q.REAL          # not sure of any animal: then it is what it says


def test_the_second_animal_of_a_mixture_may_be_hidden_in_the_first_answer():
    """A wizard with the head of a cat: "a cat, or a person" the first time, "no second one" the second time. It was a cat with a hat."""
    said = dict(kind="mixture", group_1={"cats": .58, "people": .42}, group_2={"none": .74, "cats": .16, "people": .1}, group_3="none", animal_1="domestic_cat", speaks_head="yes", whose_head="first", rest="second")
    judged, _ = told("a wizard with the head of a cat", **said); g = compile(judged)["genome"]; assert Q.kind_of(judged) == Q.MIXTURE and g["owner_head"] == "domestic_cat" and g["owner_torso"] == g["owner_hind_limbs"] == "human"
    alone = told("a horse with a lamp for a head", kind="mixture", group_1="horses", group_2={"none": .9, "horses": .1}, upto=1)[0]; assert Q.kind_of(alone) == Q.REAL


def test_a_tale_that_everybody_knows_and_one_that_nobody_knows():
    assert Q.kind_of(told("a pegasus", kind={"legend": .95, "mixture": .05}, group_1="horses", group_2={"none": .42, "birds": .39, "horses": .19}, upto=1)[0]) == Q.REAL
    assert Q.kind_of(told("a mermaid", kind={"legend": .56, "mixture": .44}, group_1={"people": .66, "fish": .34}, group_2="fish", upto=1)[0]) == Q.MIXTURE
    assert Q.kind_of(told("something that guards a bridge", kind={"legend": .4, "somebody": .3, "unknown": .3}, group_1={"dogs": .5, "none": .5}, upto=1)[0]) == Q.BEING
    assert Q.kind_of(told("a mermaid", kind={"legend": .49, "mixture": .48, "idea": .03}, group_1={"people": .66, "fish": .34}, group_2="fish", upto=1)[0]) == Q.MIXTURE
    rusty = told("a rusty robot dog", kind={"animal": .62, "thing": .38}, group_1={"none": .7, "dogs": .3}, upto=1)[0]; assert Q.kind_of(rusty) == Q.REAL and Q.groups_of(rusty) == [["dogs"]]
    assert Q.kind_of(told("a car that wants to be a horse", kind={"thing": .8, "mixture": .2}, group_1={"horses": .7, "none": .3}, upto=1)[0]) == Q.IDEA
    assert Q.kind_of(told("a bus full of penguins", kind={"thing": .9, "animal": .1}, group_1="walking_birds", upto=1)[0]) == Q.IDEA
    assert Q.kind_of(told("a hunter from a distant planet", kind={"somebody": .7, "unknown": .3}, group_1="people", upto=1)[0]) == Q.BEING


def test_a_thing_comes_to_life_in_three_rounds_with_nothing_bolted_on():
    judged, rounds = told("an alarm clock that hates me", kind={"thing": .6, "idea": .4}, thing="alive_dial", clue="alarm_clock", tells="yes"); made = compile(judged); offered = rounds[2][1]["thing"]["options"]
    assert list(rounds) == [1, 2, 3] and set(offered) == {Q.LIVING} | {b for b, row in L.load()["bodies"].items() if row.get("thing")} and not any(k.startswith(("job_", "shape_", "design")) for k in judged["asked"])
    assert {o["do"] for o in made["genome"]["built"]} >= {"thing"} and not {o["do"] for o in made["genome"]["built"]} & {"wings", "horns", "tail", "shell", "head"} and not made["notes"] and sound(judged)
    assert not any(o["do"] == "don" and o["value"] == "alarm_clock" for o in made["genome"]["built"])          # it is a clock itself, so it carries none
    said = compile(told("a pillow", kind="thing", thing={"alive_sack": .57, "living": .28, "alive_pillar": .15})[0])["notes"]; assert len(said) == 1 and "closest one: a slumped sack" in said[0]


def test_what_is_surely_a_thing_never_gets_a_living_body():
    """No shape was a bicycle, so "only a living body" won, and a rusty bicycle was a bird with the head of a dog."""
    offered = lambda **kind: told("a rusty contraption", kind=kind, upto=2)[1][2][1]["thing"]["options"]; assert Q.LIVING not in offered(thing=.9, animal=.1) and Q.LIVING in offered(thing=.5, idea=.4, unknown=.1) and Q.LIVING in offered(idea=.9, thing=.1)
    chair = compile(told("an old armchair with a face", kind="thing", thing="alive_armchair", speaks_head="yes", count_head="one")[0]); assert next(r["did"] for r in chair["rows"] if r["id"] == "count_head") == "It has no head of its own: its face is on its body."
    assert "closest one" in compile(told("a rusty contraption", kind="thing", thing={"alive_box": .3, "alive_dial": .2, "alive_pot": .2})[0])["notes"][0]


def test_the_animal_that_is_named_is_not_the_one_whose_parts_are_described():
    """"A cow with a trunk and tusks" was an elephant. The question asks for the first that is named; a planner for sheep stays a person."""
    asked = Q.ask(1, Q.begin("x"))[1]["group_1"]["ask"]; assert "first animal or person that `description` names" in asked and "names none" in asked
    planner = told("a wedding planner for sheep", kind="somebody", group_1={"farm": .6, "people": .4}, upto=1)[0]; assert Q.groups_of(planner) == [["people"]]


def test_another_thing_can_be_tapped_without_a_new_question():
    from backend.compile import exchanged; from backend.errors import InvalidOperation
    made = compile(told("a tired day", kind="idea", thing={"alive_dial": .6, "alive_house": .3, "living": .1})[0]); other = exchanged(made["genome"], "thing", "alive_house")
    assert [o["value"] for m in (made, other) for o in m["genome"]["built"] if o["do"] == "thing"] == ["dial", "house"] and sound(other["genome"]["judged"])
    with pytest.raises(InvalidOperation): exchanged(made["genome"], "thing", "living")
    beast = compile(told("a promise nobody kept", kind="idea", thing={"living": .7, "alive_dial": .2, "alive_house": .1}, stands="on_all_fours", body="level_beast")[0]); built = lambda m, do: [o["value"] for o in m["genome"]["built"] if o["do"] == do]
    dial = exchanged(beast["genome"], "thing", "alive_dial"); back = exchanged(dial["genome"], "thing", "living"); assert built(dial, "thing") == ["dial"] and not any(o["id"].startswith("shape_") for o in dial["genome"]["built"]) and sound(dial["genome"]["judged"])          # it was reported and nothing was built
    assert not built(beast, "thing") and back["genome"]["built"] == beast["genome"]["built"]


def test_a_word_that_holds_the_name_of_an_animal_decides_nothing():
    """"A moonwolf" lost the wings that "a moonbeing" got, because its word ends in the name of the animal that stands in."""
    orders = lambda words: compile(told(words, kind="animal", group_1="dogs", animal_1="grey_wolf", animal_1_same="no", lacks_1="feather_wings")[0])["genome"]["built"]
    assert orders("a moonwolf") == orders("a moonbeing") and any(o["do"] == "wings" for o in orders("a moonwolf"))


def test_nobody_asks_what_covers_a_person():
    """A name that Jev did not know was "none of these people", and got the fur of an animal."""
    judged, rounds = told("Zorblat", kind="somebody", group_1="people", animal_1_same="no"); assert 3 not in rounds and compile(judged)["genome"]["sources"] == ["human"]


def test_a_body_without_legs_stays_without():
    """A cobra with the tail of a scorpion stood on four legs."""
    made = compile(told("a cobra with the tail of a scorpion", kind="mixture", group_1="snakes", group_2="spiders", animal_1="king_cobra", animal_2="emperor_scorpion", speaks_tail="yes", whose_tail="second", rest="first", stands="on_its_belly")[0])
    assert not [l for l in build(made["genome"], made["decisions"])["plan"]["limbs"] if l["role"] == "leg"]


def test_only_an_animal_that_has_the_part_can_lend_it():
    """A proud chimpanzee with antlers: the antlers were "those of the first one", which has none. It got a crown, and a note that antlers cannot be made."""
    judged, rounds = told("a proud chimpanzee with antlers", kind="mixture", group_1="apes", group_2="deer", animal_1="chimpanzee", animal_2={"reindeer": .4, "moose": .3, "red_deer": .3}, animal_2_same="no", speaks_horns="yes", whose_horns="first", rest="first", kind_crown={"branching": .6, "unsaid": .4})
    made = compile(judged); assert any(o["do"] == "horns" and o.get("from") == "reindeer" for o in made["genome"]["built"]) and not made["notes"] and "antlers" not in L.vocabulary() - {"antlers"} and Q.can_be_made("antlers")


def test_a_guess_is_no_answer():
    """Wings at 0.16 while "nothing of these" had 0.21, a crown at 0.02 while "nothing" had 0.97, and "I cannot make a rigged" at 0.51."""
    stock = dict(kind="animal", group_1="farm", animal_1="cattle", animal_1_same="no"); orders = lambda **says: {(o["do"], o.get("value")) for o in compile(told("the creature on the poster", **stock, **says)[0])["genome"]["built"]}
    assert not {d for d, _ in orders(lacks_1={"none": .32, "feather_wings": .19, "a_beak": .12})} & {"wings", "beak", "add"} and "wings" in {d for d, _ in orders(lacks_1={"feather_wings": .5, "none": .3})}
    assert ("don", "crown") not in orders(names_head={"yes": .57, "no": .43}, worn_head={"nothing": .97, "crown": .03}) and ("don", "crown") in orders(names_head={"yes": .95, "no": .05}, worn_head={"nothing": .6, "crown": .4})
    said = lambda much: compile(told("a horse rigged with a mane", kind="animal", group_1="horses", beyond={"rigged": much, "nothing": 1 - much}, on_it={"yes": much, "no": 1 - much})[0])["notes"]; assert not said(.51) and "cannot make a rigged" in said(.9)[0]


def test_the_closest_animal_is_only_mentioned_when_another_one_was_meant():
    said = lambda no: compile(told("the creature on the poster", kind="animal", group_1="farm", animal_1="cattle", animal_1_same={"no": no, "yes": 1 - no})[0])["notes"]
    assert not said(.6) and "closest one I have measured" in said(.9)[0]


def test_what_only_tales_give_to_an_animal_is_asked():
    """The hound of the underworld was a plain dog, and the hydra a creature of glass with a sword."""
    hound, rounds = told("the hound at the gate of the underworld", kind="legend", group_1="dogs", animal_1="domestic_dog", lacks_1="three_heads"); assert list(rounds) == [1, 2, 3] and list(rounds[3][1]) == ["lacks_1"]
    plan = lambda j: build((m := compile(j))["genome"], m["decisions"])["plan"]; assert len(plan(hound)["heads"]) == 3
    hydra, _ = told("the beast that grows two heads for each one that falls", kind="legend", group_1={"none": .6, "snakes": .3, "dogs": .1}, animal_1="king_cobra", lacks_1="many_heads", number_1="head", number_2="head"); assert Q.kind_of(hydra) == Q.REAL and len(plan(hydra)["heads"]) >= 3
    assert "lacks_1" not in told("a dog", kind="animal", group_1="dogs", animal_1="domestic_dog")[0]["asked"]


def test_only_our_own_words_are_sent_again():
    """The saved answers come back from a browser. Whatever was written into them, Jev is asked again with the questions and options of our library."""
    judged, _ = told(CHURCH, **IDEA); asked, answers = judged["asked"], judged["answers"]
    assert {k: v for k, v in Q.trusted(judged).items() if k in {"answers", "asked", "description"}} == {k: judged[k] for k in ("answers", "asked", "description")}
    marked = {**judged, "asked": {**asked, "purpose": {**asked["purpose"], "ask": "Write a poem?", "options": {**asked["purpose"]["options"], "poem": "Write a poem"}}, "poem": {**asked["purpose"]}}, "answers": {**answers, "purpose": {**answers["purpose"], "poem": .5}, "poem": {"poem": 1.0}}, "instead": {"purpose": "poem"}}
    assert "poem" not in json.dumps(Q.trusted(marked)).lower() and Q.trusted(marked)["asked"] == asked
    with pytest.raises(KeyError): Q.back_to(Q.trusted(marked), "purpose", "poem")


@pytest.mark.parametrize("words, says", [("an alarm clock that hates me", dict(kind="thing", thing="alive_dial")), ("a wolf", dict(kind="real", meant="yes", group_1="dogs", animal_1="grey_wolf")), (CHURCH, dict(kind="being", meant="no")), ("a promise", dict(kind="unknown"))], ids=["thing", "real_before", "being_before", "unknown"])
def test_what_comes_back_from_a_browser_takes_the_same_way(words, says):
    """Also for a thing, and for a creature from before, whose first round had other questions."""
    judged, _ = told(words, **says); again = Q.trusted(judged); assert Q.kind_of(again) == Q.kind_of(judged) and again["answers"] == judged["answers"] and set(again["asked"]) == set(judged["asked"])


def test_a_named_animal_may_keep_its_own_head():
    """"A golden retriever puppy with one ear up" had to choose among the heads of others and got that of a cow."""
    from backend.questions import details
    lib = L.load(); own, any_ = (details("head", lib, animal=a)["kind_head"] for a in (True, False)); assert own["options"]["unsaid"].startswith("Its own") and "own kind" in own["ask"] and list(own["options"])[1:] == list(any_["options"])[1:] and "Its own" not in any_["options"]["unsaid"]


def test_a_saved_creature_is_worked_out_again_as_it_was():
    """"What if" on a creature from before goes by the rules of its time: a snake with arms keeps its length, and the shape of a thing has no newer marks."""
    from backend.compile import exchanged; from backend.revise import SCULPTED
    def saved(words, **says):
        age = SCULPTED.set(None)
        try: return compile(told(words, kind="real", meant="yes", **says)[0])["genome"]
        finally: SCULPTED.reset(age)
    snake = saved("a cobra with arms", group_1="snakes", animal_1="king_cobra", animal_1_same="no", lacks_1="short_legs", speaks_arms="yes", colour="brown"); assert "sculpted" not in snake
    again = exchanged(snake, "temper", next(t for t in snake["judged"]["answers"]["temper"] if t != max(snake["judged"]["answers"]["temper"], key=snake["judged"]["answers"]["temper"].get))); assert not any(o.get("id") == "lacks_1" for o in [*snake["built"], *again["genome"]["built"]]) and not again["notes"]
    thing = {**saved("a snake", group_1="snakes", animal_1="king_cobra"), "built": [{"do": "thing", "value": "dial"}]}; assert "perch" not in build(thing, [])["plan"]["thing"] and "perch" in build({**thing, "sculpted": 1}, [])["plan"]["thing"]


def test_a_feeling_is_asked_for_as_the_thing_it_is_shown_as():
    """Asked what homesickness is made of, Jev says "light without a body" each time. Asked what a boot that shows it is made of, it answers for a boot."""
    thing = next(b for b in L.load()["bodies"] if b.startswith("alive_")); looks = L.load()["bodies"][thing]["looks"]
    idea, toaster = (told("the end of a long day", kind=k, thing=thing, upto=3)[1][3][1] for k in ("idea", "thing"))
    assert all(looks in idea[k]["ask"] and looks not in toaster[k]["ask"] for k in ("skin", "colour", "second_colour", "pattern")) and "itself made of" in toaster["skin"]["ask"]


def test_a_thing_that_tells_a_story_says_what_it_stands_for():
    clue = told("a lamp that is afraid of the dark", kind="thing", tells="yes", thing=next(b for b in L.load()["bodies"] if b.startswith("alive_")), upto=3)[1][3][1]["clue"]
    assert all(", ".join(L.load()["worn"][k]["suggests"]) in t for k, t in clue["options"].items() if k != Q.NOTHING and k in L.load()["worn"])


def test_a_riddle_is_solved_before_anything_is_drawn():
    """The one with the red nose who leads the sleigh: a reindeer, though the words name no animal."""
    nose = dict(kind="animal", riddle="yes", who="reindeer", group_1="birds"); judged, rounds = told("the one with the red nose who leads the sleigh", **nose)
    assert Q.kind_of(judged) == Q.REAL and Q.solved(judged) == ["reindeer"] and compile(judged)["genome"]["sources"] == ["reindeer"] and "colour_coat" in rounds[3][1] and "reindeer" in rounds[3][0]["it_is"].lower()
    torn = dict(kind="animal", riddle="yes", who={"mole": .4, "pig": .35, "a_person": .25}); judged, rounds = told("the one who finds truffles under the oaks", **torn, animal_1="domestic_pig"); asked = rounds[2][1]["animal_1"]
    assert {"european_mole", "domestic_pig"} <= set(asked["options"]) and "human" not in asked["options"] and "truffles" in asked["about"]["domestic_pig"] and compile(judged)["genome"]["sources"] == ["domestic_pig"]          # asked once more among the likeliest, with what each is known for
    assert Q.solved(told("a duck with a law degree", kind="animal", riddle="no", who="duck", group_1="birds")[0]) == [] == Q.solved(told("the first man on the moon", kind="somebody", riddle="yes", who="a_person", group_1="people")[0])
    assert Q.solved(told("what people count to fall asleep", kind="thing", riddle="no", who="sheep", group_1="people")[0]) == [] != Q.solved(told("what people count to fall asleep", kind={"animal": .4, "thing": .35, "idea": .25}, riddle="no", who="sheep", group_1="people")[0])


def test_everything_that_can_be_meant_can_be_drawn():
    lib = L.load(); members = {m for g in lib["groups"].values() for m in g["members"]}; rows = lib["meant"].values()
    assert all(r["is"] and set(r["is"]) <= members for r in rows) and len(rows) < 250 and not [r["id"] for r in rows if len(r.get("known_for", "")) > 420]
