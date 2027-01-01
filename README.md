# Creature Forge

**Type any sentence, and it becomes a living 3D creature.** Play now: **[forge.aminelg.com](https://forge.aminelg.com)**

[![You type "a duck with a law degree". Jev's decisions grow like a tree. Then the duck stands there, with a wig and a book, and dances.](docs/pictures/hero.webp)](https://forge.aminelg.com)

## Six creatures, six sentences

| “a duck with a law degree” | “a snail who got a speeding ticket” | “a fridge that judges you at midnight” |
|:---:|:---:|:---:|
| ![A duck with a law degree](docs/pictures/six-duck.jpg) | ![A snail who got a speeding ticket](docs/pictures/six-snail.jpg) | ![A fridge that judges you at midnight](docs/pictures/six-fridge.jpg) |
| **“a hamster who runs a crime empire”** | **“a strawberry with very big opinions”** | **“a tiger with the wings of a swan”** |
| ![A hamster who runs a crime empire](docs/pictures/six-hamster.jpg) | ![A strawberry with very big opinions](docs/pictures/six-strawberry.jpg) | ![A tiger with the wings of a swan](docs/pictures/six-tiger.jpg) |

## Robots, and everything in between

Ask for a robot and it gets a body of hard parts: a dark window with lights for a face, ball joints, and a finish from shiny to rusty. Robots and animals can lend each other parts, both ways:

| “a miner robot with drills for hands” | “a grandfather robot with a big moustache” | “a unicorn robot with a rainbow mane” |
|:---:|:---:|:---:|
| ![A yellow robot with a helmet and two drills](docs/pictures/robot-miner.jpg) | ![A brown robot with a big black moustache](docs/pictures/robot-grandfather.jpg) | ![A purple robot with four legs, a horn and a mane in many colours](docs/pictures/robot-unicorn.jpg) |
| **“half robot, half wolf”** | **“a cat with robot legs”** | **“ein Roboter mit Elefantenrüssel und großen Ohren”** |
| ![A wolf whose body and legs are metal plates](docs/pictures/robot-wolf.jpg) | ![A striped cat on four metal legs](docs/pictures/robot-cat.jpg) | ![A robot with an elephant's trunk and big ears](docs/pictures/robot-trunk.jpg) |

The last one is German for "a robot with an elephant's trunk and big ears". Jev reads other languages too.

A robot has 180 choices in 16 places: beaks, antlers, propellers, dragon wings, boxing gloves, wheels, tracks, tentacles. Put a name in quotation marks, as in *a small robot called "BOLT"*, and it is painted on its chest. Tap any part to change it.

## How it works

| 1. You type | 2. Jev decides | 3. Code builds |
|---|---|---|
| ![A sentence in the box](docs/pictures/step-1.jpg) | ![Questions and Jev's answers, with how sure it was](docs/pictures/step-2.jpg) | ![The finished creature](docs/pictures/step-3.jpg) |
| Any sentence. A joke is fine. | What is it? How does it stand? What does it feel? Jev picks one answer to each question. | Code joins the parts to one body, puts skin on it, and it moves. |

Jev is a small, fast AI model by [TypeSafe](https://typesafe.ai). It writes no text and draws no pictures. It only judges. Press **How Jev made it** in the app to see each question, the answer Jev picked and how sure it was. One new creature costs about $0.001: a tenth of a cent.

## Why Jev?

The same sentence, built twice by the same code:

![Left without Jev, right with Jev: "a landlord from the bottom of the ocean"](docs/pictures/why-side.jpg)

Code alone finds the word "landlord" and builds a person. Jev judges what the whole sentence means: an octopus. When a sentence simply names an animal, code alone does just as well. [How we tested it](docs/how-it-works.md#the-test-behind-why-jev)

## What you can do

Drag to look at it from every side. Scroll or pinch on its head, a claw or a wheel to come closer, and you turn round that part.

Press **Change it** and say it in your own words. "Make it fly", and it flies. This one was "give it butterfly wings":

![A sentence changes the creature: the old body stays until the new one is ready](docs/pictures/change.webp)

Press **Dance**. Jev picks the dance that suits it, and you can choose another:

![A creature dances in the app](docs/pictures/dancing.webp)

Open one of 63 ready-made creatures, seven of them robots. They are free, and you see how each was decided:

![A ready-made creature is opened: first its decisions, then its body](docs/pictures/gallery.webp)

No idea? Press **Surprise me**. **Card** makes a picture to share. **Download** gives you the 3D file for Blender or a game; on a phone it is in **Settings**.

## How many creatures are possible?

| | Different shapes | How they are counted |
|---|---:|---|
| Robots | 219 trillion | one choice in each of 14 places, from the head to the wheels |
| Invented creatures | 27.6 billion | 47 body shapes, each with the heads, arms, legs, tails and wings that fit it |
| Mixes of three animals | 1.08 billion | any three of 230 animals, sharing six parts of the body |
| Things that come to life | 302 million | 49 things, such as a teapot or a lighthouse, with a face, arms and legs |
| Mixes of two animals | 1.63 million | any two of 230 animals |
| By name | 261 | 230 animals, 21 legendary beasts, 10 people |

That is before colour. Two of 27 colours, 10 finishes and 9 lights turn the robots alone into 14 quintillion, a 14 with 18 zeros. Then there are 47 things to wear, in 33,108 ways.

These are the combinations the app can choose from. Nobody has seen them all, and some look alike. Count again with `python tools/count.py`, which also explains each number.

## Run it yourself

You need [Python](https://www.python.org/downloads/) 3.11 or newer and a browser. No graphics card is needed.

1. **Download.** Press the green **Code** button on this page, then **Download ZIP** (about 87 MB). Unpack it.
2. **Start.** Windows: double-click `start-windows.bat`. macOS: double-click `start-mac.command`. Linux: `./start.sh`. Your browser opens by itself.
3. **Add your key.** Make one at [console.typesafe.ai/keys](https://console.typesafe.ai/keys), press **add it here** in the app, paste it and press **Save key**. The ready-made creatures work without a key.

With Docker: `docker compose up`, then open <http://127.0.0.1:8050>. More about [starting, Docker and keys](docs/setup.md).

---

## For the curious

Version 2.4.1, by [Amine-LG](https://github.com/Amine-LG). An independent project, not affiliated with TypeSafe. The original version was featured on their [Idea Fuel](https://typesafe.ai/idea-fuel) page.

**Who pays?** On [forge.aminelg.com](https://forge.aminelg.com) new creatures are paid by the author, so they have a daily limit. Ready-made creatures, dances, changes by hand and downloads are free. With your own key on your own computer there is no daily limit. The app keeps the key in its memory only and sends it to nobody but TypeSafe.

**More to read:** [How it works, in detail](docs/how-it-works.md) · [Setup and keys](docs/setup.md) · [The parts of the code](docs/architecture-map.md) · [The questions Jev gets](docs/questions.md) · [Testing](docs/testing.md) · [Where the pictures and numbers come from](docs/readme-evidence.md) · [Changes](CHANGELOG.md) · [Security](SECURITY.md)

## What it cannot do yet

- It can only build from the parts in its library. If none truly fits, Jev takes the closest and the app says so.
- It knows 230 animals and breeds by name. For any other the closest relative stands in, and the app says so. Giraffes, goats, sheep and deer still have the older bodies and look less like themselves.
- A robot has one head and two arms. If you ask for more, the app says so.
- Joins between very different animals sometimes show, and long fur can stretch when an animal lifts its arms high.
- Capes stay stiff while a creature dances, and hands can pass through them.
- A new shape, skin, voice or walk is only data. A new dance or a new kind of place still needs code.
- Jev can misread a request. Say it differently, try *What if?*, or change the part. "Asleep", "running" or "with one leg" are understood but not shown.
- Some things it cannot hold yet, such as an ice cream or a kite.
- Feelers, beaks and long hair can dip into the ground or the body for a moment in the wildest dance moves.

## Whose work is in it

The bodies are cut, reshaped and joined from these models, and none is shown as it was. Thank you:

[Fennec Fox](https://sketchfab.com/3d-models/fennec-fox-32bdd73dbf4949c28e56fe350d036033) by yanix ·
[Lioness](https://sketchfab.com/3d-models/free-strong-lioness-4k-84d56e6cfcf247cb8fe468312f371677) by Pedro B. Goulart ·
[Deer](https://sketchfab.com/3d-models/deer-full-body-2205809f7e61444db62640b2d02c89f3) by zcxsad1 ·
[Horse](https://sketchfab.com/3d-models/free-horse-3d-model-e4ebd72418bb4256b04d0adca6324cdd) by DinoReplicas ·
[Bear](https://sketchfab.com/3d-models/sculpting-shack-bear-9501ebf9f3f54176a7d2863b6f912be7) by Pat Crandley ·
[Octopus Tentacle](https://sketchfab.com/3d-models/octopus-tentacle-3227ddffbf3c4ade8825df70ccc17f2e) by Daniel Gryningstjerna ·
[Tyrannosaur Fight](https://sketchfab.com/3d-models/tyrannosaur-fight-1744f760164241fca5c906555433883a) by Joel Anderson ·
[Cat](https://sketchfab.com/3d-models/cat-named-maggie-7a078f6d97c748e3b19a042d71e2f012) by ChamberSu ·
[High Poly Crocodile](https://sketchfab.com/3d-models/high-poly-crocodile-43802be97361433fba89ae3ffd5d8696) by theredcow ·
[Cretoxyrhina](https://sketchfab.com/3d-models/cretoxyrhina-cb6c498b19cf432ea8effdd71ab6b8d3) by Julian Johnson-Mortimer ·
[Terrier](https://sketchfab.com/3d-models/terrier-54e67354447b41caa943c7ebd66b9732) by InaweofGod ·
[Dachshund](https://sketchfab.com/3d-models/dachshund-c9d5ba2792d9484c9c7655301ee55e3b) by tacosniper ·
[Bulldog Puppy](https://sketchfab.com/3d-models/bulldog-puppy-7081c9c27df244bf84774361888f58a2) by FainoDS ·
[Animated Dog, Shiba Inu](https://sketchfab.com/3d-models/animated-dog-shiba-inu-9abfce885a834399b2c3ccaed51cd474) by quander ·
[Rosalita](https://sketchfab.com/3d-models/rosalita-d7176802cbe74b7eb64043e360766e80) by eric3dee ·
[Rabbit](https://sketchfab.com/3d-models/rabbit-073eef14ae3c4d06808498c3ba895e67) by Dakota.Hinkle ·
[Kangaroo](https://sketchfab.com/3d-models/kangaroo-580f30f0910948d8bd757109379f52d6) by Devilmaryart ·
[Cow](https://sketchfab.com/3d-models/cow-frame-test-c5782e43dcf442718a25b49bed00f582) by Nyilonelycompany ·
[Camel](https://sketchfab.com/3d-models/camel-44ef2ea4b50a49e395e5e3ebbdc99f98) by omarme37 ·
[Free Gorilla](https://sketchfab.com/3d-models/free-gorilla-ad28003205884841a028e80edb4089ef) by Filip (all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) ·
[Barn owl](https://sketchfab.com/3d-models/barn-owl-0e65de5934db4f0eae02835ba7227dcc) by Virtual Museums of Małopolska ·
[Japanese Marsh Frog, F. kawamurai](https://sketchfab.com/3d-models/cc0-japanese-marsh-frog-f-kawamurai-df1ff3e1d36d4cf1837c8191eb207e24) by ffish.asia / floraZia.com ·
[MakeHuman](https://github.com/makehumancommunity/makehuman) (all three CC0)

Every part and its source: [ASSETS.md](ASSETS.md). Every card, picture and 3D file you save names the people whose models are in it; keep those names when you share it.

---

[MIT License](LICENSE) for the code, [other licences](NOTICE) for the work of others
