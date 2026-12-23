"""The five rounds, made from the library alone. The answers here are made up; no question leaves the house."""
import json

import pytest

from backend import library as L, questions as Q
from backend.compile import compile, rows


def answer(asked, says):
    """What Jev would send back: the option a test wants, else a quiet one, else the first."""
    out = {}
    for k, row in asked.items():
        if isinstance(says.get(k), dict): out[k] = {"probabilities": says[k]}; continue
        options = list(row["options"]); want = says.get(k); quiet = [o for o in (Q.UNSAID, Q.NONE) if o in options]
        if set(options) == {Q.YES, Q.NO}: out[k] = {"noul": .9 if (want or Q.YES) == Q.YES else .1}; continue
        pick = want if want in options else quiet[0] if quiet else options[0]; rest = .1 / max(1, len(options) - 1)
        out[k] = {"choice": pick, "probabilities": {o: .9 if o == pick else rest for o in options}}
    return out


def told(description, lib=None, upto=5, **says):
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
    assert {"how_it_stands", "how_it_moves", "how_it_notices_the_world"} <= set(rounds[3][0]["creature"]) and "its_body" in rounds[4][0]["creature"] and rounds[5][0]["creature"]["its_skin"]


def test_only_bodies_that_stand_the_chosen_way_are_offered():
    way = list(L.ways("stands"))[-1]; judged, rounds = told(CHURCH, **IDEA, stands=way); offered = rounds[3][1]["body"]["options"]
    assert offered == L.bodies({way}) and 1 < len(offered) < len(L.bodies())


def test_the_shape_is_asked_with_the_job_that_was_chosen():
    job = next(iter(L.jobs("back"))); _, rounds = told(CHURCH, **IDEA, job_back=job); row = rounds[4][1]["shape_back"]
    assert job in row["ask"] and all(k in {L.OWN} or job in L.load()["backs"][k]["good_for"] for k in row["options"])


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


def test_the_second_look_offers_the_present_shape_among_others_without_saying_which():
    """Also shapes that were not on offer before, because they do another job. All of them come from the library."""
    judged, rounds = told(CHURCH, **IDEA); state, asked = rounds[5]; lib = L.load(); again = {k[6:]: q for k, q in asked.items() if k.startswith("again_")}; assert again and set(again) <= {r for r, row in lib["regions"].items() if row.get("main")}
    for r, q in again.items():
        now = Q.won(judged, f"shape_{r}"); assert now in q["options"] and 2 <= len(q["options"]) <= 6 and set(q["options"]) - {now} and q["options"][now] not in json.dumps(state) and q["options"][now] not in q["ask"]
    assert any(set(q["options"]) - set(judged["asked"][f"shape_{r}"]["options"]) for r, q in again.items())


def test_an_invented_being_takes_nothing_from_an_animal_that_is_not_meant():
    """An alien that speaks by changing its colours: an octopus came to mind at .53, and it was not one."""
    judged, rounds = told("an alien that speaks by changing its colours", kind="being", group_1={"soft_sea": .53, "none": .45}); assert "animal_1" not in rounds[2][1] and "animal_1" not in judged["asked"]
    judged, _ = told("an alien", kind="being", group_1="soft_sea", animal_1="common_octopus", animal_1_same="no", speaks_arms="yes", whose_arms="first"); done = compile(judged); assert not done["notes"] and "common_octopus" not in json.dumps(done["genome"].get("built"))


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
