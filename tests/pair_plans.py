"""Every head on every body, one JSON line each, for tools/test/owners.mjs. No Jev calls.

  python tests/pair_plans.py [--share 0/40]      a share still meets every head and every body
"""
import argparse
import json

from posture_plans import based, build, library

if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("--share", default="0/1"); k, n = map(int, p.parse_args().share.split("/"))
    lib = library.load()
    for i, (b, body) in enumerate(lib["bodies"].items()):
        genome, rest = based(body); open_to = list(library.attachable("head", body, lib)) if "head" in body["has"] else []
        for j, head in enumerate(open_to):
            if (i + j) % n != k: continue
            name, orders = f"{b} + {head}", rest + lib["heads"][head]["build"]
            try: ph = build({**genome, "built": [{**o, "who": "jev"} for o in orders]}, [])
            except Exception as e: print(json.dumps({"name": name, "error": repr(e)[:300]})); continue
            print(json.dumps({"name": name, "phenotype": ph}))
