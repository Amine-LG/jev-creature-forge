"""Optional visual check: Jev looks at a rendered screenshot and reports. It never changes the creature."""
from __future__ import annotations

import base64
import binascii
import json
import time
import uuid

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now
from .config import ARTIFACTS, LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP
from .errors import InvalidOperation
from .runtime_settings import get_api_key
from .species import NONE, library, options, plan_of

LOOK_CALL_CAP = 2
MAX_IMAGE_BYTES = 6 * 1024 * 1024


def decode_image(text: str) -> bytes:
    try:
        data = base64.b64decode(text.split(",", 1)[-1], validate=True)
    except (binascii.Error, ValueError):
        raise InvalidOperation("The screenshot could not be read.") from None
    if len(data) > MAX_IMAGE_BYTES or not (data[:8] == b"\x89PNG\r\n\x1a\n" or data[:3] == b"\xff\xd8\xff"):
        raise InvalidOperation("The screenshot must be a PNG or JPEG under 6 MB.")
    return data


def look_questions(species_id: str | None) -> dict:
    questions = {
        "limbs_attached": {"type": "noul", "instructions": "Is every visible leg in `picture` joined to the animal's body?"},
        "floating_parts": {"type": "noul", "instructions": "Does `picture` show any body part floating apart from the animal?"},
        "looks_real": {"type": "score", "instructions": "How much does the animal in `picture` look like a photograph of a real animal?", "criteria": ["A flat drawing or simple shapes", "An obvious computer model", "A good computer model", "Almost a photograph", "A photograph"]},
    }
    plan = plan_of(species_id) if species_id in library() else None
    questions["reads_as"] = {"type": "choice", "instructions": "Which animal does `picture` show?", "criteria": options(plan)}
    return questions


def verdict(answers: dict, species_id: str | None) -> dict:
    seen = answers["reads_as"]["choice"]; p = answers["reads_as"]["probabilities"]
    expected = p.get(species_id, 0) if species_id else 0
    problems = []
    if species_id in library() and seen != species_id:
        problems.append(f"Reads as {'no clear animal' if seen == NONE else library()[seen]['name'].lower()} rather than {library()[species_id]['name'].lower()}.")
    if answers["limbs_attached"]["noul"] < .5: problems.append("A leg may not look joined to the body.")
    if answers["floating_parts"]["noul"] > .5: problems.append("A part may look detached.")
    return {"reads_as": seen, "reads_as_p": round(p.get(seen, 0), 3), "expected": species_id, "expected_p": round(expected, 3), "limbs_attached": round(answers["limbs_attached"]["noul"], 3),
            "floating_parts": round(answers["floating_parts"]["noul"], 3), "realism": round(answers["looks_real"]["score"], 2), "problems": problems, "ok": not problems}


async def look(image: bytes, genome: dict) -> dict:
    from .forge import public_receipt, totals
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("A TypeSafe API key is not configured")
    run_id = "look-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]
    output = ARTIFACTS / run_id
    output.mkdir(parents=True, exist_ok=False)
    (output / ("picture.png" if image[:4] == b"\x89PNG" else "picture.jpg")).write_bytes(image)
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=LOOK_CALL_CAP, output=output, api_key=api_key, concurrency=1)
    species_id = genome.get("species_like")
    try:
        row = await engine.evaluate({"id": "look", "group": "forge-look", "state": {}, "images": {"picture": image}, "questions": look_questions(species_id)}, MODEL)
        if row.get("status") != "ok":
            raise JevRequestError(row)
        receipt = public_receipt(row)
        result = {"run_id": run_id, "verdict": verdict(row["response"]["answers"], species_id), "receipt": receipt, "model": MODEL, "totals": totals([receipt], ledger, run_id), "completed_at": utc_now()}
        (output / "look-summary.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        return result
    finally:
        await engine.close()
