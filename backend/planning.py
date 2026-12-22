"""Question relevance is code, not an instruction asking Jev to run the app."""
from .families import FAMILIES, PRESENCE_DEFAULTS, SLOT_FIELDS, ROUTES
from .scopes import field_address


def force_semantic_question(key, genome):
    """Whether unresolved local wording makes this exact field relevant to Jev."""
    binding = field_address(key)
    if not binding or binding.get("property") in {"count", "source_family"}:
        return False
    requests = genome.get("_semantic_requests")
    if requests is None:
        # Compatibility with an in-flight state produced by an older planner.
        return binding["target"] in set(genome.get("_semantic_targets", ()))
    for request in requests:
        if request.get("target") != binding.get("target"):
            continue
        specific = any(request.get(dim) is not None for dim in ("side", "axis", "index"))
        if specific:
            if all(request.get(dim) == binding.get(dim) for dim in ("side", "axis", "index")):
                return True
        elif all(binding.get(dim) is None for dim in ("side", "axis", "index")):
            return True
    return False


def planned_default(key, genome):
    """None means ask Jev; other values are explicitly code-derived defaults."""
    from .schema import GENES
    kind = genome.get("concept_type")
    family = genome.get("anatomy_family")
    if key == "anatomy_family" and genome.get("archetype") in ROUTES and len(ROUTES[genome["archetype"]])==1:
        return ROUTES[genome["archetype"]][0]
    if key == "anatomy_mode" and kind:
        return "natural" if kind in {"ordinary","described","modified"} else "modified"
    if key in SLOT_FIELDS and kind and kind != "hybrid":
        return family
    if key in {"head_like", "coat_like", "limb_like"} and kind and (kind != "hybrid"):
        return genome.get("species_like")
    if key == "appendage_like" and kind in {"ordinary", "described"}:
        return genome.get("species_like")
    if not kind:
        return None  # Legacy imported genomes retain their older behavior.
    # Regional colors/materials inherit unless requested; never invent asymmetry.
    binding = field_address(key)
    if binding and binding["target"]!="body" and binding["property"] in {"color","material","finish"}:
        gene = GENES[key]
        if "inherit" in (gene.options or {}):
            return "inherit"
    appearance = kind in {"invented", "hybrid"} or bool(genome.get("needs_appearance"))
    if key in {"secondary_color", "primary_color"} and not appearance:
        return "gray"  # A neutral phenotype is deterministic when appearance is irrelevant.
    if key == "pattern" and not appearance:
        return "solid"
    if key == "neck_adornment" and not appearance:
        return "none"
    if key == "neck_adornment_scale" and genome.get("neck_adornment") == "none":
        return 0.0
    if key == "adaptation" and (kind not in {"described", "invented", "hybrid"} or genome.get("neck_adornment") not in {None, "none"}):
        return "none"
    if key in {"finish", "translucent", "hair_style", "clothing", "pattern_placement"}:
        return {"finish":"satin", "translucent":False, "hair_style":"none",
                "clothing":"none", "pattern_placement":"all"}[key]
    if key in {"temperament","expression","movement","strangeness"} and kind in {"ordinary","modified"}:
        return {"temperament":"curious","expression":"alert","movement":"walk","strangeness":0.}[key]
    if kind in {"ordinary","modified"} and not genome.get("needs_morphology"):
        gene=GENES[key]
        if gene.primitive=="score":
            return 2.
    # Only explicit hybrid concepts unlock independent anatomy source questions.
    # Family defaults preserve one coherent organism for indirect descriptions.
    if key.startswith("has_") and family and kind in {"ordinary","described","modified"}:
        # Missing means genuinely variable within this broad family. Let Jev
        # decide it from the named/described animal instead of silently forcing
        # absence (e.g. insect wings or an arachnid tail).
        return PRESENCE_DEFAULTS.get(family,{}).get(key)
    return None
