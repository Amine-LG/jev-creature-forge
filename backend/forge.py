"""Recursive Jev orchestration for semantic genome construction and mutation."""
from __future__ import annotations

import json
import re
import time
import uuid
from typing import AsyncIterator

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now
from .config import ARTIFACTS, LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP

from .constraints import CREATIVE_GENES, constraint_support, constraint_warnings, extract_constraints, resolve_constraint_support
from .schema import GATE_GENE_IDS, GENE_DEPENDENCIES, LIKENESS_GENE_IDS, GENES, MUTABLE_GENE_IDS, PRESENCE_GENE_IDS, VALIDITY, WAVES, Gene
from .semantics import PRESENCE, derivation_inputs, descendants, inactive_value, issues, shortlist, state_issues, structural_question
from .families import contract, specialize
from .anatomy_contract import resolve_anatomy, validate_anatomy
from .migrations import CURRENT_GENOME_VERSION, migrate_genome
from .phenotype import alternatives, build as build_phenotype
from .runtime_settings import get_api_key
from .errors import InvalidOperation
from .scopes import extract_properties, field_address, semantic_evidence, local_semantic_evidence, attachment_questions, bind_attachments, unresolved_requests

INPUT_PRICE_PER_MILLION_USD = 0.042


def dependency_values(gene_id: str, genome: dict) -> dict:
    return {key: genome[key] for key in GENE_DEPENDENCIES.get(gene_id, ()) if key in genome}


def question_with_scope(gene: Gene, constraints: dict) -> dict:
    """Tell each regional question which physically filtered state field is its evidence."""
    question = gene.question()
    binding = field_address(gene.id)
    if binding and binding.get("target") != "body":
        question["instructions"] += (
            f" Use `regional_evidence.{gene.id}` as the local phrase evidence for this anatomical slot; "
            "modifiers scoped to other slots are not evidence for this answer."
        )
    return question


def color_contexts(prompt: str, constraints: dict, genes: list[Gene]) -> dict:
    contexts = {}
    for gene in genes:
        if not gene.id.endswith("_color"):
            continue
        scoped = list(prompt)
        for key, entry in constraints.items():
            if key != gene.id and key.endswith("_color") and key not in {"primary_color", "secondary_color"}:
                span = entry.get("color_span")
                if span:
                    scoped[span[0]:span[1]] = " " * (span[1] - span[0])
        contexts[gene.id] = re.sub(r"\s+", " ", "".join(scoped)).strip()
    return contexts


def semantic_state(prompt: str, genome: dict, constraints: dict | None = None,
                   active_genes: list[Gene] | None = None) -> dict:
    """Return compact evidence, locks and declared prerequisites for one stage."""
    constraints = constraints or {}
    dependency_source = {**genome, **{key: entry["value"] for key, entry in constraints.items()}}
    active = active_genes or []
    needed = {key for gene in active for key in GENE_DEPENDENCIES.get(gene.id, ())}
    stage_inputs = {key: dependency_source[key] for key in needed if key in dependency_source}
    facts = genome.get("scoped_properties", extract_properties(prompt))
    state = {"description": semantic_evidence(prompt, facts),
             "explicit_locks": {k: v["value"] for k, v in constraints.items()
                                if k in needed or k in {g.id for g in active}}}
    if stage_inputs:
        state["stage_inputs"] = stage_inputs
    scoped = {}
    for gene in active:
        binding = field_address(gene.id)
        if binding and binding.get("target") != "body":
            scoped[gene.id] = local_semantic_evidence(prompt, facts, binding)
    if scoped:
        state["regional_evidence"] = scoped
    if genome.get("anatomy_family"):
        authored = contract(genome)
        relevant = {gene.id for gene in active} | needed
        state["anatomy_contract"] = {
            "family": genome.get("body_family") or genome.get("anatomy_family"),
            "guidance": authored.get("guidance"),
            "natural_values": {key: value for key, value in authored.get("natural", {}).items() if key in relevant},
        }
    return state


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
    return float(answer["score"]), answer["probabilities"]


def event_for(gene: Gene, answer: dict, wave_id: str, wave_label: str, index: int,
              receipt: dict, genome: dict, origin: str | None = None) -> tuple[dict, dict]:
    value, probabilities = decode(gene, answer, genome)
    decision = {
        "index": index, "gene": gene.id, "label": gene.label, "primitive": gene.primitive,
        "value": value, "probabilities": probabilities, "confidence": answer.get("confidence"),
        "wave": wave_id, "wave_label": wave_label,
        "origin": origin or ("creative" if gene.id in CREATIVE_GENES and genome.get("concept_type") in {"invented", "hybrid"} else "inferred"),
        "evidence": None, "jev_value": answer.get("choice", value),
        "renderer_rule_id": f"geometry:{gene.id}",
        "depends_on": list(dependency_values(gene.id, genome)),
        "dependency_values": dependency_values(gene.id, genome),
        "request_id": receipt.get("request_id") if receipt else None,
    }
    event = {"type": "gene", **decision, "receipt": receipt}
    return decision, event


def compiled_question(gene: Gene, constraints: dict, genome: dict) -> dict:
    return specialize(gene, genome, structural_question(gene, constraints, genome, question_with_scope(gene, constraints)))


def derived_values(genes, state: dict, constraints: dict) -> dict:
    """Resolve deterministic/inactive siblings in authored order for fan-out pruning."""
    resolved, context = {}, dict(state)
    for gene in genes:
        if gene.id in constraints:
            context[gene.id] = constraints[gene.id]["value"]
            continue
        value = inactive_value(gene.id, context)
        if value is not None:
            resolved[gene.id] = value
            context[gene.id] = value
    return resolved


def remember_likeness(genome: dict, gene_id: str, probabilities: dict) -> None:
    """Keep the whole answer for likeness genes: the phenotype blends with it and needs no new call."""
    if gene_id in LIKENESS_GENE_IDS:
        stored = dict(genome.get("likeness") or {})
        stored[gene_id] = {k: round(float(p), 4) for k, p in sorted(probabilities.items(), key=lambda kv: -kv[1]) if p >= .01}
        genome["likeness"] = stored


async def explore_plans(engine, prompt, genome, decisions, constraints, answer):
    """Two body plans survive through one dependent anatomy expansion and comparison."""
    candidates = shortlist(answer)
    if len(candidates) < 2:
        return None
    genes = next(genes for wid, _, genes in WAVES if wid == "morphology")
    branches, receipts, continuations = [], [], {}
    for index, (plan, prior) in enumerate(candidates):
        bid = f"candidate_{index + 1}"
        context = {**genome, "body_plan": plan}
        state = semantic_state(prompt, context, constraints, list(genes))
        questions = {g.id: compiled_question(g, constraints, context) for g in genes if g.id not in constraints}
        row = await engine.evaluate({"id": f"branch-{bid}", "group": "forge-branch", "state": state, "questions": questions}, MODEL)
        if row.get("status") != "ok":
            raise JevRequestError(row)
        receipts.append(public_receipt(row))
        answers = row["response"]["answers"]
        continuation = {g.id: constraints[g.id]["value"] if g.id in constraints else decode(g, answers[g.id], context)[0] for g in genes}
        complete = {**context, **continuation}
        branches.append({"id": bid, "plan": plan, "prior": prior, "anatomy": continuation,
                         "structural_issues": issues(complete, constraints)})
        continuations[bid] = answers
    eligible = [b for b in branches if not b["structural_issues"]]
    if not eligible:
        return {"branches": branches, "receipts": receipts, "selected": None, "answers": {}}
    comparison = {"type": "choice", "instructions": "Which candidate anatomy best matches `description` and `explicit_locks`?",
                  "criteria": {b["id"]: f"Candidate with {b['plan']} body plan" for b in eligible}}
    row = await engine.evaluate({"id": "branch-comparison", "group": "forge-branch",
                                 "state": {"description": prompt,
                                           "explicit_locks": {k: v["value"] for k, v in constraints.items()},
                                           "candidates": {b["id"]: {"body_plan": b["plan"], "morphology": b["anatomy"]} for b in eligible}},
                                 "questions": {"candidate": comparison}}, MODEL)
    if row.get("status") != "ok":
        raise JevRequestError(row)
    receipts.append(public_receipt(row))
    choice = row["response"]["answers"]["candidate"]
    selected = next(b for b in eligible if b["id"] == choice["choice"])
    return {"branches": branches, "receipts": receipts, "selected": selected,
            "probabilities": choice["probabilities"], "answers": continuations[selected["id"]]}


def totals(receipts: list[dict], ledger: BudgetLedger, run_id: str) -> dict:
    reported = [r["reported_cost_usd"] for r in receipts]
    return {
        "requests": len(receipts), "http_attempts": ledger.counts(run_id)["run_reserved"],
        "input_tokens": sum(r["input_tokens"] or 0 for r in receipts),
        "output_tokens": sum(r["output_tokens"] or 0 for r in receipts),
        "estimated_cost_usd": sum(r["estimated_cost_usd"] for r in receipts),
        "reported_cost_usd": sum(reported) if all(v is not None for v in reported) else None,
    }


async def generate(prompt: str, *, explore: bool = False) -> AsyncIterator[dict]:
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("A TypeSafe API key is not configured")
    run_id = "forge-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]
    output = ARTIFACTS / run_id
    output.mkdir(parents=True, exist_ok=False)
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=10, output=output,
                            api_key=api_key, concurrency=1)
    genome: dict[str, object] = {}
    decisions: list[dict] = []
    receipts: list[dict] = []
    constraints = extract_constraints(prompt)
    warnings = constraint_warnings(prompt, constraints)
    support = constraint_support(prompt, constraints)
    properties = extract_properties(prompt)
    for fact in properties:
        if fact["status"] != "supported":
            support.append({"field":None,"phrase":fact["evidence"],"status":"unsupported",
                            "reason":"Property attachment or renderer support is unresolved; it is not applied to the body."})
    genome["scoped_properties"] = properties
    branch_trace = []
    pending_answers = None
    pending_receipt = None
    yield {"type": "start", "run_id": run_id, "prompt": prompt, "model": MODEL,
           "wave_count": len(WAVES), "timestamp": utc_now(), "budget_before": ledger.counts(run_id)}
    try:
        validity_spec = {
            "id": "creature-validity", "group": "forge-validity",
            "state": {"description": prompt},
            "questions": {VALIDITY.id: VALIDITY.question(),
                          **{key: GENES[key].question() for key in GATE_GENE_IDS if key not in constraints},
                          **attachment_questions(prompt,properties)},
        }
        row = await engine.evaluate(validity_spec, MODEL)
        if row.get("status") != "ok":
            raise JevRequestError(row)
        validity_receipt = public_receipt(row)
        receipts.append(validity_receipt)
        validity_answer = row["response"]["answers"][VALIDITY.id]
        validity_probability = float(validity_answer["noul"])
        validity_distribution = {"true": validity_probability, "false": 1-validity_probability}
        accepted = validity_probability >= .55
        contested = .35 < validity_probability < .65
        validity = {"accepted": accepted, "probability": validity_probability,
                    "distribution": validity_distribution, "contested": contested,
                    "primitive": "noul"}
        yield {"type": "validity", "validity": validity, "receipt": validity_receipt}
        if not accepted:
            summary = {"run_id": run_id, "prompt": prompt, "rejected": True,
                       "reason": "The early Jev validity gate did not classify this as a creature request.",
                       "validity": validity, "model": MODEL,
                       "totals": totals(receipts, ledger, run_id), "completed_at": utc_now()}
            (output / "rejection-summary.json").write_text(
                json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            yield {"type": "rejected", **summary, "budget_after": ledger.counts(run_id)}
            return

        properties=bind_attachments(prompt,properties,row["response"]["answers"],validity_receipt["request_id"])
        genome["scoped_properties"]=properties
        semantic_requests = unresolved_requests(prompt, properties)
        constraints=extract_constraints(prompt,properties)
        support=constraint_support(prompt,constraints)+[
            {"field":None,"phrase":f["evidence"],"status":"unsupported","reason":"Anatomical attachment or renderer support is unresolved; not applied to body."}
            for f in properties if f["status"]!="supported"]
        yield {"type": "constraints", "constraints": constraints, "warnings": warnings,
               "support": support}
        for wave_index, (wave_id, wave_label, genes) in enumerate(WAVES, 1):
            yield {"type": "wave_start", "wave": wave_id, "wave_label": wave_label,
                   "wave_index": wave_index}
            # Freeze the causal inputs for this Jev call. Inferred sibling answers
            # from the same batched response must not masquerade as prerequisites.
            wave_context = {**genome, **{key: entry["value"] for key, entry in constraints.items()},
                            "_semantic_requests": semantic_requests}
            derived = derived_values(genes, wave_context, constraints)
            gate_answers = {key: row["response"]["answers"][key] for key in GATE_GENE_IDS if key in row["response"]["answers"]} if wave_id=="concept" else {}
            unlocked = [gene for gene in genes if gene.id not in constraints and gene.id not in derived and gene.id not in gate_answers]
            answers = dict(gate_answers)
            receipt = validity_receipt if gate_answers else None
            state = semantic_state(prompt, genome, constraints, unlocked)
            if wave_id == "morphology" and pending_answers is not None:
                answers = pending_answers
                receipt = pending_receipt
                pending_answers = None
            elif unlocked:
                questions = {gene.id: compiled_question(gene, constraints, wave_context) for gene in unlocked}
                spec = {"id": f"wave-{wave_index}-{wave_id}", "group": "forge-generation",
                        "state": state, "questions": questions}
                row = await engine.evaluate(spec, MODEL)
                if row.get("status") != "ok":
                    raise JevRequestError(row)
                receipt = public_receipt(row)
                receipts.append(receipt)
                answers.update(row["response"]["answers"])
            source_receipt = receipt
            branch_selection = None
            if explore and wave_id == "structure" and "body_plan" in answers:
                exploration = await explore_plans(engine, prompt, {**genome, **{k: decode(GENES[k], v, genome)[0] for k, v in answers.items()}}, decisions, constraints, answers["body_plan"])
                if exploration:
                    # Emit the original proposal receipt before candidate calls.
                    if receipt:
                        yield {"type": "call", "receipt": receipt}
                        receipt = None
                    receipts.extend(exploration["receipts"])
                    branch_selection = exploration["selected"]
                    pending_answers = exploration["answers"] if branch_selection else None
                    if branch_selection:
                        pending_receipt = next(r for r in exploration["receipts"] if f"branch-{branch_selection['id']}:" in r["request_id"])
                    trace = {key: value for key, value in exploration.items() if key != "answers"}
                    branch_trace.append({key: value for key, value in trace.items() if key != "receipts"})
                    yield {"type": "branch", **trace}
            wave_updates = {}
            attached_receipt = False
            for gene in genes:
                if gene.id in constraints:
                    locked = constraints[gene.id]
                    decision = {"index": len(decisions) + 1, "gene": gene.id, "label": gene.label,
                                "primitive": gene.primitive, "value": locked["value"],
                                "probabilities": {}, "confidence": None,
                                "wave": wave_id, "wave_label": wave_label, "origin": "explicit",
                                "evidence": locked["evidence"], "jev_value": None,
                                "renderer_rule_id": f"geometry:{gene.id}",
                                "depends_on": list(dependency_values(gene.id, wave_context)),
                                "dependency_values": dependency_values(gene.id, wave_context)}
                    event = {"type": "gene", **decision, "receipt": None}
                elif gene.id in derived:
                    causes = derivation_inputs(gene.id, wave_context)
                    decision = {"index": len(decisions) + 1, "gene": gene.id, "label": gene.label,
                                "primitive": gene.primitive, "value": derived[gene.id], "probabilities": {},
                                "wave": wave_id, "wave_label": wave_label, "origin": "derived",
                                "evidence": f"Anatomical rule: {json.dumps(causes)}",
                                "renderer_rule_id": f"geometry:{gene.id}",
                                "depends_on": list(causes), "dependency_values": causes}
                    event = {"type": "gene", **decision, "receipt": None}
                else:
                    decision, event = event_for(gene, answers[gene.id], wave_id, wave_label,
                                                len(decisions) + 1, validity_receipt if gene.id in gate_answers else source_receipt, wave_context)
                    event["receipt"] = receipt
                    if gene.id == "body_plan" and branch_selection:
                        decision.update(value=branch_selection["plan"], selection_method="candidate_comparison",
                                        request_id=exploration["receipts"][-1]["request_id"])
                        event.update(decision)
                    elif wave_id == "morphology" and branch_trace and branch_trace[-1].get("selected"):
                        decision["selection_method"] = "selected_candidate_continuation"
                        event.update(decision)
                decision["node_id"] = f"decision-{len(decisions) + 1}"
                decision["renderer_rule_id"] = f"geometry:{gene.id}"
                decision["parent_nodes"] = [d["node_id"] for d in decisions if d["gene"] in decision.get("depends_on", [])]
                event.update(node_id=decision["node_id"], parent_nodes=decision["parent_nodes"])
                genome[gene.id] = decision["value"]
                remember_likeness(genome, gene.id, decision["probabilities"])
                wave_updates[gene.id] = decision["value"]
                decisions.append(decision)
                # The shared request receipt is attached only to the first gene to keep the stream compact.
                if event["receipt"] is not None and attached_receipt:
                    event["receipt"] = None
                elif event["receipt"] is not None:
                    attached_receipt = True
                event["genome"] = dict(genome)
                yield event
            yield {"type": "wave_complete", "wave": wave_id, "wave_label": wave_label,
                   "updates": wave_updates, "genome": dict(genome),
                   "phenotype": build_phenotype(genome, decisions) if "species_like" in genome else None}

        resolved_anatomy = resolve_anatomy(genome)
        anatomy_issues = validate_anatomy(genome, resolved_anatomy)
        support = resolve_constraint_support(support, genome)
        summary = {"run_id": run_id, "prompt": prompt, "explicit_constraints": constraints,
                   "constraint_support": support,
                   "genome": genome, "decisions": decisions,
                   "resolved_anatomy": resolved_anatomy,
                   "phenotype": build_phenotype(genome, decisions), "alternatives": alternatives(genome, decisions),
                   "branches": branch_trace, "warnings": warnings,
                   "structural_issues": state_issues(genome, decisions, constraints) + anatomy_issues,
                   "model": MODEL, "genome_schema_version": CURRENT_GENOME_VERSION,
                   "provenance": {"model": MODEL, "route": "typesafe-direct", "genome_schema_version": CURRENT_GENOME_VERSION},
                   "totals": totals(receipts, ledger, run_id),
                   "completed_at": utc_now()}
        (output / "forge-summary.json").write_text(
            json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
    finally:
        await engine.close()


def mutation_question(gene: Gene, mode: str) -> dict:
    question = gene.question()
    framing = {
        "mutate": "For this field only, prefer a coherent alternative to `value_being_replaced` when another value fits. ",
        "stranger": "For this field only, prefer a less ordinary value compatible with `stage_inputs`. ",
        "closer": "For this field only, judge the value directly from `description` and `explicit_locks`. ",
        "property": "For this field only, judge the value from `description` and `stage_inputs`. ",
    }[mode]
    question["instructions"] = framing + question["instructions"]
    return question


async def mutate(prompt: str, genome: dict, history: list[dict], mode: str,
                 property_id: str | None = None) -> AsyncIterator[dict]:
    genome, _ = migrate_genome(genome)
    constraints = extract_constraints(prompt, genome.get("scoped_properties"))
    genome = {**genome, **{key: entry["value"] for key, entry in constraints.items()}}
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("A TypeSafe API key is not configured")
    run_id = "mutation-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]
    output = ARTIFACTS / run_id
    output.mkdir(parents=True, exist_ok=False)
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=len(WAVES) + 6, output=output,
                            api_key=api_key, concurrency=1)
    receipts: list[dict] = []
    decisions = [d for d in history if d.get("gene") in GENES]
    constraints = extract_constraints(prompt, genome.get("scoped_properties"))
    try:
        target = property_id
        semantic_requests = unresolved_requests(prompt, genome.get("scoped_properties") or [])
        planning_genome = {**genome, "_semantic_requests": semantic_requests}
        if mode != "property":
            candidates = [gid for gid in MUTABLE_GENE_IDS if gid not in constraints and inactive_value(gid, planning_genome) is None]
            selector = {
                "property": {"type": "choice", "instructions": {
                    "mutate": "Choose the single genome property whose mutation would create the most interesting coherent variation.",
                    "stranger": "Choose the single genome property with the most potential to make this creature visibly stranger and more surprising.",
                    "closer": "Choose the single genome property currently most in need of correction to match the user's prompt literally.",
                }[mode], "criteria": {gid: GENES[gid].label for gid in candidates}}
            }
            selection_state = semantic_state(prompt, genome, constraints)
            selection_state["current_genome"] = {key: genome.get(key) for key in candidates}
            selection_state["operation"] = mode
            spec = {"id": f"select-{mode}-property", "group": "forge-mutation-selector",
                    "state": selection_state,
                    "questions": selector}
            row = await engine.evaluate(spec, MODEL)
            if row.get("status") != "ok":
                raise JevRequestError(row)
            receipts.append(public_receipt(row))
            answer = row["response"]["answers"]["property"]
            target = answer["choice"]
            yield {"type": "mutation_target", "mode": mode, "gene": target,
                   "label": GENES[target].label, "probabilities": answer["probabilities"],
                   "receipt": receipts[-1]}
        if target not in GENES or target not in MUTABLE_GENE_IDS:
            raise InvalidOperation("Choose a supported, mutable genome property.")
        if target in constraints:
            raise InvalidOperation(f"{GENES[target].label} is locked by the explicit prompt and cannot be mutated.")
        if inactive_value(target, planning_genome) is not None:
            raise InvalidOperation("This property is derived from the anatomical contract or an absent part; change anatomy mode or enable the part first.")

        gene = GENES[target]
        state = semantic_state(prompt, genome, constraints, [gene])
        state["value_being_replaced"] = genome.get(target)
        question = compiled_question(gene, constraints, genome)
        question["instructions"] = mutation_question(gene, mode)["instructions"] + " " + question["instructions"]
        spec = {"id": f"{mode}-{target}", "group": "forge-mutation",
                "state": state, "questions": {target: question}}
        row = await engine.evaluate(spec, MODEL)
        if row.get("status") != "ok":
            raise JevRequestError(row)
        receipts.append(public_receipt(row))
        decision, event = event_for(gene, row["response"]["answers"][target],
                                    "mutation", mode.title(), len(decisions) + 1, receipts[-1], genome)
        updated = dict(genome)
        updated[target] = decision["value"]
        remember_likeness(updated, target, decision["probabilities"])
        event.update(type="mutation", mode=mode, previous=genome.get(target), genome=dict(updated))
        yield event
        decisions.append(decision)
        changes = [decision]
        # Recompile affected descendants in dependency order; locked values stay
        # facts. Unrelated properties retain their original decisions.
        affected = descendants(target) if updated[target] != genome.get(target) else set()
        # Stale semantic descendants are absent while their stage is recomputed.
        # Explicit locks are immediately restored and never enter a Jev question.
        for stale in affected - set(constraints):
            updated.pop(stale, None)
        updated.update({key: entry["value"] for key, entry in constraints.items()})
        for wave_id, label, genes in WAVES:
            selected = [g for g in genes if g.id in affected and g.id not in constraints]
            if not selected:
                continue
            before = {**updated, "_semantic_requests": semantic_requests}
            derived = derived_values(selected, before, constraints)
            questions = {g.id: compiled_question(g, constraints, before) for g in selected if g.id not in derived}
            receipt = None
            answers = {}
            if questions:
                spec = {"id": f"cascade-{wave_id}", "group": "forge-mutation",
                        "state": semantic_state(prompt, before, constraints, selected),
                        "questions": questions}
                row = await engine.evaluate(spec, MODEL)
                if row.get("status") != "ok":
                    raise JevRequestError(row)
                receipt = public_receipt(row)
                receipts.append(receipt)
                answers = row["response"]["answers"]
            for g in selected:
                if g.id in derived:
                    d = {"index": len(decisions)+1, "gene": g.id, "label": g.label, "primitive": g.primitive,
                         "value": derived[g.id], "origin": "derived", "probabilities": {}, "wave": wave_id, "wave_label": label,
                         "evidence": "Deterministic anatomical contract or inactive part", "depends_on": list(derivation_inputs(g.id, before)),
                         "dependency_values": derivation_inputs(g.id, before), "renderer_rule_id": f"geometry:{g.id}"}
                    e = {"receipt": None, **d}
                else:
                    d, e = event_for(g, answers[g.id], wave_id, label, len(decisions)+1, receipt, before)
                updated[g.id] = d["value"]
                remember_likeness(updated, g.id, d.get("probabilities") or {})
                decisions.append(d)
                changes.append(d)
                yield {**e, "type": "mutation", "mode": mode, "previous": before.get(g.id), "genome": dict(updated), "cascade_from": target}
        summary = {"run_id": run_id, "prompt": prompt, "mode": mode, "target": target,
                   "genome": updated, "decision": decision, "model": MODEL,
                   "changes": changes, "phenotype": build_phenotype(updated, decisions), "alternatives": alternatives(updated, decisions), "structural_issues": issues(updated, constraints),
                   "totals": totals(receipts, ledger, run_id), "completed_at": utc_now()}
        (output / "mutation-summary.json").write_text(
            json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
    finally:
        await engine.close()
