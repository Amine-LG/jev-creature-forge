"""shuffle.py PROMPT...: asks the first call of each creature once more with the options of every question in another order,
and prints each answer that changed. Costs one Jev call for a prompt whose normal answers are already in FORGE_JEV_CACHE."""
import asyncio
import os
import random
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]; sys.path[:0] = [str(ROOT), str(Path(__file__).parent)]
import jev_cache  # noqa: E402
from backend import tree  # noqa: E402
from backend.config import MODEL  # noqa: E402
from backend.visitors import folder, get_api_key, ledger  # noqa: E402
from jev_lab.core import SemanticEngine  # noqa: E402


def top(answer: dict): return round(answer["noul"]) if "noul" in answer else max(answer["probabilities"], key=answer["probabilities"].get)


async def main(prompts: list[str]) -> None:
    straight = SemanticEngine.evaluate; jev_cache.install(); same = asked = 0; what = lambda a: {"kind": top(a["request_kind"]), "animals": tree.who(a)[0], **{k: v for k, v in tree.read(a, tree.who(a)[0]).items() if k in {"orders", "figure"}}}
    for n, prompt in enumerate(prompts):
        run = f"shuffle-{uuid.uuid4().hex[:8]}"; engine = SemanticEngine(ledger=ledger(), run_id=run, cap=4, output=folder(run), api_key=get_api_key(), concurrency=1); q = tree.first(prompt); rng = random.Random(n + 1)
        mixed = {k: {**v, "criteria": dict(rng.sample(list(v["criteria"].items()), len(v["criteria"])))} if v["type"] == "choice" else v for k, v in q.items()}
        spec = {"id": "request", "group": "shuffle", "state": {"description": prompt}, "questions": q}
        try: first = (await engine.evaluate(spec, MODEL))["response"]["answers"]; second = (await straight(engine, {**spec, "questions": mixed}, MODEL))["response"]["answers"]
        finally: await engine.close()
        choices = [k for k in q if q[k]["type"] == "choice"]; moved = [k for k in choices if top(first[k]) != top(second[k])]; asked += len(choices); same += len(choices) - len(moved)
        print(f"{prompt}: {len(choices) - len(moved)} of {len(choices)} the same; what is built from them: {'the same' if what(first) == what(second) else 'different'}")
        for k in moved: print("   ", k, *(f"{top(a[k])} {a[k]['probabilities'][top(a[k])]:.2f}" for a in (first, second)), sep="  ")
        if what(first) != what(second): print("    was", what(first)); print("    now", what(second))
    print(f"all: {same} of {asked}, {same / max(asked, 1):.1%}")


if __name__ == "__main__": asyncio.run(main(sys.argv[1:]))
