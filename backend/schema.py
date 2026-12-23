"""The fields a creature is saved with, and the values each may hold: fields.json. Creatures from every version so far are checked
against this list when they come back from the page. What Jev is asked today is not here: see questions.py and the library."""
from __future__ import annotations

import json
from dataclasses import dataclass

from .config import ROOT
from .species import library


@dataclass(frozen=True)
class Gene:
    id: str
    label: str
    primitive: str                       # choice, score or noul (yes or no)
    options: dict[str, str] | None = None
    scale: tuple[str, ...] | None = None


def fields() -> dict[str, Gene]:
    """A field may name another field whose values it shares; "*" stands for every measured animal."""
    out: dict[str, Gene] = {}
    for row in json.loads((ROOT / "backend/fields.json").read_text(encoding="utf-8")):
        options = row.get("options")
        if isinstance(options, str): options = out[options].options
        elif options: options = {k: v for key, text in options.items() for k, v in ({a: f"{x['name']} ({x['latin']})" if text == "animals_latin" else x["name"] for a, x in library().items()} if key == "*" else {key: text}).items()}
        out[row["id"]] = Gene(row["id"], row["label"], row["kind"], options, tuple(row["scale"]) if row.get("scale") else None)
    return out


GENES = fields()
PRESENCE_GENE_IDS = ("has_wings", "has_tail", "has_horns", "has_tusks", "has_ears", "has_fins", "has_visible_eyes")
LIKENESS_GENE_IDS = ("species_like", "head_like", "coat_like", "limb_like", "appendage_like")
