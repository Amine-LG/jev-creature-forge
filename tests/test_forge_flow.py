"""Who decides about a new creature: Jev, and nobody else. The answers here are authored, not Jev's."""
import json
from pathlib import Path

import pytest

from backend import forge, library as L
from backend.compile import compile as compile_
from backend.crosses import extras, family
from backend.phenotype import build
from backend.revise import LEGS, TAIL, donor, facts as forged_facts, there
from backend.special import can_lend
from backend.species import library
from jev_stub import Jev, collect, forged, jev, parts  # noqa: F401  (fixture)

GROUP = {m: g for g, row in L.load()["groups"].items() for m in row["members"]}; LEVEL, UPRIGHT = list(L.ways("stands"))[:2]


def real(animal: str) -> dict: return dict(kind="somebody" if GROUP[animal] == "people" else "animal", group_1=GROUP[animal], animal_1=animal)


def mixture(one: str, two: str, **says) -> dict: return {**dict(kind="mixture", group_1=GROUP[one], group_2=GROUP[two], animal_1=one, animal_2=two, stands=LEVEL), **says}


def test_without_a_key_nothing_is_forged(monkeypatch):
    monkeypatch.setattr(forge, "get_api_key", lambda: "")
    with pytest.raises(RuntimeError, match="key"): collect(forge.generate("a grey wolf"))


@pytest.mark.parametrize("words", ["a red dragon with a horn and a blue tail", "a wolf crossed with an owl", "a giant glass deer in a red shirt"])
def test_words_alone_decide_nothing(jev, words, monkeypatch):
    """The same quiet answers give the same creature, whatever stands in the sentence: no code reads it. Only a person's own number is made from the letters, so that two people are not twins."""
    from backend import people
    monkeypatch.setattr(people, "number_of", lambda words: 7)
    want, got = forged("nothing in particular", kind="unknown"), forged(words, kind="unknown"); bare = lambda d: {k: v for k, v in d["genome"].items() if k not in {"card", "judged"}}
    assert bare(got) == bare(want) and got["phenotype"]["plan"] == want["phenotype"]["plan"]


def test_the_answers_of_another_creature_make_another_creature(jev):
    mine = forged("a grey wolf", **real("grey_wolf")); other = forged("a grey wolf", **real("common_octopus"), dance="robot", habitat="water"); ph = other["phenotype"]
    assert mine["genome"]["sources"] == ["grey_wolf"] and other["genome"]["sources"] == ["common_octopus"] and mine["phenotype"]["plan"] != ph["plan"] and ph["habitat"] == "water" and ph["manner"]["dance"] == "robot"


def test_the_page_gets_each_round_as_it_is_answered(jev):
    Jev.says = dict(kind="idea", thing="living", purpose="guard"); events = collect(forge.generate("a promise nobody kept")); rounds = [e for e in events if e["type"] == "decisions"]; done = events[-1]
    assert [e["level"] for e in rounds] == [1, 2, 3, 4, 5] == [t["level"] for t in done["tree"]] and all(e["title"] and e["items"] for e in rounds) and len(done["raw"]) == len(Jev.calls) == 5
    for row in (r for t in done["tree"] for r in t["items"] if r["options"]): assert row["winner"] and row["ask"].endswith("?") and row["source"] in {"jev", "words", "tap", "code"}


def test_asking_again_from_an_early_answer_keeps_what_came_before(jev):
    from backend.questions import back_to
    first = forged("a promise nobody kept", kind="idea", thing="living", purpose="guard"); judged, last = back_to(first["genome"]["judged"], "purpose", "comfort")
    again = collect(forge.generate(judged["description"], judged, last)); assert len(Jev.calls) == 4 and [e["level"] for e in again if e["type"] == "decisions"] == [1, 2, 3, 4, 5]
    row = next(r for r in again[-1]["tree"][0]["items"] if r["id"] == "purpose"); assert row["winner"] == "comfort" and row["source"] == "tap"


def test_where_nothing_fits_the_closest_is_built_and_said(jev):
    assert "closest one" in forged("a quokka", **real("red_kangaroo"), animal_1_same=.1)["note"] and "None of my places" in forged("a promise", kind="idea", thing="living", habitat_fits=.1)["note"] and forged("a wolf", **real("grey_wolf"))["note"] is None


SAVED = Path(__file__).parent / "fixtures" / "judged"


def saved(name: str) -> tuple[dict, dict, dict]:
    """A creature from answers Jev really gave."""
    made = compile_(json.loads((SAVED / f"{name}.json").read_text())); return made["genome"], build(made["genome"], made["decisions"]), {r["id"]: r for r in made["rows"]}


def test_borrowed_claws_leave_the_legs_alone():
    """Jev said: the legs of the fox, 98 %. The claws are the lobster's, and they are its arms."""
    genome, ph, rows = saved("fox_with_claws"); legs = [l for l in ph["plan"]["limbs"] if l["role"] == "leg"]
    assert genome["owner_hind_limbs"] == "red_fox" and len(legs) == 2 and there(ph, "arms") and rows["speaks_feet"]["rule"]["name"] == "with_legs" and rows["speaks_feet"]["source"] == "code"


def test_what_an_animal_is_known_by_never_beats_a_surer_answer():
    genome, _, rows = saved("man_and_heron")
    assert genome["owner_hind_limbs"] == "grey_heron" and rows["known_1"]["source"] == "jev" and "moved nothing" in rows["known_1"]["did"] and rows["whose_legs"]["source"] == "jev"


def test_every_animal_of_a_mixture_keeps_at_least_one_part():
    """Each question about whose part it is stands alone, so the peacock won them all. What people know a jellyfish by, its body, stays its own."""
    genome, ph, rows = saved("jellyfish_and_peacock")
    assert genome["owner_torso"] == "moon_jellyfish" and genome["owner_head"] == genome["owner_tail"] == "indian_peafowl" and rows["known_1"]["rule"]["name"] == "one_part" and not [l for l in ph["plan"]["limbs"] if l["role"] == "leg"]


def test_an_animal_that_lends_one_part_leaves_the_rest_alone():
    genome, ph, rows = saved("seal_with_antlers"); plain = build({**forged_facts("harbour_seal"), "sculpted": genome.get("sculpted")}, [])
    assert genome["owner_torso"] == "harbour_seal" == genome["owner_hind_limbs"] and there(ph, "horns") and ph["plan"]["trunk"]["part"] == plain["plan"]["trunk"]["part"] and [l["part"] for l in ph["plan"]["limbs"]] == [l["part"] for l in plain["plan"]["limbs"]]
    assert not [k for k in rows if k.startswith("known_")] and "Not needed" in rows["stands"]["did"]


@pytest.mark.parametrize("name, main, ink", [("ladybird", "crimson", "black"), ("clownfish", "orange", "white")])
def test_a_stand_in_gets_the_looks_of_the_animal_that_was_meant(name, main, ink):
    """Neither was ever measured. Jev knows what they look like, and the parts are there."""
    genome, ph, rows = saved(name); orders = {(o["do"], o.get("part")): o for o in genome["built"]}
    assert orders["paint", "coat"]["value"] == main and next(o for o in genome["built"] if o["do"] == "pattern")["color"] == ink and rows["colour"]["source"] == "jev" and rows["animal_1_same"]["winner"] == "no"


def test_hooves_do_not_make_a_centaur_of_a_man():
    """The man has the whole body but for his legs: then how it stands is Jev's to say, upright on two."""
    genome, ph, rows = saved("goat_man"); assert len([l for l in ph["plan"]["limbs"] if l["role"] == "leg"]) == 1 and genome["owner_hind_limbs"] == "domestic_goat" and "put together" in rows["stands"]["did"]


def test_whose_hooves_it_has_also_says_whose_legs(jev):
    asked = lambda **says: forged("someone", **mixture("human", "domestic_goat", **says))["genome"]["judged"]["asked"]
    assert "whose_legs" in asked() and "whose_legs" not in asked(speaks_feet="yes", whose_feet="second")


@pytest.mark.parametrize("says", [dict(kind="idea"), dict(kind="unknown"), real("king_cobra"), mixture("human", "grey_heron")], ids=["idea", "being", "real", "mixture"])
def test_a_new_creature_can_be_opened_tapped_and_changed(jev, says):
    """The server takes back what it gave, its questions are short, and every row reads like a sentence."""
    from backend.app import GenomeBody
    done = forged("something new", **says); GenomeBody(genome=done["genome"], history=done["decisions"])
    for q in done["genome"]["judged"]["asked"].values(): assert len(q["ask"]) < 800 and "top of its head of" not in q["ask"], q["ask"]
    for row in (r for t in done["tree"] for r in t["items"]): assert ". ." not in row["did"] and ".." not in row["did"], row


@pytest.mark.parametrize("way", list(L.ways("stands")))
def test_no_job_is_asked_for_a_part_that_no_body_on_offer_has(jev, way):
    judged = forged("something new", kind="unknown", stands=way)["genome"]["judged"]; lib = L.load(); could = {x for b in judged["asked"]["body"]["options"] for x in lib["bodies"][b]["has"]}
    assert {k[4:] for k in judged["asked"] if k.startswith("job_")} <= could


@pytest.mark.parametrize("animal", sorted(library()))
def test_every_animal_jev_can_name_is_built(jev, animal):
    """And whatever the server hands out it takes back: an edit always sends the whole genome."""
    from backend.app import GenomeBody
    done = forged("an animal", **real(animal)); ph = done["phenotype"]; legs = {"none": 0, "two": 1, "four": 2, "six": 3, "eight": 4, "ten": 5, "many": 15}[done["genome"]["leg_count"]]; legs = {"california_sea_lion": 2, "harbour_seal": 1, "walrus": 1, "green_sea_turtle": 0, "ruby_throated_hummingbird": 0, "western_gorilla": 2, **dict.fromkeys(("chimpanzee", "bornean_orangutan", "rhesus_macaque", "mandrill", "lar_gibbon", "ring_tailed_lemur", "tasmanian_devil"), 2)}.get(animal, legs)          # apes walk on their knuckles, and a lemur and a devil on four paws. Flippers: a seal props itself up on them and has no legs, a turtle rows with them; a hummingbird in the air has drawn its legs in
    assert done["genome"]["sources"] == [animal] and ph["plan"]["trunk"]["part"] and len([l for l in ph["plan"]["limbs"] if l["role"] == "leg"]) in {legs, legs - 1 if legs == 3 else legs} and GenomeBody(genome=done["genome"], history=done["decisions"])      # the front pair of a mantis grasps


HALVES = {"domestic_goat": UPRIGHT, "horse": LEVEL, "atlantic_salmon": None, "king_cobra": None, "goliath_birdeater": None, "common_frog": UPRIGHT, "common_octopus": None}


@pytest.mark.parametrize("who", ["human", "woman"])
@pytest.mark.parametrize("skin", ["person", "animal"])
@pytest.mark.parametrize("half", HALVES)
def test_a_person_is_always_covered(jev, half, skin, who):
    """Nobody mentions clothes: a person's chest is covered all the same."""
    says = mixture(who, half, whose_head=who, whose_body=who, whose_arms=who, whose_legs=half, whose_coat=who if skin == "person" else half, known_1="arms", known_2="legs" if "legs" in can_lend(half) else "coat")
    says["stands"] = HALVES[half] or next(w for b in L.load()["bodies"].values() for w in b["stands"] if b["build"][0].get("from") in {half} or w == LEVEL); covered(forged("someone", **{k: v for k, v in says.items() if k != "whose_legs" or "legs" in can_lend(half)})["phenotype"])


@pytest.mark.parametrize("skin", list(L.load()["skins"]))
@pytest.mark.parametrize("body", ["person", "half_beast"])
def test_an_invented_person_is_covered(jev, body, skin): covered(forged("someone", kind="unknown", stands=L.load()["bodies"][body]["stands"][0], body=body, skin=skin)["phenotype"])


def covered(ph: dict) -> None:
    from backend.revise import person
    if not person(ph["plan"]): return                                       # the builder gave it no person's trunk
    assert ph.get("clothes"), ph["plan"]["trunk"]
    assert ph["clothes"]["kind"] in L.load()["garments"] and ph["clothes"]["color"]      # a layer of its own, drawn by static/forge3d/skin/garments.js


def test_animal_legs_start_slim_under_the_hips_of_a_person(jev):
    man = forged("a man", **{**real("human"), "age": "grown"}); edited = build({**man["genome"], "edits": [{"do": "legs", "from": "domestic_goat"}]}, man["decisions"])
    born = forged("a goat man", **mixture("human", "domestic_goat", stands=UPRIGHT, whose_head="human", whose_body="human", whose_arms="human", whose_legs="domestic_goat", known_1="arms", known_2="legs", age="grown"))["phenotype"]
    for ph in (edited, born): assert [(l["part"], l["under"], l["thick"], l["root"]) for l in ph["plan"]["limbs"] if l["role"] == "leg"] == [("hind_ungulate", True, .62, .35)]


FEATHERED = {"avian", "ratite", "penguin"}
LENDERS = ("indian_peafowl", "king_cobra", "nile_crocodile", "goliath_birdeater", "common_bottlenose_dolphin", "horse", "human", "monarch_butterfly", "red_deer", "african_elephant")


@pytest.mark.parametrize("part", ["tail", "head", "legs", "wings", "horns", "coat", "trunk"])
@pytest.mark.parametrize("who", LENDERS)
def test_a_part_the_words_borrow_arrives(jev, part, who):
    """An otter with the part of another animal: in that animal's shape, colours and covering."""
    if part not in can_lend(who): pytest.skip("this animal has no such part, so Jev is not offered it")
    otter = "eurasian_otter"; done = forged("an otter with a part of another animal", **mixture(otter, who, **{f"speaks_{part}": "yes", f"whose_{part}": "second"}, known_1="body", known_2=part)); ph, d, plan = done["phenotype"], donor(who), done["phenotype"]["plan"]
    if part == "tail": assert plan.get("tail") or ph["parts"].get("tail")
    if part == "legs": assert all(ph["coat"][r][:3] == d["coat"][r][:3] for r in LEGS) or done["genome"]["owner_hind_limbs"] == who
    if part == "wings": assert ph["parts"]["wings"]["kind"] == ("feathered" if family(who) in FEATHERED else "insect")
    if part == "horns" and family(who) == "insect": assert ph["parts"]["feelers"]["kind"] == d["parts"]["feelers"]["kind"]
    elif part == "horns": assert ph["parts"]["horns"]["kind"] == d["parts"]["horns"]["kind"] and extras(who) == "horns"
    if part == "head": assert done["genome"]["owner_head"] == who
    if part == "coat": assert ph["cover"] == d["cover"] and ph["coat"]["flank"][:3] == d["coat"]["flank"][:3]
    if part == "trunk": assert there(ph, "trunk")


def test_the_feet_and_the_ears_that_were_asked_for_are_put_on(jev):
    made = forged("a horse, but with duck feet", **mixture("horse", "mallard", speaks_feet="yes", whose_feet="second", whose_legs="horse", whose_head="horse", whose_body="horse", whose_coat="horse", age="grown"))["phenotype"]["plan"]
    assert made["trunk"]["part"] == "trunk_equine" and {l["part"] for l in made["limbs"]} == {"leg_web"}
    from backend.revise import SCULPTED, born, revise
    token = SCULPTED.set(1)
    try: assert revise(born("common_frog", None, None), [{"do": "ears", "from": "european_rabbit"}])["plan"]["heads"][0]["ears"]["kind"] == "long"
    finally: SCULPTED.reset(token)


def test_a_beak_a_snout_or_a_belly_comes_without_the_rest_of_its_owner(jev):
    kept = dict(whose_legs="horse", whose_body="horse", whose_coat="horse", age="grown")
    beaked = forged("a horse with the beak of a toucan", **mixture("horse", "toco_toucan", speaks_head="yes", speaks_beak="yes", whose_beak="second", whose_head={"second": .7, "first": .3}, **kept))["phenotype"]["plan"]["heads"][0]
    assert beaked["part"] == "head_equine" and beaked["beak"]["long"] > 1.5, "only the beak was asked for"
    snouted = forged("a horse with the snout of a pig", **mixture("horse", "domestic_pig", speaks_muzzle="yes", whose_muzzle="second", whose_head="horse", **kept))
    assert any(o["do"] == "muzzle" and o["from"] == "domestic_pig" for o in snouted["genome"]["built"]), "every animal has a snout to lend"
    from backend.revise import SCULPTED, born, revise
    token = SCULPTED.set(1)
    try: assert revise(born("house_mouse", None, None), [{"do": "look", "value": "heartbroken"}])["plan"]["trunk"]["neck"]["pitch"] >= -.3, "it crouches: bent further its nape would tear"
    finally: SCULPTED.reset(token)


def test_a_new_body_keeps_what_it_is_known_by():
    from backend.revise import SCULPTED, born, revise
    token = SCULPTED.set(1)
    try:
        assert revise(born("common_octopus", None, None), [{"do": "count", "part": "arms", "n": 4}])["plan"]["ring"] != born("common_octopus", None, None)["plan"]["ring"], "an octopus stands on its arms"
        wings = revise(born("human", None, None), [{"do": "wings"}])["parts"]["wings"]; assert wings["kind"] == "feathered" and min(wings["main"]) > .7, "nobody has wings of human skin"
    finally: SCULPTED.reset(token)


def test_an_animal_that_stands_in_for_a_person_is_the_animal():
    from backend.questions import groups_of
    asked = {"kind": {"options": {"animal": "", "somebody": "", "mixture": ""}}, **{f"group_{i}": {"options": {"people": "", "farm": "", "none": ""}} for i in (1, 2, 3)}}
    judged = {"description": "my teacher as a camel", "asked": asked, "answers": {"kind": {"animal": .93, "mixture": .06, "somebody": .01}, "group_1": {"people": .9, "farm": .1}, "group_2": {"none": .75, "people": .18, "farm": .07}, "group_3": {"none": .85, "farm": .08, "people": .07}}}
    assert groups_of(judged)[0] == ["farm"], "Jev said: draw an animal"


def test_an_animal_on_human_legs_stays_the_whole_animal(jev):
    made = forged("an owl with human legs", **mixture("great_horned_owl", "human", speaks_legs="yes", whose_legs="second", rest="first"))
    assert made["phenotype"]["plan"]["trunk"]["part"] == "trunk_owl" and "owners" not in made["genome"], "nothing else of it is a person"
    legs = [l["part"] for l in made["phenotype"]["plan"]["limbs"] if l["role"] == "leg"]; assert legs and all(x.startswith("hind_") and x.endswith("human") for x in legs)


def test_a_walrus_has_two_tusks_and_the_arms_of_a_person_are_bare():
    from backend.revise import SCULPTED, born, revise, rows_of
    token = SCULPTED.set(1)
    try:
        tusks = revise(born("walrus", None, None), [{"do": "tusks", "on": True}, {"do": "scale", "part": "tusks", "by": 2.0}])["plan"]["tusks"]; assert tusks == {"kind": "walrus", "scale": 2.0}, "its own grow; it gets no second pair"
        horse, armed = born("horse", None, None), revise(born("horse", None, None), [{"do": "arms", "from": "human"}]); own = rows_of(armed, "arms")[0]
        assert own["leg_lower"] != horse["coat"]["leg_lower"] and armed["coat"]["leg_lower"] == horse["coat"]["leg_lower"], "bare arms, and the legs of a horse"
    finally: SCULPTED.reset(token)


def test_a_vampire_has_skin_and_a_werewolf_has_fur(jev):
    being = dict(kind="legend", group_1="legend_beasts", animal_1="human", animal_1_same=.03)
    assert forged("a vampire", **being, skin={"fur": .52, "bare_skin": .37})["phenotype"]["cover"] == "skin"
    assert forged("a werewolf", **being, skin={"fur": .97, "bare_skin": .01})["phenotype"]["cover"] == "fur"
