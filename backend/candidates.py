"""Several valid whole creatures, compared by Jev as short descriptions.

Code varies only the answers Jev was least sure of, rebuilds everything that follows from them, and drops any that would
look the same. Jev then judges whole creatures, which single questions cannot do: whether the parts suit each other.
"""
from __future__ import annotations

from .crosses import a, name
from .families import _USUAL as USUAL
from .levels import split
from .schema import GENES
from .semantics import derivation_inputs, descendants, inactive_value

LIMIT = 4
CLOSE = .15                                     # the two leading answers must be this near before a candidate is built
LENGTHS = {"neck_length": "neck", "leg_length": "leg", "torso_length": "body", "head_ratio": "head", "tail_length": "tail"}
VARIED = ("body_scheme", "cross_kind", "surface", "primary_color", "pattern", "tail_style", "leg_count", "bulk", "size", "neck_adornment", "neck_length", "leg_length", "head_ratio", "owner_head", "owner_torso", "owner_skin", "owner_tail", "owner_front_limbs", "wing_style", "horn_style")
OWNED = {"owner_head": "head", "owner_torso": "chest", "owner_front_limbs": "front limbs", "owner_hind_limbs": "lower body and hind limbs", "owner_skin": "skin or coat", "owner_tail": "tail", "owner_extras": "wings or horns"}


def words(gene: str, value) -> str:
    """The plain meaning of a stored answer, taken from the question that Jev was asked."""
    g = GENES[gene]
    return g.scale[round(value)] if g.primitive == "score" else (g.options or {}).get(value, str(value)).split(". ")[0]


def describe(genome: dict) -> dict[str, str]:
    """What a person would see, in plain words. No gene names, no numbers that Jev would have to weigh."""
    sources, legs = genome.get("sources") or [], genome.get("leg_count", "none"); sheet = {}
    if len(sources) > 1:
        for part, label in OWNED.items():
            who = genome.get(part)
            if who and who != "none": sheet[label] = "halfway between " + " and ".join(name(s) for s in sources) if who == "mix" else f"of {a(name(who))}"
    elif sources: sheet["animal"] = a(name(sources[0]))
    if genome.get("body_scheme"): sheet["body"] = words("body_scheme", genome["body_scheme"])
    sheet["legs"] = "no legs" if legs == "none" else f"{legs} legs"
    if genome.get("surface"): sheet["covered with"] = words("surface", genome["surface"])
    if not sources:
        sheet["colours"] = " and ".join(dict.fromkeys(str(genome[k]).replace("_", " ") for k in ("primary_color", "secondary_color") if genome.get(k))) + (f", {words('pattern', genome['pattern']).lower()}" if genome.get("pattern") not in {None, "solid"} else "")
    for key in ("size", "bulk"):
        if key in genome and not (sources and genome[key] == 2): sheet[{"size": "size", "bulk": "build"}[key]] = USUAL[key][1][round(genome[key])] if sources else words(key, genome[key])
    for key, label in LENGTHS.items():
        if key in genome and genome[key] != 2 and not (key == "leg_length" and legs == "none") and not (key == "tail_length" and not genome.get("has_tail")): sheet[f"{label} length" if key != "head_ratio" else "head size"] = words(key, genome[key])
    if not sources and genome.get("tail_style"): sheet["tail"] = words("tail_style", genome["tail_style"])
    if genome.get("has_wings"): sheet["wings"] = words("wing_style", genome.get("wing_style", "feathered"))
    sheet["horns"] = words("horn_style", genome["horn_style"]) if genome.get("has_horns") and genome.get("horn_style") not in {None, "none"} else "none"
    if genome.get("neck_adornment") not in {None, "none", "inherit"}: sheet["around the neck"] = words("neck_adornment", genome["neck_adornment"])
    return sheet


def differences(sheets: list[dict]) -> list[dict]:
    """Only what sets the candidates apart; anything they share would be noise."""
    keys = [k for s in sheets for k in s]
    return [{k: s.get(k, "as usual") for k in dict.fromkeys(keys) if len({x.get(k) for x in sheets}) > 1} for s in sheets]


def question(sheets: list[dict]) -> dict:
    return {"type": "choice", "instructions": "Which of these creatures fits `description` best, taken as a whole?", "criteria": {f"candidate_{i + 1}": s for i, s in enumerate(differences(sheets))}}


def doubts(decisions: list[dict]) -> list[tuple[str, object, object]]:
    """The visible answers where Jev's two leading options were nearly level: gene, first choice, second choice."""
    found = []
    for d in {d["gene"]: d for d in decisions}.values():
        p = d.get("probabilities") or {}
        if d["origin"] not in {"inferred", "creative"} or d["gene"] not in VARIED or len(p) < 2: continue
        if d["primitive"] == "score": first, second, gap = split(p); first, second = float(first), float(second)
        else:
            first, second = sorted(p, key=p.get, reverse=True)[:2]; gap = p[first] - p[second]
        if gap < CLOSE: found.append((gap, d["gene"], d["value"], second if second != d["value"] else first))
    return [row[1:] for row in sorted(found, key=lambda row: row[0])][:3]


def rebuild(genome: dict, change: dict, locked: dict) -> dict:
    """The same creature with some answers exchanged and everything that follows from them worked out again."""
    from .schema import WAVES
    known = {**genome, **change}; affected = set().union(*(descendants(key) for key in change)) - set(change) - set(locked)
    for _, _, genes in WAVES:
        for g in genes:
            if g.id not in affected: continue
            value = inactive_value(g.id, known)
            if value is None and inactive_value(g.id, genome) is None: value = genome.get(g.id)       # Jev judged it and nothing contradicts that
            elif value is None: value = "four" if g.id == "leg_count" else 2.0 if g.primitive == "score" else "none" if "none" in (g.options or {}) else genome.get(g.id)     # the part is new to this body
            known[g.id] = value
    return known


def candidates(genome: dict, decisions: list[dict], locked: dict) -> list[dict]:
    """The creature as answered, then its closest rivals: at most four, all valid, all visibly different."""
    from .phenotype import build
    from .semantics import issues
    unsure = doubts(decisions); swaps = [{}] + [{gene: second} for gene, _, second in unsure]
    if len(unsure) == 2: swaps.append({gene: second for gene, _, second in unsure})
    out, seen = [], []
    for change in swaps[:LIMIT]:
        made = rebuild(genome, change, locked) if change else dict(genome); sheet = describe(made)
        if change and issues(made, locked): continue
        look = {k: v for k, v in build(made, decisions).items() if k not in {"why", "label"}}
        if any(sheet == s or look == l and "owner_" not in "".join(change) and "body_scheme" not in change for s, l in seen): continue
        seen.append((sheet, look)); out.append({"change": change, "genome": made, "sheet": sheet})
    return out if len(out) > 1 else []


def pick(answer: dict) -> int:
    """The index of the winner. The creature as first answered stays unless a rival clearly beats it."""
    p = [answer["probabilities"].get(f"candidate_{i + 1}", 0) for i in range(LIMIT)]; best = max(range(LIMIT), key=p.__getitem__)
    return best if p[best] - p[0] > .1 else 0
