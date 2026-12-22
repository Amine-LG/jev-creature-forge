"""What makes a creature somebody: its name, its ratings and its manner. Code proposes names; Jev picks the name and gives the scores."""
from __future__ import annotations

import hashlib
import math
import re

# key: label on the card, question, five steps from 0 to 100
RATINGS = {
    "danger": ("Danger", "How dangerous would the creature in `description` be to a person who meets it?", ("Not at all: a child could sit next to it", "It might scratch or nip", "Best kept at a distance", "It could seriously hurt someone", "Nobody would come back")),
    "cuddly": ("Cuddliness", "How much would people want to cuddle the creature in `description`?", ("Nobody would touch it", "Only on a dare", "A careful pat, perhaps", "Most people would like to", "Impossible to stop hugging it")),
    "lunch": ("Chance of stealing your lunch", "How likely is the creature in `description` to steal someone's lunch?", ("It would never think of it", "Only if starving", "If nobody is looking", "Very likely", "The lunch is already gone")),
    "stare": ("Staring contests won", "How well would the creature in `description` do in a staring contest?", ("It looks away at once, or cannot see", "It gets distracted quickly", "It wins some", "It wins most", "It has never blinked")),
    "guest": ("Trouble as a house guest", "How much would the creature in `description` damage a tidy living room in one evening?", ("It would leave it tidier", "Some hair on the sofa", "A broken vase", "The furniture is gone", "There is no living room any more")),
}
ROOTS = ((r"moss|forest|tree|lea(?:f|ves)|wood|swamp|deer|frog|garden|bark", "Bramble Moss Fern Thistle Bog Acorn"), (r"snow|ic[ey]|frost|winter|arctic|polar|mammoth|penguin", "Frost Sleet Flurry Icicle Pine Drift"), (r"fire|volcano|lava|dragon|desert|sand|scorpion|phoenix|sun", "Ember Cinder Scorch Dune Saffron Spark"),
         (r"sea|water|fish|shark|octopus|swim|lake|whale|mermaid|crab|turtle", "Brine Kelp Ripple Barnacle Tide Squish"), (r"night|dark|ghost|shadow|cave|owl|bat\b|moon|spider|wolf", "Dusk Gloom Hush Velvet Cobweb Umbra"), (r"church|guard|king|queen|lion|knight|ruin|castle|horse|eagle|griffin", "Vesper Bastion Regal Grim Thunder Marble"),
         (r"metal|glass|stone|crystal|gold|robot|machine|junk|statue", "Clank Shimmer Pebble Facet Rivet Rust"), (r"sock|lunch|cat\b|mouse|rabbit|panda|kitten|puppy|small|tiny|baby|joy", "Muffin Crumb Noodle Button Biscuit Pudding"))
PLAIN, SOFT, HARD, TITLES, EPITHETS = "Wobble Mumble Tumble Quill Snicker Fumble Gizmo Whisk".split(), "wick paws kin belly by whisker puff snout ling".split(), "fang grim jaw claw thorn gore maw spike".split(), "Captain Professor Old Baroness Doctor Uncle".split(), ("the Unhurried", "the Third", "the Mostly Harmless", "of the Quiet Hours", "the Unblinking", "the Slightly Damp", "the Magnificent", "who Knocks", "the Uninvited", "the Patient")


def names(prompt: str) -> list[str]:
    """Nine names of different character for these words, always the same nine for the same words."""
    seed = int(hashlib.sha256(prompt.strip().lower().encode()).hexdigest(), 16); text = prompt.lower()

    def draw(pool):
        nonlocal seed
        seed = seed * 6364136223846793005 + 1442695040888963407 & (1 << 128) - 1; return pool[(seed >> 64) % len(pool)]
    spent = set()

    def root():                                              # nine names from nine different words, as far as there are enough
        left = [w for w in roots if w not in spent] or PLAIN; w = draw(left); spent.add(w); return w
    roots = [w for words, names in ROOTS if re.search(rf"\b(?:{words})", text) for w in names.split()] or PLAIN; out = []
    for form in ("soft", "hard", "title", "epithet", "soft", "plain", "hard", "epithet", "double"):
        for _ in range(12):
            p = draw(PLAIN); n = {"soft": lambda: root() + draw(SOFT), "hard": lambda: root() + draw(HARD), "title": lambda: f"{draw(TITLES)} {root()}", "epithet": lambda: f"{root()} {draw(EPITHETS)}", "plain": lambda: p + draw(SOFT), "double": lambda: f"{root()} {p}bottom"}[form]()
            if n not in out and not re.search(r"(.)\1\1", n.lower()): out.append(n); break
    return out


def questions(prompt: str) -> dict:
    return {**{f"rate_{k}": {"type": "score", "instructions": q, "criteria": list(steps)} for k, (_, q, steps) in RATINGS.items()},
            "name": {"type": "choice", "instructions": "Which of these names fits the creature in `description` best?", "criteria": {n: n for n in names(prompt)}}}


def card(answers: dict) -> dict:
    """Kept with the creature: the name Jev picked, the other names in order, and the scores."""
    out = {"ratings": {}}
    for k in RATINGS:
        if row := answers.get(f"rate_{k}"): out["ratings"][k] = [round(float(row["score"]) * 25), round(max(row["probabilities"].values()), 3)]
    if row := answers.get("name"): ranked = sorted(row["probabilities"].items(), key=lambda kv: -kv[1]); out["name"], out["names"] = row["choice"], [n for n, _ in ranked[:3]]
    return out


def valid(card) -> bool:
    if not isinstance(card, dict) or set(card) - {"ratings", "name", "names"}: return False
    name = lambda n: isinstance(n, str) and 0 < len(n) <= 40 and re.fullmatch(r"[A-Za-z' -]+", n)
    number = lambda x, top: isinstance(x, (int, float)) and not isinstance(x, bool) and 0 <= x <= top
    if "name" in card and not name(card["name"]) or not isinstance(card.get("names", []), list) or len(card.get("names", [])) > 5 or not all(name(n) for n in card.get("names", [])): return False
    rows = card.get("ratings", {}); return isinstance(rows, dict) and all(k in RATINGS and isinstance(v, list) and len(v) == 2 and number(v[0], 100) and number(v[1], 1) for k, v in rows.items())


def ratings(genome: dict, decisions: list[dict] | None) -> list[dict]:
    """The scores as shown. An edit that made the creature more frightening or gentler moves the two that depend on it."""
    kept = (genome.get("card") or {}).get("ratings") or {}; first = {}
    for d in decisions or []:
        if d.get("gene") in {"menace", "comfort"} and isinstance(d.get("value"), (int, float)): first.setdefault(d["gene"], float(d["value"]))
    shift = {g: float(genome.get(g) or 0) - v for g, v in first.items()}; move = {"danger": 20 * shift.get("menace", 0), "cuddly": 20 * shift.get("comfort", 0)}
    return [{"key": k, "label": RATINGS[k][0], "value": int(min(100, max(0, v + move.get(k, 0)))), "sure": s} for k, (v, s) in kept.items() if k in RATINGS]


# temperament: energy, pride, nerves, grace, menace, play
TEMPER = {"serene": (.25, .50, .05, .75, .10, .20), "timid": (.50, .08, .92, .50, .05, .20), "curious": (.60, .40, .35, .55, .20, .50), "playful": (.90, .50, .20, .50, .10, 1.0), "noble": (.35, 1.0, .05, .80, .45, .10), "fierce": (.75, .80, .10, .45, 1.0, .10), "cunning": (.50, .55, .30, .85, .60, .35), "eerie": (.18, .50, .10, .70, .85, .05)}
SAID = {"energy": ("slow", "quick"), "pride": ("humble", "proud"), "nerves": ("calm", "nervous"), "weight": ("light-footed", "heavy"), "grace": ("clumsy", "graceful"), "menace": ("gentle", "menacing"), "play": ("serious", "playful")}


DANCES = {"serene": "elegant", "timid": "robot", "curious": "groovy", "playful": "chaotic", "noble": "elegant", "fierce": "stomp", "cunning": "groovy", "eerie": "robot"}


def dance(a, decisions: list[dict] | None) -> dict:
    """How it dances: Jev's answer with its odds, or, for a creature saved before that question, what its temper suggests."""
    row = next((d for d in reversed(decisions or []) if d.get("gene") == "dance" and d.get("probabilities")), None) if a.g.get("dance") else None
    if not row: return {"dance": a.g.get("dance") or DANCES.get(a["temperament"], "groovy"), "dance_from": "code", "dance_sure": None, "dance_odds": None}
    odds = {k: round(v, 3) for k, v in row["probabilities"].items()}; return {"dance": a.g["dance"], "dance_from": "jev", "dance_sure": odds.get(a.g["dance"]), "dance_odds": odds}


def manner(a, ph: dict, mass: float | None) -> dict:
    """How it carries itself, each from 0 to 1, from Jev's answers about temper, menace, comfort, speed, wear and bearing."""
    energy, pride, nerves, grace, menace, play = TEMPER.get(a["temperament"], TEMPER["curious"]); fright, comfort, quick, wear = (float(a[k]) for k in ("menace", "comfort", "quickness", "wear"))
    energy += .14 * (quick - 2) - .10 * max(0, wear - 2); menace = .5 * menace + .5 * fright / 4; play += .08 * (comfort - 2); nerves -= .06 * (fright - 2); grace -= .08 * max(0, wear - 2)
    if a["bearing"] in {"high", "reared"}: pride += .22
    if a["bearing"] == "low": pride -= .15; nerves += .10 if fright < 2.5 else 0
    if a["role"] in {"guardian", "ruler"}: pride += .10
    if a["life_stage"] == "young": energy += .20; play += .30; grace -= .20
    if a["life_stage"] == "old": energy -= .25; play -= .15
    weight = (math.log10(max(mass, .01)) + 1.5) / 5.2 if mass else .12 + .13 * float(a["size"]) + .08 * float(a["bulk"])
    if ph["cover"] in {"stone", "metal"}: weight += .22
    if ph["material"] in {"smoke", "energy"}: weight -= .30
    if a["condition"] in {"fat", "thin"}: weight += .12 if a["condition"] == "fat" else -.10
    out = {k: round(min(1.0, max(0.0, v)), 2) for k, v in dict(energy=energy, pride=pride, nerves=nerves, weight=weight, grace=grace, menace=menace, play=play).items()}
    ranked = sorted(out, key=lambda k: -abs(out[k] - .5) * {"pride": 1.15 if out["pride"] > .5 else .3, "nerves": 1.0 if out["nerves"] > .5 else .45, "play": 1.0 if out["play"] > .5 else .35, "grace": .8, "menace": 1.0 if out["menace"] > .5 else .7}.get(k, .9))
    first, second = ranked[:2]; say = lambda k: SAID[k][out[k] >= .5]
    return {**out, "words": f"{say(first)} and {say(second)}".capitalize()}
