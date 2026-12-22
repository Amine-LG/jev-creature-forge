"""Forge creatures from the command line with remembered Jev answers, without a server or a browser.

  .venv/bin/python tools/test/forge.py OUT_DIR name "a bear with antlers" "make it red" "give it wings"     one creature, then edits in a chain
  .venv/bin/python tools/test/forge.py OUT_DIR --list prompts.json                                           [{"name", "prompt", "edits": [...]}, ...]
Writes OUT_DIR/name.json and name-1.json, name-2.json ... {prompt, instruction, genome, decisions, phenotype, note, changes}. Feed them to shot.mjs.
"""
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2])); sys.path.insert(0, str(Path(__file__).resolve().parent))
import jev_cache

jev_cache.install()
from backend.edits import edit
from backend.forge import generate


async def last(stream):
    done = None
    async for e in stream:
        if e.get("type") in {"done", "rejected", "error"}: done = e
    return done or {"type": "error", "message": "no result"}


async def make(out: Path, name: str, prompt: str, edits: list[str]) -> None:
    keep = lambda e, more: {"prompt": prompt, **more, **{k: e.get(k) for k in ("type", "genome", "decisions", "phenotype", "note", "changes", "message")}}
    try: e = await last(generate(prompt))
    except Exception as x: e = {"type": "error", "message": f"{type(x).__name__}: {x}"}
    (out / f"{name}.json").write_text(json.dumps(keep(e, {}))); print(name, e["type"], e.get("note") or e.get("message") or "")
    for i, words in enumerate(edits, 1):
        if not e.get("genome"): return
        try: n = await last(edit(prompt, words, e["genome"], e["decisions"]))
        except Exception as x: n = {"type": "error", "message": f"{type(x).__name__}: {x}"}
        if n["type"] == "done": e = n
        (out / f"{name}-{i}.json").write_text(json.dumps(keep(n if n.get("phenotype") else {**e, **n}, {"instruction": words}))); print(f"{name}-{i}", n["type"], "|", words, "|", [c["text"] for c in n.get("changes") or []], n.get("note") or n.get("message") or "")


async def main() -> None:
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    jobs = json.loads(Path(sys.argv[3]).read_text()) if sys.argv[2] == "--list" else [{"name": sys.argv[2], "prompt": sys.argv[3], "edits": sys.argv[4:]}]
    for j in jobs: await make(out, j["name"], j["prompt"], j.get("edits") or [])
    print("Jev:", jev_cache.asked)


if __name__ == "__main__": asyncio.run(main())
