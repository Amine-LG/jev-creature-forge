"""Versioned, deterministic genome migration; provenance records stay untouched."""

CURRENT_GENOME_VERSION = 4
SLOT_FIELDS = ("head_family", "body_family", "limb_family", "appendage_family")


# Version 4 adds real-animal likeness and ecology. Older creatures get the plain
# animal of their archetype; nothing they recorded is changed and no call is made.
LIKENESS = ("species_like", "head_like", "coat_like", "limb_like", "appendage_like")
ECOLOGY = ("habitat", "climate", "diet", "life_stage", "lifestyle", "condition")
FAMILY_ANIMAL = {
    "canine": "grey_wolf", "feline": "lion", "bear": "brown_bear", "ungulate": "red_deer", "avian": "golden_eagle", "ape": "chimpanzee", "tailed_primate": "rhesus_macaque",
    "crocodilian": "nile_crocodile", "squamate": "green_iguana", "serpent": "boa_constrictor", "fish": "atlantic_salmon", "cetacean": "common_bottlenose_dolphin", "crustacean": "red_king_crab",
    "insect": "stag_beetle", "arachnid": "goliath_birdeater", "dinosaur": "tyrannosaurus", "dragon": "komodo_dragon",
}


def migrate_genome(genome: dict, version: int | None = None) -> tuple[dict, int]:
    migrated = dict(genome)
    source_version = version or (4 if "species_like" in migrated else 3 if "needs_appearance" in migrated and "neck_adornment" in migrated else 2 if all(key in migrated for key in SLOT_FIELDS) else 1)
    if source_version < 2:
        family = migrated.get("anatomy_family", "generalized")
        for key in SLOT_FIELDS:
            migrated.setdefault(key, family)
    if source_version < 3:
        legacy_mane = migrated.get("adaptation") == "mane"
        migrated.setdefault("needs_appearance", legacy_mane)
        migrated.setdefault("neck_adornment", "mane" if legacy_mane else "none")
        migrated.setdefault("neck_adornment_scale", 2.0 if legacy_mane else 0.0)
    if source_version < 4:
        slots = {"species_like": "anatomy_family", "head_like": "head_family", "coat_like": "body_family", "limb_like": "limb_family", "appendage_like": "appendage_family"}
        for key, slot in slots.items():
            migrated.setdefault(key, FAMILY_ANIMAL.get(migrated.get(slot) or migrated.get("anatomy_family"), "none_of_these"))
        for key in ECOLOGY:
            migrated.setdefault(key, "unspecified")
        migrated.setdefault("likeness", {})
    if source_version > CURRENT_GENOME_VERSION:
        raise ValueError("Genome version is newer than this renderer")
    return migrated, CURRENT_GENOME_VERSION
