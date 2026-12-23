from backend.schema import GENES, GENE_DEPENDENCIES, WAVES
from backend.semantics import inactive_value, issues


def test_every_dependency_is_available_before_the_call():
    seen = set()
    for _, _, genes in WAVES:
        for gene in genes:
            assert set(GENE_DEPENDENCIES.get(gene.id, ())) <= seen, gene.id
        seen.update(g.id for g in genes)
    assert seen == set(GENES)


def test_bilateral_colors_are_derived_as_inherit_when_not_explicit():
    for key in ("left_arm_color", "right_arm_color", "left_eye_color", "right_eye_color",
                "left_ear_color", "right_ear_color", "left_wing_color", "right_wing_color"):
        assert inactive_value(key, {"arm_count": "two", "has_visible_eyes": True,
                                    "has_ears": True, "has_wings": True}) == "inherit"


def test_inactive_parts_have_no_fictitious_inference():
    assert inactive_value("wing_style", {"has_wings": False}) == "none"
    assert inactive_value("wing_color", {"has_wings": False}) == "inherit"
    assert inactive_value("wing_scale", {"has_wings": False}) == 0
    assert inactive_value("wing_style", {"has_wings": True}) is None
    assert issues({"wing_count": "four", "has_wings": False}, {})


def test_colours_are_asked_only_when_no_animal_gives_them():
    from backend.planning import planned_default
    real, imagined = {"sources": ["grey_wolf"]}, {"sources": [], "body_scheme": "standing_on_legs"}
    for key in ("primary_color", "pattern", "neck_adornment", "surface", "head_ratio"):
        assert planned_default(key, real) is not None, key
        assert planned_default(key, imagined) is None, key


def test_absence_overrides_natural_family_defaults():
    assert inactive_value("wing_count", {"anatomy_family": "avian", "anatomy_mode": "natural", "has_wings": False}) == "none"
    from backend.semantics import derivation_inputs
    assert derivation_inputs("wing_count", {"anatomy_family": "avian", "anatomy_mode": "natural", "has_wings": False}) == {"has_wings": False}


