"""What makes an animal unmistakable, on bodies that never had it, and every number the words can give to a part. No Jev call."""
import re

import pytest

from backend.asked import MOST, counts, many, missing_things, number_notes, number_orders, have
from backend.crosses import mentions
from backend.firstwords import lent, orders as first_words
from backend.phenotype import build
from backend.revise import there, valid
from backend.special import BACKS, NOSES, TUSKS, SPECIAL, details, marks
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


def said(prompt: str) -> tuple[list, list]:
    rows, small = details([{**f, "accepted": True} for f in mentions(prompt)], prompt); rows, borrowed, _ = lent(rows); return rows, borrowed + small


@pytest.mark.parametrize("prompt,want", (("a fox with the nose of an elephant", {"do": "trunk", "from": "african_elephant"}), ("a fox with an elephant's trunk", {"do": "trunk", "from": "african_elephant"}), ("a wolf with a trunk", {"do": "trunk", "kind": "trunk"}), ("a cat with walrus tusks", {"do": "tusks", "from": "walrus"}), ("a bear with a turtle shell", {"do": "shell", "from": "green_sea_turtle"}),
    ("a frog with the shell of a snail", {"do": "shell", "kind": "snail"}), ("a pig with two humps", {"do": "shell", "kind": "hump", "n": 2}), ("a lion with porcupine quills", {"do": "shell", "from": "crested_porcupine"}), ("a dolphin with a narwhal's horn", {"do": "tusks", "from": "narwhal"}), ("a mouse with elephant ears", {"do": "ears", "from": "african_elephant"}),
    ("a dog with a giraffe's neck", {"do": "neck", "from": "giraffe"}), ("a cat with rhino horns", {"do": "horns", "from": "white_rhinoceros"})))
def test_the_first_sentence_brings_the_special_part(prompt, want):
    rows, orders = said(prompt); assert want in orders and valid(orders), orders


@pytest.mark.parametrize("prompt", ("a deer with legs like a tree trunk", "a wolf without a trunk", "an elephant", "a spirit with a trunk of old oak"))
def test_a_trunk_is_not_always_a_nose(prompt): assert not [o for o in said(prompt)[1] if o["do"] == "trunk" and o.get("on") is not False] or "oak" in prompt


NOUN = {"legs": "legs", "arms": "arms", "eyes": "eyes", "wings": "wings", "head": "heads", "tail": "tails", "horns": "horns", "ears": "ears", "tusks": "tusks", "hump": "humps"}


@pytest.mark.parametrize("body", BODIES)
@pytest.mark.parametrize("part", NOUN)
@pytest.mark.parametrize("n", ("no", "one", "two", "three", "five", "a hundred"))
def test_a_number_is_met_or_a_sentence_says_what_there_is(body, part, n):
    noun = NOUN[part][:-1] if n == "one" else NOUN[part]; prompt = f"it has {n} {noun}"; want = {"no": 0, "one": 1, "two": 2, "three": 3, "five": 5, "a hundred": 100}[n]; assert counts(prompt) == {part: want}
    case = BASES[body]; orders = number_orders(prompt); assert valid(orders); ph = build({**case["genome"], "said": orders}, case["decisions"]); got = have(ph, part); notes = number_notes(prompt, ph)
    assert (got == want) == (not notes) and got <= MOST[part]
    if notes: assert len(notes) == 1 and re.search(r"\b(?:so it has|needs a head|could not take away)\b", notes[0]) and len(notes[0]) < 130, notes


@pytest.mark.parametrize("prompt,want", (("a wolf with three eyes and no tail", {"eyes": 3, "tail": 0}), ("a five-legged cat", {"legs": 5}), ("a dragon with a hundred legs", {"legs": 100}), ("an owl with two pairs of ears", {"ears": 4}), ("a legless lizard with four arms", {"legs": 0, "arms": 4}), ("a horse with one horn", {"horns": 1}), ("a wingless eagle", {"wings": 0}), ("a cat with seven striped tails", {"tail": 7}), ("two dogs", {}), ("a fox with a tail", {})))
def test_numbers_are_read_from_the_words(prompt, want): assert counts(prompt) == want


@pytest.mark.parametrize("prompt,word", (("a fox with a lantern on its tail", "lantern"), ("a snail carrying a tiny house", "house"), ("a bear wearing a top hat and a scarf", "scarf"), ("half woman, half fish with a pearl necklace", "necklace"), ("a bird with a clock in its chest", "clock"), ("a wolf made of cheese", "cheese"), ("a shark with razor sharp teeth", "mouth")))
def test_a_thing_that_cannot_be_made_is_named(prompt, word): assert word in " ".join(missing_things(prompt))


@pytest.mark.parametrize("prompt", ("a goat with gold horns and a mossy back", "a being with glowing eyes, long claws and a crooked smile", "a cat with the patience of a saint", "a man with the legs and horns of a goat", "a griffin with a lion's body and an eagle's head", "a tiger with four arms standing upright", "a creature with nine tails, each tipped with flame", "a moss-covered bear", "a dragon made of black glass", "a nervous old badger"))
def test_nothing_is_missed_where_nothing_is_missing(prompt): assert missing_things(prompt) == []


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


@pytest.mark.parametrize("words,part", (("give it the nose of an elephant", "trunk"), ("give it walrus tusks", "tusks"), ("give it a turtle shell", "shell"), ("give it two humps", "shell"), ("give it elephant ears", "ears")))
def test_a_borrowed_part_is_ordered_once_and_nobody_says_it_was_there(words, part):
    """The whole way from the words, with Jev also naming the part it is taken for."""
    from backend.edits import orders
    case = BASES["wolf"]; ph, _ = creature("wolf"); asked_ = {f"do_{p}": {"probabilities": {"replace": .9, "none": .1}, "choice": "replace"} for p in ("muzzle", "ears" if part == "ears" else "head" if part == "trunk" else "back")}
    got, _, notes = orders(words, asked_, ph, case["genome"]); mine = [o for o in got if o["do"] == part]; assert len(mine) == 1 and not [o for o in got if o["do"] == "muzzle"], got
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
