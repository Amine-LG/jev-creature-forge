"""The questions themselves: sources, owners, levels, budgets and the whole-creature comparison. Answers here are authored, not Jev's."""
import json
from pathlib import Path

import pytest

from backend import forge
from backend.candidates import candidates, describe, differences, doubts, pick
from backend.crosses import OWNERS, mentions, questions, resolve
from backend.levels import settled, target
from backend.migrations import migrate_genome
from backend.schema import GENES, WAVES
from backend.species import library
from test_scopes import ProtocolEngine, protocol  # noqa: F401  (fixture)
from test_semantics import collect

CASES = json.loads((Path(__file__).parent / "question-prompts.json").read_text())["cases"]
CONTRACT = {
    "body_scheme": {"standing_on_legs", "upright_two_legs", "ring_of_arms", "long_limbless", "swimmer", "stacked_torso", "winged_two_legs"},
    "cross_kind": {"none", "stacked", "swapped", "blended"}, "cross_seam": {"neck", "shoulders", "waist", "hips", "scattered"},
    "feature": {"eyes", "mouth", "limbs", "skin", "silhouette", "crown", "tail", "wings"},
    "wrongness": {"nothing", "too_many", "too_still", "wrong_place", "wrong_size", "missing_part", "wrong_material"},
    "believable": {"face", "weight_and_joints", "skin", "movement", "proportions"}}


def test_the_agreed_genes_exist_with_their_agreed_options():
    for gene, options in CONTRACT.items(): assert set(GENES[gene].options) == options, gene
    for gene in ("move_walk", "move_swim", "move_crawl", "move_fly", "cross_spread"): assert GENES[gene].primitive == "score" and len(GENES[gene].scale) == 5
    for gene in OWNERS: assert {"human", "mix", *library()} <= set(GENES[gene].options), gene
    assert "common_octopus" in library() and "goliath_birdeater" in library() and "human" not in library()


@pytest.mark.parametrize("prompt,expected", [
    ("a human crossed with a horse", {"human", "horse"}), ("a being that is part human, part horse", {"human", "horse"}),
    ("an owl crossed with an octopus, made of wet stone", {"great_horned_owl", "common_octopus"}),
    ("a woman whose lower half is a giant spider", {"human", "goliath_birdeater"}),
    ("a lion, an eagle and a snake in one body", {"lion", "golden_eagle", "boa_constrictor"}), ("a mermaid", {"human", "atlantic_salmon"}), ("a griffin", {"lion", "golden_eagle"}),
    ("a dog with elephant ears", {"domestic_dog"}), ("something that guards a drowned church", set())])
def test_names_in_the_words_are_found_by_code(prompt, expected):
    assert set(resolve(prompt)[0]) == expected


def test_an_animal_that_is_only_met_is_never_a_source_without_jev():
    prompt = "a creature that would frighten a shark but comfort a child"
    assert not any(m["sure"] for m in mentions(prompt)) and resolve(prompt)[0] == []
    asked = questions(prompt); assert {k for k in asked if k.startswith("source_")} == {"source_0", "source_1"}
    assert resolve(prompt, {"source_0": {"noul": .9}, "source_1": {"noul": .1}})[0] == ["great_white_shark"]


def test_two_answers_must_agree_before_an_unnamed_creature_becomes_an_animal():
    prompt = "a hunter from a world with no light"
    pick_ = lambda p: {"is_real_animal": {"noul": .51}, "which_animal": {"choice": "stag_beetle", "probabilities": {"stag_beetle": p}}}
    assert resolve(prompt, pick_(.31))[0] == [] and resolve(prompt, pick_(.8))[0] == ["stag_beetle"]


def test_a_score_is_a_level_and_never_a_fraction():
    assert settled({"0": .0, "1": .45, "2": .1, "3": .45}, 2.4) == 3                # tie: nearer the mean
    assert settled({"0": .5, "4": .4, "2": .1}, 1.8) == 0                            # the mean 1.8 is a level nobody chose
    assert target((.7, .85, 1, 1.2, 1.4), 2.6) == 1.2                                # older creatures snap to a designed target


def test_a_stacked_cross_splits_ownership_at_the_waist(protocol):
    protocol.overrides = {"cross_kind": "stacked", "owner_head": "human", "owner_torso": "human", "owner_front_limbs": "human", "owner_hind_limbs": "horse", "owner_skin": "horse", "cross_seam": "waist", "body_scheme": "stacked_torso"}
    done = collect(forge.generate("a human crossed with a horse"))[-1]; g = done["genome"]
    assert g["sources"] == ["human", "horse"] and g["body_scheme"] == "stacked_torso" and g["body_plan"] == "centauroid"
    assert (g["owner_tail"], g["owner_posture"], g["leg_count"], g["arm_count"]) == ("horse", "horse", "four", "two")
    asked = {k: q for c in protocol.calls for k, q in c["questions"].items()}
    assert set(asked["owner_head"]["criteria"]) == {"human", "horse", "mix"} and "none" not in asked["cross_kind"]["criteria"] and "scattered" not in asked["cross_seam"]["criteria"]
    assert not {"primary_color", "leg_count", "surface", "display"} & set(asked)      # facts of the horse and the person


def test_parts_given_in_words_are_locked(protocol):
    protocol.overrides = {"cross_kind": "stacked"}
    done = collect(forge.generate("a woman whose lower half is a giant spider"))[-1]; g = done["genome"]
    assert g["owner_hind_limbs"] == "goliath_birdeater" and g["leg_count"] == "eight" and done["explicit_constraints"]["owner_hind_limbs"]["evidence"]


@pytest.mark.parametrize("case", [c for c in CASES], ids=lambda c: c["id"])
def test_no_creature_needs_more_than_five_calls(protocol, case):
    done = collect(forge.generate(case["prompt"]))[-1]
    assert done["type"] == "done" and len(protocol.calls) <= 5
    assert all(q.get("criteria") is None or not isinstance(q["criteria"], dict) or len(q["criteria"]) >= 2 for c in protocol.calls for q in c["questions"].values())
    assert set(GENES) <= set(done["genome"]) and all(float(done["genome"][k]).is_integer() for k, g in GENES.items() if g.primitive == "score")


def test_state_carries_the_words_and_only_what_the_questions_need(protocol):
    collect(forge.generate("an owl crossed with an octopus"))
    first, second = protocol.calls[0]["state"], protocol.calls[1]["state"]
    assert set(first) == {"description"} and second["built_from"] == ["great horned owl", "common octopus"]
    assert set(second) <= {"description", "built_from", "already_decided"}


def test_candidates_are_valid_different_and_only_built_from_real_doubts(protocol):
    done = collect(forge.generate("a stealthy orange forest predator"))[-1]; g = done["genome"]
    sure = [{**d, "probabilities": {}} for d in done["decisions"]]
    assert candidates(g, sure, {}) == []
    unsure = [{**d, "origin": "inferred", "probabilities": {"none": .4, "stripes": .38}} if d["gene"] == "pattern" else d for d in sure]
    for d in unsure:
        if d["gene"] == "pattern": d.update(value="solid", probabilities={"solid": .5, "stripes": .45})
    assert doubts(unsure) == [("pattern", "solid", "stripes")]
    found = candidates({**g, "pattern": "solid"}, unsure, {}); assert [c["change"] for c in found] == [{}, {"pattern": "stripes"}]
    assert len(differences([c["sheet"] for c in found])[0]) == 1                       # Jev sees only what differs


def test_the_first_answer_stays_unless_a_rival_clearly_wins():
    assert pick({"probabilities": {"candidate_1": .45, "candidate_2": .5}}) == 0
    assert pick({"probabilities": {"candidate_1": .3, "candidate_2": .6}}) == 1


def test_a_changed_body_scheme_brings_its_own_parts(protocol):
    from backend.candidates import rebuild
    protocol.overrides = {"body_scheme": "swimmer"}
    done = collect(forge.generate("something that guards a drowned church"))[-1]
    made = rebuild(done["genome"], {"body_scheme": "standing_on_legs"}, {})
    assert done["genome"]["leg_count"] == "none" and made["leg_count"] == "four" and made["body_plan"] == "quadruped" and made["leg_length"] == 2.0
    assert "four legs" == describe(made)["legs"]


def test_older_creatures_gain_owners_from_their_recorded_parts():
    new, version = migrate_genome({"concept_type": "ordinary", "species_like": "lion", "head_like": "lion", "coat_like": "lion", "limb_like": "lion", "body_plan": "quadruped", "movement": "stalk", "has_tail": True, "role": "ambusher"}, 5)
    assert version == 6 and new["sources"] == ["lion"] and new["owner_head"] == new["owner_tail"] == "lion" and new["move_walk"] == 4.0 and new["body_scheme"] == "standing_on_legs"


def test_every_authored_option_says_something_and_no_question_mentions_a_gene():
    for gene in GENES.values():
        q = gene.question()
        if gene.id in CONTRACT or gene.id in OWNERS: assert q["instructions"].count("?") == 1, gene.id
    assert sum(len(genes) for _, _, genes in WAVES) == len(GENES)


@pytest.mark.parametrize("prompt,scheme,legs", [("a mermaid", "swimmer", "none"), ("a naga with four arms", "long_limbless", "none"), ("a human crossed with a horse", "stacked_torso", "four")])
def test_the_lower_animal_decides_the_scheme_of_a_stacked_body(protocol, prompt, scheme, legs):
    protocol.overrides = {"cross_kind": "stacked", "owner_hind_limbs": resolve(prompt)[0][1]}
    done = collect(forge.generate(prompt))[-1]
    assert (done["genome"]["body_scheme"], done["genome"]["leg_count"]) == (scheme, legs)
    assert "body_scheme" not in {k for c in protocol.calls for k in c["questions"]}


def test_a_size_said_in_words_counts_as_said(protocol):
    protocol.overrides = {"size": 4}
    done = collect(forge.generate("a giant wolf"))[-1]; row = next(d for d in done["decisions"] if d["gene"] == "size")
    assert row["origin"] == "explicit" and row["value"] == 4.0 and "Jev" in row["evidence"]


def test_every_way_of_life_question_still_reaches_jev(protocol):
    """A planner default once swallowed four of them without any other test noticing."""
    from backend.schema import LIFE_GENE_IDS
    collect(forge.generate("something patient"))
    assert set(LIFE_GENE_IDS) <= set(protocol.calls[0]["questions"])


@pytest.mark.parametrize("chance", [.1, .9])
def test_the_worst_case_still_fits_in_five_calls(protocol, chance):
    """Doubtful names, a detail in unusual words and near ties everywhere, all in one prompt."""
    async def undecided(self, spec, model, real=ProtocolEngine.evaluate):
        row = await real(self, spec, model)
        for key, answer in row["response"]["answers"].items():
            q = spec["questions"][key]
            if key.startswith("source_"): answer["noul"] = chance
            elif q["type"] == "choice" and key != "best":
                a, b = list(q["criteria"])[:2]; answer.update(choice=a, probabilities={a: .5, b: .49})
        return row
    protocol.evaluate, original = undecided, protocol.evaluate
    try: done = collect(forge.generate("a creature with a turquoise tail that would frighten a shark but comfort a child"))[-1]
    finally: protocol.evaluate = original
    assert done["type"] == "done" and len(protocol.calls) <= 5
    assert not any(c["id"] == "wave-1-concept" for c in protocol.calls)          # everything about its life fits in the first call
