"""The shape of the detailed properties that creatures from older versions carry. They still open; nothing new is written this way."""
from __future__ import annotations

import json
import re

from .config import ROOT

CONTRACT = json.loads((ROOT / "static/scope-contract.json").read_text(encoding="utf-8")); SLOTS = CONTRACT["slots"]


def validate_properties(facts):
    if not isinstance(facts,list) or len(facts)>256:
        raise ValueError("Scoped properties must be a list of at most 256 records")
    for fact in facts:
        if not isinstance(fact,dict) or fact.get("target") not in {*SLOTS,"unresolved"}:
            raise ValueError("Unknown anatomical property target")
        if fact.get("property") not in {p for s in SLOTS.values() for p in s["fields"]} | set(CONTRACT["inherit"]):
            raise ValueError("Unknown anatomical property")
        if fact.get("side") not in {None,"left","right"} or fact.get("axis") not in {None,"front","rear"}:
            raise ValueError("Invalid anatomical side/axis")
        if fact.get("index") is not None and (type(fact["index"]) is not int or not 0<=fact["index"]<12):
            raise ValueError("Anatomical index must be between 0 and 11")
        if fact.get("origin") not in {"explicit","inferred","creative","derived","manual"}:
            raise ValueError("Invalid property provenance")
        value = fact.get("value")
        if fact["property"] in {"size","length","width","bulk"}:
            if type(value) not in {int,float} or not 0 <= value <= 4:
                raise ValueError("Invalid anatomical magnitude")
        elif fact["property"] == "transparency":
            if type(value) is not bool:
                raise ValueError("Invalid transparency")
        elif not isinstance(value,str) or not re.fullmatch(r"\w{1,48}",value):
            raise ValueError("Invalid anatomical value")
    return facts
