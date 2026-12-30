"""Things that come to life (library/things.json) and the faces creatures make (library/expressions.json)."""
import pytest

from backend import library as L, questions as Q, revise as R

LIB = L.load()


def alive(shape: str) -> dict: return R.revise(R.born("human", None, None), [{"do": "thing", "value": shape}])


@pytest.mark.parametrize("shape", LIB["things"])
def test_every_thing_has_two_eyes_on_its_own_front_arms_legs_and_no_head(shape):
    plan = alive(shape)["plan"]
    assert plan["thing"] and not plan["heads"] and plan["eyes"]["count"] == 2 and not plan.get("tail") and {l["role"] for l in plan["limbs"]} <= {"leg", "arm"} and L.bodies()[f"alive_{shape}"]


def test_no_order_for_a_face_or_for_clothes_gives_a_thing_a_human_head_or_a_dress():
    ph, said = alive("pot"), []
    after = R.revise(ph, [{"do": "scale", "part": "head", "by": 1.4}, {"do": "hair", "value": "long"}, {"do": "beard", "value": "full"}, {"do": "dress"}], said)
    assert not after["plan"]["heads"] and not after.get("clothes") and not after.get("hair") and all(not r["done"] for r in said)
    assert R.revise(ph, [{"do": "scale", "part": "eyes", "by": 1.4}])["plan"]["eyes"]["size"] > 1.3          # its eyes are its own


@pytest.mark.parametrize("face", LIB["expressions"])
def test_every_expression_sets_the_lids_the_brows_and_the_mouth(face):
    ph = R.revise(alive("pot"), [{"do": "look", "value": face}]); row = LIB["expressions"][face]
    assert ph["look"] == {"brow": row["brow"], "mouth": row["mouth"]} and all(ph["plan"]["eyes"][k] == v for k, v in row["eyes"].items())


def test_a_creature_without_an_expression_is_what_it_was(): assert "look" not in alive("box") and "look" not in R.born("human", None, None)


def test_an_animal_with_a_story_gets_one_thing_that_gives_it_away():
    from backend import compile as C
    kind = lambda role: {"description": "a heron who lost its ticket", "answers": {"kind": {"real": 1 - role, "role": role}, "meant": {"yes": 1.0}, "group_1": {"bird": 1.0}}, "asked": {k: {"options": {"yes": "", "no": "", "real": "", "role": ""}} for k in ("kind", "meant", "group_1")}, "numbers": {}}
    assert Q.story(kind(.2)) and not Q.story(kind(.05))
    assert "clue" in Q.worn(3, kind(.2)) and "clue" not in Q.worn(3, kind(.05)) and Q.NOTHING in Q.worn(3, kind(.2))["clue"]["options"]
    idea = kind(0); idea["answers"].update(kind={"idea": 1.0}, meant={"no": 1.0}, group_1={"none": 1.0}); assert "clue" in Q.worn(3, idea)          # a feeling or a thing has a story as often as an animal
    class Place:                                             # a wolf that stands there, and what is put on it
        def __init__(self): self.ph = R.born("grey_wolf", None, None)
        def do(self, id, orders, did=None): said = []; self.ph = R.revise(self.ph, orders, said); return any(r["done"] for r in said)
    for odds, on in (({"letter": .5, "medal": .3, "nothing": .2}, ["letter"]), ({"letter": .3, "nothing": .7}, [])):
        place = Place(); C.clue(C.Judged({"description": "", "answers": {"clue": odds}, "asked": {}, "numbers": {}}, LIB), place); assert [w["id"] for w in place.ph.get("worn") or []] == on


def test_a_feeling_moves_the_neck_and_only_a_new_creature_gets_the_large_head():
    wolf = R.born("grey_wolf", None, None); size, pitch = wolf["plan"]["heads"][0]["size"], wolf["plan"]["trunk"]["neck"]["pitch"]
    sad = R.revise(wolf, [{"do": "look", "value": "heartbroken"}]); assert sad["plan"]["heads"][0]["size"] == size and sad["plan"]["trunk"]["neck"]["pitch"] < pitch
    proud = R.revise(sad, [{"do": "look", "value": "smug"}]); assert proud["plan"]["trunk"]["neck"]["pitch"] == round(pitch + 2.1 * .22, 3)          # one feeling takes the place of the other, they do not add up
    assert R.revise(wolf, [{"do": "look", "value": "smug", "large": True}])["plan"]["heads"][0]["size"] > size


def test_what_the_code_adds_to_an_order_is_let_through():
    """compile.py and edits.py check every order before it is carried out: one that is refused there leaves the creature without its face."""
    from backend.revise import valid
    for face in LIB["expressions"]: assert valid([{"do": "look", "value": face, "large": True}]) and valid(LIB["expressions"][face]["build"])
    assert not valid([{"do": "look", "value": "nobody", "large": True}]) and not valid([{"do": "look", "value": "smug", "large": 3}])


def test_a_new_creature_wears_the_face_jev_chose():
    from backend import compile as C
    class Place:
        def __init__(self): self.ph, self.edited = R.born("grey_wolf", None, None), False; self.orders = []
        do = C.Site.do
    j = C.Judged({"description": "", "answers": {"expression": {"terrified": 1.0}}, "asked": {"expression": {"options": {"terrified": "", "none": ""}}}, "numbers": {}}, LIB); place = Place(); place.j = j; C.look(j, place)
    assert place.ph.get("look") and place.ph["plan"]["heads"][0]["size"] > R.born("grey_wolf", None, None)["plan"]["heads"][0]["size"]


def test_by_hand_the_body_of_a_thing_becomes_another_thing_and_never_an_animal():
    from backend import choices as C
    box = R.revise(R.born("human", None, None), [{"do": "thing", "value": "box"}, {"do": "look", "value": "worried"}, {"do": "don", "value": "umbrella"}]); rows = C.forms(box, LIB)
    assert C.title(box, "muzzle") == "mouth" and [r["id"] for r in rows if r.get("now")] == ["box"] and {r["id"] for r in rows} == set(LIB["things"])
    for r in rows:
        after = R.revise(box, r["orders"]); assert after["look"] == box["look"] and after["worn"] == box["worn"] and all(after["coat"][k] == v for k, v in box["coat"].items() if k not in R.trimmed(after))
    said = []; after = R.revise(box, [{"do": "body", "from": "grey_wolf"}], said); assert not said[0]["done"] and after["plan"] == box["plan"]


def test_glasses_need_eyes():
    from posture_plans import based, build
    genome, rest = based(LIB["bodies"]["drifting_bell"]); bell = build({**genome, "built": [{**o, "who": "jev"} for o in rest]}, []); said = []; assert not bell["plan"]["eyes"]["count"]
    R.revise(bell, [{"do": "don", "value": "dark_glasses"}], said); assert not said[0]["done"] and "no eyes" in said[0]["note"]


def test_arms_a_thing_already_has_ride_with_it_on_many_legs():
    from posture_plans import based, build
    genome, rest = based(LIB["bodies"]["alive_lamp"]); lamp = build({**genome, "built": [{**o, "who": "jev"} for o in rest]}, [])
    lamp = R.revise(R.revise(lamp, [{"do": "arms", "from": "brown_bear"}], []), [{"do": "legs", "from": "red_wood_ant"}], [])
    arms = [l for l in lamp["plan"]["limbs"] if l["role"] == "arm"]; assert lamp["plan"].get("rise") and arms and all(l["on"] == "rise" for l in arms)


def test_wheels_leaves_and_a_sail_keep_their_own_colour():
    from backend.phenotype import COLORS, linear
    trims = {k: t["trim"] for k, t in LIB["things"].items() if t.get("trim")}; assert {"car", "flower", "tree"} <= set(trims)
    for shape, trim in trims.items():
        ph = R.revise(alive(shape), [{"do": "paint", "part": "coat", "value": "magenta"}])
        for region, name in trim.items(): assert ph["coat"][region][:3] == [round(x, 5) for x in linear(COLORS[name])], (shape, region)
        assert ph["coat"]["flank"][:3] != ph["coat"][next(iter(trim))][:3]
        box = R.revise(ph, [{"do": "thing", "value": "box"}]); assert all(box["coat"][r] == box["coat"]["flank"] for r in trim)


def test_a_new_phone_does_not_blind_and_a_saved_one_stays():
    from backend.phenotype import build
    genome = {**R.facts("domestic_chicken"), "built": [{"do": "don", "value": "phone"}]}; new, old = (build({**genome, **age}, [])["worn"][0] for age in ({"sculpted": 1}, {})); assert new.get("dim") and "dim" not in old
