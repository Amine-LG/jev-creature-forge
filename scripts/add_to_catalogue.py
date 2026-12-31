"""Puts saved creatures into the ready-made catalogue, static/gallery. Asks Jev nothing. See scripts/add-to-catalogue.

Every file is checked first: only known fields are read, the server's own rules check the genome, and the creature is worked out again.
What is written is frozen: the words, every edit, Jev's answers, the genome, the finished design, the name, the cost where one is known, and
the version of the app. The page opens a ready-made creature from that and works nothing out again. scripts/freeze-catalogue draws the pictures.
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
FORMATS, KEYS = {"creature-forge-catalogue", "jev-creature-forge"}, re.compile(r"^(api[_-]?key|authorization|secret|token|password)$", re.I)
KINDS = {b"\xff\xd8\xff": "jpg", b"\x89PNG": "png", b"RIFF": "webp"}


SHELVES = ("Stars of the Film", "Terrible Employees", "Very Big Egos", "Assembly Errors", "Suspicious Characters", "Having a Rough Day", "Dressed for the Occasion", "Please Do Not Drop", "Definitely Not Robots")


class Refused(Exception):
    """One plain sentence about what is wrong with the file."""


def has_key(value) -> bool:
    if isinstance(value, dict): return any(KEYS.match(str(k)) and isinstance(v, str) and len(v) > 11 or has_key(v) for k, v in value.items())
    return isinstance(value, list) and any(map(has_key, value))


def facts(line) -> dict | None:
    """The one line of facts: which model, how many calls, how long, what it cost."""
    if not isinstance(line, dict):
        return None
    return {"model": line["model"][:60] if isinstance(line.get("model"), str) else ""} | {k: line[k] if isinstance(line.get(k), (int, float)) else None for k in ("calls", "ms", "cost")}


def branches(tree) -> list[dict]:
    """Jev's questions and answers, only their known fields: rows as in ARCHITECTURE.md, and the older items."""
    words = lambda v, n: v[:n] if isinstance(v, str) else ""
    number = lambda v: v if isinstance(v, (int, float)) and not isinstance(v, bool) else None
    key = lambda v: str(v)[:200] if isinstance(v, (str, int, float)) else ""

    def option(o):
        return o[:300] if isinstance(o, str) else {"key": key(o.get("key")), "text": words(o.get("text"), 300), "p": number(o.get("p"))}

    def item(i: dict) -> dict:
        row = {"id": words(i.get("id"), 60), "ask": words(i.get("ask"), 400), "options": [option(o) for o in i.get("options") or [] if isinstance(o, (str, dict))][:250],
               "source": i.get("source") if i.get("source") in {"jev", "words", "tap", "code"} else "code"}
        if "winner" in i:
            rule = i.get("rule") if isinstance(i.get("rule"), dict) else None
            if rule:
                row["rule"] = {"name": words(rule.get("name"), 40), "says": words(rule.get("says"), 300), "was": key(rule.get("was")) or None, "became": key(rule.get("became")) or None}
            return row | {"level": number(i.get("level")), "region": words(i.get("region"), 40) or None, "winner": key(i["winner"]), "second": key(i.get("second")) or None,
                          "state": i.get("state") if i.get("state") in {"clear", "close", "flat"} else "clear", "did": words(i.get("did"), 400), "part": words(i.get("part"), 40) or None}
        return row | {"more": number(i.get("more")) or 0, "value": words(i.get("value"), 200), "sure": number(i.get("sure")), "second": words(i.get("second"), 200) or None}

    levels = [s for s in tree if isinstance(s, dict)][:12] if isinstance(tree, list) else []
    return [{"level": number(s.get("level")), "stage": words(s.get("stage"), 40), "title": words(s.get("title"), 80),
             "items": [item(i) for i in s.get("items") or [] if isinstance(i, dict)][:150]} for s in levels]


def changed(c) -> dict | None:
    """The edit it was given last: your words, what Jev was asked, and what it changed."""
    if not isinstance(c, dict) or not isinstance(c.get("words"), str): return None
    told = [{"part": str(x.get("part") or "")[:40], "text": str(x["text"])[:300]} for x in c.get("changes") or [] if isinstance(x, dict) and x.get("text")][:60]
    rows = branches([{"items": c.get("rows") or []}])[0]["items"]
    return {"words": c["words"][:1000], "rows": rows, "changes": told, "stayed": [str(p)[:40] for p in c.get("stayed") or []][:40], "note": str(c.get("note") or "")[:600]}


def read(path: Path) -> dict:
    try:
        if path.stat().st_size > 10_000_000: raise Refused("The file is too large for one creature.")
        data = json.loads(path.read_text("utf-8"))
    except (OSError, ValueError): raise Refused("The file cannot be read as a saved creature.") from None
    if not isinstance(data, dict) or data.get("format") not in FORMATS: raise Refused("This is not a file from \"Save for the catalogue\".")
    if has_key(data): raise Refused("The file seems to contain a key, so it was not added.")
    prompt, name = data.get("prompt"), data.get("name") or ""
    if not isinstance(prompt, str) or not 2 <= len(prompt.strip()) <= 1000 or not isinstance(name, str) or len(name) > 120: raise Refused("The creature has no usable prompt or name.")
    landed = [{"text": str(x["text"])[:300], "sure": x.get("sure")} for x in data.get("landed") or [] if isinstance(x, dict) and x.get("text") and isinstance(x.get("sure"), (int, float, type(None)))][:60]
    return {"prompt": prompt, "name": name, "genome": data.get("genome"), "decisions": data.get("decisions") or [], "landed": landed, "tree": branches(data.get("tree")), "facts": facts(data.get("facts")), "change": changed(data.get("change")), "picture": data.get("picture") or ""}


def built(row: dict) -> dict:
    """The creature as the server makes it. Refuses what the server would refuse."""
    from pydantic import ValidationError
    from backend.about import VERSION
    from backend.app import PhenotypeRequest
    from backend.migrations import migrate_genome
    from backend.phenotype import alternatives, build
    from backend.told import explain
    try: request = PhenotypeRequest(genome=row["genome"], history=row["decisions"])
    except ValidationError as error: raise Refused(f"The creature does not fit this version of the app ({error.errors()[0]['msg']}).") from None
    genome, _ = migrate_genome(request.genome); ph = build(genome, request.history)
    return {**row, "genome": genome, "name": row["name"] or ph.get("name") or row["prompt"][:60], "phenotype": ph, "alternatives": alternatives(genome, request.history), "explain": explain(genome, request.history, ph, build), "version": VERSION}


def picture(row: dict) -> tuple[bytes, str]:
    """The picture the app made, or a new one drawn here when the file has none."""
    if m := re.fullmatch(r"data:image/(?:webp|jpeg|png);base64,([A-Za-z0-9+/]+=*)", row["picture"] if isinstance(row["picture"], str) else ""):
        raw = base64.b64decode(m[1]); kind = next((k for head, k in KINDS.items() if raw.startswith(head)), None)
        if kind and len(raw) < 100_000: return raw, kind
    if not shutil.which("node") or not (ROOT / "node_modules/sharp").exists(): raise Refused("The file has no picture. Save the creature again with \"Save for the catalogue\".")
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "creature.json"; source.write_text(json.dumps(row["phenotype"]), "utf-8"); code = "import { readFileSync, writeFileSync } from 'fs'; import sharp from 'sharp'; const { modelOf, view } = await import(process.argv[1]); const m = await modelOf(JSON.parse(readFileSync(process.argv[2]))); writeFileSync(process.argv[3], await sharp(view(m, { res: 240 }), { raw: { width: 240, height: 240, channels: 3 } }).webp({ quality: 82 }).toBuffer());"
        done = subprocess.run(["node", "--input-type=module", "-e", code, (ROOT / "tools/test/shot.mjs").as_uri(), str(source), str(Path(folder) / "small.webp")], cwd=ROOT, capture_output=True, text=True, timeout=120)
        if done.returncode: raise Refused(f"The picture could not be drawn: {done.stderr.strip().splitlines()[-1] if done.stderr.strip() else 'node stopped'}")
        return (Path(folder) / "small.webp").read_bytes(), "webp"


def write(gallery: Path, rows: list[dict]) -> None: (gallery / "index.json").write_text("[\n" + ",\n".join(" " + json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n", "utf-8")


def entry_of(slug: str, row: dict, picture: str, shelf: str) -> dict:
    """The line of the index: all that the page needs before a creature is opened."""
    return {"id": f"ready-{slug}", "file": f"{slug}.json", "shelf": shelf, "prompt": row["prompt"], **({"edits": [row["change"]["words"]]} if row.get("change") else {}), "name": row["name"], "picture": f"/static/gallery/{picture}"}


def keep(gallery: Path, entry: dict, row: dict) -> None:
    """One creature, frozen."""
    fields = ("prompt", "name", "version", "genome", "decisions", "phenotype", "alternatives", "explain", "landed", "tree", "change", "facts")
    (gallery / entry["file"]).write_text(json.dumps({"id": entry["id"], **{k: row.get(k) for k in fields}}, ensure_ascii=False, separators=(",", ":")), "utf-8")


def add(path: Path, gallery: Path, shelf: str = "") -> str:
    row = built(read(path)); raw, kind = picture(row); rows = json.loads((gallery / "index.json").read_text("utf-8")); base = re.sub(r"[^a-z0-9]+", "-", row["name"].lower()).strip("-")[:40] or "creature"
    old = next((r for r in rows if r["prompt"] == row["prompt"] and r["name"] == row["name"]), None); slug, n = base, 2      # the same creature again takes the place of the one before
    if old: slug = old["file"].removesuffix(".json")
    else:
        while (gallery / f"{slug}.json").exists(): slug, n = f"{base}-{n}", n + 1
    entry = entry_of(slug, row, f"{slug}-small.{kind}", shelf or (old or {}).get("shelf") or SHELVES[0])
    (gallery / f"{slug}-small.{kind}").write_bytes(raw); keep(gallery, entry, row)
    write(gallery, [entry if r is old else r for r in rows] if old else [*rows, entry]); return f"{'Replaced' if old else 'Added'}: {row['name']} (\"{row['prompt'][:70]}\"). {len(rows) + (not old)} creatures are in the catalogue."


def freeze(gallery: Path) -> int:
    """Works every creature out again from its own genome and answers, after the code that builds them has changed. Words, answers, name and cost stay."""
    rows = json.loads((gallery / "index.json").read_text("utf-8")); n = 0
    for entry in rows:
        path = gallery / entry["file"]; was = json.loads(path.read_text("utf-8")); row = built(was); n += row["phenotype"] != was["phenotype"]
        keep(gallery, entry, row)
    return n


def remove(name: str, gallery: Path) -> str:
    rows = json.loads((gallery / "index.json").read_text("utf-8")); gone = [r for r in rows if name.lower() in {r["name"].lower(), r["file"].removesuffix(".json").lower(), r["id"].lower()}]
    if not gone: raise Refused(f"No creature called \"{name}\" is in the catalogue. Use --list to see the names.")
    write(gallery, [r for r in rows if r not in gone]); return f"Taken out: {gone[0]['name']}. Its files stay in {gallery.name}, so you can put it back. {len(rows) - len(gone)} creatures are left."


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="add-to-catalogue", description="Adds creatures saved with \"Save for the catalogue\" to the ready-made ones."); p.add_argument("files", nargs="*"); p.add_argument("--list", action="store_true"); p.add_argument("--freeze", action="store_true", help="work every design out again; scripts/freeze-catalogue also draws the pictures"); p.add_argument("--remove", metavar="NAME"); p.add_argument("--shelf", choices=SHELVES, default="", help="the shelf it stands on"); p.add_argument("--from", dest="here", default=".", help=argparse.SUPPRESS); p.add_argument("--gallery", type=Path, default=ROOT / "static/gallery", help=argparse.SUPPRESS)
    a = p.parse_args(argv); bad = 0
    if a.list: print("\n".join(f"{r['name']}: {r['prompt']} ({r.get('shelf') or SHELVES[0]})" for r in json.loads((a.gallery / "index.json").read_text("utf-8")))); return 0
    if a.freeze: print(f"{freeze(a.gallery)} designs are new, the others are as they were."); return 0
    if not a.files and not a.remove: p.print_help(); return 2
    try:
        if a.remove: print(remove(a.remove, a.gallery))
    except Refused as error: print(error, file=sys.stderr); return 1
    for f in a.files:
        try: print(add(Path(a.here) / f, a.gallery, a.shelf))
        except Refused as error: print(f"{f}: {error}", file=sys.stderr); bad = 1
    return bad


if __name__ == "__main__": sys.exit(main())
