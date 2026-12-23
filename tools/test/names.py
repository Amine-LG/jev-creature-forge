"""Hidden knowledge: finds animal names in the code, outside the data files, the tests and what is not ours.

  python3 tools/test/names.py              the numbers, by what each name does there
  python3 tools/test/names.py --list       every line
  python3 tools/test/names.py --list rule table     only these kinds
  python3 tools/test/names.py --root ../play --json out.json

What a name can be:
  rule      code decides with it: a comparison, a lookup, a value a function picks
  piece     a piece of geometry is called so ("head_owl", "hind_feline"): a name of a shape, wherever it stands
  table     an entry of a table that stands in the code
  file      the name of a file, or the path of one
  wording   part of a text that people or Jev read
  name      a function, a variable or a key is called so
  comment   a comment or a docstring

A line that has to stay is explained in tools/test/names.json: {"path or *": {"word, @kind, ~piece of the line, or *": "why"}}. Explained lines are counted apart.
The words come from backend/species.json (ids, names, the last word of a name), plus general names, animal groups and beings of legend.
"""
from __future__ import annotations

import argparse
import ast
import io
import json
import re
import sys
import tokenize
from collections import Counter, defaultdict
from pathlib import Path

KINDS = ("rule", "table", "piece", "file", "wording", "name", "comment")
PIECE = re.compile(r"^[\"'`]?(head|trunk|barrel|leg|hind|fore|arm|tail|wing|foot|neck)_[a-z_]+[\"'`]?$")
GENERAL = """cat dog wolf bear lion tiger elephant mammoth rhino hippo horse pony donkey mule zebra cow bull ox buffalo bison ram lamb sheep goat deer stag doe elk moose antelope gazelle camel giraffe
 mouse rat hamster hare rabbit bunny squirrel mole hedgehog bat fox jackal hyena monkey ape gorilla chimp lemur whale dolphin porpoise orca seal walrus otter beaver shark ray fish salmon trout carp koi eel seahorse
 snake serpent viper python cobra lizard gecko iguana chameleon crocodile alligator dinosaur trex raptor turtle tortoise frog toad newt salamander axolotl bird eagle hawk falcon owl raven crow parrot macaw toucan duck goose swan heron crane
 flamingo stork ostrich penguin pigeon dove peacock peafowl rooster hen chicken turkey hummingbird vulture insect spider tarantula scorpion crab lobster shrimp beetle ladybug bee wasp hornet ant fly moth butterfly dragonfly mantis cricket grasshopper caterpillar
 worm snail slug octopus squid jellyfish starfish urchin clam puppy kitten cub foal calf""".split()
LEGEND = "dragon unicorn griffin gryphon centaur mermaid merman phoenix minotaur kraken pegasus sphinx hydra chimera yeti werewolf jackalope faun satyr harpy medusa naga golem".split()
GROUPS = """canine canid feline felid ursine equine bovine ungulate cetacean avian ratite raptorial primate simian ape hominid amphibian reptile reptilian squamate crocodilian insectoid arachnid crustacean cephalopod gastropod marsupial
 rodent mustelid proboscidean mammal tailed_primate small_mammal jelly""".split()
# These words also mean something else in code and plain English: they count only where the text around them makes them an animal.
DOUBLE = {"fly": r"\b(a|the|house|and) fly\b(?! (over|up|away))|[\"']fly[\"']\s*[,}\]:]\s*[\"']?(ant|bee|dragonfly)", "bear": r"\b(a|the|brown|polar|sun|sloth|moss|teddy) bear\b|[\"'][a-z_]*bear[\"']|_bear\b|\bbear's", "seal": r"\b(a|the|harbour|and) seal\b(?!ed|s? the)|_seal\b|[\"']seal[\"']",
          "ray": r"\b(manta|sting|a) ray\b(?! (from|of|hit|cast))|manta_ray", "crane": r"\ba crane\b", "mole": r"\ba mole\b", "cricket": r"\ba cricket\b", "devil": r"tasmanian", "python": r"\ba python\b", "ram": r"\ba ram\b|ram's|[\"']ram[\"']", "bull": r"\ba bull\b|bull's|[\"']bull[\"']",
          "ass": r"wild[_ ]ass", "calf": r"\ba calf\b|calves\b.*cow", "slug": r"\ba slug\b", "doe": r"\ba doe\b", "bat": r"\bbats?\b", "jelly": r"[\"']jelly[\"']", "duck": r"\bducks?\b", "dove": r"\ba dove\b", "swift": r"$^", "ant": r"\bants?\b", "hen": r"\bhens?\b", "carp": r"\bcarps?\b",
          "crow": r"\bcrows?\b", "mule": r"\bmules?\b", "clam": r"\bclams?\b", "koi": r"\bkoi\b", "cub": r"\bcubs?\b", "foal": r"\bfoals?\b", "raptor": r"\braptors?\b", "eater": r"$^", "elk": r"\belks?\b", "ox": r"\ba?n? ?ox\b", "worm": r"\bworms?\b"}
IRREGULAR = {"wolves": "wolf", "mice": "mouse", "geese": "goose", "oxen": "ox", "calves": "calf", "flies": "fly", "butterflies": "butterfly", "dragonflies": "dragonfly", "ponies": "pony", "bunnies": "bunny", "puppies": "puppy", "octopuses": "octopus", "octopi": "octopus", "foxes": "fox", "finches": "finch", "platypuses": "platypus", "walruses": "walrus"}
NOT_ALONE = {"devil", "eater", "seal"}


def words(root: Path) -> dict[str, str]:
    """{word: kind of word}. Several words of one name are joined with _ as in an id."""
    out = {w: "animal" for w in GENERAL} | {w: "legend" for w in LEGEND} | {w: "group" for w in GROUPS}
    for key, row in json.loads((root / "backend/species.json").read_text("utf-8")).items():
        name = re.sub(r"[^a-z ]", "", row["name"].lower().replace("-", " ").replace("'s", "s")).split()
        out[key] = "animal"; out["_".join(name)] = "animal"; out[name[-1]] = "animal"
    return out


def pieces(text: str) -> list[str]:
    """The single words of a text or an identifier: camelCase and snake_case come apart, plurals become singular."""
    out = []
    for w in re.findall(r"[A-Z]?[a-z]+|[A-Z]+(?![a-z])", text):
        w = w.lower(); out.append(IRREGULAR.get(w) or w)
    return out


def found(text: str, known: dict[str, str], line: str) -> list[str]:
    """The animals named in a text. The longest name wins, so `grey_wolf` is one name and not also a wolf."""
    ps = pieces(text); out = []; i = 0
    while i < len(ps):
        for n in (4, 3, 2, 1):
            w = "_".join(ps[i:i + n])
            if i + n > len(ps): continue
            hit = w if w in known else w[:-1] if w.endswith("s") and w[:-1] in known else w[:-2] if w.endswith("es") and w[:-2] in known else None
            if hit and (hit not in DOUBLE or re.search(DOUBLE[hit], line, re.I)): out.append(hit); i += n - 1; break
        i += 1
    return out


# --- Python ---------------------------------------------------------------------------------------------------------

def python(source: str):
    """(line, kind, text) of every comment, string and name."""
    for t in tokenize.generate_tokens(io.StringIO(source).readline):
        if t.type == tokenize.COMMENT: yield t.start[0], "comment", t.string
    tree = ast.parse(source); up = {c: p for p in ast.walk(tree) for c in ast.iter_child_nodes(p)}
    docs = {id(n.body[0].value) for n in ast.walk(tree) if isinstance(n, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) and n.body and isinstance(n.body[0], ast.Expr) and isinstance(n.body[0].value, ast.Constant)}
    for n in ast.walk(tree):
        if isinstance(n, ast.Constant) and isinstance(n.value, str):
            if id(n) in docs:
                for i, part in enumerate(n.value.splitlines()): yield n.lineno + i, "comment", part
            else: yield n.lineno, ("wording" if " " in n.value.strip() else role(n, up)), n.value
        elif isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store): yield n.lineno, "name", n.id
        elif isinstance(n, (ast.FunctionDef, ast.ClassDef)): yield n.lineno, "name", n.name
        elif isinstance(n, ast.arg): yield n.lineno, "name", n.arg
        elif isinstance(n, ast.keyword) and n.arg: yield n.value.lineno, ("table" if module_level(n, up) else "rule"), n.arg


def module_level(n, up) -> bool:
    while n in up:
        n = up[n]
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)): return False
    return True


def role(n, up) -> str:
    """A single word in quotes: an entry of a table, or something the code decides with."""
    p, inside = up.get(n), n
    while p is not None and not isinstance(p, ast.stmt):
        if isinstance(p, ast.Compare) or isinstance(p, ast.Subscript) and p.slice is inside: return "rule"
        inside, p = p, up.get(p)
    return "table" if module_level(n, up) else "rule"


# --- JavaScript -----------------------------------------------------------------------------------------------------

JS = re.compile(r"""(?P<comment>//[^\n]*|/\*.*?\*/)|(?P<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(?P<regex>(?<=[=(,:&|?!{};])\s*/(?![/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+/[a-z]*)|(?P<word>[A-Za-z_$][\w$]*)""", re.S)
DECIDES = re.compile(r"(===?|!==?|\bcase|includes\(|has\(|\bin|\.get\(|\[)\s*$")
DECLARES = re.compile(r"\b(const|let|var|function|class)\s+$|[,{(]\s*$")


def javascript(source: str):
    depth = lambda at: source.count("{", 0, at) - source.count("}", 0, at); seen = {}
    for m in JS.finditer(source):
        kind, text, at = m.lastgroup, m.group(), m.start(); line = source.count("\n", 0, at) + 1; before, after = source[max(0, at - 40):at], source[m.end():m.end() + 12]
        if kind == "comment":
            for i, part in enumerate(text.splitlines()): yield line + i, "comment", part
        elif kind == "regex": yield line, "rule", text
        elif kind == "string":
            for i, part in enumerate(text.splitlines()):
                if re.search(r"(from|import)\s*\(?\s*$", before) or re.search(r"\.(js|glb|json|webp|jpg|png|bin)\b", part): yield line + i, "file", part
                elif " " in text.strip("\"'` "): yield line + i, "wording", part
                elif DECIDES.search(before) or re.match(r"\s*(===?|!==?|\])", after): yield line + i, "rule", part
                else: yield line + i, "table", part
        elif re.match(r"\s*:(?!:)", after) and re.search(r"[,{]\s*$", before): yield line, "table", text
        elif before.endswith(".") : yield line, "rule", text
        elif text not in seen and DECLARES.search(before): seen[text] = 1; yield line, "name", text


# --- the search -----------------------------------------------------------------------------------------------------

def files(root: Path):
    yield from sorted((root / "backend").rglob("*.py"))
    skip = {"vendor", "gallery", "examples", "assets3d", "parts-data", "mock"}
    yield from (f for f in sorted((root / "static").rglob("*.js")) if not skip & set(f.relative_to(root).parts))


def search(root: Path) -> list[dict]:
    known, out = words(root), []; why = root / "tools/test/names.json"; why = json.loads(why.read_text("utf-8")) if why.exists() else {}
    for f in files(root):
        path = str(f.relative_to(root)); source = f.read_text("utf-8"); lines = source.split("\n"); said = set()
        for w in found(f.stem, known, f.stem): out.append({"path": path, "line": 0, "kind": "file", "word": w, "of": known[w], "text": path})
        for line, kind, text in (python if f.suffix == ".py" else javascript)(source):
            if kind in {"rule", "table"} and PIECE.match(text): kind = "piece"
            for w in found(text, known, text if kind in {"comment", "wording"} else lines[line - 1]):
                if (line, kind, w) in said: continue
                said.add((line, kind, w)); out.append({"path": path, "line": line, "kind": kind, "word": w, "of": known[w], "text": lines[line - 1].strip()})
    for h in out:
        for reasons in (why.get(h["path"]) or {}, why.get("*") or {}):
            h["why"] = h.get("why") or next((v for k, v in reasons.items() if k[:1] == "~" and k[1:] in h["text"]), None) or reasons.get(h["word"]) or reasons.get("@" + h["kind"]) or reasons.get("*")
    return out


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2]); p.add_argument("--list", nargs="*"); p.add_argument("--json", type=Path); p.add_argument("--wide", type=int, default=150)
    a = p.parse_args(); hits = search(a.root.resolve()); open_ = [h for h in hits if not h["why"]]
    if a.json: a.json.write_text(json.dumps(hits, indent=1, ensure_ascii=False), "utf-8")
    if a.list is not None:
        for kind in a.list or KINDS:
            rows = defaultdict(list)
            for h in open_:
                if h["kind"] == kind: rows[(h["path"], h["line"], h["text"])].append(h["word"])
            print(f"\n{kind}: {len(rows)} lines")
            for (path, line, text), ws in rows.items(): print(f"  {path}:{line}  [{', '.join(dict.fromkeys(ws))}]  {text[:a.wide]}")
    by = defaultdict(Counter)
    for h in open_: by[h["path"]][h["kind"]] += 1
    print(f"\n{'':42}" + "".join(f"{k:>9}" for k in KINDS) + "      all")
    for path, c in sorted(by.items(), key=lambda x: -sum(x[1].values())): print(f"{path:42}" + "".join(f"{c[k] or '':>9}" for k in KINDS) + f"{sum(c.values()):>9}")
    total = Counter(h["kind"] for h in open_); print(f"{'all':42}" + "".join(f"{total[k]:>9}" for k in KINDS) + f"{len(open_):>9}")
    kinds = Counter(h["of"] for h in open_); print(f"\n{len(open_)} names on {len({(h['path'], h['line']) for h in open_})} lines in {len(by)} of {len(list(files(a.root)))} files: {kinds['animal']} of animals, {kinds['group']} of animal groups, {kinds['legend']} of beings of legend. Explained: {len(hits) - len(open_)}.")
    print(f"Code decides with a name: {total['rule'] + total['table']} (rule and table)")
    return 1 if open_ else 0


if __name__ == "__main__": sys.exit(main())
