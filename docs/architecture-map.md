# How it works

Jev judges what words mean. Code builds the creature. Every visible part can be traced to a word you said, an answer from Jev, or a rule in the code.

```text
your words
  → read by code        what you said outright: "eight legs", "blue", "glass"        backend/constraints.py, scopes.py
  → asked of Jev        what is left open: which animals, which character, where it lives   backend/forge.py, crosses.py, questions
  → genome              one typed answer per question, with how sure Jev was and what came second
  → phenotype           measures, parts, materials, colours, manner, place           backend/phenotype.py, bodyplan.py, schemes.py, special.py
  → one body            parts are cut, reshaped and joined into one skin             static/forge3d/assembly/
  → one coat            fur, feathers, scales, glass, stone, lava, moss are painted  static/forge3d/skin/
  → movement            rest, walk and dance                                         static/forge3d/motion.js, gait.js, dance.js
  → picture             Light and Medium on the processor, High on the graphics card static/forge3d/soft.js, high/
```

The body and the coat are made in a background worker, so the page never freezes.

## Who decides what

- **You.** Words that are clear are obeyed by code and never asked again.
- **Jev.** Short questions with fixed answers, sent together in one to three calls. Jev writes no text and makes no shapes. The list is in [questions.md](questions.md).
- **Code.** Measures of real animals (`backend/species.json`), anatomy, joints, geometry, light, sound and movement.

If Jev does not answer, the app says so. It never puts default answers in Jev's place.

"Why it looks like this" shows each decision with its source: You, Jev or Code.

## Changing a creature

An edit goes the same way in small: Jev judges which part, which action and which source animal; code applies it to the finished creature (`backend/edits.py`, `revise.py`). Everything the words do not touch stays the same. If something cannot be done, one sentence says so.

## Movement and sound

`score.js` writes a dance as a score: beats, hits, a pause and a pose. The body (`dance.js`) and the music (`static/sound/music.js`) read the same score, so they cannot drift apart. Steps sound when `gait.js` puts a foot down. All sounds are made in the browser.

## Picture quality

`auto.js` measures the visitor's own browser and picks Light or Medium, or High where there is a real graphics card. It steps down when the picture struggles. A level chosen by hand is never overridden, only a lower one suggested. Changing the level redraws the same creature and asks Jev nothing. The files for High are loaded only when High is on.

## Where things are kept

Jev's key stays in the server's memory. The number of Jev calls is limited and counted in a small local file. Creatures on the shelf are kept in the browser. See [SECURITY.md](../SECURITY.md).

## Agreements between the modules

[light-contracts.md](light-contracts.md), [play-contracts.md](play-contracts.md) and [chamber-contracts.md](chamber-contracts.md) hold the exact shapes of the data that the modules hand to each other. The newest one wins.
