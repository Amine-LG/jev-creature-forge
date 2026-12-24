"""One sentence becomes a creature. Jev answers the rounds of questions.py; compile.py turns the answers into a body, always the same one."""
from __future__ import annotations

import json
import time
import uuid
from typing import AsyncIterator

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now

from . import compile, price, questions as Q, visitors
from .config import MODEL
from .line import line
from .migrations import CURRENT_GENOME_VERSION
from .phenotype import build as build_phenotype
from .rules import note_flat
from .visitors import folder, get_api_key, ledger as open_ledger


def public_receipt(row: dict) -> dict:
    usage = row["response"].get("usage", {})
    free = bool(row.get("cache_hit"))                            # an answer the hosted site was given before
    estimate = 0.0 if free else price.cost(row["requested_model"], usage.get("input_tokens"), row.get("timestamp"))
    return {
        "request_id": f"{row.get('spec_id', 'call')}:{row.get('timestamp', '')}",
        "request": {"state": row["state"], "questions": row["questions"],
                    "requested_model": row["requested_model"]},
        "response": row["response"],
        "model": row["response"].get("model"),
        "route": row.get("provider_route"),
        "timestamp": row.get("timestamp"),
        "latency_ms": round(row.get("latency_ms") or 0, 1),
        "input_tokens": usage.get("input_tokens"),
        "output_tokens": usage.get("output_tokens"),
        "reported_cost_usd": 0.0 if free else usage.get("cost"),
        "estimated_cost_usd": estimate,
        "cache_hit": free,
    }


def spent(receipt: dict) -> dict:
    """What one answered call cost, told at once: a run that is stopped later has still paid it."""
    return {"calls": 1, "cost_usd": receipt["reported_cost_usd"] if receipt["reported_cost_usd"] is not None else receipt["estimated_cost_usd"]}


def totals(receipts: list[dict], ledger: BudgetLedger, run_id: str) -> dict:
    reported = [r["reported_cost_usd"] for r in receipts]
    return {
        "requests": len(receipts), "http_attempts": ledger.counts(run_id)["run_reserved"],
        "input_tokens": sum(r["input_tokens"] or 0 for r in receipts),
        "output_tokens": sum(r["output_tokens"] or 0 for r in receipts),
        "estimated_cost_usd": sum(r["estimated_cost_usd"] for r in receipts),
        "reported_cost_usd": sum(reported) if all(v is not None for v in reported) else None,
    }


async def generate(prompt: str, judged: dict | None = None, after: int = 0) -> AsyncIterator[dict]:
    """The rounds of ARCHITECTURE.md. Each round asks all its questions at once and sees what the rounds before it decided.
    Jev's answers are kept in one object, `judged`; compile() alone turns them into a creature.
    With a `judged` that already holds the rounds up to `after` (see questions.back_to), only the later rounds are asked again."""
    api_key = get_api_key()
    if not api_key: raise RuntimeError("A TypeSafe API key is not configured")
    run_id = "forge-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]; output = folder(run_id); output.mkdir(parents=True, exist_ok=False)
    ledger = open_ledger(); engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=10, output=output, api_key=api_key, concurrency=1, line=line()); receipts: list[dict] = []; raw: list[dict] = []; tree_rows: list[dict] = []
    yield {"type": "stage", "stage": "understanding"}
    yield {"type": "start", "run_id": run_id, "prompt": prompt, "model": MODEL, "timestamp": utc_now(), "budget_before": ledger.counts(run_id)}
    try:
        judged = judged or Q.begin(prompt)
        for level in range(1, after + 1):
            if items := compile.rows(judged, level): tree_rows.append({"level": level, "title": Q.TITLES[level], "items": items}); yield {"type": "decisions", **tree_rows[-1]}
        for level in range(after + 1, len(Q.ROUNDS) + 1):
            state, asked = Q.ask(level, judged); judged = Q.settle(level, judged)
            if not asked: continue
            began = time.monotonic(); request = {"state": state, "questions": Q.wire(asked)}
            row = await engine.evaluate({"id": f"round-{level}", "group": "forge-generation", **request}, MODEL)
            if row.get("status") != "ok": raise JevRequestError(row)
            receipts.append(public_receipt(row)); judged = Q.add(judged, asked, row["response"]["answers"])
            raw.append({"name": f"Round {level}", "ms": round((time.monotonic() - began) * 1000), **{k: receipts[-1].get(k) for k in ("input_tokens", "output_tokens")}, "cost_usd": receipts[-1]["reported_cost_usd"] or receipts[-1]["estimated_cost_usd"], "request": request, "response": row["response"]["answers"]})
            items = compile.rows(judged, level);  tree_rows.append({"level": level, "title": Q.TITLES[level], "items": items}); yield {"type": "decisions", **tree_rows[-1], "spent": spent(receipts[-1])}
            if not visitors.PUBLIC: note_flat(folder(run_id).parent, items)          # these questions can quote the words, so a public site keeps none
            if level == 1: yield {"type": "stage", "stage": "choosing"}
        made = compile.compile(judged); genome = made["genome"]; genome["card"] = card_of(judged); rows, decisions = made["rows"], made["decisions"]; phenotype = build_phenotype(genome, decisions)
        tree_rows = [{"level": level, "title": Q.TITLES[level], "items": [r for r in rows if r["level"] == level]} for level in Q.ROUNDS if any(r["level"] == level for r in rows)]
        sums = totals(receipts, ledger, run_id) | {"ms": sum(r["ms"] for r in raw)}
        summary = {"run_id": run_id, "prompt": prompt, "genome": genome, "decisions": decisions, "tree": tree_rows, "sources": [{"id": s} for s in genome.get("sources") or []], "phenotype": phenotype, "note": " ".join(dict.fromkeys(made["notes"])) or None,
                   "alternatives": [], "explain": {}, "raw": capped(raw), "model": MODEL, "genome_schema_version": CURRENT_GENOME_VERSION, "provenance": {"model": MODEL, "route": "typesafe-direct", "genome_schema_version": CURRENT_GENOME_VERSION}, "totals": sums, "completed_at": utc_now()}
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
        (output / "forge-summary.json").write_text(json.dumps(summary, ensure_ascii=False) + "\n", encoding="utf-8")
    finally:
        await engine.close()


def card_of(judged: dict) -> dict:
    """The name Jev picked and the next two, and the five steps of its card, kept with the creature."""
    ranked = sorted((judged["answers"].get("name") or {}).items(), key=lambda kv: (-kv[1], kv[0])); best = {k[5:]: max(p.items(), key=lambda kv: (kv[1], kv[0])) for k, p in judged["answers"].items() if k.startswith("rate_") and p}
    return {"ratings": {k: [int(step) * 25, round(p, 3)] for k, (step, p) in best.items()}, **({"name": ranked[0][0], "names": [n for n, _ in ranked[:3]]} if ranked else {})}


def capped(raw: list[dict], most: int = 200_000) -> list[dict]:
    """Requests and answers for the developer view. Long ones lose their questions' options first, and say so."""
    if len(json.dumps(raw)) <= most: return raw
    return [{**r, "cut": True, "request": {"state": r["request"]["state"], "questions": {k: q["instructions"] for k, q in r["request"]["questions"].items()}}} for r in raw]
