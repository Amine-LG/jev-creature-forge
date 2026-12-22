"""Shared anatomical contracts, not species pictures or inferred prompt parsing."""
import json
from .config import ROOT

CONTRACT = json.loads((ROOT / "static/anatomy-contract.json").read_text(encoding="utf-8"))
FAMILIES = CONTRACT["families"]
ROUTES = {
    "human": ["humanoid"], "primate": ["ape", "tailed_primate"], "canine": ["canine"],
    "feline": ["feline"], "ungulate": ["ungulate"], "lizard": ["crocodilian", "squamate"],
    "bird": ["avian"], "spider": ["arachnid"], "insect": ["insect"], "beetle": ["insect"],
    "serpent": ["serpent"], "fish": ["fish"], "dragon": ["dragon"], "mammal": ["bear"],
    "marine_mammal": ["cetacean"], "crustacean": ["crustacean"], "bird_dinosaur": ["dinosaur"],
    "bear": ["bear"], "dinosaur": ["dinosaur"], "hybrid": ["generalized"],
}

SLOT_FIELDS = ("head_family", "body_family", "limb_family", "appendage_family")
# Fine-grained local sources remain intact in scoped provenance, while a whole
# construction slot must resolve to one of the renderer's broad contracts.
SOURCE_CONSTRUCTION_FAMILIES = {
    "strigiform": "avian",
    "giraffid": "ungulate",
    "proboscidean": "ungulate",
    "scorpion": "arachnid",
}


def construction_family(source: str) -> str:
    if source in FAMILIES:
        return source
    return SOURCE_CONSTRUCTION_FAMILIES.get(source, "generalized")


PRESENCE_DEFAULTS = {
    "humanoid": {"has_wings": False, "has_tail": False, "has_ears": True, "has_visible_eyes": True},
    "ape": {"has_wings": False, "has_tail": False, "has_ears": True, "has_visible_eyes": True},
    "tailed_primate": {"has_wings": False, "has_tail": True, "has_ears": True, "has_visible_eyes": True},
    "canine": {"has_wings": False, "has_tail": True, "has_ears": True, "has_visible_eyes": True},
    "feline": {"has_wings": False, "has_tail": True, "has_ears": True, "has_visible_eyes": True},
    "ungulate": {"has_wings": False, "has_tail": True, "has_ears": True, "has_visible_eyes": True},
    "bear": {"has_wings": False, "has_tail": True, "has_ears": True, "has_visible_eyes": True},
    "crocodilian": {"has_wings": False, "has_tail": True, "has_ears": False, "has_visible_eyes": True},
    "squamate": {"has_wings": False, "has_tail": True, "has_ears": False, "has_visible_eyes": True},
    "avian": {"has_wings": True, "has_tail": True, "has_ears": False, "has_visible_eyes": True},
    "insect": {"has_tail": False, "has_ears": False, "has_visible_eyes": True},
    # Arachnids share the construction grammar, but tail presence varies (for
    # example spider-like vs scorpion-like forms), so tail is intentionally not
    # defaulted here and remains a bounded semantic decision.
    "arachnid": {"has_wings": False, "has_ears": False, "has_visible_eyes": True},
    "serpent": {"has_wings": False, "has_tail": True, "has_ears": False, "has_visible_eyes": True},
    "fish": {"has_wings": False, "has_tail": True, "has_ears": False, "has_visible_eyes": True},
    "cetacean": {"has_wings": False, "has_tail": True, "has_ears": False, "has_visible_eyes": True},
    "crustacean": {"has_wings": False, "has_tail": False, "has_ears": False, "has_visible_eyes": True},
    "dinosaur": {"has_tail": True, "has_ears": False, "has_visible_eyes": True},
    "dragon": {"has_wings": True, "has_tail": True, "has_ears": False, "has_visible_eyes": True},
}

# Broad family phenotype defaults are construction contracts, not species
# lookup. They prevent Jev calls for facts already fixed by a reusable body
# grammar while leaving distinctive morphology open when the gate requests it.
SURFACE_DEFAULTS = {
    "humanoid": "skin", "ape": "fur", "tailed_primate": "fur", "canine": "fur",
    "feline": "fur", "ungulate": "fur", "bear": "fur", "crocodilian": "scales",
    "squamate": "scales", "avian": "feathers", "insect": "chitin", "arachnid": "chitin",
    "serpent": "scales", "fish": "scales", "cetacean": "skin", "crustacean": "shell",
    "dinosaur": "scales", "dragon": "scales",
}
FORM_DEFAULTS = {
    "humanoid": {"body_shape":"upright", "posture":"upright", "stance":"plantigrade", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"round"},
    "ape": {"body_shape":"upright", "posture":"crouched", "stance":"knuckle", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"blunt", "ear_style":"round"},
    "tailed_primate": {"body_shape":"upright", "posture":"upright", "stance":"plantigrade", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"round", "tail_style":"whip", "ear_style":"round"},
    "canine": {"body_shape":"compact", "posture":"horizontal", "stance":"digitigrade", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"long_snout", "tail_style":"short", "ear_style":"pointed"},
    "feline": {"body_shape":"compact", "posture":"horizontal", "stance":"digitigrade", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"round", "tail_style":"whip", "ear_style":"pointed"},
    "ungulate": {"body_shape":"long", "posture":"horizontal", "stance":"unguligrade", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"long_snout", "tail_style":"short", "ear_style":"pointed"},
    "bear": {"body_shape":"broad", "posture":"horizontal", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"blunt", "tail_style":"short", "ear_style":"round"},
    "crocodilian": {"body_shape":"long", "posture":"low", "segmentation":"organic", "symmetry":"bilateral", "tail_style":"armored"},
    "squamate": {"body_shape":"long", "posture":"low", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"long_snout", "tail_style":"whip"},
    "avian": {"body_shape":"compact", "posture":"horizontal", "stance":"perched", "segmentation":"organic", "symmetry":"bilateral", "tail_style":"feathered"},
    "insect": {"body_shape":"long", "posture":"horizontal", "stance":"splayed", "symmetry":"bilateral"},
    "arachnid": {"body_shape":"round", "posture":"low", "stance":"splayed", "symmetry":"bilateral"},
    "serpent": {"body_shape":"serpentine", "posture":"low", "stance":"floating", "segmentation":"ringed", "symmetry":"bilateral", "head_shape":"long_snout", "tail_style":"whip"},
    "fish": {"body_shape":"teardrop", "posture":"swimming", "stance":"swimming", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"blunt"},
    "cetacean": {"body_shape":"teardrop", "posture":"swimming", "stance":"swimming", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"blunt"},
    "crustacean": {"body_shape":"broad", "posture":"low", "stance":"splayed", "symmetry":"bilateral"},
    "dinosaur": {"body_shape":"long", "posture":"horizontal", "segmentation":"organic", "symmetry":"bilateral", "head_shape":"long_snout", "tail_style":"whip"},
}

# Machine-checkable family anatomy contracts. Ranges remain in shared JSON.
BIOLOGY = {
    "humanoid": ("plantigrade", "flat", ("spine", "pelvis", "head", "arms", "legs")),
    "ape": ("plantigrade", "projecting", ("spine", "shoulders", "pelvis", "head", "arms", "legs")),
    "tailed_primate": ("plantigrade", "projecting", ("spine", "head", "arms", "legs", "tail")),
    "canine": ("digitigrade", "wedge", ("spine", "ribcage", "head", "legs", "tail")),
    "feline": ("digitigrade", "short_muzzle", ("spine", "haunches", "head", "legs", "tail")),
    "ungulate": ("unguligrade", "long_muzzle", ("spine", "barrel", "head", "legs")),
    "bear": ("plantigrade", "blunt", ("spine", "hump", "head", "legs")),
    "crocodilian": ("sprawling", "flat", ("spine", "jaw", "legs", "tail")),
    "squamate": ("sprawling", "tapered", ("spine", "head", "legs", "tail")),
    "avian": ("bipedal", "beak", ("spine", "keel", "neck", "head", "wings", "legs")),
    "insect": ("jointed", "insectoid", ("head", "thorax", "abdomen", "legs")),
    "arachnid": ("jointed", "simple", ("cephalothorax", "abdomen", "legs")),
    "serpent": ("axial", "tapered", ("spine", "head", "tail")),
    "fish": ("aquatic", "continuous", ("spine", "head", "fins", "tail")),
    "cetacean": ("aquatic", "continuous", ("spine", "head", "flippers", "flukes")),
    "crustacean": ("jointed", "carapace", ("carapace", "eyes", "legs", "pincers")),
    "dinosaur": ("bipedal", "archosaur", ("spine", "neck", "head", "legs", "tail")),
    "dragon": ("digitigrade", "draconic", ("spine", "head", "legs", "tail")),
    "generalized": ("variable", "variable", ("spine", "head")),
}

SOCKETS = {
    "humanoid": ("spine.neck", "shoulder.left", "shoulder.right", "pelvis.left", "pelvis.right"),
    "ape": ("spine.neck", "shoulder.left", "shoulder.right", "pelvis.left", "pelvis.right"),
    "tailed_primate": ("spine.neck", "spine.tail", "shoulder.left", "shoulder.right", "pelvis.left", "pelvis.right"),
    "canine": ("spine.neck", "spine.tail", "chest.fore_pair", "pelvis.hind_pair"),
    "feline": ("spine.neck", "spine.tail", "scapula.fore_pair", "haunch.hind_pair"),
    "ungulate": ("spine.neck", "spine.tail", "chest.fore_pair", "pelvis.hind_pair"),
    "bear": ("spine.neck", "spine.tail", "hump.fore_pair", "pelvis.hind_pair"),
    "crocodilian": ("spine.jaw", "spine.tail", "trunk.fore_pair", "trunk.hind_pair"),
    "squamate": ("spine.neck", "spine.tail", "trunk.fore_pair", "trunk.hind_pair"),
    "avian": ("spine.neck", "keel.wing_pair", "pelvis.leg_pair", "pelvis.tail"),
    "insect": ("thorax.head", "thorax.leg_pairs", "thorax.wing_pairs", "thorax.abdomen"),
    "arachnid": ("cephalothorax.leg_pairs", "cephalothorax.abdomen"),
    "serpent": ("spine.head", "spine.tail"),
    "fish": ("spine.head", "trunk.paired_fins", "trunk.median_fins", "peduncle.tail"),
    "cetacean": ("spine.head", "trunk.flipper_pair", "peduncle.flukes"),
    "crustacean": ("carapace.eye_pair", "thorax.walking_pairs", "thorax.pincer_pair"),
    "dinosaur": ("spine.neck", "shoulder.forelimbs", "pelvis.leg_pair", "pelvis.tail"),
    "dragon": ("spine.neck", "spine.tail", "shoulder.wings", "trunk.limbs"),
    "generalized": ("spine.head", "spine.appendages"),
}

FORBIDDEN = {
    "humanoid": ("projecting animal muzzle in natural mode",), "ape": ("natural tail",),
    "tailed_primate": ("unguligrade hooves",), "canine": ("plantigrade human feet",),
    "feline": ("long canine wedge muzzle",), "ungulate": ("soft paw terminals",),
    "bear": ("digitigrade hocks",), "crocodilian": ("mammalian neck",),
    "squamate": ("upright human torso",), "avian": ("separate natural arms in addition to wings",),
    "insect": ("legs attached to abdomen",), "arachnid": ("antennae or insect wings",),
    "serpent": ("walking legs in natural mode",), "fish": ("terrestrial neck or feet",),
    "cetacean": ("vertical fish tail",), "crustacean": ("mammalian neck or paws",),
    "dinosaur": ("tail-less upright human balance",), "dragon": ("double-counted wing forelimbs",),
    "generalized": ("unattached appendages",),
}


def anatomy_contract(family_id: str) -> dict:
    stance, head_profile, required = BIOLOGY[family_id]
    return {"required_parts": required, "sockets": SOCKETS[family_id], "stance": stance,
            "head_profile": head_profile, "forbidden": FORBIDDEN[family_id],
            "ranges": FAMILIES[family_id]["ranges"]}

def contract(genome):
    return FAMILIES.get(genome.get("body_family") or genome.get("anatomy_family"), FAMILIES["generalized"])


def family_value(key, genome):
    # Head-scoped presence follows the resolved head source even in a modified
    # composite.  A canine head carries canine ears unless the prompt explicitly
    # removes them; the torso family must not silently erase head anatomy.
    if key in {"has_ears", "has_visible_eyes"} and genome.get("concept_type") not in {"described", "invented", "unclear"}:
        head_family = genome.get("head_family") or genome.get("anatomy_family")
        value = PRESENCE_DEFAULTS.get(head_family, {}).get(key)
        if value is not None:
            return value
        if key == "has_visible_eyes":
            return True
    if key == "eye_count" and genome.get("concept_type") not in {"described", "invented", "unclear"}:
        return "two"
    if key in SLOT_FIELDS and genome.get("concept_type") != "hybrid" and genome.get("anatomy_family") != "generalized":
        return genome.get("anatomy_family")
    if key == "cranial_detail" and genome.get("anatomy_family") != "avian":
        return "plain"
    if key == "foreleg_style" and genome.get("anatomy_family") != "insect":
        return "walking"
    if key == "wing_pose" and (not genome.get("has_wings") or genome.get("anatomy_family") not in {"avian", "insect"}):
        return "spread"
    if key in {"hair_style", "clothing"} and genome.get("anatomy_mode") == "natural" and genome.get("anatomy_family") != "humanoid":
        return "none"
    if genome.get("anatomy_mode") == "natural":
        value = contract(genome)["natural"].get(key)
        if value is not None:
            return value
        family = genome.get("anatomy_family")
        if key == "surface":
            return SURFACE_DEFAULTS.get(family)
        if not genome.get("needs_morphology"):
            value = FORM_DEFAULTS.get(family, {}).get(key)
            if value is not None:
                return value
        return PRESENCE_DEFAULTS.get(genome.get("anatomy_family"), {}).get(key)
    return None


_OWNED = {"owner_head": "{X}'s head", "owner_torso": "{X}'s chest and trunk", "owner_front_limbs": "{X}'s arms or front legs", "owner_hind_limbs": "{X}'s hind legs or lower body", "owner_skin": "{X}'s own covering: {skin}", "owner_tail": "{X}'s tail",
          "owner_extras": "{X}'s {extra}", "owner_posture": "It stands as {x} does", "owner_behaviour": "It moves and behaves as {x} does"}
_COVERING = {"skin": "bare skin", "shell": "shell", "chitin": "hard shell", "fur": "fur or hair", "feathers": "feathers", "scales": "scales"}


_USUAL = {"size": ("How big does `description` say the creature is, compared with the usual size of such a being?", ["Tiny: many times smaller than usual", "Small for its kind", "Its usual size, or nothing is said about size", "Large for its kind", "Gigantic: many times larger than usual"]),
          "bulk": ("How heavy does `description` say the creature's build is, compared with the usual build of such a being?", ["Skin and bones", "Thin or slender", "Its usual build. Also when nothing is said about build, or only size is mentioned", "Fat, heavy or muscular", "Enormously fat or massive"])}


def specialize(gene, genome, question):
    """Offer only what the settled sources can lend and what the builder can make of them."""
    from .crosses import MIX, OWNERS, a, body, extras, name
    question, sources, stacked = dict(question), genome.get("sources") or [], genome.get("cross_kind") == "stacked"
    if gene.id in _USUAL and sources: question.update(instructions=_USUAL[gene.id][0], criteria=[x + (". Also when only one part or one half is called giant or tiny" if len(sources) > 1 and gene.id == "size" and i == 2 else "") for i, x in enumerate(_USUAL[gene.id][1])])          # a known animal already has a size
    if gene.id == "cross_kind" and len(sources) > 1:
        question["criteria"] = {k: v for k, v in question["criteria"].items() if k != "none"}       # Jev has already said that both are part of it
    if gene.id == "cross_seam" and stacked:
        question["criteria"] = {k: v for k, v in question["criteria"].items() if k != "scattered"}
    if gene.id == "body_scheme" and len(sources) > 1 and not stacked:
        question["criteria"] = {k: v for k, v in question["criteria"].items() if k != "stacked_torso"}
    if gene.id == "surface" and (genome.get("unusual_material") or genome.get("wrongness") == "wrong_material"):      # settled: no ordinary hide
        hard = {"stone", "bark", "metal", "glass", "crystal", "slime", "smoke"}; likely = {k for k in hard if not genome.get("_made") or genome["_made"].get(k, 0) >= .12}      # Jev's first answer about the material narrows this one
        question["criteria"] = {k: v for k, v in question["criteria"].items() if (k in likely if likely else k not in hard)}
    if gene.id == "mark" and sources: question["criteria"] = {**question["criteria"], "none": "None of these: an ordinary person"}
    if gene.id not in OWNERS or not sources: return question
    lenders = [s for s in sources if not (gene.id == "owner_tail" and body(s)["tail"] == "none") and not (gene.id == "owner_extras" and not extras(s))]
    options = {s: _OWNED[gene.id].format(X=a(name(s)).capitalize(), x=a(name(s)), skin=_COVERING.get(body(s)["surface"], "its hide"), extra=extras(s)) for s in lenders}
    if gene.id in {"owner_tail", "owner_extras"}: options["none"] = "No tail" if gene.id == "owner_tail" else "No wings and no horns"
    else:
        options[MIX] = "Something halfway between them, not recognisably one"
        if genome.get("_lent_only"): options["none"] = "Neither: the creature has a body of its own and only borrows single parts from them"
    if stacked and gene.id == "owner_front_limbs": question["instructions"] = "Whose arms hang from the shoulders of the upper body of the creature in `description`?"
    if stacked and gene.id == "owner_hind_limbs": question["instructions"] = "Whose body is the lower half of the creature in `description`: the half that carries it?"
    question["criteria"] = options
    return question
