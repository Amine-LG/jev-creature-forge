# Where the README's pictures and claims come from

| README item | Source |
|---|---|
| Opening picture, the tree of decisions, the burning creature and the dance | Frames of a recording of the page itself, 24 December 2026, with real creatures and Jev's real answers. The sixteen of the opening picture are ready-made creatures; they were chosen because they came out well |
| "Why Jev?" | Three requests in `docs/pictures/creatures`, forged again on 24 December 2026, each twice: `*-code.json` is what code alone finds in the words (`backend/words_only.py`), `*-jev.json` is the same sentence with Jev. `make.mjs why` draws both sides |
| Before | `docs/screenshots/studio-provenance.png`, a screenshot of the first release, 21 September 2026 |
| After | The same request, forged on 24 December 2026 with version 2.0.0, first try, saved as `glass-swamp.json` and drawn by `make.mjs before` |
| Install | A fresh `git clone` into an empty folder on Linux with Python 3.12, a new environment and no key, 22 December 2026, on a busy computer with four cores and no graphics card. The ZIP is 50 MB, 58 MB unpacked; the first start took 24 seconds and adds 34 MB. The page opened in Chrome with a ready-made creature after 23 seconds, asked nothing from outside this computer, loaded no file of the High level, and the creature danced. Windows and macOS were not tried |
| An estimated 2 million clearly different bodies | `tools/test/space.py` counts what Jev can choose for an invented being. On offer: 22 billion combinations of body and shapes. Really different when built: 11 billion. Strictly: 2.2 million, with 158 shapes grouped by eye into those a stranger would tell apart, one body for each of the 8 ways to stand, and no necks, eyes, mouths, arms, colours, skins or clothes. 53 pairs that differ in one part were built in 3D: none failed, none had open skin, and the outline changed by 32 percent in the middle case; arms changed it by 3 to 4, so they are left out. The grouping is a judgment and stands in the script. It counts bodies that can be built, not good ones |
| The example in "How it works" | *A lighthouse keeper who talks to storms*, forged on 24 December 2026 with version 2.0.0; the table shows the winning answers |
| Speed | Four creatures made one after the other on the page with real Jev, 24 December 2026, on a busy computer with four cores and no graphics card: a badger 7.4 s, a moose 4.3 s, a librarian with a cardigan 6.8 s, a knight in a long red coat 10.8 s |
| Docker | `docker compose up` in a fresh clone, 24 December 2026: 155 MB, the page answered |

No picture is painted over. The opening picture shows the app at its best; not every request does as well. The page draws the same models with the same code as `make.mjs`; its light and size may differ a little.
