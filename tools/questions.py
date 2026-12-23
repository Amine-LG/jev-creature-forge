"""Write docs/questions.md from creatures Jev has judged: every question as it was really asked, with its options.

    python tools/questions.py tests/fixtures/judged/*.json > docs/questions.md
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.questions import TITLES  # noqa: E402

INTRO = """# The questions Jev is asked

Written by `tools/questions.py` from creatures Jev has really judged, so this is what was sent and not a plan. The wording stands in `backend/questions.py`, the options in `library/*.json`. Who decides what: [ARCHITECTURE.md](../ARCHITECTURE.md).

- One judgment for each question, short, about `description` (the words as typed) or `creature` (what is decided so far).
- "The words do not say" or "none of these" is an option wherever that can be true.
- All questions of a level go out in one call. Each level sees the earlier answers it needs.
- The questions that carry most of the creature are asked in several wordings ("also"), each with its options in another order. Their average counts.
- A question with one possible answer is not asked. The tree shows it as a code rule.
"""


def main(files: list[str]) -> None:
    told = [json.loads(Path(f).read_text()) for f in files]; told = [d.get("judged") or (d.get("genome") or {}).get("judged") or d for d in told]; print(INTRO)
    print("| Creature | Levels | Questions |\n|---|---|---|")
    for d in told: print(f"| {d['description']} | {len({q['level'] for q in d['asked'].values()})} | {sum(not q.get('only') for q in d['asked'].values())} |")
    seen = set()
    for d in told:
        print(f"\n## {d['description'][0].upper()}{d['description'][1:]}")
        for level in sorted({q["level"] for q in d["asked"].values()}):
            rows = [(k, q) for k, q in d["asked"].items() if q["level"] == level]; new = [(k, q) for k, q in rows if (shape := (k, re.sub(r'"[^"]*"', "", q["ask"]))) not in seen and not seen.add(shape)]
            print(f"\n### {level}. {TITLES[level]}\n\n{len(rows)} questions{'' if len(new) == len(rows) else f', {len(rows) - len(new)} of them as above'}.\n")
            if new: print("| Id | Question | Options | Jev chose |\n|---|---|---|---|")
            for k, q in new:
                o = list(q["options"].values()); best = max(d["answers"][k], key=d["answers"][k].get); show = "; ".join(o) if len(o) < 6 else f"{len(o)}: {'; '.join(o[:3])} …"
                also = "".join(f"<br>*also:* {w['ask']}" for w in (q.get("ways") or [])[1:])
                print(f"| {k} | {q['ask']}{also} | {show} | {q['options'].get(best, best)} ({d['answers'][k][best]:.0%}) |".replace("\n", " "))


if __name__ == "__main__": main(sys.argv[1:])
