"""One sentence becomes a creature: Jev answers the questions of tree.py, and the answers become genes and a body."""
from __future__ import annotations

import json
import time
import uuid
from typing import AsyncIterator

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now

from . import bodies, tree
from .asked import number_notes
from .card import card, questions as card_questions
from .config import MODEL
from .crosses import HUMAN, a as a_or_an, name as source_name
from .families import specialize
from .levels import settled
from .migrations import CURRENT_GENOME_VERSION
from .phenotype import alternatives, build as build_phenotype
from .schema import GENE_DEPENDENCIES, GENES, LIKENESS_GENE_IDS, WAVES, Gene
from .semantics import PRESENCE, derivation_inputs, inactive_value
from .species import NONE
from .told import explain, landed
from .visitors import folder, get_api_key, ledger as open_ledger

INPUT_PRICE_PER_MILLION_USD = 0.042


def dependency_values(gene_id: str, genome: dict) -> dict:
    return {key: genome[key] for key in GENE_DEPENDENCIES.get(gene_id, ()) if key in genome}


def public_receipt(row: dict) -> dict:
    usage = row["response"].get("usage", {})
    estimate = (usage.get("input_tokens") or 0) * INPUT_PRICE_PER_MILLION_USD / 1_000_000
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
        "reported_cost_usd": usage.get("cost"),
        "estimated_cost_usd": estimate,
        "cache_hit": False,
    }


def decode(gene: Gene, answer: dict, genome: dict | None = None) -> tuple[object, dict[str, float]]:
    if gene.primitive == "choice":
        return answer["choice"], answer["probabilities"]
    if gene.primitive == "noul":
        p = float(answer["noul"])
        return p >= 0.5, {"true": p, "false": 1 - p}
    return float(settled(answer["probabilities"], answer["score"])), answer["probabilities"]      # a designed level, never a fraction


def remember_likeness(genome: dict, gene_id: str, probabilities: dict) -> None:
    """Keep the whole answer for likeness genes: the phenotype blends with it and needs no new call."""
    if gene_id in LIKENESS_GENE_IDS:
        stored = dict(genome.get("likeness") or {})
        stored[gene_id] = {k: round(float(p), 4) for k, p in sorted(probabilities.items(), key=lambda kv: -kv[1]) if p >= .01}
        genome["likeness"] = stored


def totals(receipts: list[dict], ledger: BudgetLedger, run_id: str) -> dict:
    reported = [r["reported_cost_usd"] for r in receipts]
    return {
        "requests": len(receipts), "http_attempts": ledger.counts(run_id)["run_reserved"],
        "input_tokens": sum(r["input_tokens"] or 0 for r in receipts),
        "output_tokens": sum(r["output_tokens"] or 0 for r in receipts),
        "estimated_cost_usd": sum(r["estimated_cost_usd"] for r in receipts),
        "reported_cost_usd": sum(reported) if all(v is not None for v in reported) else None,
    }


def neutral(gene: Gene):
    """The value of a question nobody had to ask."""
    if gene.primitive == "score": return 2.0
    if gene.primitive == "noul": return False
    options = gene.options or {}; return next((k for k in ("none", "unspecified", "inherit", NONE, "unspecific") if k in options), next(iter(options)))


def write_down(genome: dict, locks: dict, answers: dict, follows: dict, receipts: dict) -> list[dict]:
    """Every gene in order: what the words lock, what Jev answered, what follows from the kind of body, and what is a fact of the parts."""
    decisions, known = [], {**genome, **{k: v["value"] for k, v in locks.items()}, "_semantic_requests": [], "_lent": False}
    for wave_id, wave_label, genes in WAVES:
        for gene in genes:
            row = {"index": len(decisions) + 1, "gene": gene.id, "label": gene.label, "primitive": gene.primitive, "wave": wave_id, "wave_label": wave_label, "renderer_rule_id": f"geometry:{gene.id}",
                   "depends_on": list(dependency_values(gene.id, known)), "dependency_values": dependency_values(gene.id, known), "node_id": f"decision-{len(decisions) + 1}"}
            if gene.id in locks: lock = locks[gene.id]; row.update(value=lock["value"], origin="explicit", evidence=lock["evidence"], probabilities={}, sure=max(lock.get("probabilities", {}).values(), default=None), jev_value=lock["value"], confidence=None)
            elif gene.id in follows: row.update(value=follows[gene.id][0], origin="inferred", evidence=follows[gene.id][1], probabilities={}, jev_value=follows[gene.id][0], confidence=None)
            elif gene.id in answers and inactive(gene.id, known) is None:
                value, odds = decode(gene, answers[gene.id]); row.update(value=value, origin="inferred", evidence=None, probabilities=odds, jev_value=answers[gene.id].get("choice", value), confidence=answers[gene.id].get("confidence"), request_id=receipts.get(gene.id))
            else:
                value = inactive_value(gene.id, known); causes = derivation_inputs(gene.id, known)
                row.update(value=neutral(gene) if value is None else value, origin="derived", probabilities={}, evidence=f"Anatomical rule: {json.dumps(causes)}", depends_on=list(causes), dependency_values=causes)
            genome[gene.id] = known[gene.id] = row["value"]; remember_likeness(genome, gene.id, row["probabilities"]); decisions.append(row)
    return decisions


def inactive(key: str, known: dict):
    """A part that is not there needs no answer. Everything else Jev was asked keeps Jev's answer."""
    parent = PRESENCE.get(key); return inactive_value(key, known) if parent and known.get(parent) in (False, "none") else None


async def generate(prompt: str) -> AsyncIterator[dict]:
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("A TypeSafe API key is not configured")
    run_id = "forge-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]
    output = folder(run_id)
    output.mkdir(parents=True, exist_ok=False)
    ledger = open_ledger()
    engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=10, output=output, api_key=api_key, concurrency=1)
    receipts: list[dict] = []; answers: dict[str, dict] = {}; by: dict[str, str] = {}; told: set[str] = set(); tree_rows: list[dict] = []

    async def ask(name: str, questions: dict, **state) -> dict:
        row = await engine.evaluate({"id": name, "group": "forge-generation", "state": {"description": prompt, **state}, "questions": questions}, MODEL)
        if row.get("status") != "ok": raise JevRequestError(row)
        receipts.append(public_receipt(row)); got = row["response"]["answers"]; answers.update(got); by.update(dict.fromkeys(got, receipts[-1]["request_id"])); return got

    def show(stage: str, questions: dict, keys) -> dict:
        items = tree.shown([(k, questions[k], answers[k]) for k in keys if k in questions and k in answers]); tree_rows.append({"stage": stage, "title": tree.STAGES[stage], "items": items}); return {"type": "decisions", **tree_rows[-1]}

    yield {"type": "stage", "stage": "understanding"}
    yield {"type": "start", "run_id": run_id, "prompt": prompt, "model": MODEL, "timestamp": utc_now(), "budget_before": ledger.counts(run_id)}
    try:
        # 1. What is asked for, which animals it is made of, and what the words say about each part.
        q = tree.first(prompt); await ask("request", q)
        kinds = tree.odds(answers, "request_kind"); kind = answers["request_kind"]["choice"]; probability = 1 - kinds.get("not_a_creature", 0); accepted = probability >= .5
        sources, found = tree.who(answers) if accepted else ([], [])
        yield show("request", q, ["request_kind", *(f"source_{i + 1}" for i in range(len(sources)))])
        yield {"type": "validity", "validity": {"accepted": accepted, "probability": probability, "distribution": kinds}}
        if not accepted:
            summary = {"run_id": run_id, "prompt": prompt, "rejected": True, "reason": "Jev found no creature in those words. Try an animal, a mix of two, or something nobody has seen yet.", "model": MODEL,
                       "totals": totals(receipts, ledger, run_id), "completed_at": utc_now()}
            (output / "rejection-summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            yield {"type": "rejected", **summary, "budget_after": ledger.counts(run_id)}; return
        yield {"type": "stage", "stage": "choosing"}
        words = [k for k in q if k.startswith(("colour_", "made_", "size_", "count_", "say_", "covering")) and k != "made_of" and (tree.true(answers, k) if q[k]["type"] == "noul" else tree.pick(answers, k))]
        if words: yield show("words", q, words)

        # 2. Whose head, chest, limbs, skin and tail; or, for a being nobody has seen, which kind of body.
        free = kind in {"invented", "idea"} or not sources; q = tree.body_questions(sources, free)
        if free: q |= tree.free_questions(sources, kind)
        if len(sources) > 1: q |= {k: specialize(GENES[k], {"sources": sources, "cross_kind": answers["cross_kind"]["choice"]}, GENES[k].question()) for k in (*tree.REGIONS, "cross_seam", "cross_spread")}
        portrait = tree.portrait; person = lambda: {"garment": GENES["garment"].question(), "mark": specialize(GENES["mark"], {"sources": sources}, GENES["mark"].question())}
        early = {"sources": sources, "temperament": answers["temperament"]["choice"], "made_of": answers["made_of"]["choice"]}
        if not free and len(sources) == 1: q |= {**tree.last_questions(early), **card_questions(prompt), **(person() if sources == [HUMAN] else {})}; await ask("body", q, **portrait(early))
        else: await ask("body", q, **({"built_from": [source_name(s) for s in sources]} if len(sources) > 1 else {}))
        if free and any(tree.true(answers, f"mostly_{i}") for i in range(len(sources))): free = False               # "a stone lion": its body is an animal's after all
        everyone = sources; sources, lent = tree.lenders({}, answers, sources, free) if len(sources) > 1 or free else (sources, [])
        if free: sources = []
        idea = answers["body_idea"]["choice"] if free else None
        yield show("body", q, [*(k for k in q if k.startswith("mostly_")), "body_idea", *(["head_like"] if "scheme" in bodies.built(idea) else [])] if free else [k for k in ("body_scheme", *tree.REGIONS) if k in q and len(everyone) > 1])
        read = tree.read(answers, everyone); locks, orders = read["locks"], tree.merge(read["orders"], lent)

        # 3. What covers an imagined being, and for everybody: how it dances, what it sounds like, where it is at home.
        after = {**early, "sources": sources, "body_idea": idea, **{r: answers[r]["choice"] for r in tree.REGIONS if r in answers and len(sources) > 1}}; own = bodies.built(idea)
        dreamt = free or kind == "invented" and len(sources) == 1                       # a unicorn has the body of a horse, but nobody has seen its colour
        if "dance" not in answers or dreamt:
            q = {**(tree.surface_questions(free and "like" not in own, bool(own.get("wings"))) if dreamt else {}), **tree.last_questions(after), **card_questions(prompt), **(person() if HUMAN in sources else {"garment": GENES["garment"].question()} if idea == "person" else {})}
            await ask("person", q, **portrait(after))
            if dreamt: yield show("surface", q, [k for k in ("surface", "primary_color", "secondary_color", "size", *tree.SHOWS, "wing_style") if k in q])
        yield show("person", {**q, "temperament": GENES["temperament"].question()}, ["temperament", "dance", "voice", "home"])

        # From here on it is arithmetic: every answer becomes a gene, and every gene a part of the body.
        genome: dict[str, object] = {"sources": sources or ([own["like"]] if "like" in own else []), "human_build": read["figure"], "card": card(answers)}
        if orders: genome["said"] = orders
        follows = {"cross_kind": (tree.joined(answers) if len(sources) > 1 else "none", None)}; reason = "Follows from the kind of body Jev chose"
        if own.get("scheme"): follows |= {"body_scheme": (own["scheme"], reason), "leg_count": (own["legs"], reason), "has_wings": (bool(own.get("wings")) or own["scheme"] == "winged_two_legs", reason)}
        if "like" in own: follows["concept_type"] = ("modified", reason)
        if not free: follows["body_idea"] = ("none", None)
        if answers["made_of"]["choice"] != "flesh": follows["unusual_material"] = (True, None)
        asked = {k: v for k, v in answers.items() if k in GENES and not (k in {*tree.REGIONS, "body_scheme", "cross_seam", "cross_spread"} and len(sources) < 2) and not (k == "head_like" and "scheme" not in own)}
        decisions = write_down(genome, locks, asked, follows, by)
        for event in landed(decisions, told, 6): yield event
        yield {"type": "sources", "sources": sources, "found": found}
        phenotype = build_phenotype(genome, decisions); note = " ".join(dict.fromkeys(x for x in (*honest(answers, everyone, free, idea, genome), *read["notes"], *phenotype.pop("missed", []), *number_notes({k: v for k, v in read["counts"].items() if v or k not in {"legs", "arms"}}, phenotype), phenotype.get("approx")) if x)) or None
        if (genome.get("card") or {}).get("name"): yield {"type": "landed", "text": f"Jev names it {genome['card']['name']}", "sure": answers["name"]["probabilities"].get(genome["card"]["name"])}
        summary = {"run_id": run_id, "prompt": prompt, "genome": genome, "decisions": decisions, "tree": tree_rows, "sources": found, "phenotype": phenotype, "note": note,
                   "alternatives": alternatives(genome, decisions), "explain": explain(genome, decisions, phenotype, build_phenotype), "model": MODEL, "genome_schema_version": CURRENT_GENOME_VERSION,
                   "provenance": {"model": MODEL, "route": "typesafe-direct", "genome_schema_version": CURRENT_GENOME_VERSION}, "totals": totals(receipts, ledger, run_id), "completed_at": utc_now()}
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
        (output / "forge-summary.json").write_text(json.dumps(summary, ensure_ascii=False) + "\n", encoding="utf-8")      # evidence is written once the creature is on its way
    finally:
        await engine.close()


async def by_levels(prompt: str, judged: dict | None = None, after: int = 0) -> AsyncIterator[dict]:
    """The rounds of ARCHITECTURE.md. Each round asks all its questions at once and sees what the rounds before it decided.
    Jev's answers are kept in one object, `judged`; compile() alone turns them into a creature.
    With a `judged` that already holds the rounds up to `after` (see questions.back_to), only the later rounds are asked again."""
    from . import compile, questions as Q
    from .rules import note_flat
    api_key = get_api_key()
    if not api_key: raise RuntimeError("A TypeSafe API key is not configured")
    run_id = "forge-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]; output = folder(run_id); output.mkdir(parents=True, exist_ok=False)
    ledger = open_ledger(); engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=10, output=output, api_key=api_key, concurrency=1); receipts: list[dict] = []; raw: list[dict] = []; tree_rows: list[dict] = []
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
            items = compile.rows(judged, level); note_flat(folder(run_id).parent, items); tree_rows.append({"level": level, "title": Q.TITLES[level], "items": items}); yield {"type": "decisions", **tree_rows[-1]}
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


def honest(answers: dict, sources: list[str], free: bool, idea: str | None, genome: dict) -> list[str]:
    """One sentence for each place where nothing on offer really fitted and the closest was built."""
    out = []; far = [source_name(s) for i, s in enumerate(sources) if answers["request_kind"]["choice"] in {"real", "cross"} and s != HUMAN and f"same_{i}" in answers and not tree.true(answers, f"same_{i}", .4)]
    if far: out.append(f"I have not measured every animal you named, so the closest one stands in: {' and '.join(a_or_an(n) for n in far)}.")
    if free and "body_fits" in answers and not tree.true(answers, "body_fits", .35): out.append("None of the bodies I can build is quite right for it, so this is the closest one.")
    if "home_fits" in answers and not tree.true(answers, "home_fits", .35): out.append("I have no place that is really its home, so it stands in the closest one.")
    return out
