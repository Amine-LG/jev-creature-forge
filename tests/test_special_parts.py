"""What makes an animal unmistakable, on bodies that never had it, and every number the words can give to a part. No Jev call."""
import re

import pytest

from backend.asked import MOST, have, many, number_notes
from backend.phenotype import build
from backend.revise import COUNTS, there, valid
from backend.special import BACKS, NOSES, TUSKS, SPECIAL, marks
from backend.species import library
from tests.test_parts_matrix import BASES, creature

BODIES = ("wolf", "scorpion", "griffin", "horned-owl", "human-horse", "mermaid")
FEATURES = {"a trunk": {"do": "trunk", "from": "african_elephant"}, "a long snout": {"do": "trunk", "from": "giant_anteater"}, "a bill": {"do": "trunk", "from": "platypus"}, "elephant tusks": {"do": "tusks", "from": "african_elephant"}, "walrus tusks": {"do": "tusks", "from": "walrus"},
            "boar tusks": {"do": "tusks", "from": "wild_boar"}, "a narwhal's tusk": {"do": "tusks", "from": "narwhal"}, "a turtle's shell": {"do": "shell", "from": "green_sea_turtle"}, "a snail's shell": {"do": "shell", "kind": "snail"}, "a hump": {"do": "shell", "from": "dromedary"}, "two humps": {"do": "shell", "from": "bactrian_camel"},
            "quills": {"do": "shell", "from": "crested_porcupine"}, "back plates": {"do": "shell", "from": "stegosaurus"}, "a rhino's horns": {"do": "horns", "from": "white_rhinoceros"}, "great ears": {"do": "ears", "from": "african_elephant"}, "a giraffe's neck": {"do": "neck", "from": "giraffe"}, "kangaroo legs": {"do": "legs", "from": "red_kangaroo"},
            "a peacock's tail": {"do": "tail", "from": "indian_peafowl"}, "a beaver's tail": {"do": "tail", "from": "north_american_beaver"}, "a rabbit's ears": {"do": "ears", "from": "european_rabbit"}}


@pytest.mark.parametrize("body", BODIES)
@pytest.mark.parametrize("feature", FEATURES)
def test_a_special_part_arrives_or_a_sentence_says_why_not(body, feature):
    order = FEATURES[feature]; assert valid([order]); before, _ = creature(body); after, report = creature(body, [order]); row = report[-1]
    if not row["done"]: assert row["note"].endswith(".") and len(row["note"]) < 160 and after["plan"] == before["plan"]; return
    part = order["do"]; assert there(after, part); plan = after["plan"]
    key = {"trunk": "nose", "tusks": "tusks"}.get(part)
    if key: assert plan[key] == {"kind": (NOSES if part == "trunk" else TUSKS)[order["from"]], "scale": 1.0}
    if part == "shell": assert [b["kind"] for b in plan["back"]].count(order.get("kind") or BACKS[order["from"]]) == 1
    for more in ([{"do": "paint", "part": part, "value": "cobalt"}], [{"do": "cover", "part": part, "value": "gold"}], [{"do": "scale", "part": part, "by": 1.5}]):
        changed, told = creature(body, [order, *more]); assert told[-1]["done"] and changed != after, (more, told[-1]["note"])
    if part in {"trunk", "tusks", "shell"}:
        gone, _ = creature(body, [order, {"do": part, "on": False}]); assert not there(gone, part) and not gone["plan"].get(key or "nose") and all(b["kind"] not in {"shell", "snail", "hump", "quills", "plates"} for b in gone["plan"]["back"] or [])


@pytest.mark.parametrize("body", BODIES)
def test_most_special_parts_fit_most_bodies(body):
    done = [f for f, o in FEATURES.items() if creature(body, [o])[1][-1]["done"]]; assert len(done) >= {"scorpion": 8, "horned-owl": 7, "human-horse": 12}.get(body, 14), sorted(set(FEATURES) - set(done))


def test_an_elephant_has_its_own_trunk_tusks_and_ears_and_can_lose_them():
    genome = {"concept_type": "ordinary", "sources": ["african_elephant"], **dict.fromkeys(("species_like", "head_like", "coat_like", "limb_like"), "african_elephant")}
    ph = build(genome); assert ph["plan"]["heads"][0]["part"] == "head_elephant" and all(there(ph, p) for p in ("trunk", "tusks", "ears")) and "nose" not in ph["plan"]
    for part, key in (("trunk", "nose"), ("tusks", "tusks")):
        assert build({**genome, "edits": [{"do": part, "on": False}]})["plan"][key] == 0
        assert build({**genome, "edits": [{"do": "scale", "part": part, "by": 1.5}]})["plan"][key] == {"kind": "trunk" if part == "trunk" else "elephant", "scale": 1.5}
        report = []; build({**genome, "edits": [{"do": part}]}, None, report); assert report[0]["note"].startswith("It already has")
        assert not build({**genome, "edits": [{"do": part, "on": False}, {"do": part, "from": "african_elephant"}]})["plan"].get(key)


CROSS = ("owner_head", "owner_torso", "owner_front_limbs", "owner_hind_limbs", "owner_skin", "owner_tail", "owner_extras")


@pytest.mark.parametrize("special", sorted(SPECIAL))
@pytest.mark.parametrize("other", ("grey_wolf", "domestic_cat", "brown_bear", "horse"))
def test_an_animal_that_owns_no_part_of_a_cross_still_shows_what_it_is_known_for(special, other):
    genome = {"concept_type": "hybrid", "cross_kind": "assembled", "sources": [special, other], "species_like": other, "head_like": other, "coat_like": other, "limb_like": other, **dict.fromkeys(CROSS, other), "owner_extras": "none"}
    ph = build(genome); reasons = [r["text"] for rows in ph["why"].values() for r in rows if "both animals show" in r["text"]]
    assert reasons or not set(marks(special)) & {"trunk", "tusks", "ears", "horns", "wings", "neck", "shell", "tail", "mane"}, marks(special)


NOUN = {"legs": "legs", "arms": "arms", "eyes": "eyes", "wings": "wings", "head": "heads", "tail": "tails", "horns": "horns", "ears": "ears", "tusks": "tusks", "hump": "humps"}


@pytest.mark.parametrize("body", BODIES)
@pytest.mark.parametrize("part", NOUN)
@pytest.mark.parametrize("n", (0, 1, 2, 3, 5, 100))
def test_a_number_is_met_or_a_sentence_says_what_there_is(body, part, n):
    want, prompt = n, {part: n}; case = BASES[body]; orders = [{"do": "shell", **({"kind": "hump", "n": min(2, n)} if n else {"on": False})}] if part == "hump" else [{"do": "count", "part": part, "n": n}] if part in COUNTS else [{"do": part, "on": n > 0}]
    assert valid(orders); ph = build({**case["genome"], "said": orders}, case["decisions"]); got = have(ph, part); notes = number_notes(prompt, ph)
    assert (got == want) == (not notes) and got <= max(MOST[part], 8 if part == "horns" else 0)
    if notes: assert len(notes) == 1 and re.search(r"\b(?:so it has|needs a head|could not take away)\b", notes[0]) and len(notes[0]) < 130, notes


AGAIN = "It already looks like that."
CHANGES = {"a trunk": [{"do": "trunk", "from": "african_elephant"}], "a longer trunk": [{"do": "trunk", "kind": "trunk"}, {"do": "scale", "part": "trunk", "by": 1.5}], "tusks": [{"do": "tusks", "from": "walrus"}], "a shell": [{"do": "shell", "kind": "shell"}], "a second hump": [{"do": "shell", "kind": "hump"}, {"do": "shell", "kind": "hump", "n": 2}],
           "great ears": [{"do": "ears", "from": "african_elephant"}], "larger great ears": [{"do": "ears", "from": "african_elephant"}, {"do": "scale", "part": "ears", "by": 1.4}], "a long neck": [{"do": "neck", "from": "giraffe"}], "one horn": [{"do": "horns", "on": True}, {"do": "count", "part": "horns", "n": 1}], "no shell": [{"do": "shell", "kind": "quills"}, {"do": "shell", "on": False}]}


@pytest.mark.parametrize("name", CHANGES)
def test_a_changed_plan_never_says_that_nothing_changed_and_an_unchanged_one_does(name):
    orders = CHANGES[name]; assert valid(orders); before, _ = creature("wolf", orders[:-1]); after, report = creature("wolf", orders)
    seen = lambda ph: {k: v for k, v in ph.items() if k in {"plan", "parts", "looks", "coat"}}
    assert seen(before) != seen(after) and report[-1]["done"] and report[-1].get("note") != AGAIN
    again, report = creature("wolf", [*orders, orders[-1]])
    if orders[-1]["do"] == "scale": return                                                            # larger and larger is a change every time
    assert seen(again) == seen(after) and not report[-1]["done"] and re.search(r"already|no .* to remove|has no", report[-1]["note"]), report[-1]


@pytest.mark.parametrize("asked,source,part", (("muzzle", "african_elephant", "trunk"), ("tusks", "walrus", "tusks"), ("shell", "green_sea_turtle", "shell"), ("ears", "african_elephant", "ears"), ("horns", "narwhal", "tusks")))
def test_a_borrowed_part_is_ordered_once_and_nobody_says_it_was_there(asked, source, part):
    """The whole way from Jev's answers, also when the part goes by the name of another one: the nose of an elephant is a trunk."""
    from backend.edits import apply_answers
    ph, _ = creature("wolf"); sure = lambda v: {"probabilities": {v: 1.0}}
    r = apply_answers(BASES["wolf"]["genome"], {f"has_{asked}": sure("yes"), f"whose_{asked}": sure("first"), "first": sure(source), "first_fits": {"noul": .95}}, history=BASES["wolf"]["decisions"]); got = [x["order"] for x in r["changes"]]; assert [o["do"] for o in got] == [part] and "already" not in (r["note"] or ""), got
    _, report = creature("wolf", got); assert all(r.get("note") != AGAIN for r in report) and any(r["done"] for r in report)


@pytest.mark.parametrize("part,source,word", (("shell", "dromedary", "hump"), ("shell", "crested_porcupine", "quills"), ("trunk", "giant_anteater", "snout"), ("trunk", "platypus", "bill"), ("trunk", "african_elephant", "trunk"), ("shell", "green_sea_turtle", "shell")))
def test_a_changed_part_is_called_by_its_own_name(part, source, word):
    for more in ({"do": "paint", "part": part, "value": "cobalt"}, {"do": "scale", "part": part, "by": 1.4}, {"do": "cover", "part": part, "value": "gold"}, {"do": "over", "part": part, "value": "moss"}):
        text = creature("wolf", [{"do": part, "from": source}, more])[1][-1]["text"].lower(); assert word in text and (word == part or part not in text), text


@pytest.mark.parametrize("animal,kept", (("horse", {"nape", "tail", "tail_tip"}), ("lion", {"nape", "ruff", "throat"}), ("domestic_cat", set())))
@pytest.mark.parametrize("surface", ("stone", "metal", "bark", "glass"))
def test_a_mane_stays_in_a_hard_material_and_short_hair_does_not(animal, kept, surface):
    genome = {"concept_type": "modified", "sources": [animal], "surface": surface, "unusual_material": True, **dict.fromkeys(("species_like", "head_like", "coat_like", "limb_like"), animal)}
    ph = build(genome); assert ph["cover"] == surface or ph["material"] == surface
    assert {r for r, row in ph["coat"].items() if row[3] > 0} == (set() if surface == "glass" else kept)


@pytest.mark.parametrize("animal", sorted(library()))
def test_every_animal_can_live_in_the_snow(animal):
    """A head without ears has no ears to shorten."""
    ph = build({"concept_type": "ordinary", "sources": [animal], "climate": "arctic", **dict.fromkeys(("species_like", "head_like", "coat_like", "limb_like"), animal)}); assert ph["plan"]["heads"]


@pytest.mark.parametrize("body", (None, "energy", "gold", "glass"))
def test_butterfly_wings_bring_their_own_colours(body):
    """On fire they stay orange; on a body of gold or glass they are made of the same."""
    animal = "african_elephant"; wings = {"do": "wings", "on": True, "kind": "insect", "from": "monarch_butterfly"}; cover = [{"do": "cover", "value": body}] if body else []
    ph = build({"concept_type": "ordinary", "sources": [animal], **dict.fromkeys(("species_like", "head_like", "coat_like", "limb_like"), animal), "edits": [*cover, wings]}); W = ph["parts"]["wings"]; assert W["shape"] == "broad"
    if body in {None, "energy"}: assert "material" not in W and W["main"][0] > 3 * W["main"][1] > 3 * W["main"][2]
    else: assert W["material"] == body
