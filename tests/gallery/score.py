"""Turns a hand-written score list into scores.json and a short table, and compares it with an earlier round.

  python tests/gallery/score.py ROUND_DIR [EARLIER_ROUND_DIR] [--list other-prompts.json]
ROUND_DIR/scores.txt has one line per picture: name asked(0-2) made(0-2) cause what looks wrong
asked: is it what was asked, to a stranger. made: does it look born and well made. '-' as cause: nothing shared to fix.
"""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

more = [sys.argv.pop(i) for i in [sys.argv.index("--list")] * 2][1:] if "--list" in sys.argv else []
read = lambda d: {n: {"asked": int(a), "made": int(m), "cause": c, "wrong": w} for n, a, m, c, w in (l.split(None, 4) for l in (Path(d) / "scores.txt").read_text().splitlines() if l.strip())}
jobs = {j["name"]: j for f in [Path(__file__).parent / "prompts.json", *more] for j in json.loads(Path(f).read_text())}
kind = lambda n: jobs[n]["kind"] if n in jobs else "edit"
now = read(sys.argv[1]); (Path(sys.argv[1]) / "scores.json").write_text(json.dumps(now, indent=1))
for k in ("real", "cross", "imaginary", "odd", "edit"):
    r = [v for n, v in now.items() if kind(n) == k]
    if r: print(f"{k:10} {len(r):3}   asked {sum(v['asked'] for v in r):3}/{2 * len(r)}   made {sum(v['made'] for v in r):3}/{2 * len(r)}   right at once {sum(v['asked'] == 2 for v in r)}, not recognisable {sum(v['asked'] == 0 for v in r)}")
made = [v for n, v in now.items() if kind(n) != "edit"]; print(f"creatures  {len(made)}   asked {sum(v['asked'] for v in made)}/{2 * len(made)}   made {sum(v['made'] for v in made)}/{2 * len(made)}")
causes = defaultdict(list)
for n, v in now.items():
    if v["cause"] != "-" and v["asked"] + v["made"] < 4: causes[v["cause"]].append(n)
for c, names in sorted(causes.items(), key=lambda x: -len(x[1])): print(f"{len(names):3}  {c}: {', '.join(names)}")
if len(sys.argv) > 2:
    old = read(sys.argv[2])
    for word in ("WORSE", "better"):      # one mark lower is worse, even when the other mark went up
        for n, v in now.items():
            if n not in old: continue
            fell = any(v[k] < old[n][k] for k in ("asked", "made")); rose = any(v[k] > old[n][k] for k in ("asked", "made"))
            if fell if word == "WORSE" else rose and not fell: print(f"{word} {n}: {old[n]['asked']}+{old[n]['made']} -> {v['asked']}+{v['made']}  {v['wrong']}")
