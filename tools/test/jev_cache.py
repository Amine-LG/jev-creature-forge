"""For tests only: remembers every Jev answer by its exact state and question, so the same creature is never asked twice.

install() replaces SemanticEngine.evaluate. Only questions never seen before reach Jev; they count against the normal caps.
FORGE_JEV_CACHE names the folder (shared by all test runs). FORGE_JEV_OFFLINE=1 refuses new questions instead of asking.
"""
import copy
import hashlib
import json
import os
import time
from pathlib import Path

from jev_lab.core import SemanticEngine

FOLDER = Path(os.environ.get("FORGE_JEV_CACHE", "/tmp/forge-jev-cache")); asked = {"new": 0, "kept": 0, "calls": 0}


def key(model, state, question) -> Path:
    h = hashlib.sha256(json.dumps([model, state, question], sort_keys=True, ensure_ascii=False).encode()).hexdigest(); return FOLDER / h[:2] / (h + ".json")


def install() -> None:
    if getattr(SemanticEngine, "remembers", False): return
    real = SemanticEngine.evaluate; SemanticEngine.remembers = True

    async def evaluate(self, spec, model):
        if spec.get("images"): return await real(self, spec, model)
        kept, missing = {}, {}
        for k, q in spec["questions"].items():
            f = key(model, spec["state"], q)
            if f.exists(): kept[k] = json.loads(f.read_text())
            else: missing[k] = q
        asked["kept"] += len(kept); asked["new"] += len(missing)
        if missing:
            if os.environ.get("FORGE_JEV_OFFLINE") == "1": raise RuntimeError(f"{len(missing)} questions are not in the cache: {', '.join(list(missing)[:6])}")
            asked["calls"] += 1; row = await real(self, {**spec, "questions": missing}, model)
            if row.get("status") != "ok": return row
            for k, q in missing.items():
                f = key(model, spec["state"], q); f.parent.mkdir(parents=True, exist_ok=True); t = f.with_suffix(f".{os.getpid()}.tmp"); t.write_text(json.dumps(row["response"]["answers"][k])); t.replace(f)
            row = copy.deepcopy(row)
        else:
            row = {"spec_id": spec["id"], "group": spec["group"], "state": spec["state"], "requested_model": model, "provider_route": "cache", "status": "ok", "attempt": 1, "latency_ms": 0.0, "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ"), "response": {"model": model, "answers": {}, "usage": {}}}
        row["questions"] = spec["questions"]; row["cache_hit"] = not missing; row["response"]["answers"] = {k: kept[k] if k in kept else row["response"]["answers"][k] for k in spec["questions"]}
        return row

    SemanticEngine.evaluate = evaluate
