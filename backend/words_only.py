"""What code can do alone with the words: the left creature of "Why Jev?". For the comparison only; no creature is made from it.

It finds the exact names of animals, colours, materials, sizes, numbers and parts in the order they stand, with "with",
"without", "crossed with" and "the head of a", and turns them into the same kind of answers Jev gives. The same code then
builds both creatures. A question that no word answers gets a plain default. Forge and edits never import this module.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from . import library as L, questions as Q
from .crosses import wings
from .defaults import creature, judged
from .species import library as species

WORDS = json.loads(Path(__file__).with_name("words_only.json").read_text("utf-8"))
LOOKS = ("colour", "skin", "growth", "pattern", "size", "weight")          # what can stand before a part, or before the whole


def forms(word: str) -> list[str]:
    """The word, and what it may be the plural of."""
    cut = [word[:-3] + "y"] if word.endswith("ies") else []
    cut += [word[:-3] + "f"] if word.endswith("ves") else []
    cut += [word[:-2]] if re.search(r"(s|x|z|ch|sh|o)es$", word) else []          # "foxes", never "hates"
    return [word, *cut, *([word[:-1]] if word.endswith("s") else [])]


def names(lib: dict) -> dict[tuple[str, ...], str]:
    """{words of a name: animal}: every name the library has for an animal, the everyday ones, and words for people."""
    out: dict[tuple[str, ...], str] = {}
    members = [m for g in lib["groups"].values() for m in g["members"]]
    called = {word: k for g in lib["groups"].values() for k, word in (g.get("called") or {}).items()}
    full = {name.lower(): k for k in members for name in (Q.label(k), k.replace("_", " "), species().get(k, {}).get("name") or k)}
    people = {word: k for k, words in WORDS["animals"].items() for word in words}
    for name, animal in {**full, **called, **people}.items():
        out[tuple(re.findall(r"[a-z]+", name.replace("'s", "")))] = animal
    return out


def vocabulary(lib: dict) -> dict[str, dict]:
    """{kind of word: {word: what it means}}: the names of the library's own colours, skins and growths, and the synonyms."""
    own = {kind: {k.replace("_", " "): k for k in lib[file]} for kind, file in (("colour", "colours"), ("skin", "skins"), ("growth", "growths"))}
    own["skin"].pop("gold"); own["skin"].pop("shell"); own["growth"].pop("crystals")     # "gold" is a colour, "shell" a part, "crystal" a material
    return {kind: {**own.get(kind, {}), **WORDS[kind]} for kind in LOOKS}


class Reading:
    """One sentence as code alone understands it."""

    def __init__(self, description: str, lib: dict | None = None):
        self.lib = lib or L.load()
        self.animals: list[str] = []            # in the order of the words, each once
        self.parts: dict[str, dict] = {}        # part: {"said": yes or no, and what stands with it}
        self.owner: dict[str, str] = {}         # part: the animal it was named after
        self.whole: dict[str, list] = {}        # what stands with no part: {"colour": [first, second], ...}
        self.other: dict[str, str] = {}         # moves, temper, habitat ...: the first word that says it
        self.kinds: dict[str, str] = {}         # region: the shape a word names, as in "antlers"
        self.numbers: dict[int, str] = {}       # which number of the sentence: the part it counts
        self.many: set[str] = set()
        self.half = False
        text = description.lower().replace("’", "'"); lib = self.lib["worn"]
        # What it wears or holds, by the name of the thing. The longest name counts: "bow tie" is no "tie".
        called = {**{str(row.get("name") or k).replace("_", " "): k for k, row in lib.items()}, **WORDS["worn"]}
        self.worn: list[str] = []
        for name in sorted(called, key=len, reverse=True):
            if re.search(rf"\b{re.escape(name)}\b", text):
                self.worn.append(called[name]); text = re.sub(rf"\b{re.escape(name)}\b", " ", text) if called[name] in lib else text
        self._read(text.replace("'s", " "))

    # --- reading -------------------------------------------------------------------------------------------------

    def _part(self, part: str, pending: dict, word: str) -> None:
        row = self.parts.setdefault(part, {"said": Q.YES})
        if pending.pop("not", None):
            row["said"] = Q.NO
        for kind in LOOKS:
            if found := pending.pop(kind, None):
                row[kind] = found[-1]
        if number := pending.pop("number", None):
            self.numbers[number] = part
        if pending.pop("many", None):
            self.many.add(part)
        for form in forms(word):
            if form in WORDS["kind"] and row["said"] == Q.YES:
                region, shape = WORDS["kind"][form]; self.kinds[region] = shape

    def _spill(self, pending: dict) -> None:
        """What stood with no part belongs to the whole creature."""
        for kind in LOOKS:
            self.whole.setdefault(kind, []).extend(pending.pop(kind, []))

    def _read(self, text: str) -> None:
        known, vocab = names(self.lib), vocabulary(self.lib)
        tokens = re.findall(r"\d+|[a-z]+", text)
        counted = {i: n for n, (word, _) in enumerate(Q.numbers(text), 1) for i, t in enumerate(tokens) if t == word}
        phrases = {k: WORDS[k] for k in ("stands", "moves", "temper", "age", "habitat", "purpose", "feeling")}
        for file, kind in (("purposes", "purpose"), ("feelings", "feeling"), ("tempers", "temper"), ("voices", "voice"), ("dances", "dance")):
            phrases[kind] = {**{k: k for k in self.lib[file] if k != "live"}, **phrases.get(kind, {})}
        pending: dict = {}
        last_part = None; last_animal = None          # (part, where its words end), (animal, where its name ends)
        owned: list[str] = []                          # parts that wait for "of a ..."
        i = 0
        while i < len(tokens):
            word = tokens[i]
            found = next(((n, a) for n in range(4, 0, -1) if i + n <= len(tokens)
                          for tail in forms(tokens[i + n - 1]) if (a := known.get((*tokens[i:i + n - 1], tail)))), None)
            if found and found[0] == 1 and word in WORDS["moves"] and not (i and tokens[i - 1] in ("a", "an", "the")):
                found = None                                   # "it flies" is no fly
            if found:
                size, animal = found
                if animal not in self.animals:
                    self.animals.append(animal)
                if owned and set(tokens[max(0, i - 3):i]) & {"of"}:
                    self.owner.update(dict.fromkeys(owned, animal))
                owned = []; pending.pop("not", None); self._spill(pending)
                last_animal = (animal, i + size); i += size
                continue
            phrase = next(((n, kind, table[" ".join(tokens[i:i + n])]) for n in (3, 2, 1) if i + n <= len(tokens)
                           for kind, table in phrases.items() if " ".join(tokens[i:i + n]) in table), None)
            if phrase:
                self.other.setdefault(phrase[1], phrase[2])
            part = next((WORDS["part"][f] for f in forms(word) if f in WORDS["part"]), None)
            looks = next(((kind, table[f]) for f in forms(word) for kind, table in vocab.items() if f in table), None)
            if word == "gold" and "of" in tokens[max(0, i - 2):i]:
                looks = ("skin", "gold")
            if word in WORDS["suffixed"]:                      # "goat headed", "six legged", "one eyed"
                part = WORDS["suffixed"][word]
                if last_animal and last_animal[1] == i:
                    self.owner[part] = last_animal[0]
                self._part(part, pending, word); last_part = (part, i + 1)
            elif word.endswith("less") and (bare := WORDS["part"].get(word[:-4])):
                self.parts[bare] = {"said": Q.NO}
            elif part and not (word == "back"):
                if last_animal and last_animal[1] == i:      # "owl head", "a goat's legs"
                    self.owner[part] = last_animal[0]
                self._part(part, pending, word); owned.append(part); last_part = (part, i + 1)
            elif looks:
                if word in WORDS["stones"]:                        # "jade" says a material and its colour
                    pending.setdefault("colour", []).append(WORDS["stones"][word])
                if last_part and set(tokens[last_part[1]:i]) & {"is", "are"}:          # "its tail is blue"
                    self.parts[last_part[0]][looks[0]] = looks[1]
                else:
                    pending.setdefault(looks[0], []).append(looks[1])
            elif i in counted:
                pending["number"] = counted[i]
            elif word in ("many", "lots", "countless", "hundred", "thousand"):
                pending["many"] = True
            elif word in WORDS["not"]:
                pending["not"] = True
            elif word == "half":
                self.half = True
            elif word in ("and", "a", "an", "the", "his", "her", "its", "with"):
                if word == "with":
                    self._spill(pending); owned = []
            elif word != "of" and owned and word not in ("is", "are"):
                owned = []
            i += 1
        self._spill(pending)
        only = self.animals[0] if len(self.animals) == 1 else None
        if only and {p for p, a in self.owner.items() if a == only} == {"wings"}:          # "a dragon with bat wings" is no bat
            self.kinds["back"] = WORDS["wings"][wings(only)]; self.animals, self.owner = [], {}
        self.parts = {p: row for p, row in self.parts.items() if p in self.lib["parts"]}
        if self.whole.get("colour") or self.whole.get("skin") or self.whole.get("growth"):
            self.parts.setdefault("coat", {"said": Q.YES})

    @property
    def coloured(self) -> bool:
        """Whether any word says what something looks like: a colour, a material or what grows on it."""
        kinds = ("colour", "skin", "growth", "pattern")
        return any(self.whole.get(k) for k in kinds) or any(k in row for row in self.parts.values() for k in kinds)

    @property
    def found(self) -> bool:
        """Whether any word of the sentence means something to code."""
        return bool(self.animals or self.parts or any(self.whole.values()) or self.other or self.numbers or self.worn)

    # --- answering ---------------------------------------------------------------------------------------------

    def _group(self, animal: str) -> str:
        return next(g for g, row in self.lib["groups"].items() if animal in row["members"])

    def _base(self) -> str | None:
        """The one animal that has everything the words do not name: the others only lend a part."""
        rest = [a for a in self.animals if a not in self.owner.values()]
        return rest[0] if len(self.animals) > 1 and len(rest) == 1 else None

    def _wish(self, key: str, row: dict):
        """The answer the words give to this question, or None."""
        head, _, rest = key.partition("_"); region = row["region"]; ordinal = {n: a for n, a in zip(Q.ANIMALS, self.animals)}
        first = lambda kind: (self.whole.get(kind) or [None])[0]
        about = self.parts.get(rest, {}); nth = int(rest) - 1 if rest.isdigit() else None
        if head == "worn" or key == "outfit":
            return next((w for w in self.worn if w in row["options"]), Q.NOTHING)
        if key == "kind":
            alone = Q.PERSON if self.animals and self.lib["groups"][self._group(self.animals[0])].get("wears") else Q.ANIMAL
            return Q.UNKNOWN if not self.animals else alone if len(self.animals) == 1 else Q.MIXTURE
        if key in {"tells", "riddle"}:
            return Q.NO
        if head == "group":
            return self._group(self.animals[nth]) if nth is not None and nth < len(self.animals) else Q.NONE
        if head == "animal":
            if rest.endswith("same"):
                return Q.YES
            return self.animals[nth] if nth is not None and nth < len(self.animals) else None
        if head == "speaks":
            return about.get("said", Q.UNSAID)
        if head == "number":
            part = self.numbers.get(nth + 1)
            return part if part and self.lib["parts"][part]["counted"] else Q.NONE
        if head == "count":
            return "more" if rest in self.many else Q.UNSAID
        if head in ("colour", "made", "size") and rest in self.lib["parts"]:
            if rest == "coat":
                said = {"colour": first("colour"), "made": first("skin") or first("growth"), "size": None}[head]
            else:
                said = about.get("colour") if head == "colour" else about.get("skin") or about.get("growth") if head == "made" else about.get("size")
            return ({"tiny": "small"}.get(said, said) if head == "size" else said) or Q.UNSAID
        if head == "whose":
            if Q.UNSAID not in row["options"]:          # in a mixture, whose part it is: the one it was named after, else the one that has the rest
                return self.owner.get(rest) or self._base()
            return next((n for n, a in ordinal.items() if a == self.owner.get(rest)), Q.UNSAID)
        if head == "kind":
            return self.kinds.get(rest, Q.UNSAID)
        if key == "rest":
            return next((n for n, a in ordinal.items() if a == self._base() and self.owner), Q.NONE)
        if key == "joined":
            return "swapped" if self.owner else "stacked" if self.half else "blended"
        if key == "stance":
            return self.other.get("stands", Q.UNSAID)
        if head == "lacks":
            return "none"
        if key == "usual_size":
            return {"tiny": "small"}.get(first("size"), first("size")) or Q.UNSAID
        if key == "usual_weight":
            return first("weight")[0] if first("weight") else Q.UNSAID
        if key == "habitat_fits":
            return Q.YES
        if key == "habitat":                            # code knows where a measured animal lives
            lives = species().get(self.animals[0], {}).get("ecology", {}).get("habitat") if self.animals else None
            lives = lives[0] if isinstance(lives, list) else lives
            return self.other.get("habitat") or WORDS["lives"].get(lives)
        if key == "size":
            return WORDS["whole_size"].get(first("size"))
        if key == "weight":
            return first("weight") and first("weight")[1]
        if key in ("colour", "second_colour"):
            colours = self.whole.get("colour") or []; at = 0 if key == "colour" else 1
            return colours[at] if len(colours) > at else None
        if key in ("skin", "growth", "pattern"):
            return first(key)
        if head == "job":                               # the job of the plain shape, so that this shape is offered; a part the words name is not taken away
            plain = self.lib[self.lib["regions"][region]["file"]].get(WORDS["plain"].get(f"shape_{region}")) or {}
            named = any(self.lib["parts"][p]["region"] == region and about["said"] == Q.YES for p, about in self.parts.items())
            return next((j for j in plain.get("good_for", ()) if j in row["options"]), next(o for o in row["options"] if o != L.WITHOUT) if named else None)
        if head in ("shape", "again"):
            return self.kinds.get(region)
        return self.other.get(key)

    def reply(self, key: str, row: dict) -> dict:
        """One answer to one question, as sure as an answer can be: what the words say, else the plain default."""
        options = row["options"]; head = key.partition("_")[0]
        plain = [WORDS["plain"].get(key)]
        if head in ("shape", "again"):
            plain += [L.OWN, L.WITHOUT]
        if head == "rate":
            plain += ["2"]
        for wish in (self._wish(key, row), *plain, Q.UNSAID, Q.NONE):
            if wish in options:
                return {wish: 1.0}
        return {next(o for o in options if o != Q.NOTHING): 1.0}


# --- the two creatures ---------------------------------------------------------------------------------------------

BUILD = ("plan", "cover", "material", "pattern", "head_cover", "glass", "worn", "clothes")          # how a body is built, what it is made of and what it wears
SEEN = (*BUILD, "coat", "second", "ink", "eye", "parts", "looks")               # all that a picture shows


def alike(a, b) -> bool:
    """Whether two built bodies would look the same: the same pieces, and numbers within what an eye does not tell apart."""
    if isinstance(a, dict) or isinstance(b, dict):
        return isinstance(a, dict) and isinstance(b, dict) and set(a) == set(b) and all(alike(a[k], b[k]) for k in a)
    if isinstance(a, (list, tuple)) or isinstance(b, (list, tuple)):
        return isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)) and len(a) == len(b) and all(map(alike, a, b))
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) <= max(.05, .1 * max(abs(a), abs(b)))
    return a == b


def versus(saved: dict) -> dict:
    """One sentence through the same code twice: left answered from its words alone, right with Jev's saved answers.
    A choice made by hand afterwards ("instead") is taken back, so that the right one is Jev's alone."""
    text = saved["description"]
    reading = Reading(text)
    alone = creature(judged(text, reading.reply))["phenotype"]
    with_jev = creature({k: v for k, v in saved.items() if k != "instead"})["phenotype"]
    # Where the words name the animal and no colour, a shade that Jev chose is taste, not right or wrong: then the build is compared.
    compared = BUILD if reading.animals and not reading.coloured else SEEN
    return {"prompt": text, "alone": alone, "with": with_jev, "found": reading.found,
            "alike": all(alike(alone.get(k), with_jev.get(k)) for k in compared)}
