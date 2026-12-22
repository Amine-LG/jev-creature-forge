"""An edit in the user's own words, from the sentence to the changed creature.

  1. Code reads what is plain: names of animals, numbers, colours.
  2. Jev answers one batch of small questions: what happens to each part, which colour, which age, whose part.
  3. A table turns the answers into orders (see revise.py), which change the finished body and nothing else.
Whatever could not be done is said in one plain sentence (`note`); an edit never ends in silence.
"""
from __future__ import annotations

import asyncio
import json
import re
import time
import uuid

from jev_lab.core import BudgetLedger, JevRequestError, SemanticEngine, utc_now
from .config import ARTIFACTS, LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP
from .constraints import extract_constraints
from .crosses import HUMAN, animals, family, mentions, strangers
from .errors import InvalidOperation
from .levels import settled, target
from .migrations import migrate_genome
from .phenotype import COLORS, alternatives, build
from .planning import NUMBER
from .revise import BELONGS, CLIMATES, HABITATS, PLACES, add, called
from .runtime_settings import get_api_key
from .schema import GENES
from .species import NONE, library

EDIT_CALL_CAP = 2                    # one question batch plus its single retry
REPLACE, ADD, REMOVE = "replace", "add", "remove"
# Part: how the question names it, and which actions make sense for it.
PARTS = {
    "head": ("head or face", "replace bigger smaller"), "ears": ("ears", "add remove bigger smaller"), "eyes": ("eyes", "add remove bigger smaller"), "muzzle": ("snout, mouth or beak", "bigger smaller"), "neck": ("neck", "longer shorter"),
    "body": ("trunk: its chest, back and belly", "replace longer shorter"), "legs": ("legs or feet", "replace add remove longer shorter"), "arms": ("arms or hands", "add remove longer shorter"), "tail": ("tail", "replace add remove longer shorter"),
    "wings": ("wings", "replace add remove bigger smaller"), "horns": ("horns or antlers", "replace add remove bigger smaller"), "coat": ("fur, skin or covering", "replace"),
}
ACTIONS = {
    "replace": "Exchange it for the one of another animal or person, or turn it into another kind", "add": "Give the creature {p} it does not have, or say how many it should have", "remove": "Take it away, or leave the creature without it",
    "bigger": "Make it bigger", "smaller": "Make it smaller", "longer": "Make it longer or taller", "shorter": "Make it shorter",
}
PAINTS = {"coat": "whole creature, its fur, its skin or its coat", "eyes": "eyes", "head": "head or face", "ears": "ears", "belly": "belly", "back": "back", "legs": "legs or feet", "tail": "tail", "wings": "wings", "horns": "horns or antlers"}
PAINT_GENES = {"eyes": "eye_color", "head": "face_color", "ears": "ear_color", "belly": "belly_color", "legs": "leg_color", "tail": "tail_color", "wings": "wing_color", "horns": "horn_color"}
WOMAN = {"woman", "women", "lady", "girl"}


def edit_questions(instruction: str = "") -> dict:
    """One literal judgment per question. Every answer has a way to say that the request is about something else."""
    ask, C = {}, lambda text, **options: {"type": "choice", "instructions": text, "criteria": options}
    for part, (name, actions) in PARTS.items():
        ask[f"do_{part}"] = C(f"What does `edit_request` ask to happen to the creature's {name}?", nothing=f"`edit_request` is not about its {name}, or only asks for another colour", **{k: ACTIONS[k].format(p=name) for k in actions.split()})
    ask["do_whole"] = C("What does `edit_request` ask the creature as a whole to become?", nothing="Nothing: `edit_request` is about a part, a colour, an age, a mood or a place", bigger="Larger as a whole", smaller="Smaller as a whole", replace="A different animal or person altogether")
    ask["weight"] = C("What does `edit_request` ask about how fat or thin the creature is?", nothing="`edit_request` does not mention its weight or build", thinner="Thinner, leaner or bonier", heavier="Heavier, fatter, stronger or more muscular")
    ask["age"] = C("What does `edit_request` ask about the creature's age?", nothing="`edit_request` does not mention its age", old="Older, old or ancient", young="Younger, a baby, a cub or a child", adult="Grown up, an adult")
    ask["mood"] = C("How does `edit_request` ask the creature to feel to someone who sees it?", nothing="`edit_request` does not say how it should feel", frightening="More frightening, dangerous or evil", gentle="Gentler, friendlier or cuter")
    for part, name in PAINTS.items():
        ask[f"paint_{part}"] = C(f"Which colour does `edit_request` give to the creature's {name}?", nothing=f"`edit_request` gives no colour to its {name}", darker="A darker shade than now", lighter="A lighter or paler shade than now", **{k: v for k, v in GENES["primary_color"].options.items() if k in COLORS})
    ask["cover"] = C("What does `edit_request` ask the creature to be covered with or made of?", nothing="`edit_request` names no covering or material for the whole creature", **{k: v for k, v in GENES["surface"].options.items() if k != "unspecified"})
    ask["pattern"] = C("Which pattern does `edit_request` ask for on the creature?", nothing="`edit_request` does not mention stripes, spots or a pattern", stripes="Stripes", spots="Spots", none="No pattern any more: plain")
    ask["place"] = C("Where does `edit_request` put the creature?", nothing="`edit_request` names no place, climate or season", **{k: v for k, v in GENES["habitat"].options.items() if k in HABITATS}, **{k: v for k, v in GENES["climate"].options.items() if k in CLIMATES})
    ask["state"] = C("What does `edit_request` ask about the condition of the creature's skin or coat?", nothing="`edit_request` does not mention scars, wounds or water", scars="Scarred or wounded", wet="Wet or soaked", dry="Dry again")
    ask["wing_kind"] = C("Which kind of wings does `edit_request` ask for?", nothing="No wings, or no particular kind", feathered="Feathered, like a bird's or an angel's", bat="Bare skin over long fingers, like a bat's or a dragon's", insect="Thin and clear, like a dragonfly's or a fairy's")
    ask["horn_kind"] = C("Which kind of horns does `edit_request` ask for?", nothing="No horns, or no particular kind", curved="Curved, like a bull's", straight="Long and straight", branching="Branching antlers", spiral="Coiled, like a ram's", crown="A crown of many short horns")
    if not mentions(instruction): ask["source"] = C("Which of these animals does `edit_request` name, or which is closest to the creature it names?", **{NONE: "`edit_request` names no animal, person or creature"}, **animals())
    else:
        for i, m in enumerate(mentions(instruction)[:3]):
            if m["kinds"]: ask[f"kind_{i}"] = C(f"Which particular kind of {m['word']} does `edit_request` point to?", plain=f"No particular kind: it only says {m['word']}", **animals(m["kinds"][1:]))
    ask["how_much"] = {"type": "score", "instructions": "How strong is the change asked for in `edit_request`?", "criteria": ["A slight change", "A clear change", "An extreme change"]}
    return ask


def about(answers: dict, key: str) -> float:
    """How sure Jev is that the request is about this at all."""
    row = answers.get(key); return 1 - row["probabilities"].get("nothing", 0) if row else 0.0


def pick(answers: dict, key: str, quiet: str = "nothing") -> str | None:
    """The leading wish, once Jev finds it more likely than not that the request is about this at all."""
    row = answers.get(key)
    if not row: return None
    p = {k: v for k, v in row["probabilities"].items() if k != quiet}
    return max(p, key=p.get) if p and sum(p.values()) >= .5 and 1 - row["probabilities"].get(quiet, 0) >= .5 else None


NUMBER_WORDS = {**{k: v for k, v in NUMBER.items() if k != "many"}, "a": 1, "no": 0, "zero": 0}
NOUNS = {"legs": r"legs?|feet|foot|paws?", "arms": r"arms?|hands?|tentacles?", "eyes": r"eyes?|eyed", "wings": r"wings?|winged"}


def numbers(text: str) -> dict[str, tuple[int, bool]]:
    """Counts the words state: the number, and whether it is on top of what is there ("two more eyes")."""
    out = {}
    for part, noun in NOUNS.items():
        m = re.search(rf"\b(\d{{1,2}}|{'|'.join(NUMBER_WORDS)})[ -]+(more |extra |additional |other )?(?:[a-z]+ )?(?:{noun})\b", text.lower())
        if m and m[1] != "a": out[part] = (int(m[1]) if m[1].isdigit() else NUMBER_WORDS[m[1]], bool(m[2]) or bool(re.search(r"\badd\b", text.lower())))
    return out


def colours(text: str) -> list[str]:
    from .scopes import COLORS as WORDS
    return list(dict.fromkeys(WORDS[w] for w in re.findall(r"[a-z]+", text.lower()) if w in WORDS and WORDS[w] in COLORS))


def lenders(instruction: str, answers: dict) -> tuple[dict, str | None, bool]:
    """Which animal each part comes from: named for that part, named at all, and whether Jev had to look for the closest one."""
    found = mentions(instruction); text = instruction.lower()
    if m := re.search(r"\b(?:replace|swap|exchange|change|turn|switch|instead of)\b.*?\b(?:with|for|to|into|by|,)\b", text):       # "replace the lion's head with an owl's": only what comes after counts
        found = [f for f in found if f["span"][0] >= m.end()] or found
    owned, loose = {}, None
    for i, f in enumerate(found[:3]):
        kind = answers.get(f"kind_{i}"); source = "woman" if f["word"] in WOMAN else kind["choice"] if kind and kind["choice"] in library() and len(found) == len(mentions(instruction)) else f["id"]
        for key in f["owns"]:
            part = {"owner_head": "head", "owner_torso": "body", "owner_front_limbs": "legs", "owner_hind_limbs": "legs", "owner_skin": "coat", "owner_tail": "tail", "owner_extras": "extras"}[key]; owned.setdefault(part, source)
        if not f["owns"]: loose = loose or source
    if owned.get("extras"): owned["wings"] = owned["horns"] = owned.pop("extras")
    if found: return owned, loose or (next(iter(owned.values())) if len(set(owned.values())) == 1 else None), False
    row = answers.get("source"); best = row and max(row["probabilities"], key=row["probabilities"].get)
    return owned, best if best and (best in library() or best == HUMAN) and row["probabilities"][best] >= .2 else None, True


def orders(instruction: str, answers: dict, ph: dict, genome: dict) -> tuple[list[dict], dict, list[str]]:
    """Answers to orders. Returns the orders, the few answers that are kept as genes (age, mood), and sentences about what is not possible."""
    out, genes, notes = [], {}, []; owned, anyone, guessed = lenders(instruction, answers); counts = numbers(instruction); named = colours(instruction); said = extract_constraints(instruction); text = instruction.lower()
    level = settled((answers.get("how_much") or {}).get("probabilities"), (answers.get("how_much") or {}).get("score", 1)); step = target((1.18, 1.42, 1.9), level); bar = lambda keys: .8 if any(about(answers, k) >= .9 for k in keys) else .5; clear = bar([f"do_{p}" for p in PARTS] + [f"paint_{p}" for p in PAINTS] + ["weight", "age", "cover", "pattern"]); act = {p: pick(answers, f"do_{p}") if about(answers, f"do_{p}") >= clear else None for p in PARTS}; whole = pick(answers, "do_whole"); plan = ph["plan"]
    source = lambda part: owned.get(part) or anyone

    if re.search(r"\b(?:two|three|four|five|six|seven|\d+|second|another|extra|more) heads?\b", text): notes.append("Only one head can be built so far, so the number of heads stays as it is.")
    if whole == REPLACE and not owned:
        act = {p: None if v == REPLACE else v for p, v in act.items()}
        who = anyone or next(iter(owned.values()), None)
        if who in {HUMAN, "woman"}:
            if "human" in json.dumps(plan) or "woman" in json.dumps(plan): genes["human_build"] = "woman" if who == "woman" else "human"
            else: notes.append("I can give it a human head, but not turn the whole creature into a person; start a new creature for that.")
        elif who: out += [{"do": p, "from": who} for p in ("body", "legs", "tail", "head", "coat") if p != "tail" or donor_tail(who)]
        else: notes.append("I could not tell which animal it should become.")
    elif whole in {"bigger", "smaller"} and not any(v in {"bigger", "smaller", "longer", "shorter"} for v in act.values()): out.append({"do": "scale", "part": "size", "by": step if whole == "bigger" else round(1 / step, 4)})

    order = ("body", "legs", "arms", "tail", "coat", "wings", "horns", "head", "ears", "eyes", "muzzle", "neck")                     # the trunk first, so what joins it is placed on the new one
    for part in order:
        do = act[part]; n = counts.get(part)
        if n and part in {"legs", "arms", "eyes", "wings"} and (do in {None, ADD, REMOVE, REPLACE}):
            if part == "arms" and act["legs"] and "legs" in counts and do is None: continue
            now = {"eyes": plan["eyes"]["count"], "wings": 2 * (ph["parts"].get("wings") or {}).get("pairs", 0)}.get(part)
            if now is None: now = plan["ring"]["count"] if plan.get("ring") else 2 * sum(1 for l in plan["limbs"] if l["role"] == part[:-1] and l["part"] != "flipper")
            total = max(0, now - n[0]) if do == REMOVE and n[0] else now + n[0] if n[1] else n[0]
            if part == "legs" and do == REPLACE and source("legs"): out.append({"do": "legs", "from": source("legs")})
            out.append({"do": "count", "part": "arms" if part == "arms" and not plan.get("ring") else "legs" if part in {"arms", "legs"} else part, "n": total}); continue
        if not do: continue
        if do in {"bigger", "longer", "smaller", "shorter"}:
            out.append({"do": "scale", "part": part, "by": step if do in {"bigger", "longer"} else round(1 / step, 4)}); continue
        if do == REMOVE: out.append({"do": "count", "part": "eyes", "n": 0} if part == "eyes" else {"do": part, "on": False}); continue
        who = source(part)
        if part == "coat":
            if who and not pick(answers, "cover"): out.append({"do": "coat", "from": who})
            continue                                                                                                               # a material or a plain colour is ordered below
        if part == "eyes": out.append({"do": "count", "part": "eyes", "n": 2} if not plan["eyes"]["count"] else {"do": "scale", "part": "eyes", "by": step}); continue
        if part in {"wings", "horns"}:
            kind = pick(answers, "wing_kind" if part == "wings" else "horn_kind"); lender = who if who in library() and (family(who) in {"avian", "insect"} if part == "wings" else library()[who]["axes"].get("horns")) else None
            out.append({"do": part, "on": True, **({"kind": kind} if kind else {}), **({"from": lender} if lender else {})}); continue
        row = {"do": part, **({"from": who} if who else {}), **({"on": True} if do == ADD and part in {"tail", "ears", "arms"} else {})}
        if guessed and who and part in {"head", "body", "legs", "tail"} and called(who) not in text: notes.append(f"The closest animal I have measured is {'the' if who != HUMAN else 'a'} {called(who)}, so I used {'its' if who != HUMAN else 'that'} {part}.")
        out.append(row)

    if w := pick(answers, "weight"): out.append({"do": "scale", "part": "weight", "by": {"thinner": (.88, .76, .62), "heavier": (1.14, 1.32, 1.6)}[w][level]})
    value = pick(answers, "cover")
    if value: out.append({"do": "cover", "value": value})
    if value := pick(answers, "pattern"): out.append({"do": "pattern", "value": value})
    for part in PAINTS:
        value = pick(answers, f"paint_{part}") if about(answers, f"paint_{part}") >= bar([f"paint_{p}" for p in PAINTS]) or pick(answers, "paint_coat") else None; fixed = (said.get(PAINT_GENES.get(part, "")) or {}).get("value")
        if fixed in COLORS and not (value is None and part not in PAINT_GENES): value = fixed                                         # the user's own colour word is a fact
        elif value and value not in {"darker", "lighter"} and len(named) == 1: value = named[0]
        elif value and part == "coat" and not named and out and out[-1]["do"] in {"cover", "coat"}: continue                          # stone brings its own grey, a tiger's coat its own orange
        if value and not (part != "coat" and fixed not in COLORS and pick(answers, "paint_coat") == value): out.append({"do": "paint", "part": part, "value": value})
    if value := pick(answers, "place"): out.append({"do": "place", "value": value})
    if value := pick(answers, "state"): out.append({"do": "scars"} if value == "scars" else {"do": "wet", "on": value == "wet"})

    if age := pick(answers, "age"):
        now = genome.get("life_stage")
        if age == "old" and now == "young" and re.search(r"\bolder\b", text): age = "adult"
        if now == age or age == "adult" and now in {None, "unspecified"}: notes.append(f"It is already {'an adult' if age == 'adult' else age}.")
        else: genes["life_stage"] = age
    if (mood := pick(answers, "mood")) and about(answers, "mood") >= clear:
        now = (float(genome.get("menace") or 0), float(genome.get("comfort") or 0)); up = lambda v: float(min(4, max(3, round(v) + 1))); down = lambda v: float(max(0, min(1, round(v) - 1)))
        want = (up(now[0]), down(now[1])) if mood == "frightening" else (down(now[0]), up(now[1]))
        if want == now: notes.append("It is already as frightening as I can make it." if mood == "frightening" else "It is already as gentle as I can make it.")
        else: genes.update(menace=want[0], comfort=want[1])
    return out, genes, notes


def donor_tail(source: str) -> bool:
    from .crosses import body
    return body(source)["tail"] != "none"


def drawn(ph: dict) -> dict: return {k: v for k, v in ph.items() if k != "why"}


UNCLEAR = "I did not find a change I can make in those words. Try a part, a colour, an animal or a number, such as “give it a longer tail”."


def apply_answers(genome: dict, answers: dict, *, history: list[dict] | None = None, instruction: str = "") -> dict:
    """The edited creature. Everything the request does not mention comes out exactly as it went in."""
    history = [d for d in history or [] if d.get("gene") in GENES]; before = build(genome, history); wanted, genes, notes = orders(instruction, answers, before, genome); updated, decisions, changes = dict(genome), list(history), []
    for gene, value in genes.items():
        updated[gene] = value; text = {"old": "Older", "young": "Younger", "adult": "Grown up"}.get(value) if gene == "life_stage" else "A woman" if value == "woman" else "A man" if gene == "human_build" else "More frightening" if gene == "menace" and value >= 3 else "Gentler" if gene == "menace" else None
        if gene in GENES:
            decisions.append({"index": len(decisions) + 1, "gene": gene, "label": GENES[gene].label, "primitive": GENES[gene].primitive, "previous": genome.get(gene), "value": value, "origin": "edit", "probabilities": (answers.get("age" if gene == "life_stage" else "mood") or {}).get("probabilities", {}), "wave": "edit", "wave_label": "Your edit", "evidence": instruction})
        if text: changes.append({"part": "body" if gene != "human_build" else "head", "text": text, "gene": gene, "value": value, "origin": "edit"})
    if genes.get("human_build"): updated["edits"] = [{**o, "from": genes["human_build"]} if o.get("from") in {HUMAN, "woman"} else o for o in updated.get("edits") or []]
    for one in wanted:                                          # each order is tried on the creature as it now stands; only those that worked are kept
        old = list(updated.get("edits") or []); trial = {**updated, "edits": add(old, [one])}; report = []; build(trial, decisions, report); mine = next(r for r in reversed(report) if r["order"] is one)
        if not mine["done"] and len(trial["edits"]) <= len(old):                                   # it undoes an earlier edit: taking that one back is all there is to do
            undone = {**updated, "edits": trial["edits"][:-1]}
            if drawn(build(undone, decisions)) != drawn(build(updated, decisions)): trial, mine = undone, {"done": True, "part": BELONGS.get(one["do"]) or PLACES.get(one.get("part") or one["do"], "body"), "text": "Back to how it was", "note": None}
        if mine["note"] and mine["note"] not in notes: notes.append(mine["note"])
        if mine["done"]: updated = trial; changes.append({"part": mine["part"], "text": mine["text"], "order": one, "origin": "edit"})
    if not updated.get("edits"): updated.pop("edits", None)
    phenotype = build(updated, decisions) if changes else before
    if changes and not notes and drawn(phenotype) == drawn(before): notes.append("It already looks like that.")
    if not changes and not notes: notes.append(UNCLEAR)
    return {"genome": updated, "decisions": decisions, "changes": changes, "phenotype": phenotype, "note": " ".join(notes) or None}


async def edit(prompt: str, instruction: str, genome: dict, history: list[dict]):
    from .forge import public_receipt, totals
    api_key = get_api_key()
    if not api_key:
        raise RuntimeError("A TypeSafe API key is not configured")
    yield {"type": "stage", "stage": "understanding"}
    genome, _ = migrate_genome(genome)
    run_id = "edit-" + time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:8]
    output = ARTIFACTS / run_id
    output.mkdir(parents=True, exist_ok=False)
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    engine = SemanticEngine(ledger=ledger, run_id=run_id, cap=EDIT_CALL_CAP, output=output, api_key=api_key, concurrency=1)
    try:
        row = await engine.evaluate({"id": "plain-edit", "group": "forge-edit", "state": {"edit_request": instruction}, "questions": edit_questions(instruction)}, MODEL)
        if row.get("status") != "ok":
            raise JevRequestError(row)
        yield {"type": "stage", "stage": "choosing"}
        receipt = public_receipt(row)
        result = await asyncio.to_thread(apply_answers, genome, row["response"]["answers"], history=history, instruction=instruction)
        for d in result["decisions"]:
            if d.get("origin") == "edit" and "request_id" not in d: d["request_id"] = receipt["request_id"]
        summary = {"run_id": run_id, "prompt": prompt, "instruction": instruction, **result, "model": MODEL, "alternatives": alternatives(result["genome"], result["decisions"]), "receipt": receipt,
                   "totals": totals([receipt], ledger, run_id), "completed_at": utc_now()}
        yield {"type": "done", **summary, "budget_after": ledger.counts(run_id)}
        (output / "edit-summary.json").write_text(json.dumps(summary, ensure_ascii=False) + "\n", encoding="utf-8")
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
