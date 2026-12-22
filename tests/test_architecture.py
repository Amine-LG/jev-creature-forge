import copy
from pathlib import Path
import pytest

from backend.anatomy_contract import resolve_anatomy, validate_anatomy
from backend.constraints import constraint_support, extract_constraints, resolve_constraint_support
from backend.families import FAMILIES, family_value
from backend.schema import GENES, WAVES
from backend.semantics import graph_issues, state_issues


def test_renderer_has_no_species_name_special_cases():
    source = "\n".join((Path(__file__).parents[1] / "static" / name).read_text()
                       for name in ("renderer.js", "anatomy.js"))
    species = ("lion", "tiger", "cheetah", "camel", "moose", "giraffe",
               "shoebill", "seahorse", "stegosaurus")
    assert not any(__import__("re").search(rf"\b{name}\b", source, __import__("re").I)
                   for name in species)


def test_dependency_graph_has_no_cycles_missing_parents_or_same_stage_dependencies():
    assert graph_issues() == []
    settled = set()
    for _, _, genes in WAVES:
        for gene in genes:
            assert set(__import__('backend.schema', fromlist=['GENE_DEPENDENCIES']).GENE_DEPENDENCIES[gene.id]) <= settled
        settled.update(g.id for g in genes)


def test_every_question_is_atomic_and_free_of_llm_prompting_conventions():
    banned = ('you are ', 'think step by step', 'chain of thought', 'return json', 'output format', 'example:')
    for gene in GENES.values():
        text = gene.instructions.lower()
        assert text.strip().endswith(('?', '.'))
        assert not any(phrase in text for phrase in banned), gene.id
        if gene.options:
            assert len(gene.options) == len(set(gene.options))
        if gene.scale:
            assert 2 <= len(gene.scale) <= 10


def test_exclusive_slots_have_one_owner_even_for_hybrid_sources():
    genome={'anatomy_family':'generalized','head_family':'ape','body_family':'ungulate',
            'limb_family':'avian','appendage_family':'dragon','has_tail':True,'has_wings':True,
            'has_horns':False,'has_ears':True,'has_visible_eyes':True}
    resolved=resolve_anatomy(genome)
    assert resolved['slots']['nose']['owner'] == resolved['slots']['mouth']['owner'] == 'ape'
    assert resolved['slots']['torso']['owner'] == 'ungulate'
    assert validate_anatomy(genome,resolved) == []


def test_stale_descendant_detection_preserves_explicit_fact_semantics():
    genome={'body_plan':'biped','leg_count':'two'}
    decisions=[{'gene':'body_plan','depends_on':[],'dependency_values':{}},
               {'gene':'leg_count','depends_on':['body_plan'],'dependency_values':{'body_plan':'quadruped'}}]
    assert 'Stale descendant: leg_count' in state_issues(genome,decisions,{})


def test_constraint_support_discloses_supported_and_unsupported_details():
    prompt='a white animal with blue front legs and five heads'
    locks=extract_constraints(prompt)
    status=constraint_support(prompt,locks)
    assert locks['front_leg_color']['value']=='cobalt'
    assert any(x['status']=='supported' and x['field']=='front_leg_color' for x in status)
    assert any(x['status']=='unsupported' and 'heads' in x['phrase'] for x in status) and locks['head_count']['value']=='three'
    assert extract_constraints('a two-headed wolf with nine tails')['tail_count']['value']=='nine'
    upright=resolve_constraint_support(status,{'body_plan':'biped'})
    assert any(x['status']=='partially_supported' and x['field']=='front_leg_color' for x in upright)


@pytest.mark.parametrize("prompt,head,body,count,ear,leg", [
    ("An animal with crocodile face and cat body with 5 legs and red ears and blue legs", "crocodilian", "feline", "five", "crimson", "cobalt"),
    ("A wolf body with dragon face, 3 legs, green ears and yellow legs", "dragon", "canine", "three", "emerald", "yellow"),
    ("A bird body with cat face, 7 legs, white ears and black legs", "feline", "avian", "seven", "white", "black"),
])
def test_literal_hybrid_slots_counts_and_regional_colors(prompt, head, body, count, ear, leg):
    locks = extract_constraints(prompt)
    genome = {key: value["value"] for key, value in locks.items()}
    anatomy = resolve_anatomy(genome)["slots"]
    assert anatomy["head"]["owner"] == head
    assert anatomy["torso"]["owner"] == anatomy["limbs"]["owner"] == body
    assert genome["leg_count"] == count
    assert genome["has_ears"] is True and genome["ear_color"] == ear
    assert genome["leg_color"] == leg


def test_visible_eyes_are_a_derived_family_default():
    assert all(family_value("has_visible_eyes", {"anatomy_family": family, "anatomy_mode": "modified"}) is True
               for family in FAMILIES)
    assert family_value("eye_count", {"anatomy_family": "generalized", "anatomy_mode": "modified"}) == "two"
