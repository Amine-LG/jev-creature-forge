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
    assert {"how_it_stands", "how_it_moves", "how_it_notices_the_world"} <= set(rounds[3][0]["creature"]) and "its_body" in rounds[4][0]["creature"] and rounds[5][0]["creature"]["its_parts"]


def test_only_bodies_that_stand_the_chosen_way_are_offered():
    way = list(L.ways("stands"))[-1]; judged, rounds = told(CHURCH, **IDEA, stands=way); offered = rounds[3][1]["body"]["options"]
    assert offered == L.bodies({way}) and 1 < len(offered) < len(L.bodies())


def test_the_shape_is_asked_with_the_job_that_was_chosen():
    job = next(iter(L.jobs("back"))); _, rounds = told(CHURCH, **IDEA, job_back=job); row = rounds[4][1]["shape_back"]
    assert job in row["ask"] and all(k in {L.OWN} or job in L.load()["backs"][k]["good_for"] for k in row["options"])


def test_a_part_without_a_job_is_not_asked_about_again():
    judged, rounds = told(CHURCH, **IDEA, job_back=L.WITHOUT); assert "shape_back" not in rounds[4][1] and "fits_back" not in rounds[5][1]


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
    mix = dict(kind="mixture", group_1="people", group_2="birds", animal_2="grey_heron", whose_head="human", whose_legs="human", whose_body="human", stands="Upright on two legs")
    made = compile(told("a man crossed with a heron", **mix, known_1="arms", known_2="head")[0]); g = made["genome"]; assert g["owner_head"] == "grey_heron" and g["owner_front_limbs"] == g["owner_torso"] == "human"
    row = {r["id"]: r for r in made["rows"]}; assert row["whose_head"]["source"] == "code" and row["whose_head"]["rule"]["was"] == "human"
    both = {"known_1": {"head": .6, "body": .4}, "known_2": {"head": .8, "legs": .2}}; g = compile(told("a man crossed with a heron", **mix, **both)[0])["genome"]; assert g["owner_head"] == "grey_heron" and g["owner_torso"] == "human"
    said = dict(speaks_head="yes", whose_head="first"); judged = told("a heron with the head of a man", kind="mixture", group_1="people", group_2="birds", animal_2="grey_heron", known_2="head", **said)[0]; assert compile(judged)["genome"]["owner_head"] == "human"


def test_another_early_answer_starts_the_later_rounds_again():
    judged, _ = told(CHURCH, **IDEA); again, last = Q.back_to(judged, "purpose", "comfort")
    assert last == 1 and {row["level"] for row in again["asked"].values()} == {1} and Q.won(again, "purpose") == "comfort"
    state, _ = Q.ask(2, again); assert state["creature"]["it_is_there_to"] == L.load()["purposes"]["comfort"]["looks"]
    with pytest.raises(KeyError): Q.back_to(judged, "purpose", "no such purpose")
