# The questions Jev is asked

Measured on 22 December 2026 with `jev-1.16.0`, on the 23 prompts in `tests/question-prompts.json` (11 creatures, 6 of them worded three ways).
Repeat it with `scripts/question_eval.py run NAME`, then `shuffle FOLDER` and `report FOLDER`.

## Before and after

| | Before | After |
| --- | --- | --- |
| Calls per creature | 4.83 | 3.04 (one named animal: 1; a cross: 2 or 3; an imagined creature: 4, one reached 5) |
| Questions per creature | 71 | 35, plus up to 4 (see below) |
| Input tokens per creature | 22,395 | 6,323, plus those 4 questions |
| Different questions asked over the whole set | 98 | 61, plus those 4 |
| Same answer in all three wordings, five creatures | 282 of 376 (75%) | 151 of 183 (83%) |
| Answers that changed with the wording, per creature | 18.8 | 6.4 |
| Same answer when a prompt is compared with one rewording, all pairs | 699 of 817 (86%) | 364 of 414 (88%) |
| Same answer with the options shuffled | 475 of 488 (97.3%) | 259 of 269 (96.3%) |
| Same answer when asked again unchanged | 85 of 87 (97.7%) | 261 of 269 (97.0%) |
| Prompts wrongly refused | 1 of 23 | 0 of 23 |

- Per question, stability rose only a little. The large gain is that far fewer unstable answers reach the creature.
- The three-wording rows leave out the shark-and-child creature, because the old gate refused one of its wordings.
- Shuffling changes about as many answers as asking twice. No lean towards the first option showed: of the answers that changed, 3 of 13 before and 3 of 10 after had been first.
- The "after" run had a bug: `menace`, `comfort`, `wear` and `quickness` were fixed at the middle level instead of asked. They are asked again now. Their stability was measured separately, on the first call only; the call count does not change, but the exact token count was not measured again.
- The creature that reached 5 calls did so because code had left some questions out of the first call. They are now all asked there, the whole-creature call is skipped once 5 calls are used, and a test covers the worst case. The same prompt then took 4 calls and 6,894 input tokens.
- The scheme of a stacked body moved from Jev to code after that run. The five crosses were run again with it (`questions-crosses-20261222-173501`).

## Rules that came from TypeSafe's documentation

- Jev reads literally, and extra context costs accuracy: each call sends the user's words, `built_from` when it matters, and only the settled answers those questions depend on. ([jaggedness](https://docs.typesafe.ai/model-jaggedness))
- A Score is not a measurement between two levels. `backend/levels.py` stores the most probable level as a whole number. On 217 reworded pairs that agreed 180 times, against 176 for the rounded mean. ([jaggedness](https://docs.typesafe.ai/model-jaggedness), [score](https://docs.typesafe.ai/primitives/score))
- Options say what they cover and what they do not. ([advanced primitives](https://docs.typesafe.ai/primitives/advanced))
- Independent facts are separate questions in one call: how much it walks, swims, crawls and flies. ([patterns](https://docs.typesafe.ai/patterns))
- Names, counts, owners of a single animal, legs, tails and coverings are found by code (`backend/crosses.py`, `backend/planning.py`).

## Questions asked now

"Visible" is how many of the ten test creatures the builder draws differently when only this answer changes. "Rewording" is how many creatures kept the answer in all three wordings (rows marked * compare pairs). "Shuffled" compares one shuffle.

| Question | Text | Visible | Rewording | Shuffled | Verdict | Note |
| --- | --- | --- | --- | --- | --- | --- |
| size | How big is the creature in `description`? | 9 of 10 | 4/6 | – | rewritten | For known animals it now asks "compared with usual" |
| bulk | How heavily is the creature in `description` built for its size? | 9 of 10 | 3/6 | – | rewritten | Same as size |
| leg_count | How many legs does the creature in `description` stand on? | 1 of 1 | – | 2/2 | rewritten |  |
| torso_length | How long is the body of the creature in `description`, without neck and tail? | 4 of 4 | 3/3 | – | rewritten |  |
| leg_length | How long are the legs of the creature in `description`? | 2 of 2 | 1/1 | – | rewritten |  |
| head_ratio | How big is the head of the creature in `description` compared with its body? | 4 of 4 | 3/3 | – | rewritten |  |
| neck_length | How long is the neck of the creature in `description`? | 4 of 4 | 3/3 | – | rewritten |  |
| horn_scale | How big are the horns or antlers of the creature in `description`? | 1 of 1 | – | – | rewritten | Reworded after the run; tried on two prompts only |
| wing_style | Which wings would the creature in `description` have? | 1 of 1 | – | 1/1 | rewritten |  |
| tail_style | Which tail, if any, fits the creature in `description`? | 3 of 3 | 2/3 | 4/4 | rewritten |  |
| tail_length | How long is the tail of the creature in `description`? | 0 of 1 | – | – | rewritten | Reworded after the run; tried on two prompts only |
| surface | What covers the body of the creature in `description`? | 3 of 3 | 2/3 | 4/4 | rewritten |  |
| primary_color | Which colour covers most of the body of the creature in `description`? | 4 of 4 | 1/3 | 4/4 | rewritten |  |
| secondary_color | Which second colour marks the belly and edges of the creature in `description`? | 4 of 4 | 3/3 | 5/5 | rewritten |  |
| pattern | Which markings does the coat or skin of the creature in `description` have? | 4 of 4 | 3/3 | 5/5 | rewritten |  |
| horn_color | Which colour does `description` give the horns or antlers of the creature? | 1 of 1 | – | 1/1 | rewritten | Reworded after the run; tried on two prompts only |
| tail_color | Which colour does `description` give the tail of the creature? | 1 of 1 | – | 1/1 | rewritten | Reworded after the run; tried on two prompts only |
| neck_adornment | What frames the neck of the creature in `description`? | 1 of 2 | 1/1 | 3/3 | rewritten |  |
| habitat | Which place does `description` put the creature in? | 10 of 10 | 6/6 | 11/11 | rewritten |  |
| climate | Which climate or season does `description` state or imply? | 9 of 10 | 6/6 | 11/11 | rewritten |  |
| life_stage | Which age does `description` give the creature itself? | 10 of 10 | 6/6 | 11/11 | rewritten |  |
| condition | Which body condition does `description` give the creature itself? | 9 of 9 | 6/6 | 10/10 | rewritten |  |
| role | What does the creature in `description` mainly do? | 9 of 9 | 4/6 | 10/10 | rewritten | Options cut from 10 to 6: the rest built the same body |
| medium | Where does the creature in `description` spend most of its life? | 10 of 10 | 5/6 | 11/11 | rewritten | 7 to 4 options, same reason |
| light_level | How much light is there where the creature in `description` lives? | 9 of 9 | 6/6 | 10/10 | rewritten | 5 to 4 options |
| main_sense | What does the creature in `description` find its way and its food with? | 9 of 10 | 3/6 | 10/11 | rewritten | Now names a default (sight) and a reason for each other sense |
| mouth | What is the mouth of the creature in `description` built to do? | 10 of 10 | 5/6 | 11/11 | rewritten | 7 to 6 options |
| defence | Which of these does `description` give the creature, or clearly need? | 10 of 10 | 4/6 | 11/11 | rewritten | 10 to 6 options; "None of these" is a real answer |
| contact | What are the ends of the limbs of the creature in `description` made for? | 8 of 9 | 5/6 | 8/10 | rewritten | Not asked for one real animal |
| bearing | How does the creature in `description` carry its body? | 10 of 10 | 5/6 | 11/11 | rewritten | Says when level applies; before, any of four was a guess |
| display | What do the colours of the creature in `description` do for it? | 4 of 4 | 1/3 | 4/5 | rewritten | 5 to 3 options; not asked when a real coat exists |
| menace | How would another animal react on meeting the creature in `description`? | visible (measured on the old set) | 5/6 | – | rewritten |  |
| comfort | How would a small child react on meeting the creature in `description`? | visible (measured on the old set) | 3/6 | – | rewritten | Unstable but visible, and one test prompt depends on it. Watch it |
| wear | How old and worn does the body of the creature in `description` look? | visible (measured on the old set) | 6/6 | – | rewritten | Not asked for one real animal |
| quickness | How fast is the creature in `description` when it moves? | visible (measured on the old set) | 3/6 | – | rewritten | Unstable but visible. Watch it |
| move_walk | How much does the creature in `description` walk or run on legs? | not read by the builder yet | 5/6 | – | new |  |
| move_swim | How much does the creature in `description` swim? | not read by the builder yet | 5/6 | – | new |  |
| move_crawl | How much does the creature in `description` crawl, creep or slither with its body on a surface? | not read by the builder yet | 5/6 | – | new |  |
| move_fly | How much does the creature in `description` fly? | not read by the builder yet | 5/6 | – | new |  |
| body_scheme | How is the whole body of the creature in `description` organised? | not read by the builder yet | 5/5 | 9/9 | new |  |
| cross_kind | How are the animals or people that make up the creature in `description` combined? | not read by the builder yet | 2/3 | 6/6 | new |  |
| owner_head | Whose head does the creature in `description` have: skull, face, ears and eyes? | not read by the builder yet | 3/3 | 5/5 | new |  |
| owner_torso | Whose chest and shoulders does the creature in `description` have, directly below the neck? | not read by the builder yet | 3/3 | 5/5 | new |  |
| owner_front_limbs | Whose arms or front legs does the creature in `description` have? | not read by the builder yet | 2/3 | 5/5 | new |  |
| owner_hind_limbs | Whose limbs carry the back or lower body of the creature in `description`? | not read by the builder yet | 2/2 | 4/4 | new |  |
| owner_skin | Whose skin, fur, feathers or scales cover most of the creature in `description`? | not read by the builder yet | 3/3 | 5/5 | new |  |
| owner_tail | Whose tail does the creature in `description` have? | not read by the builder yet | 1/1 | 4/4 | new |  |
| owner_extras | Whose wings or horns does the creature in `description` have? | not read by the builder yet | 1/1 | 2/2 | new |  |
| owner_posture | Whose way of standing does the creature in `description` have? | not read by the builder yet | 1/1 | 4/4 | new |  |
| owner_behaviour | Whose way of moving and behaving does the creature in `description` have? | not read by the builder yet | 2/3 | 5/5 | new |  |
| cross_seam | Where on the body does one of the animals or people in `built_from` turn into another on the creature in `description`? | not read by the builder yet | 2/3 | 4/5 | new |  |
| cross_spread | How far do the hair, skin or feathers of one of the animals in `built_from` reach into the other on the creature in `description`? | not read by the builder yet | 3/3 | – | new | Whole-body for a werewolf, 0 for nearly every stacked or swapped cross |
| feature | What would people remember first after seeing the creature in `description`? | not read by the builder yet | 4/6 | 10/11 | new | Kept because the owner asked for it; least settled of the new ones |
| wrongness | What about the body of the creature in `description` should feel wrong to someone who looks at it? | not read by the builder yet | 4/6 | 11/11 | new |  |
| believable | What must look completely real for the creature in `description` to work? | not read by the builder yet | 6/6 | 11/11 | new |  |
| unusual_material | Does `description` say that the body itself is made of something no animal is made of? | not read by the builder yet | 6/6 | – | new | Decides whether `surface` is asked for a cross |
| is_creature_request | Is this a request for a living being? | decides the sources or the winner | 12/12 * | – | rewritten |  |
| source_i | Is this doubtful name part of the body, or only something it meets? | decides the sources or the winner | 2/2 * | – | new |  |
| kind_i | Which particular kind of wolf, owl, snake? | decides the sources or the winner | 1/1 * | 3/3 | new |  |
| is_real_animal | Does it say outright which real animal it is? | decides the sources or the winner | 3/4 * | – | new | Counts only together with which_animal |
| which_animal | Which library animal is it? | decides the sources or the winner | 2/4 * | 1/4 | new | Unstable alone, so code needs p of .5 or more here too |
| best | Which whole creature fits best? | decides the sources or the winner | 3/6 * | 3/4 | new | Whole-creature comparison |

The new genes change nothing on screen until `bodyplan.py` and `phenotype.py` read them, so their effect is unproven.

## Questions no longer asked

The first 32 changed nothing on any creature. The other 30 were visible, and now follow from other answers: the body scheme, the sources, the owners or the family. A few (such as `eye_color` or `wing_scale`) are still asked when the user describes that part in words code cannot read.

| Question | Visible before | Rewording (pairs) | Shuffled |
| --- | --- | --- | --- |
| needs_morphology | 0 of 11 | 12/12 | – |
| needs_appearance | 0 of 11 | 12/12 | – |
| anatomy_family | 0 of 7 | 10/12 | 11/11 |
| strangeness | 0 of 11 | 7/12 | – |
| head_family | 0 of 5 | 5/6 | 5/5 |
| body_family | 0 of 5 | 5/6 | 5/5 |
| limb_family | 0 of 5 | 6/6 | 5/5 |
| appendage_family | 0 of 5 | 5/6 | 5/5 |
| diet | 0 of 11 | 10/11 | 10/11 |
| lifestyle | 0 of 11 | 10/11 | 10/11 |
| body_plan | 0 of 10 | 9/11 | 10/10 |
| has_tusks | 0 of 10 | 11/11 | – |
| body_shape | 0 of 11 | 9/11 | 11/11 |
| posture | 0 of 11 | 10/11 | 10/11 |
| stance | 0 of 11 | 10/11 | 11/11 |
| segmentation | 0 of 11 | 10/11 | 11/11 |
| symmetry | 0 of 11 | 11/11 | 11/11 |
| brow | 0 of 11 | 9/11 | – |
| shoulder_width | 0 of 11 | 10/11 | – |
| hip_width | 0 of 11 | 7/11 | – |
| face_structure | 0 of 10 | 10/11 | 10/10 |
| ear_style | 0 of 5 | 2/2 | 5/5 |
| hands | 0 of 4 | 6/6 | 4/4 |
| feet | 0 of 7 | 6/6 | 6/7 |
| hand_scale | 0 of 4 | 6/6 | – |
| expression | 0 of 10 | 10/11 | 10/10 |
| archetype | 0 of 7 | 8/8 | 7/7 |
| foreleg_style | 0 of 2 | 1/2 | 2/2 |
| leg_surface | 0 of 1 | 2/2 | 1/1 |
| leg_color | 0 of 1 | 2/2 | 1/1 |
| wing_pose | 0 of 1 | – | 1/1 |
| tail_surface | 0 of 1 | – | 1/1 |
| concept_type | 11 of 11 | 9/12 | 11/11 |
| temperament | 4 of 11 | 11/12 | 11/11 |
| species_like | 6 of 11 | 7/11 | 9/11 |
| has_wings | 9 of 9 | 10/11 | – |
| has_tail | 6 of 9 | 10/11 | – |
| has_fins | 4 of 10 | 11/11 | – |
| head_like | 5 of 5 | 6/6 | 5/5 |
| coat_like | 5 of 5 | 5/6 | 5/5 |
| limb_like | 4 of 5 | 6/6 | 5/5 |
| appendage_like | 2 of 7 | 7/8 | 7/7 |
| arm_count | 5 of 10 | 10/11 | 10/10 |
| limb_layout | 9 of 10 | 10/11 | 10/10 |
| muzzle_length | 7 of 11 | 9/11 | – |
| torso_width | 9 of 11 | 9/11 | – |
| head_shape | 10 of 11 | 11/11 | 11/11 |
| muzzle_width | 9 of 11 | 11/11 | – |
| ear_scale | 3 of 5 | 2/2 | – |
| eye_scale | 8 of 9 | 7/7 | – |
| arm_length | 1 of 4 | 6/6 | – |
| horn_finish | 2 of 2 | – | 2/2 |
| movement | 10 of 10 | 8/11 | 10/10 |
| adaptation | 6 of 6 | 4/5 | 5/6 |
| has_horns | 9 of 9 | 9/11 | – |
| has_ears | 4 of 7 | 7/7 | – |
| has_visible_eyes | 3 of 5 | 4/5 | – |
| eye_count | 3 of 3 | 1/1 | 3/3 |
| wing_count | 3 of 3 | 1/1 | 3/3 |
| wing_scale | 3 of 3 | 1/1 | – |
| neck_adornment_scale | 2 of 4 | 4/4 | – |
| horn_style | 1 of 1 | – | 1/1 |

## Letting Jev choose between whole creatures

Known examples, each asked in two orders:

| Test | Pictures | Short descriptions |
| --- | --- | --- |
| Ten pairs with one clear right answer (stripes, antlers, six legs, stone, build, neck, ...) | 20 of 20 | 20 of 20 |
| One right picture among four | 20 of 20 | not tested |

Both are sensible when the difference is clear. The weakest picture results were "guards a drowned church" (.44 and .57) and "frighten a shark, comfort a child" (.54 and .70).

The generator uses descriptions, because the server cannot render. It compares only when the two leading answers to a visible question are within .15, and shows Jev only what differs. On ten real close calls the pick was the same in both orders nine times, but often with a probability under .5, so a rival must beat the first answer by more than .1. In the final run 11 of 23 creatures needed this extra call and 3 were changed by it. Whether those 3 look better has not been judged by a person.
