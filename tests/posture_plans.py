"""Creatures for posture.test.mjs, one JSON line each, made from the data without a Jev call: a new body or part in library/ is tested by itself.

  python tests/posture_plans.py [--share 0/2] [--every] [--only WORD]

Every body gets a spread of heads, arms, legs, tails, crowns and backs (each entry meets several bodies), then a few creatures with all of
them at once; then mixtures of two animals, and every creature saved in tests/fixtures. --every: each entry on each body.
"""
import argparse
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT))
from backend import library                                  # noqa: E402
from backend.compile import compile           # noqa: E402
from backend.phenotype import build                          # noqa: E402
from backend.revise import HUMAN, WHOSE, facts               # noqa: E402
from backend.species import library as animals               # noqa: E402

REGIONS = {"head": 4, "arms": 2, "legs": 3, "tail": 3, "crown": 3, "back": 3}      # how many entries each body meets one at a time
MIXED = 6


def based(body: dict) -> tuple[dict, list[dict]]:
    first, rest = body["build"][0], body["build"][1:]
    if first["do"] == "whole": return facts(first["from"], first.get("with"), first.get("owners")), rest
    return {"concept_type": "invented", "sources": [], **{gene: first[k] for k, gene in (("scheme", "body_scheme"), ("legs", "leg_count"), ("alien", "body_idea")) if k in first}}, rest


def library_cases(every: bool):
    lib = library.load(); turn = dict.fromkeys(REGIONS, 0)
    for id, body in lib["bodies"].items():
        genome, rest = based(body); open_to = {r: library.attachable(r, body, lib) for r in REGIONS if r in body["has"]}
        yield id, genome, rest
        for r, rows in open_to.items():
            keys = list(rows); n = len(keys) if every else min(REGIONS[r], len(keys))
            for k in [keys[(turn[r] + i) % len(keys)] for i in range(n)]: yield f"{id} + {k}", genome, rest + rows[k]["build"]
            turn[r] += n
        for i in range(MIXED):
            dice = random.Random(f"{id} {i}"); some = [(r, dice.choice(list(rows))) for r, rows in open_to.items() if dice.random() < .75]
            if some: yield f"{id} + " + " + ".join(k for _, k in some), genome, rest + [o for r, k in some for o in open_to[r][k]["build"]]


def mixtures(every: bool):
    """The body of one, some parts of another: the way two named animals are put together."""
    names = [*animals(), HUMAN, "woman"]
    for i, one in enumerate(names):
        for n in range(4 if every else 1):
            dice = random.Random(f"{one} {n}"); other = dice.choice([x for x in names if x != one]); owners = {w: other if dice.random() < .4 else one for w in WHOSE}; owners["head"], owners["torso"] = (one, other) if (i + n) % 2 else (other, one)
            yield f"{owners['torso']} x {owners['head']}: " + ", ".join(w for w in WHOSE if owners[w] == owners["head"]), facts(owners["torso"], owners["head"], owners), []


def saved():
    for f in sorted((ROOT / "tests/fixtures").glob("*/*.json")):
        d = json.loads(f.read_text("utf-8"))
        if d.get("genome"): yield f"saved {f.parent.name}/{f.stem}", d["genome"], d["decisions"]
        elif d.get("answers") and d.get("library"): made = compile(d); yield f"saved {f.parent.name}/{f.stem}", made["genome"], made["decisions"]


def cases(every: bool = False):
    for name, genome, orders in [*library_cases(every), *mixtures(every)]: yield name, {**genome, **({"built": [{**o, "who": "jev"} for o in orders]} if orders else {})}, [], orders
    for name, genome, decisions in saved(): yield name, genome, decisions, [*(genome.get("built") or []), *(genome.get("edits") or [])]


if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("--share", default="0/1"); p.add_argument("--every", action="store_true"); p.add_argument("--only", default=""); a = p.parse_args(); k, n = map(int, a.share.split("/"))
    for i, (name, genome, decisions, orders) in enumerate(cases(a.every)):
        if i % n != k or a.only not in name: continue
        try: ph = build(genome, decisions)
        except Exception as e: print(json.dumps({"name": name, "error": repr(e)[:300]})); continue
        print(json.dumps({"name": name, "orders": orders, "phenotype": ph}))
