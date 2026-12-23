"""Can a stranger tell which creature belongs to which words? With Jev's answers, with neutral answers, with dice, and with what code alone finds
in the words (backend/words_only.py). Same questions, same builder, same camera.

  .venv/bin/python tests/proof/matching.py make PROMPTS.json DIR --jev FORGED_DIR --key KEY.json [--seed 7]
        PROMPTS.json [{"name", "prompt"}]; FORGED_DIR/<name>.json from tools/test/forge.py. Without --jev made-up answers stand in, to try it out.
        DIR/for-the-judge holds all a judge may see. KEY.json is sealed: which sheet is which, and which picture belongs to which words.
        --places: three more sheets, the same creatures standing in the habitat of their own answers
  node tests/proof/sheets.mjs DIR [--part 0/3]                        the sheets, without a browser; several parts at once are fine, the last one joins them
  .venv/bin/python tests/proof/matching.py score KEY.json ANSWERS.txt ...       lines such as "A 7 c": on sheet A picture 7 belongs to words c

Each sheet goes to a judge who has seen none of the others. By chance one of twelve is right, whatever the pictures show.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import random
from math import comb, factorial
from pathlib import Path

from answers import InvalidOperation, ROOT, apart, creature, dice, judged, mark, neutral, saved, weighed
from backend.words_only import Reading

LETTERS = "abcdefghijklmnopqrstuvwxyz"
TASK = """You see one sheet with {n} numbered creatures. Each is shown from the front and from the side.
Each creature was made from one of the {n} descriptions below. Every description belongs to exactly one creature.

Look at the sheet and decide which description belongs to which creature. Give all {n} answers, also where you have to guess; use every letter once.
Write one line for each creature: the letter of the sheet, the number, the letter of the description. For example: {sheet} 7 c
Then one more line for each creature that you were sure about, and why.

"""


def answered(version: str, job: dict, args) -> dict:
    """The creature of one description with the answers of one version. Dice that no builder could follow are thrown again, and that is said."""
    if version == "jev":
        j = saved(args.jev / f"{job['name']}.json") if args.jev else judged(job["prompt"], weighed(f"jev/{job['name']}"))
        if not j: raise SystemExit(f"{job['name']}: no saved answers")
        return creature(j)
    if version == "neutral": return creature(judged(job["prompt"], neutral))
    if version == "words": return creature(judged(job["prompt"], Reading(job["prompt"]).reply))
    for turn in range(9):
        try: return creature(judged(job["prompt"], dice(f"{args.seed}/{job['name']}/{turn}")))
        except InvalidOperation as e: print(f"dice for {job['name']} thrown again: {str(e)[:120]}")
    raise SystemExit("the dice never gave a creature")


PARTS = "head face eye ear nose snout mouth muzzle beak tooth teeth fang tusk trunk horn antler neck mane body belly back shell wing arm hand leg foot feet paw hoof hooves claw tail tentacle fin fur hair feather scale skin".split()


def named(prompt: str) -> list[str]:
    """The animals and parts of a body that a description names. An idea names none: what it looks like is Jev's work alone."""
    import sys
    sys.path.insert(0, str(ROOT / "tools/test")); from names import found, pieces, words
    return list(dict.fromkeys([*found(prompt, words(ROOT), prompt), *(w for w in pieces(prompt) if w in PARTS or w.rstrip("s") in PARTS)]))


def make(args) -> None:
    jobs = json.loads(args.prompts.read_text("utf-8")); r = random.Random(f"matching/{args.seed}"); n = len(jobs); show = args.dir / "for-the-judge"; bodies = args.dir / "bodies"; [d.mkdir(parents=True, exist_ok=True) for d in (show, bodies)]
    texts = r.sample(range(n), n); letter = {jobs[i]["name"]: LETTERS[k] for k, i in enumerate(texts)}; words = "".join(f"{LETTERS[k]}. {jobs[i]['prompt']}\n" for k, i in enumerate(texts))
    versions = ("jev", "neutral", "dice", "words"); kinds = [(v, "plain") for v in versions] + ([(v, "home") for v in versions] if args.places else []); sheets = dict(zip(r.sample(kinds, len(kinds)), "ABCDEFGH"))
    key = {"free": [job["name"] for job in jobs if not named(job["prompt"])], "seed": args.seed, "made_up": not args.jev, "sheets": {}}; plan = {}; kept: dict[tuple, str] = {}
    for (version, view), sheet in sorted(sheets.items(), key=lambda kv: kv[1]):
        order = r.sample(range(n), n); names = [jobs[i]["name"] for i in order]; plan[sheet] = {"view": view, "bodies": []}
        for i in order:
            if (version, i) not in kept:
                ph = answered(version, jobs[i], args)["phenotype"]; body, acts, _ = apart(ph); id = mark({"body": body, "habitat": acts.get("habitat")}); kept[version, i] = id; (bodies / f"{id}.json").write_text(json.dumps({"phenotype": ph}), "utf-8")
            plan[sheet]["bodies"].append(kept[version, i])
        key["sheets"][sheet] = {"version": version, "view": view, "right": {str(k): letter[name] for k, name in enumerate(names, 1)}, "names": names}
        (show / f"task-{sheet}.txt").write_text(TASK.format(n=n, sheet=sheet) + words, "utf-8")
    (args.dir / "plan.json").write_text(json.dumps(plan), "utf-8"); args.key.parent.mkdir(parents=True, exist_ok=True); args.key.write_text(json.dumps(key, indent=1), "utf-8")
    print(f"{len(key['free'])} of {n} descriptions name no animal and no part of a body: {', '.join(key['free'])}")
    print(f"{n} descriptions x {len(sheets)} sheets, {len(set(kept.values()))} different bodies. Next: node tests/proof/sheets.mjs {args.dir}, then each judge gets one sheet-X.jpg and task-X.txt from {show}\nSealed: {args.key}, sha256 {hashlib.sha256(args.key.read_bytes()).hexdigest()}")


def luck(n: int, k: int) -> float:
    """The chance that at least k of n are right when somebody pairs them blindly."""
    still = lambda m: sum((-1) ** i * factorial(m) // factorial(i) for i in range(m + 1)); return sum(comb(n, i) * still(n - i) for i in range(k, n + 1)) / factorial(n)


def score(args) -> None:
    key = json.loads(args.key.read_text("utf-8")); totals = {}
    for f in args.answers:
        said = {}
        for line in f.read_text("utf-8").splitlines():
            w = line.replace(".", " ").replace(":", " ").split()
            if len(w) >= 3 and w[0] in key["sheets"] and w[1].isdigit() and len(w[2]) == 1 and w[2].islower(): said.setdefault(w[0], {})[w[1]] = w[2]
        for sheet, got in said.items():
            s = key["sheets"][sheet]; n = len(s["right"]); right = [k for k, v in s["right"].items() if got.get(k) == v]; totals.setdefault(s["version"] + (" at home" if s.get("view") == "home" else ""), []).append((len(right), n)); twice = n - len(set(got.values()))
            print(f"{f.name}, sheet {sheet} = {s['version']}: {len(right)} of {n} right; by luck this good once in {1 / luck(n, len(right)):.0f}{f'; {n - len(got)} not answered' if len(got) < n else ''}{f'; {twice} letters not used' if twice else ''}. Right: {', '.join(s['names'][int(k) - 1] for k in right) or 'none'}")
        for sheet, got in said.items():
            s = key["sheets"][sheet]; ideas = [k for k, name in enumerate(s["names"], 1) if name in key.get("free", [])]
            if ideas and len(ideas) < len(s["names"]): print(f"    of the {len(ideas)} that name no animal and no part of a body: {sum(got.get(str(k)) == s['right'][str(k)] for k in ideas)} right")
    print(); [print(f"{v:16} {sum(a for a, _ in rows)} of {sum(b for _, b in rows)}") for v, rows in totals.items()]; print("luck             1 of each sheet, whatever it shows")
    if key["made_up"]: print("These were made-up answers, not Jev's.")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = p.add_subparsers(required=True)
    m = s.add_parser("make"); m.add_argument("prompts", type=Path); m.add_argument("dir", type=Path); m.add_argument("--jev", type=Path); m.add_argument("--key", type=Path, required=True); m.add_argument("--places", action="store_true"); m.add_argument("--seed", default="7"); m.set_defaults(run=make)
    c = s.add_parser("score"); c.add_argument("key", type=Path); c.add_argument("answers", type=Path, nargs="+"); c.set_defaults(run=score)
    a = p.parse_args(); a.run(a)
