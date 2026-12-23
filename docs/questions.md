# The questions Jev is asked

Written by `tools/questions.py` from creatures Jev has really judged, so this is what was sent and not a plan. The wording stands in `backend/questions.py`, the options in `library/*.json`. Who decides what: [ARCHITECTURE.md](../ARCHITECTURE.md).

- One judgment for each question, short, about `description` (the words as typed) or `creature` (what is decided so far).
- "The words do not say" or "none of these" is an option wherever that can be true.
- All questions of a level go out in one call. Each level sees the earlier answers it needs.
- A question with one possible answer is not asked. The tree shows it as a code rule.

| Creature | Levels | Questions |
|---|---|---|
| loneliness on a Sunday evening | 5 | 73 |
| an elephant | 2 | 46 |
| a ladybird | 3 | 50 |
| half owl, half octopus | 3 | 59 |

## Loneliness on a Sunday evening

### 1. What is asked for

30 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| kind | What does `description` ask for? | One real animal or person, perhaps with something changed: its colour, its size, what it is made of, or an extra part; A mixture of two or more animals or people in one body, also one known from legends; A being that does not exist and is not made from animals people know; Something that is no living being at all: a feeling, a thought, a thing, a place, a time or a job, to be shown as a creature; Nothing that could be shown as a creature | Something that is no living being at all: a feeling, a thought, a thing, a place, a time or a job, to be shown as a creature (100%) |
| group_1 | Which kind of animal or person is the creature in `description`, or the first of those its body is made from? | 28: None: no such animal or person is part of its body. Also when one is only met, hunted, eaten, feared or guarded by it; Dogs, wolves, foxes and hyenas; Cats of every size, from the house cat to lion and tiger … | None: no such animal or person is part of its body. Also when one is only met, hunted, eaten, feared or guarded by it (58%) |
| group_2 | Which kind is the second animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one? | 28: There is no second one. Also when only a part is mentioned, such as wings or horns, and not whose it is; Dogs, wolves, foxes and hyenas; Cats of every size, from the house cat to lion and tiger … | There is no second one. Also when only a part is mentioned, such as wings or horns, and not whose it is (97%) |
| group_3 | Which kind is the third animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one? | 28: There is no third one. Also when only a part is mentioned, such as wings or horns, and not whose it is; Dogs, wolves, foxes and hyenas; Cats of every size, from the house cat to lion and tiger … | There is no third one. Also when only a part is mentioned, such as wings or horns, and not whose it is (91%) |
| purpose | What is the creature in `description` there to do? | 18: Guard a place, a thing or someone; Hunt and catch others; Comfort someone who is sad, small or alone … | Comfort someone who is sad, small or alone (64%) |
| feeling | How should people feel when they meet the creature in `description`? | 17: Safe and protected; Afraid: they want to run away; Uneasy: something is wrong, but they cannot say what … | Alone and far from everyone (82%) |
| feature | What about the creature in `description` should nobody forget? | 18: Its eyes and how it looks at people; Its mouth and what is in it; What rises from its head … | How still it is (54%) |
| believable | What must people believe about the creature in `description`? | 13: That it is a living animal and could be met in the wild; That it is heavy and the ground really carries it; That it weighs almost nothing … | That it has feelings of its own (78%) |
| speaks_head | Does `description` itself say anything about the creature's head or face? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_muzzle | Does `description` itself say anything about the creature's snout, mouth or nose? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_beak | Does `description` itself say anything about the creature's beak? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_trunk | Does `description` itself say anything about the creature's trunk, the long nose of an elephant? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_tusks | Does `description` itself say anything about the creature's tusks? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_eyes | Does `description` itself say anything about the creature's eyes? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_ears | Does `description` itself say anything about the creature's ears? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_horns | Does `description` itself say anything about the creature's horns or antlers? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_mane | Does `description` itself say anything about the creature's mane or the hair on its head? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_neck | Does `description` itself say anything about the creature's neck or throat? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_body | Does `description` itself say anything about the creature's trunk, from chest to hips? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_belly | Does `description` itself say anything about the creature's belly? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_arms | Does `description` itself say anything about the creature's arms, hands or tentacles, or the claws and pincers it grips with? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_legs | Does `description` itself say anything about the creature's legs? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_feet | Does `description` itself say anything about the creature's feet, paws, hooves or a bird's talons: what it stands on? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_tail | Does `description` itself say anything about the creature's tail, or the sting at its end? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_wings | Does `description` itself say anything about the creature's wings? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_shell | Does `description` itself say anything about the creature's shell, hump or quills on its back? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_fin | Does `description` itself say anything about the creature's fins, flippers or a sail on its back? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_back | Does `description` itself say anything about the creature's spikes, spines or plates along its back? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_coat | Does `description` itself say anything about the creature's fur, feathers or skin all over, or its colour or material as a whole? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |
| speaks_clothes | Does `description` itself say anything about the creature's clothes? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |

### 2. How it lives

3 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| stands | How should `creature` hold itself up, to do what it is there for? | 8: On four legs, its back level; Upright on two legs; In the air, with nothing under it … | Upright on two legs (37%) |
| moves | How should `creature` get from place to place? | 10: It walks with long even steps; It runs fast over open ground; It creeps low and without a sound … | It creeps low and without a sound (45%) |
| senses | How should `creature` notice what happens around it? | 8: With its nose, which follows every trace; With ears that catch the smallest sound; With very large eyes that see in the dark … | With ears that catch the smallest sound (62%) |

### 3. Its body, and what each part is for

8 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| body | Which of these bodies suits `creature` best? | An upright body with two arms and hands, and two legs; A light body on two thin legs, with wings; An upright round body like a bundle of feathers, its wings folded, almost without a neck; A smooth upright body like a bottle, with stiff narrow wings and very short legs; A heavy body bent forward over two huge legs, with an enormous head | An upright body with two arms and hands, and two legs (45%) |
| job_head | What should the head of `creature` be able to do, above all? | 14: Draw others close; Swallow large things; Watch in darkness … | Listen for the smallest sound (55%) |
| job_eyes | What should the eyes of `creature` be able to do, above all? | 9: Watch in darkness; Hide what it is thinking; Look at someone and be understood … | Look at someone and be understood (95%) |
| job_crown | What should the top of the head of `creature` be able to do, above all? | 10: Show its rank; Fight for its place; Be admired … | Listen for the smallest sound (91%) |
| job_arms | What should the front limbs of `creature` be able to do, above all? | 13: Seize something in an instant; Hold on and never let go; Warn others away … | Hold somebody close (90%) |
| job_legs | What should the legs of `creature` be able to do, above all? | 14: Carry a great weight; Stand still for a very long time; Flee at the first sound … | Move without a sound (49%) |
| job_tail | What should the tail of `creature` be able to do, above all? | 15: Drive it through water; Turn quickly; Warn others away … | Show what it feels (83%) |
| job_back | What should the back of `creature` be able to do, above all? | 15: Fly; Look larger than it is; Shelter somebody … | Shelter somebody (76%) |

### 4. Shapes, surface and character

27 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| shape_head | The head of `creature` should above all listen for the smallest sound. Which of these does that best and suits `creature`? | 12: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak; A tiny pointed face under two enormous upright ears; A long narrow head with a deep jaw, large side eyes and soft lips … | A tiny pointed face under two enormous upright ears (93%) |
| shape_eyes | The eyes of `creature` should above all look at someone and be understood. Which of these does that best and suits `creature`? | 11: Two very large pale eyes that seem to give off light; Two very small dark eyes, easy to overlook; Two large dark round eyes, wet and gentle … | Two large dark round eyes, wet and gentle (95%) |
| shape_crown | The top of the head of `creature` should above all listen for the smallest sound. Which of these does that best and suits `creature`? | Two very tall narrow ears; Two huge thin ears that hang like sails | Two very tall narrow ears (86%) |
| shape_arms | The front limbs of `creature` should above all hold somebody close. Which of these does that best and suits `creature`? | Two arms with hands and five fingers; Two very long thin arms whose fingers nearly touch the ground; Two heavy arms with broad paws and long blunt claws | Two arms with hands and five fingers (82%) |
| shape_legs | The legs of `creature` should above all move without a sound. Which of these does that best and suits `creature`? | Two straight legs; Thick straight legs like pillars, with broad round feet; Slender legs with small split hooves; Strong supple legs with round soft paws; Eight thin legs with many joints, their knees higher than its back | Strong supple legs with round soft paws (99%) |
| shape_tail | The tail of `creature` should above all show what it feels. Which of these does that best and suits `creature`? | A long soft tail that rises in a curve; A thick bushy tail with a pale tip | A long soft tail that rises in a curve (88%) |
| shape_back | The back of `creature` should above all shelter somebody. Which of these does that best and suits `creature`? | Two broad feathered wings; Flowers and leaves that grow out of its back | Two broad feathered wings (79%) |
| skin | What should the body of `creature` be covered with or made of, so that people see what it is there for and feel what they should feel? | 17: Short or thick fur; Dense curly wool; Feathers … | Short or thick fur (67%) |
| colour | Which colour should most of `creature` have, so that people feel what they should feel? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Gray, like stone or rain (59%) |
| second_colour | Which second colour should `creature` have on its details, one that people remember? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | White (18%) |
| pattern | Which pattern suits the body of `creature` best? | No pattern: one calm surface; Stripes around the body; Spots all over the body; A line of light along its back | No pattern: one calm surface (95%) |
| growth | What, if anything, grows on `creature` or lies on its body? | 7: Nothing: its body is clean; Moss; Frost … | Nothing: its body is clean (76%) |
| size | How big is `creature`? | Small enough to sit in a hand; As big as a cat; As big as a person; As big as an elephant; As big as a house | As big as a person (83%) |
| weight | How heavily is `creature` built? | Nearly nothing on its bones: thin and spindly; Lean and light; Neither light nor heavy; Heavy and broad; Massive: more weight than it can easily move | Lean and light (41%) |
| age | How old does `creature` look? | Young, with a big head and soft shapes; Grown up and in full strength; Old, gray and thin; Ancient: cracked and worn by hundreds of years | Young, with a big head and soft shapes (47%) |
| temper | Which temper does `creature` have? | 8: Calm: nothing disturbs it; Shy and easily frightened; Curious about everything … | Strange and absent, as if it saw something else (50%) |
| voice | Which voice does `creature` have? | 11: A low, rough growl that shakes in the throat; One long, loud roar with an open mouth, which falls at the end; A quiet, even purr that goes on for a long time … | Hardly more than a breath, soft and without a clear tone (95%) |
| movement | How does `creature` carry itself when it moves? | 8: Carries its head high and its tail raised, and takes long steps with its feet lifted well off the ground; Moves very slowly and heavily, and its whole body sinks each time a foot lands; Holds its head low and its tail still, looks straight ahead and comes closer at an even pace … | Crouches with its head pulled in, takes tiny steps, stops again and again and keeps looking around (41%) |
| dance | If `creature` had to dance, which dance would be most like it? | 7: Rolls its hips and nods to an easy, warm beat with plucked bass, relaxed and a little behind the music; Snaps from pose to pose like a machine, one part of the body at a time, with dead stops in between, to a ticking, buzzing beat; Stamps its feet hard on deep, slow drums and throws its whole weight into every beat … | Turns slowly with long, flowing movements and a deep bow, to slow, soft chords (63%) |
| habitat | Where is `creature` at home? | 9: Green standing water with lily pads, reeds and dead trees in the mist, and small lights that float in the air; Pale sand in long waves, a few cactuses and rocks, a wide blue sky and dust in the wind; Tall tree trunks, ferns and fallen leaves in soft green light … | An empty, bright room with a plain light floor and nothing else in it (75%) |
| garment | Which colour should the clothes of `creature` have, thinking of what it does and where it lives? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Gray, like stone or rain (42%) |
| name | Which of these names fits `creature` best? | 16: Regalbelly; Kelpfang; Professor Hush … | Professor Hush (87%) |
| rate_danger | How dangerous would `creature` be to a person who meets it? | Not at all: a child could sit next to it; It might scratch or nip; Best kept at a distance; It could seriously hurt someone; Nobody would come back | Not at all: a child could sit next to it (97%) |
| rate_cuddly | How much would people want to cuddle `creature`? | Nobody would touch it; Only on a dare; A careful pat, perhaps; Most people would like to; Impossible to stop hugging it | Most people would like to (49%) |
| rate_lunch | How likely is `creature` to steal someone's lunch? | It would never think of it; Only if starving; If nobody is looking; Very likely; The lunch is already gone | It would never think of it (67%) |
| rate_stare | How well would `creature` do in a staring contest? | It looks away at once, or cannot see; It gets distracted quickly; It wins some; It wins most; It has never blinked | It has never blinked (39%) |
| rate_guest | How much would `creature` damage a tidy living room in one evening? | It would leave it tidier; Some hair on the sofa; A broken vase; The furniture is gone; There is no living room any more | Some hair on the sofa (58%) |

### 5. Does it hold together?

5 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| again_head | `creature` is now known as a whole. Which head suits it best, so that it does what it is there for and people feel what they should? | A round dark head that is nearly all mouth, with needle teeth and a small light on a stalk; A tiny pointed face under two enormous upright ears; A small furry face with an upturned nose and thin ears nearly as tall as the head; One very wide mouth below two bulging eyes on top of a flat head | A tiny pointed face under two enormous upright ears (62%) |
| again_arms | `creature` is now known as a whole. Which front limbs suit it best, so that it does what it is there for and people feel what they should? | Two arms with hands and five fingers; Two arms with narrow hands and five fingers; Two very long thin arms whose fingers nearly touch the ground; Two heavy arms with broad paws and long blunt claws; Two strong front limbs with round soft paws and hidden claws | Two arms with hands and five fingers (71%) |
| again_legs | `creature` is now known as a whole. Which legs suit it best, so that it does what it is there for and people feel what they should? | Strong supple legs with round soft paws; Its own legs, so short that its belly nearly touches the ground; Twelve short legs in two rows that move like a wave | Strong supple legs with round soft paws (73%) |
| again_back | `creature` is now known as a whole. Which back suits it best, so that it does what it is there for and people feel what they should? | Two broad feathered wings; Hundreds of long stiff needles that point backwards; A single row of sharp thorns from its neck to its tail; Flowers and leaves that grow out of its back | Two broad feathered wings (57%) |
| habitat_fits | Does `creature` really belong in this place: "An empty, bright room with a plain light floor and nothing else in it"? | Yes; No, it belongs somewhere else | Yes (96%) |

## An elephant

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

16 questions, 12 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1 | Which of these is the first animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it? | 6: African bush elephant; Asian elephant; Woolly mammoth … | African bush elephant (87%) |
| animal_1_same | Is the first animal or person of `description` really one of these: african bush elephant, asian elephant, woolly mammoth, white rhinoceros, hippopotamus, tapir? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (98%) |
| usual_size | Does `description` say how big the creature is as a whole, against others of its kind? | No; Smaller than usual; Bigger than usual; Many times bigger than usual | No (88%) |
| usual_weight | Does `description` say how heavily the creature is built, against others of its kind? | No; Thinner than usual; Heavier or stronger than usual | No (96%) |

## A ladybird

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

16 questions, 15 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: european mantis, stag beetle, western honey bee, monarch butterfly, fly, ant, dragonfly, grasshopper? | Yes, by this name or by a more general one; No, it is another one | No, it is another one (96%) |

### 3. Its body, and what each part is for

4 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| colour | Which colour covers most of the body of the animal in `description` in real life? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Bright red (93%) |
| second_colour | Which other colour is the animal in `description` known for in real life: that of its spots, its stripes or its belly? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Black (99%) |
| pattern | Which pattern does the animal in `description` have in real life? | No pattern: one calm surface; Stripes around the body; Spots all over the body; A line of light along its back | Spots all over the body (100%) |
| skin | What covers the body of the animal in `description` in real life? | 17: Short or thick fur; Dense curly wool; Feathers … | A hard shiny shell in plates, like a beetle (100%) |

## Half owl, half octopus

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

6 questions, 1 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: barn owl, great horned owl, snowy owl? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (68%) |
| animal_2 | Which of these is the second animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it? | 7: Common octopus; Squid; Jellyfish … | Common octopus (99%) |
| animal_2_same | Is the second animal or person of `description` really one of these: common octopus, squid, jellyfish, red king crab, crab, lobster, snail? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (99%) |
| rest | Does one animal or person of `description` have the whole body, except for single parts that come from another one? | No: they are mixed, crossed or half and half, or no part is named; Yes: the body is that of the first one, and the words name what comes from another; Yes: the body is that of the second one, and the words name what comes from another | No: they are mixed, crossed or half and half, or no part is named (100%) |
| stands | How does the creature in `description` hold itself up? | 8: On four legs, its back level; Upright on two legs; In the air, with nothing under it … | On a ring of long soft arms (90%) |

### 3. Its body, and what each part is for

23 questions, 14 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| joined | How are the animals or people in `description` joined into one body? | One half on top of another: the upper body of one rises from the lower body of another. Not for a single borrowed head, wing or tail; One body with whole parts exchanged, such as the head, the wings, the limbs or the tail. Each part is recognisably from one of them; Mixed all the way through: no single part is recognisably from one of them | One half on top of another: the upper body of one rises from the lower body of another. Not for a single borrowed head, wing or tail (76%) |
| known_1 | Which part shows people at once that the creature in `description` is partly the great horned owl? | 8: Its head or face; Its beak; Its eyes … | Its eyes (48%) |
| known_2 | Which part shows people at once that the creature in `description` is partly the common octopus? | Its head or face; Its eyes; Its trunk, from chest to hips; Its legs; Its fur, feathers or skin all over, or its colour or material as a whole | Its legs (97%) |
| whose_head | Whose head or face should the creature in `description` have? | That of the great horned owl; That of the common octopus | That of the great horned owl (97%) |
| whose_body | Whose trunk, from chest to hips should the creature in `description` have? | That of the great horned owl; That of the common octopus | That of the great horned owl (68%) |
| whose_legs | Whose legs should the creature in `description` have? | That of the great horned owl; That of the common octopus; Nobody's: it has none | That of the common octopus (86%) |
| whose_tail | Whose tail, or the sting at its end should the creature in `description` have? | That of the great horned owl; Nobody's: it has none | Nobody's: it has none (97%) |
| whose_wings | Whose wings should the creature in `description` have? | That of the great horned owl; Nobody's: it has none | That of the great horned owl (71%) |
| whose_coat | Whose fur, feathers or skin all over, or its colour or material as a whole should the creature in `description` have? | That of the great horned owl; That of the common octopus | That of the great horned owl (55%) |
