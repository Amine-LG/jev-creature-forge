"""From Jev's answers to a creature. Pure arithmetic: no call, no clock, no chance. The same answers and the same library give the same creature.

  judged = {"library", "description", "answers": {id: {option: p}}, "asked": {id: {level, region, ask, options: {key: text}}}, "numbers": {id: n}, "instead": {id: option}}

  1. base       the animal, the mixture or the body that carries everything
  2. shapes     what sits on each region, with the one exchange of the last round
  3. surface    skin, colours, pattern, growth, and the genes that make its character
  4. words      what was written about single parts, last, because words win over taste

Every order is carried out at once on the creature as it stands, and what came of it becomes `did` in the row of its decision.
No name of an animal, a part or an entry decides anything here: entries say themselves what they build (`build`) and what they set (`sets`).
"""
from __future__ import annotations

import re
from copy import deepcopy

from . import library
from .asked import have
from .clothes import dressed
from .crosses import HUMAN
from .errors import InvalidOperation
from .revise import COUNTS, PARTS, SCALES, WHOSE, a as an, called, facts, hard, really, revise, there, valid
from .rules import RULES, acts, policy
from .species import library as animals

QUIET = {"unsaid", "none", "nobody", "not_mentioned", None}
PEOPLE = {HUMAN, "woman"}
OWNER = {"head": "head", "body": "torso", "arms": "front_limbs", "legs": "hind_limbs", "skin": "skin", "coat": "skin", "tail": "tail"}      # what a mixture is made of from the start; the rest is put on afterwards
LISTS = {"skin": "skins", "colour": "colours", "second_colour": "colours", "pattern": "patterns", "growth": "growths", "size": "sizes", "weight": "weights", "age": "ages", "temper": "tempers", "voice": "voices", "movement": "movements", "dance": "dances", "habitat": "habitats"}
TOUCH = {"blended": 4, "stacked": 2, "swapped": 1}                                              # how far the two skins of a mixture grow into each other
SIZE = {"large": 1.6, "very_large": 2.4, "small": .6}; STEP = {"bit_more": 1.2, "more": 1.45, "much_more": 2.0, "bit_less": 1 / 1.2, "less": 1 / 1.45, "much_less": .5}
NUMBERS = ("one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve")
GROWN, WIDER = {"small": .5, "large": 1.6, "very_large": 2.6}, {"small": .72, "large": 1.38, "very_large": 1.7}
GROWN_SKIN = {"fur", "wool", "feathers", "scales", "bare_skin"}                                 # what an animal wears by itself; everything else is a wish of its own
DETAIL = {"colour", "made", "size", "count", "kind", "whose"}
DID = {"purpose": "Every later question was asked with this in mind.", "job": "Then Jev was asked which shape does this best.", "stands": "Only bodies that stand like this were offered.", "moves": "The body was chosen with this in mind.", "senses": "The body was chosen with this in mind.",
       "temper": "It moves and looks at you like this.", "voice": "This is how it sounds.", "movement": "This is how it walks.", "dance": "This is how it dances.", "habitat": "This is where it stands.", "age": "Its skin and its shape show this.", "size": "It stands this tall.", "weight": "Its body is this heavy.",
       "skin": "This covers its body.", "colour": "This is its main colour.", "second_colour": "This is the colour below.", "pattern": "This runs over its body.", "growth": "This grows on it."}
DID |= dict.fromkeys(("feeling", "feature", "believable"), DID["purpose"])


class Judged:
    """The answers, read by one rule. An option somebody tapped takes the place of the winner."""
    def __init__(self, judged: dict, lib: dict):
        self.judged, self.lib = judged, lib; self.all, self.asked, self.instead = judged.get("answers") or {}, judged.get("asked") or {}, judged.get("instead") or {}
        self.rule: dict[str, tuple] = {}; self.did: dict[str, list[str]] = {}; self.part: dict[str, str] = {}; self.notes: list[str] = []

    def policy(self, id: str) -> dict:
        q = self.asked.get(id) or {}; p = policy(self.all.get(id) or {}, q.get("of") or len(q.get("options") or {})); own = self.instead.get(id)
        return {**p, "winner": own, "second": p["winner"] if own != p["winner"] else p["second"], "state": "clear", "tapped": True} if own else p

    def pick(self, id: str) -> str | None:
        w = self.policy(id)["winner"]; return None if w in QUIET else w

    def pair(self, id: str) -> tuple[str, str | None, float]:
        """The winner, and the second when it was nearly as good, with the share the second should have."""
        q = self.policy(id); p = self.all.get(id) or {}; two = q["second"] if q["state"] == "close" and q["second"] not in QUIET else None
        return q["winner"], two, round(p[two] / (p[two] + p[q["winner"]]), 3) if two else 0.0


def animal(j: Judged, key: str | None) -> str | None:
    """An answer that names an animal: directly, or as the first, second or third one of the words."""
    n = {"first": 1, "second": 2, "third": 3}.get(key); key = j.pick(f"animal_{n}") if n else key
    return key if key in PEOPLE or key in animals() else None


def named(j: Judged) -> list[str]: return [x for x in dict.fromkeys(animal(j, j.pick(f"animal_{n}")) for n in (1, 2, 3)) if x]


def blend(one: list[dict], two: list[dict], share: float) -> list[dict] | None:
    """Two builds as one, when they differ only in a colour or in how far something grows. Anything else cannot be mixed."""
    if len(one) != len(two): return None
    out = []
    for a, b in zip(one, two):
        rest = lambda o: {k: v for k, v in o.items() if k not in {"value", "by", "to"}}
        if rest(a) != rest(b): return None
        if a == b: out.append(a)
        elif a["do"] == "paint" and not {a["value"], b["value"]} & {"darker", "lighter"}: out.append({**a, "and": b["value"], "by": share})
        elif a["do"] == "scale" and ("by" in a) == ("by" in b): k = "by" if "by" in a else "to"; out.append({**a, k: round(a[k] ** (1 - share) * b[k] ** share, 4)})
        else: return None
    return out


class Site:
    """The creature while it is being put together."""
    edited = False                                              # see edits.py: there a creature stands already, and the words can be about it as it is now
    def __init__(self, j: Judged, genome: dict, decisions: list[dict]):
        from .phenotype import described
        self.j, self.genome, self.ph, self.orders = j, genome, described(genome, decisions), []

    def do(self, id: str, orders: list[dict], who: str = "jev", did: str | None = None) -> bool:
        """Carry out the orders of one decision. `did` tells it in the words of the library; the words of the visitor get the sentences of the builder, with what could only be done nearly."""
        done = False
        for o in orders:
            o = {**o, "who": "you" if id in self.j.instead else who, "id": id}
            if not valid([o]): raise InvalidOperation(f"The library asks for something that cannot be built: {o}")
            report: list[dict] = []; ph = revise(self.ph, [o], report); r = report[-1]; told = self.j.did.setdefault(id, [])
            if r["done"]: self.ph = ph; self.orders.append(o); self.j.part.setdefault(id, r["part"]); done = True
            if who == "words": told += [t for t in (r.get("text"), r["note"]) if t]; self.j.notes += [r["note"]] if r["done"] and r["note"] else []
        if did and who != "words": self.j.did[id] = [did]
        return done


    def relative(self, kind: str, part: str, key: str) -> list[dict]: return []

    def same(self, id: str, part: str) -> None: ...


def places(region: str, ph: dict, lib: dict) -> list[str]:
    """The parts of this creature that a region means: "back" is its wings when it has wings."""
    if region == "skin": return ["coat"]
    parts = [p for p in (lib["regions"].get(region) or {}).get("parts") or [region] if p in PARTS]; return [p for p in parts if there(ph, p)] or parts[:1]


def known(j: Judged) -> dict[int, str]:
    """The part each animal of a mixture is recognised by. No two get the same one: the more certain answer has it, the other takes its next. What the words say about a part stands."""
    said = {id[6:] for id, q in j.asked.items() if id.startswith("whose_") and q.get("level") == 2 and j.pick(id)}; out: dict[int, str] = {}
    for n in sorted((n for n in (1, 2, 3) if f"known_{n}" in j.all), key=lambda n: (-max(j.all[f"known_{n}"].values(), default=0), n)):
        id = f"known_{n}"; first = j.policy(id)["winner"]; ranked = [first, *sorted((k for k in j.all[id] if k != first), key=lambda k: (-j.all[id][k], k))]
        if first in said: j.did[id] = ["Your words already say whose this part is."]; continue
        if part := next((k for k in ranked if k not in out.values() and k not in said), None):
            out[n] = part
            if part != first: j.rule[id] = ("one_each", first, part)
    return dict(sorted(out.items()))


def base(j: Judged) -> tuple[list[dict], str]:
    """The orders that make the body everything else sits on, and the decision they come from."""
    if body := j.pick("body"): return j.lib["bodies"][body]["build"], "body"
    who = named(j)
    if not who: return [], "animal_1"
    if len(who) == 1: return [{"do": "whole", "from": who[0]}], "animal_1"
    owners = dict.fromkeys(WHOSE, animal(j, j.pick("whose_body")) or who[0])
    for region, owner in OWNER.items():
        if x := animal(j, j.pick(f"whose_{region}")): owners[owner] = x
    if x := animal(j, j.pick("whose_back")) or animal(j, j.pick("whose_crown")): owners["extras"] = x
    for n, part in known(j).items():
        if n <= len(who) and (place := OWNER.get(part) or ("extras" if part in {"wings", "horns"} else None)):
            if (was := animal(j, j.pick(f"whose_{part}"))) not in {None, who[n - 1]}: j.rule[f"whose_{part}"] = ("known", was, who[n - 1]); j.did[f"whose_{part}"] = [""]
            owners[place] = who[n - 1]; j.did[f"known_{n}"] = ["So this part comes from it."]
    other = next((x for x in owners.values() if x != owners["torso"]), None); return [{"do": "whole", "from": owners["torso"], **({"with": other, "owners": owners} if other else {})}], "joined" if "joined" in j.all else "animal_1"


def start(j: Judged, orders: list[dict]) -> tuple[dict, list[dict]]:
    """The first order lays the body down: a measured one, or one the builder makes from a plan. The rest is done to it."""
    first, rest = orders[0], orders[1:]
    if first["do"] == "whole":
        genome = facts(first["from"], first.get("with"), first.get("owners")); way = j.pick("stands") if first.get("with") else None       # how a mixture stands follows from none of its animals: a centaur has four legs, a goat man two
        plans = [b["build"][0] for b in j.lib["bodies"].values() if b["stands"][0] == way and b["build"][0].get("scheme")]
        if plans and genome["body_scheme"] not in {p["scheme"] for p in plans}: genome |= {"body_scheme": plans[0]["scheme"], "leg_count": plans[0]["legs"]}
        if way: j.did["stands"] = ["Its body is put together so that it stands like this."]
        if (how := j.pick("joined")) in TOUCH and first.get("with"): genome["cross_spread"] = TOUCH[how]; j.did["joined"] = ["The two skins run deep into each other." if TOUCH[how] == 4 else "The two skins meet in a sharp line." if not TOUCH[how] else "The two skins meet where the bodies are joined."]
        return genome, rest
    if first["do"] == "body_plan": return {"concept_type": "invented", "sources": [], **{gene: first[k] for k, gene in (("scheme", "body_scheme"), ("legs", "leg_count"), ("alien", "body_idea")) if k in first}}, rest
    raise InvalidOperation("The first order of a body has to lay it down.")


def shapes(j: Judged, site: Site) -> None:
    """The shape Jev chose for each region. The one that suits least is exchanged once, unless somebody tapped it."""
    lib = j.lib; weak = sorted((j.all[f"fits_{r}"].get("yes", 0), r) for r in lib["regions"] if f"fits_{r}" in j.all and not {f"shape_{r}", f"fits_{r}"} & set(j.instead)); worst = weak[0][1] if weak and weak[0][0] < .5 and j.pick(f"better_{weak[0][1]}") else None
    for region, row in lib["regions"].items():
        for id in (f"shape_{region}", f"better_{region}"):
            key = j.pick(id)
            if key is None: continue
            if id.startswith("better_") and region != worst: j.did[id] = ["Not needed: another part suited less." if weak and weak[0][0] < .5 else "Not needed: it suits."]; continue
            if region == worst and id.startswith("shape_"): j.rule[id] = ("once", key, j.pick(f"better_{region}")); continue
            if key == library.OWN: j.did[id] = ["It keeps the one this body has by nature."]; continue
            if key == library.WITHOUT:
                site.do(id, [{"do": p, "on": False} for p in places(region, site.ph, lib) if there(site.ph, p)], did=f"So there is nothing on its {row['called']}."); j.did.setdefault(id, ["This body has none by nature."]); continue
            if key not in lib[row["file"]]: raise InvalidOperation(f"The library has no {key} any more.")
            site.do(id, lib[row["file"]][key]["build"], did=f"{'These are' if row.get('many') else 'This is'} its {row['called']} now.")
    if worst: j.did[f"fits_{worst}"] = ["It suited least of all, so it was exchanged once."]


def surface(j: Judged, site: Site) -> None:
    for id in ("skin", "colour", "second_colour", "pattern", "growth", "size", "weight", "age"):
        first, second, share = j.pair(id); rows = j.lib.get(LISTS[id]) or {}
        if first in QUIET or first not in rows: continue
        orders, did = deepcopy(rows[first].get("build") or []), DID.get(id)
        if id in {"pattern", "growth"} and not any(o.get("value") != "none" for o in orders): did = "So it was left plain."
        if second in rows and (both := blend(orders, rows[second].get("build") or [], share)) and both != orders: orders, did = both, f"Two answers were nearly equal, so it is between them. {did}"
        if id == "second_colour": orders = [{**o, "part": "belly"} if o.get("part") == "coat" else o for o in orders]                    # the second colour is the one below
        ink = next((o["value"] for o in (j.lib.get("colours") or {}).get(j.pick("second_colour"), {}).get("build", []) if o["do"] == "paint"), None)
        if id == "pattern" and ink: orders = [{**o, "color": ink} if o["do"] == "pattern" and o["value"] != "none" else o for o in orders]
        site.do(id, orders, did=did)
    if (x := j.pick("usual_size")) in GROWN: by = GROWN[x]; site.do("usual_size", [{"do": "scale", "part": "size", "by": by}, *lean(by)], did="Smaller than others of its kind, with a larger head on lighter legs." if by < 1 else "Bigger than others of its kind, with a smaller head on heavier legs.")
    if (x := j.pick("usual_weight")) in WIDER: site.do("usual_weight", [{"do": "scale", "part": "weight", "by": WIDER[x]}], did=f"It is {'thinner' if WIDER[x] < 1 else 'heavier'} than others of its kind.")
    if site.genome.get("metres"): site.do("size", lean(site.genome["metres"]), did=DID["size"])


def lean(by: float) -> list[dict]:
    """What size does to a body, as in nature: the small have large heads and eyes on thin legs, giants small heads on thick ones."""
    b = min(12.0, max(.08, by)); return [{"do": "scale", "part": p, "by": round(b ** k, 3)} for p, k in (("head", -.13), ("eyes", -.10), ("weight", .09)) if abs(b ** k - 1) > .02]


def genes(j: Judged) -> tuple[dict, list[dict]]:
    """What the entries set by themselves: its temper, its age, how it moves, sounds and dances, where it stands."""
    out, decisions, carries = {}, [], []
    for id, file in LISTS.items():
        key = j.pick(id); entry = (j.lib.get(file) or {}).get(key)
        if entry is None: continue
        wants = entry.get("build") if isinstance(entry.get("build"), dict) else {}; manner = wants.get("manner") or entry.get("mood") or {}
        sets = {**(entry.get("sets") or {}), **{k: v for k, v in manner.items() if isinstance(v, str)}, **({"home": wants["habitat"]} if "habitat" in wants else {})}
        for gene, value in sets.items(): out[gene] = value; decisions.append({"gene": gene, "value": value, "origin": "inferred", "id": id, "probabilities": j.all[id]})
        if numbers := {k: v for k, v in manner.items() if not isinstance(v, str)}: carries.append(numbers)
        if entry.get("metres"): _, second, share = j.pair(id); other = (j.lib[file].get(second) or {}).get("metres"); out["metres"] = round(entry["metres"] ** (1 - share) * other ** share, 3) if other else entry["metres"]
    if carries: out["carriage"] = {k: round((carries[0].get(k, .5) + 2 * carries[-1].get(k, .5)) / 3, 3) for k in carries[-1]}                    # its temper is felt, the way it moves is seen: the second counts twice
    return out, decisions


ORDER = ("clothes", "shell", "body", "neck", "legs", "feet", "arms", "tail", "coat", "wings", "horns", "head", "trunk", "tusks", "muzzle", "beak", "ears", "eyes", "mane", "belly", "back", "fin")      # a body before what sits on it, the whole coat before a single place
HOLDS = {"head": ("ears", "eyes", "horns", "beak", "muzzle", "mane", "tusks", "trunk"), "body": ("belly", "back"), "legs": ("feet",)}      # parts that are part of another one
COMES = ("arms", "legs", "feet", "neck", "belly", "back", "coat")                              # what a person's body brings along


def words(j: Judged, site: Site) -> None:
    """What was written about single parts, against the creature as it stands: first which parts there are and whose, then how many, then what they are like."""
    lib, mixture, gone = j.lib, len(named(j)) > 1 and not site.edited, set(); spoken = dict.fromkeys(x for kind, _, x in (id.partition("_") for id in j.all) if x and (kind in DETAIL or kind == "speaks" and j.pick(f"speaks_{x}")))
    where = lambda x: ["clothes"] if x == "clothes" else [x] if x in PARTS else places(x, site.ph, lib); place = lambda x: ORDER.index(x) if x in ORDER else ORDER.index((lib["regions"][x].get("parts") or [x])[0]) if x in lib["regions"] else 0
    said = lambda x: j.pick(f"speaks_{x}"); sure = lambda x: 1 - (j.all.get(f"speaks_{x}") or {}).get("unsaid", 0); asked = lambda x: [k for k in ("size", "colour", "made", "count") if j.pick(f"{k}_{x}")]
    def rule(name: str, x: str, was=None, became=None) -> None: gone.add(x); id = f"speaks_{x}"; j.rule[id] = (name, was or "yes", became); j.did.setdefault(id, [])
    if said("body") == "yes" and animal(j, j.pick("whose_body")) in PEOPLE:
        for x in COMES:
            if said(x) == "yes" and animal(j, j.pick(f"whose_{x}")) in {None, animal(j, j.pick("whose_body"))} and not asked(x): rule("with_body", x)
    if said("head") == "no": [rule("goes_along", x) for x in HOLDS["head"] if said(x)]
    if said("beak") == "yes" == said("muzzle"): rule("same_part", "muzzle")
    for x in sorted((x for x in spoken if x not in gone), key=lambda x: (x not in {"clothes", "body"} and j.pick(f"kind_{x}") is None, place(x))):
        parts, says, n = where(x), said(x), j.policy(f"count_{x}")["winner"]; who, kind = animal(j, j.pick(f"whose_{x}")), j.pick(f"kind_{x}"); id = f"count_{x}" if n == "none" else f"speaks_{x}"
        if not parts: continue
        if x == "clothes":
            if says or j.pick("colour_clothes"): site.do("speaks_clothes", [{"do": "dress", **({"on": False} if says == "no" else {})}], "words")
        elif says == "no" or n == "none" and says != "yes": gone.add(x); site.do(id, [{"do": p, "on": False} for p in parts if there(site.ph, p)] or [{"do": parts[0], "on": False}], "words")
        elif who and not (mixture and x in OWNER): site.do(f"whose_{x}", [{"do": really(parts[0], who), "from": who}], "words")
        elif kind and x in lib["regions"]: site.do(f"kind_{x}", lib[lib["regions"][x]["file"]][kind]["build"], "words")
        elif says == "yes" and n not in NUMBERS and not there(site.ph, parts[0]): site.do(id, [{"do": parts[0], "on": True}], "words")
        elif says == "yes" and site.edited and there(site.ph, parts[0]) and not asked(x) and not any(j.pick(f"kind_{r}") for r, row in lib["regions"].items() if x in (row.get("parts") or [])) and not any(said(y) for y in HOLDS.get(x, ())): site.same(id, parts[0])
    for id, n in (j.judged.get("numbers") or {}).items():
        if (x := j.pick(id)) and (part := next((p for p in where(x) if p in COUNTS), None)): site.do(id, [{"do": "count", "part": part, "n": int(n)}], "words")
    values = lambda x: {j.pick(f"made_{x}"), j.pick(f"colour_{x}")} - {None}; ink = {j.pick("pattern_colour")} - {None}
    for x in sorted((x for x in spoken if x not in gone), key=lambda x: (x != "coat", place(x))):
        if not (parts := where(x)): continue
        part, n, who = parts[0], j.policy(f"count_{x}")["winner"], animal(j, j.pick(f"whose_{x}")); part = really(part, who) if who and part in PARTS else part; number = NUMBERS.index(n) + 1 if n in NUMBERS else 20 if n == "more" else None
        if number and part in COUNTS and number != have(site.ph, part): site.do(f"count_{x}", [{"do": "count", "part": part, "n": number}], "words")
        if (size := j.pick(f"size_{x}")) and part in SCALES: site.do(f"size_{x}", [{"do": "scale", "part": part, **({"to": SIZE[size]} if size in SIZE else {"by": round(STEP[size], 4)})}], "words")
        for id, files in ((f"made_{x}", ("skins", "growths")), (f"colour_{x}", ("colours",))):
            key = j.pick(id); file = next((f for f in files if key in (lib.get(f) or {})), None); build = lib[file][key]["build"] if file else site.relative(id.partition("_")[0], part, key)
            if not key or not build: continue
            if site.edited and (any(key in values(y) and said(y) and sure(x) < sure(y) for y in HOLDS.get(x, ())) or x == "coat" and id.startswith("colour") and key in ink): j.rule[id] = ("smaller_part", key, None); j.did[id] = []; continue
            if file == "skins" and (who and key in GROWN_SKIN or key == "fur" and part == "mane"): j.rule[id] = ("with_owner", key, None); j.did[id] = []; continue
            site.do(id, [{**o, **({"part": "all" if part == "coat" and o["do"] == "over" else part} if o["do"] in {"paint", "cover", "over"} else {})} for o in build], "words")


def decent(j: Judged, site: Site) -> None:
    """A fixed rule, not a judgment: where a person's skin or figure would show, there are clothes."""
    entry = j.lib["bodies"].get(j.pick("body")) or {}
    if entry.get("wears") and site.do("decent", [{"do": "dress", "on": True, "part": "body"}], "code", RULES["decent"]): j.rule["decent"] = ("decent", None, "clothes")
    if not site.ph.get("clothes") and dressed(site.ph, False, site.ph["cover"] == "skin" and not hard(site.ph)) and site.do("decent", [{"do": "dress"}], "code", RULES["decent"]): j.rule["decent"] = ("decent", None, "clothes")
    if site.ph.get("clothes") and not j.pick("colour_clothes") and (shade := (j.lib.get("colours") or {}).get(j.pick("garment"))): site.do("garment", [{**o, "part": "clothes"} for o in shade["build"]], did="Its clothes have this colour.")


def rows(judged: dict, level: int | None = None, lib: dict | None = None, j: Judged | None = None) -> list[dict]:
    """The decisions as the page shows them. Without a finished creature `did` says only what is certain already."""
    lib = lib or library.load(); j = j or Judged(judged, lib); out = []
    for id, q in j.asked.items():
        if id not in j.all or level is not None and q.get("level") != level: continue
        p = j.policy(id); stem, _, x = id.partition("_"); written = q["words"] if "words" in q else stem in {"kind", "group", "animal", "speaks", "number"} or stem in DETAIL and x
        if p["winner"] in QUIET and written and id not in {"kind", "group_1", "animal_1"}: continue                  # what the words do not mention is no decision
        texts = q.get("options") or {}; top = sorted(j.all[id].items(), key=lambda kv: (-kv[1], kv[0])); shown = [kv for kv in top[:6] if kv[1] >= .01 or kv[0] == p["winner"]]
        row = {"id": id, "level": q.get("level"), "region": q.get("region"), "ask": q["ask"], "options": [{"key": k, "text": texts.get(k, k), "p": round(v, 3)} for k, v in shown], "winner": p["winner"], "second": p["second"], "state": p["state"],
               "source": "tap" if p.get("tapped") else "words" if written else "jev", "did": " ".join(dict.fromkeys(f"{t.rstrip('.')}." for t in j.did.get(id, []))) or DID.get(id) or DID.get(stem if stem == "job" else "", ""), "part": j.part.get(id)}
        if q.get("only"): acts(row, "only", None, p["winner"]); row["did"] = f"{RULES['only']} {row['did']}".strip()
        if id in j.rule: acts(row, *j.rule[id]); row["did"] = f"{RULES[j.rule[id][0]]} {row['did']}".strip()
        out.append(row)
    for id in j.rule:                                                # what a fixed rule did without a question
        if id not in j.all: out.append(acts({"id": id, "level": None, "region": None, "ask": "A fixed rule", "options": [], "winner": None, "second": None, "state": "clear", "did": " ".join(j.did[id]), "part": j.part.get(id)}, *j.rule[id]))
    return out


def nearly(j: Judged) -> None:
    """Where Jev said that no place on offer is really the right one, the closest was taken, and the visitor is told."""
    if j.policy("habitat_fits")["winner"] == "no": text = "None of my places is really where it belongs, so I chose the closest."; j.did["habitat_fits"] = [text]; j.notes.append(text)


def compile(judged: dict, lib: dict | None = None) -> dict:
    """{"genome", "decisions", "rows", "notes"}: everything the builder needs, and what became of every decision."""
    lib = lib or library.load(); j = Judged(judged, lib); orders, by = base(j)
    if not orders: raise InvalidOperation("Nothing in these answers can carry a body.")
    plan, rest = start(j, orders); made, decisions = genes(j); genome = {**plan, **made}; site = Site(j, genome, decisions)
    if made.get("metres"): site.ph["height_m"] = made["metres"]
    for n in (1, 2, 3):
        if (x := animal(j, j.pick(f"animal_{n}"))) and x in animals() and j.pick(f"animal_{n}_same") == "no": j.did[f"animal_{n}_same"] = [f"I do not know that animal well, so the closest one I have measured stands in: {an(called(x))}"]; j.notes.append(f"{j.did[f'animal_{n}_same'][0]}.")
    site.do(by, rest); j.did[by] = ["Everything else sits on this body." if by == "body" else "It starts from the measured body."]; j.part[by] = "body"
    shapes(j, site); surface(j, site)
    for n, part in known(j).items():                                 # a trunk, a beak or a shell is no region of its own: it is put on the finished body
        if part not in OWNER and part not in {"wings", "horns"} and n <= len(named(j)): site.do(f"known_{n}", [{"do": part, "from": named(j)[n - 1]}], did="So this part comes from it.")
    words(j, site); decent(j, site); nearly(j)
    genome["built"] = site.orders; genome["judged"] = judged; return {"genome": genome, "decisions": decisions, "rows": rows(judged, None, lib, j), "notes": list(dict.fromkeys(j.notes))}


def exchanged(genome: dict, id: str, option: str, lib: dict | None = None) -> dict:
    """What if another answer had won? The same answers with one winner exchanged. What was changed by hand since then stays."""
    judged = deepcopy(genome.get("judged") or {})
    if option not in ((judged.get("answers") or {}).get(id) or {}): raise InvalidOperation("Jev did not weigh that answer, so it cannot be switched without a new question.")
    judged["instead"] = {**(judged.get("instead") or {}), id: option}; new = compile(judged, lib); new["genome"].update({k: genome[k] for k in ("edits", "card", "changes") if k in genome}); return new


ID = re.compile(r"[a-z0-9_.:-]{1,80}")


def sound(judged) -> bool:
    """Whether saved answers that come back from a browser have the shape compile() reads. What they ask for is checked order by order."""
    if not isinstance(judged, dict) or set(judged) - {"library", "description", "answers", "asked", "numbers", "instead", "reworked"} or not isinstance(judged.get("description", ""), str) or len(judged.get("description", "")) > 1000: return False
    answers, asked, numbers, instead = (judged.get(k) or {} for k in ("answers", "asked", "numbers", "instead"))
    if not all(isinstance(x, dict) and len(x) <= 400 and all(isinstance(k, str) and ID.fullmatch(k) for k in x) for x in (answers, asked, numbers, instead)): return False
    share = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 1
    return (all(isinstance(a, dict) and len(a) <= 300 and all(isinstance(k, str) and len(k) <= 300 and share(v) for k, v in a.items()) for a in answers.values())
            and all(isinstance(q, dict) and isinstance(q.get("ask"), str) and len(q["ask"]) <= 4000 and q.get("level") in {None, 1, 2, 3, 4, 5} and (q.get("region") is None or isinstance(q["region"], str)) and isinstance(q.get("options") or {}, dict) and all(isinstance(t, str) and len(t) <= 600 for t in (q.get("options") or {}).values()) for q in asked.values())
            and all(isinstance(n, int) and not isinstance(n, bool) and 0 <= n <= 1000 for n in numbers.values()) and all(isinstance(v, str) for v in instead.values()))
