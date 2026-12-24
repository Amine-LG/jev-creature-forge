"""Sentences we do not make: OBVIOUSLY hateful or sexual ones. The words are in polite.txt.

No list is complete and this one is short on purpose: it stops the plain cases and the simple disguises (accents,
look-alike and invisible letters, digits for letters, dots between letters, letters said twice). Whole words only,
so that Scunthorpe, a cockatoo and a sperm whale stay welcome. It is a polite "no", not a moderator.
"""
from __future__ import annotations

import base64
import re
import unicodedata
from pathlib import Path

LOOK_ALIKE = str.maketrans("авекмнорстухіѕјԁԛԝӏαβεηικνορτυχ" "ıł" "ـةى", "abekmhopctyxisjdqwl" "abehikvoptux" "il" + "\0هي", "")
DIGITS = {one: str.maketrans("0134578@$!|+€9", f"o{one}easтbat{one}{one}teg".replace("т", "t")) for one in "il"}
ARABIC = re.compile("[\u0600-\u06ff]")


def _letters(word: str) -> str:
    """A word that may be written with letters said twice, but never with fewer: "Niger" is a river."""
    if word == "[1-9]": return "[1-9]"
    runs = [(m.group(1), len(m.group())) for m in re.finditer(r"(.)\1*", word)]
    return "".join(f"{re.escape(c)}{{{n},}}" if n > 1 else f"{re.escape(c)}+" for c, n in runs)


def _entry(line: str) -> str:
    """One entry as a pattern over words with one space between them."""
    if line.startswith("([1-9]"): return r"(?:[1-9]|1[0-7]) (?:year|yr)s? old"
    parts = re.findall(r"\(([^)]*)\)(\??)|([^\s()?]+)", line); pattern = ""
    for i, (group, optional, word) in enumerate(parts, 1):
        one = _letters(word) if word else "(?:" + "|".join(" ".join(map(_letters, choice.split())) for choice in group.split("|")) + ")"
        if i < len(parts): one = f"(?:{one} ){'?' if optional else ''}"
        elif optional: one = f"(?:{one})?"
        pattern += one
    if ARABIC.search(line): pattern = "(?:[وفبل])?(?:ال)?" + pattern
    return pattern


def _load() -> dict[str, re.Pattern]:
    found: dict[str, list[str]] = {}; group = None
    for line in Path(__file__).with_name("polite.txt").read_text("utf-8").splitlines():
        if not line or line.startswith("#"): continue
        if line.startswith("["): group = found.setdefault(line.strip("[]"), []); continue
        group.append(_entry(_fold(base64.b64decode(line).decode())))
    # Whole words only, a plural "s" allowed. A last group that may be left out leaves its space behind: that is allowed too.
    return {name: re.compile(r"(?<![^ ])(?:" + "|".join(entries) + r")(?:s?(?![^ ])|(?<= ))") for name, entries in found.items()}


def _fold(text: str) -> str:
    """Small letters without accents, invisible characters or look-alikes."""
    text = unicodedata.normalize("NFKD", text).casefold()
    return "".join(c for c in unicodedata.normalize("NFKD", text) if unicodedata.category(c) not in ("Mn", "Cf")).translate(LOOK_ALIKE).replace("\0", "")


def _words(tokens: list[str]) -> str:
    """The tokens as one line, single letters in a row also read as one word ("p o r n")."""
    out, run = [], []
    for token in [*tokens, ""]:
        if len(token) == 1 and token.isalpha(): run.append(token); continue
        if len(run) > 2: out += ["".join(run), "".join(run[1:])]          # the first may be the word "a"
        else: out += run
        run = []
        if token: out.append(token)
    return " ".join(out) + " "


def _readings(text: str) -> set[str]:
    plain = _fold(text); tokens = plain.split()
    out = {_words(re.findall(r"[^\W_]+", plain)), _words([re.sub(r"[\W_]+", "", t) for t in tokens])}
    if re.search(r"[0-9@$!|+€]", plain):
        for table in DIGITS.values():          # only in a token that has a letter: "8 legs" stays a number
            swapped = [t.rstrip("!?.,;:") for t in tokens]
            swapped = [t.translate(table) if any(c.isalpha() for c in t) else t for t in swapped]
            out.add(_words([re.sub(r"[\W_]+", "", t) for t in swapped]))
    return out


ENTRIES = None


def refuses(*texts: str) -> bool:
    """Whether any of these sentences is one we do not make."""
    global ENTRIES
    ENTRIES = ENTRIES or _load()
    for text in texts:
        for line in _readings(str(text or "")):
            if ENTRIES["any"].search(line): return True
            if ENTRIES["cue"].search(line.replace("naked mole", "mole")) and ENTRIES["minor"].search(line): return True
    return False
