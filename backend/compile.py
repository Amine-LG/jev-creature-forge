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

import logging
import re
from copy import deepcopy

from .hair import human_head, styles as hair_styles
from . import library
from .asked import have
from .clothes import NOTHING, PLACES, WORN_EVER, an as some, dressed, what_it_is
from .crosses import HUMAN
from .errors import InvalidOperation
from .revise import COUNTS, PARTS, SCALES, WHOSE, a as an, called, donor, facts, hard, really, revise, there, valid
from .questions import ANIMALS, BY_NAME, REAL, ROLE, SHAPES, chosen, clash, design_of, kind_of, near, the, weighed, whole
from .rules import HALF, LEAD, RULES, acts, policy
from .species import library as animals

log = logging.getLogger("creature")
QUIET = {"unsaid", "none", "nobody", "not_mentioned", None}
PEOPLE = {HUMAN, "woman"}
OWNER = {"head": "head", "body": "torso", "arms": "front_limbs", "legs": "hind_limbs", "skin": "skin", "coat": "skin", "tail": "tail"}      # what a mixture is made of from the start; the rest is put on afterwards
LISTS = {"skin": "skins", "colour": "colours", "second_colour": "colours", "pattern": "patterns", "growth": "growths", "size": "sizes", "weight": "weights", "age": "ages", "temper": "tempers", "voice": "voices", "movement": "movements", "dance": "dances", "habitat": "habitats", "expression": "expressions"}
TOUCH = {"blended": 4, "stacked": 2, "swapped": 1}                                              # how far the two skins of a mixture grow into each other
SIZE = {"large": 1.6, "very_large": 2.4, "small": .6}; STEP = {"bit_more": 1.2, "more": 1.45, "much_more": 2.0, "bit_less": 1 / 1.2, "less": 1 / 1.45, "much_less": .5}
NUMBERS = ("one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve")
GROWN, WIDER = {"small": .5, "large": 1.6, "very_large": 2.6}, {"small": .72, "large": 1.38, "very_large": 1.7}
GROWN_SKIN = {"fur", "wool", "feathers", "scales", "bare_skin", "shell"}                               # what an animal wears by itself; everything else is a wish of its own
DETAIL = {"colour", "pattern", "named", "made", "size", "count", "kind", "whose"}
DISTINCT = .38                                              # two colours closer than this look like one from across the room
DID = {"purpose": "Every later question was asked with this in mind.", "job": "Then Jev was asked which shape does this best.", "stands": "Only bodies that stand like this were offered.", "moves": "The body was chosen with this in mind.", "senses": "The body was chosen with this in mind.",
       "temper": "It moves and looks at you like this.", "voice": "This is how it sounds.", "movement": "This is how it walks.", "dance": "This is how it dances.", "habitat": "This is where it stands.", "age": "Its skin and its shape show this.", "size": "It stands this tall.", "weight": "Its body is this heavy.",
       "skin": "This covers its body.", "colour": "This is its main colour.", "second_colour": "This is the colour below.", "pattern": "This runs over its body.", "growth": "This grows on it."}
DID |= dict.fromkeys(("feeling", "feature", "believable"), DID["purpose"])


LIKED = .3                             # a thing is worn when wearing something is likelier than nothing, and this one thing has at least this share, or when hardly anything speaks for nothing


class Judged:
    """The answers, read by one rule. An option somebody tapped takes the place of the winner."""
    def __init__(self, judged: dict, lib: dict):
        self.judged, self.lib = judged, lib; self.all, self.asked, self.instead = judged.get("answers") or {}, judged.get("asked") or {}, judged.get("instead") or {}
        self.design = chosen(judged, lib) if self.all.get("design") else {}                    # what the design that is built takes for each of its parts
        self.rule: dict[str, tuple] = {}; self.did: dict[str, list[str]] = {}; self.part: dict[str, str] = {}; self.notes: list[str] = []

    def policy(self, id: str) -> dict:
        q = self.asked.get(id) or {}; answer = self.all.get(id) or {}
        if id.startswith("worn_") and (self.all.get(f"names_{id[5:]}") or {}).get("yes", 0) > .5 and (self.all.get("beyond") or {NOTHING: 1}).get(NOTHING, 0) > .5: answer = {k: v for k, v in answer.items() if k != NOTHING} or answer          # the words name such a thing: "nothing" is no answer any more. Unless what they name cannot be made here: a guitar is not a book
        bare = id.startswith("worn_") and max((v for k, v in answer.items() if k != NOTHING), default=0) >= (LIKED if answer.get(NOTHING, 0) >= 1 / 3 else 0)      # "something or nothing?" comes before "which?"
        p = policy(answer, q.get("of") or len(q.get("options") or {}), (NOTHING,) if bare else QUIET); own = self.instead.get(id)
        return {**p, "winner": own, "second": p["winner"] if own != p["winner"] else p["second"], "state": "clear", "tapped": True} if own else {**p, "winner": mine, "second": p["winner"], "state": "clear", "design": True} if (mine := self.design.get(id)) and mine != p["winner"] else p

    def pick(self, id: str) -> str | None:
        w = self.policy(id)["winner"]; return None if w in QUIET else w

    def pair(self, id: str) -> tuple[str, str | None, float]:
        """The winner, and the second when it was nearly as good, with the share the second should have."""
        q = self.policy(id); p = self.all.get(id) or {}; two = q["second"] if q["state"] == "close" and q["second"] not in QUIET else None
        return q["winner"], two, round(p[two] / (p[two] + p[q["winner"]]), 3) if two else 0.0


def animal(j: Judged, key: str | None) -> str | None:
    """An answer that names an animal: directly, or as the first, second or third one of the words."""
    n = {"first": 1, "second": 2, "third": 3}.get(key); key = (None if j.pick("body") and j.pick(f"animal_{n}_same") == "no" else j.pick(f"animal_{n}")) if n else key          # an invented being takes a part only from an animal that is really meant
    return key if key in PEOPLE or key in animals() else None


def counts(j: Judged, n: int) -> bool:
    """Whether the nth animal gives this creature anything. Beside one real animal, another one only counts when the words take a part from it."""
    return n == 1 or kind_of(j.judged) != REAL or any(j.pick(id) == ANIMALS[n - 1] for id in j.all if id.startswith("whose_"))


def named(j: Judged) -> list[str]: return [x for x in dict.fromkeys(animal(j, j.pick(f"animal_{n}")) for n in (1, 2, 3) if counts(j, n)) if x]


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
    edited, whole = False, None                                              # see edits.py: there a creature stands already, and the words can be about it as it is now
    def __init__(self, j: Judged, genome: dict, decisions: list[dict]):
        from .phenotype import described
        self.j, self.genome, self.ph, self.orders = j, genome, described(genome, decisions), []

    def do(self, id: str, orders: list[dict], who: str = "jev", did: str | None = None) -> bool:
        """Carry out the orders of one decision. `did` tells it in the words of the library; the words of the visitor get the sentences of the builder, with what could only be done nearly."""
        done = False
        for o in orders:
            o = {**o, "who": "you" if id in self.j.instead else who, "id": id}
            if not valid([o]): log.error("The library asks for something that cannot be built, for %s", id); self.j.did.setdefault(id, []).append("I cannot build that yet, so I left it out."); continue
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
    """The part each animal of a mixture is recognised by. It moves a part only when the answer is clear and no surer answer says whose
    that part is, unless nothing else of this animal would be seen. What the words say about a part stands. No two animals get the same one: the more certain answer has it."""
    said = {id[6:] for id, q in j.asked.items() if id.startswith("whose_") and q.get("level") == 2 and j.pick(id)}; who = named(j); out: dict[int, str] = {}
    gives = {animal(j, j.pick(id)) for id in j.all if id.startswith("whose_")}
    for n in sorted((n for n in range(1, len(who) + 1) if f"known_{n}" in j.all), key=lambda n: (who[n - 1] in gives, -max(j.all[f"known_{n}"].values(), default=0), n)):      # who would not be seen at all chooses first
        id = f"known_{n}"; p = j.policy(id); part = p["winner"]; sure = j.all[id].get(part, 0); whose = j.all.get(f"whose_{part}") or {}; rival = j.pick(f"whose_{part}"); unseen = who[n - 1] not in gives
        if unseen: part = next((k for k in sorted(j.all[id], key=lambda k: (k != part, -j.all[id][k], k)) if k not in said and k not in out.values()), part)
        if p.get("tapped"): out[n] = part
        elif part in said: j.did[id] = ["Your words already say whose this part is."]
        elif not unseen and (p["state"] != "clear" or sure < .5): j.did[id] = ["No single part stands out, so this moved nothing."]
        elif not unseen and rival and animal(j, rival) != who[n - 1] and whose.get(rival, 0) > sure: j.did[id] = ["The answer about whose part this is was surer, so that one counts."]
        elif part in out.values(): j.rule[id] = ("one_each", part, None); j.did[id] = []
        else:
            out[n] = part
            if unseen: j.rule[id] = ("one_part", None, part)
    return dict(sorted(out.items()))


def base(j: Judged) -> tuple[list[dict], str]:
    """The orders that make the body everything else sits on, and the decision they come from."""
    if body := j.pick("body"): return j.lib["bodies"][body]["build"], "body"
    who = named(j)
    if not who: return [], "animal_1"
    if len(who) == 1: return [{"do": "whole", "from": who[0]}], "animal_1"
    mine = animal(j, whole(j.judged)); moved = next((who[n - 1] for n, part in known(j).items() if part == "body"), None); owners = dict.fromkeys(WHOSE, moved or animal(j, j.pick("whose_body")) or mine or who[0])      # what nobody was named for comes with the body
    if mine: j.did["rest"] = [f"So everything the words do not name is that of {the(mine)}."]
    for region, owner in OWNER.items():
        if x := animal(j, j.pick(f"whose_{region}")): owners[owner] = x
    if x := animal(j, j.pick("whose_back")) or animal(j, j.pick("whose_crown")): owners["extras"] = x
    halves(j, owners)
    for n, part in known(j).items():
        if j.rule.get("whose_body", ("",))[0] == "no_legs" and owners["torso"] == who[n - 1] and j.rule.get(f"known_{n}", ("",))[0] == "one_part": del j.rule[f"known_{n}"]; j.did[f"known_{n}"] = ["It gives its body already, so this moved nothing."]; continue
        if n <= len(who) and (place := OWNER.get(part) or ("extras" if part in {"wings", "horns"} else None)):
            if (was := animal(j, j.pick(f"whose_{part}"))) not in {None, who[n - 1]}: j.rule[f"whose_{part}"] = ("known", was, who[n - 1]); j.did[f"whose_{part}"] = []
            owners[place] = who[n - 1]; j.did[f"known_{n}"] = ["So this part comes from it."]
    other = next((x for x in owners.values() if x != owners["torso"]), None); return [{"do": "whole", "from": owners["torso"], **({"with": other, "owners": owners} if other else {})}], "joined" if "joined" in j.all else "animal_1"


def halves(j: Judged, owners: dict) -> None:
    """What "one half on top of another" and "it has no legs" mean for the body: the upper half has one owner, and what stands instead of legs belongs to the tail."""
    top, sure = owners["head"], lambda id: j.pick(id) and j.policy(id)["state"] == "clear"
    if j.pick("joined") == "stacked" and sure("joined") and top == owners["hind_limbs"] != (chest := owners["torso"]) and max((j.all.get("whose_body") or {}).values(), default=0) > max((j.all.get("whose_head") or {}).values(), default=0): top = owners["head"] = chest; j.rule["whose_head"] = ("halves", owners["hind_limbs"], chest); j.did["whose_head"] = []          # a satyr: the head goes with the half it sits on
    if j.pick("joined") == "stacked" and sure("joined") and top != owners["hind_limbs"]:
        for region in ("body", "arms"):
            if (was := owners[OWNER[region]]) != top and not sure(f"whose_{region}"): owners[OWNER[region]] = top; j.rule[f"whose_{region}"] = ("halves", was, top); j.did[f"whose_{region}"] = []
        low = owners["hind_limbs"]          # and the lower half comes with the whole of its end: a horse's tail, a scorpion's sting
        if (was := owners[OWNER["tail"]]) != low and not sure("whose_tail"): owners[OWNER["tail"]] = low; j.rule["whose_tail"] = ("halves", was, low); j.did["whose_tail"] = []
    low = owners["tail"]                     # an octopus has no tail, only arms to stand on: whoever is given "its tail" is given those
    if j.pick("whose_tail") and low != owners["hind_limbs"] and facts(low)["body_scheme"] == "ring_of_arms" and not sure("whose_legs"): owners["hind_limbs"] = low; j.did["whose_tail"] = [f"{the(low)[:1].upper() + the(low)[1:]} has no tail, so its ring of arms carries the creature."]
    if j.pick("whose_legs") == library.WITHOUT and sure("whose_legs") and owners["tail"] != owners["torso"]: owners["hind_limbs"] = owners["tail"]; j.did["whose_legs"] = ["It has no legs. What carries it comes with its tail."]
    elif j.pick("whose_legs") == library.WITHOUT and sure("whose_legs"):          # its tail comes from no other animal either: then the one that never had legs carries it, with its body too unless Jev is sure of the other
        if (bare := [a for a in named(j) if facts(a)["leg_count"] == "none"]) and owners["hind_limbs"] not in bare:
            owners["hind_limbs"] = bare[0]; j.did["whose_legs"] = [f"It has no legs. What carries it comes from {the(bare[0])}."]
            if (was := owners["torso"]) not in bare and not sure("whose_body"): owners["torso"] = bare[0]; j.rule["whose_body"] = ("no_legs", was, bare[0]); j.did["whose_body"] = [f"{the(was)[:1].upper() + the(was)[1:]} walks on legs. This one has none, so its body comes from {the(bare[0])}."]


def ways(lib: dict, way: str | None) -> list[dict]:
    """The builder's plans that stand like this. A measured body without legs shows by itself what it lies or swims on."""
    out = []
    for b in lib["bodies"].values():
        first = b["build"][0]
        if b["stands"][0] != way: continue
        if first.get("scheme"): out.append({"body_scheme": first["scheme"], "leg_count": first["legs"]})
        elif first["do"] == "whole" and (f := facts(first["from"]))["leg_count"] == "none": out.append({k: f[k] for k in ("body_scheme", "leg_count")})
    return out


def start(j: Judged, orders: list[dict]) -> tuple[dict, list[dict]]:
    """The first order lays the body down: a measured one, or one the builder makes from a plan. The rest is done to it."""
    first, rest = orders[0], orders[1:]
    if first["do"] == "whole":
        genome = facts(first["from"], first.get("with"), first.get("owners")); alone = whole(j.judged) and (first.get("owners") or {}).get("hind_limbs", first["from"]) == first["from"]; way = j.pick("stands") if first.get("with") and not alone and not (genome["body_scheme"] == "stacked_torso" and j.policy("stands")["state"] == "close") else None       # how a mixture stands follows from none of its animals: a centaur has four legs, a goat man two
        said = j.pick("stance") if len(named(j)) == 1 else None; plans = ways(j.lib, way or said)
        if plans and genome["body_scheme"] not in {p["body_scheme"] for p in plans} and not (genome["body_scheme"] == "stacked_torso" and genome["leg_count"] in {p["leg_count"] for p in plans}):          # the upper body of a person on the four legs of a horse stands on four legs already
            genome |= plans[0]
            if genome["leg_count"] == "four" and genome["body_scheme"] == "standing_on_legs" and genome.get("arm_count") == "two": genome["arm_count"] = "none"          # an ape on all fours walks on its arms
            if said:
                if facts(first["from"])["leg_count"] == "four" and plans[0]["leg_count"] == "two" and genome.get("arm_count") in {None, "none"}: genome["arm_count"] = "two"      # the front legs of a tiger that stands up are its arms
                j.did["stance"] = ["So it stands like this, and not in its usual way."]
        if alone: j.did["stands"] = [f"Not needed: {the(first['from'])} stands in its own way."]
        if way: j.did["stands"] = ["Its body is put together so that it stands like this."]
        if (how := j.pick("joined")) in TOUCH and first.get("with"): genome["cross_spread"] = TOUCH[how]; j.did["joined"] = ["The two skins run deep into each other." if TOUCH[how] == 4 else "The two skins meet in a sharp line." if not TOUCH[how] else "The two skins meet where the bodies are joined."]
        return genome, rest
    if first["do"] == "body_plan": return {"concept_type": "invented", "sources": [], **{gene: first[k] for k, gene in (("scheme", "body_scheme"), ("legs", "leg_count"), ("alien", "body_idea")) if k in first}}, rest
    raise InvalidOperation("The first order of a body has to lay it down.")


def second_look(j: Judged) -> str | None:
    """The one region that changes at the second look: a clear answer for another shape, ahead of the present one by LEAD or more. A tap decides."""
    gain = {}
    for r in j.lib["regions"]:
        id = f"again_{r}"; now, new = j.pick(f"shape_{r}"), j.pick(id)
        if new in {None, now} or f"shape_{r}" in j.instead: continue
        if id in j.instead: return r
        lead = j.all[id].get(new, 0) - j.all[id].get(now, 0)
        if j.policy(id)["state"] == "clear" and lead >= LEAD: gain[r] = lead
    return max(sorted(gain), key=gain.get) if gain else None


def shapes(j: Judged, site: Site) -> None:
    """The shape Jev chose for each region."""
    if j.design: return designed(j, site)
    other = second_look(j)                              # creatures from before there were designs
    for region in j.lib["regions"]:
        for id in (f"shape_{region}", f"again_{region}"):
            key = j.pick(id)
            if key is None: continue
            if id.startswith("again_") and region != other: j.did[id] = ["Jev chose it again." if key == j.pick(f"shape_{region}") else "Another shape came first, but not by enough to change it." if other is None else "Only one part is changed, and another one gained more."]; continue
            if region == other and id.startswith("shape_"): j.rule[id] = ("once", key, j.pick(f"again_{region}")); continue
            put(j, site, id, region, key)
    if other and not j.policy(f"again_{other}").get("tapped"): j.did[f"again_{other}"] = ["At a second look, Jev chose this instead.", *j.did.get(f"again_{other}", [])]


def put(j: Judged, site: Site, id: str, region: str, key: str) -> None:
    """One shape of the library on its region."""
    lib, row = j.lib, j.lib["regions"][region]
    if key == library.OWN: j.did[id] = ["It keeps the one this body has by nature."]; return
    if key == library.WITHOUT:
        site.do(id, [{"do": p, "on": False} for p in places(region, site.ph, lib) if there(site.ph, p)], did=f"So there is nothing on its {row['called']}."); j.did.setdefault(id, ["This body has none by nature."]); return
    if key not in lib[row["file"]]: raise InvalidOperation(f"The library has no {key} any more.")
    site.do(id, lib[row["file"]][key]["build"], did=f"{'These are' if row.get('many') else 'This is'} its {row['called']} now.")


def designed(j: Judged, site: Site) -> None:
    """The shapes of the design that came first. What the other designs would have had stays in the tree and says so."""
    k = design_of(j.judged); part = clash(j.judged); again = f"again_{part}"; marks = weighed(j.judged)
    for region in j.lib["regions"]:
        for id in (f"{name}_{region}" for name in SHAPES):
            if id in j.design: put(j, site, id, region, j.design[id])
            elif id in j.all: j.did[id] = ["This belongs to a design that was not chosen."]
    for id, key in j.design.items():
        was = j.policy(id)
        if part == id and j.pick(again) and not was.get("tapped"):
            if key == j.pick(again) and was.get("design"): j.rule[id] = ("clash", was["second"], key); j.did[again] = ["So this took its place."]
            else: j.did[again] = ["Jev chose it again."]
        elif was.get("design"): j.rule[id] = ("design", was["second"], key)
    if not j.policy("design").get("tapped"):
        j.did["design"] = [f"This one was built. {'It fits best.' if k == j.policy('design')['winner'] else 'Another one fits a little better, but this one is more surprising, or nothing in it goes against the rest.'}"]
        if k != j.policy("design")["winner"]: j.rule["design"] = ("design", j.policy("design")["winner"], k)
    else: j.did["design"] = ["This one was built."]
    j.did["surprise"] = ["Being surprising and still right counts half as much as fitting best."] if len(marks) > 1 else []
    for x in marks: j.did[f"against_{x}"] = ["Nothing had to change." if j.pick(f"against_{x}") is None else "So this part was chosen once more." if x == k else "That counted against this design."]


def one_family(j: Judged) -> bool:
    """Do the colours Jev thought of lie close together, as ember, orange and crimson do? Weighed by how sure it was of each."""
    from colorsys import rgb_to_hsv
    from .phenotype import COLORS
    odds = {k: v for k, v in (j.all.get("colour") or {}).items() if k in COLORS}; main = max(odds, key=odds.get, default=None)
    hue = lambda k: rgb_to_hsv(*(int(COLORS[k][i:i + 2], 16) / 255 for i in (0, 2, 4)))[:2]
    if not main or hue(main)[1] < .25: return False                                  # black, white and grey have no family
    near = sum(v for k, v in odds.items() if hue(k)[1] >= .25 and min(d := abs(hue(k)[0] - hue(main)[0]), 1 - d) < .12)
    return near >= .6 * sum((j.all.get("colour") or {}).values())


def apart(j: Judged) -> None:
    """A second colour that is the first one again is no second colour: then the likeliest one that can be told apart from it is taken."""
    from .phenotype import COLORS
    main, other = j.pick("colour"), j.pick("second_colour"); odds = j.all.get("second_colour") or {}
    if "body" not in j.all or main not in COLORS or other not in COLORS or j.policy("second_colour").get("tapped"): return
    rgb = lambda k: [int(COLORS[k][i:i + 2], 16) / 255 for i in (0, 2, 4)]; far = lambda k: sum(w * (a - b) ** 2 for w, a, b in zip((.9, 1.4, .7), rgb(k), rgb(main))) ** .5
    if far(other) < DISTINCT and (rest := [k for k in odds if k in COLORS and far(k) >= DISTINCT]): j.design["second_colour"] = max(rest, key=odds.get)


def surface(j: Judged, site: Site) -> None:
    apart(j)
    for id in ("skin", "colour", "second_colour", "pattern", "growth", "size", "weight", "age"):
        first, second, share = j.pair(id); rows = j.lib.get(LISTS[id]) or {}
        if first in QUIET or first not in rows: continue
        if id == "growth" and first != "clean" and not j.policy(id).get("tapped") and (j.all.get(id) or {}).get(first, 0) <= HALF: j.rule[id] = ("over_half", first, "clean"); j.did[id] = ["Nothing was put on it."]; continue
        orders, did = deepcopy(rows[first].get("build") or []), DID.get(id)
        if id in {"pattern", "growth"} and not any(o.get("value") != "none" for o in orders): did = "So it was left plain."
        if second in rows and (both := blend(orders, rows[second].get("build") or [], share)) and both != orders: orders, did = both, f"Two answers were nearly equal, so it is between them. {did}"
        if id == "second_colour" and "body" not in j.all and any(o.get("value") != "none" for o in (j.lib["patterns"].get(j.pick("pattern")) or {}).get("build", [])): j.did[id] = ["This is the colour of its pattern."]; continue
        if id == "second_colour" and site.ph["plan"].get("thing"): orders = [{**o, "part": p} if o.get("part") == "coat" else o for o in orders for p in ("arms", "legs", "eyes")]          # a thing has no belly: its limbs, its handle, its lid and its eyes show it
        if id == "second_colour": orders = [{**o, "part": "belly"} if o.get("part") == "coat" else o for o in orders]                    # the second colour is the one below
        ink = next((o["value"] for o in (j.lib.get("colours") or {}).get(j.pick("second_colour"), {}).get("build", []) if o["do"] == "paint"), None)
        if id == "pattern" and ink: orders = [{**o, "color": ink} if o["do"] == "pattern" and o["value"] != "none" else o for o in orders]
        if id == "pattern" and one_family(j): orders = [{**o, "near": True} if o["do"] == "pattern" and o["value"] == "flowing" else o for o in orders]          # a phoenix flows from red to gold; only what has no colour of its own takes them all
        site.do(id, orders, did=did)
    if (x := j.pick("usual_size")) in GROWN: by = GROWN[x]; site.do("usual_size", [{"do": "scale", "part": "size", "by": by}, *lean(by)], did="Smaller than others of its kind, with a larger head on lighter legs." if by < 1 else "Bigger than others of its kind, with a smaller head on heavier legs.")
    if (x := j.pick("usual_weight")) in WIDER: site.do("usual_weight", [{"do": "scale", "part": "weight", "by": WIDER[x]}], did=f"It is {'thinner' if WIDER[x] < 1 else 'heavier'} than others of its kind.")
    if site.genome.get("metres"): site.do("size", lean(site.genome["metres"]), did=DID["size"])


def marks(j: Judged, site: Site) -> None:
    """A pattern the words name, in the colour they name for it: green spots on a red fox."""
    if not (entry := (j.lib.get("patterns") or {}).get(j.pick("pattern_coat"))): return
    paint = next((o["value"] for o in ((j.lib.get("colours") or {}).get(j.pick("pattern_colour")) or {}).get("build", []) if o["do"] == "paint"), None); inked = bool(paint) and any(o["do"] == "pattern" and o["value"] != "none" for o in entry["build"])
    site.do("pattern_coat", [{**o, "color": paint} if inked and o["do"] == "pattern" else o for o in entry["build"]], "words", did=DID["pattern"])
    if inked: j.did["pattern_colour"] = ["This is the colour of its pattern."]


def lacking(j: Judged, site: Site) -> None:
    """What the animal that was meant has and its stand-in has not. Of two kinds of the same part only the surer one is put on."""
    for n in (1, 2, 3):
        id, done = f"lacks_{n}", set()
        if id not in j.all or not counts(j, n): continue
        if (x := j.pick(f"animal_{n}")) in animals() and called(x).lower() in str(j.judged.get("description") or "").lower(): j.did[id] = ["Not needed: it is one of the kind I have measured."]; continue
        for key in near(j.judged, id):
            entry = (j.lib.get("traits") or {}).get(key); part = (entry or {}).get("part") or next((o["part"] for o in (entry or {}).get("build") or [] if o.get("part")), key)
            if not entry: j.did.setdefault(id, ["So nothing was added."]); continue
            if part in done: continue
            done.add(part)
            if (own := animal(j, j.pick(f"whose_{part}"))) and own != j.pick(f"animal_{n}"): j.did.setdefault(id, [f"Its {part} comes from {the(own)}, so nothing was added."]); continue
            if part == "tail" and site.ph["plan"].get("rise") and not any(l["role"] == "leg" for l in site.ph["plan"]["limbs"]): j.did.setdefault(id, ["It stands on its tail, which is long enough for that already."]); continue
            if entry.get("part") in PARTS and there(site.ph, part): j.did[id] = ["It has that already."]
            else: site.do(id, entry["build"])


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
    if droop := ((j.lib["tempers"].get(j.pick("temper")) or {}).get("mood") or {}).get("droop"): out["carriage"] = {**(out.get("carriage") or {}), "droop": droop}          # hanging one's head is seen in full, however it walks
    return out, decisions


ORDER = ("clothes", "shell", "body", "neck", "legs", "feet", "arms", "tail", "coat", "wings", "horns", "head", "trunk", "tusks", "muzzle", "beak", "ears", "eyes", "mane", "belly", "back", "fin")      # a body before what sits on it, the whole coat before a single place
HOLDS = {"head": ("ears", "eyes", "horns", "beak", "muzzle", "mane", "tusks", "trunk"), "body": ("belly", "back"), "legs": ("feet",)}      # parts that are part of another one
COMES = ("arms", "legs", "feet", "neck", "belly", "back", "coat")                              # what a person's body brings along


def own_colour(j: Judged) -> bool:
    """Whether the animal that is built carries the named colour in its own name: a red fox is red, a grey wolf is not the red wolf that was asked for."""
    wearer = next(iter(named(j)), None); entry = (j.lib.get("colours") or {}).get(j.pick("named_colour")); name = f"{wearer} {the(wearer)}".lower().replace("_", " ").split() if wearer else []
    return not entry or not wearer or bool(set(entry.get("called") or ()) & set(name))


def only_a_name(j: Judged) -> bool:
    """Whether the sentence is nothing but the name of the animal that is built. "A great horned owl" says nothing about horns."""
    wearer = next(iter(named(j)), None); said = " ".join(re.findall(r"[^\W_]+", str(j.judged.get("description") or "").lower()))
    return bool(wearer) and re.sub(r"^(a|an|the) ", "", said) in {wearer.replace("_", " ").lower(), " ".join(re.findall(r"[^\W_]+", the(wearer).removeprefix("the ").lower()))}


def words(j: Judged, site: Site) -> None:
    """What was written about single parts, against the creature as it stands: first which parts there are and whose, then how many, then what they are like."""
    if not site.edited and only_a_name(j):
        for id in j.all:
            if id.startswith("speaks_") and j.pick(id): j.did[id] = ["That word belongs to the animal's name. It has the parts such an animal has."]
        return
    lib, mixture, gone = j.lib, len(named(j)) > 1 and not site.edited, set(); spoken = dict.fromkeys(x for kind, _, x in (id.partition("_") for id in j.all) if x and (kind in DETAIL or kind == "speaks" and j.pick(f"speaks_{x}")))
    where = lambda x: ["clothes"] if x == "clothes" else [x] if x in PARTS else places(x, site.ph, lib); place = lambda x: ORDER.index(x) if x in ORDER else ORDER.index((lib["regions"][x].get("parts") or [x])[0]) if x in lib["regions"] else 0
    said = lambda x: j.pick(f"speaks_{x}"); sure = lambda x: 1 - (j.all.get(f"speaks_{x}") or {}).get("unsaid", 0); asked = lambda x: [k for k in ("size", "colour", "made", "count") if j.pick(f"{k}_{x}")]
    written = set(re.findall(r"[a-z]+", str(j.judged.get("description") or "").lower()))          # "green glass" is green as well as glass
    whose = lambda x: animal(j, j.pick(f"whose_{x}")); along: dict[str, str] = {}; body = site.whole or (whose("body") if said("body") == "yes" and whose("body") in PEOPLE else None)
    if mixture and (giver := whose("feet")) and j.policy("whose_legs")["state"] == "clear" and whose("legs") not in {None, giver}: along["feet"] = "with_legs"
    for x in [x for x in spoken if x in PARTS and x not in {"body", *along} and (said(x) or site.whole)]:                            # what comes with something bigger is no order of its own; what was said about its looks still counts
        holder = next((y for y in HOLDS if x in HOLDS[y] and said(y)), None)
        if holder and said(holder) == "no": gone.add(x); along[x] = "goes_along"
        elif said(x) != "yes" and not site.whole: continue
        elif site.whole == "mixture" or body and (site.whole or x in COMES) and whose(x) in {None, body}: along[x] = "with_body"
        elif holder and whose(x) and whose(x) == whose(holder): along[x] = "goes_along"
        elif x == "muzzle" and (said("beak") == "yes" or whose(x) and really(x, whose(x)) != x and said(really(x, whose(x))) == "yes"): along[x] = "same_part"
    for x, name in along.items():
        for id in {f"speaks_{x}", f"whose_{x}"} & set(j.all): j.rule[id] = (name, j.policy(id)["winner"], whose("legs") if name == "with_legs" else None); j.did.setdefault(id, [])
    for x in sorted((x for x in spoken if x not in along), key=lambda x: (x not in {"clothes", "body"} and j.pick(f"kind_{x}") is None, place(x))):
        parts, says, n = where(x), said(x), j.policy(f"count_{x}")["winner"]; who, kind = whose(x), j.pick(f"kind_{x}"); id = f"count_{x}" if n == "none" and says != "no" else f"speaks_{x}"
        if not parts: continue
        if x == "clothes":
            if says == "no" or (says or j.pick("colour_clothes")) and not site.ph.get("clothes"): site.do("speaks_clothes", [{"do": "dress", **({"on": False} if says == "no" else {})}], "words")
        elif says == "no" and x == j.pick("in_place") and missing(j): j.did[id] = ["What should take its place cannot be made, so it stays."]
        elif says == "no" or n == "none" and says != "yes": gone.add(x); site.do(id, [{"do": p, "on": False} for p in parts if there(site.ph, p)] or [{"do": parts[0], "on": False}], "words")
        elif who and not (mixture and x in OWNER and not (x == "tail" and other_tail(site.ph, who))): site.do(f"whose_{x}", [{"do": really(parts[0], who), "from": who}], "words")
        elif kind and x in lib["regions"]:
            if (lent := next((y for y in lib["regions"][x].get("parts") or [x] if said(y) == "yes" and whose(y)), None)) and not j.policy(f"kind_{x}").get("tapped") and (site.edited or not (mixture and lent in OWNER) or there(site.ph, where(lent)[0])):          # whose it is says more than what it is like, when that part is really there
                j.did[f"kind_{x}"] = [f"This part comes from the animal you named: {lent}."]; continue
            if any(j.pick(f"kind_{y}") and j.policy(f"kind_{y}")["state"] == "clear" and sure(y) - sure(x) > LEAD for y in HOLDS.get(x, ())) and not j.policy(f"kind_{x}").get("tapped"): j.rule[f"kind_{x}"] = ("seen_first", kind, None); j.did[f"kind_{x}"] = []; continue
            site.do(f"kind_{x}", lib[lib["regions"][x]["file"]][kind]["build"], "words")
        elif says == "yes" and n not in NUMBERS and not there(site.ph, parts[0]): site.do(id, [{"do": parts[0], "on": True}], "words")
        elif says == "yes" and there(site.ph, parts[0]) and not asked(x) and not any(j.pick(f"kind_{r}") for r, row in lib["regions"].items() if x in (row.get("parts") or [r])) and not any(said(y) for y in HOLDS.get(x, ())): site.same(id, parts[0])
    for id, n in (j.judged.get("numbers") or {}).items():
        if (x := j.pick(id)) and (part := next((p for p in where(x) if p in COUNTS), None)): site.do(id, [{"do": "count", "part": part, "n": int(n)}], "words")
    values = lambda x: {j.pick(f"made_{x}"), j.pick(f"colour_{x}")} - {None}; ink = {j.pick("pattern_colour")} - {None}
    for x in sorted((x for x in spoken if x not in gone), key=lambda x: (x != "coat", place(x))):
        if not (parts := where(x)): continue
        part, n, who = parts[0], j.policy(f"count_{x}")["winner"], animal(j, j.pick(f"whose_{x}")); part = really(part, who) if who and part in PARTS else part; number = NUMBERS.index(n) + 1 if n in NUMBERS else 20 if n == "more" else None
        if x in along and site.whole and number == (have(site.ph, "legs") or 0) + (have(site.ph, "arms") or 0): j.did[f"count_{x}"] = ["Its arms and legs together are that many."]; continue
        if number and part in COUNTS:
            if number != have(site.ph, part): site.do(f"count_{x}", [{"do": "count", "part": part, "n": number}], "words")
            elif x not in along and not who: site.same(f"count_{x}", part)
        if (size := j.pick(f"size_{x}")) and x == "coat" and site.edited and j.pick("grow"): j.rule[f"size_{x}"] = ("same_part", size, None); j.did[f"size_{x}"] = []      # "small" was heard once for all of it
        elif size and part in SCALES: site.do(f"size_{x}", [{"do": "scale", "part": part, **({"to": SIZE[size]} if size in SIZE else {"by": round(STEP[size], 4)})}], "words")
        for id, files in ((f"made_{x}", ("skins", "growths")), (f"colour_{x}", ("colours",))):
            key = j.pick(id); file = next((f for f in files if key in (lib.get(f) or {})), None); build = lib[file][key]["build"] if file else site.relative(id.partition("_")[0], part, key)
            if key == BY_NAME:
                if j.pick("body") or "colour" in j.all or own_colour(j): j.did[id] = ["So it keeps the colour this animal has."]; continue
                shade = j.pick("named_colour"); site.do("named_colour", lib["colours"][shade]["build"], "words"); j.rule[id] = ("other_animal", key, shade); j.did[id] = []; continue
            if not key or not build: continue
            made = f"made_{x}"
            if not site.edited and id.startswith("colour") and j.pick(made) and j.policy(made)["state"] == "clear" and j.all[made][j.pick(made)] - j.all[id].get(key, 0) > LEAD and not j.policy(id).get("tapped") and not set((lib["colours"].get(key) or {}).get("called") or ()) & written: j.rule[id] = ("covered", key, None); j.did[id] = []; continue
            if site.edited and x != "coat" and said("coat") == "yes" and key == j.pick(f"{id.partition('_')[0]}_coat"): j.rule[id] = ("goes_along", key, None); j.did[id] = []; continue
            if site.edited and (any(key in values(y) and said(y) and sure(x) < sure(y) for y in HOLDS.get(x, ())) or x == "coat" and id.startswith("colour") and key in ink): j.rule[id] = ("smaller_part", key, None); j.did[id] = []; continue
            if file == "skins" and (who and key in GROWN_SKIN or key == "fur" and part == "mane"): j.rule[id] = ("with_owner", key, None); j.did[id] = []; continue
            site.do(id, [{**o, **({"part": "all" if part == "coat" and o["do"] == "over" else part} if o["do"] in {"paint", "cover", "over"} else {})} for o in build], "words")


def other_tail(ph: dict, who: str) -> bool:
    """A body that brings a tail of its own kind (a bird's fan) would hide whose tail the words ask for: a tail with a shape of its own is then put on as a part."""
    theirs = (donor(who)["plan"].get("tail") or {}).get("part"); mine = (ph["plan"].get("tail") or {}).get("part")
    return bool(theirs) and theirs != mine and not ph["plan"].get("ring") and not ph["plan"].get("rise") and theirs.startswith("tail_")


def decent(j: Judged, site: Site) -> None:
    """A fixed rule, not a judgment: where a person's skin or figure would show, there are clothes."""
    if site.ph["plan"].get("thing"): return
    entry = j.lib["bodies"].get(j.pick("body")) or {}
    if entry.get("wears") and site.do("decent", [{"do": "dress", "on": True, "part": "body"}], "code", RULES["decent"]): j.rule["decent"] = ("decent", None, "clothes")
    if not site.ph.get("clothes") and dressed(site.ph, False, site.ph["cover"] == "skin" and not hard(site.ph)) and site.do("decent", [{"do": "dress", "part": "body"}], "code", RULES["decent"]): j.rule["decent"] = ("decent", None, "clothes")
    if j.pick("dressed") == "yes": site.do("dressed", [{"do": "dress"}], did="So it wears clothes.") if not site.ph.get("clothes") else j.did.setdefault("dressed", ["It wears clothes already."])
    if site.ph.get("clothes") and not j.pick("colour_clothes") and (shade := (j.lib.get("colours") or {}).get(j.pick("garment"))): site.do("garment", [{**o, "part": "clothes"} for o in shade["build"]], did="Its clothes have this colour.")


def outfit(j: Judged, site: Site) -> None:
    """Which clothes, and of what. Only for whoever is dressed already: these two questions never dress anybody."""
    clothes, kind, stuff = site.ph.get("clothes"), j.pick("outfit"), j.pick("outfit_stuff")
    if not clothes or kind not in j.lib["garments"]: return
    usual = j.lib["garments"][kind]["stuff"]
    if stuff == usual or (stuff == "metal") != (usual == "metal"): stuff = None          # nobody sews a dress of iron, and armour is not sewn of silk
    orders = [{"do": "dress", "part": "clothes", "value": kind}] if kind != clothes.get("kind") else []
    if stuff and stuff != clothes.get("material"): orders.append({"do": "dress", "part": "clothes", "stuff": stuff})
    if orders: site.do("outfit", orders, did="Its clothes are of this kind.")


def locks(j: Judged, site: Site) -> None:
    """The hair and the beard Jev chose, on a human head."""
    colour = j.pick("hair_colour")
    for which in ("hair", "beard"):
        if which not in j.all: continue
        style = j.pick(which)
        if not human_head(site.ph): j.did[which] = ["Only a human head grows it, and this head is another kind."]; continue
        if not style or style == "none": j.did[which] = ["None."]; continue
        site.do(which, [{"do": which, "value": style, **({"color": colour} if colour else {})}], did=f"So it has {hair_styles(which)[style][0].lower()}{hair_styles(which)[style][1:]}.")
    if "hair_colour" in j.all: j.did["hair_colour"] = ["The colour of its hair." if site.ph.get("hair") or site.ph.get("beard") else "No hair to colour."]


def missing(j: Judged) -> str | None:
    """The word for an object that has to be on the creature and that nobody here can build."""
    what = j.pick("beyond"); return what if what not in {None, NOTHING} and j.pick("on_it") == "yes" else None


def beyond(j: Judged, site: Site | None = None) -> None:
    """What the words ask for and nobody here can build is said by its own word. The closest thing there is takes its place; a part it should have replaced stays."""
    what = j.pick("beyond"); near, part = j.pick("closest"), j.pick("in_place")
    if "closest" in j.all: j.did["closest"] = ["Nothing had to be replaced."]
    if "in_place" in j.all: j.did["in_place"] = ["No part had to make way."]
    if "on_it" in j.all: j.did["on_it"] = ["So it has to be there, or I say that I cannot make it." if j.pick("on_it") == "yes" else "So nothing of the kind is missing."]
    if what in {None, NOTHING}:
        j.did["beyond"] = ["Everything the words name can be made."]
        if site and part not in {None, NOTHING} and near in (j.lib.get("worn") or {}) and j.pick("on_it") == "yes" and j.policy("closest")["state"] == "clear":          # "a clock for a face": the thing is here, but no part can be made of it
            thing = some(what_it_is(near, j.lib["worn"])); has = any(w["id"] == near for w in site.ph.get("worn") or []) or site.do("closest", [{"do": "don", "value": near}], did="So it has this thing.")
            j.did["in_place"] = [f"I cannot make its {part} out of {thing} yet, so {'it carries one' if has else f'it keeps its own {part}'}."]; j.notes += j.did["in_place"]
    elif j.pick("on_it") != "yes": j.did["beyond"] = ["Your words do not say that it is on the creature."]
    else:
        kept = part if part not in {None, NOTHING} and site and there(site.ph, places(part, site.ph, j.lib)[0]) else None; row = j.lib["worn"].get(near) if j.lib and site and not kept else None
        held = {w["at"] for w in site.ph.get("worn") or []} if row else set()
        if row and (row["at"] not in held or any(w["id"] == near for w in site.ph["worn"])) and (any(w["id"] == near for w in site.ph.get("worn") or []) or site.do("closest", [{"do": "don", "value": near}], did="So this takes its place.")): then = f"so it has {some(what_it_is(near, j.lib['worn']))} instead, the closest thing I can make"
        elif kept: then = f"so it keeps its own {part}"; j.did["in_place"] = ["So this part stays as it is."]
        else: then = "so your creature has none"
        j.did["beyond"] = [f"I cannot make {some(what)} yet, {then}."]; j.notes += j.did["beyond"]


HIGH = {"snail": "it carries its house", "hump": "it has a hump", "plates": "tall plates stand", "quills": "needles grow"}                  # what stands so high that nothing hangs flat over it


def things(j: Judged, site: Site) -> None:
    """What it wears or holds: every place was judged by itself. Where something is likelier than nothing, the likeliest thing is put on, one at each place."""
    told = set(re.findall(r"[a-z]+", str(j.judged.get("description") or "").lower())); colours = j.lib.get("colours") or {}
    picked = {p: k for p in PLACES if (k := j.pick(f"worn_{p}")) and k != NOTHING}; most = sorted(picked, key=lambda p: -j.all[f"worn_{p}"].get(picked[p], 0))[:WORN_EVER]
    for place in PLACES:
        if place not in picked: j.did[f"worn_{place}"] = ["Nothing there."]
        if f"names_{place}" in j.all: j.did[f"names_{place}"] = ["So the likeliest thing of the kind was put on." if place in picked and j.pick(f"names_{place}") == "yes" else "So what suits it best was put on, if anything."]
        if f"tint_{place}" in j.all: j.did[f"tint_{place}"] = ["Nothing there to colour." if place not in most else "That colour, if it can have one." if j.pick(f"tint_{place}") in colours else "Its usual colour."]
    for place, what in picked.items():
        key = f"worn_{place}"; high = next((HIGH[b["kind"]] for b in site.ph["plan"].get("back") or [] if b.get("kind") in HIGH), None)
        if what in (j.lib.get("things", {}).get((j.lib["bodies"].get(j.pick("body")) or {}).get("thing")) or {}).get("is", []) and site.ph["plan"].get("thing"): j.did[key] = ["It is one itself, so it carries none."]; continue
        if j.lib["worn"][what].get("flat") and high and j.pick(f"names_{place}") != "yes": j.did[key] = [f"There is no room for it: {high} on its back."]; continue
        if place not in most: j.did[key] = ["It wears four things already, and was surer of each of them."]; continue
        tint = j.pick(f"tint_{place}"); colour = tint if tint in colours and not j.lib["worn"][what].get("keeps") else None; name = what_it_is(what, j.lib["worn"])
        order = {"do": "don", "value": what, **({"color": colour} if colour else {}), **({"named": True} if colour and told & set(colours[colour].get("called") or ()) else {})}          # a colour the visitor wrote is not moved to another shade
        if not site.do(key, [order], did=f"It {'holds' if place == 'hand' else 'wears'} {some(name)}."): j.did[key] = j.did.get(key) or ["This body cannot carry it."]


def clue(j: Judged, site: Site) -> None:
    """The one thing that gives its story away, where it wears and holds nothing yet: the likeliest that this body can carry, as long as it is likelier than nothing."""
    if "clue" not in j.all: return
    if site.ph.get("worn"): j.did["clue"] = ["It has something that tells of it already."]; return
    odds = j.all["clue"]; j.did["clue"] = ["Nothing was added."]
    for what in sorted((k for k, p in odds.items() if k in j.lib["worn"] and p > max(.2, odds.get(NOTHING, 0))), key=lambda k: -odds[k])[:4]:
        if site.do("clue", [{"do": "don", "value": what}], did=f"It has {some(what_it_is(what, j.lib['worn']))}."): return
        j.did["clue"] = ["This body cannot carry it."]


def rows(judged: dict, level: int | None = None, lib: dict | None = None, j: Judged | None = None) -> list[dict]:
    """The decisions as the page shows them. Without a finished creature `did` says only what is certain already."""
    lib = lib or library.load(); j = j or Judged(judged, lib); out = []; body, idle = lib["bodies"].get(j.pick("body")), "The body that was chosen brings its own or needs none, so this answer was not needed."
    if "meant" in j.all and "kind" not in j.instead and (kind := kind_of(judged)) != (was := j.policy("kind")["winner"]) and (kind != REAL or was == ROLE): j.rule["kind"] = ("meant" if kind != REAL else "still_animal", j.policy("kind")["winner"], kind); j.did["kind"] = []
    for id, q in j.asked.items():
        if id not in j.all or level is not None and q.get("level") != level: continue
        p = j.policy(id); stem, _, x = id.partition("_"); written = q["words"] if "words" in q else stem in {"kind", "group", "animal", "speaks", "number"} or stem in DETAIL and x and not (stem == "whose" and q.get("level") == 3 and "joined" in j.all)               # whose part a mixture has is judged, not written
        if p["winner"] in QUIET and written and id not in {"kind", "group_1", "animal_1"}: continue                  # what the words do not mention is no decision
        texts = q.get("options") or {}; top = sorted(j.all[id].items(), key=lambda kv: (-kv[1], kv[0])); shown = [kv for kv in top[:6] if kv[1] >= .01 or kv[0] == p["winner"]]
        row = {"id": id, "level": q.get("level"), "region": q.get("region"), "ask": q["ask"], "options": [{"key": k, "text": texts.get(k, k), "p": round(v, 3)} for k, v in shown], "winner": p["winner"], "second": p["second"], "state": p["state"],
               "source": "tap" if p.get("tapped") else "words" if written else "jev", "did": " ".join(dict.fromkeys(f"{t.rstrip('.')}." for t in j.did.get(id, []) if t.strip(" ."))) or DID.get(id) or (idle if stem == "job" and body and x not in body["has"] else DID["job"] if stem == "job" else ""), "part": j.part.get(id)}
        if q.get("ways"): row["ways"] = [{"ask": w["ask"], "options": [{"key": k, "text": texts.get(k, k), "p": round(v, 3)} for k, v in list(w["p"].items())[:3]]} for w in q["ways"]]
        if q.get("only"): acts(row, "only", None, p["winner"]); row["did"] = f"{RULES['only']} {row['did']}".strip()
        if id in j.rule: acts(row, *j.rule[id]); row["did"] = f"{RULES[j.rule[id][0]]} {row['did']}".strip()
        out.append(row)
    for id in j.rule:                                                # what a fixed rule did without a question
        if id not in j.all: out.append(acts({"id": id, "level": None, "region": None, "ask": "A fixed rule", "options": [], "winner": None, "second": None, "state": "clear", "did": " ".join(j.did[id]), "part": j.part.get(id)}, *j.rule[id]))
    return out


def look(j: Judged, site: Site) -> None:
    """The face that goes with its temper. A head that was chosen for its expression keeps it."""
    if made := j.pick("expression"):
        if made in (j.lib.get("expressions") or {}) and (site.ph["plan"].get("eyes") or {}).get("count"): site.do("expression", [{"do": "look", "value": made, "large": True}], did="This is the face it makes."); return
    face = (j.lib["tempers"].get(j.pick("temper")) or {}).get("face"); eyes = site.ph["plan"].get("eyes") or {}
    if face and site.ph["plan"].get("heads") and not {"open", "brow", "slant"} & set(eyes): site.do("temper", [{"do": "face", "value": face}], did=DID["temper"])


def nearly(j: Judged) -> None:
    """Where Jev said that no place on offer is really the right one, the closest was taken, and the visitor is told."""
    if j.policy("habitat_fits")["winner"] == "no": text = "None of my places is really where it belongs, so I chose the closest."; j.did["habitat_fits"] = [text]; j.notes += [text] if j.policy("habitat_fits")["state"] == "clear" else []


def compile(judged: dict, lib: dict | None = None) -> dict:
    """{"genome", "decisions", "rows", "notes"}: everything the builder needs, and what became of every decision."""
    lib = lib or library.load(); j = Judged(judged, lib); orders, by = base(j)
    if not orders: body = next(iter(lib["bodies"].values())); orders, by = body["build"], "body"; j.notes.append("Nothing in the answers could carry a body, so I started from the simplest one.")
    plan, rest = start(j, orders); made, decisions = genes(j); genome = {**plan, **made, "judged": judged}; site = Site(j, genome, decisions)          # marked from the start: the builder guesses nothing that Jev was asked
    if made.get("metres"): site.ph["height_m"] = made["metres"]
    for n in (1, 2, 3):
        if (j.pick("body") or not counts(j, n)) and j.pick(f"animal_{n}_same") == "no": j.did[f"animal_{n}_same"] = ["So nothing was taken from this animal."]; continue
        if (x := animal(j, j.pick(f"animal_{n}"))) and x in animals() and j.pick(f"animal_{n}_same") == "no":
            if called(x).lower() in str(judged.get("description") or "").lower(): j.did[f"animal_{n}_same"] = [f"There are many kinds of {called(x)}. I took the one I have measured."]; continue
            if len(named(j)) > 1 and all(j.pick(f"animal_{i}_same") == "no" for i, _ in enumerate(named(j), 1)): j.did[f"animal_{n}_same"] = [f"Only tales tell of it, so this half comes from {an(called(x))}."]; continue          # a griffin is no unknown eagle
            legend = (j.all.get("kind") or {}).get("being", 0) >= .25
            j.did[f"animal_{n}_same"] = [f"Only tales tell of it, so it starts from the closest animal I have measured: {an(called(x))}" if legend else f"I do not know that animal well, so the closest one I have measured stands in: {an(called(x))}"]; j.notes.append(f"{j.did[f'animal_{n}_same'][0]}.")
    site.do(by, rest); j.did[by] = ["Everything else sits on this body." if by == "body" else "It starts from the measured body."]; j.part[by] = "body"
    shapes(j, site); surface(j, site); lacking(j, site)
    for n, part in known(j).items():                                 # a trunk, a beak or a shell is no region of its own: it is put on the finished body
        if part not in OWNER and part not in {"wings", "horns"} and n <= len(named(j)): site.do(f"known_{n}", [{"do": part, "from": named(j)[n - 1]}], did="So this part comes from it.")
    words(j, site); marks(j, site); decent(j, site); outfit(j, site); locks(j, site); things(j, site); beyond(j, site); clue(j, site); look(j, site); nearly(j)
    if not site.ph["plan"].get("heads"):                             # the words took the head off after its shapes had been chosen
        for id, q in j.asked.items():
            if id.startswith(("shape_", "again_shape_")) and q.get("region") in {"head", "crown"}: j.did[id] = ["It has no head, so this is not to be seen."]; j.part.pop(id, None)
    if site.ph.get("clothes") and any(b.get("kind") == "shell" for b in site.ph["plan"].get("back") or []):
        for id, q in j.asked.items():
            if id.startswith(("shape_", "again_shape_")) and q.get("region") == "back": j.did[id] = ["Its clothes lie over it, so the shell itself is not to be seen."]
    genome["built"] = site.orders; return {"genome": genome, "decisions": decisions, "rows": rows(judged, None, lib, j), "notes": list(dict.fromkeys(j.notes))}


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
            and all(isinstance(q, dict) and isinstance(q.get("ask"), str) and len(q["ask"]) <= 4000 and q.get("level") in {None, 1, 2, 3, 4, 5, 6} and (q.get("region") is None or isinstance(q["region"], str)) and isinstance(q.get("options") or {}, dict) and all(isinstance(t, str) and len(t) <= 600 for t in (q.get("options") or {}).values()) for q in asked.values())
            and all(isinstance(w, dict) and set(w) == {"ask", "p"} and isinstance(w["ask"], str) and len(w["ask"]) <= 4000 and isinstance(w["p"], dict) and len(w["p"]) <= 6 and all(isinstance(k, str) and len(k) <= 300 and share(v) for k, v in w["p"].items()) for q in asked.values() for w in (q.get("ways") or [])[:9])
            and all(isinstance(n, int) and not isinstance(n, bool) and 0 <= n <= 1000 for n in numbers.values()) and all(isinstance(v, str) for v in instead.values()))
