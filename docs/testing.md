# Testing without confusing fixtures with evidence

Run from the repository root, with the repo venv's Python. Normal checks do not contact Jev.

| Check | Command | What it actually verifies |
|---|---|---|
| Python offline suite | `python -m pytest tests -q` | The questions and what code does with the answers, the library, edits, building, saved creatures of older versions, budgeting, safe errors, the documents |
| Portable startup | `python -m tests.portable_smoke` | ASGI/static routes and a real isolated loopback server, no key, temporary ledger |
| JS contracts and framing | `npm test` | The builder, movement, the download, saved files, stream and error parsing, and the drawing of the first release |
| Settings and the real server | `npm run test:settings` | Own isolated server; fake keys saved, never shown again and forgotten; missing key; a saved creature opened through the server; no generation |
| The page | `npm run test:page` | Own server and stand-ins for Jev, the body and the 3D view, no graphics card: the text stays, one request for a double click, decisions landing, notes and errors, undo, save, quality, background and sound choices remembered, keyboard, four screen sizes. On a slow computer run it in halves: `node tests/page.test.mjs visits` and `... journey` |
| What people take away | `npm run test:share` | Own servers and the real builder: author, address and credits on the card, under the picture and in the 3D file; a saved creature shows its picture, name and cost before it is opened; right after a change the picture shows the new body |
| Phone, tablet and desktop | `npm run test:phone` | Own server; a ready-made creature's saved answers stand in for Jev: the tree fills the screen while it grows, can be scrolled, holds still while you read and goes on with "Latest"; nobody is pulled away when the creature is ready; the creature has its share of the screen; the decisions of a saved creature and of an older version open without a question |
| Every outfit on every body | `npm run test:outfits` | All eight outfits on each body of the library and on some 900 mixtures of heads, arms, legs, feet, tails and things worn: built, jointed, walked and danced. About an hour of computing; `npm test` runs a small share |
| A body that cannot be built | `npm run test:build` | Own server; the parts of the body are kept from arriving: the creature before it stays, the message says so, and "Try again" finishes the new one from the answers that are already there, without a question to Jev |
| Waiting | `npm run test:waiting` | Own server, a slow computer and a phone, no Jev call: a change is finished only together with its new body, a kept creature says who it is at once, and a stopped change leaves nothing behind |
| Ready-made creatures | `npm run test:catalogue` | Own server that cannot call Jev: only small pictures at first, one file per opened creature with its frozen design, one 3D scene; walking, dancing, the decisions and changes by hand send no question; "Change it" makes a copy and the original stays; the four shelves at five screen sizes |
| Every frame of every dance | `npm run test:dance` | Eleven kinds of body in five styles: nothing jumps, slides, or goes through the floor. `npm test` runs a short version |

Install `requirements-dev.txt` for Python tests. Browser tests additionally need `npm ci` and `npx playwright install chromium`. `FORGE_PYTHON` overrides the interpreter used by the settings test. `FORGE_CHROME` names another browser. `FORGE_SCREENSHOTS=/some/folder` makes the page test save its pictures. Open the app with `?mock=1` to use the page with stand-ins for everything, `?mock=view` to keep the real server and replace only the 3D part, and `?dev=1` for real timings and the creature without Jev's answers.

```powershell
# Windows, from the repository root
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest tests -q
.\.venv\Scripts\python.exe -m tests.portable_smoke
```

```bash
# Linux, from the repository root
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest tests -q
.venv/bin/python -m tests.portable_smoke
```

For browser checks, run the backend as described in README; then in a second terminal run `npm ci`, `npx playwright install chromium`, and the commands above. `npm test` requires Node 22+ but no running backend. On supported Linux distributions, Playwright's `npx playwright install --with-deps chromium` also installs required browser system libraries.

## Fresh Linux install

```bash
bash tests/linux-clean-install.sh
```

This copies only project source/tests/requirements to a fresh temporary directory, creates a new venv, installs dependencies, starts a real HTTP process and runs offline tests. It does not import a parent workspace or copy a credential/ledger. Its evidence directory is printed and retained. This is an installation smoke check, not a live semantic evaluation.

## Looking and listening

These make files to judge with your own eyes and ears. They need no key unless you forge something new.

| Tool | What it makes |
|---|---|
| `node tools/test/shot.mjs OUT creature.json ...` | Pictures of finished creatures from three sides, without a browser |
| `node tools/test/clip.mjs PORT OUT.mp4 dance:robot` | A clip of the real page, frame by frame, with the music of that dance |
| `node tools/test/listen.mjs PORT OUT` | Every sound as a file, with its loudness, peak and brightness |
| `node tools/test/outfits.mjs plans.jsonl --share 0/3` | Puts all eight outfits on every body of the library and on some 900 mixtures (`python tests/outfit_plans.py > plans.jsonl`), builds and joints them as the page does, walks and dances them, and prints every one that fails |
| `node tools/test/watch.mjs creature.json ... --strips OUT` | Dances the real body with its skin and clothes in all seven styles; measures torn skin, limbs inside the trunk and skirts that balloon, and draws a film strip of each dance |
| `node tools/test/whole.mjs creature.json ...` | Counts open edges and loose pieces of a body |

## The README's pictures

Where each comes from: [readme-evidence.md](readme-evidence.md). Generated test screenshots stay in `artifacts/`; do not add whole timestamped galleries to public documentation.

## What a public server says

`tests/test_release.py` starts the app in public mode, sends it damaged creatures, and fails when a word of a visitor reaches the output. Everything that server wrote is kept in `artifacts/public-output`: `output.txt` is its own log, and `errors-in-full.txt` has every error with all its words, which the log leaves out. `FORGE_TEST_ERRORS=/some/file` does the same for a server you start yourself. It is for tests: never set it where strangers are served.
