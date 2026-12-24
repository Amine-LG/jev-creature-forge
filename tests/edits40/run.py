"""Forty edits, from the words to the changed creature, with Jev's saved answers. Free to repeat.

  .venv/bin/python tests/edits40/run.py                      what each edit does now, and whether it is what was asked
  .venv/bin/python tests/edits40/run.py --out FOLDER         the same, and one file per creature for tools/test/shot.mjs
  .venv/bin/python tests/edits40/run.py --ask                asks Jev, but only what is not saved yet (one or two calls per edit)
  .venv/bin/python tests/edits40/run.py --shuffle a b c      asks these again with the options in another order (always new calls), and saves them
  .venv/bin/python tests/edits40/run.py --shuffled           compares the saved shuffled answers with the first ones, free

`answers.json` keeps, for each edit, every probability Jev gave. The creatures are real ones the forge made (tests/fixtures).
"""
import asyncio
import json
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[1]; sys.path.insert(0, str(ROOT)); SAVED, SHUFFLED = HERE / "answers.json", HERE / "shuffled.json"
from backend.asked import have
from backend.edits import EDIT_CALL_CAP, GENES, apply_answers, first_questions, last_questions, later_questions, show_questions, state_of
from backend.phenotype import build
from backend.revise import measure, person, there

# A wish without a part in it: something is seen to change, it says what it understood, and the creature is still the same one (heads, trunk, legs and arms).
SAME = "r['changes'] and r['understood'] and p != b and [h['part'] for h in p['plan']['heads']] == [h['part'] for h in b['plan']['heads']] and p['plan']['trunk']['part'] == b['plan']['trunk']['part'] and have(p,'legs') == have(b,'legs') and have(p,'arms') == have(b,'arms')"

# name: creature, words, tapped part, what has to be true of the creature afterwards (p), compared with before (b).
EDITS = {
    "long-tail-none": ("owl-octopus", "give it a long tail", None, "there(p,'tail') and measure(p,'tail') >= 1.5"),
    "long-tail-has": ("wolf", "it should have a very long tail", None, "measure(p,'tail') > 1.4*measure(b,'tail')"),
    "elephant-ears": ("human-horse", "elephant ears", None, "p['plan']['heads'][0]['ears']['kind'] == 'elephant'"),
    "cat-ears-owl": ("horned-owl", "I want it to have the ears of a cat", None, "there(p,'ears') and 'flat ears' in r['note']"),
    "rhino-body": ("wolf", "a rhino with a human body", None, "person(p['plan']) and p['parts']['horns']['kind'] == 'rhino'"),
    "human-body": ("rabbit-deer", "give it the body of a woman", None, "'woman' in person(p['plan'])['part'] and p.get('clothes') and p['plan']['heads'][0]['part'] == b['plan']['heads'][0]['part']"),
    "beautiful-face": ("wolf", "a more beautiful face", None, "r['changes'] and not p.get('material')"),
    "royal": ("lion-eagle-snake", "make it look more royal", None, "len(r['changes']) >= 2"),
    "scarier": ("rabbit-deer", "scarier!", None, "len(r['changes']) >= 2"),
    "cute-bigger": ("scorpion", "cuter, but twice as big", None, "p['height_m'] > 1.4*b['height_m'] and len(r['changes']) >= 2"),
    "better-clothes": ("mermaid", "nicer clothes please", None, "p['clothes'] != b['clothes']"),
    "front-legs": ("wolf", "take the front legs off", None, "have(p,'legs') == 2"),
    "six-legs-no-tail": ("griffin", "six legs and no tail", None, "have(p,'legs') == 6 and not there(p,'tail')"),
    "another-head": ("wolf", "add one more head", None, "have(p,'head') == 2"),
    "five-horns": ("shark-cat", "5 horns on its head", None, "p['parts']['horns']['kind'] == 'crown' and 'five' in r['note']"),
    "long-hair": ("mermaid", "give her long green hair", None, "'mane' in {c['part'] for c in r['changes']}"),
    "big-ears-horn": ("human-horse", "it needs big ears and one horn", None, "have(p,'horns') == 1 and there(p,'ears') and measure(p,'ears') > 1.2"),
    "blue-mantis": ("wolf", "turn it into a blue mantis", None, "p['plan']['heads'][0]['part'] != b['plan']['heads'][0]['part'] and have(p,'legs') + have(p,'arms') == 6 and len(r['changes']) == 2"),
    "tap-blue": ("wolf", "make this blue and shorter", "tail", "p['plan']['tail']['length'] < b['plan']['tail']['length'] and p['coat']['tail'] != b['coat']['tail'] and p['coat']['flank'] == b['coat']['flank']"),
    "tap-other": ("wolf", "remove the ears", "tail", "there(p,'tail') and not there(p,'ears')"),
    "tap-gold": ("griffin", "gold", "wings", "(p['parts']['wings'].get('material') == 'gold' or p['parts']['wings']['main'] != b['parts']['wings']['main']) and p['coat']['flank'] == b['coat']['flank']"),
    "wombat": ("human-horse", "the legs of a wombat", None, "r['note'] and 'closest' in r['note']"),
    "two-animals": ("wolf", "a crocodile's tail and the wings of a bat", None, "p['parts']['wings']['kind'] == 'bat' and there(p,'tail') and p['coat']['tail'] != b['coat']['tail']"),
    "three-animals": ("rabbit-deer", "it gets a duck bill, a lion's mane and the tail of a fox", None, "there(p,'mane') and p['coat']['tail'] != b['coat']['tail']"),
    "colours": ("lion-eagle-snake", "red wings, black legs, a white belly", None, "p['parts']['wings']['main'] != b['parts']['wings']['main'] and p['coat']['belly'] != b['coat']['belly'] and p['coat']['leg_lower'] != b['coat']['leg_lower']"),
    "stripes": ("shark-cat", "purple stripes", None, "p['pattern'] == 'stripes' and p['ink'][2] > p['ink'][1]"),
    "glass-moss": ("rabbit-deer", "it is made of glass, with moss on its back", None, "p['material'] == 'glass' and p['looks']['back']['over']['kind'] == 'moss'"),
    "ungold": ("owl-octopus", "it should not be stone any more", None, "p['cover'] != 'stone'"),
    "tail-to-none": ("scorpion", "without its tail and pincers", None, "not there(p,'tail') and not there(p,'arms')"),
    "no-wings-owl": ("horned-owl", "no wings", None, "p['plan']['trunk']['part'] != 'trunk_owl'"),
    "trunk-spider": ("scorpion", "an elephant's trunk and a camel hump", None, "there(p,'trunk') and p['parts']['shell']['kind'] == 'hump'"),
    "shirt-wolf": ("wolf", "it wears a red shirt", None, "p.get('clothes') and p['clothes']['color'][0] > p['clothes']['color'][1]"),
    "four-arms": ("mermaid", "two more arms", None, "have(p,'arms') == 4"),
    "neck-owl": ("owl-octopus", "with a neck like a giraffe", None, "measure(p,'neck') > 1.5"),
    "crown": ("wolf", "put a crown on its head", None, "p['worn'][0]['id'] == 'crown' and r['note']"),
    "teeth": ("wolf", "huge fangs", None, "there(p,'tusks') and r['note']"),
    "old-snow": ("griffin", "an ancient one, up in the snowy mountains", None, "p['habitat'] == 'snow' and r['genome']['life_stage'] == 'old'"),
    "already": ("wolf", "give it four legs", None, "not r['changes'] and 'already' in r['note']"),
    "joke": ("wolf", "what is the capital of Peru?", None, "not r['changes'] and r['note']"),
    "headless": ("wolf", "no head at all", None, "not p['plan']['heads'] and 'on its chest' in r['note']"),
    "secret": ("wolf", "make it look like it has a secret", None, SAME),
    "proud": ("rabbit-deer", "it should be proud of itself", None, SAME),
    "sweet-danger": ("shark-cat", "more dangerous but still sweet", None, SAME),
    "woken": ("griffin", "as if it had just woken up", None, SAME),
    "seen-too-much": ("horned-owl", "like it has seen too much", None, SAME),
    "summer-rain": ("scorpion", "it should feel like summer rain", None, SAME),
    "forgives": ("human-horse", "it looks as if it forgives everyone", None, SAME),
    "grandmother": ("mermaid", "something my grandmother would be afraid of", None, SAME),
    "lived-in": ("owl-octopus", "less perfect, more lived-in", None, SAME),
    "deep-sea": ("wolf", "it should look born at the bottom of the sea", None, "p['habitat'] == 'water' and r['understood'] and p['plan']['trunk']['part'] == b['plan']['trunk']['part']"),      # Jev finds that this takes several new parts
    "bat-wings": ("griffin", "swap its wings for those of a bat", None, "p['parts']['wings']['kind'] == 'bat'"),
    "long-legs": ("wolf", "its legs should be twice as long", None, "measure(p,'legs') > 1.3*measure(b,'legs')"),
    "only-four": ("scorpion", "only four legs, please", None, "have(p,'legs') == 4"),
    "no-hair-neck": ("mermaid", "a longer neck and no hair", None, "not there(p,'mane') and measure(p,'neck') > measure(b,'neck')"),
    "white-ears": ("rabbit-deer", "paint the ears white and leave everything else", None, "len([c for c in r['changes'] if 'ears' not in c['text'].lower()]) == 0 and r['changes']"),
    "one-eye": ("horned-owl", "one big eye in the middle", None, "p['plan']['eyes']['count'] == 1 and p['plan']['eyes']['size'] > b['plan']['eyes']['size']"),
    "no-fur": ("wolf", "take away its fur", None, "p['cover'] != b['cover']"),
    "mouse-small": ("human-horse", "make him as small as a mouse", None, ".02 <= p['height_m'] <= .1"),
    "turtle-shell": ("owl-octopus", "a turtle shell on its back", None, "there(p,'shell')"),
    "promise": ("horned-owl", "it should look like it keeps its promises", None, SAME),
    "less-serious": ("griffin", "a bit less serious", None, SAME),
    "patient": ("scorpion", "as old as the hills and just as patient", None, SAME),
    "hug": ("shark-cat", "something a child would want to hug", None, SAME),
    "expensive": ("wolf", "make it look expensive", None, SAME),
    "lost-someone": ("human-horse", "it has lost someone", None, SAME),
    "ears-nose": ("rabbit-deer", "bigger ears but a smaller nose", None, "measure(p,'ears') > measure(b,'ears') and (any(c['part'] in {'muzzle', 'trunk'} for c in r['changes']) or 'nose' in (r['note'] or '')) and p['plan']['heads'][0]['part'] == b['plan']['heads'][0]['part']"),
    "eagle-head": ("wolf", "give it the head of an eagle and keep everything else", None, "have(p,'legs') == 4 and there(p,'beak') and p['plan']['trunk']['part'] == b['plan']['trunk']['part'] and p['plan']['tail'] == b['plan']['tail']"),
    "horse-legs": ("griffin", "legs of a horse and no tail", None, "not there(p,'tail') and p['plan']['limbs'] != b['plan']['limbs'] and there(p,'wings')"),
    "flowers": ("wolf", "cover it with flowers", None, "r['changes'] and 'flower' in (' '.join(c['text'].lower() for c in r['changes']) + (r['note'] or '').lower())"),
    "house-big": ("rabbit-deer", "as big as a house", None, "p['height_m'] >= 5"),
    "red-eyes-six": ("mermaid", "six red eyes", None, "p['plan']['eyes']['count'] == 6"),
    "two-tails": ("wolf", "it needs a second tail", None, "have(p,'tail') == 2"),
}


def creature(name: str) -> dict:
    # The same name can be in two folders, and every disk lists them in its own order: the saved creature is the one with a genome.
    c = next(c for f in sorted(ROOT.glob(f"tests/fixtures/*/{name}.json")) if "genome" in (c := json.loads(f.read_text(encoding="utf-8")))); return {**c, "decisions": [d for d in c.get("decisions") or c.get("history") or [] if d.get("gene") in GENES]}


def carried_out(name: str, answers: dict) -> tuple[dict, dict, str | None]:
    """The result, the creature before, and what is wrong with it."""
    who, words, part, wish = EDITS[name]; c = creature(who); b = build(c["genome"], c["decisions"]); r = apply_answers(c["genome"], answers, history=c["decisions"], instruction=words, part=part); p = r["phenotype"]
    try: good = bool(eval(wish, {"p": p, "b": b, "r": r, "have": have, "measure": measure, "there": there, "person": person}))
    except (KeyError, TypeError, IndexError) as e: good = False; wish += f" ({type(e).__name__} {e})"
    return r, b, None if good else wish


async def ask(names: list[str], order: random.Random | None = None) -> dict:
    """Jev's answers to these edits. With `order`, the options of every question come in another order."""
    sys.path.insert(0, str(ROOT / "tools/test")); import jev_cache
    if not order: jev_cache.install()                            # it finds a question whatever the order of its options, so a shuffled one has to go past it
    import tempfile, uuid
    from jev_lab.core import BudgetLedger, SemanticEngine
    from backend.config import LEDGER, MODEL, PASS_ID, PASS_SOFT_CAP
    from backend.runtime_settings import get_api_key
    out = {}
    def mixed(q):
        if not order or q["type"] != "choice": return q
        rows = list(q["criteria"].items()); order.shuffle(rows); return {**q, "criteria": dict(rows)}
    for name in names:
        who, words, part, _ = EDITS[name]; c = creature(who); ph = build(c["genome"], c["decisions"]); answers = {}
        engine = SemanticEngine(ledger=BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP), run_id="edits40-" + uuid.uuid4().hex[:8], cap=EDIT_CALL_CAP, output=Path(tempfile.mkdtemp()), api_key=get_api_key(), concurrency=1)
        try:
            asked = []
            for questions in (first_questions, lambda: later_questions(answers, ph), lambda: last_questions(answers), lambda: show_questions(c["genome"], answers, asked[:], c["decisions"], words, part)):
                asked.append(questions()); q = {k: mixed(v) for k, v in asked[-1].items()}
                if not q: continue
                row = await engine.evaluate({"id": "edits40", "group": "test", "state": state_of(words, ph, c["genome"], part, None if "show" in q else answers), "questions": q}, MODEL)
                if row.get("status") != "ok": raise SystemExit(f"{name}: {row.get('status')} {row.get('error_type')}")
                answers.update(row["response"]["answers"])
        finally: await engine.close()
        out[name] = {k: {"noul": a["noul"]} if a["type"] == "noul" else {"probabilities": {o: p for o, p in a["probabilities"].items() if p}} for k, a in answers.items()}
    print("Jev:", jev_cache.asked if not order else "asked anew, past the cache"); return out


def main() -> int:
    words = sys.argv[1:]; saved = json.loads(SAVED.read_text(encoding="utf-8")) if SAVED.exists() else {}
    if "--ask" in words:
        saved.update(asyncio.run(ask([n for n in EDITS if n not in saved]))); SAVED.write_text(json.dumps(saved, sort_keys=True, separators=(",", ":")).replace('},"', '},\n"') + "\n", encoding="utf-8")
    if "--shuffle" in words:
        again = json.loads(SHUFFLED.read_text(encoding="utf-8")) if SHUFFLED.exists() else {}; again.update(asyncio.run(ask([n for n in words[words.index("--shuffle") + 1:] if n not in again], random.Random(7)))); SHUFFLED.write_text(json.dumps(again, sort_keys=True, separators=(",", ":")).replace('},"', '},\n"') + "\n", encoding="utf-8")
    if "--shuffle" in words or "--shuffled" in words:
        again = json.loads(SHUFFLED.read_text(encoding="utf-8")); top = lambda a: max(a["probabilities"], key=a["probabilities"].get) if "probabilities" in a else a["noul"] >= .5
        for n in again:
            a, b = (carried_out(n, x[n])[0] for x in (saved, again)); other = [k for k in again[n] if k in saved[n] and top(again[n][k]) != top(saved[n][k])]
            print("same " if [c.get("order") for c in a["changes"]] == [c.get("order") for c in b["changes"]] else "OTHER", n, [c["text"] for c in a["changes"]], [c["text"] for c in b["changes"]], f"{len(other)} of {len(again[n])} answers differ: {', '.join(other[:9])}")
        return 0
    folder = Path(words[words.index("--out") + 1]) if "--out" in words else None; bad = 0
    for name in EDITS:
        if name not in saved: print("not asked  ", name); continue
        r, _, wrong = carried_out(name, saved[name]); bad += bool(wrong); print("ok    " if not wrong else "WRONG ", name, "|", EDITS[name][1], "|", [c["text"] for c in r["changes"]], "|", r["note"] or "", "" if not wrong else f"<- {wrong}")
        if folder: folder.mkdir(parents=True, exist_ok=True); (folder / f"{name}.json").write_text(json.dumps({"prompt": creature(EDITS[name][0]).get("prompt"), "instruction": EDITS[name][1], **{k: r[k] for k in ("genome", "decisions", "phenotype", "note", "changes")}}))
    print(f"{len([n for n in EDITS if n in saved]) - bad} of {len(EDITS)} are what was asked"); return bad


if __name__ == "__main__": sys.exit(main())
