"""Every part x every action, on several bodies, without a Jev call.

An order either changes exactly the part it names or ends in one plain sentence. `cases()` is the same list the picture check uses:
  .venv/bin/python tests/test_parts_matrix.py --dump DIR      writes DIR/cases.json with the creature before and after each order
"""
import json
import re
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.phenotype import build, linear, COLORS
from backend.revise import beside, head_of, PARTS, there, valid, WHOLE_HEADS
from backend.special import WORDS

HERE = Path(__file__).parent / "fixtures"
BASES = {n: json.loads((HERE / f).read_text(encoding="utf-8")) for n, f in {"wolf": "edits/wolf.json", "scorpion": "parts/scorpion.json", "griffin": "parts/griffin.json", "horned-owl": "parts/horned-owl.json", "human-horse": "edits/human-horse.json", "owl-octopus": "edits/owl-octopus.json", "church": "edits/church.json", "mermaid": "parts/mermaid.json", "shark-cat": "parts/shark-cat.json", "rabbit-deer": "parts/rabbit-deer.json"}.items()}
# Who can lend this part, and which material and covering to try on it.
LENDER = {"trunk": "african_elephant", "tusks": "walrus", "shell": "european_hedgehog", "head": "lion", "muzzle": "nile_crocodile", "eyes": "domestic_cat", "ears": "european_rabbit", "neck": "horse", "body": "brown_bear", "legs": "horse", "feet": "horse", "tail": "red_fox", "coat": "tiger", "wings": "golden_eagle", "horns": "red_deer", "arms": "human", "belly": "red_fox", "back": "plains_zebra", "beak": "golden_eagle", "mane": "lion", "fin": None}
ACTIONS = ("recolour", "resize", "replace", "remove", "material", "covering")
SHOWN = {"coat": "whole creature", "fin": "fins"}


def order(part: str, action: str) -> tuple[list[dict], str, dict]:
    """The order, the same wish in words, and what the picture should show."""
    name = SHOWN.get(part, part)
    if action == "recolour": return [{"do": "paint", "part": part, "value": "cobalt"}], f"make the {name} blue", {"color": linear(COLORS["cobalt"])}
    if action == "resize": return [{"do": "scale", "part": part, "by": 1.5}], f"make the {name} much bigger", {"scale": 1.5}
    if action == "replace":
        who = LENDER[part]; return [{"do": part, **({"from": who} if who else {"on": True})}], f"give it the {name} of a {who.replace('_', ' ')}" if who else f"give it {name}", {"from": who}
    if action == "remove": return [{"do": part, "on": False}], f"remove the {name}", {"gone": True}
    if action == "material": return [{"do": "cover", **({} if part == "coat" else {"part": part}), "value": "gold"}], f"make the {name} of gold", {"material": "gold", "color": linear("d8a13a")}
    return [{"do": "over", "part": "all" if part == "coat" else part, "value": "moss"}], f"cover the {name} in moss", {"over": "moss"}


def creature(base: str, orders=()) -> tuple[dict, list]:
    c, report = BASES[base], []; genome = {**c["genome"], "edits": [*(c["genome"].get("edits") or []), *orders]}
    return build(genome, c["decisions"], report), report


def cases(bases=None) -> list[dict]:
    return [{"id": f"{b}-{p}-{a}", "base": b, "part": p, "action": a, "orders": o, "words": w, "want": want} for b in bases or BASES for p in PARTS for a in ACTIONS for o, w, want in [order(p, a)]]


REGION = {"ear_in": "ears", "ear_out": "ears", "lip": "muzzle", "bridge": "muzzle", "muzzle": "muzzle", "chin": "muzzle", "lid": "eyes", "eyering": "head", "browspot": "head", "cheek": "head", "forehead": "head", "tail": "tail", "tail_tip": "tail", "pad": "feet", "paw": "feet", "leg_lower": "legs", "leg_upper": "legs", "throat": "neck", "ruff": "neck", "nape": "neck", "belly": "belly", "saddle": "back", "flank": "body"}


def leaves(x, path=()):
    if isinstance(x, dict):
        for k, v in x.items(): yield from leaves(v, (*path, k))
    elif isinstance(x, list) and any(isinstance(v, (dict, list)) for v in x):
        for i, v in enumerate(x): yield from leaves(v, (*path, i))
    else: yield path, json.dumps(x)


def part_at(path: tuple, before: dict, after: dict) -> str:
    """Which part of the creature a place in the description belongs to."""
    top = path[0]
    if top in {"coat", "second"}:
        if top == "second" and (before["second"] is None or path[1] != "coat"): return "head"
        r = path[1] if top == "coat" else path[2]; return ("beak" if there(before, "beak") or there(after, "beak") else "muzzle") if r == "nose" else REGION[r]
    if top == "clothes": return REGION[path[2]] if path[1] == "parts" and len(path) > 2 else "coat"      # cloth lies over the parts of a person
    if top == "looks" and path[1:3] == ("arms", "coat") and before.get("clothes") and path[3] in {"flank", "saddle", "belly"}: return REGION[path[3]]
    if top == "looks": return {"all": "coat"}.get(path[1], path[1])
    if top == "parts": return {"whiskers": "muzzle"}.get(path[1], path[1])
    if top == "eye": return "eyes"
    if top == "head_cover": return "head"
    if top != "plan": return "coat"
    key = path[1]
    if key == "eyes": return "eyes"
    if key == "heads": return "ears" if "ears" in path or str(path[-1]).startswith("ear_") else "muzzle" if str(path[-1]).startswith("muzzle") else "beak" if "beak" in path else "head"
    if key in {"trunk", "rise"}: return "neck" if "neck" in path else "arms" if "arms" in path or path[-1] == "part" and re.search("human|woman", json.dumps(before["plan"].get(key))) else "body"
    if key == "limbs":
        if len(path) < 3 or len(before["plan"]["limbs"]) != len(after["plan"]["limbs"]): return "limbs"
        rows = [w["plan"]["limbs"][path[2]] for w in (before, after) if path[2] < len(w["plan"]["limbs"])]
        return "fin" if rows[0]["part"] == "flipper" else "arms" if rows[0]["role"] == "arm" else "feet" if path[-1] == "foot" else "legs"
    if key == "tail": return "fin" if path[-1] in {"fin", "fan"} else "tail"                                          # the fan at the end of a tail is a fin
    if key in {"nose", "tusks"}: return {"nose": "trunk"}.get(key, key)
    if key == "back" and {json.dumps(b, sort_keys=True) for b in before["plan"]["back"] if b["kind"] not in WORDS} == {json.dumps(b, sort_keys=True) for b in after["plan"]["back"] if b["kind"] not in WORDS}: return "shell"
    if key == "back": return "back" if any(b["kind"] != "sail" for w in (before, after) for b in w["plan"]["back"]) else "fin"
    return {"face": "head", "ring": "legs", "stand": "legs", "swims": "legs", "swim": "legs", "float": "legs", "fins": "fin", "relief": "coat"}[key]


INSIDE = {"head": {"trunk", "tusks", "head", "muzzle", "eyes", "ears", "beak"}, "muzzle": {"muzzle", "beak"}, "neck": {"neck", "mane"}, "mane": {"mane", "neck"}, "body": {"body", "belly", "back", "shell"}, "legs": {"legs", "feet", "limbs"}, "arms": {"arms", "limbs"}, "feet": {"feet"}, "tail": {"tail"}, "beak": {"beak", "muzzle"}, "fin": {"fin", "limbs"}, "eyes": {"eyes"}}
WIDER = {("body", "replace"): {"neck"}, ("feet", "replace"): {"legs", "limbs"}, ("body", "resize"): set(), ("belly", "resize"): {"body"}, ("tail", "remove"): {"fin"}, ("tail", "replace"): {"fin"}, ("neck", "replace"): {"body"}, ("trunk", "replace"): {"beak", "muzzle"}}      # a trunk takes the place of a beak
CLOSEST = {("belly", "remove"): {"body"}, ("muzzle", "resize"): {"trunk"}, ("muzzle", "replace"): {"trunk"}, ("wings", "remove"): {"body", "neck"}, ("beak", "resize"): {"head"}, ("beak", "remove"): {"head", "ears"}, ("fin", "resize"): {"tail"}, **{("feet", a): {"arms"} for a in ACTIONS}}      # only together with a sentence that says it
GROWN = {"trunk": {"beak", "muzzle"}, "feet": {"legs", "limbs", "fin"}, "legs": {"fin"}}                    # what comes along when a part grows that was not there


def allowed(case: dict, before: dict) -> set[str]:
    """The parts that may change along: a head brings its muzzle, eyes and ears; the arms of an octopus are its legs."""
    ring = {"legs", "feet", "limbs"} if before["plan"].get("ring") and case["part"] in {"arms", "legs", "feet"} else set()
    jaw = {"head"} if case["part"] == "muzzle" and head_of(before).get("part") in {*WHOLE_HEADS, "head_arachnid"} else set()          # a face sculpted in one piece grows as a whole
    gone = {"horns", "trunk", "tusks"} if case["part"] == "head" and case["action"] == "remove" else set()          # what grows on a head goes with it
    return INSIDE.get(case["part"], {case["part"]}) | WIDER.get((case["part"], case["action"]), set()) | ring | jaw | gone


@pytest.mark.parametrize("case", cases(), ids=lambda c: c["id"])
def test_an_order_changes_its_own_part_and_nothing_else(case):
    before, _ = creature(case["base"]); after, report = creature(case["base"], case["orders"]); row, part = report[-1], case["part"]; assert valid(case["orders"])
    old, new = ({p: v for p, v in leaves(x) if p[0] not in {"why", "explain", "manner", "ratings", "name"}} for x in (before, after)); worn = worn_by_the_arms(before)
    changed = {p for p in {*old, *new} if old.get(p) != new.get(p) and p[:2] != ("state", "lost_head") and not (p[:3] == ("looks", "arms", "coat") and p not in old and new.get(p) == worn.get(p[3:]))}
    if not row["done"]:
        assert not changed and row["note"].strip().endswith((".", "?")) and len(row["note"]) < 160; return
    assert changed, "said it was done, but nothing is different"
    if part == "coat": return
    if part in {"legs", "feet"} and beside(before) and not beside(after): assert "side fins made room" in row["note"]              # what goes for it is said
    fine = allowed(case, before) | (CLOSEST.get((part, case["action"]), set()) if row["note"] else set()) | (GROWN.get(part, set()) if not there(before, part) else set()); assert {part_at(p, before, after) for p in changed} <= fine, sorted((part_at(p, before, after), p) for p in changed if part_at(p, before, after) not in fine)[:8]


def worn_by_the_arms(ph: dict) -> dict:
    """The colours the arms show before the change. Rows of their own that say exactly this are not a change: they keep the arms as they were."""
    rows = ph["second"]["coat"] if ph["second"] and ph["plan"].get("rise") else ph["coat"]
    return {p: v for p, v in leaves(rows)}


@pytest.mark.parametrize("base", BASES)
@pytest.mark.parametrize("part", PARTS)
def test_every_part_takes_a_colour_a_material_and_a_covering_and_grows_when_it_is_missing(base, part):
    before, _ = creature(base)
    for action in ("recolour", "material", "covering"):
        after, report = creature(base, order(part, action)[0]); row = report[-1]
        if not row["done"] and part in {"trunk", "tusks"} and "face has no room" in row["note"]: continue                     # special.py: the face of a spider
        if not row["done"] and part == "shell" and "back of this bird" in row["note"]: continue                               # special.py: the back of an owl
        assert row["done"] and (there(after, part) or "tips of its arms" in row["note"]) and (there(before, part) or row["note"]), (action, row["note"])


def dump(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True); out = []
    for c in cases():
        before = creature(c["base"])[0]; after, report = creature(c["base"], c["orders"]); r = report[-1]; out.append({**c, "allowed": sorted(allowed(c, before) & {*PARTS}), "before": before, "after": after, "done": r["done"], "note": r["note"], "text": r.get("text")})
    (folder / "cases.json").write_text(json.dumps(out)); print(len(out), "cases,", sum(c["done"] for c in out), "change something, the others end in a sentence")


if __name__ == "__main__": dump(Path(sys.argv[sys.argv.index("--dump") + 1]))
