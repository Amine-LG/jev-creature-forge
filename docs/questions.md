# The questions Jev is asked

Written by `tools/questions.py` from creatures Jev has really judged, so this is what was sent and not a plan. The wording stands in `backend/questions.py`, the options in `library/*.json`. Who decides what: [ARCHITECTURE.md](../ARCHITECTURE.md).

- One judgment for each question, short, about `description` (the words as typed) or `creature` (what is decided so far).
- "The words do not say" or "none of these" is an option wherever that can be true.
- All questions of a level go out in one call. Each level sees the earlier answers it needs.
- The questions that carry most of the creature are asked in several wordings ("also"), each with its options in another order. Their average counts.
- A question with one possible answer is not asked. The tree shows it as a code rule.

| Creature | Levels | Questions |
|---|---|---|
| a clownfish | 3 | 50 |
| an elephant | 2 | 46 |
| forgiveness | 6 | 79 |
| a fox with a lobster's claws | 3 | 69 |
| a man with the hooves of a goat | 3 | 61 |
| a jellyfish crossed with a peacock | 3 | 58 |
| a ladybird | 3 | 50 |
| loneliness on a Sunday evening | 5 | 73 |
| a man crossed with a heron | 3 | 60 |
| half owl, half octopus | 3 | 59 |
| a seal with the antlers of a moose | 3 | 56 |

## A clownfish

### 1. What is asked for

30 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| kind | What does `description` ask for? | One real animal or person, perhaps with something changed: its colour, its size, what it is made of, or an extra part; A mixture of two or more animals or people in one body, also one known from legends; A being that does not exist and is not made from animals people know; Something that is no living being at all: a feeling, a thought, a thing, a place, a time or a job, to be shown as a creature; Nothing that could be shown as a creature | One real animal or person, perhaps with something changed: its colour, its size, what it is made of, or an extra part (100%) |
| group_1 | Which kind of animal or person is the creature in `description`, or the first of those its body is made from? | 28: None: no such animal or person is part of its body. Also when one is only met, hunted, eaten, feared or guarded by it; Dogs, wolves, foxes and hyenas; Cats of every size, from the house cat to lion and tiger … | Fish: sharks, rays, eels, seahorses, goldfish (100%) |
| group_2 | Which kind is the second animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one? | 28: There is no second one. Also when only a part is mentioned, such as wings or horns, and not whose it is; Dogs, wolves, foxes and hyenas; Cats of every size, from the house cat to lion and tiger … | There is no second one. Also when only a part is mentioned, such as wings or horns, and not whose it is (78%) |
| group_3 | Which kind is the third animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one? | 28: There is no third one. Also when only a part is mentioned, such as wings or horns, and not whose it is; Dogs, wolves, foxes and hyenas; Cats of every size, from the house cat to lion and tiger … | There is no third one. Also when only a part is mentioned, such as wings or horns, and not whose it is (74%) |
| purpose | What is the creature in `description` there to do? | 18: Guard a place, a thing or someone; Hunt and catch others; Comfort someone who is sad, small or alone … | Nothing special: it eats, rests and lives its own life (79%) |
| feeling | How should people feel when they meet the creature in `description`? | 17: Safe and protected; Afraid: they want to run away; Uneasy: something is wrong, but they cannot say what … | Charmed by how beautiful it is (63%) |
| feature | What about the creature in `description` should nobody forget? | 18: Its eyes and how it looks at people; Its mouth and what is in it; What rises from its head … | Its colour (99%) |
| believable | What must people believe about the creature in `description`? | 13: That it is a living animal and could be met in the wild; That it is heavy and the ground really carries it; That it weighs almost nothing … | That it is a living animal and could be met in the wild (89%) |
| speaks_head | Does `description` itself say anything about the creature's head or face? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (98%) |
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
| speaks_coat | Does `description` itself say anything about the creature's fur, feathers or skin all over, or its colour or material as a whole? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (91%) |
| speaks_clothes | Does `description` itself say anything about the creature's clothes? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (98%) |

### 2. How it lives

16 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1 | Which of these is the first animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it? | 10: Great white shark; Scalloped hammerhead; Atlantic salmon … | Goldfish (88%) |
| animal_1_same | Is the first animal or person of `description` really one of these: great white shark, scalloped hammerhead, atlantic salmon, goldfish, manta ray, stingray, eel, anglerfish, seahorse, pufferfish? | Yes, by this name or by a more general one; No, it is another one | No, it is another one (92%) |
| age | How old does `creature` look? | Young, with a big head and soft shapes; Grown up and in full strength; Old, gray and thin; Ancient: cracked and worn by hundreds of years | Grown up and in full strength (85%) |
| temper | Which temper does `creature` have? | 8: Calm: nothing disturbs it; Shy and easily frightened; Curious about everything … | Calm: nothing disturbs it (92%) |
| voice | Which voice does `creature` have? | 11: A low, rough growl that shakes in the throat; One long, loud roar with an open mouth, which falls at the end; A quiet, even purr that goes on for a long time … | A quick row of dry clicks, like small pieces of wood knocked together (66%) |
| movement | How does `creature` carry itself when it moves? | 8: Carries its head high and its tail raised, and takes long steps with its feet lifted well off the ground; Moves very slowly and heavily, and its whole body sinks each time a foot lands; Holds its head low and its tail still, looks straight ahead and comes closer at an even pace … | Goes along at an easy pace with its head level, and its tail swings loosely from side to side (65%) |
| dance | If `creature` had to dance, which dance would be most like it? | 7: Rolls its hips and nods to an easy, warm beat with plucked bass, relaxed and a little behind the music; Snaps from pose to pose like a machine, one part of the body at a time, with dead stops in between, to a ticking, buzzing beat; Stamps its feet hard on deep, slow drums and throws its whole weight into every beat … | Turns slowly with long, flowing movements and a deep bow, to slow, soft chords (46%) |
| habitat | Where is `creature` at home? | 9: Green standing water with lily pads, reeds and dead trees in the mist, and small lights that float in the air; Pale sand in long waves, a few cactuses and rocks, a wide blue sky and dust in the wind; Tall tree trunks, ferns and fallen leaves in soft green light … | The bottom of the sea in blue light, with corals, waving weed and rising bubbles (100%) |
| usual_size | Does `description` say how big the creature is as a whole, against others of its kind? | No; Smaller than usual; Bigger than usual; Many times bigger than usual | No (100%) |
| usual_weight | Does `description` say how heavily the creature is built, against others of its kind? | No; Thinner than usual; Heavier or stronger than usual | No (100%) |
| name | Which of these names fits `creature` best? | 16: Wobblewhisker; Thistlemaw; Captain Umbra … | Shimmersnout (63%) |
| rate_danger | How dangerous would `creature` be to a person who meets it? | Not at all: a child could sit next to it; It might scratch or nip; Best kept at a distance; It could seriously hurt someone; Nobody would come back | Not at all: a child could sit next to it (90%) |
| rate_cuddly | How much would people want to cuddle `creature`? | Nobody would touch it; Only on a dare; A careful pat, perhaps; Most people would like to; Impossible to stop hugging it | Nobody would touch it (50%) |
| rate_lunch | How likely is `creature` to steal someone's lunch? | It would never think of it; Only if starving; If nobody is looking; Very likely; The lunch is already gone | It would never think of it (81%) |
| rate_stare | How well would `creature` do in a staring contest? | It looks away at once, or cannot see; It gets distracted quickly; It wins some; It wins most; It has never blinked | It gets distracted quickly (36%) |
| rate_guest | How much would `creature` damage a tidy living room in one evening? | It would leave it tidier; Some hair on the sofa; A broken vase; The furniture is gone; There is no living room any more | It would leave it tidier (92%) |

### 3. Its body, and what each part is for

4 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| colour | Which colour covers most of the body of the animal in `description` in real life? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Orange (100%) |
| second_colour | Which other colour is the animal in `description` known for in real life: that of its spots, its stripes or its belly? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | White (95%) |
| pattern | Which pattern does the animal in `description` have in real life? | No pattern: one calm surface; Stripes around the body; Spots all over the body; A line of light along its back | Stripes around the body (100%) |
| skin | What covers the body of the animal in `description` in real life? | 17: Short or thick fur; Dense curly wool; Feathers … | Dry overlapping scales (100%) |

## An elephant

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

16 questions, 15 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: african bush elephant, asian elephant, woolly mammoth, white rhinoceros, hippopotamus, tapir? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (98%) |

## Forgiveness

### 1. What is asked for

31 questions, 29 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| meant | Does `description` say itself that the creature is, or is partly, a real animal, a person or a being known from legends? | Yes: it names or clearly means one; No: it only says what the creature does, how it is or what it stands for | No: it only says what the creature does, how it is or what it stands for (99%) |
| speaks_coat | Does `description` itself say anything about the creature's fur, feathers or skin, its colour, what it is made of, or what covers it or grows on it? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | No: these words do not mention this part (100%) |

### 2. How it lives

3 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| stands | How should `creature` hold itself up, to do what it is there for?<br>*also:* Think of what `description` is about, as a living body. How does it stand there?<br>*also:* In which of these ways would `creature` make people feel what they should feel? | 8: On four legs, its back level; Upright on two legs; In the air, with nothing under it … | On a ring of long soft arms (34%) |
| moves | How should `creature` get from place to place? | 10: It walks with long even steps; It runs fast over open ground; It creeps low and without a sound … | It hardly ever moves from its place (28%) |
| senses | How should `creature` notice what happens around it? | 8: With its nose, which follows every trace; With ears that catch the smallest sound; With very large eyes that see in the dark … | With very large eyes that see in the dark (60%) |

### 3. Its body, and what each part is for

8 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| body | Which of these bodies suits `creature` best?<br>*also:* An artist turns `description` into one living body. In which of these would people recognise what it is about?<br>*also:* Which of these bodies makes people feel and think what `description` is about? | 14: A strong level body on four legs; A long supple body, carried low between its shoulders; A deep chest and an arched neck on long fine legs … | A soft body on a ring of eight long boneless arms (97%) |
| job_head | What should the head of `creature` be able to do, above all? | 14: Draw others close; Swallow large things; Watch in darkness … | Look at someone and be understood (60%) |
| job_eyes | What should the eyes of `creature` be able to do, above all? | 9: Watch in darkness; Hide what it is thinking; Look at someone and be understood … | Watch in darkness (79%) |
| job_crown | What should the top of the head of `creature` be able to do, above all? | 10: Show its rank; Fight for its place; Be admired … | Look harmless (70%) |
| job_arms | What should the front limbs of `creature` be able to do, above all? | 13: Seize something in an instant; Hold on and never let go; Warn others away … | Hold somebody close (93%) |
| job_legs | What should the legs of `creature` be able to do, above all? | 14: Carry a great weight; Stand still for a very long time; Flee at the first sound … | Stand still for a very long time (94%) |
| job_tail | What should the tail of `creature` be able to do, above all? | 15: Drive it through water; Turn quickly; Warn others away … | Show what it feels (41%) |
| job_back | What should the back of `creature` be able to do, above all? | 15: Fly; Look larger than it is; Shelter somebody … | Shelter somebody (67%) |

### 4. Shapes, surface and character

30 questions, 12 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| shape_head | The head of `creature` should above all look at someone and be understood. Which of these does that best and suits `creature`?<br>*also:* An artist turns `description` into a living body. Which head would tell people most about it?<br>*also:* Which head would people remember, because it says what `description` is about? | 24: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak; A tiny pointed face under two enormous upright ears; A small round face with a short nose, whiskers and pointed ears … | A round flat face with two enormous eyes that look straight ahead, and a small hooked beak (60%) |
| shape_eyes | The eyes of `creature` should above all watch in darkness. Which of these does that best and suits `creature`? | 8: Two very large pale eyes that seem to give off light; Two very small dark eyes, easy to overlook; Two large dark round eyes, wet and gentle … | Two very large pale eyes that seem to give off light (84%) |
| shape_crown | The top of the head of `creature` should above all look harmless. Which of these does that best and suits `creature`? | 10: Two tall horns twisted like corkscrews; One single long straight horn on the forehead; Two short knobs covered in skin … | Two small round ears (65%) |
| shape_legs | The legs of `creature` should above all stand still for a very long time. Which of these does that best and suits `creature`?<br>*also:* An artist turns `description` into a living body. Which legs would tell people most about it?<br>*also:* Which legs would people remember, because it says what `description` is about? | 14: Eight long soft arms with suckers; Thick straight legs like pillars, with broad round feet; Slender legs with small split hooves … | A ring of long boneless arms with suckers, on which it stands (57%) |
| shape_back | The back of `creature` should above all shelter somebody. Which of these does that best and suits `creature`?<br>*also:* An artist turns `description` into a living body. Which back would tell people most about it?<br>*also:* Which back would people remember, because it says what `description` is about? | 15: Two great wings of bare skin stretched over long fingers; Two broad feathered wings; Six feathered wings, three on each side … | Flowers and leaves that grow out of its back (41%) |
| other_head | Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". The head of `creature` should above all look at someone and be understood. Which of these does that best and suits `creature`?<br>*also:* Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". An artist turns `description` into a living body. Which head would tell people most about it? | 24: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak; A tiny pointed face under two enormous upright ears; A small round face with a short nose, whiskers and pointed ears … | A round flat face with two enormous eyes that look straight ahead, and a small hooked beak (85%) |
| other_eyes | Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". The eyes of `creature` should above all watch in darkness. Which of these does that best and suits `creature`? | 8: Two very large pale eyes that seem to give off light; Two very small dark eyes, easy to overlook; Two large dark round eyes, wet and gentle … | Two very large pale eyes that seem to give off light (52%) |
| other_crown | Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". The top of the head of `creature` should above all look harmless. Which of these does that best and suits `creature`? | 10: Two tall horns twisted like corkscrews; One single long straight horn on the forehead; Two short knobs covered in skin … | Two small round ears (82%) |
| other_legs | Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". The legs of `creature` should above all stand still for a very long time. Which of these does that best and suits `creature`?<br>*also:* Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". An artist turns `description` into a living body. Which legs would tell people most about it? | 14: Two short feathered legs with hooked toes; Thick straight legs like pillars, with broad round feet; Slender legs with small split hooves … | Thick straight legs like pillars, with broad round feet (26%) |
| other_tail | Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". The tail of `creature` should above all show what it feels. Which of these does that best and suits `creature`? | 10: A short stiff fan; A thick tail that ends in a broad flat fluke; A tail that ends in an upright forked fin with fine rays … | A long soft tail that rises in a curve (80%) |
| other_back | Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". The back of `creature` should above all shelter somebody. Which of these does that best and suits `creature`?<br>*also:* Suppose `creature` had this body: "An upright round body like a bundle of feathers, its wings folded, almost without a neck". An artist turns `description` into a living body. Which back would tell people most about it? | 16: Two broad wings folded at its sides; Two great wings of bare skin stretched over long fingers; Two broad feathered wings … | Two broad feathered wings (34%) |
| skin | What should the body of `creature` be covered with or made of, so that people see what it is there for and feel what they should feel? | 17: Short or thick fur; Dense curly wool; Feathers … | Short or thick fur (59%) |
| colour | Which colour should most of `creature` have, so that people feel what they should feel? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Very pale blue (47%) |
| second_colour | Which second colour should `creature` have on its details, one that people remember? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Very pale blue (18%) |
| pattern | Which pattern suits the body of `creature` best? | No pattern: one calm surface; Stripes around the body; Spots all over the body; A line of light along its back | No pattern: one calm surface (90%) |
| growth | What, if anything, grows on `creature` or lies on its body? | 7: Nothing: its body is clean; Moss; Frost … | Nothing: its body is clean (85%) |
| size | How big is `creature`? | Small enough to sit in a hand; As big as a cat; As big as a person; As big as an elephant; As big as a house | As big as a cat (31%) |
| weight | How heavily is `creature` built? | Nearly nothing on its bones: thin and spindly; Lean and light; Neither light nor heavy; Heavy and broad; Massive: more weight than it can easily move | Nearly nothing on its bones: thin and spindly (74%) |

### 5. Three complete designs

6 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| design | Which of these creatures comes closest to `description`, does what it is there for and makes people feel what they should?<br>*also:* A stranger sees only one of these creatures. For which would they come closest to saying `description`?<br>*also:* Which of these creatures would an artist be proud to call `description`? | Its body: A soft body on a ring of eight long boneless arms. Its head: a round flat face with two enormous eyes that look straight ahead, and a small hooked beak.; Its body: An upright round body like a bundle of feathers, its wings folded, almost without a neck. Its head: a round flat face with two enormous eyes that look straight ahead, and a small hooked beak.; Its body: A soft body on a ring of eight long boneless arms. Its head: a smooth round head without outer ears, with large dark wet eyes. | Its body: A soft body on a ring of eight long boneless arms. Its head: a round flat face with two enormous eyes that look straight ahead, and a small hooked beak. (78%) |
| surprise | Which of these creatures is the most surprising one and still right for `description`?<br>*also:* Which of these creatures would nobody have expected, although it says very well what `description` is about? | Its body: A soft body on a ring of eight long boneless arms. Its head: a round flat face with two enormous eyes that look straight ahead, and a small hooked beak.; Its body: An upright round body like a bundle of feathers, its wings folded, almost without a neck. Its head: a round flat face with two enormous eyes that look straight ahead, and a small hooked beak.; Its body: A soft body on a ring of eight long boneless arms. Its head: a smooth round head without outer ears, with large dark wet eyes. | Its body: A soft body on a ring of eight long boneless arms. Its head: a round flat face with two enormous eyes that look straight ahead, and a small hooked beak. (47%) |
| against_one | Look at `design_one`. Does one part of it go against what `description` is about, what it is there for or what people should feel? | 9: No: everything goes together; Yes, its head: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak; Yes, its eyes: Two very large pale eyes that seem to give off light … | Yes, its head: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak (70%) |
| against_two | Look at `design_two`. Does one part of it go against what `description` is about, what it is there for or what people should feel? | 10: No: everything goes together; Yes, its head: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak; Yes, its eyes: Two very large pale eyes that seem to give off light … | Yes, its legs: Thick straight legs like pillars, with broad round feet (45%) |
| against_three | Look at `design_three`. Does one part of it go against what `description` is about, what it is there for or what people should feel? | 9: No: everything goes together; Yes, its head: A smooth round head without outer ears, with large dark wet eyes; Yes, its eyes: Two large dark round eyes, wet and gentle … | Yes, its back: Two tiny feathered wings that could never lift it (76%) |
| habitat_fits | Does `creature` really belong in this place: "A dark cave with pointed stones that grow from the floor, and crystals that glow a little"? | Yes; No, it belongs somewhere else | Yes (97%) |

### 6. Does it hold together?

1 questions.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| again_shape_head | One thing about `creature` did not go with the rest: its head. Which of these goes best with everything else about it? | 24: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak; A tiny pointed face under two enormous upright ears; A small round face with a short nose, whiskers and pointed ears … | A round flat face with two enormous eyes that look straight ahead, and a small hooked beak (58%) |

## A fox with a lobster's claws

### 1. What is asked for

30 questions, 28 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| speaks_arms | Does `description` itself say anything about the creature's arms, hands, tentacles or pincers? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | Yes: that it has this part, or what it is like (99%) |
| speaks_feet | Does `description` itself say anything about the creature's feet, paws, claws or hooves? | No: these words do not mention this part; Yes: that it has this part, or what it is like; Yes: that it does not have this part | Yes: that it has this part, or what it is like (100%) |

### 2. How it lives

16 questions, 1 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: grey wolf, red fox, arctic fox, fennec fox, kit fox, gray fox, bat-eared fox, coyote, golden jackal, black-backed jackal, ethiopian wolf, maned wolf, african wild dog, dhole, dingo, raccoon dog, dog, siberian husky, dalmatian, spotted hyena? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (94%) |
| animal_2 | Which of these is the second animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it? | 7: Common octopus; Squid; Jellyfish … | Lobster (95%) |
| animal_2_same | Is the second animal or person of `description` really one of these: common octopus, squid, jellyfish, red king crab, crab, lobster, snail? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (97%) |
| colour_arms | Which colour does `description` give to the creature's arms, hands, tentacles or pincers? | 28: `description` does not say which colour; Black; Dark gray, like coal … | `description` does not say which colour (98%) |
| made_arms | What does `description` say the creature's arms, hands, tentacles or pincers is made of, covered with or overgrown with? | 24: `description` does not say what it is made of; Short or thick fur; Dense curly wool … | `description` does not say what it is made of (80%) |
| size_arms | How long does `description` say the creature's arms, hands, tentacles or pincers is? | `description` does not say how long; Short; Long; Very long | `description` does not say how long (100%) |
| count_arms | How many does `description` say the creature has of this part: arms, hands, tentacles or pincers? | `description` does not say how many; One; More than twelve, or simply many | `description` does not say how many (90%) |
| whose_arms | Whose arms, hands, tentacles or pincers does `description` give to the creature? | `description` does not say whose; That of the first animal or person it names; That of the second animal or person it names | That of the second animal or person it names (100%) |
| kind_arms | Which of these does `description` describe as the creature's arms or front limbs? | 11: `description` does not say what it looks like, or it is none of these; Two long folded arms with thorns, ready to snap shut; Two swollen hard arms that end in big toothed pincers … | Two swollen hard arms that end in big toothed pincers (100%) |
| colour_feet | Which colour does `description` give to the creature's feet, paws, claws or hooves? | 28: `description` does not say which colour; Black; Dark gray, like coal … | `description` does not say which colour (97%) |
| made_feet | What does `description` say the creature's feet, paws, claws or hooves is made of, covered with or overgrown with? | 24: `description` does not say what it is made of; Short or thick fur; Dense curly wool … | `description` does not say what it is made of (81%) |
| size_feet | How big does `description` say the creature's feet, paws, claws or hooves is? | `description` does not say how big; Small; Big; Very big | `description` does not say how big (97%) |
| whose_feet | Whose feet, paws, claws or hooves does `description` give to the creature? | `description` does not say whose; That of the first animal or person it names; That of the second animal or person it names | That of the second animal or person it names (100%) |
| kind_legs | Which of these does `description` describe as the creature's legs? | 14: `description` does not say what it looks like, or it is none of these; Thick straight legs like pillars, with broad round feet; Slender legs with small split hooves … | `description` does not say what it looks like, or it is none of these (100%) |
| stands | How does the creature in `description` hold itself up? | 8: On four legs, its back level; Upright on two legs; In the air, with nothing under it … | On four legs, its back level (95%) |

### 3. Its body, and what each part is for

23 questions, 14 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| joined | How are the animals or people in `description` joined into one body? | One half on top of another: the upper body of one rises from the lower body of another. Not for a single borrowed head, wing or tail; One body with whole parts exchanged, such as the head, the wings, the limbs or the tail. Each part is recognisably from one of them; Mixed all the way through: no single part is recognisably from one of them | One body with whole parts exchanged, such as the head, the wings, the limbs or the tail. Each part is recognisably from one of them (100%) |
| known_1 | Which part shows people at once that the creature in `description` is partly the red fox? | 7: Its head or face; Its eyes; Its ears … | Its head or face (37%) |
| known_2 | Which part shows people at once that the creature in `description` is partly the lobster? | 6: Its head or face; Its eyes; Its trunk, from chest to hips … | Its arms, hands, tentacles or pincers (100%) |
| whose_head | Whose head or face should the creature in `description` have? | That of the red fox; That of the lobster | That of the red fox (99%) |
| whose_body | Whose trunk, from chest to hips should the creature in `description` have? | That of the red fox; That of the lobster | That of the red fox (99%) |
| whose_legs | Whose legs should the creature in `description` have? | That of the red fox; That of the lobster; Nobody's: it has none | That of the red fox (98%) |
| whose_tail | Whose tail, or the sting at its end should the creature in `description` have? | That of the red fox; Nobody's: it has none | That of the red fox (94%) |
| whose_coat | Whose fur, feathers or skin all over, or its colour or material as a whole should the creature in `description` have? | That of the red fox; That of the lobster | That of the red fox (96%) |
| habitat_fits | Is one of these really where `creature` belongs: green standing water with lily pads, reeds and dead trees in the mist, and small lights that float in the air; pale sand in long waves, a few cactuses and rocks, a wide blue sky and dust in the wind; tall tree trunks, ferns and fallen leaves in soft green light; white ground, dark fir trees and mountain peaks, with snow falling quietly; the bottom of the sea in blue light, with corals, waving weed and rising bubbles; a dark cave with pointed stones that grow from the floor, and crystals that glow a little; broken stone columns and old paving with grass between the stones, in warm light; black rock with glowing lava between the plates, a burning mountain behind it and sparks in the air; an empty, bright room with a plain light floor and nothing else in it? | Yes; No, it belongs somewhere else | Yes (81%) |

## A man with the hooves of a goat

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

16 questions, 4 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: a human being or a man, a woman or a girl? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (91%) |
| animal_2_same | Is the second animal or person of `description` really one of these: american bison, cattle, sheep, goat, alpine ibex, llama, alpaca, camel, bactrian camel, pig, wild boar, warthog? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (79%) |
| colour_legs | Which colour does `description` give to the creature's legs? | 28: `description` does not say which colour; Black; Dark gray, like coal … | `description` does not say which colour (100%) |
| made_legs | What does `description` say the creature's legs is made of, covered with or overgrown with? | 24: `description` does not say what it is made of; Short or thick fur; Dense curly wool … | `description` does not say what it is made of (100%) |
| size_legs | How long does `description` say the creature's legs is? | `description` does not say how long; Short; Long; Very long | `description` does not say how long (100%) |
| count_legs | How many does `description` say the creature has of this part: legs? | `description` does not say how many; One; More than twelve, or simply many | `description` does not say how many (100%) |
| whose_legs | Whose legs does `description` give to the creature? | `description` does not say whose; That of the first animal or person it names; That of the second animal or person it names | That of the second animal or person it names (96%) |
| colour_feet | Which colour does `description` give to the creature's feet, paws, hooves or a bird's talons: what it stands on? | 28: `description` does not say which colour; Black; Dark gray, like coal … | `description` does not say which colour (100%) |
| made_feet | What does `description` say the creature's feet, paws, hooves or a bird's talons: what it stands on is made of, covered with or overgrown with? | 24: `description` does not say what it is made of; Short or thick fur; Dense curly wool … | `description` does not say what it is made of (100%) |
| size_feet | How big does `description` say the creature's feet, paws, hooves or a bird's talons: what it stands on is? | `description` does not say how big; Small; Big; Very big | `description` does not say how big (100%) |
| whose_feet | Whose feet, paws, hooves or a bird's talons: what it stands on does `description` give to the creature? | `description` does not say whose; That of the first animal or person it names; That of the second animal or person it names | That of the second animal or person it names (97%) |
| rest | Does one animal or person of `description` have the whole body, except for single parts that come from another one? | No: they are mixed, crossed or half and half, or no part is named; Yes: the body is that of the first one, and the words name what comes from another; Yes: the body is that of the second one, and the words name what comes from another | Yes: the body is that of the first one, and the words name what comes from another (99%) |

### 3. Its body, and what each part is for

15 questions, 14 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| garment | Which colour should the clothes of `creature` have, thinking of what it does and where it lives? | 27: Black; Dark gray, like coal; Gray, like stone or rain … | Brown (41%) |

## A jellyfish crossed with a peacock

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

5 questions, 3 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: common octopus, squid, jellyfish, red king crab, crab, lobster, snail? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (99%) |
| animal_2_same | Is the second animal or person of `description` really one of these: common raven, scarlet macaw, toco toucan, chicken, indian peafowl, mallard, mute swan, pelican, greater flamingo, grey heron? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (96%) |

### 3. Its body, and what each part is for

23 questions, 20 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| known_1 | Which part shows people at once that the creature in `description` is partly the jellyfish? | Its head or face; Its eyes; Its trunk, from chest to hips; Its fur, feathers or skin all over, or its colour or material as a whole | Its trunk, from chest to hips (55%) |
| known_2 | Which part shows people at once that the creature in `description` is partly the indian peafowl? | 9: Its head or face; Its beak; Its eyes … | Its tail, or the sting at its end (98%) |
| whose_wings | Whose wings should the creature in `description` have? | That of the indian peafowl; Nobody's: it has none | That of the indian peafowl (85%) |

## A ladybird

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

16 questions, 15 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: european mantis, stag beetle, western honey bee, monarch butterfly, fly, ant, dragonfly, grasshopper? | Yes, by this name or by a more general one; No, it is another one | No, it is another one (96%) |

### 3. Its body, and what each part is for

4 questions, 4 of them as above.


## Loneliness on a Sunday evening

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

3 questions, 3 of them as above.


### 3. Its body, and what each part is for

8 questions, 8 of them as above.


### 4. Shapes, surface and character

27 questions, 21 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| shape_head | The head of `creature` should above all listen for the smallest sound. Which of these does that best and suits `creature`? | 12: A round flat face with two enormous eyes that look straight ahead, and a small hooked beak; A tiny pointed face under two enormous upright ears; A long narrow head with a deep jaw, large side eyes and soft lips … | A tiny pointed face under two enormous upright ears (93%) |
| shape_eyes | The eyes of `creature` should above all look at someone and be understood. Which of these does that best and suits `creature`? | 11: Two very large pale eyes that seem to give off light; Two very small dark eyes, easy to overlook; Two large dark round eyes, wet and gentle … | Two large dark round eyes, wet and gentle (95%) |
| shape_crown | The top of the head of `creature` should above all listen for the smallest sound. Which of these does that best and suits `creature`? | Two very tall narrow ears; Two huge thin ears that hang like sails | Two very tall narrow ears (86%) |
| shape_arms | The front limbs of `creature` should above all hold somebody close. Which of these does that best and suits `creature`? | Two arms with hands and five fingers; Two very long thin arms whose fingers nearly touch the ground; Two heavy arms with broad paws and long blunt claws | Two arms with hands and five fingers (82%) |
| shape_legs | The legs of `creature` should above all move without a sound. Which of these does that best and suits `creature`? | Two straight legs; Thick straight legs like pillars, with broad round feet; Slender legs with small split hooves; Strong supple legs with round soft paws; Eight thin legs with many joints, their knees higher than its back | Strong supple legs with round soft paws (99%) |
| shape_tail | The tail of `creature` should above all show what it feels. Which of these does that best and suits `creature`? | A long soft tail that rises in a curve; A thick bushy tail with a pale tip | A long soft tail that rises in a curve (88%) |

### 5. Three complete designs

5 questions, 1 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| again_head | `creature` is now known as a whole. Which head suits it best, so that it does what it is there for and people feel what they should? | A round dark head that is nearly all mouth, with needle teeth and a small light on a stalk; A tiny pointed face under two enormous upright ears; A small furry face with an upturned nose and thin ears nearly as tall as the head; One very wide mouth below two bulging eyes on top of a flat head | A tiny pointed face under two enormous upright ears (62%) |
| again_arms | `creature` is now known as a whole. Which front limbs suit it best, so that it does what it is there for and people feel what they should? | Two arms with hands and five fingers; Two arms with narrow hands and five fingers; Two very long thin arms whose fingers nearly touch the ground; Two heavy arms with broad paws and long blunt claws; Two strong front limbs with round soft paws and hidden claws | Two arms with hands and five fingers (71%) |
| again_legs | `creature` is now known as a whole. Which legs suit it best, so that it does what it is there for and people feel what they should? | Strong supple legs with round soft paws; Its own legs, so short that its belly nearly touches the ground; Twelve short legs in two rows that move like a wave | Strong supple legs with round soft paws (73%) |
| again_back | `creature` is now known as a whole. Which back suits it best, so that it does what it is there for and people feel what they should? | Two broad feathered wings; Hundreds of long stiff needles that point backwards; A single row of sharp thorns from its neck to its tail; Flowers and leaves that grow out of its back | Two broad feathered wings (57%) |

## A man crossed with a heron

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

5 questions, 5 of them as above.


### 3. Its body, and what each part is for

25 questions, 22 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| known_1 | Which part shows people at once that the creature in `description` is partly a human being or a man? | Its head or face; Its trunk, from chest to hips; Its arms, hands, tentacles or pincers; Its legs | Its legs (37%) |
| known_2 | Which part shows people at once that the creature in `description` is partly the grey heron? | 9: Its head or face; Its beak; Its eyes … | Its wings (96%) |
| whose_arms | Whose arms, hands, tentacles or pincers should the creature in `description` have? | That of a human being or a man; Nobody's: it has none | That of a human being or a man (92%) |

## Half owl, half octopus

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

6 questions, 5 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: barn owl, great horned owl, snowy owl? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (68%) |

### 3. Its body, and what each part is for

23 questions, 21 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| known_1 | Which part shows people at once that the creature in `description` is partly the great horned owl? | 8: Its head or face; Its beak; Its eyes … | Its eyes (48%) |
| known_2 | Which part shows people at once that the creature in `description` is partly the common octopus? | Its head or face; Its eyes; Its trunk, from chest to hips; Its legs; Its fur, feathers or skin all over, or its colour or material as a whole | Its legs (97%) |

## A seal with the antlers of a moose

### 1. What is asked for

30 questions, 30 of them as above.


### 2. How it lives

12 questions, 4 of them as above.

| Id | Question | Options | Jev chose |
|---|---|---|---|
| animal_1_same | Is the first animal or person of `description` really one of these: common bottlenose dolphin, orca, humpback whale, harbour seal, walrus, narwhal, beluga whale, blue whale? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (92%) |
| animal_2_same | Is the second animal or person of `description` really one of these: red deer, european roe deer, european fallow deer, white-tailed deer, moose, reindeer, okapi, giraffe, pronghorn, impala, thomson's gazelle, greater kudu, gemsbok, blue wildebeest? | Yes, by this name or by a more general one; No, it is another one | Yes, by this name or by a more general one (96%) |
| colour_horns | Which colour does `description` give to the creature's horns or antlers? | 28: `description` does not say which colour; Black; Dark gray, like coal … | `description` does not say which colour (100%) |
| made_horns | What does `description` say the creature's horns or antlers is made of, covered with or overgrown with? | 24: `description` does not say what it is made of; Short or thick fur; Dense curly wool … | `description` does not say what it is made of (100%) |
| size_horns | How big does `description` say the creature's horns or antlers is? | `description` does not say how big; Small; Big; Very big | `description` does not say how big (100%) |
| count_horns | How many does `description` say the creature has of this part: horns or antlers? | `description` does not say how many; One; More than twelve, or simply many | `description` does not say how many (94%) |
| whose_horns | Whose horns or antlers does `description` give to the creature? | `description` does not say whose; That of the first animal or person it names; That of the second animal or person it names | That of the second animal or person it names (100%) |
| kind_crown | Which of these does `description` describe as the creature's horns, ears or feelers on its head? | 17: `description` does not say what it looks like, or it is none of these; Two wide branching antlers; Two heavy horns coiled beside the cheeks … | Two wide branching antlers (99%) |

### 3. Its body, and what each part is for

14 questions, 14 of them as above.

