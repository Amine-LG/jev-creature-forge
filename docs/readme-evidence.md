# README evidence

Checked on 21 September 2026 against the available local recordings. These are selected observations, not a benchmark. Raw receipts remain in ignored `artifacts/` and are not included in a fresh Git checkout.

| README item | Source |
| --- | --- |
| 12 prompts, 46 requests, mean 3.83, maximum 5 | `artifacts/final-semantic-eval-v2.json`; summed each result’s `totals.requests` |
| Structural check result | All 12 results have an empty `structural_issues` list; this checks constraints, dependencies, inactive fields and anatomical ownership, not recognition or semantic truth |
| Unnamed orange forest predator | `forge-20260920-201632-3c47f98f` |
| Long-distance pursuit predator | `forge-20260920-192151-70b5a366` in the 12-prompt sample |
| Glass swamp creature / hero | `forge-20260920-213916-fd240018` |
| Wolf body / owl head hybrid | `forge-20260920-192158-3ca02adb` in the 12-prompt sample |

Each run ID identifies `artifacts/runs/<run-id>/forge-summary.json` and its accompanying `results.jsonl`. Example values and attribution were checked against the recorded `decisions`, including `origin`; explicit words are not counted as inferred traits.

## Hero capture

`docs/screenshots/studio-provenance.png` is a 1440 × 900 Chromium screenshot of the Studio at application revision `08fbb1b`, taken on 21 September 2026. The recorded glass-creature genome, decisions, explicit constraints, resolved anatomy, provenance and original request receipts were imported through the existing file-import control. The right wing was clicked to open the real inspector. No genome values, page styles or displayed text were altered, and no new generation call was made.

The header shows historical telemetry from that four-request run. Its cost is the application’s local estimate, not provider billing; latency is recorded request latency, not an end-to-end benchmark. The image is a current procedural rendering of a stored result, not a screenshot of a new generation.

The current model and SDK pins were checked in `backend/config.py` and `pyproject.toml`. The 3,000-pass and 5,000-cumulative local guardrails were checked in `backend/config.py` and `jev_lab/core.py`. No new repeatability, accuracy, keyword-comparison or latency study was performed for the README.
