"""Bodies to be dressed, one JSON line each, for tools/test/outfits.mjs, which puts every outfit on each of them. No Jev calls.

  python tests/outfit_plans.py [--share 0/12] [--rounds 1]

Each body of library/ comes bare, and then with other heads, arms, legs, tails, crowns, backs and things worn or held, turned round so that each
of them has its turn. A body cut for a person (who gets sleeves, trousers, skirts and aprons) comes with many more of them.
"""
import argparse
import json

from posture_plans import HUMAN, WHOSE, animals, based, build, facts, library

REGIONS = ("head", "arms", "legs", "tail", "crown", "back", "neck")


def dress(kind: str) -> dict: return {"do": "dress", "value": kind, "part": "clothes"}


def cases(rounds: int = 1):
    lib = library.load(); things = list(lib["worn"]); turn = dict.fromkeys((*REGIONS, "worn"), 0); outfits = list(lib["garments"])

    def next_of(region: str, rows: dict) -> tuple[str, list[dict]]:
        k = list(rows)[turn[region] % len(rows)]; turn[region] += 1; return k, rows[k]["build"]
    for id, body in lib["bodies"].items():
        if any(o["do"] == "thing" for o in body["build"]): continue          # a thing that has come to life wears no clothes (revise.py says so)
        genome, rest = based(body); open_to = {r: rows for r in REGIONS if r in body["has"] and (rows := library.attachable(r, body, lib))}
        yield id, genome, rest + [dress(outfits[0])]
        person = any("upright" in str(o) or o.get("from") in {HUMAN, "woman"} for o in body["build"])
        for i in range(rounds * (max(map(len, open_to.values()), default=0) if person else 3)):          # crowns and backs hide much, so only every third has them
            some = [next_of(r, rows) for r, rows in open_to.items() if r not in {"crown", "back"} or i % 3 == 0]; worn = things[turn["worn"] % len(things)]; turn["worn"] += 1
            yield f"{id} + {' + '.join(k for k, _ in some)} with {worn}", genome, rest + [o for _, orders in some for o in orders] + lib["worn"][worn]["build"] + [dress(outfits[0])]
    # A person joined to an animal, both ways round.
    for i, other in enumerate(x for x in animals() if x != HUMAN):
        who = (HUMAN, "woman")[i % 2]; owners = {w: other if (i // 2 + j) % 3 == 0 else who for j, w in enumerate(WHOSE)}; owners["torso"] = who
        yield f"{who} x {other}: {', '.join(w for w in WHOSE if owners[w] == other)}", facts(who, other, owners), [dress(outfits[0])]


if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("--share", default="0/1"); p.add_argument("--rounds", type=int, default=1); a = p.parse_args(); k, n = map(int, a.share.split("/"))
    for i, (name, genome, orders) in enumerate(cases(a.rounds)):
        if i % n != k: continue
        try: ph = build({**genome, "built": [{**o, "who": "jev"} for o in orders]}, [])
        except Exception as e: print(json.dumps({"name": name, "error": repr(e)[:300]})); continue
        print(json.dumps({"name": name, "phenotype": ph}))
