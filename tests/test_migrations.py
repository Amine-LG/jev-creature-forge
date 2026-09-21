from backend.migrations import CURRENT_GENOME_VERSION, migrate_genome


def test_v1_genome_migrates_slots_without_touching_existing_values():
    old = {"anatomy_family": "canine", "body_plan": "quadruped", "primary_color": "black"}
    migrated, version = migrate_genome(old, 1)
    assert version == CURRENT_GENOME_VERSION == 3
    assert old == {"anatomy_family": "canine", "body_plan": "quadruped", "primary_color": "black"}
    assert {migrated[key] for key in ("head_family", "body_family", "limb_family", "appendage_family")} == {"canine"}
    assert migrated["needs_appearance"] is False
    assert migrated["neck_adornment"] == "none"
    assert migrated["neck_adornment_scale"] == 0


def test_v2_legacy_mane_becomes_reusable_adornment():
    old = {"anatomy_family": "feline", "head_family": "feline", "body_family": "feline",
           "limb_family": "feline", "appendage_family": "feline", "adaptation": "mane"}
    migrated, version = migrate_genome(old, 2)
    assert version == 3
    assert migrated["adaptation"] == "mane"
    assert migrated["neck_adornment"] == "mane"
    assert migrated["neck_adornment_scale"] == 2
