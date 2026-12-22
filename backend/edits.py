"""Plain-language edits: Jev decides which genes change and in which direction; code does the arithmetic."""
from __future__ import annotations

import json
import time
import uuid

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now
from .config import ARTIFACTS, LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP
from .errors import InvalidOperation
from .migrations import migrate_genome
from .phenotype import COLORS, alternatives, build
from .runtime_settings import get_api_key
from .schema import GENES

EDIT_CALL_CAP = 2                    # one question batch plus its single retry
DIALS = {
    "size": ("overall size", "smaller", "larger"), "bulk": ("body weight and thickness", "thinner or lighter", "heavier or fatter"),
    "leg_length": ("leg length", "shorter legs", "longer legs"), "neck_length": ("neck length", "shorter neck", "longer neck"),
    "torso_length": ("body length", "shorter body", "longer body"), "head_ratio": ("head size", "smaller head", "larger head"),
    "muzzle_length": ("muzzle or beak length", "shorter muzzle", "longer muzzle"), "muzzle_width": ("muzzle width", "narrower muzzle", "broader muzzle"),
    "ear_scale": ("ear size", "smaller ears", "larger ears"), "tail_length": ("tail length", "shorter tail", "longer tail"),
}
SWITCHES = {
    "life_stage": "age", "climate": "climate or season", "habitat": "habitat", "condition": "body condition", "lifestyle": "way of life", "diet": "way of feeding",
}
PAINTS = {"primary_color": "whole coat colour", "eye_color": "eye colour", "belly_color": "belly colour", "face_color": "face colour", "leg_color": "leg colour", "tail_color": "tail colour", "ear_color": "ear colour"}


def edit_questions() -> dict:
    questions = {}
    for gene, (name, less, more) in DIALS.items():
        questions[gene] = {"type": "choice", "instructions": f"What does `edit_request` ask to happen to the creature's {name}?",
                           "criteria": {"unchanged": f"`edit_request` does not mention {name}", "decrease": less[0].upper() + less[1:], "increase": more[0].upper() + more[1:]}}
    questions["how_much"] = {"type": "score", "instructions": "How strong is the change of shape asked for in `edit_request`?", "criteria": ["A slight change", "A clear change", "An extreme change"]}
    for gene, name in SWITCHES.items():
        options = {k: v for k, v in GENES[gene].options.items() if k != "unspecified"}
        questions[gene] = {"type": "choice", "instructions": f"What {name} does `edit_request` ask for?", "criteria": {"unchanged": f"`edit_request` does not mention {name}", **options}}
    for gene, name in PAINTS.items():
        options = {k: v for k, v in GENES[gene].options.items() if k in COLORS}
        questions[gene] = {"type": "choice", "instructions": f"Which {name} does `edit_request` ask for?", "criteria": {"unchanged": f"`edit_request` does not mention {name}", **options}}
    return questions


def apply_answers(genome: dict, answers: dict, *, history: list[dict] | None = None) -> tuple[dict, list[dict]]:
    """Only genes the user clearly asked about move; every other gene is returned untouched."""
    updated, changes = dict(genome), []
    said = {d.get("gene"): d.get("origin") for d in history or []}
    strength = min(max(float(answers.get("how_much", {}).get("score", 1)), 0), 2)
    step = .6 + .55 * strength
    for gene in (*DIALS, *SWITCHES, *PAINTS):
        answer = answers.get(gene)
        if not answer or answer["choice"] == "unchanged": continue
        p = answer["probabilities"].get(answer["choice"], 0)
        if p < .5: continue
        if gene in DIALS:
            # An inferred score is not visible in the animal, so an edit starts from the neutral middle.
            now = float(genome.get(gene, 2)) if said.get(gene) in {"explicit", "edit"} else 2.0
            value = min(4.0, max(0.0, now + (step if answer["choice"] == "increase" else -step)))
        else:
            value = answer["choice"]
        if value == genome.get(gene): continue
        updated[gene] = value
        changes.append({"gene": gene, "label": GENES[gene].label, "primitive": GENES[gene].primitive, "previous": genome.get(gene), "value": value, "origin": "edit",
                        "direction": answer["choice"], "probabilities": answer["probabilities"], "confidence": answer.get("confidence")})
    return updated, changes


async def edit(prompt: str, instruction: str, genome: dict, history: list[dict]):
    from .forge import public_receipt, totals
    genome, _ = migrate_genome(genome)
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("A TypeSafe API key is not configured")
    run_id = "edit-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]
    output = ARTIFACTS / run_id
    output.mkdir(parents=True, exist_ok=False)
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=EDIT_CALL_CAP, output=output, api_key=api_key, concurrency=1)
    try:
        row = await engine.evaluate({"id": "plain-edit", "group": "forge-edit", "state": {"edit_request": instruction}, "questions": edit_questions()}, MODEL)
        if row.get("status") != "ok":
            raise JevRequestError(row)
        receipt = public_receipt(row)
        updated, changes = apply_answers(genome, row["response"]["answers"], history=history)
        decisions = [d for d in history if d.get("gene") in GENES]
        for change in changes:
            change.update(index=len(decisions) + 1, wave="edit", wave_label="Your edit", evidence=instruction, request_id=receipt["request_id"])
            decisions.append(change)
        summary = {"run_id": run_id, "prompt": prompt, "instruction": instruction, "genome": updated, "changes": changes, "decisions": decisions, "model": MODEL,
                   "phenotype": build(updated, decisions), "alternatives": alternatives(updated, decisions), "receipt": receipt,
                   "totals": totals([receipt], ledger, run_id), "completed_at": utc_now()}
        (output / "edit-summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
    finally:
        await engine.close()


def switch(genome: dict, history: list[dict], gene: str, value: str) -> tuple[dict, list[dict]]:
    """Swap an uncertain answer for its runner-up using only probabilities already on record."""
    genome, _ = migrate_genome(genome)
    source = next((d for d in reversed(history) if d.get("gene") == gene and d.get("probabilities")), None)
    if source is None or value not in source["probabilities"]:
        raise InvalidOperation("Jev did not consider that answer, so it cannot be switched without a new question.")
    if source.get("origin") == "explicit":
        raise InvalidOperation("This was stated in your own words and stays as you said it.")
    updated = {**genome, gene: value}
    if gene == "species_like":
        # Parts that simply followed the whole animal keep following it.
        for part in ("head_like", "coat_like", "limb_like", "appendage_like"):
            if genome.get(part) == genome.get(gene): updated[part] = value
    decision = {**source, "index": len(history) + 1, "value": value, "origin": "switched", "wave": "switch", "wave_label": "Runner-up chosen by you"}
    return updated, [*history, decision]
