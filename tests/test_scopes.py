"""Architecture invariants. Authored protocol responses are not Jev evaluations."""
import copy
import pytest
from backend import forge
from backend.constraints import extract_constraints
from backend.scopes import extract_properties, semantic_evidence, attachment_questions, bind_attachments, validate_properties, unresolved_targets, unresolved_requests
from backend.schema import GENES
from test_semantics import Engine, Ledger, collect


@pytest.mark.parametrize('slot', ['eyes','ears','tail','left leg','right arm','left wing','nose','neck','head'])
@pytest.mark.parametrize('modifier,prop', [('red','color'),('glass','material'),('transparent','transparency'),('matte','finish')])
def test_child_properties_never_become_body_locks(slot,modifier,prop):
    text=f'a creature with {modifier} {slot}'
    facts=extract_properties(text)
    assert len(facts)==1 and facts[0]['target']!='body'
    locked=extract_constraints(text)
    assert not {'primary_color','surface','translucent','finish'} & locked.keys()
    assert modifier not in semantic_evidence(text,facts)


@pytest.mark.parametrize('phrase', ['red creature','creature with a red body','entire creature is red'])
def test_only_body_address_can_lock_body_color(phrase):
    assert extract_constraints(phrase)['primary_color']['value']=='crimson'


def test_bilateral_index_and_magnitude_facts_remain_separate():
    facts=extract_properties('creature with huge legs and green left leg and brown right leg and black left arm and pink right arm and blue third leg')
    assert {(f['target'],f['side'],f['index'],f['property'],f['value']) for f in facts}=={
        ('leg',None,None,'length',4.),('leg','left',None,'color','emerald'),('leg','right',None,'color','brown'),
        ('arm','left',None,'color','black'),('arm','right',None,'color','pink'),('leg',None,2,'color','cobalt')}
    validate_properties(facts)


def test_ambiguous_attachment_is_a_bounded_choice_not_a_global_default():
    prompt='a creature with ears that gleam brightly in the sunlight red'
    facts=extract_properties(prompt)
    assert facts[0]['target']=='unresolved'
    q=attachment_questions(prompt,facts)['attachment_0']
    assert q['type']=='choice' and set(q['criteria'])=={'ear','unclear'}
    bind_attachments(prompt,facts,{'attachment_0':{'choice':'ear','probabilities':{'ear':.79,'unclear':.21}}},'recorded-request')
    assert facts[0]['target']=='ear' and facts[0]['binding']['origin']=='inferred'
    assert 'primary_color' not in extract_constraints(prompt,facts)


def test_global_semantic_state_cannot_see_child_color_material_or_magnitude():
    for property_text in ['red eyes','glass ears','huge legs','transparent wings']:
        prompt=f'an animal with {property_text}'
        locks=extract_constraints(prompt)
        state=forge.semantic_state(prompt,{},locks,[GENES['surface'],GENES['bulk'],GENES['primary_color']])
        assert property_text.split()[0] not in str(state)


@pytest.mark.parametrize('bad', [{'index':12},{'value':'<svg onload=alert(1)>'},{'property':'execute'},{'side':'up'}])
def test_import_rejects_invalid_scoped_data(bad):
    fact=extract_properties('animal with blue ears')[0]
    with pytest.raises(ValueError):validate_properties([{**fact,**bad}])


class ProtocolEngine(Engine):
    overrides={}
    async def evaluate(self,spec,model):
        row=await super().evaluate(spec,model)
        for key,value in self.overrides.items():
            if key not in spec['questions']:continue
            primitive=spec['questions'][key]['type']
            row['response']['answers'][key]=({'noul':value} if primitive=='noul' else
                {'score':value,'probabilities':{str(value):1.}} if primitive=='score' else
                {'choice':value,'probabilities':{value:1.}})
        return row


@pytest.fixture
def protocol(monkeypatch,tmp_path):
    monkeypatch.setenv('TYPESAFE_API_KEY','offline-protocol-fixture')
    monkeypatch.setattr(forge,'ARTIFACTS',tmp_path)
    monkeypatch.setattr(forge,'SemanticEngine',ProtocolEngine)
    monkeypatch.setattr(forge,'BudgetLedger',Ledger)
    ProtocolEngine.overrides={}
    return ProtocolEngine


@pytest.mark.parametrize('prompt,sources', [('a dog',['domestic_dog']),('a dog with blue ears',['domestic_dog']),('a dog with a crocodile face',['domestic_dog','nile_crocodile'])])
def test_routing_prunes_irrelevant_questions_and_preserves_scope(protocol,prompt,sources):
    done=collect(forge.generate(prompt))[-1]
    assert done['type']=='done' and done['genome']['sources']==sources
    questions={k for call in protocol.calls for k in call['questions']}
    assert not {'head_family','body_family','limb_family','appendage_family','species_like','wing_style','horn_style','wing_scale','primary_color','leg_count','body_plan','movement'} & questions
    if len(sources)==1:                                           # a named animal: its body is a fact, one call asks how it lives
        assert len(protocol.calls)==1 and 'cross_kind' not in questions and 'body_scheme' not in questions
        assert done['genome']['owner_head']=='domestic_dog'
    else:                                                         # the head was given in words, so only the other owners are asked
        assert len(protocol.calls)<=3 and 'owner_head' not in questions and 'owner_skin' in questions
        assert done['genome']['owner_head']=='nile_crocodile'
    for key,entry in done['explicit_constraints'].items():assert done['genome'][key]==entry['value']


def test_an_imagined_creature_is_asked_about_its_body_and_covering(protocol):
    protocol.overrides={'body_scheme':'standing_on_legs','leg_count':'four'}
    done=collect(forge.generate('an animal adapted to browsing vegetation high above the ground'))[-1]
    qs={k:q for call in protocol.calls for k,q in call['questions'].items()}
    assert qs['neck_length']['type']==qs['leg_length']['type']=='score'
    assert len(qs['neck_length']['criteria'])==5
    assert not any(k.startswith('owner_') for k in qs) and 'cross_kind' not in qs
    assert done['genome']['sources']==[] and done['genome']['head_family']=='generalized'
    # This verifies routing, not the correctness of Jev's ecological inference.


def test_stored_regional_facts_survive_dependency_mutation(protocol):
    protocol.overrides={'concept_type':'invented'}
    done=collect(forge.generate('an invented creature with red eyes'))[-1]
    facts=copy.deepcopy(done['genome']['scoped_properties'])
    mutated=collect(forge.mutate(done['prompt'],done['genome'],done['decisions'],'property','body_scheme'))[-1]
    assert mutated['genome']['scoped_properties']==facts
    assert mutated['genome']['eye_color']=='crimson'


def test_unparsed_local_wording_unlocks_only_the_mentioned_slot_for_jev():
    exact='a dog with blue ears and huge legs'
    exact_facts=extract_properties(exact)
    assert unresolved_targets(exact,exact_facts)==set()

    semantic='a dog with gigantic droopy ears and turquoise left leg'
    semantic_facts=extract_properties(semantic)
    assert unresolved_targets(semantic,semantic_facts)=={'ear','leg'}



def test_semantic_requests_preserve_side_specificity():
    semantic='a dog with turquoise left leg and maroon right leg'
    requests=unresolved_requests(semantic,extract_properties(semantic))
    assert {(r['target'],r['side']) for r in requests}=={('leg','left'),('leg','right')}
    from backend.planning import force_semantic_question
    state={'_semantic_requests':requests}
    assert not force_semantic_question('left_leg_color',state)      # the 3D body has no separate left and right colour, so asking would change nothing
    assert not force_semantic_question('leg_color',state)
    assert not force_semantic_question('leg_count',state)
    whole='a dog with a turquoise tail'
    assert force_semantic_question('tail_color',{'_semantic_requests':unresolved_requests(whole,extract_properties(whole))})


def test_local_semantic_evidence_does_not_cross_bilateral_sides():
    from backend.scopes import local_semantic_evidence, field_address
    prompt='a dog with turquoise left leg and maroon right leg'
    facts=extract_properties(prompt)
    left=local_semantic_evidence(prompt,facts,field_address('left_leg_color')).lower()
    right=local_semantic_evidence(prompt,facts,field_address('right_leg_color')).lower()
    assert 'turquoise' in left and 'maroon' not in left
    assert 'maroon' in right and 'turquoise' not in right

def test_long_regional_prompt_never_creates_a_body_color_lock():
    prompt='Build me a dog with red tails and yellow ears and huge legs and green left leg and brown right leg and black left arm and pink right arm'
    locked=extract_constraints(prompt)
    assert 'primary_color' not in locked
    assert locked['tail_color']['value']=='crimson'
    assert locked['ear_color']['value']=='yellow'
    assert locked['left_leg_color']['value']=='emerald'
    assert locked['right_leg_color']['value']=='brown'
    assert locked['left_arm_color']['value']=='black'
    assert locked['right_arm_color']['value']=='pink'
    assert locked['leg_length']['value']==4.


def test_parts_of_a_named_animal_are_facts():
    from backend.planning import planned_default
    known=lambda key,animal: planned_default(key,{'sources':[animal]})
    assert known('has_wings','golden_eagle') is True and known('has_wings','grey_wolf') is False
    assert known('leg_count','goliath_birdeater')=='eight' and known('leg_count','boa_constrictor')=='none'
    assert known('body_scheme','common_octopus')=='ring_of_arms' and known('body_scheme','human')=='upright_two_legs'


def test_local_animal_sources_are_scoped_and_do_not_replace_base_creature():
    prompt = ('a dog with huge elephant ears, big red owl eyes, giraffe neck and scorpion tail '
              'and tiny blue front legs and other legs are red and green small wings')
    facts = extract_properties(prompt)
    sources = {(f['target'], f['value']) for f in facts if f['property'] == 'source_family'}
    assert sources == {('ear','proboscidean'), ('eye','strigiform'), ('neck','giraffid'), ('tail','scorpion')}
    values = {(f['target'], f['property']): f['value'] for f in facts if f['property'] != 'source_family'}
    assert values[('ear','size')] == 4.0
    assert values[('eye','size')] == 3.0
    assert values[('eye','color')] == 'crimson'
    assert values[('wing','size')] == 1.0
    assert values[('wing','color')] == 'emerald'
    locked = extract_constraints(prompt, facts)
    assert locked['archetype']['value'] == 'canine'
    assert locked['anatomy_family']['value'] == 'canine'
    assert locked['eye_scale']['value'] == 3.0
    assert locked['tail_style']['value'] == 'scorpion'
    assert locked['front_leg_color']['value'] == 'cobalt'
    assert locked['leg_color']['value'] == 'crimson'
    assert 'primary_color' not in locked


def test_nose_source_does_not_drag_sibling_head_parts_with_it():
    prompt = 'a dog with the nose of an elephant'
    facts = extract_properties(prompt)
    source = [f for f in facts if f['property'] == 'source_family']
    assert [(f['target'], f['value']) for f in source] == [('nose','proboscidean')]
    locked = extract_constraints(prompt, facts)
    assert locked['archetype']['value'] == 'canine'
    assert locked.get('head_family', {'value':'canine'})['value'] == 'canine'
    assert not any(f['target'] == 'ear' and f['property'] == 'source_family' for f in facts)


def test_side_specific_anatomy_sources_stay_on_the_requested_slot():
    facts=extract_properties('a dog with a right elephant ear and left owl eye')
    sources={(f['target'],f['side'],f['property'],f['value']) for f in facts if f['property']=='source_family'}
    assert sources=={('ear','right','source_family','proboscidean'),('eye','left','source_family','strigiform')}
    assert all(f['status']=='supported' for f in facts if f['property']=='source_family')


def test_fine_grained_whole_head_source_uses_a_valid_construction_contract():
    facts = extract_properties('a wolf body with an owl head and owl eyes')
    locked = extract_constraints('a wolf body with an owl head and owl eyes', facts)
    assert locked['head_family']['value'] == 'avian'
    assert any(f['target'] == 'head' and f['value'] == 'strigiform' for f in facts)
