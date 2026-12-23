"""An authored Jev for tests: it takes the quiet option of every question unless a test says otherwise. No network, no key."""
import asyncio
import copy
import json
import re
import subprocess
from functools import cache
from pathlib import Path

import pytest

from backend import forge

QUIET = ("unsaid", "none", "none_of_these", "nobody", "flesh")


class Jev:
    calls: list[dict] = []
    says: dict = {}                                       # question id -> option, or {option: chance}, or a number

    def __init__(self, **kwargs): self.calls.clear()

    async def evaluate(self, spec, model):
        self.calls.append(copy.deepcopy(spec)); answers = {}
        for key, q in spec["questions"].items():
            said = self.says.get(re.sub(r"_way\d$", "", key))              # every wording of one question gets the same answer
            if q["type"] == "noul": answers[key] = {"noul": (.9 if key.endswith(("_same", "_fits")) else .05) if said is None else float(said)}
            elif q["type"] == "score": level = 2 if said is None else said; answers[key] = {"score": float(level), "probabilities": {str(level): 1.0}}
            else:
                if isinstance(said, str) and said not in q["criteria"]: raise AssertionError(f"{said} is no option of {key}: {list(q['criteria'])}")
                odds = said if isinstance(said, dict) else {said or next((k for k in QUIET if k in q["criteria"]), next(iter(q["criteria"]))): 1.0}
                answers[key] = {"choice": max(odds, key=odds.get), "probabilities": odds}
        return {"status": "ok", "spec_id": spec["id"], "timestamp": str(len(self.calls)), "requested_model": model, "state": spec["state"], "questions": spec["questions"],
                "response": {"answers": answers, "usage": {"input_tokens": 1}, "model": model}}

    async def close(self): pass


class Ledger:
    def counts(self, run_id=None): return {"run_reserved": len(Jev.calls)}


@pytest.fixture
def jev(monkeypatch, tmp_path):
    monkeypatch.setenv("TYPESAFE_API_KEY", "test-only"); monkeypatch.setattr(forge, "folder", lambda run: tmp_path / run); monkeypatch.setattr(forge, "SemanticEngine", Jev); monkeypatch.setattr(forge, "open_ledger", Ledger); Jev.says = {}
    return Jev


def collect(iterator):
    async def run(): return [event async for event in iterator]
    return asyncio.run(run())


def forged(prompt: str, **says) -> dict:
    """The finished creature when Jev answers like this."""
    Jev.says = says; return collect(forge.generate(prompt))[-1]


@cache
def parts() -> set[str]:
    """Every part a body can name: the files, and what is sculpted by rule in static/forge3d/assembly."""
    root = Path(__file__).parents[1] / "static"; js = f"import({json.dumps((root / 'forge3d/assembly/registry.js').as_uri())}).then(m => console.log(JSON.stringify(Object.keys(m.grownParts))))"
    grown = set(json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True, timeout=30).stdout))
    return {p.stem for p in (root / "assets3d/parts").glob("*.glb")} | {"flipper", "stalk", "head_dinosaur"} | grown | {f"{side}_{name[4:]}" for name in grown if name.startswith("leg_") for side in ("fore", "hind")}
