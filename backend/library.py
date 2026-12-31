"""The library describes itself: everything Jev can choose is an entry in library/*.json, and every option Jev reads is made from it.

An entry of a region (a head, a tail, wings ...):
  looks      what it looks like: the text Jev reads when it chooses a shape
  good_for   the jobs it can do: together they are the options of "what is this part there to do?"
  suggests   what it makes people think of
  attaches   what the body must have for it, or ["any"]
  build      building orders, the same ones that edits and taps use (see revise.py)
A body also says how it stands, moves and senses, and what it has (which regions and features).

No name of an entry appears in code. A new entry works without a new line of code: tests/test_library.py proves it.
"""
from __future__ import annotations

import hashlib
import json
import re
from functools import lru_cache
from pathlib import Path

FOLDER = Path(__file__).resolve().parents[1] / "library"
OWN, WITHOUT = "own", "without"                       # the part this body has by nature, and no part at all: offered next to the entries


@lru_cache(maxsize=4)
def load(folder: Path = FOLDER) -> dict[str, dict[str, dict]]:
    """{file: {id: entry}}, in the order of the files."""
    lib = {f.stem: {row["id"]: row for row in json.loads(f.read_text("utf-8"))} for f in sorted(folder.glob("*.json"))}
    if "things" in lib and "living" in lib: lib["bodies"].update({b["id"]: b for life in lib["living"].values() for t in lib["things"].values() for b in [living(t, life)]})
    return lib


def living(thing: dict, life: dict) -> dict:
    """The body of a thing that came to life: its own shape with a face, arms and legs (library/living.json). Offered whatever way of standing was chosen."""
    if "machine" in thing: life = {**life, "looks": thing["life"], "has": ["window"], "own": {}}          # its parts are chosen from library/machines.json
    own = {**life["own"], **thing.get("own", {})}; return {**life, "own": own, "id": f"{life['id']}_{thing['id']}", "thing": thing["id"], "looks": f"{thing['looks']}, {life['looks']}", "build": [*life["build"], {"do": "thing", "value": thing["id"]}, *thing.get("given", [])]}


def version(folder: Path = FOLDER) -> str:
    """Changes with every change of the data: the same answers and the same version give the same creature."""
    return hashlib.sha256(b"".join(f.read_bytes() for f in sorted(folder.rglob("*.json")))).hexdigest()[:12]


def regions(body: dict | None = None, lib: dict | None = None) -> dict[str, dict]:
    """The regions a body can have something on. Without a body: all of them."""
    lib = lib or load(); return {k: r for k, r in lib["regions"].items() if body is None or k in body["has"]}


def attachable(region: str, body: dict | None = None, lib: dict | None = None) -> dict[str, dict]:
    """The entries of a region that can sit on this body. This is where impossible options go away, before Jev chooses."""
    lib = lib or load(); rows = lib[lib["regions"][region]["file"]]
    return {k: e for k, e in rows.items() if body is None or all(x == "any" or x in body["has"] for x in e["attaches"])}


def jobs(region: str, body: dict | None = None, lib: dict | None = None) -> dict[str, str]:
    """Every job some attachable shape of this region can do. The key is the text itself, so the same job in two entries is one option."""
    return {job: job[0].upper() + job[1:] for e in attachable(region, body, lib).values() for job in e["good_for"]}


def shapes(region: str, body: dict | None = None, lib: dict | None = None) -> dict[str, str]:
    """What Jev reads when it chooses a shape: the body's own part first, then the entries, then none where that is possible."""
    lib = lib or load(); own = ((body or {}).get("own") or {}).get(region); spare = lib["regions"][region].get("without")
    return {**({OWN: own} if own else {}), **{k: e["looks"] for k, e in attachable(region, body, lib).items()}, **({WITHOUT: spare} if spare else {})}


def texts(file: str, field: str = "looks", lib: dict | None = None) -> dict[str, str]:
    """The options of a plain list: essence, colours, voices, dances, habitats."""
    return {k: e[field] for k, e in (lib or load())[file].items()}


def ways(field: str, lib: dict | None = None) -> dict[str, str]:
    """How bodies stand, move or sense: every different text the bodies give."""
    return {t: t for e in (lib or load())["bodies"].values() for t in e[field]}


def bodies(stands: set[str] | None = None, lib: dict | None = None) -> dict[str, str]:
    """The bodies that can hold themselves up in one of these ways."""
    return {k: e["looks"] for k, e in (lib or load())["bodies"].items() if not stands or e.get("thing") or stands & set(e["stands"])}


def problems(lib: dict | None = None) -> list[str]:
    """What is wrong with the data, in sentences: for the tests, and for whoever adds an entry."""
    lib = lib or load(); out = []; has = {x for b in lib["bodies"].values() for x in b["has"]} | set(lib["regions"]); parts = {r["file"] for r in lib["regions"].values()}
    for file, rows in lib.items():
        for k, e in rows.items():
            at = f"{file}/{k}"
            if not str(e.get("looks") or "").strip(): out.append(f"{at} does not say what it looks like")
            if file in parts:
                for field in ("good_for", "suggests", "attaches"):
                    if not isinstance(e.get(field), list) or not e[field]: out.append(f"{at} has no {field}")
                out += [f"{at} attaches to {x}, which no body has" for x in e.get("attaches") or [] if x != "any" and x not in has]
            if file == "bodies":
                for field in ("stands", "moves", "senses", "has"):
                    if not e.get(field): out.append(f"{at} has no {field}")
                out += [f"{at} has {x}, which is not a region" for x in e.get("own") or {} if x not in lib["regions"]]
            if (file in parts or file == "bodies") and not isinstance(e.get("build"), list): out.append(f"{at} cannot be built")
        said = [e.get("looks") for e in rows.values()]; out += [f"{file}: two entries look the same: {t}" for t in dict.fromkeys(said) if said.count(t) > 1]
    return out


@lru_cache(maxsize=1)
def vocabulary() -> frozenset:
    """Every word that is the name of something here: what a sentence names with one of these can be made. Of things and garments every word counts, also
    those that describe them, and of a part all its names: "horns or antlers". Elsewhere a word inside a longer id does not: a head like a wide hammer is no hammer, and a tail like a fan no fan."""
    whole = "worn garments parts colours".split(); skip = {"names", "habitats", "dances", "tempers", "stand_ins", "things"}          # a creature can be a guitar, and still nobody can hold one
    return frozenset(w for file, rows in load().items() if file not in skip for k, e in rows.items() if isinstance(e, dict)
                     for w in re.findall(r"[a-z]+", " ".join([k if file in whole or "_" not in k else "", e.get("name") or "", e.get("looks") or "" if file == "garments" else " ".join(w for w in re.split(", | or ", e["looks"]) if " " not in w) if file == "parts" else ""]).lower()))
