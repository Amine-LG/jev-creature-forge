"""Write docs/questions.md: every question of the six rounds and of an edit, taken from the code that asks them.

    python tools/docs/questions.py > docs/questions.md

No Jev call. A few made-up sets of answers lead the code of backend/questions.py and backend/edits.py into each of its branches,
and what it would ask there is written down. tests/test_docs.py fails when the file and this output differ.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from backend import compile, edits as E, library as L, looks, machines, phenotype, questions as Q, revise  # noqa: E402
from backend.asked import many  # noqa: E402
from backend.clothes import PLACES, TINTED  # noqa: E402
from backend.crosses import animals  # noqa: E402

lib = L.load()
WEARERS = [g for g, row in lib["groups"].items() if row.get("wears")]
OTHERS = [g for g in lib["groups"] if g not in WEARERS]
BODIES = [b for b, row in lib["bodies"].items() if row.get("wears")][:1] + [b for b, row in lib["bodies"].items() if not row.get("wears")][:1]
MACHINE = next(b for b in lib["bodies"] if machines.of(b, lib))
THING = next(b for b, row in lib["bodies"].items() if row.get("thing"))
WORDS = "a thing with two heads and 3 tails"
# The made-up answers that open each branch. A name that ends in "_" stands for every question that begins so.
BRANCHES = [
    {"kind": "person", "tells": "yes", "riddle": "no", "who": "none", "group_1": WEARERS[0], "group_2": "none", "animal_1_same": "no", "speaks_": "yes"},
    {"kind": "animal", "tells": "no", "riddle": "no", "who": "none", "group_1": OTHERS[0], "group_2": "none", "animal_1_same": "no", "speaks_": "yes"},
    {"kind": "mixture", "tells": "yes", "riddle": "no", "who": "none", "group_1": OTHERS[0], "group_2": WEARERS[0], "group_3": "none", "speaks_head": "yes", "speaks_tail": "yes", "speaks_": "unsaid", "rest": "none"},
    {"kind": "thing", "tells": "yes", "riddle": "no", "who": "none", "group_": "none", "speaks_": "unsaid", "thing": THING},
    {"kind": "thing", "tells": "yes", "riddle": "no", "who": "none", "group_": "none", "speaks_": "unsaid", "thing": MACHINE},
    {"kind": "idea", "tells": "yes", "riddle": "no", "who": "none", "group_": "none", "speaks_": "unsaid", "thing": "living", "body": BODIES, "against_one": 1},
    {"kind": "unknown", "tells": "no", "riddle": "no", "who": "none", "group_": "none", "speaks_": "yes", "body": BODIES},
    {"kind": "animal", "tells": "no", "riddle": "yes", "who": "reindeer", "group_": "none", "animal_1_same": "yes", "speaks_": "unsaid"},
]


def rounds() -> tuple[dict, dict]:
    """{level: {(id, wording): row}} and {level: the names of what Jev reads with the questions}."""
    out, reads = {n: {} for n in Q.ROUNDS}, {n: {"description": 0} for n in Q.ROUNDS}
    for plan in BRANCHES:
        judged = Q.begin(WORDS)
        for level, make in Q.ROUNDS.items():
            state, asked = make(judged, lib)
            for name, value in state.items(): reads[level].update(dict.fromkeys([f"creature.{k}" for k in value] if name == "creature" else [name] if value else [], 0))
            for key, row in asked.items():
                out[level].setdefault((key, row["ask"]), row); options = list(row["options"]); want = plan.get(key, plan.get(key.split("_")[0] + "_"))
                picks = want if isinstance(want, list) else [options[want]] if isinstance(want, int) else [want if want in options else options[0]]
                judged["asked"][key] = Q.bare(row); judged["answers"][key] = {p: round(.6 - .2 * i, 2) if len(picks) > 1 else 1.0 for i, p in enumerate(picks)}
    return out, reads


# --- where the options come from -------------------------------------------------------------------------------------

def index() -> dict[str, str]:
    """{text of an option: where it comes from}."""
    out = {text: "the measured animals (`backend/species.json`)" for text in animals().values()}
    for row in lib["groups"].values():
        for text in row.get("names", {}).values(): out.setdefault(text, "the names in `library/groups.json`")
    for file, rows in lib.items():
        for row in rows.values():
            where = f"`library/{file}.json`"
            out.setdefault(row.get("looks", ""), where); out.setdefault(row.get("name", ""), where)
            for text in [j[0].upper() + j[1:] for j in row.get("good_for", [])]: out.setdefault(text, f"the jobs (`good_for`) in {where}")
            if file == "bodies":
                for field in ("stands", "moves", "senses"): out.setdefault(row[field] if isinstance(row[field], str) else "", where); [out.setdefault(t, f"what `library/bodies.json` says in `{field}`") for t in row[field]]
    out.pop("", None); return out


SOURCE = index()


def found(text: str) -> str | None:
    bare = re.sub(r"( \(it wears this one already\)|, growing or lying on it)$", "", text)
    return SOURCE.get(text) or SOURCE.get(bare) or SOURCE.get(bare.rstrip("."))


def options(key: str, rows: dict) -> str:
    """The fixed options written out; the ones from the library by the file they come from."""
    if key.startswith("machine_"): return (f"\"{rows['not_mentioned']}\" / " if "not_mentioned" in rows else "") + "the options of this place in `library/machines.json`."
    if key == "name": return "16 names that code draws from `library/names.json` (`backend/card.py`), the same ones for the same words."
    if key.startswith(("design", "surprise")): return "The up to three complete designs, each told in words from the library."
    if key.startswith("against_"): return f"\"{rows['none']}\" / \"Yes, *part*: *what it is*\", one for each part of that design."
    if key.startswith("animal_") and not key.endswith("_same"): return "The members of the group that won, with a close second group (`library/groups.json`)."
    if key.startswith("known_"): return "The parts this animal has: \"Its *part*\"."
    if key.startswith("number_"): return f"The parts that can be counted (`library/parts.json`) / \"{rows['none']}\"."
    if key.startswith("again_"): return "The options that this part was chosen from in round 4."
    if key.startswith("whose_") and not {"unsaid", "none", "not_mentioned"} & set(rows): return "\"That of *the animal*\" for each animal that has this part" + (f" / \"{rows[L.WITHOUT]}\"." if L.WITHOUT in rows else ".")
    fixed, files = [], {}
    if key.startswith(("kind_", "job_", "shape_", "other_")):
        fixed = [f"\"{t}\"" for k, t in rows.items() if k in {"unsaid", "not_mentioned", L.OWN}]
        if key.startswith("job_"): return "The jobs (`good_for`) that the shapes of this part can do (the `library/*.json` of the part), and \"none at all\" where a body can be without it."
        return " / ".join(fixed + ["the shapes of this part that can sit on the body (the `library/*.json` of the part)"]) + (", and \"none at all\" where that is possible." if not key.startswith("kind_") else ".")
    for k, text in rows.items():
        if where := found(text) if k not in {"unsaid", "none", "own", "nothing"} else None: files[where] = None
        else: fixed.append(f"\"{text}\"")
    return " / ".join(fixed + ([f"entries of {' and '.join(files)}"] if files else [])) + ("" if files else ".")


# --- the same sentence for many parts is written once ----------------------------------------------------------------

def said(key: str) -> list[tuple[str, str]]:
    """[(words in the sentence, what stands there)] for the part, region or place the id ends with."""
    _, _, end = key.partition("_"); out = []
    if key.startswith("machine_"): return [(lib["machines"][end]["looks"], "*what is in this place*")]
    if row := lib["parts"].get(end): out += [(row.get("mentions"), "*part*"), (row["looks"], "*part*"), (row.get("measure") and f"How {row['measure']}", "How *big/long*")]
    if row := lib["regions"].get(end): out += [(row["looks"], "*part*"), (row["called"], "*part*")]
    if end in E.PARTS: out += [(E.PARTS[end][0], "*part*"), (many(end, 2), "*parts*")]
    if end in PLACES: out += [(PLACES[end][1], "*do*")]
    if end in TINTED: out += [(TINTED[end], "*thing*")]
    return sorted([(a, b) for a, b in out if a], key=lambda kv: -len(kv[0]))


def template(key: str, text: str) -> str:
    for words, mark in said(key): text = re.sub(rf"\b{re.escape(words)}\b", "*parts*" if key.startswith("count_") and mark == "*part*" else mark, text)
    text = re.sub(r"had this body: \"[^\"]*\"", "had this body: \"*body*\"", text)
    text = re.sub(r"should above all [^.]*\. Which", "should above all *job*. Which", text)
    text = re.sub(r"What does \"[^\"]*\" count", "What does \"*number*\" count", text)
    text = re.sub(r"`design_\w+`", "`design_*n*`", text)
    for name in [Q.the(a) for a in Q.named(PEOPLE, "animal")]: text = text.replace(name, "*the animal*")
    return text


def short(key: str, text: str) -> str:
    """Words that code fills in from a list or from earlier answers, in a question that is written once."""
    if key.endswith("_fits"): text = re.sub(r"one of these: [^?]*\?", "one of these: *every measured animal*, a human being?", text)
    if key.endswith("_same"): text = re.sub(r"one of these: [^?]*\?", "one of these: *the members of that group*?", text)
    text = re.sub(r"have that an? [^?]*? does not have", "have that a *stand-in animal* does not have", text)
    text = re.sub(r"in this place: \"[^\"]*\"", "in this place: \"*where it is at home*\"", text)
    return re.sub(r"with the rest: [^.]*\.", "with the rest: *that part*.", text)


PEOPLE: dict = {"answers": {}, "asked": {}}


def write(rows: list[tuple[str, str, list[str], dict]]) -> None:
    """rows: (id, wording, further wordings, options)."""
    groups: dict[tuple, list] = {}
    for key, ask, ways, opts in rows:
        family = key.partition("_")[0] if said(key) or re.match(r"(number|against|known|animal|lacks|again)_", key) else key
        groups.setdefault((family, template(key, ask), key.endswith("_same"), options(key, opts) if key.startswith("size_") else ""), []).append((key, ask, ways, opts))
    for (family, ask, *_), members in groups.items():
        key, first, ways, opts = members[0]; many_ = len(members) > 1
        names = list(dict.fromkeys(k for k, *_ in members))
        head = f"`{key}`" if not many_ else f"`{names[0]}` … one each for: {', '.join(n.partition('_')[2] for n in names)}"
        count = 1 + len(ways)
        print(f"**{head}** · {count} wording{'s' if count > 1 else ''}\n")
        print(f"> {short(key, ask if many_ else first)}")
        for more in ways: print(f">\n> *also:* {template(key, more) if many_ else more}")
        print(f"\nOptions: {options(key, opts)}\n")


# --- edits -----------------------------------------------------------------------------------------------------------

def creature() -> tuple[dict, dict]:
    """A creature to edit, dressed and with something worn, so that every question of an edit can arise."""
    judged = json.loads((ROOT / "tests/fixtures/judged/man_and_heron.json").read_text("utf-8"))          # a body with arms, legs and a neck
    made = compile.compile(judged.get("judged") or (judged.get("genome") or {}).get("judged") or judged); ph = phenotype.build(made["genome"], made["decisions"])
    return made["genome"], ph | {"clothes": ph.get("clothes") or {"kind": "tee", "material": "cloth"}, "worn": [{"id": next(iter(lib["worn"])), "colour": "black"}]}


def edit_questions() -> tuple[dict, dict]:
    genome, ph = creature(); every = E.end_questions()
    yes = {"probabilities": {"yes": 1.0}}
    said_ = {f"has_{p}": yes for p in E.PARTS} | {"made_back": {"probabilities": {"fur": 1.0}}, "pattern": {"probabilities": {"stripes": 1.0}}, "wears": {"probabilities": {"clothes": 1.0}}, "wearing": yes}
    stages = {"wish": {k: q for k, q in every.items() if E.level_of(k, {}) == 1}, "express": {k: q for k, q in every.items() if E.level_of(k, {}) == 2}}
    for felt, extra in ((0, {}), (1, {"open": {"noul": 1.0}, "reach": {"probabilities": {"several": 1.0}}}), (1, {"open": {"noul": 1.0}, "wears": {"probabilities": {"nothing": 1.0}}, "wearing": {"probabilities": {"no": 1.0}}}), (0, {"turns": {"probabilities": {"role": 1.0}}})):
        for k, q in E.later_questions({**said_, **extra}, ph).items(): stages["express"].setdefault(k, q)
    for k, q in E.later_questions({}, revise.revise(ph, [{"do": "thing", "value": lib["bodies"][MACHINE]["thing"]}])).items(): stages["express"].setdefault(k, q)
    stages["lender"] = E.last_questions({"has_head": yes, "whose_head": {"probabilities": {"another": 1.0}}, "has_tail": yes, "whose_tail": {"probabilities": {"another": 1.0}}})
    reads = list(E.state_of("", ph, genome | {"judged": {"answers": {"purpose": {"guard": 1.0}}, "asked": {"purpose": {"options": {"guard": "g"}}}}}, "head", {"open": {"noul": 1.0}, "purpose": {"probabilities": {next(iter(lib["purposes"])): 1.0}}}))
    return stages, reads


def main() -> None:
    asked, reads = rounds(); PEOPLE["answers"] = {f"animal_{i}": {m: 1.0} for i, m in enumerate([next(iter(lib["groups"][g]["members"])) for g in (OTHERS[0], WEARERS[0])], 1)}
    PEOPLE["asked"] = {f"animal_{i}": {"options": {m: m for m in row}} for i, row in enumerate(PEOPLE["answers"].values(), 1)}
    print("""# The questions Jev is asked

Written by `tools/docs/questions.py` from the code that asks them (`backend/questions.py`, `backend/edits.py`); `tests/test_docs.py` fails when this file and that code differ. Do not edit it by hand: `python tools/docs/questions.py > docs/questions.md`. Who decides what: [ARCHITECTURE.md](../ARCHITECTURE.md).

- All questions of one round go out in one call. A round that has nothing to ask makes no call.
- Which questions of a round are asked depends on the answers before it, so no creature gets all of them.
- A question with a single possible answer is not asked. The tree shows it as a code rule.
- Questions in several wordings get the options in another order each time. The average of the answers counts.
- *italics* stand for words that code fills in. Options from the library are named by their file, so the file says what is on offer today.
- A yes or no question is sent to Jev as `noul`, every other one as `choice`.""")
    for level, rows in asked.items():
        print(f"\n## Round {level}: {Q.TITLES[level]}\n\nJev reads: {', '.join(f'`{k}`' for k in reads[level])}.\n")
        write([(key, ask, row.get("ways", []), row["options"]) for (key, ask), row in rows.items()])
    stages, reads = edit_questions(); shown = {"wish": "Asked for every edit.", "express": "Asked about the parts and things the words touched. When the words leave open what should change, also which entry of the library shows it. When they give the creature a role, what tells that role.", "lender": "Asked only when a part comes from a third animal."}
    print(f"\n## An edit\n\nJev reads: {', '.join(f'`{k}`' for k in reads)}. `what_it_was_made_for`, `what_it_should_become` and `tapped_part` are there only when they are known.")
    for stage, rows in stages.items():
        print(f"\n### {E.STAGES[stage]}\n\n{shown[stage]}\n")
        write([(k, q["instructions"], [], q.get("criteria") or {}) for k, q in rows.items() if q["type"] == "choice"] + [(k, q["instructions"], [], q["criteria"]) for k, q in rows.items() if q["type"] != "choice"])
    print(f"\n### {E.STAGES['show']}\n\nAsked only when the words leave open what should change and the answers so far would leave the creature looking as it did.\n")
    print(f"**`{E.SHOW}`** · {len(E.WORDINGS)} wordings\n\n> {E.WORDINGS[0]}\n>\n> *also:* {E.WORDINGS[1]}\n\nOptions: up to {E.OFFERS} changes, the strongest answers of the questions above written as sentences / \"Nothing visible fits\".")
    print("\n## The optional picture check\n\nNot part of making a creature. Jev reads a screenshot (`picture`) and changes nothing (`backend/looks.py`).\n")
    for key, q in looks.look_questions(None).items():
        print(f"**`{key}`** · 1 wording\n\n> {q['instructions']}\n\nOptions: {'yes / no' if q['type'] == 'noul' else 'the steps ' + ' / '.join(q['criteria']) if q['type'] == 'score' else 'the measured animals (`backend/species.json`)'}.\n")


if __name__ == "__main__": main()
