# Creature Forge

![Sixteen creatures dancing, each made from one sentence](docs/pictures/dancing.jpg)

**Describe any creature, or only an idea, and it comes alive in 3D a few seconds later.** Then open *How Jev made it* and read every decision that shaped it: the question, the options, what won, and how sure it was.

**Try it in your browser: [forge.aminelg.com](https://forge.aminelg.com).** The ready-made creatures, the dances, changes by hand and downloads are free for everybody. New creatures there are paid by the author, so they have a daily limit. With your own Jev key on your own computer there is no daily limit.

Version 2.0.0, by [Amine-LG](https://github.com/Amine-LG). Decisions by Jev, a model by [TypeSafe](https://typesafe.ai). An independent project, not affiliated with TypeSafe. The original version was featured on their [Idea Fuel](https://typesafe.ai/idea-fuel) page.

Try "a creature that evolved exclusively to win arguments on the internet", "the thing that eats lost socks" or "an owl crossed with an octopus". Turn it, tap a part to change it, make it walk and dance, keep it.

## Start it

### With Docker, one command

In the folder of this project:

```
docker compose up
```

Then open <http://127.0.0.1:8050>. The image is about 155 MB and holds no key. To bring your own [Jev key](#get-a-jev-key), put one line in a file named `.env` in the same folder, or export the variable before you start:

```
TYPESAFE_API_KEY=your-key
```

Only your own computer can reach the page, the app does not run as root, and its data stays in the volume `creatures` when the container is replaced. Another port: `FORGE_PORT=9000 docker compose up`. Without Compose: `docker build -t creature-forge .`, then `docker run --rm -p 127.0.0.1:8050:8050 -e TYPESAFE_API_KEY creature-forge`.

*Tested with:* `docker compose up` from a fresh copy, with Docker Compose 5.5 on the Podman engine. It has not been run on Docker's own engine yet. With Podman, `podman build` and `podman run` work the same way; for Compose, Podman's API socket has to run (`systemctl --user start podman.socket`).

### Without Docker

You need [Python](https://www.python.org/downloads/) 3.11 or newer and a browser. No graphics card is needed.

1. **Download.** On this page press the green **Code** button, then **Download ZIP** (about 50 MB), and unpack it.
2. **Start.** Open the unpacked folder and start the file for your computer:

   | | |
   |---|---|
   | **Windows** | Double-click `start-windows.bat`. When you install Python, tick *Add python.exe to PATH*. |
   | **macOS** | Double-click `start-mac.command`. If macOS blocks it, allow it in *System Settings → Privacy & Security*, then double-click it again. |
   | **Linux** | Open a terminal in the folder and type `./start.sh` |

The first start downloads three small packages, which takes about a minute. Then your browser opens at <http://127.0.0.1:8050>. To stop, close the window that opened.

If you prefer one command that is the same everywhere: `python start.py`

## Get a Jev key

The ready-made creatures work without a key. To forge your own, Jev has to read your words, and Jev needs a key:

1. Sign in at [console.typesafe.ai/keys](https://console.typesafe.ai/keys) and create a key. TypeSafe makes Jev and sets its price.
2. In Creature Forge press **add it here**, paste the key and press **Save key**.

The app keeps the key in its memory only, sends it to nobody but TypeSafe, and forgets it when it stops. [Setup](docs/setup.md) shows how to keep it.

## Why Jev?

Jev is a small, fast model by TypeSafe. It writes no text and draws no pictures. It judges: you give it a question with possible answers, and it says how likely each one is.

Code can know things too. When a sentence names an animal, a person, a colour, a material, a size, a number, a part or a hat, code alone finds it. But *a lighthouse keeper who talks to storms* tells code only that somebody is a person. What kind of creature that should be is a matter of judgment.

![Three sentences, each built by code alone and by code with Jev](docs/pictures/why-jev.jpg)

**We tested it, in a small test.** A blind judge got 12 creatures and 12 sentences and had to say which belongs to which. Guessing gives 1.

| Right, of 12 | Sentences that name an animal | Ideas, such as *optimism stuck in a long traffic jam* |
|---|---|---|
| Code with Jev | 12 | **8** |
| Code alone | 12 | 2 |
| Default answers | 3 | 3 |
| Random answers | 0 | 1 |

So where the words name things, code alone does just as well. Where they only *mean* something, Jev makes the difference.

How far to trust this: it is two times 12 sentences, each forged once, on 23 December 2026, before things could come to life. The sentences were new, written by helpers who had seen nothing of the project. The judges were language models, a fresh one for every sheet. Some bodies were repaired between forging and judging, for all four rows alike. With 12 more ideas later, Jev got 8 again and code alone 3. A strict judge who saw one creature at a time and asked "is it exactly this?" called 5 of 40 new sentences right, 18 partly right and 17 wrong. The sentences, answers and keys of the matching sheets, twelve sentences each, are in [`tests/proof/matching.json`](tests/proof/matching.json).

*Why Jev?* in the app does the same with your own sentence: it builds it both ways, and says so when code alone gets it right too.

## How it works

A chain of small judgments turns the sentence into a creature. The app shows them while they are made:

![Jev's decisions about a creature that wins arguments on the internet: eight small eyes, four arms, bright yellow, smug](docs/pictures/decisions.jpg)

| Round | Jev is asked | *A lighthouse keeper who talks to storms* |
|---|---|---|
| 1 | What do the words ask for? What is it there for, how should people feel, what should nobody forget? | a character with a story · it guides · awe · its light |
| 2 | How does it stand, move and notice the world? | it hardly ever moves · massive · sharp eyes that see far |
| 3 | Which body suits that? What must each part be able to do? | a lighthouse, come to life · the head: watch in darkness |
| 4 | Which shape does each job best? Which skin, colour, age, temper, voice, walk, dance and home? | pale eyes that seem to give off light · legs like pillars · old stone · bright yellow details |
| 5 | Code lays out three complete designs. Which one fits best, and which part goes against the rest? What does it carry? | the first design · its mouth · a lantern |
| 6 | Only if a part went against the rest: what goes best with everything else? | a plain thin mouth |

Each round sees only the earlier answers it needs. A real animal or an ordinary person takes two rounds, a mixture three, an idea or an unusual character five or six. Important choices are asked in two or three wordings and averaged.

**Jev judges, code builds.** Code never decides what your words mean. It joins the parts to one body with one skin, keeps the joints and the balance right, and obeys what you tapped. The few fixed rules stand in one short file, [`backend/rules.py`](backend/rules.py), and the app shows it whenever one of them was used.

**The library describes itself.** Every head, leg, skin, voice and place is one entry in [`library/`](library) that says what it looks like, what it is good for and where it can attach. The questions are made from these entries. Add a part as data and Jev can choose it at once, without new code.

**A few choices go a long way.** For an invented creature Jev makes at most ten picks for the body: one of 47 bodies and then, where that body has room for them, a head, eyes, a mouth, a neck, horns or ears, arms, legs, a tail and something for the back. That makes an estimated 2 million clearly different bodies. The count takes shapes that look alike as one and leaves out necks, eyes, mouths, arms, colours, skins and clothes. Most of them would suit nobody's sentence, which is why the choosing matters more than the number.

**Things come to life.** When a sentence is about a thing or a feeling, Jev may choose one of 24 things, such as a teapot, a suitcase or a lighthouse, and give it a face, a mouth, eyes, arms and legs of its own. A face can wear 15 expressions, from beaming to heartbroken.

**Same answers, same creature.** Jev's answers are saved with the creature. That is why *What if?* can show you the runner-up without asking again.

## Play with it

![Professor Blaze, on fire, walks and then breakdances in the app](docs/pictures/dance.webp)

- **Change it** in your own words, or tap a part. This is the one that wins arguments, after "It argued so hard that it caught fire.":

  ![The same creature, burning, in a place full of lava](docs/pictures/changed.jpg)

- **Walk** and **Dance**, with sound. Jev picks the walk and one of seven dances to suit the creature; you can choose another.
- **Settings** has the picture quality. *Auto* picks one for your computer. *Light* and *Medium* need no graphics card. *High* needs one; it was built on a computer without a graphics card, so its speed is not measured.

## Before and after

The same request in the first release and now: *"Create a glass creature that lives in a swamp, with long legs, green clear wings, glowing orange eyes, and a stinger tail."*

![The first release drew a flat picture; now it is a 3D creature](docs/pictures/before-after.jpg)

The first release drew a flat picture from ready shapes (a panel of its page hid the right wing in the only screenshot we have). Now it is one 3D body with everything the sentence names: glass, long legs, green clear wings, orange eyes, a stinger tail and a swamp. It moves, can be changed part by part, and can be downloaded as a GLB file for Blender or a game.

## What it cannot do yet

- It can only build from the parts in its library. If none truly fits, Jev takes the closest and the app says so.
- Not every animal is measured yet. For a clownfish, a wasp or a pigeon the closest relative stands in, and the app says so.
- Joins between very different animals sometimes show.
- Speed: on an ordinary computer a plain animal takes about 4 to 7 seconds, a creature with clothes about 7 to 11.
- Capes stay stiff while a creature dances, and hands can pass through them.
- A new shape, skin, voice or walk is only data. A new dance or a new kind of place still needs code.
- Jev can misread a request. Say it differently, try *What if?*, or change the part.
- Picture quality *High* was built on a computer without a graphics card, so its speed on a real one is not measured.

## Whose work is in it

The bodies are cut, reshaped and joined from these models, and none is shown as it was. Thank you:

[Fennec Fox](https://sketchfab.com/3d-models/fennec-fox-32bdd73dbf4949c28e56fe350d036033) by yanix ·
[Lioness](https://sketchfab.com/3d-models/free-strong-lioness-4k-84d56e6cfcf247cb8fe468312f371677) by Pedro B. Goulart ·
[Deer](https://sketchfab.com/3d-models/deer-full-body-2205809f7e61444db62640b2d02c89f3) by zcxsad1 ·
[Horse](https://sketchfab.com/3d-models/free-horse-3d-model-e4ebd72418bb4256b04d0adca6324cdd) by DinoReplicas ·
[Bear](https://sketchfab.com/3d-models/sculpting-shack-bear-9501ebf9f3f54176a7d2863b6f912be7) by Pat Crandley ·
[Octopus Tentacle](https://sketchfab.com/3d-models/octopus-tentacle-3227ddffbf3c4ade8825df70ccc17f2e) by Daniel Gryningstjerna (all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) ·
[Barn owl](https://sketchfab.com/3d-models/barn-owl-0e65de5934db4f0eae02835ba7227dcc) by Virtual Museums of Małopolska ·
[MakeHuman](https://github.com/makehumancommunity/makehuman) (both CC0)

Every part and its source: [ASSETS.md](ASSETS.md). Every card, picture and 3D file you save names the people whose models are in it; keep those names when you share it.

---

[Setup and keys](docs/setup.md) · [How it works](docs/architecture-map.md) · [The questions Jev gets](docs/questions.md) · [Testing](docs/testing.md) · [Changes](CHANGELOG.md) · [Security](SECURITY.md) · [MIT License](LICENSE) for the code, [other licences](NOTICE) for the work of others
