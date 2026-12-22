import asyncio
import copy

import pytest

from backend import forge
from backend.constraints import extract_constraints
from backend.schema import GENES, GENE_DEPENDENCIES, WAVES
from backend.semantics import inactive_value, issues, shortlist


def test_every_dependency_is_available_before_the_call():
    seen = set()
    for _, _, genes in WAVES:
        for gene in genes:
            assert set(GENE_DEPENDENCIES.get(gene.id, ())) <= seen, gene.id
        seen.update(g.id for g in genes)
    assert seen == set(GENES)


@pytest.mark.parametrize("prompt, expected, absent", [
    ("wolf with glass wings and a feathered tail", {"wing_surface": "glass", "tail_surface": "feathers"}, ["surface", "translucent"]),
    ("human torso on a horse body", {}, ["archetype"]),
    ("a bird with enormous wings", {"wing_scale": 4.0}, ["size"]),
    ("a lizard whose eyes are blue", {"eye_color": "cobalt"}, ["primary_color"]),
    ("alien with three legs and five arms", {"leg_count": "three", "arm_count": "five"}, []),
    ("bird with four glass wings", {"wing_count": "four", "wing_surface": "glass"}, ["surface"]),
])
def test_scope_and_topology_regressions(prompt, expected, absent):
    constraints = extract_constraints(prompt)
    for key, value in expected.items():
        assert constraints[key]["value"] == value
    for key in absent:
        assert key not in constraints


def test_literal_hybrid_head_and_bilateral_leg_colors_are_preserved():
    locked = extract_constraints(
        "a human with crocodile face and red eyes and blue left leg and yellow right leg"
    )
    assert locked["archetype"]["value"] == "human"
    assert locked["anatomy_family"]["value"] == "humanoid"
    assert locked["body_family"]["value"] == "humanoid"
    assert locked["limb_family"]["value"] == "humanoid"
    assert locked["head_family"]["value"] == "crocodilian"
    assert locked["anatomy_mode"]["value"] == "modified"
    assert locked["eye_color"]["value"] == "crimson"
    assert locked["left_leg_color"]["value"] == "cobalt"
    assert locked["right_leg_color"]["value"] == "yellow"
    assert "primary_color" not in locked


def test_scoped_hybrid_face_and_bilateral_regions_do_not_leak_to_body():
    locked = extract_constraints(
        "a scorpion with a white wolf face, black left arm, white right arm, "
        "red left leg, blue right leg, green left eye and yellow right eye"
    )
    assert locked["archetype"]["value"] == "spider"
    assert locked["anatomy_family"]["value"] == "arachnid"
    assert locked["head_family"]["value"] == "canine"
    assert locked["face_color"]["value"] == "white"
    assert locked["left_arm_color"]["value"] == "black"
    assert locked["right_arm_color"]["value"] == "white"
    assert locked["left_leg_color"]["value"] == "crimson"
    assert locked["right_leg_color"]["value"] == "cobalt"
    assert locked["left_eye_color"]["value"] == "emerald"
    assert locked["right_eye_color"]["value"] == "yellow"
    assert locked["arm_count"]["value"] == "two"
    assert locked["has_visible_eyes"]["value"] is True
    assert "primary_color" not in locked


def test_bilateral_colors_are_derived_as_inherit_when_not_explicit():
    for key in ("left_arm_color", "right_arm_color", "left_eye_color", "right_eye_color",
                "left_ear_color", "right_ear_color", "left_wing_color", "right_wing_color"):
        assert inactive_value(key, {"arm_count": "two", "has_visible_eyes": True,
                                    "has_ears": True, "has_wings": True}) == "inherit"


def test_inactive_parts_have_no_fictitious_inference():
    assert inactive_value("wing_style", {"has_wings": False}) == "none"
    assert inactive_value("wing_color", {"has_wings": False}) == "inherit"
    assert inactive_value("wing_scale", {"has_wings": False}) == 0
    assert inactive_value("wing_style", {"has_wings": True}) is None
    assert issues({"wing_count": "four", "has_wings": False}, {})


def test_shortlist_preserves_only_meaningful_alternatives():
    assert len(shortlist({"choice": "a", "probabilities": {"a": .55, "b": .4, "c": .05}})) == 2
    assert len(shortlist({"choice": "a", "probabilities": {"a": .96, "b": .04}})) == 1


class Engine:
    calls = []
    validity = .99

    def __init__(self, **kwargs):
        self.calls.clear()

    async def evaluate(self, spec, model):
        self.calls.append(copy.deepcopy(spec))
        answers = {}
        for key, q in spec["questions"].items():
            if key == "is_creature_request":
                answers[key] = {"noul": self.validity}
            elif key in forge.PRESENCE_GENE_IDS:
                answers[key] = {"noul": .1}
            elif q["type"] == "noul":
                answers[key] = {"noul": self.validity if key == "is_creature_request" else .1}
            elif q["type"] == "score":
                answers[key] = {"score": 2.0, "probabilities": {"2": 1.0}}
            elif key == "body_plan":
                answers[key] = {"choice": "quadruped", "probabilities": {"quadruped": .52, "radial": .48}}
            elif key == "candidate":
                answers[key] = {"choice": "candidate_2", "probabilities": {"candidate_1": .2, "candidate_2": .8}}
            elif key == "anatomy_mode":
                answers[key] = {"choice": "modified", "probabilities": {"modified": 1.0}}
            elif key == "concept_type":
                answers[key] = {"choice": "invented", "probabilities": {"invented": 1.0}}
            else:
                value = next(iter(q["criteria"]))
                answers[key] = {"choice": value, "probabilities": {value: 1.0}}
        return {"status": "ok", "spec_id": spec["id"], "timestamp": str(len(self.calls)),
                "requested_model": model, "state": spec["state"], "questions": spec["questions"],
                "response": {"answers": answers, "usage": {"input_tokens": 1}, "model": model}}

    async def close(self):
        pass


class Ledger:
    def __init__(self, path, **kwargs):
        pass

    def counts(self, run_id=None):
        return {"run_reserved": len(Engine.calls)}


@pytest.fixture
def fake(monkeypatch, tmp_path):
    monkeypatch.setenv("TYPESAFE_API_KEY", "test-only")
    monkeypatch.setattr(forge, "ARTIFACTS", tmp_path)
    monkeypatch.setattr(forge, "SemanticEngine", Engine)
    monkeypatch.setattr(forge, "BudgetLedger", Ledger)
    Engine.validity = .99


def collect(iterator):
    async def run():
        return [event async for event in iterator]
    return asyncio.run(run())


def test_branch_continuation_wins_over_initial_argmax_and_keeps_locks(fake):
    events = collect(forge.generate("white invented creature with blue eyes and three legs", explore=True))
    done = events[-1]
    assert done["type"] == "done"
    assert done["genome"]["body_plan"] == "radial"
    assert done["genome"]["leg_count"] == "three"
    assert done["genome"]["eye_color"] == "cobalt"
    assert all(done["genome"][k] == v["value"] for k, v in done["explicit_constraints"].items())
    assert len([e for e in events if e["type"] == "branch"]) == 1
    assert len([c for c in Engine.calls if c["group"] == "forge-branch"]) == 3
    assert not any(c["id"].endswith("-morphology") for c in Engine.calls)
    for decision in done["decisions"]:
        if decision["origin"] == "derived":
            assert decision["probabilities"] == {}
    assert done["genome"]["wing_count"] == "none"


def test_non_creature_stops_before_any_construction(fake):
    Engine.validity = .01
    events = collect(forge.generate("write a sorting algorithm"))
    assert events[-1]["type"] == "rejected"
    assert len(Engine.calls) == 1
    assert not any(event["type"] in {"wave_start", "gene"} for event in events)


def test_mutation_recompiles_downstream_without_altering_explicit_locks(fake):
    original = collect(forge.generate("white invented creature with blue eyes and three legs", explore=True))[-1]
    # Body-plan mutation chooses quadruped; its descendants must use the new plan.
    events = collect(forge.mutate(original["prompt"], original["genome"], original["decisions"], "property", "body_plan"))
    done = events[-1]
    assert done["genome"]["body_plan"] == "quadruped"
    assert done["genome"]["leg_count"] == "three"
    assert done["genome"]["eye_color"] == "cobalt"
    assert len(done["changes"]) > 1
    assert any(c["id"].startswith("cascade-") for c in Engine.calls)


def test_branch_search_is_opt_in(fake):
    events = collect(forge.generate("invented creature"))
    assert not any(e["type"] == "branch" for e in events)


def test_fantasy_generation_batches_only_nonempty_dependency_stages(fake):
    done = collect(forge.generate("a thin nocturnal predator with pale gold eyes"))[-1]
    assert done["type"] == "done"
    assert [call["id"] for call in Engine.calls] == [
        "creature-validity", "wave-2-routing", "wave-3-structure",
        "wave-4-morphology", "wave-5-detail"
    ]
    assert all(call["questions"] for call in Engine.calls)
    assert all("eye_color" not in call["questions"] for call in Engine.calls)
    assert done["explicit_constraints"]["eye_color"]["value"] == "pale_gold"


def test_appearance_gate_prunes_or_unlocks_only_phenotype_questions():
    from backend.planning import planned_default
    neutral = {"concept_type": "ordinary", "needs_appearance": False}
    distinctive = {"concept_type": "ordinary", "needs_appearance": True}
    invented = {"concept_type": "invented", "needs_appearance": False}
    assert planned_default("primary_color", neutral) == "gray"
    assert planned_default("pattern", neutral) == "solid"
    assert planned_default("neck_adornment", neutral) == "none"
    assert planned_default("primary_color", distinctive) is None
    assert planned_default("pattern", distinctive) is None
    assert planned_default("neck_adornment", distinctive) is None
    assert planned_default("primary_color", invented) is None
    assert planned_default("adaptation", invented) is None


def test_absence_overrides_natural_family_defaults():
    assert inactive_value("wing_count", {"anatomy_family": "avian", "anatomy_mode": "natural", "has_wings": False}) == "none"
    from backend.semantics import derivation_inputs
    assert derivation_inputs("wing_count", {"anatomy_family": "avian", "anatomy_mode": "natural", "has_wings": False}) == {"has_wings": False}


def test_irrelevant_detail_questions_are_pruned_in_authored_order():
    from backend.forge import derived_values
    detail = next(genes for wave, _, genes in WAVES if wave == "detail")
    state = {"anatomy_family": "canine", "anatomy_mode": "natural", "body_plan": "quadruped",
             "arm_count": "none", "leg_count": "four", "has_wings": False, "has_tail": True,
             "has_horns": False, "has_tusks": False, "has_ears": True, "has_visible_eyes": True,
             "surface": "fur", "primary_color": "brown", "pattern": "solid"}
    derived = derived_values(detail, state, {})
    assert derived["hair_style"] == "none" and derived["hair_color"] == "inherit"
    assert derived["clothing"] == "none" and derived["clothing_color"] == "inherit"
    assert derived["horn_color"] == "inherit" and derived["wing_surface"] == "inherit"
    assert derived["hand_scale"] == 0.0 and derived["arm_length"] == 0.0


def test_transparent_colored_wings_are_not_a_transparent_body():
    for prompt in ("wolf with transparent blue wings", "wolf whose wings are transparent"):
        locked = extract_constraints(prompt)
        assert locked["wing_surface"]["value"] == "glass"
        assert "surface" not in locked
        assert "translucent" not in locked


def test_local_color_mask_preserves_an_identical_global_word():
    prompt = "blue dragon with blue eyes"
    contexts = forge.color_contexts(prompt, extract_constraints(prompt), [GENES["primary_color"]])
    assert contexts["primary_color"] == "blue dragon with eyes"


def test_readme_typed_genome_preserves_semantic_locked_and_derived_provenance(fake):
    done = collect(forge.generate("white invented creature with blue eyes and three legs without wings"))[-1]
    assert done["type"] == "done"
    decisions = {d["gene"]: d for d in done["decisions"]}
    for field, value, primitive, distribution in (
        ("body_plan", "quadruped", "choice", {"quadruped": .52, "radial": .48}),
        ("size", 2.0, "score", {"2": 1.0}),
    ):
        decision = decisions[field]
        assert done["genome"][field] == decision["value"] == value
        assert decision["primitive"] == primitive
        assert decision["origin"] == "inferred"
        assert decision["probabilities"] == distribution
        assert decision["request_id"]
    for field, value, origin in (
        ("eye_color", "cobalt", "explicit"),
        ("has_wings", False, "explicit"),
        ("wing_count", "none", "derived"),
    ):
        decision = decisions[field]
        assert done["genome"][field] == decision["value"] == value
        assert decision["origin"] == origin
        assert decision["probabilities"] == {}
        assert decision["evidence"]
    assert done["explicit_constraints"]["eye_color"]["value"] == "cobalt"


def test_readme_mutation_revisits_only_descendants_and_preserves_explicit_locks(fake):
    from backend.semantics import descendants

    original = collect(forge.generate("white invented creature with blue eyes and three legs", explore=True))[-1]
    before = copy.deepcopy(original["genome"])
    done = collect(forge.mutate(original["prompt"], original["genome"], original["decisions"], "property", "body_plan"))[-1]
    assert before["body_plan"] == "radial"
    assert done["genome"]["body_plan"] == "quadruped"
    affected = descendants("body_plan") | {"body_plan"}
    locked = original["explicit_constraints"]
    asked = {key for call in Engine.calls for key in call["questions"]}
    assert asked <= affected - set(locked)
    assert "archetype" not in asked  # Upstream identity is not regenerated.
    assert any(call["id"].startswith("cascade-") for call in Engine.calls)
    assert {change["gene"] for change in done["changes"]} <= affected - set(locked)
    for field, value in before.items():
        if field not in affected or field in locked:
            assert done["genome"][field] == value
    assert all(done["genome"][field] == fact["value"] for field, fact in locked.items())
    assert original["genome"] == before
