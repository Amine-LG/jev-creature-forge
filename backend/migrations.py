"""Versioned, deterministic genome migration; provenance records stay untouched."""

CURRENT_GENOME_VERSION = 3
SLOT_FIELDS = ("head_family", "body_family", "limb_family", "appendage_family")


def migrate_genome(genome: dict, version: int | None = None) -> tuple[dict, int]:
    migrated = dict(genome)
    source_version = version or (3 if "needs_appearance" in migrated and "neck_adornment" in migrated else 2 if all(key in migrated for key in SLOT_FIELDS) else 1)
    if source_version < 2:
        family = migrated.get("anatomy_family", "generalized")
        for key in SLOT_FIELDS:
            migrated.setdefault(key, family)
    if source_version < 3:
        legacy_mane = migrated.get("adaptation") == "mane"
        migrated.setdefault("needs_appearance", legacy_mane)
        migrated.setdefault("neck_adornment", "mane" if legacy_mane else "none")
        migrated.setdefault("neck_adornment_scale", 2.0 if legacy_mane else 0.0)
    if source_version > CURRENT_GENOME_VERSION:
        raise ValueError("Genome version is newer than this renderer")
    return migrated, CURRENT_GENOME_VERSION
