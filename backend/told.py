"""Jev's decisions in plain words: a few while they arrive, and one reason for every part once the creature stands."""
from __future__ import annotations

from .card import RATINGS
from .schema import GENES

# gene: {answer: (sentence while forging, short name as a runner-up)}. Scores use the nearest step.
SAYS = {
    "made_of": {"stone": ("It is made of stone", "stone"), "metal": ("It is made of metal", "metal"), "gold": ("It is solid gold", "gold"), "glass": ("It is made of glass", "glass"), "crystal": ("It is made of crystal", "crystal"), "ice": ("It is made of ice", "ice"), "bark": ("It is made of wood and bark", "wood"), "slime": ("It is made of slime", "slime"), "energy": ("It is made of fire and light", "fire and light"), "smoke": ("It is made of smoke", "smoke"), "flesh": ("It is flesh and blood", "flesh and blood")},
    "growth": {"moss": ("Moss has grown over it", "moss"), "frost": ("Frost lies on it", "frost"), "crystals": ("Crystals grow out of it", "crystals"), "armour": ("It wears armour", "armour"), "flowers": ("Flowers grow on it", "flowers"), "none": ("Nothing grows on it", "nothing growing on it")},
    "mark": {"horns": ("It needs big horns, for its pride", "big horns"), "crown": ("It wears a crown of horns, because it rules", "a crown of horns"), "antlers": ("It carries antlers, like the old woods", "antlers"), "spines": ("Nobody should touch it: spines", "spines"), "plates": ("It is well defended: plates on its back", "back plates"), "sail": ("It needs a tall fin on its back", "a tall back fin"), "mane": ("Something this grand has a mane", "a great mane"), "ears": ("Its ears are enormous: it listens", "enormous ears"), "stare": ("Its eyes are huge: it watches", "huge eyes"), "many_eyes": ("Nothing escapes it: many eyes", "many eyes"), "sting": ("It has a sting in its tail", "a sting"), "glow": ("Its eyes glow", "glowing eyes"), "none": ("It needs no special mark", "no special mark")},
    "marking": {"stripes": ("It wears stripes", "stripes"), "spots": ("It has spots", "spots"), "light": ("Light runs along its back", "lines of light"), "none": ("It has no markings", "no markings")},
    "temperament": {"serene": ("It is calm by nature", "calm"), "timid": ("It is shy", "shy"), "curious": ("It is curious", "curious"), "playful": ("It wants to play", "playful"), "noble": ("It is proud", "proud"), "fierce": ("It has a temper", "fierce"), "cunning": ("It is always planning something", "cunning"), "eerie": ("There is something uncanny about it", "eerie"), "sorry": ("It is sorry", "sorry"), "weary": ("It is tired of everything", "weary"), "grumpy": ("Nothing is good enough for it", "grumpy")},
    "dance": {"groovy": ("It dances with loose hips", "groovy"), "robot": ("It dances like a robot", "robot"), "stomp": ("It dances and the floor shakes", "a heavy stomp"), "elegant": ("It dances like at a ball", "elegant"), "chaotic": ("It dances like nobody is watching", "chaotic"), "moonwalk": ("It moonwalks when nobody looks", "a moonwalk"), "breakdance": ("It spins on its back when it dances", "breakdance")},
    "home": {"swamp": ("It lives in the swamp", "the swamp"), "desert": ("It lives in the desert", "the desert"), "forest": ("It lives in the forest", "the forest"), "snow": ("It lives in the snow", "the snow"), "water": ("It lives deep under water", "deep water"), "cave": ("It lives in a cave", "a cave"), "ruins": ("It lives among ruins", "ruins"), "volcano": ("It lives at a volcano", "a volcano")},
    "role": {"ambusher": ("It waits, then pounces", "an ambusher"), "chaser": ("It runs its prey down", "a chaser"), "grazer": ("It eats plants in peace", "a grazer"), "guardian": ("It guards something", "a guardian"), "companion": ("It would keep you company", "a companion"), "wanderer": ("It is always on its way somewhere", "a wanderer")},
    "light_level": {"bright": ("It likes daylight", "a life in daylight"), "dusk": ("It comes out at dusk", "a life at dusk"), "night": ("It is up at night", "a life at night"), "lightless": ("It lives in complete darkness", "a life in total darkness")},
    "medium": {"land": ("It lives on land", "a life on land"), "shallow_water": ("It is at home in shallow water", "a life in shallow water"), "deep_water": ("It is at home in deep water", "a life in deep water"), "underground": ("It lives under the ground", "a life under the ground")},
    "main_sense": {"sight": ("It finds its way by sight", "sharp eyes"), "hearing": ("It hears everything", "sharp hearing"), "smell": ("It follows its nose", "a keen nose"), "touch": ("It feels its way around", "a fine sense of touch")},
    "mouth": {"tear": ("Its mouth is made for tearing", "a tearing mouth"), "crush": ("Its jaws are made for crushing", "crushing jaws"), "hook": ("It has a hooked mouth", "a hooked mouth"), "graze": ("Its mouth is made for grass and leaves", "a grazing mouth"), "probe": ("It has a long probing snout", "a probing snout"), "swallow": ("It swallows its food whole", "a wide swallowing mouth")},
    "defence": {"teeth_claws": ("It fights with teeth and claws", "teeth and claws"), "horns": ("It fights with horns", "horns"), "armour": ("It trusts its armour", "armour"), "spines": ("Its spines keep others away", "spines"), "size": ("It is too big to be bothered", "its great size as defence"), "hiding": ("When in doubt, it hides", "a good hiding place")},
    "contact": {"pads": ("It walks on soft pads", "soft pads"), "claws": ("It walks on claws", "claws"), "hooves": ("It walks on hooves", "hooves"), "webbed": ("It has webbed feet", "webbed feet"), "suckers": ("It holds on with suckers", "suckers")},
    "bearing": {"low": ("It keeps low to the ground", "low to the ground"), "level": ("It stands level", "level"), "high": ("It carries its head high", "head held high"), "reared": ("It stands upright", "upright")},
    "display": {"hide": ("It does not want to be seen", "hidden colours"), "warn": ("Its colours are a warning", "warning colours"), "plain": ("Its colours are plain", "plain colours")},
    "menace": {0: ("A mouse would not fear it", "harmless"), 1: ("Small animals ignore it", "hardly frightening"), 2: ("Others keep their distance", "a bit frightening"), 3: ("Others run from it", "frightening"), 4: ("Others freeze when they see it", "terrifying")},
    "comfort": {0: ("A child would run from it", "scary to a child"), 1: ("A child would hide from it", "worrying to a child"), 2: ("A child would stare at it", "strange to a child"), 3: ("A child would smile at it", "friendly"), 4: ("A child would hug it", "huggable")},
    "wear": {0: ("It is brand new", "brand new"), 1: ("It is in good health", "healthy"), 2: ("It is a bit weathered", "weathered"), 3: ("It is old and scarred", "old and scarred"), 4: ("It is ancient", "ancient")},
    "quickness": {0: ("It hardly moves", "made for sitting still"), 1: ("It is in no hurry", "made for a slow walk"), 2: ("It moves at an easy pace", "an easy pace"), 3: ("It is fast", "made for running"), 4: ("It is gone before you look", "made for great speed")},
    "size": {0: ("It fits in your hand", "hand-sized"), 1: ("It is as big as a cat", "cat-sized"), 2: ("It is as big as a person or a horse", "person-sized"), 3: ("It is as big as an elephant", "elephant-sized"), 4: ("It is as big as a house", "house-sized")},
    "bulk": {0: ("It is as thin as a stick insect", "spindly"), 1: ("It is lean", "lean"), 2: ("It is of medium build", "medium build"), 3: ("It is heavy", "heavy"), 4: ("It is massive", "massive")},
    "body_scheme": {"standing_on_legs": ("It stands on its legs", "on all its legs"), "upright_two_legs": ("It stands on two legs", "on two legs"), "ring_of_arms": ("Its arms grow in a ring", "a ring of arms"), "long_limbless": ("It has a long body without legs", "long and legless")},
    "surface": {k: (f"It is covered in {k}", k) for k in ("fur", "scales", "feathers")} | {"skin": ("Its skin is bare", "bare skin"), "chitin": ("It has a hard shell", "a hard shell"), "glass": ("Its body is glass", "glass"), "crystal": ("Its body is crystal", "crystal"), "slime": ("Its body is slime", "slime"), "smoke": ("Its body is smoke", "smoke"), "stone": ("Its body is stone", "stone"), "bark": ("Its skin is bark", "bark"), "metal": ("Its body is metal", "metal")},
    "neck_length": {0: ("", "no neck"), 1: ("", "a short neck"), 2: ("", "an ordinary neck"), 3: ("", "a long neck"), 4: ("", "a very long neck")}, "leg_length": {0: ("", "stubby legs"), 1: ("", "short legs"), 2: ("", "ordinary legs"), 3: ("", "long legs"), 4: ("", "stilts for legs")},
    "torso_length": {0: ("", "a round body"), 1: ("", "a compact body"), 2: ("", "an ordinary body"), 3: ("", "a long body"), 4: ("", "a very long body")}, "head_ratio": {0: ("", "a tiny head"), 1: ("", "a small head"), 2: ("", "an ordinary head"), 3: ("", "a big head"), 4: ("", "a huge head")},
    "tail_style": {"whip": ("", "a thin tail"), "armored": ("", "an armoured tail"), "fluffy": ("", "a bushy tail"), "feathered": ("", "a feathered tail"), "fish": ("", "a fish tail"), "scorpion": ("", "a sting"), "short": ("", "a short tail"), "none": ("", "no tail"), "flukes": ("", "whale flukes")},
    "neck_adornment": {"none": ("", "no mane"), "mane": ("", "a mane"), "ruff": ("", "a ruff")}, "life_stage": {"unspecified": ("", "grown up"), "young": ("It is still a baby", "young"), "old": ("It has seen many winters", "old")},
}
ORDER = ("made_of", "growth", "mark", "marking", "temperament", "dance", "home", "light_level", "comfort", "defence", "main_sense", "role", "menace", "mouth", "display", "surface", "quickness", "size", "bearing", "contact")      # what is most fun to hear first
QUIET = {("made_of", "flesh"), ("growth", "none"), ("mark", "none"), ("marking", "none"), ("light_level", "bright"), ("main_sense", "sight"), ("display", "plain"), ("quickness", 2), ("size", 2), ("bearing", "level")}      # true, but not worth a line


NEAR = {"belly": "coat", "back": "coat", "arms": "legs", "feet": "legs"}                                             # whose reason also holds for a part without one of its own


def answer(decision: dict):
    v = decision.get("value"); return int(v + .5) if isinstance(v, float) else v


def sure(decision: dict) -> float | None:
    """The share Jev gave to the answer in use."""
    p = decision.get("probabilities") or {}; v = answer(decision); key = {True: "true", False: "false"}.get(v, str(v)) if isinstance(v, bool) else str(v)
    return round(p[key], 3) if isinstance(p.get(key), (int, float)) else round(max((x for x in p.values() if isinstance(x, (int, float))), default=0), 3) or None


def landed(decisions: list[dict], told: set, most: int = 4) -> list[dict]:
    """Up to four answers Jev has just given, as sentences. Nothing here is said unless Jev decided it."""
    rows = {d["gene"]: d for d in decisions if d.get("origin") in {"inferred", "creative"} and d.get("probabilities")}; out = []
    for gene in ORDER:
        d = rows.get(gene)
        if not d or gene in told or len(out) >= most: continue
        text = SAYS[gene].get(answer(d), ("", ""))[0]
        if text and (gene, answer(d)) not in QUIET and (sure(d) or 0) >= .4: told.add(gene); out.append({"type": "landed", "text": text, "sure": sure(d)})
    return out


def label(gene: str, value) -> str:
    known = SAYS.get(gene, {}).get(value)
    if known: return known[1]
    if isinstance(value, bool): return ("with " if value else "without ") + GENES[gene].label.lower().removeprefix("has ").removeprefix("have ") if gene in GENES else str(value)
    from .crosses import HUMAN, MIX, animals
    if value == MIX: return "half of each"
    if gene.startswith("owner_") or gene.endswith("_like"):
        if value == HUMAN: return "human"
        try: return animals([value])[value].lower()
        except KeyError: return str(value).replace("_", " ")
    return str(value).replace("_", " ")


def typed(gene: str, key: str):
    """A stored probability key as the value the genome holds."""
    kind = GENES[gene].primitive if gene in GENES else "choice"
    return float(key) if kind == "score" else key == "true" if kind == "noul" else key


def runner(genome: dict, decisions: list[dict], d: dict, drawing) -> dict | None:
    """The answer in second place, if it was considered at all and would draw a different creature."""
    p = {k: v for k, v in (d.get("probabilities") or {}).items() if isinstance(v, (int, float))}; gene = d["gene"]
    if len(p) < 2 or d.get("origin") in {"explicit", "derived", "edit"}: return None
    now = {True: "true", False: "false"}[genome[gene]] if isinstance(genome.get(gene), bool) else str(answer({"value": genome.get(gene)}))
    second = max((k for k in p if k != now), key=p.get, default=None)
    if second is None or gene not in GENES or GENES[gene].primitive == "score" and not second.replace(".", "", 1).isdigit(): return None      # an answer in words, such as "as big as a person": the tree offers its second place
    if second is None or p[second] < .03 or second in {"none"} and gene in {"species_like"} or drawing(gene, second) == drawing(): return None
    return {"value": second, "label": label(gene, int(second) if GENES[gene].primitive == "score" else typed(gene, second)), "sure": round(p[second], 3)}


OWNED = {"owner_head": ("head", "head"), "owner_torso": ("body", "body"), "owner_front_limbs": ("arms", "front legs"), "owner_hind_limbs": ("legs", "hind legs"), "owner_skin": ("coat", "coat"), "owner_tail": ("tail", "tail")}


def owned(genome: dict, decisions: list[dict] | None, ph: dict) -> list[tuple[str, dict]]:
    """In a cross, whose part it is matters most, and Jev said so: also when it said half way and code had to lean to one side."""
    from .bodyplan import leaning
    from .crosses import HUMAN, MIX, a
    from .revise import there
    if len(genome.get("sources") or []) < 2: return []
    who = lambda s: "a person" if s == HUMAN else a(label("owner_head", s)); lean = leaning(genome, decisions or []); out = []; last = {d["gene"]: d for d in decisions or []}
    for gene, (part, name) in OWNED.items():
        d, now = last.get(gene), genome.get(gene)
        if not d or d.get("origin") not in {"inferred", "creative", "switched"} or not d.get("probabilities") or now in {None, "none"}: continue
        if part == "arms" and not there(ph, "arms"): part = "legs"
        elif part == "arms": name = "arms"
        elif gene == "owner_hind_limbs" and there(ph, "arms"): name = "legs"
        if not there(ph, part): continue
        if now == MIX and gene in lean: text = f"Jev found the {name} half way between {' and '.join(who(s) for s in genome['sources'][:2])}; {'they lean' if name.endswith('s') else 'it leans'} towards {who(lean[gene])}"
        elif now == MIX: text = f"Jev found the {name} half way between {' and '.join(who(s) for s in genome['sources'][:2])}"
        else: text = f"Jev gave it the {name} of {who(lean.get(gene, now))}"
        out.append((part, {"text": text, "kind": "jev", "gene": gene}))
    return out


def explain(genome: dict, decisions: list[dict] | None, ph: dict, build) -> list[dict]:
    """One reason or more for every part the creature has. First what the visitor asked for, then Jev, then code."""
    from . import machines
    from .bodyplan import library
    from .revise import PARTS, there
    last = {d["gene"]: d for d in decisions or [] if d.get("gene")}; seen, runners = {}, {}

    def drawing(*key):
        """What the creature would look like after that switch, or as it is now."""
        if key not in seen:
            from .edits import switch
            got = build(*switch(genome, decisions, *key)) if key else ph; seen[key] = {k: v for k, v in got.items() if k not in {"why", "explain", "manner", "ratings", "name"}}
        return seen[key]
    out = []; animal = next((library()[s]["name"].lower() for s in genome.get("sources") or [] if s in library()), None); named = any(f in {"explicit"} for f in [(last.get("species_like") or {}).get("origin")])
    whose = owned(genome, decisions, ph)
    for part in (*PARTS, "place"):
        rows = [] if part == "place" else list((ph.get("why") or {}).get(part) or []); part_out = []; mine = [r for p, r in whose if p == part]; rows = mine + [r for r in rows if r.get("gene") not in {m["gene"] for m in mine}]
        if part == "coat" or part == "place" or there(ph, part):
            if part == "place" and genome.get("home"):
                moved = any(o.get("do") == "place" for o in genome.get("edits") or []); rows = [{"text": SAYS["home"].get(ph.get("habitat"), ("It stands in a plain studio", ""))[0], "kind": "words" if moved else "jev", "gene": None if moved else "home"}]
            if part == "muzzle" and not rows: rows = [r for r in (ph.get("why") or {}).get("head") or [] if r.get("gene") == "mouth"]
            if not rows and part in NEAR: rows = [r for r in (ph.get("why") or {}).get(NEAR[part]) or [] if r["kind"] != "code" and r.get("gene")][:1]
            if not rows and "machine" in ph["plan"]: rows = machines.reasons(ph, part, (genome.get("judged") or {}).get("answers") or {})
            if not rows and part != "place":
                verb = "are" if part in {"eyes", "ears", "legs", "feet", "arms", "wings", "horns"} else "is"
                rows = [{"text": f"The {'fins' if part == 'fin' else part} {verb if part != 'fin' else 'are'} measured from a real {animal}" if animal else f"Code shaped the {'fins' if part == 'fin' else 'mouth' if part == 'muzzle' and ph['plan'].get('thing') else part} to fit the rest of the body", "kind": "code", "gene": None}]
            for r in rows:
                d = last.get(r.get("gene")) if r["kind"] == "jev" else None
                if d is not None and r["gene"] not in runners: runners[r["gene"]] = runner(genome, decisions, d, drawing) if r["gene"] in genome else None
                mine_now = d is not None and d.get("origin") == "switched"                                    # the visitor took the runner-up: from now on it is their choice
                part_out.append({"part": part, "text": r["text"], "from": "words" if mine_now else r["kind"], "sure": sure(d) if d and not mine_now else None, "gene": r.get("gene"), "runner": runners.get(r["gene"]) if d is not None else None})
        edited = {id(e): i for i, e in enumerate(part_out) if e["from"] == "words" and e["gene"] is None}                       # the newest change is the best reason
        part_out.sort(key=lambda e: (0, -edited[id(e)]) if id(e) in edited else (1 if e["from"] == "words" else 2 if e["runner"] else 3 if e["from"] == "jev" else 4, 0)); out += part_out
    return out
