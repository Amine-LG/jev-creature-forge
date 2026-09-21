"""Run a frozen semantic evaluation with real receipts. Explicit opt-in only."""
from __future__ import annotations

import argparse
import asyncio
from datetime import datetime, timezone
import json
import os
from pathlib import Path

from backend.config import DATA, LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP, ROOT
from backend.forge import generate
from jev_lab.core import BudgetLedger

MANIFEST = ROOT / "tests" / "frozen-evaluation.json"


def naive_keyword_router(prompt: str) -> dict:
    """Deliberately naive offline comparator: first literal family token wins."""
    words = prompt.lower()
    routes = {
        "bear": ("bear",), "primate": ("orangutan", "gibbon", "monkey", "ape"),
        "humanoid": ("human", "person"), "avian": ("owl", "bird", "archaeopteryx"),
        "canine": ("wolf", "dog", "dhole"), "feline": ("cat", "leopard", "caracal"),
        "ungulate": ("sheep", "okapi", "horse", "deer"),
    }
    selected = next((family for family, tokens in routes.items() if any(token in words for token in tokens)), "unknown")
    return {"family": selected, "other_decisions": {}, "method": "first authored literal family token"}


async def run(phase: str, group: str, case_ids: set[str] | None = None) -> Path:
    if os.environ.get("FORGE_LIVE") != "1":
        raise RuntimeError("Set FORGE_LIVE=1 to authorize real Jev calls")
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if manifest["model"] != MODEL:
        raise RuntimeError("Frozen model does not match configured model")
    cases = [case for case in manifest[group] if not case_ids or case["id"] in case_ids]
    if case_ids and {case["id"] for case in cases} != case_ids:
        raise ValueError("Unknown frozen case id")
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    before = ledger.counts()
    conservative = len(cases) * 23  # Include each generation's retry allowance.
    if before["pass_reserved"] + conservative > before["pass_cap"]:
        raise RuntimeError("Frozen run could cross the fresh-pass cap; ask the user before continuing")
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    output = DATA / "evaluation" / f"{phase}-{group}-{stamp}"
    output.mkdir(parents=True, exist_ok=False)
    (output / "manifest.json").write_text(json.dumps({
        "phase": phase, "group": group, "model": MODEL, "cases": cases,
        "budget_before": before, "started_at": datetime.now(timezone.utc).isoformat(),
    }, indent=2) + "\n", encoding="utf-8")
    naive = []
    reports = []
    for case in cases:
        events = []
        try:
            async for event in generate(case["prompt"]):
                events.append(event)
        except Exception as error:
            events.append({"type": "runner_error", "error_type": type(error).__name__, "message": str(error)})
        (output / f"{case['id']}.json").write_text(
            json.dumps(events, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        final = events[-1]
        reports.append({
            "id": case["id"], "prompt": case["prompt"], "coverage": case["coverage"],
            "status": final.get("type"), "run_id": final.get("run_id"),
            "calls": final.get("totals", {}).get("requests"),
            "http_attempts": final.get("totals", {}).get("http_attempts"),
            "model": final.get("model"), "genome": final.get("genome"),
            "constraints": final.get("explicit_constraints"),
            "structural_issues": final.get("structural_issues", []),
        })
        if "implied" in case["coverage"]:
            naive.append({"id": case["id"], "prompt": case["prompt"],
                          "expected_semantics": case["implied"],
                          "naive": naive_keyword_router(case["prompt"])})
        print(json.dumps({"id": case["id"], "status": final.get("type"),
                          "calls": final.get("totals", {}).get("requests")}))
    after = ledger.counts()
    (output / "report.json").write_text(json.dumps(reports, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (output / "naive-router.json").write_text(json.dumps(naive, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (output / "budget.json").write_text(json.dumps({"before": before, "after": after}, indent=2) + "\n", encoding="utf-8")
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("phase", choices=("baseline", "diagnostic", "final"))
    parser.add_argument("group", choices=("regression", "holdout"))
    parser.add_argument("--cases", help="Comma-separated frozen case IDs for a targeted diagnostic run")
    args = parser.parse_args()
    selected = set(args.cases.split(",")) if args.cases else None
    print(f"RESULTS={asyncio.run(run(args.phase, args.group, selected))}")
