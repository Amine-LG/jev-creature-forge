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


def specialize(gene, genome, question):
    """Apply only bounded option routing; state carries the resolved contract."""
    question = dict(question)
    if gene.id == "anatomy_family":
        keys = ROUTES.get(genome.get("archetype"), list(FAMILIES))
        question["criteria"] = {k: question["criteria"][k] for k in keys}
    slot = {"species_like": "anatomy_family", "head_like": "head_family", "coat_like": "body_family", "limb_like": "limb_family"}.get(gene.id)
    if slot:
        from .species import options, plan_of
        plan = genome.get(slot) if genome.get("concept_type") != "hybrid" else None
        if genome.get("concept_type") == "invented" and gene.id == "species_like":
            question["instructions"] = "If one real animal clearly lent its body to the invented creature in `description`, which one? Otherwise choose none."
            return question
        if gene.id == "species_like" and genome.get("concept_type") == "hybrid":
            question["instructions"] = "Which real animal supplies the main body in `description`, before parts borrowed from other animals are added?"
        # An invented composite may resemble any animal; a real body plan narrows the list to its own kind.
        question["criteria"] = options(plan if plan not in {None, "generalized", "dragon", "humanoid"} else None)
    return question
