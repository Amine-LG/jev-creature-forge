"""People: what makes one person look unlike another, and the peoples of legend beside them.

library/measures/people.json is the data. Every row there is a set of measures; this file adds them up into one person:

  who       the people: a human being, a dwarf, an elf, a troll ... A row says how it is built, which face it has and which skin
  years     the age, from a baby to somebody very old
  flesh, strength, figure     what the words say about the body
  varies    how far everything the words leave open may differ from one person to the next
  tones     the skins there are, all equally likely

Measures: `sex` from -1 (a man) to 1 (a woman), `fat` below 0 is thin, `muscle`, `belly`, `shoulders`, `hips`, `old`, `child`, `baby`, `head`, `hands`, `feet`
are weights of shape axes (tools/assets/people.py); `legs`, `arms`, `body`, `neck` are lengths next to the usual; `tall` is metres, `stoop` is radians; every
other name is an axis of the face. What nobody said is drawn from the creature's own number, so the same words always give the same person."""
from __future__ import annotations

import hashlib
import math
import re

from .species import measures

BOOK = measures("people"); WHO, YEARS = BOOK["who"]["rows"], BOOK["years"]["rows"]; SAID = {k: BOOK[k]["rows"] for k in ("flesh", "strength", "figure", "sex", "height")}
HUMAN, YOUNG = "human", {"baby", "small_child", "child", "teen"}
LEGENDS = {k: r["looks"].split(" of legend")[0] for k, r in WHO.items() if "of legend" in r["looks"]}
LENGTHS = ("legs", "arms", "body", "neck"); PLAIN = {"belly", "shoulders", "hips", "deep", "throat", "hands", "feet", "fingers", "reach"}; OWN = {"sex", "fat", "muscle", "old", "child", "baby", "head", "tall", "stoop", "tone", "eyes", "thick", *LENGTHS, *PLAIN}
FOLK = "_folk_human"; UNSAID = "unsaid"
# The skins of BOOK["tones"] in words, in the same order. Jev is asked for one only for somebody whom people know by sight; for anybody else it stays chance: a job or a trouble has no colour of skin.
SKINS = {"very_light": "White and very pale skin", "light": "White skin, also when the sun has tanned it", "light_brown": "Light brown or olive skin", "tan": "Medium brown skin", "brown": "Brown skin", "deep_brown": "Deep brown skin", "dark": "Dark skin", "very_dark": "Very dark skin"}


def shade(o: dict, rows: list) -> int:
    """Which of these skins the person has: the one Jev knows, or the one its own number draws."""
    known = (o.get("to") or {}).get("skin"); return min(len(rows) - 1, list(SKINS).index(known)) if known else int(chance_even(o["n"], "tone") * len(rows)) % len(rows)


def chance(number: int, name: str) -> float:
    """A number from -1 to 1 that belongs to this creature and this name: near the middle more often than not."""
    d = hashlib.sha256(f"{number}:{name}".encode()).digest(); return round((int.from_bytes(d[:4], "big") + int.from_bytes(d[4:8], "big")) / 0xFFFFFFFF - 1, 4)


def number_of(words: str) -> int: return int.from_bytes(hashlib.sha256(" ".join(re.findall(r"\w+", str(words).lower())).encode()).digest()[:4], "big") >> 1


def body_of(who: str) -> str: return "woman" if who == "woman" else "human" if who in WHO else who


def added(*rows: dict) -> dict:
    """Measures together: weights add up, lengths and heights multiply, a list is taken from the last one that has it."""
    out: dict = {}
    for row in rows:
        for k, v in row.items():
            if not isinstance(v, (int, float)): out[k] = v
            else: out[k] = round(out.get(k, 1.0) * v, 4) if k in {*LENGTHS, "tall", "thick", "eyes"} else round(out.get(k, 0.0) + v, 4)
    return out


ROUGH = {"muscle": .75, "shoulders": .35, "throat": .1, "ridge": .2, "ridge_low": .2, "square": .3, "jaw_wide": .35, "chin_wide": .35, "nose_big": .45, "nose_wide": .5, "nose_bulb": .6, "nose_long": .5, "eye_deep": .5}
def hers(row: dict, sex: float) -> dict:
    """Legends are measured as men. A woman among them keeps the build, the big head and the broad hips, not the brow, the jaw and the bull's neck."""
    from .revise import SCULPTED
    return {k: round(v * ROUGH.get(k, 1.0), 4) if isinstance(v, (int, float)) and v > 0 else v for k, v in row.items()} if sex > 0 and SCULPTED.get() else row


def measured(o: dict) -> dict:
    """All measures of the person one order asks for: {"value": who, "to": {what was said: row}, "n": its own number}."""
    who, said, n = WHO[o["value"]], o.get("to") or {}, o.get("n", 0); varies = {**BOOK["varies"]["rows"], **who.get("varies", {})}
    pick = lambda what: SAID[what].get(said.get(what)) or {}; years = YEARS.get(said.get("years")) or YEARS[["young", "young", "grown", "middle"][min(3, int((chance(n, "years") + 1) * 2))]]
    own = {k: round(chance(n, k) * v, 4) for k, v in varies.items() if not (k == "fat" and "flesh" in said or k == "muscle" and "strength" in said)}; own.update({k: round(1 + own[k], 4) for k in (*LENGTHS, "tall") if k in own})
    sex = {"man": -1.0, "woman": 1.0}.get(said.get("sex")) or who.get("sex") or (1.0 if chance(n, "sex") > 0 else -1.0); m = added({"tall": 1.70 if sex > 0 else 1.79, "corners": .3, "eye_open": .35}, hers(who.get("body", {}), sex), hers(who.get("face", {}), sex), own, years, pick("flesh"), hers(pick("strength"), sex), pick("height"), *[SAID["figure"].get(k) or {} for k in str(said.get("figure") or "").split("+")]); m["sex"] = sex
    if who.get("tall"): m["tall"] = round(m["tall"] / (1.70 if sex > 0 else 1.79) * who["tall"], 3)
    a, b, c = (abs(chance(n, k)) + .05 for k in ("face_a", "face_b", "face_c")); m.update({k: round(1.15 * (v / (a + b + c) - 1 / 3) * who.get("alike", 1.0), 3) for k, v in (("face_a", a), ("face_b", b), ("face_c", c))}); return m


def axes(m: dict) -> dict:
    """Measures as weights of the shape axes. The axes were made on a grown body: on a small one the same flesh and the same nose are smaller."""
    child, baby, sex = min(1.0, m.get("child", 0)), min(1.0, m.get("baby", 0)), m.get("sex", 0); flesh, face = 1 - .35 * child - .55 * baby, 1 - .30 * child - .50 * baby; fat = max(-1.4, min(1.6, m.get("fat", 0))); strong = max(0.0, min(1.5, m.get("muscle", 0))) * flesh; old = max(0.0, m.get("old", 0)) * (1 - child - baby if child + baby < 1 else 0)
    out = {"sex": sex * max(0.0, 1 - .7 * child - baby), "child": child, "baby": baby, "old": old, "old_sex": old * sex, "fat": max(0, fat) * flesh, "fat_sex": max(0, fat) * sex * flesh * (1 - child - baby if child + baby < 1 else 0), "thin": max(0, -fat) * flesh, "muscle": strong, "muscle_sex": strong * sex * .8, "head_size": m.get("head", 0)}
    out |= {k: m.get(k, 0) * flesh for k in PLAIN} | {k: v * face for k, v in m.items() if k not in OWN and isinstance(v, (int, float))}
    out["belly"] = min(out["belly"], max(.8, 2.6 - 1.2 * max(0, fat)) * flesh)          # a fat body has its belly already: both at their most stood out like a shelf
    return {k: round(v, 3) for k, v in out.items() if abs(v) >= .002}


def today(genome: dict) -> bool:
    """Whether this creature has a person of its own in it: the colour of the clothes is then set against that person's skin (dress), not against the plain one."""
    return bool(genome.get("folk")) and genome.get("sculpted") == 1


def kin(source: str | None) -> bool:
    """Whether this is a human being or one of the peoples of legend."""
    return source in WHO


def person_of(who: str, words: str, said: dict | None = None) -> dict:
    """What is saved with a creature: who it is, what the words said of its body, and its own number."""
    return {"value": who, "to": {k: v for k, v in (said or {}).items() if v and v != UNSAID}, "n": number_of(words)}


def sound(o) -> bool:
    """Whether this can have been written by person_of."""
    if not isinstance(o, dict) or set(o) != {"value", "to", "n"} or not kin(o["value"]) or not isinstance(o["to"], dict) or isinstance(o["n"], bool) or not isinstance(o["n"], int) or not 0 <= o["n"] < 1 << 31: return False
    most = lambda k: 2 if k == "figure" else 1          # two words for a figure, one for everything else
    return all(isinstance(v, str) and k in {*SAID, "years", "skin"} and len(v) < 60 and len(parts := v.split("+")) == len(set(parts)) <= most(k) and all(x in (YEARS if k == "years" else SKINS if k == "skin" else SAID[k]) for x in parts) for k, v in o["to"].items())


def _orders(genome: dict) -> list[dict]: return [*(genome.get("built") or []), *(genome.get("edits") or [])]


def _toned(coat: dict, tone: str, plain: dict, grey: float) -> None:
    """The skin of this person: wherever a coat still has the plain skin it is given before anybody has a colour. A colour somebody asked for stays."""
    from .phenotype import AGED, linear, toward
    new, old = linear(tone), linear("a8734f"); by = [a / b for a, b in zip(new, old)]
    for region, row in coat.items():
        own = plain[region]; soft = .62 if region in {"lip", "lid", "nose"} else 1.0
        if region == "nape": continue
        if grey and max(abs(a - b) for a, b in zip(row[:3], toward(own[:3], linear("c8c4bc"), min(1, grey * AGED.get(region, .28) * .8)))) < .02: row[0:3], row[4:7], row[8:11] = own[0:3], own[4:7], own[8:11]          # hair turns grey with the years, skin does not
        if max(abs(a - b) for a, b in zip(row[:3], own[:3])) > .05: continue
        for at in (0, 4, 8): row[at:at + 3] = [round(min(.9, c * k ** soft), 5) for c, k in zip(row[at:at + 3], by)]


def grow(ph: dict, genome: dict) -> None:
    """Every human part of the finished plan becomes this one person's: the parts that can change shape, how much of each shape, the lengths of the limbs, the posture, skin, eyes and height.
    It is done last, so everything before it speaks of a plain person. A creature that was saved without `folk` keeps the figure it had."""
    whole = next((x for x in reversed(genome.get("edits") or []) if x.get("do") == "whole"), None); o, plan = genome.get("folk"), ph["plan"]
    if whole and kin(whole.get("from")): o = {"value": whole["from"], "to": {}, "n": o["n"] if o else number_of((genome.get("judged") or {}).get("description") or "")}          # somebody else stands there now
    if not o or genome.get("sculpted") != 1 or plan.get("thing") or plan.get("shape"): return
    from .phenotype import COLORS, human_coat, linear, packed
    mine = lambda p: str(p).endswith(("_human", "_woman")) and not str(p).endswith(FOLK); renamed = lambda p: p.rsplit("_", 1)[0] + FOLK; trunks = [t for t in (plan["trunk"], plan.get("rise")) if t and mine(t["part"])]; heads = [h for h in plan.get("heads") or [] if mine(h["part"])]; limbs = [l for l in plan["limbs"] if mine(l["part"])]
    if not (trunks or heads or limbs): return
    orders = _orders(genome)
    m = measured(o); more = lambda part: math.prod(x.get("by", x.get("to", 1)) for x in orders if x.get("do") == "scale" and x.get("part") == part and x.get("id") not in {"usual_size", "size"} | ({"usual_weight"} if o["to"].get("flesh") else set()))
    if trunks and not heads and plan.get("heads"): m = added(m, {"throat": 1.1, "shoulders": .25})          # the head of an animal is wider than a person's: the neck that carries it is, too
    m = added(m, {"fat": round(math.log(more("weight")) / math.log(1.38), 3), "belly": round(math.log(more("belly")) / math.log(1.3), 3), "feet": round(more("feet") - 1, 3)})
    if (strong := math.log(max(t.pop("muscle", 1) for t in trunks) if trunks else 1) / math.log(1.3)): m = added(m, {"muscle": round(1.1 * strong, 3), "shoulders": round(.6 * strong, 3), "throat": round(.35 * strong, 3)})
    for t in trunks:
        t["part"] = renamed(t["part"]); t.update(length=round(t.get("length", 1.0) * m.get("body", 1.0), 3), width=1.0, depth=1.0); neck = t.setdefault("neck", {}); neck.update(length=round(neck.get("length", 1.0) * m.get("neck", 1.0), 3), girth=1.0); stoop = m.get("stoop", 0.0)
        if t["part"].startswith("bust_"): t.setdefault("arms", {}).update(length=round((t.get("arms") or {}).get("length", 1.0) * m.get("arms", 1.0), 3), thick=1.0)
        if stoop and t is plan["trunk"]: t["arch"] = round(t.get("arch", 0.0) + .75 * stoop, 3); t["pitch"] = round(t.get("pitch", 0.0) - .30 * stoop, 3); neck["pitch"] = round(neck.get("pitch", 0.0) - .25 * stoop, 3)
    twice = {part: 1 / math.prod(x["by"] for x in orders if x.get("do") == "scale" and x.get("part") == part and x.get("id") == f"kind_{part}" and "by" in x) for part in ("legs", "arms") if part in str(o["to"].get("figure"))}          # "long legs" was understood as a part and as a figure: once is enough
    for l in limbs: l.update(part=renamed(l["part"]), length=round(l.get("length", 1.0) * m.get(part := "legs" if l["role"] == "leg" else "arms", 1.0) * twice.get(part, 1.0), 3), thick=1.0, foot=1.0)
    for h in heads:
        h["part"] = renamed(h["part"])
        if trunks: h["size"] = round(trunks[0].get("size", 1.0) * min(2.0, max(.6, more("head"))), 3)          # on its own body a head has its own size: age and people say how large that is
    if heads and plan.get("face"): plan["face"]["least"] = round(plan["face"]["least"] * .72, 4)          # its own head is as large as it should be
    if heads and (E := plan["eyes"]).get("count", 2) == 2:          # large eyes and wide open ones are part of this face, not balls set into it
        wide = E.get("size", 1.0); E["size"] = 1.0; E.pop("least", None); m = added(m, {"eye_big": round(max(-1.2, min(2.0, (wide - 1) * 1.6)), 3), "eye_open": round(max(0.0, min(1.0, E.get("open", 1.0) - 1) * 1.6), 3)})
    plan["figure"] = {"axes": axes(m)}
    if trunks and trunks[0] is plan["trunk"] and not plan.get("rise"):          # step by step inside the same limits as every other creature (revise.scale); a visitor's later "taller" counts on a height that was told, too
        tall, told = genome.get("metres") or m["tall"], len(genome.get("built") or [])
        for i, x in enumerate(orders):
            if x.get("do") == "scale" and x.get("part") == "size" and (i >= told or x.get("id") not in {"usual_size", "size"}): tall = min(60.0, max(.02, tall * (x["by"] if "by" in x else x["to"]) ** 1.6))
        ph["height_m"] = round(min(60.0, max(.02, tall)), 3)
    tones = WHO[o["value"]].get("tones") or BOOK["tones"]["rows"]["skin"]; eyes = WHO[o["value"]].get("eyes") or BOOK["tones"]["rows"]["eyes"]; of = lambda name, rows: one_of(o, name, rows); plain = packed(human_coat())
    for coat in [ph["coat"], *([ph["second"]["coat"]] if ph.get("second") else [])]: _toned(coat, tones[shade(o, tones)], plain, (ph.get("state") or {}).get("grey") or 0)
    dress(ph, genome, o, m, bool(heads))
    if heads:          # the scalp is skin: hair is grown on it, and no strands of fur; a dark scalp showed as a band under every hairline
        for coat in [ph["coat"], *([ph["second"]["coat"]] if ph.get("second") else [])]:
            if coat.get("nape") and coat.get("forehead"): coat["nape"] = [*coat["forehead"][:3], 0, *coat["forehead"][4:]]
    if ph.get("clothes") and ph.get("material") != "energy" and any(l["role"] == "leg" for l in limbs) and not {o["value"], o["to"].get("years")} & set((S := BOOK["shoes"]["rows"])["bare"]) and (kind := S["legend"] if o["value"] in LEGENDS else S["with"].get(ph["clothes"].get("kind"))): ph["clothes"] = {**ph["clothes"], "shoes": {"kind": kind, "color": [round(x, 5) for x in linear(of("shoes", S["colours"][kind]))]}}
    if (ph.get("clothes") or {}).get("shoes") and (red := next((x["value"] for x in reversed(orders) if x.get("do") == "paint" and x.get("part") == "feet" and x.get("value") not in {None, "darker", "lighter"}), None)):          # the colour of the feet is that of what is on them, not of the hands
        ph["clothes"]["shoes"]["color"] = [round(x, 5) for x in linear(COLORS[red])]
        if not any(x.get("do") == "paint" and x.get("part") in {"arms", "legs", "coat"} for x in orders):
            for r in ("paw", "pad"): ph["coat"][r] = [*ph["coat"]["leg_lower"][:3], *ph["coat"][r][3:]]
    if heads: _face(ph, o, m)
    if heads and not genome.get("eye_color") and "size" in ph["eye"] and not any(x.get("do") == "paint" and x.get("part") == "eyes" for x in orders): dark = "tones" not in WHO[o["value"]] and shade(o, tones) >= len(tones) * .55; ph["eye"]["iris"] = [round(x, 4) for x in linear(of("eyes", eyes[:4] if dark else eyes))]          # light eyes are rare over dark skin


def _face(ph: dict, o: dict, m: dict) -> None:
    """Brows in the colour of the hair, and a feeling that moves the skin of the face itself instead of being drawn on it."""
    from .hair import SHADES
    from .phenotype import linear
    L = ph.get("look") or {}; B, M, act = L.get("brow") or {}, L.get("mouth") or {}, ph["plan"]["figure"]["axes"]; curve, tilt, lift = M.get("curve", 0.0), B.get("tilt", 0.0), B.get("lift", 0.0); bared = M.get("teeth") == 2
    face = {"act_smile": min(.55, max(0.0, curve) * 1.0), "act_sulk": max(0.0, -curve) * .9, "act_open": min(.6, M.get("open", 0.0) * .55), "act_snarl": .7 if bared and curve < 0 else 0.0, "act_brows_up": max(0.0, lift) * .8, "act_brows_in": max(0.0, -tilt) * .9, "act_brows_down": max(0.0, tilt) * 1.0}
    act.update({k: round(v, 3) for k, v in face.items() if v > .01}); hair = (ph.get("hair") or ph.get("beard") or {}).get("color") or linear(SHADES["dark_brown"]); old = max(0.0, m.get("old", 0.0))
    ph["look"] = {**L, "brow": {"lift": .12, "tilt": .04, "arch": .22, **{k: v * .5 if k in {"lift", "tilt"} else v for k, v in B.items()}, "thick": round((.62 + .22 * chance(o["n"], "brows") - .16 * m["sex"] + .15 * min(1, old)) * B.get("thick", 1.0), 3), "color": [round(x * .8, 4) for x in hair]}}


def chance_even(number: int, name: str) -> float:
    """A number from 0 to 1, each as likely as the next."""
    return int.from_bytes(hashlib.sha256(f"{number}:{name}:even".encode()).digest()[:4], "big") / (1 << 32)


# --- what Jev is asked about a person, and what becomes of it --------------------------------------------------------

ASKS = {"usual_size": ("height", "Does `description` say how tall the person is, next to others of the same kind?"), "flesh": ("flesh", "Does `description` say how much flesh is on the person's body?"), "strength": ("strength", "Does `description` say how strong the person's body is?"),
        "figure": ("figure", "Does `description` say anything else about the build of the person?"), "years": ("years", "In any language, a girl, a boy or a kid is a child. Do the words of `description` say or clearly mean how old the person is?"), "sex": ("sex", "In many languages the form of a word says it already: una enfermera, une danseuse and eine Lehrerin are women, un enfermero and un danseur are men. Does `description` say whether the person is a man or a woman, a boy or a girl?")}
GROWS = {"young": ("baby", "small_child", "child", "teen", "young"), "old": ("old", "ancient")}          # which years go with "young" and "old" in the question about how old the creature looks
KNOWN = {"flesh": "How much flesh is on that person's body?", "height": "How tall is that person?", "years": "At which age do people picture that person?", "sex": "Is that person a man or a woman?"}          # what the words need not say about somebody everybody can picture
SEX = {"man": "A man or a boy", "woman": "A woman or a girl"}


def questions() -> dict[str, tuple[str, dict[str, str]]]:
    """{id: (question, options)}: few and short, and only when somebody with the body of a person is meant."""
    rows = lambda what: SEX if what == "sex" else {k: r["looks"] for k, r in BOOK[what]["rows"].items() if r.get("looks")}
    who = "Does `description` name one certain person, real or invented, whom many people know by sight?"; nobody = "It names no such person: only a job, a role, a relative, a people, a feeling or an everyday first name"
    return {**{id: (ask, {UNSAID: "No, it does not say", **rows(what)}) for id, (what, ask) in ASKS.items()}, "known_skin": (f"{who} Which skin does that person have?", {UNSAID: nobody, **SKINS}),
            **{f"known_{what}": (f"{who} {ask}", {UNSAID: nobody, **({ORDINARY: "Ordinary: neither one nor the other"} if what in ORDERED else {}), **rows(what)}) for what, ask in KNOWN.items()}}


ORDINARY = "ordinary"; ORDERED = {"flesh": ("skinny", "slim", ORDINARY, "plump", "fat", "huge"), "height": ("small", ORDINARY, "large", "very_large")}
def middle(odds: dict, scale: tuple) -> str | None:
    """Where the middle of the odds lies on a scale. "Plump" with .3 and "fat" with .3 beside "ordinary" with .4 is no ordinary build: half of it lies above."""
    whole, sum_ = sum(odds.get(k, 0) for k in scale), 0.0
    for k in scale:
        sum_ += odds.get(k, 0)
        if whole > 0 and sum_ >= whole / 2: return None if k == ORDINARY else k
    return None


def flesh_of(odds: dict) -> str | None:
    """The build closest to what all the odds say together: "ordinary" with .45 beside "plump" .28 and "fat" .16 is somebody a little stout, not somebody slim."""
    fat = {ORDINARY: 0.0, **{k: r["fat"] for k, r in SAID["flesh"].items() if "fat" in r}}; whole = sum(odds.get(k, 0) for k in fat)
    if whole <= 0: return None
    mean = sum(odds.get(k, 0) * v for k, v in fat.items()) / whole; near = min(fat, key=lambda k: abs(fat[k] - mean)); return None if near == ORDINARY else near


def chosen(j, who: list[str]) -> dict | None:
    """The person in this creature, from Jev's answers. `who` are the kinds that were picked, in the order of the words."""
    from .tales import beast
    one = next((k for k in who if kin(k)), None)
    if not one: return None
    kinds = [id for id in j.all if id in {"animal_1", "animal_2", "animal_3"} and j.pick(id) == one]
    if one in LEGENDS and all(not j.policy(id).get("tapped") and j.all[id].get(one, 0) < .5 for id in kinds): one = HUMAN          # nobody is taken for a being from tales because of how tall or strong the words say they are
    said = {what: j.pick(id) for id, (what, _) in ASKS.items()}; skin = j.pick("known_skin") if one in {HUMAN, "woman"} else None
    if skin in SKINS:          # somebody people know by sight looks like that, not like chance has it
        odds = lambda what: j.all.get(f"known_{what}") or {}; known = lambda what: flesh_of(odds(what)) if what == "flesh" else middle(odds(what), ORDERED[what]) if what in ORDERED else j.pick(f"known_{what}")
        said = {what: known(what) if v in {None, UNSAID} and what in KNOWN else v for what, v in said.items()} | {"skin": middle(j.all["known_skin"], tuple(SKINS)) or skin}; j.did["known_skin"] = ["Its skin has this colour."]
    born = next((row["physique"] for n in (1, 2, 3) if (row := beast(j.pick(f"animal_{n}"))) and row.get("physique")), {}); more = sorted(((p, k) for k, p in (j.all.get("figure") or {}).items() if k in SAID["figure"] and k != UNSAID and p >= .3), reverse=True)[:2]
    if said["years"] in {None, UNSAID} and (hint := max(GROWS[a], key=lambda k: years.get(k, 0)) if (a := next((a for a in GROWS if (j.all.get("age") or {}).get(a, 0) >= .8), None)) and (years := j.all.get("years") or {}) else None) and years.get(hint, 0) >= .15: said["years"] = hint          # "una niña": undecided whether the words say her age, but sure that she is young. Both answers together say: a child
    if said["figure"] and len(more) == 2: said["figure"] = "+".join(k for _, k in more)          # broad and hunched: both
    if WHO[one].get("own") and (said["height"] == "small") == (WHO[one]["own"] == "small") or said["years"] in YOUNG and said["height"] == "small": said["height"] = None          # a dwarf is short already, and so is a child
    for id, (what, _) in ASKS.items():
        if id in j.all: j.did[id] = ["The body was made like that." if said[what] else "So this follows from the person's own number, a different one for every sentence."]
    if born and j.pick("usual_weight") == "small" and not said["flesh"]: born, said["flesh"] = {k: v for k, v in born.items() if k != "strength"}, "skinny"
    return person_of(one, j.judged.get("description") or "", {**born, **{k: v for k, v in said.items() if v and v != UNSAID}})          # a minotaur is strong unless the words say otherwise


def one_of(o: dict, name: str, rows: list): return rows[int(chance_even(o["n"], name) * len(rows)) % len(rows)]


def usual(o: dict, m: dict) -> dict:
    """What this person wears and how the hair is when nobody said so: a people of legend has its own ways (`wears` in people.json), anybody else what the number draws."""
    rows = BOOK["wears"]["rows"]; own = WHO[o["value"]].get("wears") or {}; plain = rows["woman" if m["sex"] > 0 else "man"]; young = o["to"].get("years") in YOUNG; tones = BOOK["tones"]["rows"]["skin"]
    dark = shade(o, tones) >= len(tones) * .55; out = {"outfit": one_of(o, "outfit", own.get("outfits") or (rows["young"]["outfits"] if young else plain["outfits"])), "colour": one_of(o, "garment", own.get("colours") or rows["colours"]), "hair": one_of(o, "hair", own.get("hair") or plain["hair"])}
    out["hair_colour"] = one_of(o, "hair_colour", rows["hair_old"] if m.get("old", 0) >= .75 else own.get("hair_colours") or rows["hair_dark" if dark else "hair_light"])
    out["beard"] = one_of(o, "beard", own.get("beard") or ["none", "none", "none", "short_beard"]) if own.get("beard") or m["sex"] < 0 and not young else "none"; out["hat"] = own.get("hat"); return out


def _dull(colour: list) -> list[float]:
    """Everyday cloth is a little duller than paint."""
    return [round(.82 * (.78 * v + .22 * sum(colour[:3]) / 3), 5) for v in colour[:3]]


def _shown(colour: list, skin: list) -> list[float]:
    """This colour, or a darker or lighter one of its own kind where it would be lost against the skin; never white instead of grey or brown."""
    from .clothes import NEAR, apart
    far = lambda c: min(apart(c, s) for s in skin); rows = [colour, *([round(min(.72, v * k), 5) for v in colour] for k in (.45, .22, 1.9, 3.0))]
    return next((c for c in rows if far(c) >= .7 * NEAR), None) or max(rows, key=far)


def _dyed(first: str, others: list[str], skin: list) -> list[float]:
    """The colour of everyday cloth: a little duller than paint, and the next one on the list where the first would be lost against the skin."""
    from .clothes import NEAR, apart
    from .phenotype import COLORS, linear
    dull = lambda name: _dull(linear(COLORS[name])); at = others.index(first); rows = [dull(c) for c in [*others[at:], *others[:at]]]; far = lambda c: min(apart(c, s) for s in skin)
    return next((c for c in rows if far(c) >= .8 * NEAR), None) or max(rows, key=far)


def dress(ph: dict, genome: dict, o: dict, m: dict, head: bool) -> None:
    """What nobody asked Jev and no order says, the person's own number decides: two people from bare words are not in the same clothes."""
    from .clothes import WORN_EVER, don
    from .hair import grow as growing
    from .library import load
    from .phenotype import COLORS, linear, named
    asked, orders, u = (genome.get("judged") or {}).get("answers") or {}, _orders(genome), usual(o, m); did = lambda do, **like: any(x.get("do") == do and all(x.get(k) == v for k, v in like.items()) for x in orders)
    if C := ph.get("clothes"):
        C = {**C}; skin = [ph["coat"][r][:3] for r in ("flank", "leg_upper", "throat")]
        if "outfit" not in asked and not any(x.get("do") == "dress" and x.get("value") for x in orders): C["kind"] = u["outfit"]; C["material"] = load()["garments"][u["outfit"]]["stuff"]
        paint = next((x["value"] for x in reversed(orders) if x.get("do") == "paint" and x.get("part") == "clothes" and x.get("value") in COLORS), None)
        if paint and "clothes" not in named(genome) and not C.get("parts"): C["color"] = linear(COLORS[paint]) if ph.get("material") == "energy" and genome.get("sculpted") else _shown(_dull(linear(COLORS[paint])), skin)          # Jev's colour, seen against this person's own skin
        sign = genome.get("sculpted") and "outfit" in asked and (load()["garments"].get(C.get("kind")) or {}).get("known_by_colour")          # a doctor's coat is white, whoever is in it
        if not paint and not sign and "clothes" not in named(genome) and not C.get("parts"): C["color"] = _dyed(u["colour"], (WHO[o["value"]].get("wears") or {}).get("colours") or BOOK["wears"]["rows"]["colours"], skin)
        ph["clothes"] = C
    light = next((x["value"] for x in reversed(orders) if x.get("do") == "paint" and x.get("part") == "coat" and x.get("value") in COLORS), None) if ph.get("material") == "energy" and genome.get("sculpted") else None          # a ghost is all of one light, its hair too
    if not head: return
    for which in ("hair", "beard"):
        if which not in asked and not did(which) and not ph.get(which) and u[which] != "none": growing(ph, {"do": which, "value": u[which], "color": light or u["hair_colour"]})
    if u["hat"] and not did("don", on=False) and len(worn := ph.get("worn") or []) < WORN_EVER and not any(w["at"] == "head" for w in worn): don(ph, {"do": "don", "value": u["hat"][0], "color": one_of(o, "hat", u["hat"][1])})
    if ph.get("worn") and (own := ph.get("beard") or ph.get("hair")) and not any(x.get("do") == "don" and x.get("value") == "moustache" and x.get("color") for x in orders): ph["worn"] = [{**w, "colour": own["colour"], "color": own["color"]} if w["at"] == "lip" else w for w in ph.get("worn") or []]          # a moustache grows in the colour of the beard


def picked(j, o: dict | None, id: str) -> str | None:
    """Jev's answer, or for a person one of the answers Jev thought likely. A visitor's own tap always stands."""
    return drawn(o, id, j.all[id]) if o and id in j.all and not j.policy(id).get("tapped") else j.pick(id)


def drawn(o: dict, id: str, odds: dict[str, float]) -> str | None:
    """Hair and beard where Jev is not sure: two bakers need not have the same. The person's own number draws one of the answers, each as often as Jev thought it likely."""
    top = max(odds, key=odds.get, default=None)
    if "skin" in o["to"]: return top          # somebody people know by sight has one hair and one way to dress
    if id == "hair" and odds.get("none", 0) < .5: odds = {k: p for k, p in odds.items() if k != "none"}; top = max(odds, key=odds.get, default=None)          # a bald head only where Jev means one
    if id == "hair" and odds.get("snakes", 0) < .5: odds = {k: p for k, p in odds.items() if k != "snakes"} or odds; top = max(odds, key=odds.get, default=None)          # nobody gets snakes on the head by chance
    if id == "hair" and o["to"].get("years") in YOUNG: odds = {k: p for k, p in odds.items() if k != "ring"}; top = max(odds, key=odds.get, default=None)          # nobody goes bald at nine
    if id == "hair" and odds.get("ring", 0) < .5 and measured(o)["sex"] > 0: odds = {k: p for k, p in odds.items() if k != "ring"} or odds; top = max(odds, key=odds.get, default=None)          # a grandmother loses her hair only where Jev means it
    if id == "hair_colour" and (grey := {"gray", "white"} & set(odds)) and sum(odds[k] for k in grey) < .3: odds = {k: p for k, p in odds.items() if k not in grey}; top = max(odds, key=odds.get, default=None)          # grey hair where the words speak of years, not by chance
    if top is None or odds[top] >= .75: return top
    if id == "beard" and (measured(o)["sex"] > 0 and not WHO[o["value"]].get("beard") or o["to"].get("years") in YOUNG): return "none"
    own = {"hair": "hair", "hair_colour": "hair_colours", "outfit": "outfits"}.get(id)
    if own and (own := (WHO[o["value"]].get("wears") or {}).get(own)): return one_of(o, id, own)          # a dwarf looks like a dwarf unless Jev is sure of something else
    if id == "beard" and WHO[o["value"]].get("beard") and odds.get("none", 0) < .5: odds = {k: p for k, p in odds.items() if k != "none"}
    if id == "hair_colour" and o["value"] in {HUMAN, "woman"}:          # what goes together in nature: dark skin comes with dark hair, unless Jev is sure
        tones = BOOK["tones"]["rows"]["skin"]; dark = shade(o, tones) >= len(tones) * .55
        if dark and (own := {k: p for k, p in odds.items() if k in {"black", "dark_brown", "gray", "white"}}) and sum(own.values()) > .05: odds = own
    rows = {k: p for k, p in odds.items() if p >= (.12 if id == "outfit" else .06)} or odds; at = chance_even(o["n"], id) * sum(rows.values())
    for k, p in rows.items():
        at -= p
        if at <= 0: return k
    return top
