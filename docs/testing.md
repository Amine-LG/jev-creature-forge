# Testing without confusing fixtures with evidence

Run from the repository root, with the repo venv's Python. Normal checks do not contact Jev.

| Check | Command | What it actually verifies |
|---|---|---|
| Python offline suite | `python -m pytest tests -q` | Constraints, dependency DAG, atomic questions, anatomy ownership, migrations, SDK transport fixtures, budgeting, safe errors |
| Portable startup | `python -m tests.portable_smoke` | ASGI/static routes and a real isolated loopback server, no key, temporary ledger |
| JS contracts and framing | `npm test` | Continuous geometry, anatomy exclusivity, regional isolation, import/export validation and stream/error parsing |
| Settings/browser safety | `npm run test:settings` | Own isolated server; fake credentials, intercepted generation, reload/forget/errors, small viewport |
| Renderer browser smoke | `npm run test:browser` | Ten authored genomes, fitting, silhouette diversity, anatomy inspection and desktop layout; requires running app |
| Responsive UI | `npm run test:responsive` | Ten widths from 320 to 1440px; intercepted authored stream, free replay, Stop/restore, zoom and fit; requires running app |

Install `requirements-dev.txt` for Python tests. Browser tests additionally need `npm ci` and `npx playwright install chromium`. `FORGE_PYTHON` overrides the interpreter used by the settings test; `FORGE_BASE_URL` overrides renderer/responsive test URLs. The renderer test submits no generation; the responsive test intercepts its single generation request with an explicitly authored stream, never forwarding it to the backend. `FORGE_SCREENSHOTS` optionally changes the renderer test's ignored default output directory.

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

## Optional paid checks — not release defaults

`tests/studio-live.mjs` performs one real UI generation and then local replay/sculpt checks. It requires a running authenticated app and **`FORGE_LIVE=1`**. Generation uses one to five requests depending on which stages remain relevant. Set the environment variable only when you deliberately intend to spend requests. Existing persistent cumulative/scope limits still apply. The runner saves evidence under ignored `artifacts/`.

`python scripts/semantic_eval.py --live` runs 12 varied named, implied, ecological, bilateral, hybrid, invented, negated, and modified prompts and records their typed genomes. The 20 September 2026 release run used 46 requests. It is an inspection harness, not an accuracy benchmark.

`python -m scripts.frozen_eval --help` describes the optional authored prompt suite. It also requires `FORGE_LIVE=1` and a TypeSafe key in the runner's environment; a key saved in a separate server process is not available to a CLI process. The historical `regression`/`holdout` names are retained for compatibility, **not a claim that these prompts remain unseen**. No historical results absent from the checkout should be inferred from the fixture manifest.

The final publication pass ran `semantic_eval.py` once after question/stage changes. Mock transport tests remain responsible for transport edge cases; that live sample does not establish future provider availability, calibration, price, or quota.

## Screenshot provenance

The README image is a zero-call browser replay of the archived hybrid genome after applying current deterministic locks/defaults. It is not a recognition benchmark or a fresh API result. Generated test screenshots otherwise stay in `artifacts/`; do not add entire timestamped galleries to public documentation.
