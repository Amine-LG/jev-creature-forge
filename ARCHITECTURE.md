# Architecture: Jev judges, code builds

Creature Forge shows what Jev is for: judgment inside software. The 3D is how people see the judgments.

## The law

| Jev decides | Code decides |
|---|---|
| Everything that needs meaning, taste or interpretation: what is asked for, what it is about, which shape suits it, whether it suits it | Everything with a provable answer: geometry, joints, balance, collisions, counts, what can attach where, and turning a choice into a shape |

1. The same answers and the same library give exactly the same creature. `compile()` is a pure function.
2. Code may take impossible options away **before** Jev chooses. After that it changes nothing without a line in the tree that says so.
3. No conclusions in code: no `if elephant`, no words that lead to parts, no table from an animal to a finished body, no written refusals.
4. The fixed rules that remain (physics, joint limits, safety, what you tapped yourself) stand in one short file, `backend/rules.py`. Each has a name, and when one acts, the tree shows it as "code rule".

## The library describes itself

`library/*.json` holds everything Jev can choose. One entry:

```json
{"id": "lantern_jaw", "region": "head",
 "looks": "A round dark head that is nearly all mouth, with needle teeth and a small light on a stalk",
 "good_for": ["draw others close", "swallow large things"],
 "suggests": ["deep water", "hunger", "patience"],
 "attaches": ["any"],
 "build": [{"do": "head", "from": "humpback_anglerfish"}]}
```

- `looks` is what Jev reads when it chooses a shape. `good_for` are the jobs this shape can do. `suggests` helps where two shapes look alike.
- `attaches` names what a body must have: `any`, or features of the body such as `limbs`, `back`, `neck`, `water`.
- `build` is a list of building orders, the same orders that edits and taps use.
- Bodies also say `stands`, `moves`, `senses` and `has` (what other parts can attach to).
- The options for "which job" are all `good_for` texts of the entries that can attach. The options for "which shape" are their `looks`. No question lists a shape in code.

**Proof:** `tests/test_library.py` adds an entry to a copy of the library and nothing else. The new shape is then offered, can be chosen and is built, and its new job is offered as well.

Files: `bodies`, `heads`, `eyes`, `crowns` (horns, ears, feelers), `arms`, `legs`, `tails`, `backs` (wings, shells, humps, spines), `skins`, `colours`, `patterns`, `growths`, `essence` (purposes, feelings, features, beliefs), `tempers`, `ages`, `voices`, `movements`, `dances`, `habitats`. The 191 measured animals stay in `backend/species.json`; the special parts of each (trunk, tusks, shell, hump, pincers) move there from tables in code.

## The levels

`description` is always the words as typed. Each level sees only the answers named under "sees".

### Round 1: intent and essence. Sees: the words

| Id | Question | Options |
|---|---|---|
| kind | What does `description` ask for? | a real animal or person; a mixture of animals or people; an invented being; an idea, a feeling, a thing or a place as a creature; no creature at all |
| group_1, _2, _3 | What kind of animal or person is the (first, second, third) one that `description` names as part of the creature? | the groups of the library, or none |
| purpose | What is the creature in `description` there to do? | essence.purposes |
| feeling | How should people feel when they meet the creature in `description`? | essence.feelings |
| feature | What about the creature in `description` should nobody forget? | essence.features |
| believable | What must stay believable about the creature in `description`? | essence.beliefs |
| speaks_(region) | Does `description` say anything about the creature's (region)? | yes or no |
| number_n | What does the number "(n)" in `description` count? Only asked when code finds a number. | the regions that can be counted, or something else |

### Round 2: which animals, how it lives, what the words say. Sees: round 1

| Id | Question | Options |
|---|---|---|
| animal_1 … | Which of these is the (first) animal or person that `description` names? If it is not here, which is closest? | the members of the chosen group; of two groups when they were close |
| animal_1_same | Is it really one of these? | yes or no |
| (detail)_(region) | Only for regions the words speak of: which colour, what is it made of, how big, how many, what kind, whose? Always with "`description` does not say". | library |
| stands | How does a creature that is there to (purpose) hold itself up? | every `stands` of the bodies |
| moves | How does it get from place to place? | every `moves` |
| senses | How does it notice the world? | every `senses` |

A real animal ends here: its temper, age, voice, movement, dance and place are asked in this round, because its body is a measured fact and not a matter of taste.

### Round 3: the body and the jobs. Sees: essence, stands, moves, senses

| Id | Question | Options |
|---|---|---|
| body | Which of these bodies suits this creature best? | bodies that stand the chosen way (both ways when they were close) |
| job_(region) | What is the (region) of this creature there to do? | all `good_for` of the shapes that can attach there |
| whose_(region) | Mixtures only: whose (region) does the creature in `description` have? | the animals named |
| joined | Mixtures only: how are they joined? | grown together; one on top of the other; clearly two halves |

Regions the words already settled are not asked again.

### Round 4: shapes and character. Sees: essence, body, the job of that region

| Id | Question | Options |
|---|---|---|
| shape_(region) | This creature's (region) is there to (job). Which of these does that best? | `looks` of the shapes that can attach to this body |
| skin, colour, second_colour, pattern, growth | What covers it? Which colour says most about it? … | library |
| size, weight, age, temper, voice, movement, dance, habitat | one question each | library |
| habitat_fits | Is one of these places really where it belongs? | yes or no |
| name, ratings | the card | |

### Round 5: does it hold together? Sees: essence and the finished list of parts

| Id | Question | Options |
|---|---|---|
| fits_(part) | People should feel (feeling) and it is there to (purpose). Does (looks of the part) suit such a creature? | yes or no |
| better_(part) | If its (region) had to change, which of these would suit it better? | the other shapes |

Code takes the part with the lowest `fits`. Below one half it is exchanged once, for the answer to `better`. Both the first choice and the second look stay in the tree.

Rounds: a real animal 2, a mixture 4, an invented being or an idea 5.

## Uncertainty

`policy(probabilities)` in `backend/rules.py`, one function for every choice:

- **clear**: the winner leads by a good margin. It is taken.
- **close**: the second is near. What can combine is blended (colours, skins, neighbouring levels). Everything else takes the winner and offers the second with one tap.
- **flat**: no option stands out from chance. The winner is taken, and the question is logged in `flat.jsonl`, to be rewritten or deleted.

A Score names one of a few levels. It is never a measurement.

## Edits

The same levels, two requests.

1. For every region: does `request` speak of it, and should it be there afterwards (yes, no, not mentioned)? Does `request` leave open what should change, as in "lonelier"? Then also: purpose, feeling, feature and believable after the request.
2. Details for the touched regions only. For an open wish: which regions should express it (the essence and the present parts are in the state), then their job and shape.

`compile` compares the end state with the present creature: missing is added, different is changed, unwanted is removed, and what is already true is said kindly.

## What people see

Every decision is one row: `{id, level, region, ask, options: [{key, text, p}], winner, second, state: clear|close|flat, source: jev|words|tap|code, did, part}`. `did` is what code did with it, in plain words, written by the function that did it. The rows are saved with the creature.

- While forging, rows arrive level by level.
- "How Jev made this": a summary made of the real rows, then the whole tree. A row lights up its part; a part shows its rows.
- "What if?": the saved answers with one winner exchanged go through `compile` again. No call. Later answers stay as they were, and the page says so.
- One line of facts: model, calls, time, cost. The raw requests and answers are behind the developer view.

## Where I left the order of the plan

1. **Intent and essence share a round.** The essence is asked about the words; it does not need the kind.
2. **The words come first.** What you wrote about a part is settled in round 2 and never asked again as a matter of taste.
3. **Two steps to the body.** First how it stands, moves and senses, then only the bodies that can do that.
4. **Surface and character share round 4 with the shapes.** They follow from the essence, not from the exact horn.
5. **The check and its remedy are one request.** Otherwise it would be six rounds.
6. **A real animal skips the regions.** Someone who asks for a wolf wants a wolf.

## What goes

- `backend/bodies.py`, `backend/firstwords.py`, the word rules in `special.py` (lines 147 to 204), and what only they used in `constraints.py`, `scopes.py`, `planning.py` and `schemes.py`.
- Tables from animals to parts: `ELEPHANTS`, `TURTLES`, `NOSES`, `TUSKS`, `BACKS`, `HUMPS`, `OWLS`, `RHINO`, `GREAT`, `EARS`, `FLIERS`, `LEATHER`, `NECKS`. They become fields of the animals.
- Questions about things nobody sees: menace, comfort, role, medium, light, main sense, mouth, defence, contact, bearing, display, quickness, climate, condition. Purpose, feeling, senses and jobs replace them.
- Places in the edits where code corrected Jev: thresholds from 65 to 95 %, "a duck's beak becomes a bill", "crown means golden horns", at most four parts for a feeling.

## Proof

| Claim | How it is measured |
|---|---|
| Influence | Exchange every answer, draw, measure the visible difference. Questions that change nothing are deleted |
| Matching | A fresh judge gets 12 shuffled creatures and 12 prompts, built from Jev's, default and random answers |
| Words | Ideas that name no animal and no body part |
| No hidden knowledge | `tools/test/names.py` looks for animal names outside data and tests |
| Repeat | The same saved answers give the same creature, byte for byte |
