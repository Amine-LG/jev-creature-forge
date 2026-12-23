from pathlib import Path


def test_renderer_has_no_species_name_special_cases():
    source = "\n".join((Path(__file__).parents[1] / "static" / name).read_text()
                       for name in ("renderer.js", "anatomy.js"))
    species = ("lion", "tiger", "cheetah", "camel", "moose", "giraffe",
               "shoebill", "seahorse", "stegosaurus")
    assert not any(__import__("re").search(rf"\b{name}\b", source, __import__("re").I)
                   for name in species)
