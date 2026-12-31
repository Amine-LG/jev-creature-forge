# How it works, in detail

[Back to the README](../README.md)

## From a sentence to a creature

A chain of small judgments turns the sentence into a creature. The app shows them while they are made:

![Jev's decisions about a creature that wins arguments on the internet: eight small eyes, four arms, bright yellow, smug](pictures/decisions.jpg)

| Round | Jev is asked | *A lighthouse keeper who talks to storms* |
|---|---|---|
| 1 | What do the words ask for? What is it there for, how should people feel, what should nobody forget? | a character with a story · it guides · awe · its light |
| 2 | How does it stand, move and notice the world? | it hardly ever moves · massive · sharp eyes that see far |
| 3 | Which body suits that? What must each part be able to do? | a lighthouse, come to life · the head: watch in darkness |
| 4 | Which shape does each job best? Which skin, colour, age, temper, voice, walk, dance and home? | pale eyes that seem to give off light · legs like pillars · old stone · bright yellow details |
| 5 | Code lays out three complete designs. Which one fits best, and which part goes against the rest? What does it carry? | the first design · its mouth · a lantern |
| 6 | Only if a part went against the rest: what goes best with everything else? | a plain thin mouth |

Each round sees only the earlier answers it needs. A real animal or an ordinary person takes two rounds, a mixture three, an idea or an unusual character five or six. Important choices are asked in two or three wordings and averaged.

**Jev judges, code builds.** Code never decides what your words mean. It joins the parts to one body with one skin, keeps the joints and the balance right, and obeys what you tapped. The few fixed rules stand in one short file, [`backend/rules.py`](../backend/rules.py), and the app shows it whenever one of them was used.

**The library describes itself.** Every head, leg, skin, voice and place is one entry in [`library/`](../library) that says what it looks like, what it is good for and where it can attach. The questions are made from these entries. Add a part as data and Jev can choose it at once, without new code.

**A few choices go a long way.** For an invented creature Jev makes at most ten picks for the body: one of 47 bodies and then, where that body has room for them, a head, eyes, a mouth, a neck, horns or ears, arms, legs, a tail and something for the back. Multiplying the choices that fit each body and adding across all 47 gives about 27.6 billion combinations. Different choices can look alike, and a particular sentence narrows the list.

**Robots and animals can trade parts.** A robot can have an elephant's trunk, and a cat can have robot legs. The [robot library](../library/machines.json) offers 180 choices in 16 places, including 19 tops for the head, 18 signs and 14 ways to move. Tap the head to see its shape, face and sign in separate groups. The current piece comes first in each group.

Run `python tools/count.py` for the counts and how they are calculated. Add `--json` for the figures by body and by place.

**Things come to life.** When a sentence is about a thing or a feeling, Jev may choose one of 49 things besides the robot, such as a teapot, a suitcase or a lighthouse, and give it a face, a mouth, eyes, arms and legs of its own. A face can wear 15 expressions, from beaming to heartbroken.

**Same answers, same creature.** Jev's answers are saved with the creature. That is why *What if?* can show you the runner-up without asking again.

## The test behind "Why Jev?"

Jev is a small, fast model by TypeSafe. It writes no text and draws no pictures. It judges: you give it a question with possible answers, and it says how likely each one is.

Code can know things too. When a sentence names an animal, a person, a colour, a material, a size, a number, a part or a hat, code alone finds it. But *a lighthouse keeper who talks to storms* tells code only that somebody is a person. What kind of creature that should be is a matter of judgment.

![Three sentences, each built by code alone and by code with Jev](pictures/why-jev.jpg)

**We tested it, in a small test.** A blind judge got 12 creatures and 12 sentences and had to say which belongs to which. Guessing gives 1.

| Right, of 12 | Sentences that name an animal | Ideas, such as *optimism stuck in a long traffic jam* |
|---|---|---|
| Code with Jev | 12 | **8** |
| Code alone | 12 | 2 |
| Default answers | 3 | 3 |
| Random answers | 0 | 1 |

So where the words name things, code alone does just as well. Where they only *mean* something, Jev makes the difference.

How far to trust this: it is a small test with an earlier version, each sentence was forged once, and the judges were language models. A strict judge who saw one creature at a time and asked "is it exactly this?" called 5 of 40 new sentences right, 18 partly right and 17 wrong. The sentences, answers and keys are in [`tests/proof/matching.json`](../tests/proof/matching.json).

*Why Jev?* in the app does the same with your own sentence: it builds it both ways, and says so when code alone gets it right too.

## Picture quality and speed

**Settings** has the picture quality. *Auto* picks one for your computer. *Light* and *Medium* need no graphics card. *High* needs one: on a mid-range card the creature stands there after 2 to 4 seconds, puts on its fur and skin after about 10, and then moves at 60 pictures a second at 1920 x 1080.

On an ordinary computer without a graphics card a plain animal takes about 4 to 7 seconds, a creature with clothes about 7 to 11.

## Before and after

The same request in the first release and now: *"Create a glass creature that lives in a swamp, with long legs, green clear wings, glowing orange eyes, and a stinger tail."*

![The first release drew a flat picture; now it is a 3D creature](pictures/before-after.jpg)

The first release drew a flat picture from ready shapes (a panel of its page hid the right wing in the only screenshot we have). Now it is one 3D body with everything the sentence names: glass, long legs, green clear wings, orange eyes, a stinger tail and a swamp. It moves, can be changed part by part, and can be downloaded as a GLB file for Blender or a game.
