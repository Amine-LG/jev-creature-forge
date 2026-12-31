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

Files of shapes, one for each region (`regions.json` names them): `heads`, `necks`, `eyes`, `crowns` (horns, ears, feelers), `arms`, `legs`, `tails`, `backs` (wings, shells, humps, spines). `bodies` holds the bodies, `parts` the parts that words can speak of. Surface and character: `skins`, `colours`, `patterns`, `growths`, `sizes`, `weights`, `ages`, `tempers`, `voices`, `movements`, `dances`, `habitats`. What the creature is about: `purposes`, `feelings`, `features`, `beliefs`. Things that are not painted on the body: `garments`, `worn`, `hair`. Others: `groups` (animals and people by kind), `traits` (what a stand-in animal lacks), `forms` (faces of their own), `stand_ins` (what comes closest to a thing that cannot be built), `names` and `words`. The 191 measured animals are in `backend/species.json`; what is special about each (trunk, tusks, shell, hump) is a field of that animal (`tools/species/rows.txt`).

### Things with a builder of their own

| What | Data | Built by | Rule of the code |
|---|---|---|---|
| Neck | `necks.json`; a region like head or tail, so it is chosen, named in words and changed by hand like the others | `static/forge3d/assembly/neck.js` suits the neck to the head it carries | |
| Clothes | `garments.json`, four stuffs | `skin/garments.js`: a layer of its own over the skin, never paint on it | Where a person's skin or figure would show, there are clothes (`decent`) |
| Worn and held things | `worn.json` | `skin/wear.js`: a mesh for each, fitted by what is measured on this body | One thing at each place, four at most: whatever Jev found surer than nothing |
| Hair and beard | `hair.json` | `skin/tresses.js`: grown over the measured skull | Only on a human head |
| Machines | `machines.json`: a body of `things.json` with the field `machine` is put together from it, place by place (build, head, lights, aerial, hands, finish …). `set` holds numbers for the builder, `paint` colours and wear | `machine/robot.js` builds hard pieces, each on one bone of the skeleton of a person; `machine/plate.js` paints them; the lights of its face are `machine/face.js` (High) and `machine/lights.js` | Nothing grows on it. An order for something it cannot have ends with one sentence (`backend/machines.py`) |
| Faces of their own | `forms.json` | `assembly/forms.js` pushes a sculpted head into another shape | |

## The levels

`description` is always the words as typed. Each level sees only the answers named under "sees".

**Important choices are asked in several wordings.** Kind, the four of the essence, how it stands, the body, the shape of each main part, the design and the most surprising design go out two or three times in the same request, each wording with its options in another order. Code takes the average. Every single answer stays with the question (`ways`) and in the tree. On twelve ideas the average named another winner than the first wording for 16 of 32 shapes of main parts, 3 of 12 feelings, 3 of 12 ways to stand, 1 of 12 bodies and no kind. The first wording of a shape asks for its job, the others ask what tells people most about the words: that is where a flower for the first day of spring comes from.

Every question word for word: [docs/questions.md](docs/questions.md), written from the code.

### Round 1: intent and essence. Sees: the words

| Id | Question | Options |
|---|---|---|
| kind, meant | What does `description` ask for? Does it say itself that it is a real animal or a person? | a real animal or an ordinary person; a role or a character with a story; a mixture of animals or people; an invented being; an idea, a feeling, a thing or a place as a creature; no creature at all |
| group_1, _2, _3 | What kind of animal or person is the (first, second, third) one that `description` names as part of the creature? | the groups of the library, or none |
| purpose | What is the creature in `description` there to do? | purposes |
| feeling | How should people feel when they meet the creature in `description`? | feelings |
| feature | What about the creature in `description` should nobody forget? | features |
| believable | What must people believe about the creature in `description`? | beliefs |
| speaks_(part) | Does `description` itself say anything about the creature's (part)? For the 22 parts of `library/parts.json` | not mentioned; yes, that it has it or what it is like; yes, that it does not have it |
| number_n | What does the number "(n)" in `description` count? Only asked when code finds a number. | the parts that can be counted, or something else |

### Round 2: which animals, how it lives, what the words say. Sees: round 1

| Id | Question | Options |
|---|---|---|
| animal_1 … | Which of these is the (first) animal or person the creature is or is made from, or else the one most like it? | the members of the chosen group; of two groups when they were close |
| animal_1_same | Is it really one of these? | yes or no |
| (detail)_(part) | Only for parts the words speak of: which colour, what is it made of, how big, how many, what kind, whose? Always with "`description` does not say". | library |
| stands | Invented beings, ideas and mixtures: how does it hold itself up, to do what it is there for? | every `stands` of the bodies |
| stance | Real animals: do the words themselves say that it holds itself in another way? | no; every `stands` |
| moves | How does it get from place to place? | every `moves` |
| senses | How does it notice the world? | every `senses` |
| size, weight | Invented beings and ideas: how big, how heavily built? | library |
| rest | Mixtures only: does one animal have the whole body, except for single parts that come from another one? | no; yes, the first; yes, the second |
| usual_size, usual_weight | Known animals only: does `description` say how big or how heavily built it is, against others of its kind? | not said; smaller; bigger; … |

A real animal ends here: its temper, age, voice, movement, dance, place, what it wears, its name and its ratings are asked in this round, because its body is a measured fact and not a matter of taste.

### Round 3: the body and the jobs. Sees: essence, stands, moves, senses, size, weight

| Id | Question | Options |
|---|---|---|
| body | Invented beings and ideas: which of these bodies suits this creature best? | bodies that stand the chosen way, then those of the next likely ways until eight are on offer |
| job_(region) | What should the (region) of this creature be able to do, above all? | all `good_for` of the shapes that can attach there |
| whose_(part) | Mixtures only, for parts the words left open: whose (part) should it have? | the animals that have such a part; nobody's |
| known_1, known_2 | Mixtures only: which part shows people at once that it is partly (animal)? | the parts this animal has |
| joined | Mixtures only: how are they joined? | grown together; one on top of the other; clearly two halves |

Regions the words already settled are not asked again. A mixture is asked its character, clothes, name and ratings in this round too.

When `rest` is clear and the words say which parts come from the other animal, nobody is asked whose, how joined or known by what: everything else is the one animal's, and it stands in its own way.

**An animal that was never measured** ("a ladybird") stands on the body of the closest one. Then Jev is asked about the real animal in this round: main colour, second colour, pattern, covering, and what it has that the stand-in lacks (`lacks_`).

### Round 4: shapes and character. Sees: essence, the two best bodies, the job of that region

| Id | Question | Options |
|---|---|---|
| shape_(region) | The (region) of this creature should above all (job). Which of these does that best and suits it? | shapes that can attach to the best body: those that do the job, then the next likely jobs, until 8 are on offer (24 for a main part). Jev also reads what each `suggests` |
| other_(region) | The same, supposing it had the second best body | the shapes for that body |
| skin, colour, second_colour, pattern, growth | What covers it? Which colour says most about it? … | library |
| age, temper, voice, movement, dance, habitat | one question each | library |
| dressed | A character with a story only: would it wear clothes? | yes or no |
| outfit, outfit_stuff, garment | When a body may wear clothes: which, of what, in which colour? | garments; stuffs; colours |
| worn_(place), tint_(place) | Head, face, neck, back or waist, and hand, each judged by itself: what would it wear or hold so that one sees who it is, and in which colour? | nothing, or the things of `worn.json`. For an invented creature they are asked in round 5, where there is room |
| names_(place) | Do the words themselves name a thing of this kind? Then "nothing" is no answer any more | yes or no |
| beyond, on_it | Which word names an object nobody here can build, and is it on the creature? Both sure: the app says "I cannot make a guitar yet". Words the library uses itself are struck out by code before the question | the words of the sentence, or nothing; yes or no |
| closest | Which thing we have is most like that object, so that people would still see what is meant? | the things of `worn.json`, or nothing. A clear answer is put on, and the app says so: "I cannot make a knife yet, so it has a sword instead, the closest thing I can make" |
| in_place | Does the object stand where a part of the body would be, as wheels instead of legs? Asked only when the words speak of a part | the parts spoken of, or nothing. The part stays, and the app says "I cannot make wheels yet, so it keeps its own legs" |
| hair, beard, hair_colour | Whoever may end up with a human head | `hair.json` |
| name, ratings | the card; a rating is one of five steps in words | |

### Round 5: three complete designs. Sees: essence, character and the three designs in words

`designs()` in `questions.py` makes them from Jev's own probabilities, with words from the library:

- **one**: the best of everything
- **two**: the second best body with the parts that were best on it
- **three**: the best body with the strongest runners-up for its parts, skin, colour and pattern. Between runners-up that are nearly as strong, those that `suggest` the same things go together.

| Id | Question | Options |
|---|---|---|
| design | Which of these creatures comes closest to `description`, does what it is there for and makes people feel what they should? | the designs, in words |
| surprise | Which is the most surprising one and still right? | the designs, in words |
| against_(design) | Does one part of it go against what the words are about, what it is there for or what people should feel? | no: everything goes together; each of its parts |
| habitat_fits | Does it really belong in (the place chosen)? | yes or no |

Points of a design: `design` + half of `surprise` - half of the chance that something goes against the rest (`weighed()`). The one with the most points is built. The others stay in the tree and can be tapped.

### Round 6: does it hold together? Only when a part of the chosen design goes against the rest

| Id | Question | Options |
|---|---|---|
| again_(part) | One thing about the creature did not go with the rest. Which of these goes best with everything else about it? | everything that was on offer for this part, also the present one, not marked |

One part, once. Creatures saved before there were designs keep the second look they were made with (`second_look()` in `compile.py`).

**A character with a story** ("the last bouncer at the end of the universe") goes the way of an idea: its body and every part come from the library and should tell who it is, and a person's body is only one of the answers. Jev is also asked whether clothes show who it is. "A man" and "an old fisherman" stay people. When the words clearly name an animal ("a retired bee"), it stays that animal.

Rounds: a real animal 2, a mixture 3, an invented being or an idea 5 or 6. A real animal takes 3 when it was never measured. A mixture asks how it stands in round 2, and whose parts, how joined and what it is like together in round 3.

**Asking again.** After an exchanged answer, "ask again from here" keeps everything up to that level and sends only the later levels to Jev (`/api/whatif` with `again`).

**A colour inside a name.** "A red fox" gets no paint, "a red wolf" does: Jev says that the colour belongs to the name and which colour it is, and code compares the words that colour is `called` by in `library/colours.json` with the name of the animal that is built. A pattern the words name (`pattern_coat`, `pattern_colour`) is asked in the same round.

## Uncertainty

`policy(probabilities)` in `backend/rules.py`, one function for every choice:

- **clear**: the winner leads by a good margin. It is taken.
- **close**: the second is near. What can combine is blended (colours, skins, neighbouring levels). Everything else takes the winner and offers the second with one tap.
- **flat**: no option stands out from chance. The winner is taken, and the question is logged in `flat.jsonl`, to be rewritten or deleted.

A Score names one of a few levels. It is never a measurement.

## Edits

The same judging, in up to four requests (`backend/edits.py`).

1. What the words touch: for every part, does `request` speak of it, and should it be there afterwards (yes, no, not mentioned)? Does `request` leave open what should change, as in "lonelier"? The essence after the request is asked in the same call and counts only then.
2. Details for the touched parts only. For an open wish: which shape, covering, colour, temper, place, clothes or worn thing would show it, where "leave it as it is" is always an answer. A role ("make her a pirate") is not another body: the first request asks in two wordings whether the words give a part to play or ask for another kind of being, and a role is asked what tells it: worn things, clothes and their colour, hair or beard, temper, the place, and which old things no longer belong (`backend/roles.py`).
3. Only when a part comes from a third animal: from which.
4. Only for an open wish whose answers would leave the creature looking as it did: which of the strongest changes on offer would show it, in two wordings.

The answers are carried out on the creature that stands there with the functions of `compile.py`: missing is added, different is changed, unwanted is removed, and what is already true is said kindly.

## What people see

Every decision is one row: `{id, level, region, ask, options: [{key, text, p}], winner, second, state: clear|close|flat, source: jev|words|tap|code, did, part}`. `did` is what code did with it, in plain words, written by the function that did it. The rows are saved with the creature.

- While forging, rows arrive level by level, as a tree that fills the screen (`ui/tree`). It follows the newest decision; whoever scrolls keeps their place, and "Latest" goes on following. A creature that is ready waits for a reader.
- "How Jev made it": the same tree from the saved rows, for every creature and every version, without a call. "All options" in it opens a summary made of the real rows and then every row with all its options (`ui/how`). A row lights up its part; a part shows its rows.
- "What if?": the saved answers with one winner exchanged go through `compile` again. No call. Later answers stay as they were, and the page says so.
- One line of facts: model, calls, time, cost. The raw requests and answers are behind the developer view.
- The cost is the tokens of Jev's answers times the published price of that day (`backend/price.json`, both prices with their dates and source). A choice by hand makes no call and says Free; Settings keeps the session's total.
- "Why Jev?" shows the same sentence through the same code twice: from what code alone finds in the words (`backend/words_only.py`: names of animals and people, colours, materials, sizes, numbers, parts and worn things; a plain default for every question no word answers) and from Jev's saved answers. No call. When both look alike it says so. `words_only.py` makes no creature. Only for creatures that kept their answers.
- Download: the finished creature as one `.glb` with its skeleton, coat, eyes, three movements and the credits of the sculptures, written in the browser (`static/forge3d/glb.js`).

## Where I left the order of the plan

1. **Intent and essence share a round.** The essence is asked about the words; it does not need the kind.
2. **The words come first.** What you wrote about a part is settled in round 2 and never asked again as a matter of taste.
3. **Two steps to the body.** First how it stands, moves and senses, then only the bodies that can do that.
4. **Surface and character share round 4 with the shapes.** They follow from the essence, not from the exact horn.
5. **The check comes before the choice.** Each design is checked for contradictions while the three are compared, so only a contradiction costs a sixth request.
6. **A real animal skips the regions.** Someone who asks for a wolf wants a wolf. Whether one is meant is asked three ways (`kind`, `meant`, `group_1`); together they decide, so one doubtful answer does not turn "a glass seahorse filled with warm light" into an idea. Somebody from a tale (a dwarf, a witch) is a person too, when Jev is sure that the words mean a person and partly calls it an invented being.
7. **A question with one possible answer is not asked.** The tree shows it as a code rule, "only one possible".
8. **The part an animal is known by moves something only on a clear answer** (at least one half), and not against a surer answer about whose part it is. One exception: every animal of a mixture keeps at least one part. When it won none, it gives what people know it by, and the tree names the rule.
9. **Feet go with their legs.** Our legs and feet are one shape. When the words say whose hooves it has, nobody asks whose legs; when both were answered, the legs decide and the tree says so.
10. **An animal comes to mind, but is not meant.** An invented being or an idea takes parts from an animal only when that answer is clear and Jev says it is really that animal.
11. **A job can be asked for nothing.** Body and jobs share a round, so a job may belong to a part the chosen body does not have. The row says so. Asking in two rounds would make one more.

## What goes

- Gone: `tree.py`, `firstwords.py`, `constraints.py`, `semantics.py`, `planning.py`, `families.py`, `anatomy_contract.py`, the word rules in `special.py`, `crosses.py`, `scopes.py` and `clothes.py`, and the old questions in `schema.py`.
- Kept for creatures saved before: the body ideas in `bodies.py`, `scopes.py` (a check of the detailed properties older creatures carry), the temper and dance tables in `card.py` (used when a creature has no answer of its own).
- Still used by new creatures: `fields.json` with `schema.py` (which values a saved creature may hold), and `bodies.py` for the bodies of their own in `library/bodies.json`.
- Tables from animals to parts are fields of the animals now, in `tools/species/rows.txt`; `having("nose")` reads them. Everyday names ("crocodile") are in `library/groups.json`.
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
