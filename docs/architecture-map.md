# Architecture map

Jev evaluates bounded semantics. Deterministic code owns literal facts, relevance, invariants, state, arithmetic, anatomy, geometry, persistence, and validation.

## Generation graph

The graph is declared in `backend/schema.py`; `backend/forge.py` executes it.

```text
literal/scoped extraction
  → validity + independent concept gates
  → concept
  → anatomy routing
  → structure and appearance
  → morphology
  → details
  → anatomy resolution / contract checks
  → SVG renderer
```

The first request batches the `is_creature_request` Noul, independent top-level concept genes, and any ambiguous literal-attachment choices. Concept answers are then applied in authored order. Non-hybrid slots derive from the broad family; hybrids may make a separate routing request. Each later wave sends only unresolved questions whose declared prerequisites are already settled. A request is skipped when locks/contracts determine the whole wave. Batches are capped at 32 questions; current generation uses one to five requests with candidate exploration disabled in the UI.

State sent to a question consists of the original description, supported explicit locks, that gene's compact prerequisite fields, locally relevant semantic evidence, and the resolved family contract where needed. It does not include chat history, a persona, hidden reasoning instructions, or the full preceding transcript.

## Questions and values

`Choice` selects an unordered authored option. `Score` uses concrete ordered level descriptions; fractional outputs are mapped by code into documented family ranges. `Noul` is reserved for genuine yes/no judgments. Presence is decoded directly from one Noul; code never asks a separate negation and computes `1-p`.

`GENE_DEPENDENCIES` is the causal DAG. Inactive anatomy and broad natural-family facts are derived instead of asked. A characteristic-appearance gate controls palette/pattern/head-neck silhouette questions; a morphology gate controls distinctive proportions. Invented and hybrid concepts unlock bounded creative appearance. Exact user facts always remain locked.

## Genome and anatomy

Genome schema v3 contains typed semantic fields, `scoped_properties`, four construction owners (`head_family`, `body_family`, `limb_family`, `appendage_family`), appearance/morphology gates, and the reusable `neck_adornment` plus its ordered scale. Migrations preserve v1/v2 genomes and old provenance.

`static/anatomy-contract.json`, `backend/families.py`, and `backend/anatomy_contract.py` define required parts, sockets, ranges, stance, head profiles, natural counts, and forbidden combinations. Fine-grained local sources such as strigiform eyes remain in scoped provenance; a whole slot is normalized to a valid broad construction contract. `static/anatomy.js` supplies family construction, while `static/renderer.js` supplies shared SVG primitives, materials, depth layers, transitions, mane/ruff/frill and other detail geometry. Rendering is a pure function of genome plus seed.

## Provenance path

```text
prompt span → explicit lock / scoped fact
question id → primitive → full distribution → selected typed value
dependency values → deterministic derivation rule
resolved slot owner → renderer rule / SVG part
```

Every decision records origin (`explicit`, `inferred`, `creative`, `derived`, or local `manual`), model/request identity where applicable, dependencies, and a renderer rule ID. Raw redacted receipts preserve requested and returned model IDs. The part inspector and Decisions/Raw calls panes expose the chain; known unsupported requests and undrawn adaptations are labeled as renderer limitations.

## Provider and persistence boundary

`jev_lab/core.py` constructs official SDK `Choice`, `Score`, and `Noul` objects, pins `jev-1.13.0`, redacts credentials, stores per-call receipts, and charges the persistent SQLite attempt ledger. The server accepts a terminal `TYPESAFE_API_KEY` or a process-memory Settings key and never includes either in exports. Generation cancellation closes the stream and releases the operation lock. Replay, sculpting, import/export, migrations, anatomy resolution, and rendering make no Jev calls.
