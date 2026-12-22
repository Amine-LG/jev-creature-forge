"""Recursive Jev orchestration for semantic genome construction and mutation."""
from __future__ import annotations

import json
import re
import time
import uuid
from typing import AsyncIterator

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now
from .asked import missing_things, number_notes, number_orders
from .special import details
from .firstwords import lent as lent_parts, orders as first_words
from .told import explain, landed
from .clothes import figure
from .card import card, questions as card_questions
from .candidates import candidates, pick, question as candidate_question
from .config import ARTIFACTS, LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP

from .constraints import CREATIVE_GENES, constraint_support, constraint_warnings, extract_constraints, resolve_constraint_support
from .schema import GATE_GENE_IDS, GENE_DEPENDENCIES, LIKENESS_GENE_IDS, GENES, MUTABLE_GENE_IDS, PRESENCE_GENE_IDS, VALIDITY, WAVES, Gene
from .crosses import a as a_or_an, borrowed_only, locks as owner_locks, name as source_name, mentions, questions as source_questions, resolve as resolve_sources, strangers
from .levels import settled
from .semantics import PRESENCE, derivation_inputs, descendants, inactive_value, issues, state_issues, structural_question
from .families import specialize
from .anatomy_contract import resolve_anatomy, validate_anatomy
from .migrations import CURRENT_GENOME_VERSION, migrate_genome
from .planning import FORCEABLE, IMAGINED, force_semantic_question
from .phenotype import alternatives, build as build_phenotype
from .runtime_settings import get_api_key
from .errors import InvalidOperation
from .scopes import extract_properties, field_address, semantic_evidence, local_semantic_evidence, attachment_questions, bind_attachments, unresolved_requests

INPUT_PRICE_PER_MILLION_USD = 0.042
COMPARE_WHOLE_CREATURES = False      # a whole extra round trip for a choice few people would see; kept for experiments with the questions


def dependency_values(gene_id: str, genome: dict) -> dict:
    return {key: genome[key] for key in GENE_DEPENDENCIES.get(gene_id, ()) if key in genome}


def question_with_scope(gene: Gene, constraints: dict, genome: dict | None = None) -> dict:
    """Tell a question about a named detail which physically filtered state field is its evidence."""
    question = gene.question()
    if force_semantic_question(gene.id, genome or {}):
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
    """The user's words and the settled decisions these questions depend on. Nothing else: extra context costs accuracy."""
    constraints = constraints or {}
    known = {**genome, **{key: entry["value"] for key, entry in constraints.items()}}
    active = active_genes or []
    needed = {key for gene in active for key in GENE_DEPENDENCIES.get(gene.id, ())}
    facts = genome.get("scoped_properties", extract_properties(prompt))
    state = {"description": semantic_evidence(prompt, facts)}
    if len(genome.get("sources") or []) > 1 and "cross_kind" in needed:
        state["built_from"] = [source_name(source) for source in genome["sources"]]
    settled_now = {key: known[key] for key in GENES if key in needed and key in known and known[key] not in {"none", "unspecified", "inherit", False}}
    if settled_now:
        state["already_decided"] = {GENES[key].label.lower(): (GENES[key].options or {}).get(value, value).split(". ")[0] if isinstance(value, str) else value for key, value in settled_now.items()}
    scoped = {}
    for gene in active:
        binding = field_address(gene.id)
        if gene.id in FORCEABLE and binding and binding.get("target") != "body" and force_semantic_question(gene.id, genome):
            scoped[gene.id] = local_semantic_evidence(prompt, facts, binding)
    if scoped:
        state["regional_evidence"] = scoped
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
    return float(settled(answer["probabilities"], answer["score"])), answer["probabilities"]      # a designed level, never a fraction


def event_for(gene: Gene, answer: dict, wave_id: str, wave_label: str, index: int,
              receipt: dict, genome: dict, origin: str | None = None) -> tuple[dict, dict]:
    value, probabilities = decode(gene, answer, genome)
    said = gene.id in {"size", "bulk"} and genome.get("sources") and not genome.get("_unsure") and value != 2         # that question asks what the words say, so a departure is the user's own
    decision = {
        "index": index, "gene": gene.id, "label": gene.label, "primitive": gene.primitive,
        "value": value, "probabilities": probabilities, "confidence": answer.get("confidence"),
        "wave": wave_id, "wave_label": wave_label,
        "origin": origin or ("explicit" if said else "creative" if gene.id in CREATIVE_GENES and genome.get("concept_type") in {"invented", "hybrid"} else "inferred"),
        "evidence": "The words, as Jev read them" if said else None, "jev_value": answer.get("choice", value), **({"score_mean": round(float(answer["score"]), 3)} if gene.primitive == "score" else {}),
        "renderer_rule_id": f"geometry:{gene.id}",
        "depends_on": list(dependency_values(gene.id, genome)),
        "dependency_values": dependency_values(gene.id, genome),
        "request_id": receipt.get("request_id") if receipt else None,
    }
    event = {"type": "gene", **decision, "receipt": receipt}
    return decision, event


def compiled_question(gene: Gene, constraints: dict, genome: dict) -> dict:
    return specialize(gene, genome, structural_question(gene, constraints, genome, question_with_scope(gene, constraints, genome)))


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


def changeable(key: str, genome: dict) -> bool:
    """A person may ask for any look of a part that is there, even one the planner left neutral. Facts of the body are not up for a vote."""
    parent = PRESENCE.get(key)
    if parent and genome.get(parent) in (False, "none"): return False
    return key in FORCEABLE | IMAGINED or inactive_value(key, genome) is None


def settle(genes, context: dict, constraints: dict, answers: dict, before: dict | None = None) -> dict:
    """What code decides for this batch once Jev's answers are in. A settled fact replaces a question asked ahead of need."""
    derived, known = {}, dict(context)
    for gene in genes:
        if gene.id in constraints: known[gene.id] = constraints[gene.id]["value"]; continue
        value = inactive_value(gene.id, known)
        if value is None and gene.id not in answers: value = (before or {}).get(gene.id)         # settled ahead of the call and never asked
        if value is None and gene.id in answers: known[gene.id] = decode(gene, answers[gene.id], known)[0]
        elif value is not None: known[gene.id] = derived[gene.id] = value
    return derived


def human_build(found: list[dict]) -> str:
    """The word the user chose for the person: a woman is sculpted as a woman; every other word keeps the plain figure."""
    return "woman" if any(f.get("accepted") and f.get("word") in {"woman", "women", "lady", "girl"} for f in found) else "human"


def possible_sources(prompt: str) -> tuple[list[str], bool]:
    """Every living thing the words might be built from, and whether any of it is still in doubt."""
    found, unknown = mentions(prompt), strangers(prompt)
    accepted = [{**f, "accepted": True} for f in found]
    return list(dict.fromkeys([f["id"] for f in found if f["owns"] or not f["given"]] + unknown))[:3], bool(unknown) or not found or any(not f["sure"] for f in found) or borrowed_only(accepted)


def missing(prompt: str, found: list[dict]) -> str | None:
    """One sentence about every name the words crossed that no measured animal stands for."""
    plain = {f["id"] for f in found if f.get("accepted") and f.get("word") not in strangers(prompt)}; used = {f.get("word"): f["id"] for f in found if f.get("accepted") and f["id"] not in plain}; gone = [w for w in strangers(prompt) if w not in used]; near = [(w, used[w]) for w in strangers(prompt) if w in used and used[w] != "human" and w not in source_name(used[w]).lower()]
    said = [f"I have never measured {a_or_an(w)}, so the closest animal Jev knows stands in: {a_or_an(source_name(i))}." for w, i in near]
    if gone: said.append(f"I have never measured {' or '.join(a_or_an(w) for w in gone)}, so that part is missing.")
    return " ".join(said) or None


def totals(receipts: list[dict], ledger: BudgetLedger, run_id: str) -> dict:
    reported = [r["reported_cost_usd"] for r in receipts]
    return {
        "requests": len(receipts), "http_attempts": ledger.counts(run_id)["run_reserved"],
        "input_tokens": sum(r["input_tokens"] or 0 for r in receipts),
        "output_tokens": sum(r["output_tokens"] or 0 for r in receipts),
        "estimated_cost_usd": sum(r["estimated_cost_usd"] for r in receipts),
        "reported_cost_usd": sum(reported) if all(v is not None for v in reported) else None,
    }


async def generate(prompt: str) -> AsyncIterator[dict]:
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
    branch_trace = []; told: set[str] = set()
    yield {"type": "stage", "stage": "understanding"}
    yield {"type": "start", "run_id": run_id, "prompt": prompt, "model": MODEL,
           "wave_count": len(WAVES), "timestamp": utc_now(), "budget_before": ledger.counts(run_id)}
    try:
        # Names code is sure of settle many questions before the first call; doubtful names leave them open.
        possible, unsure = possible_sources(prompt)
        before = {"sources": possible, "_lent": unsure}
        open_question = lambda key: inactive_value(key, before) is None or unsure and inactive_value(key, {"sources": []}) is None      # a doubtful name may turn out to be nobody
        gate = [key for key in GATE_GENE_IDS if key not in constraints and open_question(key)]
        if (unsure or len(possible) < 2) and "body_scheme" not in constraints and open_question("body_scheme"): gate.append("body_scheme")      # needs nothing but the words, so it does not cost a round of its own
        validity_spec = {
            "id": "creature-validity", "group": "forge-validity",
            "state": {"description": prompt},             # never a guess about the sources: naming them here made Jev agree with the guess
            "questions": {VALIDITY.id: VALIDITY.question(), **source_questions(prompt),
                          **{key: specialize(GENES[key], {} if unsure else before, GENES[key].question()) for key in gate},
                          **attachment_questions(prompt,properties), **card_questions(prompt)},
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
        if accepted: yield {"type": "stage", "stage": "choosing"}
        if not accepted:
            summary = {"run_id": run_id, "prompt": prompt, "rejected": True,
                       "reason": "Jev found no creature in those words. Try an animal, a mix of two, or something nobody has seen yet.",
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
        gate_all = row["response"]["answers"]
        sources, found = resolve_sources(prompt, gate_all); found, small = details(found, prompt); found, borrowed, sorry = lent_parts(found); borrowed = borrowed + small; still = {f["id"] for f in found if f["accepted"]}; sources = [s for s in sources if s in still]
        genome["sources"] = sources; genome["card"] = card(gate_all); said = borrowed + number_orders(prompt) + first_words(prompt); genome.update({"said": said} if said else {}); lent = borrowed_only(found); genome["human_build"] = figure(prompt) or human_build(found)
        for key, lock in owner_locks(found).items(): constraints.setdefault(key, lock)
        support += [{"field": key, "phrase": constraints[key]["evidence"], "status": "supported"} for key in owner_locks(found)]
        yield {"type": "constraints", "constraints": constraints, "warnings": warnings,
               "support": support}
        yield {"type": "sources", "sources": sources, "found": [{k: f.get(k) for k in ("id", "word", "accepted", "by", "p", "given")} for f in found]}
        if len(sources) > 1 and gate_all.get("cross_kind", {}).get("choice") == "none":          # Jev confirmed several animals, so "not combined" is settled
            left = {k: v for k, v in gate_all["cross_kind"]["probabilities"].items() if k != "none"}
            gate_all["cross_kind"] = {**gate_all["cross_kind"], "choice": max(left, key=left.get)}
        first = [{"gene": k, "value": decode(GENES[k], v)[0], "probabilities": decode(GENES[k], v)[1], "origin": "inferred"} for k, v in gate_all.items() if k in GENES and k not in constraints]
        for event in landed(first, told, 5): yield event
        for wave_index, (wave_id, wave_label, genes) in enumerate(WAVES, 1):
            yield {"type": "wave_start", "wave": wave_id, "wave_label": wave_label,
                   "wave_index": wave_index}
            # Freeze the causal inputs for this Jev call. Inferred sibling answers
            # from the same batched response must not masquerade as prerequisites.
            wave_context = {**genome, **{key: entry["value"] for key, entry in constraints.items()},
                            "_semantic_requests": semantic_requests, "_lent": lent, "_unsure": unsure, "_made": (gate_all.get("made_of") or {}).get("probabilities"), "_lent_only": lent and len(sources) > 1}
            derived = derived_values(genes, wave_context, constraints)
            gate_answers = {gene.id: gate_all[gene.id] for gene in genes if gene.id in gate_all and gene.id not in constraints}
            unlocked = [gene for gene in genes if gene.id not in constraints and gene.id not in derived and gene.id not in gate_answers
                        and not (gene.id == "body_scheme" and wave_context.get("cross_kind") == "stacked")]          # the lower animal decides it
            answers = dict(gate_answers)
            receipt = validity_receipt if gate_answers else None
            state = semantic_state(prompt, wave_context, constraints, unlocked)
            if unlocked:
                questions = {gene.id: compiled_question(gene, constraints, {**wave_context, **derived}) for gene in unlocked}
                spec = {"id": f"wave-{wave_index}-{wave_id}", "group": "forge-generation",
                        "state": state, "questions": questions}
                row = await engine.evaluate(spec, MODEL)
                if row.get("status") != "ok":
                    raise JevRequestError(row)
                receipt = public_receipt(row)
                receipts.append(receipt)
                answers.update(row["response"]["answers"])
            source_receipt = receipt
            derived = settle(genes, wave_context, constraints, answers, derived)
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
                    causes = derivation_inputs(gene.id, {**wave_context, **genome})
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
                yield event
            yield {"type": "wave_complete", "wave": wave_id, "wave_label": wave_label,
                   "updates": wave_updates, "genome": dict(genome)}
            if unlocked:
                for event in landed([d for d in decisions if d["gene"] in {g.id for g in unlocked}], told, 3): yield event

        rivals = candidates(genome, decisions, constraints) if COMPARE_WHOLE_CREATURES else []
        if rivals and len(receipts) < 5:                                                      # Jev was nearly undecided: compare whole creatures instead of guessing part by part
            row = await engine.evaluate({"id": "whole-creature", "group": "forge-candidates", "state": {"description": prompt},
                                         "questions": {"best": candidate_question([c["sheet"] for c in rivals])}}, MODEL)
            if row.get("status") != "ok":
                raise JevRequestError(row)
            receipt = public_receipt(row); receipts.append(receipt)
            answer = row["response"]["answers"]["best"]; picked = pick(answer)
            branch_trace.append({"type": "candidates", "candidates": [{"change": c["change"], "description": c["sheet"]} for c in rivals], "picked": picked, "probabilities": answer["probabilities"]})
            if picked:
                before, genome = genome, rivals[picked]["genome"]
                for d in decisions:
                    if genome.get(d["gene"]) != before.get(d["gene"]):
                        d["value"] = genome[d["gene"]]
                        if d["gene"] in rivals[picked]["change"]: d.update(selection_method="whole_creature", request_id=receipt["request_id"])
            yield {**branch_trace[-1], "genome": dict(genome), "phenotype": build_phenotype(genome, decisions), "receipt": receipt}

        resolved_anatomy = resolve_anatomy(genome)
        anatomy_issues = validate_anatomy(genome, resolved_anatomy)
        support = resolve_constraint_support(support, genome)
        phenotype = build_phenotype(genome, decisions); note = " ".join(x for x in (missing(prompt, found), sorry, *number_notes(prompt, phenotype), *missing_things(prompt, phenotype), phenotype.get("approx")) if x) or None
        if (genome.get("card") or {}).get("name"): yield {"type": "landed", "text": f"Jev names it {genome['card']['name']}", "sure": gate_all["name"]["probabilities"].get(genome["card"]["name"])}
        summary = {"run_id": run_id, "prompt": prompt, "explicit_constraints": constraints,
                   "constraint_support": support,
                   "genome": genome, "decisions": decisions, "sources": found,
                   "resolved_anatomy": resolved_anatomy,
                   "phenotype": phenotype, "note": note, "alternatives": alternatives(genome, decisions), "explain": explain(genome, decisions, phenotype, build_phenotype),
                   "branches": branch_trace, "warnings": warnings,
                   "structural_issues": state_issues(genome, decisions, constraints) + anatomy_issues,
                   "model": MODEL, "genome_schema_version": CURRENT_GENOME_VERSION,
                   "provenance": {"model": MODEL, "route": "typesafe-direct", "genome_schema_version": CURRENT_GENOME_VERSION},
                   "totals": totals(receipts, ledger, run_id),
                   "completed_at": utc_now()}
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
        (output / "forge-summary.json").write_text(json.dumps(summary, ensure_ascii=False) + "\n", encoding="utf-8")      # evidence is written once the creature is on its way
    finally:
        await engine.close()


def mutation_question(gene: Gene, mode: str) -> dict:
    question = gene.question()
    framing = {
        "mutate": "For this field only, prefer a coherent alternative to `value_being_replaced` when another value fits. ",
        "stranger": "For this field only, prefer a less ordinary value compatible with `already_decided`. ",
        "closer": "For this field only, judge the value directly from `description`. ",
        "property": "For this field only, judge the value from `description` and `already_decided`. ",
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
            candidates = [gid for gid in MUTABLE_GENE_IDS if gid not in constraints and changeable(gid, planning_genome)]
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
        if not changeable(target, planning_genome):
            raise InvalidOperation("This property follows from the kind of body, or its part is absent; change the body scheme or the owner of that part instead.")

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
            derived = settle(selected, before, constraints, answers, derived)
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
