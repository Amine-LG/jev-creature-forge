*History: the check of the first release, 20 September 2026. The numbers are of that version.*

# Release readiness — 20 September 2026

The current checkout is a standalone loopback application with pinned runtime dependencies, an MIT license, security guidance, versioned genome migration, persistent call accounting, and no committed credentials. Patch bundles and repository archives from earlier work were removed from the tracked tree; intentional test fixtures and the documented screenshot remain.

## Verified in this pass

| Check | Result |
|---|---|
| Python suite | 149 passed; one upstream Starlette deprecation warning |
| JavaScript contracts | 13 passed plus all renderer assertions |
| Portable startup | Passed with a real isolated loopback process; zero Jev calls |
| Fresh Linux source install | New temporary venv installed runtime/dev requirements; startup and all 149 Python tests passed |
| Browser renderer smoke | Ten authored silhouettes passed; zero Jev calls |
| Responsive/interaction browser check | Ten widths, Stop/restore, replay, zoom and fit passed; zero Jev calls |
| Settings browser check | Popup, in-memory key, environment-key status, forget, auth error and mobile behavior passed; zero Jev calls |
| Dependency checks | `pip check` passed; npm reported no production vulnerabilities |
| Live semantic sample | 12 varied prompts, 46 requests, mean 3.83/max 5, zero reported contract/state issues |
| Call ledger after verification | `takeover-2026-09-20`: 1,298 / 1,500 attempts |

The live sample included named animals, unnamed ecological descriptions, explicit bilateral colors, a slot-routed hybrid, an invented creature, appendage negation, unusual modifiers, and an explicit six-legged mutation. This is a dated inspection sample, not an accuracy or reproducibility benchmark.

## Publication boundaries

- The API key can come from `TYPESAFE_API_KEY` or the Settings dialog; dialog values remain only in server memory. Receipts and exports are redacted.
- The server is intentionally loopback-only and is not a hardened multi-user deployment.
- Raw receipts and screenshots under ignored `artifacts/` may contain prompts and should be reviewed before sharing.
- Renderer output remains stylized and bounded. Unsupported literal topology and stored semantic adaptations without dedicated geometry are disclosed.
- Jev outputs are judgments with retained distributions, not facts. Provider availability, future model behavior, pricing, and reproducibility are not guaranteed by this check.
