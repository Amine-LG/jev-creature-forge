"""Structural contracts, conditional questions, and bounded candidate search."""
from __future__ import annotations

from .schema import GENES, GENE_DEPENDENCIES
from .families import family_value

PRESENCE = {
    "wing_count": "has_wings", "wing_style": "has_wings", "wing_scale": "has_wings",
    "wing_surface": "has_wings", "wing_color": "has_wings",
    "left_wing_color": "has_wings", "right_wing_color": "has_wings",
    "tail_style": "has_tail", "tail_length": "has_tail", "tail_surface": "has_tail", "tail_color": "has_tail",
    "horn_style": "has_horns", "horn_scale": "has_horns", "horn_finish": "has_horns", "horn_color": "has_horns",
    "left_horn_color": "has_horns", "right_horn_color": "has_horns",
    "tusk_scale": "has_tusks", "tusk_color": "has_tusks",
    "ear_style": "has_ears", "ear_scale": "has_ears", "ear_color": "has_ears",
    "left_ear_color": "has_ears", "right_ear_color": "has_ears",
    "eye_count": "has_visible_eyes", "eye_scale": "has_visible_eyes", "eye_color": "has_visible_eyes",
    "left_eye_color": "has_visible_eyes", "right_eye_color": "has_visible_eyes",
    "hands": "arm_count", "hand_scale": "arm_count", "arm_length": "arm_count",
    "arm_surface": "arm_count", "arm_color": "arm_count", "hand_color": "arm_count",
    "left_arm_color": "arm_count", "right_arm_color": "arm_count",
    "left_hand_color": "arm_count", "right_hand_color": "arm_count",
    "feet": "leg_count", "leg_length": "leg_count", "leg_surface": "leg_count", "leg_color": "leg_count",
    "left_leg_color": "leg_count", "right_leg_color": "leg_count",
    "front_leg_color": "leg_count", "rear_leg_color": "leg_count", "foot_color": "leg_count",
    "left_foot_color": "leg_count", "right_foot_color": "leg_count",
    "hair_color": "hair_style", "clothing_color": "clothing",
}

# Per-side colors are user-authored asymmetry.  If the prompt did not lock one,
# derive "inherit" instead of spending Jev questions inventing arbitrary left/
# right differences.
BILATERAL_COLOR_OVERRIDES = {
    f"{side}_{part}_color"
    for side in ("left", "right")
    for part in ("leg", "arm", "hand", "foot", "eye", "ear", "wing", "horn")
}


def inactive_value(key: str, state: dict):
    parent = PRESENCE.get(key)
    if parent and state.get(parent) in (False, "none"):
        gene = GENES[key]
        if gene.primitive == "score":
            return 0.0
        if key.endswith(("_surface", "_color")):
            return "inherit"
        return "none" if "none" in (gene.options or {}) else next(iter(gene.options))
    # A side-specific semantic phrase (for example "turquoise left eye") must
    # be allowed to reach Jev before the ordinary anti-random-asymmetry default.
    from .planning import force_semantic_question, planned_default
    if force_semantic_question(key, state):
        return None
    if key in BILATERAL_COLOR_OVERRIDES:
        return "inherit"
    if key == "claw_color" and state.get("hands") is not None and state.get("feet") is not None:
        if "claws" not in {state.get("hands"), state.get("feet")}:
            return "inherit"
    if key in {"marking_color", "pattern_placement"} and state.get("pattern") == "solid":
        return "inherit" if key == "marking_color" else "all"
    planned = planned_default(key, state)
    return planned if planned is not None else family_value(key, state)


def derivation_inputs(key: str, state: dict) -> dict:
    parent = PRESENCE.get(key)
    keys = [parent] if parent and state.get(parent) in (False, "none") else [
        *GENE_DEPENDENCIES.get(key, ()), "sources",
    ]
    keys = [name for name in keys if name != key]
    return {name: state[name] for name in keys if name in state}


def issues(genome: dict, constraints: dict) -> list[str]:
    problems = [f"Explicit {key} must remain {entry['value']}" for key, entry in constraints.items()
                if key in genome and genome[key] != entry["value"]]
    for count, presence in (("wing_count", "has_wings"), ("eye_count", "has_visible_eyes")):
        if count in genome and presence in genome and (genome[count] != "none") != genome[presence]:
            problems.append(f"{count} conflicts with {presence}")
    if genome.get("body_plan") == "serpentine" and genome.get("leg_count", "none") != "none":
        problems.append("Serpentine renderer has no leg attachments; use an elongated horizontal torso for a legged serpent")
    if genome.get("body_plan") == "tentacular" and genome.get("leg_count", "none") != "none":
        problems.append("Tentacular mantle uses arms; walking legs require radial or horizontal anatomy")
    return problems


def structural_question(gene, constraints: dict, state: dict, question: dict) -> dict:
    """Restrict structural impossibilities, never species-specific choices."""
    if gene.primitive != "choice":
        return question
    options = dict(question["criteria"])
    if gene.id == "body_scheme":                 # a stated number of legs rules out bodies that cannot carry them
        legs = constraints.get("leg_count", {}).get("value")
        impossible = {"none": {"standing_on_legs", "upright_two_legs", "stacked_torso", "winged_two_legs"}, "one": {"standing_on_legs"}, "two": {"standing_on_legs", "ring_of_arms", "long_limbless", "swimmer", "stacked_torso"}}.get(
            legs, {"upright_two_legs", "winged_two_legs", "ring_of_arms", "long_limbless", "swimmer"} if legs else set())
        if constraints.get("has_wings", {}).get("value") is False: impossible = impossible | {"winged_two_legs"}
        options = {key: value for key, value in options.items() if key not in impossible}
    if gene.id == "surface" and state.get("_made"):                # what the first answer all but ruled out is not offered again
        kept = {key: value for key, value in options.items() if key not in {"stone", "bark", "metal", "glass", "crystal", "slime", "smoke"} or state["_made"].get(key, 0) >= .12}; options = kept or options
    if gene.id in {"wing_count", "eye_count"} and state.get(PRESENCE[gene.id]):
        options.pop("none", None)
    if gene.id in PRESENCE and state.get(PRESENCE[gene.id]) not in (False, "none", None):
        options.pop("none", None)
    question = {**question, "criteria": options}
    return question


def descendants(target: str) -> set[str]:
    affected = {target}
    while True:
        added = {key for key, parents in GENE_DEPENDENCIES.items() if set(parents) & affected}
        expanded = affected | added
        if expanded == affected:
            return affected - {target}
        affected = expanded


def graph_issues() -> list[str]:
    """Validate declared semantic causality independently of execution."""
    problems = []
    unknown = {parent for parents in GENE_DEPENDENCIES.values() for parent in parents if parent not in GENES}
    problems.extend(f"Unknown dependency: {key}" for key in sorted(unknown))
    visiting, visited = set(), set()
    def visit(node: str):
        if node in visiting:
            problems.append(f"Dependency cycle at {node}")
            return
        if node in visited:
            return
        visiting.add(node)
        for parent in GENE_DEPENDENCIES.get(node, ()):
            if parent in GENES:
                visit(parent)
        visiting.remove(node)
        visited.add(node)
    for node in GENES:
        visit(node)
    return problems


def state_issues(genome: dict, decisions: list[dict], constraints: dict) -> list[str]:
    """Detect stale descendants and active values on absent anatomy."""
    problems = issues(genome, constraints)
    latest = {}
    for decision in decisions:
        latest[decision.get("gene")] = decision
    for gene, decision in latest.items():
        expected = {key: genome.get(key) for key in decision.get("depends_on", ()) if key in genome}
        recorded = decision.get("dependency_values", {})
        if recorded and expected != recorded:
            problems.append(f"Stale descendant: {gene}")
    for key, parent in PRESENCE.items():
        if key in genome and genome.get(parent) in (False, "none"):
            expected = inactive_value(key, genome)
            if genome[key] != expected:
                problems.append(f"Irrelevant field remains active: {key}")
    return problems
