"""From Jev's answers to a body plan: pure code, no model call, no animal names in the result.

Jev says what a creature does, where it lives, what it senses, eats, fears and is made of.
This module turns those answers into anatomy: which kinds of part, how many, how large, where they join.
Real animals appear only as measurements for single parts (how long a wolf's leg is), never as a whole body.

Every line of `why` says who decided it:
  words  the user's own words, which always win
  jev    an answer Jev gave
  code   a rule or default in this file
"""
from __future__ import annotations

from . import figures, forms
from .crosses import EARS, HUMAN, MIX, SPECIAL, body as anatomy_of, family
from .schemes import LEAPERS, OWLS, hard_bodied, human_build, low_and_long, restage, sculpted_head
from .species import NONE, families, library, measures
from . import bodies_air, bodies_land, bodies_low, bodies_water

# What each sculpted part is good at. Parts are chosen by these numbers, not by a name.
TAILS = {"canine": .3231, "feline": .50, "bear": .0526, "ungulate": .079, "equine": .25}          # how long the sculpted tails are, against head and body: grey wolf, lion, brown bear, red deer, horse
KITS = families("sculpted")
HEADS, TRUNKS, LEGS = ({k: tuple(v[part]) for k, v in KITS.items()} for part in ("head", "trunk", "legs"))           # length, breadth, bite; weight, reach, speed; strength, speed, hoof
MEASURED = families("measured_on")                        # whose proportions each part was sculpted to
FEATURES = families("features")                           # families whose own parts are not in the kit lend only numbers and features to the nearest part
SCALED = set(families("long_jaw"))                        # earless, long-jawed heads: the sculpted long-jawed head stands for all of these
NEAR = {k: tuple(v) for k, v in families("near").items()}          # which trunk and which legs come closest, and how long those legs are
# Families with books of their own (water: fish, whales, crabs, squid ...; land: insects, frogs, birds ...). A book has:
#   FEATURES  family -> what its animals lend to a foreign body, as above       NEAR  family -> nearest trunk and legs, as above
#   head(a, animal, natural) -> the name of a head part of its own, or None     HEAD_SIZE  head part -> its size beside the body
#   shape(plan, a, state)    lays the finished plan out for its own bodies, part by part and owner by owner; leaves every other plan alone
BOOKS = (bodies_water, bodies_land, bodies_air, bodies_low)
for book in BOOKS: FEATURES.update(book.FEATURES); NEAR.update(book.NEAR)
WORDS_ORIGIN = {"explicit", "edit"}

# The neutral answer to every question this module reads: what the forge builds when nobody has judged anything.
DEFAULTS = {
    "role": "wanderer", "medium": "land", "light_level": "bright", "main_sense": "sight", "mouth": "tear", "defence": "teeth_claws", "contact": "pads", "bearing": "level", "display": "plain",
    "menace": 2.0, "comfort": 2.0, "wear": 1.0, "quickness": 2.0, "temperament": "curious", "size": 2.0, "bulk": 2.0, "strangeness": 0.0, "habitat": "unspecified", "climate": "unspecified", "diet": "unspecified", "life_stage": "unspecified", "lifestyle": "unspecified", "condition": "unspecified",
    "species_like": NONE, "head_like": NONE, "coat_like": NONE, "limb_like": NONE, "appendage_like": NONE, "concept_type": "invented", "leg_count": "four", "arm_count": "none", "eye_count": "two", "wing_count": "two", "limb_layout": "muscular",
    "has_wings": False, "has_tail": True, "has_horns": False, "has_tusks": False, "has_ears": True, "has_fins": False, "has_visible_eyes": True, "surface": "fur", "primary_color": "brown", "secondary_color": "tan", "tail_style": "whip", "tail_length": 2.0, "horn_style": "curved", "wing_style": "feathered",
    "wing_scale": 2.0, "horn_scale": 2.0, "ear_scale": 2.0, "eye_scale": 2.0, "head_ratio": 2.0, "neck_length": 2.0, "torso_length": 2.0, "torso_width": 2.0, "leg_length": 2.0, "arm_length": 2.0, "muzzle_length": 2.0, "muzzle_width": 2.0, "head_shape": "blunt", "neck_adornment": "none", "adaptation": "none", "pattern": "solid",
    "cranial_detail": "plain", "movement": "walk", "body_plan": "quadruped", "expression": "alert", "translucent": False, "likeness": {}, "human_build": "human",
}
COUNT = {k: i for i, k in enumerate(("none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"))} | {"many": 8}
EXPLICIT, IMAGINED = (.45, .72, 1.0, 1.35, 1.7), (.68, .84, 1.0, 1.18, 1.38)


def clamp(v, a, b): return min(max(v, a), b)


def interpolate(table, v: float) -> float:
    v = clamp(float(v), 0, len(table) - 1); i = min(int(v), len(table) - 2)
    return table[i] + (table[i + 1] - table[i]) * (v - i)


def nearest(options: dict, want: tuple) -> str:
    return min(options, key=lambda k: sum((a - b) ** 2 for a, b in zip(options[k], want)))


def leaning(genome: dict, decisions: list[dict]) -> dict:
    """A body that is half way between two animals in every part looks like neither. So each part Jev called half way
    leans to the animal it found next most likely there, and both animals keep at least one part people can see."""
    sources = genome.get("sources") or []; parts = [f"owner_{p}" for p in ("head", "torso", "front_limbs", "hind_limbs")]
    mixed = [p for p in parts if genome.get(p) == MIX]
    if len(sources) < 2 or not mixed: return {}
    odds = {d["gene"]: d.get("probabilities") or {} for d in decisions if d.get("gene") in {*parts, "owner_skin"}}
    wearable = lambda s: bool(set(SPECIAL.get(s, ())) & {"trunk", "tusks", "shell"})                       # known by a part that fits on anybody: such an animal leaves the head to the other one when Jev sees both there
    out = {p: max(sources, key=lambda s: odds.get(p, {}).get(s, 0) + (.15 if p == "owner_head" and not wearable(s) and any(map(wearable, sources)) else 0)) for p in mixed}; seen = {out.get(p, genome.get(p)) for p in parts}
    for absent in [s for s in sources[:len(mixed)] if s not in seen][:1]:      # the part where the missing animal was the least unlikely becomes its own
        def share(p): return odds.get(p, {}).get(absent, 0) / (sum(odds.get(p, {}).get(s, 0) for s in sources) or 1)
        out["owner_torso" if absent == HUMAN and "owner_torso" in mixed else max(mixed, key=lambda p: (share(p), p == "owner_head"))] = absent
    if genome.get("owner_skin") == MIX and genome.get("cross_kind") == "blended": out["owner_skin"] = max(sources, key=lambda s: odds.get("owner_skin", {}).get(s, 0))
    fixed = {d.get("gene") for d in decisions if d.get("origin") in WORDS_ORIGIN}; torso = out.get("owner_torso", genome.get("owner_torso"))
    derived = {d.get("gene") for d in decisions if d.get("origin") == "derived"}                                # a likeness that only followed from the first animal follows the owner of that part
    asked = "judged" in genome                                                                            # since then Jev itself says whose chest it is and how the body stands
    if not asked and HUMAN in sources and HUMAN not in {out.get(p, genome.get(p)) for p in ("owner_head", "owner_torso")}: torso = out["owner_torso"] = HUMAN      # arms alone do not read as a person
    if not asked and torso == HUMAN and genome.get("body_scheme") == "standing_on_legs" and not fixed & {"leg_count", "arm_count", "body_scheme"}: out.update(body_scheme="upright_two_legs", leg_count="two", arm_count="two")      # half a person stands like one
    if genome.get("cross_kind") == "blended" and "owner_head" in out: out["ears_from"] = next((s for s in sources if s not in {out["owner_head"], HUMAN}), None)
    if out.get("owner_skin") not in {None, HUMAN} and "surface" not in fixed and not genome.get("unusual_material"): out["surface"] = anatomy_of(out["owner_skin"])["surface"]      # the coat that shows is the coat of the animal it leans to
    for likeness, part in (("head_like", "owner_head"), ("species_like", "owner_torso"), ("limb_like", "owner_hind_limbs"), ("coat_like", "owner_skin")):
        if part in out and (genome.get(likeness) in {None, NONE} or likeness in derived) and out[part] != HUMAN: out[likeness] = out[part]
    return out


class Answers:
    """Reads the genome and remembers who gave each answer."""
    def __init__(self, genome: dict, decisions: list[dict] | None):
        self.g = {**genome, **leaning(genome, decisions or [])}; self.origin = {d.get("gene"): d.get("origin") for d in decisions or []}; self.legacy = not decisions
        self.why: dict[str, list[dict]] = {}

    def __getitem__(self, key):
        v = self.g.get(key); return DEFAULTS.get(key) if v is None else v

    @staticmethod
    def name(source: str) -> str: return "human" if source == "human" else library()[source]["name"].lower() if source in library() else source

    def said(self, key) -> bool: return self.origin.get(key) in WORDS_ORIGIN

    def judged(self, key) -> bool: return key in self.g and self.origin.get(key) in {"inferred", "creative", "switched"}

    def source(self, key) -> str: return "words" if self.said(key) else "jev" if self.judged(key) else "code"

    def because(self, part: str, text: str, gene: str | None = None, kind: str | None = None):
        row = {"text": text, "kind": kind or (self.source(gene) if gene else "code"), "gene": gene}
        if row not in self.why.setdefault(part, []): self.why[part].append(row)

    def factor(self, key) -> float:
        """A score as a proportion: strong when the user said it, gentler when Jev imagined it."""
        v = self[key]
        if isinstance(v, bool) or not isinstance(v, (int, float)): return 1.0
        if self.said(key): return interpolate(EXPLICIT, v)
        return interpolate(IMAGINED, v) if self.judged(key) and self["concept_type"] in {"invented", "hybrid", "described"} else 1.0


def lead(answers: Answers, key: str) -> dict | None:
    """The real animal whose measurements inform one part, if Jev saw a likeness there."""
    name = answers[key]
    if name in {None, NONE} and key != "species_like": name = answers["species_like"]
    return library().get(name)


def kit(animal: dict | None, part: int = 0) -> str | None:
    """Which sculpted kit an animal is shaped from: its own family, or the one its row names in `like` (head:trunk:legs)."""
    if not animal: return None
    like = str(animal["axes"].get("like") or animal["family"]).split(":"); return like[min(part, len(like) - 1)]


def ratio(animal: dict, donor: str) -> dict[str, float]:
    """How one animal's part differs from the animal the donor part was sculpted to."""
    from .phenotype import axes_of
    key = next(k for k, v in library().items() if v is animal)
    return axes_of(key, MEASURED[donor]) if animal["measures"].get("body_cm") else {k: v for k, v in animal["axes"].items() if isinstance(v, (int, float))}


def person(plan: dict, a: Answers, state: dict) -> None:
    """A human trunk on two legs: sculpted ribs, arms and legs that belong together, whatever head it carries."""
    if a["body_scheme"] != "upright_two_legs" or a["owner_torso"] != HUMAN or plan.get("ring") or plan.get("rise"): return
    build = human_build(a); old = plan["trunk"]; mine = a["owner_hind_limbs"] in {HUMAN, None, "none", MIX}; leg = next((l for l in plan["limbs"] if l["role"] == "leg"), None)
    plan["trunk"] = {"part": f"{'trunk' if a.said('arm_count') and a['arm_count'] == 'none' else 'bust'}_{build}", "size": 1.0, "length": round(old["length"] ** .5, 3), "width": old["width"], "depth": old["depth"], "neck": {"length": old["neck"].get("length", 1.0), "girth": 1.0}, "arms": {"drop": .30, "bend": .22}}
    plan["limbs"] = [{"part": f"hind_{build}", "at": 0.0, "role": "leg", "length": round(a.factor("leg_length"), 3), "thick": round(old["width"] ** .5, 3), "foot": 1, "splay": 0.0, "spread": 1.0}] if mine or not leg else [{**leg, "at": 0.0, "splay": 0.0, "under": True, "thick": .62, "root": .35, "foot": min(1.15, leg.get("foot", 1))}]
    if not mine and leg:                                        # the coat starts at the hips, so the person ends at the waist
        plan["trunk"]["owner"] = 1; plan["heads"][0]["owner"] = int(a["owner_head"] != a["owner_hind_limbs"]); state["owners"] = {"first": a["owner_hind_limbs"], "second": HUMAN, "seam": "waist"}
    head = plan["heads"][0]; plan["back"] = [b for b in plan["back"] if not mine]; plan.pop("stand", None)
    if head["part"] not in {"head_human", "head_woman"}: head["size"] = round(head["size"] * (.60 if head["part"] == "head_bear" else .72), 3); plan["trunk"]["neck"]["length"] = round(plan["trunk"]["neck"]["length"] * (1.35 if head["part"] == "head_bear" else 1.1), 3)
    if a["owner_tail"] in {HUMAN, None, "none"}: plan.pop("tail", None)
    a.why["body"] = []; a.because("body", "A person's trunk and arms, upright on two legs", "body_scheme"); a.why["legs"] = []; a.because("legs", "Two human legs" if mine else f"Two legs of {a.name(a['owner_hind_limbs'])}", "owner_hind_limbs")


def perched(plan: dict, a: Answers, state: dict) -> None:
    """An owl on its feet: its own round body with the wings folded into it, unless the words ask for open wings."""
    if a["body_scheme"] != "winged_two_legs" or a["owner_torso"] not in OWLS or a.said("wing_scale") or a.said("wing_style") or a["movement"] == "soar" and a.said("movement") or not plan["limbs"]: return
    old = plan["trunk"]; plan["trunk"] = {"part": "trunk_owl", "size": 1.5, "pitch": .45, "width": round(old["width"] / 1.2, 3), "depth": round(old["depth"] / 1.05, 3)}; state["folded"] = True
    if plan["heads"][0]["part"] == "head_owl": plan["heads"][0]["size"] = 1.5
    for l in plan["limbs"]: l.update(at=.25, length=round(l["length"] * .75, 3), thick=round(l["thick"] * .8, 3))


def two_skins(plan: dict, a: Answers, state: dict) -> None:
    """A head that belongs to another animal keeps its own skin, and the two grow into each other at the neck."""
    head, trunk = a["owner_head"], a["owner_torso"]
    if state["owners"] or a["concept_type"] != "hybrid" or head == trunk or {head, trunk} & {None, "none", MIX} or a["owner_skin"] == head or plan.get("ring") or plan.get("rise"): return
    state["owners"] = {"first": a["owner_skin"] if a["owner_skin"] not in {None, "none", MIX} else trunk, "second": head, "seam": "neck"}; plan["heads"][0]["owner"] = 1


def leaping(plan: dict, a: Answers, state: dict) -> None:
    """The stance of a kangaroo, on any body: long feet flat on the ground, knees high beside the belly, a deep heavy rear, a light
    chest with two small hands, and a thick tail that carries weight like a third leg."""
    legs, arms = [l for l in plan["limbs"] if l["role"] == "leg"], [l for l in plan["limbs"] if l["role"] == "arm"]
    if len(legs) != 1 or not state.get("leaps") or plan.get("ring") or plan.get("rise") or not plan["trunk"]["part"].startswith("trunk_") or plan["trunk"]["part"] in {"trunk_owl", "trunk_arachnid"}: return
    trunk, leg = plan["trunk"], legs[0]; fore = leg["part"].replace("hind_", "fore_")
    trunk.update(pitch=.78, length=round(trunk["length"] * .86, 3), hips=round(trunk.get("hips", 1) * 1.30, 3), chest=round(trunk.get("chest", 1) * .84, 3), depth=round(trunk["depth"] * 1.04, 3)); trunk["neck"].update(pitch=-.10, girth=round(trunk["neck"]["girth"] * .86, 3))
    leg.update(at=0.0, splay=0.0, hop=True, length=round(.94 * leg["length"], 3), thick=round(1.30 * leg["thick"], 3), foot=round(1.05 * leg.get("foot", 1), 3), spread=1.12)
    plan["limbs"] = [leg] + [{"part": l["part"] if l["part"].startswith("fore_") else fore, "at": l.get("at", 1.0), "role": "arm", "length": round(.50 * a.factor("arm_length"), 3), "thick": round(.62 * l.get("thick", 1), 3), "foot": round(.80 * l.get("foot", 1), 3), "swing": .75 - .2 * i, "spread": 1.05} for i, l in enumerate(arms)]
    if plan.get("tail") and str(plan["tail"].get("part")).startswith("tail_") and not a.said("tail_style"): plan["tail"].update(part="tail_feline", thick=2.7, length=round(1.05 * a.factor("tail_length"), 3), lift=-.10)
    a.because("legs", "Stands like a leaper: long feet flat on the ground, knees high, the tail as a third leg", "owner_hind_limbs")


def standing(plan: dict, a: Answers, state: dict) -> None:
    """Whoever stands on two legs with free arms is built upright: shoulders above hips, hips above feet, arms that hang from a
    broad chest. The frame is the upright trunk of the kit; its weight, head, coat and legs stay the creature's own."""
    trunk, legs, arms = plan["trunk"], [l for l in plan["limbs"] if l["role"] == "leg"], [l for l in plan["limbs"] if l["role"] == "arm"]
    if plan.get("ring") or plan.get("rise") or trunk["part"].split("_")[0] == "bust" or len(legs) != 1 or legs[0].get("hop") or not arms or arms[0]["part"] == "flipper" or trunk.get("pitch", 0) <= .5: return
    leg, build = legs[0], a.factor("bulk"); heavy = clamp(trunk["width"] * trunk.get("chest", 1.0), .75, 1.75); strong = clamp(leg["thick"] ** .7 * (1.12 if a["role"] == "guardian" else 1), .8, 1.6)
    plan["trunk"] = {"part": f"bust_{human_build(a)}", "size": 1.0, "length": round(clamp(trunk["length"], .8, 1.3), 3), "beast": True, "width": round(1.16 * heavy, 3), "depth": round(clamp(1.22 * trunk["depth"] ** .7 * heavy ** .3, .95, 1.6), 3), "chest": round(1.06 + .12 * (a["role"] == "guardian"), 3), "hips": 1.0, "neck": {"length": round(trunk["neck"]["length"], 3), "girth": 1.25}, "arms": {"drop": .24, "bend": .26, "thick": round(1.30 * strong, 3), "length": round(clamp(1.10 * a.factor("arm_length"), .7, 1.6), 3)}, **({"owner": trunk["owner"]} if trunk.get("owner") else {})}
    if leg["part"] == "hind_bear": leg["part"] = "hind_feline"          # a bear's hind leg is a pillar turned outward: under an upright body it reads as a boot
    leg.update(at=0.0, splay=0.0, under=True, length=round(max(leg["length"] * .82, .74 * min(1.0, a.factor("leg_length"))), 3), thick=round(.80 * clamp(leg["thick"], .8, 1.5), 3), root=round(.42 * heavy ** .5, 3), foot=round(min(1.15, leg.get("foot", 1) * 1.05), 3))
    plan["limbs"] = [leg] + [{"part": f"fore_{human_build(a)}", "on": "bust", "at": round(1 - .16 * i, 3), "role": "arm", "length": round(.95 * a.factor("arm_length"), 3), "thick": round(strong, 3), "foot": 1, "drop": .34 + .1 * i, "swing": .25 - .25 * i, "bend": .3, "spread": .95} for i in range(1, len(arms))]
    head = plan["heads"][0]; broad = head["part"] == "head_bear"          # the widest skull of the kit, on the thickest neck: it needs a smaller size and a longer neck to stand clear of the shoulders
    head["size"] = round(min(.98, head["size"] * (.68 if broad else .78)) if head["part"] not in {"head_human", "head_woman"} else head["size"], 3); plan["trunk"]["neck"]["length"] = round(plan["trunk"]["neck"]["length"] * (1 + .6 * max(0, head["size"] - .75) + .35 * broad), 3); plan["back"] = [{**b, "size": round(b["size"] * .8, 3)} for b in plan["back"]]
    if plan.get("tail") and plan["tail"].get("part") != "stalk": plan["tail"].update(lift=-.35, length=round(plan["tail"]["length"] * .8, 3))
    a.why["body"] = [w for w in a.why.get("body", []) if "Rears" not in w["text"] and "trunk" not in w["text"]]; a.because("body", "Stands upright: shoulders above the hips, hips above the feet", "body_scheme")


def design(genome: dict, decisions: list[dict] | None = None) -> tuple[dict, Answers, dict]:
    """The plan the assembler follows, the reasons, and the state other code needs (covering, posture, wear)."""
    a = Answers(genome, decisions); note = a.because
    natural = a["concept_type"] in {"ordinary", "modified"}
    state = {"crouch": 0.0, "wet": 0.0, "moss": 0.0, "scars": 0.0, "grey": 0.0, "hair": 1.0, "cover": None, "spines": 0}
    menace, comfort, quick = float(a["menace"]), float(a["comfort"]), float(a["quickness"]); bulk = a.factor("bulk") * a.factor("torso_width") ** .5
    head_from, limb_from, body_from = lead(a, "head_like"), lead(a, "limb_like"), lead(a, "species_like")
    horn_from = lead(a, "appendage_like")
    if body_from and limb_from and horn_from and not a.said("limb_like") and limb_from["family"] == horn_from["family"] != body_from["family"]: limb_from = body_from      # an animal borrowed for its antlers does not also lend its legs
    if not natural and a["concept_type"] != "hybrid": head_from = limb_from = body_from = None                       # an invented creature copies nobody
    # How far real measurements count: a named animal keeps them, a cross keeps them part by part.
    trust = .85 if natural else .7

    # --- head: what must the mouth do, and which sense leads?
    mouth = {"tear": (.52, .55, .72), "crush": (.35, .95, 1.0), "hook": (.10, .60, .45), "graze": (.92, .38, .2), "probe": (1.0, .15, .1), "strain": (.55, 1.0, .2), "swallow": (.55, .95, .55)}[a["mouth"]]
    want = list(mouth); sense = a["main_sense"]
    if sense == "smell": want[0] += .25
    if sense in {"sight", "night_sight", "hearing"}: want[0] -= .12
    want[1] += .06 * (comfort - 2); want[0] -= .07 * (comfort - 2); want[2] += .08 * (menace - 2)
    trait = FEATURES.get(head_from["family"], {}) if head_from else {}
    if head_from:
        own = HEADS.get(kit(head_from)) or trait.get("head")
        if own: want = [w + (o - w) * trust for w, o in zip(want, own)]
    own_head = trait.get("head") if "judged" in a.g and a["owner_head"] == a["head_like"] else None        # the head Jev gave to an animal is that animal's, whatever its mouth has to do
    head_part = kit(head_from) if head_from and kit(head_from) in HEADS and a["owner_head"] not in {None, NONE, MIX} else nearest(HEADS, tuple(own_head or want)); size = a.factor("head_ratio"); axes = {k: 0.0 for k in ("muzzle_length", "muzzle_width", "cheek_width", "ear_length", "ear_width")}
    note("head", {"tear": "A tearing mouth: strong jaw, medium muzzle", "crush": "A crushing mouth: short broad jaw, heavy cheeks", "hook": "A hooked mouth for gripping and ripping", "graze": "A grazing mouth: long narrow face", "probe": "A probing mouth: long thin snout", "strain": "A straining mouth: wide jaw", "swallow": "A gulping mouth: wide gape"}[a["mouth"]], "mouth")
    if a["mouth"] == "crush": axes["cheek_width"] += .22
    if a["mouth"] == "probe": axes["muzzle_length"] += .35; axes["muzzle_width"] -= .25
    if a["mouth"] in {"strain", "swallow"}: axes["muzzle_width"] += .30
    if head_from and kit(head_from) in HEADS:
        r = ratio(head_from, head_part)
        for k in axes: axes[k] += (r.get(k, 1) - 1) * (1 if natural else trust)
        size *= 1 + (r.get("head_size", 1) - 1) * trust; note("head", f"Measured like the head of a {head_from['name'].lower()}", "head_like" if a.judged("head_like") else "species_like")
    axes["muzzle_length"] += (a.factor("muzzle_length") - 1) * 1.3; axes["muzzle_width"] += a.factor("muzzle_width") - 1
    if comfort >= 2.6 and not a.said("head_ratio"):
        c = min(comfort, 4) - 2; size *= 1 + .09 * c; axes["muzzle_length"] -= .20 * c; note("head", "Meant to comfort: larger rounder head, shorter face", "comfort")
    if menace >= 2.8: axes["cheek_width"] += .07 * (menace - 2); note("head", "Meant to frighten: heavier jaw", "menace")
    head = {"part": f"head_{head_part}", "size": size, "axes": axes}
    disc = 0.0; beaked = a["head_shape"] == "beaked" or a["mouth"] == "hook" and not natural or bool(trait.get("beak"))
    if beaked:
        own = {k: v for k, v in head_from["axes"].items() if isinstance(v, (int, float))} if head_from and trait.get("beak") else {}      # a bald eagle's "beak" is a colour, not a size
        hook = own.get("hook", 1.0 if a["mouth"] in {"hook", "tear", "crush"} else .45); head["beak"] = {"size": round(trait.get("beak", .09) * own.get("beak", 1.25 if a["mouth"] == "probe" else 1), 3), "hook": hook, "depth": 1.2 if a["mouth"] == "crush" else 1.05}; axes["muzzle_length"] = -1.0; note("muzzle", "A horn beak set into a flat face" + (", hooked for tearing" if hook > .8 else ""), "mouth" if a["mouth"] == "hook" else "head_shape" if a["head_shape"] == "beaked" else "head_like")
    if a["cranial_detail"] == "facial_disc" or head_from and "owl" in head_from["name"].lower(): disc = 1.0; note("head", "Dish-shaped face that funnels sound to the ears", "cranial_detail" if a["cranial_detail"] == "facial_disc" else "head_like")

    # --- eyes: how much light is there, and is sight the leading sense?
    light = a["light_level"]; n = COUNT.get(a["eye_count"], 2) if a["has_visible_eyes"] else 0; asked = a.said("eye_count") or a.said("has_visible_eyes") or a.said("eye_scale") or a.said("eye_color")
    if light == "lightless" and sense not in {"sight", "night_sight"} and not asked and not (natural and body_from) and comfort < 2.5 and a["feature"] != "eyes": n = 0; note("eyes", "Total darkness and another leading sense: the eyes have closed over with skin", "light_level")
    if not n and light != "lightless": note("eyes", "No visible eyes", "eye_count" if a["eye_count"] == "none" else "has_visible_eyes")
    eye = a.factor("eye_scale") * (1 if natural and body_from else {"bright": 1.0, "dappled": 1.05, "dusk": 1.18, "night": 1.38, "lightless": 1.45 if sense in {"sight", "night_sight"} else .8}[light])
    if n and light in {"dusk", "night"}: note("eyes", "Large eyes to gather little light", "light_level")
    if sense == "night_sight" and not (natural and body_from): eye *= 1.12; note("eyes", "Night sight leads: enlarged eyes", "main_sense")
    if disc: eye = max(eye, 1.65)
    if comfort >= 2.6 and not a.said("eye_scale"): eye *= 1 + .10 * (comfort - 2); note("eyes", "Larger, softer eyes to comfort", "comfort")
    if menace > 3 and comfort < 2.4 and not a.said("eye_scale"): eye *= .9; note("eyes", "Small deep-set eyes to threaten", "menace")
    if n > 2 or n == 1: note("eyes", f"{'One eye' if n == 1 else f'{n} eyes'}, each with its own lids", "eye_count")
    forward = .75 if disc else clamp(.25 * (a["role"] in {"ambusher", "chaser"}) + .1 * (menace - 2), 0, .6) if not natural else 0
    eyes = {"count": min(n, 11), "size": round(clamp(eye, .6, 2.1), 3), "disc": disc, "forward": round(forward, 2)}

    # Two kinds of head are sculpted whole, with their own eyes and without outer ears.
    model = a["head_like"] if a["head_like"] not in {None, NONE} and head_from else a["species_like"] if head_from else None; made = next((h for book in BOOKS if (h := book.head(a, model, natural))), None) or sculpted_head(a, model, natural); whole = made if made else "head_owl" if disc and (a["head_like"] if a["head_like"] not in {None, NONE} else a["species_like"]) in OWLS and head_from else "head_dinosaur" if head_from and head_from["family"] in SCALED or not head_from and not natural and a["surface"] == "scales" else None

    # --- ears and whiskers
    ears = bool(a["has_ears"]) and not (beaked and not a.said("has_ears"))
    if trait.get("beak") or head_from and head_from["family"] in {"cephalopod", "fish", "serpent", "squamate", "crocodilian", "amphibian"}: ears = a.said("has_ears") and bool(a["has_ears"])
    if not ears and not natural and not beaked and sense in {"hearing", "echolocation"} and not a.said("has_ears"): ears = True
    if ears:
        f = a.factor("ear_scale")
        if f != 1: note("ears", f"Ears {'larger' if f > 1 else 'smaller'} than usual", "ear_scale")
        if sense in {"hearing", "echolocation"} and not natural: f *= 1.75; axes["ear_width"] += .45; note("ears", "Hearing leads: tall wide ears that turn towards sound", "main_sense")
        if light == "lightless" and not natural and sense not in {"hearing", "echolocation"}: f *= .8
        axes["ear_length"] += f - 1; axes["ear_width"] += (f - 1) * .55
        if (lender := library().get(a["ears_from"])) and family(a["ears_from"]) in EARS:        # a half-way cross wears the other animal's ears
            theirs = ratio(lender, head_part); axes["ear_length"], axes["ear_width"] = f * theirs.get("ear_length", 1) - 1, f * theirs.get("ear_width", 1) - 1; note("ears", f"The ears of a {lender['name'].lower()}", "owner_head")
    else: head["ears"] = 0; note("ears", "No outer ears", "has_ears")
    whiskers = None
    if sense in {"touch", "vibration"} or a["adaptation"] == "whiskers": whiskers = 2.1; note("muzzle", "Touch leads: long stiff whiskers", "main_sense" if sense in {"touch", "vibration"} else "adaptation")
    elif head_part in {"feline", "canine"} and not beaked: whiskers = 1.0 if head_part == "feline" else .55

    # --- trunk: weight, reach, speed
    role = a["role"]; w = .5 + .42 * (bulk - 1) / .4 * .8 + (.18 if a["defence"] in {"size", "armour"} else 0) + (.12 if role == "guardian" else 0); t = (w, .5 + (.15 if role in {"ambusher"} or a["contact"] == "claws" else 0), .25 + .16 * quick)
    near = NEAR.get(kit(body_from, 1), (kit(body_from, 1),) * 2)[0] if body_from else None
    if near in TRUNKS: t = tuple(x + (o - x) * .95 for x, o in zip(t, TRUNKS[near]))
    trunk_part = nearest(TRUNKS, t); trunk = {"part": f"trunk_{trunk_part}", "length": a.factor("torso_length"), "width": 1.0, "depth": 1.0, "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0}; neck = {"length": a.factor("neck_length"), "girth": 1.0, "pitch": 0.0}
    note("body", {"canine": "A light trunk built for distance", "feline": "A supple trunk built to spring", "bear": "A massive trunk that stands its ground", "ungulate": "A light, deep-chested trunk built for speed", "equine": "A long, strong trunk built to run"}[trunk_part], "role" if a.judged("role") else "bulk")
    r = {}
    if body_from and kit(body_from, 1) in TRUNKS:
        r = ratio(body_from, trunk_part); trunk["length"] *= r.get("torso_length", 1); trunk["width"] *= r.get("bulk", 1); trunk["depth"] *= r.get("chest_depth", 1) * r.get("bulk", 1) ** .4; neck["length"] *= r.get("neck_length", 1); neck["girth"] *= r.get("neck_thickness", 1); note("body", f"Proportions measured from a {body_from['name'].lower()}", "species_like")
    trunk["width"] *= bulk; trunk["depth"] *= bulk ** .55; neck["girth"] *= bulk ** .5
    if abs(bulk - 1) > .05: note("body", f"{'Heavier' if bulk > 1 else 'Slighter'} build", "bulk")
    if a.factor("torso_length") != 1: note("body", f"{'Longer' if a.factor('torso_length') > 1 else 'Shorter'} body", "torso_length")
    if a.factor("neck_length") != 1: note("neck", f"{'Longer' if a.factor('neck_length') > 1 else 'Shorter'} neck", "neck_length")
    if role == "guardian" and not natural: trunk["chest"] = 1.14; neck["girth"] *= 1.12; note("body", "A guardian: broad chest and thick neck set in front of what it protects", "role")
    if role == "ambusher": state["crouch"] = .55; note("body", "An ambusher: held low, head level with the back", "role")
    if role == "chaser" and not natural: trunk["hips"] = .92; trunk["chest"] = 1.08; note("body", "A chaser: deep chest, narrow waist", "role")
    if a["bearing"] == "low" and not natural: neck["pitch"] = -.28; state["crouch"] = max(state["crouch"], .35); note("neck", "Carries its head low", "bearing")
    elif a["bearing"] == "high": neck["pitch"] = .22 if natural else .34; note("neck", "Carries its head high", "bearing")
    elif a["bearing"] == "reared" and not natural: trunk["pitch"] = .30; neck["pitch"] = .16; note("body", "Rears up: the front of the body is raised", "bearing")

    # --- limbs: how many, and how must they hold the ground or the prey?
    limb_trait = FEATURES.get(limb_from["family"], {}) if limb_from else {}
    legs, arms = COUNT.get(a["leg_count"], 4), COUNT.get(a["arm_count"], 0); contact = a["contact"]
    soft = a["limb_layout"] == "tentacles" or limb_trait.get("limbs") == "tentacle" or (contact == "suckers" and not natural)
    if soft and legs + arms < 4: legs, arms = 8 if limb_trait.get("limbs") == "tentacle" else max(legs + arms, 6), 0
    elif soft: legs, arms = legs + arms, 0
    if limb_from and (limb_from.get("key") or a["limb_like"]) in LEAPERS and not soft and legs <= 4 and (legs == 2 or limb_from is not body_from and not a.said("leg_count")): state["leaps"] = True; legs, arms = 2, max(arms, 2)
    swims = not legs and not soft and (a["medium"] in {"deep_water", "shallow_water"} or a["body_scheme"] == "swimmer") and a["movement"] != "slither"
    if not legs and not arms and not soft and not swims and not a.said("leg_count") and not natural and a["body_plan"] != "serpentine" and a["movement"] != "slither": legs = 4; note("legs", "It still has to carry itself over ground, so the trunk stands on four limbs", "contact", "code")
    if legs % 2: note("legs", f"{legs} legs were asked for; joints are built in pairs, so the body has {legs + 1}", "leg_count", "code"); legs += 1
    if arms and legs >= 4 and a["concept_type"] == "hybrid" and not a.said("arm_count") and not any(x and x["family"] in {"ape", "tailed_primate", "humanoid", "insect", "arachnid", "crustacean", "cephalopod"} for x in (body_from, head_from, limb_from)): arms = 0      # neither parent has free arms
    arms += arms % 2; hoofed = contact == "hooves"; power = .45 + .5 * (bulk - 1) + (.2 if role == "guardian" else 0) + (.15 if contact == "claws" and menace > 2.5 else 0) + (.35 if contact == "webbed" else 0); wanted = (power, .2 + .17 * quick, 1.0 if hoofed else 0.0)
    close = NEAR.get(kit(limb_from, 2), (None, kit(limb_from, 2), 1.0)) if limb_from else (None, None, 1.0)
    if close[1] in LEGS: wanted = tuple(x + (o - x) * .95 for x, o in zip(wanted, LEGS[close[1]]))
    leg_part = min(LEGS, key=lambda k: sum((x - y) ** 2 for x, y in zip(LEGS[k], wanted)) + (0 if k == trunk_part else .09)) if close[1] not in LEGS else nearest(LEGS, wanted); lr = ratio(limb_from, leg_part) if limb_from and kit(limb_from, 2) in LEGS else {}
    length = a.factor("leg_length") * lr.get("leg_length", close[2]); thick = lr.get("leg_thickness", 1) * bulk ** .6; foot = lr.get("paw_size", 1)
    if not natural:
        length *= .88 + .06 * quick; note("legs", f"{'Long' if quick > 2.5 else 'Short' if quick < 1.5 else 'Medium'} legs for its speed", "quickness")
        if contact == "claws" or a["defence"] == "teeth_claws" and menace > 2.5: foot *= 1.16 + .05 * max(0, menace - 2); note("feet", "Large clawed feet", "contact" if contact == "claws" else "defence")
        if a["medium"] == "deep_water" and not a.said("leg_length"): length *= .78; note("legs", "Short paddle-like limbs for water", "medium")
        if contact == "webbed": foot *= 1.3; note("feet", "Broad webbed feet", "contact")
    if a.factor("leg_length") != 1: note("legs", f"{'Longer' if a.factor('leg_length') > 1 else 'Shorter'} legs", "leg_length")
    if a["bearing"] == "reared" and a.said("arm_count") and arms and legs == 4 and not a.said("leg_count"): legs = 2                                       # "standing upright" with arms: the front pair is off the ground
    limbs, tall, soft_ring = [], legs // 2, None
    if swims:                                                      # no legs in water: steering flippers in front, a driving tail behind
        limbs.append({"part": "flipper", "at": .94, "role": "arm", "length": round(clamp(.95 * length, .7, 1.4), 3), "thick": round(clamp(thick, .8, 1.4), 3)})
        trunk.update(hips=.92, pitch=min(trunk["pitch"], .20)); neck["girth"] *= 1.28
        note("legs", "No legs: it swims, steered by two broad flippers", "leg_count" if a.source("leg_count") != "code" else "medium"); arms = 0
    elif soft:
        length = max(length, .92); state["crouch"] = 0; neck["pitch"] = max(neck["pitch"], .12)
        around = min(12, max(3, legs)); soft_ring = {"count": around, "stand": .46, "length": round(1.55 * a.factor("arm_length") * a.factor("leg_length"), 3), "thick": round(1.45 * (8 / around) ** .35 * clamp(bulk ** .6, .7, 1.4), 3), "radius": .19, "owner": 0}
        note("legs", f"{legs} flexible arms carry the body and grip" + (" with suckers" if contact == "suckers" or limb_trait.get("limbs") == "tentacle" else ""), "limb_layout" if a["limb_layout"] == "tentacles" else "contact" if contact == "suckers" else "limb_like"); trunk["length"] *= .72 if not a.said("torso_length") else 1; neck["length"] *= .7
    else:
        biped = legs == 2 and not natural or legs == 2 and arms >= 2
        strider = natural and limb_from and limb_from["family"] == "dinosaur" and legs == 2      # a hunting dinosaur balances a level trunk over its hips
        if legs == 2: trunk["pitch"] = max(trunk["pitch"], .18 if strider else .75 if arms or biped else .35); neck["pitch"] -= .25; arms = arms or (0 if a["has_wings"] else 2 if not natural else 0)
        for i in range(tall):
            at = 0.0 if legs == 2 else 1 - i / (tall - 1); splay = clamp(.022 * (legs - 4) + (.18 if a["movement"] in {"scuttle", "climb"} else 0), 0, .55)
            limbs.append({"part": f"{'hind' if at < .3 else 'fore'}_{leg_part}", "at": round(at, 3), "role": "leg", "length": round(length, 3), "thick": round(thick * (.9 if legs > 4 else 1), 3), "foot": round(foot, 3), "splay": round(splay, 3), "spread": 1.18 if legs == 4 and leg_part in {"canine", "ungulate"} else 1.0})
        if legs > 4: trunk["length"] *= 1 + .10 * (tall - 2)
        if legs: note("legs", f"{legs} jointed legs" + (", stepping in a wave from back to front" if legs > 4 else ""), "leg_count"); note("feet", {"hooves": "Hooves for hard open ground", "pads": "Soft pads for quiet steps", "claws": "Claws that grip", "webbed": "Webbed feet", "suckers": "Gripping feet", "hands": "Grasping feet"}.get("hooves" if leg_part in {"ungulate", "equine"} else contact if contact != "hooves" else "pads", "Feet"), "contact")
        reach = a.factor("arm_length")
        for i in range(arms // 2): limbs.append({"part": f"fore_{'feline' if leg_part in {'ungulate', 'equine'} else leg_part}", "at": round(1.0 - .16 * i, 3), "role": "arm", "length": round((.45 if strider else .92) * reach, 3), "thick": round(thick * (.6 if strider else .92), 3), "foot": round(foot * 1.08, 3), "swing": .55 - .2 * i, "spread": 1.25})
        if arms: note("legs", f"{arms} free arms", "arm_count")

    # --- tail
    plan = {"unit": .75, "trunk": trunk, "heads": [head], "limbs": limbs, "eyes": eyes, "back": [], **({"ring": soft_ring} if soft_ring else {})}; tail = None; parts = {}
    if (a["has_tail"] or swims) and not soft:
        style = a["tail_style"]; tr = r.get("tail_length", 1); by_style = {"whip": ("feline", 1.0, .9), "fluffy": ("canine", 1.1, 1.3), "short": ("ungulate", .8, 1.0), "feathered": ("canine", 1.1, 1.1), "fish": ("feline", .95, 1.7), "flukes": ("feline", .95, 1.8), "armored": ("feline", 1.0, 1.6), "tentacles": ("feline", 1.15, 1.6)}
        if style == "scorpion": tail = {"part": "tail_ungulate", "length": .3, "thick": 1.6, "lift": .6}; parts["stinger"] = True; note("tail", "A jointed tail that ends in a sting", "tail_style")
        else:
            donor, ln, th = (kit(body_from, 1), tr, r.get("tail_thickness", 1)) if natural and body_from and kit(body_from, 1) in TRUNKS and not a.said("tail_style") else by_style.get(style, by_style["whip"]); known = natural and body_from and not a.said("tail_style") and "tail_length" not in body_from["axes"] and body_from["measures"].get("tail_cm"); share = known and known / body_from["measures"]["body_cm"]
            if donor == "bear" and (share >= .16 if share else tr >= 1.2): donor = "feline"          # no stub
            if share: ln = share / TAILS[donor]          # as long as it was measured, whatever animal the shape was sculpted to
            ln = min(ln, 1.0) if donor == "bear" else ln; ln *= a.factor("tail_length"); tail = {"part": f"tail_{donor}", "length": round(clamp(ln, .15, 2.4), 3), "thick": round(th, 3), "lift": round(.30 + .10 * (a["temperament"] in {"playful", "noble", "fierce"}), 2)}
            if body_from and body_from["family"] in {"dinosaur", "crocodilian", "squamate"} and not a.said("tail_style"): tail.update(thick=2.3 if body_from["family"] != "squamate" else 1.7, length=round(1.25 * a.factor("tail_length"), 3), lift=.45 if legs == 2 else .12)
            note("tail", {"feline": "A long balancing tail", "canine": "A full brush tail", "ungulate": "A short tail", "equine": "A tail of long hair", "bear": "A stub of a tail"}[donor], "tail_style" if a.source("tail_style") != "code" else "has_tail")
        if not natural and tail and (style in {"fish", "flukes"} or a["medium"] == "deep_water") and style != "scorpion": tail.update(fin="flukes" if style == "flukes" or comfort > menace else "fish", thick=round(max(tail["thick"], 2.6), 3), length=round(clamp(tail["length"], .8, 1.1), 3), lift=.45); note("tail", "The tail ends in a broad fin that drives it through water", "tail_style" if style in {"fish", "flukes"} else "medium")
        if swims and tail: tail = {"part": "stalk", "length": 1.0, "thick": 1.0, "fin": tail.get("fin") or "fish"}; plan["stand"] = .55
        plan["tail"] = tail
    # A flying body on two legs is short, deep and balanced over its feet, whoever it belongs to.
    bird = body_from["axes"] if body_from and body_from["family"] in {"avian", "ratite"} else {}
    if (a["has_wings"] or bird) and not soft and legs == 2 and not arms:
        trunk.update(length=round(trunk["length"] * .56, 3), width=round(trunk["width"] * 1.20, 3), depth=round(trunk["depth"] * 1.05, 3), pitch=.62); neck.update(length=round(min(neck["length"], 1) * .50, 3), girth=round(neck["girth"] * 1.05, 3), pitch=-.45); head["size"] *= .74; plan["back"] = []; eyes["size"] = round(max(eyes["size"], 1.5), 3)
        if head.get("beak"): head["beak"]["size"] = round(head["beak"]["size"] * 1.3, 3)
        for l in limbs: l.update(at=.42, length=round(l["length"] * .56, 3), thick=round(l["thick"] * .62, 3), foot=round(l.get("foot", 1) * 1.15, 3), spread=1.05)
        if tail and not tail.get("fin"): tail.update(part="tail_canine", length=round(.62 * bird.get("tail_length", 1), 3), thick=1.5, lift=.95)
        if reach := max(0, bird.get("neck_length", 1) - 1):        # waders and swans carry a small head on a long thin neck
            neck.update(length=round(min(.5 + .95 * reach, 2.6), 3), girth=round(neck["girth"] * bird.get("neck_thickness", 1), 3), pitch=round(min(.55, -.45 + .8 * reach), 3)); note("neck", f"The neck of a {body_from['name'].lower()}", "species_like")
        for l in limbs: l.update(length=round(l["length"] * bird.get("leg_length", 1), 3), thick=round(l["thick"] * bird.get("leg_thickness", 1), 3))
        head["size"] *= bird.get("head_size", 1)
        note("body", "A flying body on two legs: short, deep and balanced over the feet", "has_wings")
    # --- defence along the back
    if a["defence"] == "spines" or a["adaptation"] == "spines": plan["back"].append({"kind": "spine", "from": 0.0, "to": .88, "count": 18, "size": round(.10 + .02 * menace, 3)}); note("body", "Defends itself with a ridge of spines", "defence" if a["defence"] == "spines" else "adaptation")
    elif a["defence"] == "armour" and not natural: plan["back"].append({"kind": "plate", "from": 0.0, "to": .85, "count": 13, "size": .085}); note("body", "Defends itself with overlapping back plates", "defence")
    elif menace >= 3.2 and not natural and not soft and a["adaptation"] != "dorsal_sail" and a["medium"] != "deep_water": plan["back"].append({"kind": "spine", "from": .45, "to": .92, "count": 9, "size": .06}); note("body", "Frightening outline: short spines raised over the shoulders", "menace")
    if a["adaptation"] == "dorsal_sail" or (a["has_fins"] or a["medium"] in {"deep_water"}) and not natural and not plan["back"]: plan["back"].append({"kind": "sail", "from": .15, "to": .70, "size": .30 if a["adaptation"] == "dorsal_sail" else .17}); note("body", "A fin along the back steadies it in water" if a["adaptation"] != "dorsal_sail" else "A tall sail on the back", "adaptation" if a["adaptation"] == "dorsal_sail" else "has_fins" if a["has_fins"] else "medium")

    # --- young, thin, worn
    stage, shape = a["life_stage"], a["condition"]
    if stage == "young": head["size"] *= 1.26; axes["muzzle_length"] -= .24; [l.update(foot=round(l.get("foot", 1) * 1.2, 3), thick=round(l["thick"] * 1.1, 3)) for l in limbs]; eyes["size"] = round(eyes["size"] * 1.18, 3); note("head", "Young: large head, short face, big feet", "life_stage")
    if stage == "old": trunk["width"] *= .94; state["grey"] = .45; note("body", "Old: muscle has thinned, hair has greyed", "life_stage")
    if shape == "thin": trunk["width"] *= .80; trunk["depth"] *= .93; [l.update(thick=round(l["thick"] * .86, 3)) for l in limbs]; note("body", "Thin: little fat or muscle", "condition")
    if shape in {"muscular", "fat"}: trunk["width"] *= 1.12 if shape == "muscular" else 1.24; note("body", "Muscular build" if shape == "muscular" else "Well fed", "condition")
    if shape == "scarred" or float(a["wear"]) >= 3.2 and not natural: state["scars"] = 1.0; note("coat", "Old wounds where hair no longer grows", "condition" if shape == "scarred" else "wear")
    state["wet"] = 1.0 if shape == "wet" else .85 if a["medium"] in {"deep_water", "shallow_water"} else .4 if a["habitat"] in {"swamp", "river"} else 0.0
    if state["wet"] > .5: note("coat", "Wet from the water it lives in" if shape != "wet" else "Soaked through", "condition" if shape == "wet" else "medium")
    for d, lo, hi in ((trunk, .45, 1.9), (neck, .35, 2.6)):
        for k, v in d.items():
            if isinstance(v, float) and k not in {"arch", "pitch"}: d[k] = round(clamp(v, lo, hi), 3)
    trunk["neck"] = neck; head["size"] = round(clamp(head["size"], .55, 1.75), 3); limit = {"muzzle_length": (-1.0, .7), "muzzle_width": (-.45, .8), "cheek_width": (-.4, .8), "ear_length": (-.6, 2.2), "ear_width": (-.45, 1.3)}
    head["axes"] = {k: round(clamp(v, *limit[k]), 3) for k, v in axes.items()}
    if whole: head.update(part=whole, axes={"ear_length": 0.0}, size=round(head["size"] * (.95 if whole == "head_owl" else .88 if whole == "head_dinosaur" else {"head_elephant": 1.14, "head_crocodile": 1.0, "head_turtle": 1.0, **{k: v for book in BOOKS for k, v in book.HEAD_SIZE.items()}}.get(whole, 1.0)), 3)); head.pop("beak", None); head.pop("ears", None); eyes["disc"] = 0.0; eyes["size"] = round(1.0 * a.factor("eye_scale"), 3) if whole == "head_owl" else round(clamp(a.factor("eye_scale"), .6, 2.1), 3)
    if made := measures("heads").get(whole or "", {}).get("ears"):          # ears sculpted with the head: `ears` in heads.json is the length they were made to, the animal's row says its own
        own = head_from["axes"].get("ear_length", 1.0) if head_from else made; much = round(clamp(own / made * (a.factor("ear_scale") if a.said("ear_scale") else 1), .3, 2.2), 3)
        if a.said("has_ears") and not a["has_ears"]: head["ears"] = 0
        elif abs(much - 1) > .03: head["ears"] = {"scale": much, **{k: v for k, v in measures("heads")[whole].items() if k == "kind"}}; note("ears", f"{'Smaller' if much < 1 else 'Larger'} ears than others with this head", "owner_head" if a["concept_type"] == "hybrid" else "species_like")
    restage(plan, a, state); hard_bodied(plan, a, state); low_and_long(plan, a, state); [book.shape(plan, a, state) for book in BOOKS]; person(plan, a, state); leaping(plan, a, state); standing(plan, a, state); perched(plan, a, state); two_skins(plan, a, state); figures.shape(plan, a, state)
    if plan["heads"][0]["part"] in {"head_human", "head_woman", "head_owl", "head_dinosaur", "head_arachnid", "head_serpent", "head_crocodile", "head_turtle", "head_elephant"} or plan["heads"][0]["part"] in {h for book in BOOKS for h in book.HEAD_SIZE} or plan["heads"][0]["part"] in figures.HEADS: whiskers = state.get("whiskers")
    if head_from and a["owner_head"] not in {None, NONE, MIX} and (key := forms.of_animal(next((k for k, v in library().items() if v is head_from), None))) and plan["heads"]:
        forms.wear(plan, key)
        if a["sculpted"] and a["adaptation"] != "whiskers" and plan["heads"][0]["part"] == "head_bovine": whiskers = state["whiskers"] = None          # a rhinoceros has no long stiff whiskers
    elif a["sculpted"] and head_from and head_from["axes"].get("ear_kind") and plan["heads"] and not a.said("ear_scale") and not a.said("has_ears"): plan["heads"][0]["ears"] = dict(head_from["axes"]["ear_kind"])          # the round fluffy ears of a koala
    if plan["heads"] and plan["heads"][0]["part"] in {"head_human", "head_woman"}: a.why["head"] = [row for row in a.why.get("head", []) if row["gene"] != "mouth"]          # what an animal's mouth would look like is not said of a person
    state.update(whiskers=whiskers, stinger=parts.get("stinger", False), soft=soft, natural=natural)
    return plan, a, state
