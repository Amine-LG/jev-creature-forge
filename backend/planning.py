"""Question relevance is code, not an instruction asking Jev to run the app.

`planned_default` answers a gene from settled facts, or returns None when only Jev can judge it. Three situations:
  one source   a named animal or person: its body is a fact, so only its life, place and character are asked
  a cross      two or three sources: Jev says how they combine and who owns which part; the parts themselves are facts
  no source    an imagined creature: Jev says how the body is organised and what covers it
"""
from __future__ import annotations

from .crosses import EARS, HUMAN, MIX, OWNERS, body, extras, family, wings
from .families import FAMILIES, PRESENCE_DEFAULTS, ROUTES, family_value
from .scopes import field_address
from .species import NONE, library, plan_of

# Named details whose answer the builder really shows. Any other wording about a part is reported, not guessed at.
FORCEABLE = {"eye_color", "eye_scale", "horn_color", "horn_scale", "horn_style", "wing_color", "wing_scale", "wing_style", "tail_color", "tail_length", "tail_style", "ear_scale", "leg_length", "neck_length", "head_ratio", "muzzle_length", "muzzle_width"}
IMAGINED = {"surface", "primary_color", "secondary_color", "pattern", "tail_style", "neck_adornment", "neck_length", "leg_length", "torso_length", "head_ratio"}
FAMILY_LINEAGE = {"canine": "canine", "feline": "feline", "bear": "bear", "ungulate": "ungulate", "avian": "bird", "ape": "primate", "tailed_primate": "primate", "cetacean": "marine_mammal", "fish": "fish", "crocodilian": "lizard", "squamate": "lizard", "serpent": "serpent", "insect": "insect", "arachnid": "spider", "crustacean": "crustacean", "dinosaur": "dinosaur", "cephalopod": "cephalopod"}
SCHEME_LEGS = {"upright_two_legs": "two", "winged_two_legs": "two", "ring_of_arms": "none", "long_limbless": "none", "swimmer": "none"}
SCHEME_PLAN = {"upright_two_legs": "biped", "winged_two_legs": "avian", "ring_of_arms": "tentacular", "long_limbless": "serpentine", "swimmer": "aquatic", "stacked_torso": "centauroid"}
NUMBER = {"none": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "many": 8}


def force_semantic_question(key, genome):
    """Whether unresolved local wording ("eyes like embers") makes this exact field relevant to Jev."""
    binding = field_address(key)
    if key not in FORCEABLE or not binding or binding.get("property") in {"count", "source_family"}:
        return False
    for request in genome.get("_semantic_requests") or ():
        if request.get("target") != binding.get("target"):
            continue
        specific = any(request.get(dim) is not None for dim in ("side", "axis", "index"))
        if specific:
            if all(request.get(dim) == binding.get(dim) for dim in ("side", "axis", "index")):
                return True
        elif all(binding.get(dim) is None for dim in ("side", "axis", "index")):
            return True
    return False


def situation(genome: dict) -> str:
    """one, cross or none. A creature that only borrows a single named part is still imagined."""
    sources = genome.get("sources") or []
    return "cross" if len(sources) > 1 else "one" if sources and not genome.get("_lent") and genome.get("owner_torso") != "none" else "none"


def construction(source: str) -> str:
    """The library family as the older 2D drawing knows it."""
    if source == HUMAN: return "humanoid"
    plan = plan_of(source) if source in library() else "generalized"
    return plan if plan in FAMILIES else "generalized"


def owner(genome: dict, part: str) -> str | None:
    """Who owns a part, falling back to the trunk's owner and then the first source when the answer is a mixture."""
    sources = genome.get("sources") or []
    if len(sources) == 1: return sources[0]
    for key in (part, "owner_torso"):
        if genome.get(key) in sources: return genome[key]
    return sources[0] if sources else None


def owners(key: str, genome: dict, where: str):
    """Ownership that follows from the facts: one source owns everything, a stacked body splits at the waist."""
    sources = genome.get("sources") or []
    if where == "none": return "none"
    if where == "one": return "none" if key == "owner_tail" and body(sources[0])["tail"] == "none" or key == "owner_extras" and not extras(sources[0]) else sources[0]
    if key == "owner_extras" and not any(extras(s) for s in sources): return "none"
    if key == "owner_tail" and all(body(s)["tail"] == "none" for s in sources): return "none"
    return None


def after_owners(key: str, genome: dict):
    """In a stacked body the lower animal brings its legs, its tail and its stance."""
    if genome.get("cross_kind") == "stacked" and genome.get("owner_hind_limbs") in (genome.get("sources") or []):
        lower = genome["owner_hind_limbs"]
        if key == "owner_tail": return lower if body(lower)["tail"] != "none" else "none"
        if key == "owner_posture": return lower
    return None


def scheme_of(genome: dict, where: str):
    if where == "one": return body(genome["sources"][0])["scheme"]
    if where == "cross" and genome.get("cross_kind") == "stacked":
        if "owner_hind_limbs" not in genome: return None                       # settled right after the owners are known, never asked
        lower = owner(genome, "owner_hind_limbs"); scheme = body(lower)["scheme"]; return "stacked_torso" if scheme == "standing_on_legs" else scheme
    return None


def gait(genome: dict) -> str:
    """One name for the older exports and the renderer's step, derived from the four separate amounts."""
    amount = {k: genome.get(f"move_{k}") or 0 for k in ("walk", "swim", "crawl", "fly")}
    legs, scheme, heavy = NUMBER.get(genome.get("leg_count"), 4), genome.get("body_scheme"), (genome.get("bulk") or 2) >= 3
    way = max(amount, key=lambda k: (amount[k], k == "walk"))
    if way == "swim": return "swim" if legs == 0 or amount["swim"] >= 3 else "walk"
    if way == "fly": return "flutter" if (genome.get("size") or 2) < 1.5 else "soar"
    if legs == 0: return "swim" if scheme == "swimmer" else "slither"
    if scheme == "upright_two_legs": return "walk"
    if genome.get("role") == "ambusher": return "stalk"
    if legs > 4: return "scuttle"
    return "lumber" if heavy else "climb" if way == "crawl" else "walk"


def part_fact(key: str, genome: dict, where: str):
    """Counts, presence and covering that follow from the body scheme and the owners."""
    scheme = genome.get("body_scheme"); sources = genome.get("sources") or []
    hind, front = owner(genome, "owner_hind_limbs"), owner(genome, "owner_front_limbs"); swimming = scheme in {"swimmer", "long_limbless", "ring_of_arms"}
    if key == "leg_count":
        if where == "one": return body(sources[0])["legs"]
        if scheme in SCHEME_LEGS: return SCHEME_LEGS[scheme]
        if where == "cross": return next((body(s)["legs"] for s in (hind, front) if NUMBER[body(s)["legs"]] >= 4), "four")
        return "four" if scheme == "stacked_torso" else None
    if key == "arm_count":
        if where == "one": return body(sources[0])["arms"]
        return {"ring_of_arms": "eight", "upright_two_legs": "two", "stacked_torso": "two"}.get(scheme, "two" if genome.get("cross_kind") == "stacked" else "none")
    if key == "limb_layout": return "tentacles" if scheme == "ring_of_arms" else "flippers" if scheme == "swimmer" else "jointed" if hind and family(hind) in {"insect", "arachnid", "crustacean"} else "muscular"
    if key == "has_wings":
        if where == "one": return extras(sources[0]) == "wings"
        if where == "cross" and genome.get("owner_extras") in sources: return extras(genome["owner_extras"]) == "wings" or scheme == "winged_two_legs"
        return scheme == "winged_two_legs" or where == "none" and (genome.get("move_fly") or 0) >= 2 and not swimming or genome.get("feature") == "wings" and where == "none"
    if key == "has_horns":
        if where == "one": return extras(sources[0]) == "horns"
        if where == "cross": return genome.get("owner_extras") in sources and extras(genome["owner_extras"]) == "horns"
        return genome.get("defence") == "horns"
    if key == "has_tail":
        if where == "one": return body(sources[0])["tail"] != "none"
        return genome.get("tail_style") not in {None, "none"}
    if key == "tail_style":
        if scheme == "ring_of_arms": return "none"
        if where == "one": return body(sources[0])["tail"]
        if where == "cross": return body(genome["owner_tail"])["tail"] if genome.get("owner_tail") in sources else body(owner(genome, "owner_hind_limbs"))["tail"] if genome.get("owner_tail") == MIX else "none"
    if key == "has_ears":
        if where != "none": return family(owner(genome, "owner_head")) in EARS
        return scheme != "swimmer" and (genome.get("surface") in {"fur", "wool"} or genome.get("main_sense") == "hearing")
    if key == "has_fins": return scheme == "swimmer"
    if key == "has_tusks": return where != "none" and owner(genome, "owner_head") == "african_elephant"
    if key == "has_visible_eyes": return True
    if key == "surface" and where != "none" and not genome.get("unusual_material"):
        skin = owner(genome, "owner_skin"); return "wool" if skin == "sheep" else body(skin)["surface"]
    if key in {"wing_style", "horn_style"} and where != "none" and genome.get("owner_extras" if where == "cross" else "sources"):
        lender = genome.get("owner_extras") if where == "cross" else sources[0]
        if lender in sources and extras(lender): return wings(lender) if key == "wing_style" else {"antlers": "branching", "small_antlers": "branching", "palmate": "branching", "spiral": "spiral", "spiral_long": "spiral", "straight_long": "straight"}.get(library()[lender]["axes"].get("horns"), "curved")
    return None


def likeness(key: str, genome: dict, where: str):
    """Whose measurements inform a part in the builder. A person has none in the animal library."""
    if where == "none": return NONE
    whose = {"species_like": "owner_hind_limbs" if genome.get("cross_kind") == "stacked" else "owner_torso", "head_like": "owner_head", "coat_like": "owner_skin", "limb_like": "owner_hind_limbs", "appendage_like": "owner_extras"}[key]
    if key == "appendage_like" and where == "cross":
        lender = next((genome[k] for k in ("owner_extras", "owner_tail") if genome.get(k) in library()), None); return lender or NONE
    source = owner(genome, whose); return source if source in library() else NONE


STILL = {"needs_morphology": False, "needs_appearance": False, "strangeness": 0.0, "diet": "unspecified", "lifestyle": "unspecified", "expression": "alert", "adaptation": "none", "finish": "satin", "translucent": False, "hair_style": "none", "clothing": "none",
         "pattern_placement": "all", "symmetry": "bilateral", "segmentation": "organic", "cranial_detail": "plain", "foreleg_style": "walking", "wing_pose": "spread", "eye_count": "two", "wing_count": "two", "horn_finish": "satin", "ear_style": "pointed", "face_structure": "muzzle", "stance": "digitigrade"}


def planned_default(key, genome):
    """None means ask Jev; every other value follows from settled facts or is a neutral rule of the builder."""
    from .schema import GENES
    if "sources" not in genome: return None                 # a bare fragment of a genome settles nothing
    where = situation(genome); sources = genome["sources"]; gene = GENES[key]
    if key == "cross_kind": return None if where == "cross" else "none"
    if key == "request_kind": return {"cross": "cross", "one": "real", "none": "invented"}[where]
    if key == "body_idea": return "none"
    if key == "voice": return None
    if key == "unusual_material" or key in {"habitat", "climate", "life_stage", "condition", "feature", "wrongness", "believable", "made_of", "growth", "home", "temperament", "head_count", "tail_count", "dance"}: return None
    if key in {"accent", "marking"}: return None if where == "none" else "none"
    if key == "garment": return None if HUMAN in (genome.get("sources") or []) else "none"
    if key == "mark": return None if where == "none" or genome.get("sources") == [HUMAN] else "none"                             # a known animal already is what it is about
    if key in {"menace", "comfort"}: return None
    if key in {"wear", "quickness"}: return (1.0 if key == "wear" else 2.0) if where == "one" else None                  # the builder shows these only on bodies it designs itself
    if key in {"size", "bulk"}: return 2.0 if where != "none" and genome.get("_unsure") else None            # 2 is the usual size of a known animal; asked "compared with usual" once the sources are certain
    if key == "display" and where != "none": return "plain"                                  # a known coat brings its own colours
    if key == "contact" and where == "one":                                                  # so does a known foot
        return {"ungulate": "hooves", "avian": "claws", "feline": "claws", "bear": "claws", "cephalopod": "suckers", "fish": "webbed", "cetacean": "webbed"}.get(construction(sources[0]) if family(sources[0]) != "cephalopod" else "cephalopod", "pads")
    if key.startswith("move_"):
        if where != "one": return None
        scheme = body(sources[0])["scheme"]; way = {"standing_on_legs": "walk", "upright_two_legs": "walk", "winged_two_legs": "fly" if extras(sources[0]) else "walk", "swimmer": "swim", "ring_of_arms": "swim", "long_limbless": "crawl"}[scheme]
        return 4.0 if key == f"move_{way}" else 2.0 if key == "move_walk" and way == "fly" else 0.0
    if key == "concept_type": return "hybrid" if where == "cross" else "ordinary" if where == "one" else "invented"
    if key == "archetype": return "human" if sources == [HUMAN] else "hybrid" if where == "cross" else FAMILY_LINEAGE.get(construction(sources[0]), "mammal") if where == "one" else "monster"
    if key == "anatomy_family":
        if where == "one": return construction(sources[0])
        routes = ROUTES.get(genome.get("archetype"), ()); return routes[0] if where == "none" and len(routes) == 1 else "generalized"
    if key == "anatomy_mode": return "natural" if where == "one" else "modified"
    if key in OWNERS:
        fixed = owners(key, genome, where); return fixed if fixed is not None else after_owners(key, genome)
    if key == "cross_seam": return None if where == "cross" and genome.get("cross_kind") != "blended" else "scattered" if where == "cross" else "neck"
    if key == "cross_spread": return None if where == "cross" else 0.0
    if key == "body_scheme": return scheme_of(genome, where)
    if key in {"head_family", "body_family", "limb_family", "appendage_family"}:
        if where != "cross": return genome.get("anatomy_family", "generalized")
        part = {"head_family": "owner_head", "body_family": "owner_torso", "limb_family": "owner_hind_limbs", "appendage_family": "owner_extras" if genome.get("owner_extras") in sources else "owner_tail"}[key]
        return construction(owner(genome, part))
    if key in {"species_like", "head_like", "coat_like", "limb_like", "appendage_like"}: return likeness(key, genome, where)
    fact = part_fact(key, genome, where)
    if fact is not None: return fact
    if key == "leg_count": return None
    if key == "surface": return None
    if key == "horn_style" or key == "wing_style": return None
    if key in IMAGINED:
        if where == "none": return "none" if key == "neck_adornment" and genome.get("body_scheme") in {"swimmer", "long_limbless", "ring_of_arms"} else None
        if key == "primary_color": return "tan" if owner(genome, "owner_skin") == HUMAN else "gray"
        return 2.0 if gene.primitive == "score" else {"secondary_color": "gray", "pattern": "solid", "neck_adornment": "none", "tail_style": "none"}[key]
    if key == "movement": return gait(genome)
    if where == "one":                                      # the 2D drawing of a real animal keeps its family's own form
        form = family_value(key, genome)
        if form is not None: return form
    if key == "body_plan":
        scheme = genome.get("body_scheme"); legs = NUMBER.get(genome.get("leg_count"), 4); return SCHEME_PLAN.get(scheme) or ("octopod" if legs >= 7 else "hexapod" if legs >= 5 else "quadruped")
    if key == "head_shape": return "beaked" if genome.get("mouth") == "hook" and where != "one" or where != "none" and family(owner(genome, "owner_head")) in {"avian", "ratite", "penguin"} else "blunt"
    if key == "hands" and genome.get("contact") == "hooves": return "human" if owner(genome, "owner_front_limbs") == HUMAN else "paws"      # nobody has hooves for hands
    if key in {"feet", "hands"}: return {"pads": "paws", "claws": "claws", "hooves": "hooves", "webbed": "webbed", "suckers": "suction"}.get(genome.get("contact"), "paws")
    if key == "body_shape": return {"long_limbless": "serpentine", "swimmer": "teardrop", "upright_two_legs": "upright", "ring_of_arms": "round"}.get(genome.get("body_scheme"), "compact")
    if key == "posture": return {"swimmer": "swimming", "ring_of_arms": "floating", "upright_two_legs": "upright", "stacked_torso": "upright"}.get(genome.get("body_scheme"), "low" if genome.get("bearing") == "low" else "horizontal")
    if key in STILL: return STILL[key]
    if gene.primitive == "score": return 2.0
    if "inherit" in (gene.options or {}): return "inherit"
    return PRESENCE_DEFAULTS.get(genome.get("anatomy_family"), {}).get(key)
