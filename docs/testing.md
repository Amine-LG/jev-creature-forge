# Testing without confusing fixtures with evidence

Run from the repository root, with the repo venv's Python. Normal checks do not contact Jev.

| Check | Command | What it actually verifies |
|---|---|---|
| Python offline suite | `python -m pytest tests -q` | Constraints, dependency DAG, atomic questions, anatomy ownership, migrations, SDK transport fixtures, budgeting, safe errors |
| Portable startup | `python -m tests.portable_smoke` | ASGI/static routes and a real isolated loopback server, no key, temporary ledger |
| JS contracts and framing | `npm test` | Continuous geometry, anatomy exclusivity, regional isolation, import/export validation and stream/error parsing |
| Settings and the real server | `npm run test:settings` | Own isolated server; fake keys saved, never shown again and forgotten; missing key; a saved creature opened through the server; no generation |
| The page | `npm run test:page` | Own server and stand-ins for Jev, the body and the 3D view, no graphics card: the text stays, one request for a double click, decisions landing, notes and errors, undo, save, quality, background and sound choices remembered, keyboard, four screen sizes. On a slow computer run it in halves: `node tests/page.test.mjs visits` and `... journey` |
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
| `node tools/test/whole.mjs creature.json ...` | Counts open edges and loose pieces of a body |

## Optional paid checks — not release defaults


`python scripts/semantic_eval.py --live` runs 12 varied named, implied, ecological, bilateral, hybrid, invented, negated, and modified prompts and records their typed genomes. The 20 September 2026 release run used 46 requests. It is an inspection harness, not an accuracy benchmark.

`python -m scripts.frozen_eval --help` describes the optional authored prompt suite. It also requires `FORGE_LIVE=1` and a TypeSafe key in the runner's environment; a key saved in a separate server process is not available to a CLI process. The historical `regression`/`holdout` names are retained for compatibility, **not a claim that these prompts remain unseen**. No historical results absent from the checkout should be inferred from the fixture manifest.

The final publication pass ran `semantic_eval.py` once after question/stage changes. Mock transport tests remain responsible for transport edge cases; that live sample does not establish future provider availability, calibration, price, or quota.

## Screenshot provenance

The README image is a zero-call browser replay of the archived hybrid genome after applying current deterministic locks/defaults. It is not a recognition benchmark or a fresh API result. Generated test screenshots otherwise stay in `artifacts/`; do not add entire timestamped galleries to public documentation.
