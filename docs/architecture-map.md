# How it works

Jev judges what words mean. Code builds the creature. Every visible part can be traced to a word you said, an answer from Jev, or a rule in the code.

```text
your words
  → rounds of questions   Jev answers each with probabilities; up to six rounds       backend/forge.py, questions.py
  → compile               the answers become building orders, with no call and no chance   backend/compile.py, rules.py
  → genome                the saved creature: its genes, its orders and every answer
  → plan                  parts, measures, materials, colours, clothes, worn things, manner   backend/phenotype.py, revise.py, bodyplan.py
  → one body              parts are cut, reshaped and joined into one skin            static/forge3d/assembly/
  → coat and extras       fur, scales, stone and the like are painted; wings, clothes, worn things and hair are meshes of their own   static/forge3d/skin/
  → movement              rest, walk and dance                                        static/forge3d/motion.js, gait.js, dance.js
  → picture               on the processor, or on the graphics card for High          static/forge3d/soft.js, high/
```

The body and the coat are made in a background worker (`static/forge3d/maker.worker.js`), so the page does not freeze.

## Who decides what

- **You.** Your words go to Jev, which says what they state. What they state about a part counts more than what would suit it. What you tap counts, whatever was judged before.
- **Jev.** Short questions with fixed answers. All questions of one round go in one call. Jev writes no text and makes no shapes. Every question: [questions.md](questions.md).
- **Code.** Measures of real animals (`backend/species.json`), anatomy, joints, geometry, light, sound and movement, and the fixed rules of `backend/rules.py`.

If Jev does not answer, the app says so. It never puts default answers in Jev's place.

"Why it looks like this" shows each decision with its source: You, Jev or Code.

## Which file does what

| File | What it does |
|---|---|
| `backend/app.py` | The server |
| `backend/forge.py` | Asks the rounds and builds the result |
| `backend/questions.py`, `card.py` | What Jev is asked about a new creature; its name and ratings |
| `backend/compile.py` | Answers to building orders, and what became of each decision |
| `backend/edits.py` | The same for a change in your words |
| `backend/revise.py`, `phenotype.py`, `bodyplan.py`, `schemes.py`, `special.py`, `clothes.py`, `hair.py`, `forms.py`, `machines.py` | Orders to the plan of one body |
| `backend/choices.py` | The panel where a part is changed by hand, without Jev |
| `backend/library.py`, `library/` | Everything that can be chosen, described by itself |
| `backend/hosted.py`, `money.py`, `door.py`, `saved.py`, `polite.py`, `runs.py` | A site open to everybody, off by default: its settings, the money ledger, who is asking, answers given before, the runs that are kept for some days, sentences we do not make |
| `backend/words_only.py` | "Why Jev?": what code alone finds in the words, for the comparison only |
| `static/app.js`, `static/ui/` | The page |
| `static/forge3d/assembly/`, `skin/`, `maker.js` | The builder |
| `static/forge3d/machine/` | The builder of machines: hard pieces on the skeleton of a person (`robot.js`, `beast.js`, `trim.js`, `ride.js`), the letters of its name, their paint, the lights of the face |
| `static/forge3d/glb.js` | The download as `.glb` |

## Changing a creature

An edit goes the same way in small: Jev judges what the words touch and how it should be, and code carries that out on the creature that stands there (`backend/edits.py`, `revise.py`). What the words do not touch stays. If something cannot be done, one sentence says so.

## Movement and sound

`score.js` writes a dance as a score: beats, hits, a pause and a pose. The body (`dance.js`) and the music (`static/sound/music.js`) read the same score, so they stay together. Steps sound when `gait.js` puts a foot down. All sounds are made in the browser.

## Picture quality

`auto.js` measures the visitor's browser and picks Light or Medium, or High where there is a real graphics card. It steps down when the picture struggles. A level chosen by hand is not overridden. Changing the level redraws the same creature and asks Jev nothing.

## Where things are kept

Jev's key stays in the server's memory. The number of Jev calls is limited and counted in a small local file. Your creatures are kept in the browser. See [SECURITY.md](../SECURITY.md).
