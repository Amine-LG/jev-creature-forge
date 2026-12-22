"""Versioned, deterministic genome migration; provenance records stay untouched."""

CURRENT_GENOME_VERSION = 6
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


# Version 5 asks how a creature lives. Older creatures get the plainest answer their recorded diet and way of life allow.
LIFE = {"role": "wanderer", "medium": "land", "light_level": "bright", "main_sense": "sight", "mouth": "tear", "defence": "teeth_claws", "contact": "pads", "bearing": "level", "display": "plain", "menace": 2.0, "comfort": 2.0, "wear": 1.0, "quickness": 2.0}
FROM_PLAN = {"aquatic": {"medium": "deep_water", "contact": "webbed"}, "tentacular": {"contact": "suckers"}}
FROM_FAMILY = {"ungulate": {"mouth": "graze", "contact": "hooves"}, "avian": {"mouth": "hook", "contact": "claws"}, "cephalopod": {"mouth": "hook", "contact": "suckers"}}


# Version 6 organises the body first and says who owns which part of a cross. Older creatures get what their recorded parts already say.
SCHEME = {"biped": "upright_two_legs", "upright_multiarm": "upright_two_legs", "avian": "winged_two_legs", "tentacular": "ring_of_arms", "radial": "ring_of_arms", "serpentine": "long_limbless", "aquatic": "swimmer", "centauroid": "stacked_torso"}
WAY = {"swim": "move_swim", "float": "move_swim", "slither": "move_crawl", "climb": "move_crawl", "flutter": "move_fly", "soar": "move_fly"}
LIKE = {"owner_head": "head_like", "owner_torso": "species_like", "owner_front_limbs": "limb_like", "owner_hind_limbs": "limb_like", "owner_skin": "coat_like", "owner_posture": "species_like", "owner_behaviour": "species_like"}


def version_six(old: dict) -> dict:
    natural = old.get("concept_type") in {"ordinary", "modified"}; cross = old.get("concept_type") == "hybrid"
    like = {part: old.get(gene) for part, gene in LIKE.items()} if natural or cross else {}
    known = [x for x in dict.fromkeys(like.values()) if x and x != "none_of_these"][:1 if natural else 3]
    if cross and len(known) < 2: known = []
    owned = {part: like.get(part) if like.get(part) in known else (known[0] if known else "none") for part in LIKE}
    way = WAY.get(old.get("movement"), "move_walk")
    return {"sources": known, "unusual_material": old.get("surface") in {"stone", "bark", "metal", "glass", "crystal", "slime", "smoke"}, "body_scheme": SCHEME.get(old.get("body_plan"), "standing_on_legs"), "cross_kind": "swapped" if len(known) > 1 else "none", **owned,
            "owner_tail": owned["owner_torso"] if old.get("has_tail") else "none", "owner_extras": old.get("appendage_like") if old.get("appendage_like") in known and (old.get("has_wings") or old.get("has_horns")) else "none", "cross_seam": "scattered" if len(known) > 1 else "neck", "cross_spread": 0.0,
            **{key: 4.0 if key == way else 0.0 for key in ("move_walk", "move_swim", "move_crawl", "move_fly")}, "feature": "silhouette", "wrongness": "nothing", "believable": "weight_and_joints"}


def migrate_genome(genome: dict, version: int | None = None) -> tuple[dict, int]:
    migrated = dict(genome)
    source_version = version or (6 if "body_scheme" in migrated else 5 if "role" in migrated and "medium" in migrated else 4 if "species_like" in migrated else 3 if "needs_appearance" in migrated and "neck_adornment" in migrated else 2 if all(key in migrated for key in SLOT_FIELDS) else 1)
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
    if source_version < 5:
        for key, value in {**LIFE, **FROM_FAMILY.get(migrated.get("anatomy_family"), {}), **FROM_PLAN.get(migrated.get("body_plan"), {})}.items():
            migrated.setdefault(key, value)
    if source_version < 6:
        for key, value in version_six(migrated).items():
            migrated.setdefault(key, value)
    if source_version > CURRENT_GENOME_VERSION:
        raise ValueError("Genome version is newer than this renderer")
    return migrated, CURRENT_GENOME_VERSION
