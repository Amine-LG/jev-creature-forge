"""Bodies that live in water: fish, whales, crabs, squid, jellyfish. Read by bodyplan.py, which explains what each name means.

A library animal says in its row which form it has (`form=shark`, or `form=shark:hammerhead` when head and body differ). A form is a list of
parts with measures, not a finished animal: head, trunk, tail and fins each follow their own owner, so any of them can stand on another body.
Fins are data (see assembly/fins.js): from and to run along the spine from hips (0) to neck (1), sizes are shares of the body's unit."""
from __future__ import annotations

from .species import library

NOBODY = {None, "none", "none_of_these", "mix", "human"}
FEATURES: dict = {
    "fish": {"head": (.5, .8, .5), "cover": "scales"}, "cetacean": {"head": (.7, .8, .3), "cover": "skin"}, "crustacean": {"cover": "chitin"}, "jelly": {"cover": "skin", "head": (.05, 1.0, .1)},
}
NEAR: dict = {}


def pair(kind, at, low, size, shape="soft", **k): return {"kind": kind, "at": at, "low": low, "size": size, "shape": shape, **k}
def ridge(kind, a, b, size, shape="soft", **k): return {"kind": kind, "from": a, "to": b, "size": size, "shape": shape, **k}


FORMS: dict[str, dict] = {
    "fish": dict(head="fish", trunk="fish", swim="side", tail=dict(length=.13, end=.85, fin="fork", fan=.72), fins=[ridge("dorsal", .32, .70, .150), ridge("anal", .06, .30, .105), pair("pectoral", .94, -.42, .180), pair("pelvic", .60, -.86, .100)], text="A flat-sided spindle of a body"),
    "goldfish": dict(head="fish", trunk="goldfish", swim="side", tail=dict(length=.10, end=.9, fin="veil", fan=.85), fins=[ridge("dorsal", .26, .76, .185), ridge("anal", .06, .28, .13), pair("pectoral", .94, -.42, .185), pair("pelvic", .60, -.86, .14)], text="A short, deep, rounded body"),
    "shark": dict(head="shark", trunk="shark", swim="side", tail=dict(length=.20, end=.62, fin="shark", fan=1.02), fins=[ridge("dorsal", .38, .68, .225, "shark"), ridge("dorsal", .08, .16, .055, "shark"), ridge("anal", .05, .12, .045, "shark"), pair("pectoral", .74, -.50, .30, "blade", wide=.15), pair("pelvic", .24, -.70, .095, "blade", wide=.07)], text="A long round body built to cruise"),
    "eel": dict(head="eel", trunk="eel", swim="side", tail=dict(length=.86, end=.18, ribbon=.055), fins=[pair("pectoral", .98, -.10, .075)], text="One long body with a single low fin round the tail"),
    "puffer": dict(head="puffer", trunk="puffer", swim="side", tail=dict(length=.12, end=.8, fin="round", fan=.42), fins=[ridge("dorsal", .02, .16, .115), ridge("anal", .02, .14, .09), pair("pectoral", .78, .02, .135, wide=.085)], back=[{"kind": "prickles", "size": .050, "gap": .070}], text="A ball of a body, blown up and set with thorns"),
    "angler": dict(head="angler", trunk="angler", swim="side", tail=dict(length=.12, end=.8, fin="round", fan=.52), fins=[ridge("dorsal", .04, .22, .10, "spiny"), ridge("anal", .02, .16, .08), pair("pectoral", .70, .0, .115)], feelers=[{"kind": "lure", "length": .34, "thick": .011}], text="A short heavy body, most of it mouth"),
    "seahorse": dict(head="seahorse", trunk="seahorse", swim="side", pitch=1.28, nod=-.34, tail=dict(length=.86, end=.16, curl=1.15, ribs=22), fins=[ridge("dorsal", .22, .42, .105, "soft", rays=14), pair("pectoral", 1.0, .10, .055, wide=.04)], stand=.62, text="An upright body in bony rings, the tail rolled up to hold on"),
    "ray": dict(head="ray", trunk="ray", swim="ripple", tail=dict(length=1.05, end=.12, thick=.62), fins=[pair("pelvic", .10, -.10, .10, wide=.09), ridge("dorsal", .0, .06, .035, "low")], text="A flat body that has become two wide wings"),
    "manta": dict(head="manta", trunk="ray", swim="ripple", tail=dict(length=.70, end=.12, thick=.5), fins=[pair("pelvic", .10, -.10, .09, wide=.09), ridge("dorsal", .02, .12, .05, "shark")], text="A flat body that has become two wide wings"),
    "dolphin": dict(head="dolphin", trunk="dolphin", swim="updown", tail=dict(length=.20, end=.60, fin="flukes", fan=.78), fins=[ridge("dorsal", .40, .60, .165, "shark")], paddles=dict(at=.94, length=.62, thick=.72), text="A smooth round body driven by a flat tail"),
    "orca": dict(head="orca", trunk="dolphin", swim="updown", wide=1.08, tail=dict(length=.20, end=.62, fin="flukes", fan=.84), fins=[ridge("dorsal", .40, .60, .27, "shark", lean=.25)], paddles=dict(at=.92, length=.72, thick=1.05), text="A strong round body driven by a flat tail"),
    "whale": dict(head="whale", trunk="whale", swim="updown", tail=dict(length=.24, end=.62, fin="flukes", fan=1.05), fins=[ridge("dorsal", .14, .26, .055, "shark")], paddles=dict(at=.96, length=1.0, thick=.86), text="A huge body, its throat in long folds"),
    "seal": dict(head="seal", trunk="dolphin", swim="updown", wide=1.05, short=.92, girth=.76, tail=dict(length=.12, end=.8, fin="flukes", fan=.42), fins=[], paddles=dict(at=.90, length=.58, thick=.86), text="A round body in blubber, the hind feet turned into a tail"),
    "crab": dict(head="crab", trunk="crab", legs=4, stride=.66, slope=[4, 0, -8, -36, -62, -52], claws=dict(length=.86, thick=1.42), stand=.34, text="A broad hard shell, wider than it is long"),
    "lobster": dict(head="lobster", trunk="lobster", legs=4, stride=.52, girth=.52, slope=[0, 0, -10, -44, -66, -52], claws=dict(length=1.0, thick=1.22), stand=.32, tail=dict(part="tail_lobster", length=1.0, thick=1.0, lift=-.10, fin="fan"), feelers=[{"kind": "antenna", "length": .80, "thick": .011}, {"kind": "antenna", "length": .24, "thick": .007, "low": .8}], text="A long body in rings, each laid over the next"),
    "squid": dict(head="squid", trunk="squid", swim="jet", fins=[pair("mantle", .14, .10, .21, "blade", wide=.27)], feelers=[{"kind": "arms", "count": 8, "clubs": 2, "length": .34, "thick": .020}], text="A long mantle, all arms at the front"),
    "jelly": dict(head="jelly", trunk="jelly", swim="pulse", pitch=1.571, feelers=[{"kind": "threads", "count": 26, "length": .62, "thick": .0050}, {"kind": "ribbons", "count": 5, "length": .58, "thick": .042}], short=.42, stand=.62, text="A bell of clear jelly with frilled arms below it"),
}
SMOOTH = {"shark", "ray", "manta", "eel", "angler", "puffer", "seahorse"}      # fish whose skin shows no scales
HEAD_SIZE: dict = {**{f"head_{k}": 1.0 for k in {f["head"] for f in FORMS.values()} | {"hammerhead"}}, "head_ape": 1.12, "head_bovine": 1.08, "head_pig": 1.0}      # the last three belong to animals that walk: only their heads stand in this book
TAILS = {"updown": "Flat flukes that beat up and down", "side": "An upright fin that beats from side to side", "ripple": "A thin whip"}
STEER = {"updown": "No legs: two flippers steer", "jet": "No legs: it shoots backwards on a jet of water", "pulse": "No legs: it swims by closing its bell", "ripple": "No legs: the wings carry it through the water", "side": "No legs: paired fins steer"}


def form(animal: str | None, part: int = 0) -> str | None:
    """The form of an animal's body (0) or head (1), or None when it has no form in this book."""
    row = library().get(animal) if animal not in NOBODY else None
    if not row: return None
    names = str(row["axes"].get("form") or "").split(":"); return names[min(part, len(names) - 1)] or None


def head(a, animal: str | None, natural: bool) -> str | None:
    """The head part that belongs to this library animal, or None."""
    name = form(animal, 1); return None if not name else f"head_{FORMS[name]['head']}" if name in FORMS else f"head_{name}"


def shape(plan: dict, a, state: dict) -> None:
    """Lay the plan out for bodies of this book; leave all others alone."""
    natural = a["concept_type"] in {"ordinary", "modified"}; first = plan["heads"][0]
    def whose(part): v = a[f"owner_{part}"]; return v if v not in NOBODY else a["species_like"] if natural and a["species_like"] not in NOBODY else None
    if form(whose("skin")) == "jelly" and a["surface"] in {"skin", "fur", None} and not a.said("surface"): a.g["surface"] = "glass"; a.why["coat"] = []; a.because("coat", "Clear jelly that light passes through", "species_like" if natural else "owner_skin")
    if form(whose("skin")) in SMOOTH and a["surface"] == "scales" and not a.said("surface"): a.g["surface"] = "skin"; a.why["coat"] = []; a.because("coat", "Bare smooth skin: this kind of fish shows no scales", "species_like" if natural else "owner_skin")
    if first["part"] == "head_jelly" and not a.said("eye_count"): plan["eyes"]["count"] = 0; a.why["eyes"] = []; a.because("eyes", "No eyes: only light-sensing dots along the rim", "species_like" if natural else "owner_head")
    body, tail = form(whose("torso")), form(whose("tail"))
    if body and body not in {"crab", "lobster"} and plan.get("ring") and not a.said("leg_count"): plan.pop("ring"); plan["limbs"] = []             # a squid carries its arms at its mouth, not under its body
    upper = plan.get("rise") or plan.get("ring") or plan["trunk"]["part"].split("_")[0] == "bust"
    if tail and tail != body and (t := FORMS[tail].get("tail")) and t.get("fin") and plan.get("tail") and plan["tail"].get("fin"): plan["tail"].update(fin=t["fin"], fan=round(1.15 * t.get("fan", .8), 3))
    if not body or upper: hang(first); return
    F, trunk, gene = FORMS[body], plan["trunk"], "species_like" if natural else "owner_torso"; bulk = max(.7, min(1.6, a.factor("bulk") * a.factor("torso_width")))
    legs = [l for l in plan["limbs"] if l["role"] == "leg"] if not natural and not F.get("legs") else []                       # a cross may walk on the other animal's legs
    own = first["part"] in {f"head_{F['head']}", f"head_{form(whose('torso'), 1)}"}; girth = F.get("girth", 1.0)
    plan["trunk"] = {"part": f"trunk_{F['trunk']}", "length": round(a.factor("torso_length") * F.get("short", 1), 3), "width": round(bulk * F.get("wide", 1), 3), "depth": round(bulk ** .8 * F.get("deep", 1), 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": F.get("pitch", 0.0), "neck": {"length": round(max(1.0, a.factor("neck_length")), 3), "girth": girth, "pitch": 0.0, "own": True}, **({"owner": trunk["owner"]} if trunk.get("owner") else {})}
    if own: first["size"] = round(a.factor("head_ratio"), 3); first.update({"pitch": F["nod"]} if F.get("nod") else {})
    plan["back"] = [dict(b) for b in F.get("back", [])] + [b for b in plan["back"] if b["kind"] in {"shell", "snail", "hump", "quills", "plates"}]
    for part, text in (("body", F["text"]), ("neck", "No neck: the back runs straight into the head")): a.why[part] = []; a.because(part, text, gene)
    a.why["tail"] = []
    if F.get("legs"): hard(plan, a, state, F, gene); hang(first); return
    # --- water: fins instead of limbs, unless the other animal of a cross brings legs to stand on
    plan["fins"] = [{**f, "size": round(f["size"] * a.factor("leg_length"), 3)} if f["kind"] in {"pectoral", "pelvic"} else dict(f) for f in F.get("fins", []) if not (legs and f["kind"] in {"pectoral", "pelvic"})]
    if legs: plan["limbs"] = [l for l in plan["limbs"] if l["part"] != "flipper"]
    else:
        p = F.get("paddles"); plan["limbs"] = [{"part": "flipper", "at": p["at"], "role": "arm", "length": round(p["length"] * a.factor("leg_length"), 3), "thick": p["thick"], "sweep": True}] if p else []
        plan.update(swims=True, stand=F.get("stand", .50)); state["crouch"] = 0.0
        for part, text in (("legs", STEER[F["swim"]]), ("feet", "No feet")): a.why[part] = []; a.because(part, text, gene)
    if t := F.get("tail"): plan["tail"] = {"part": "stalk", "fit": True, "thick": 1.0, **t, "swim": F["swim"], "length": round(t["length"] * a.factor("tail_length"), 3)}; a.because("tail", TAILS[F["swim"]] if t.get("fin") or F["swim"] == "ripple" else "The body runs on into its tail", gene)
    else: plan.pop("tail", None); a.because("tail", "No tail", gene)
    plan["swim"] = F["swim"]; hang(first)


def hang(first: dict) -> None:
    """A lure, feelers, arms or threads belong to the head that carries them, whatever body it sits on."""
    crown = next((f for f in FORMS.values() if first["part"] == f"head_{f['head']}" and f.get("feelers")), None)
    if crown and not first.get("feelers"): first["feelers"] = [dict(f) for f in crown["feelers"]]


def hard(plan: dict, a, state: dict, F: dict, gene: str) -> None:
    """Crabs and lobsters: jointed legs along the edge of the shell, two pincers in front."""
    from .schemes import COUNT
    asked = COUNT.get(a["leg_count"], 0); n = max(1, asked // 2) if asked and (a.said("leg_count") or gene != "species_like" and asked > 4) else F["legs"]
    if (part := head(a, a["owner_head"] if a["owner_head"] not in NOBODY else a["species_like"], gene == "species_like")): plan["heads"][0].update(part=part, size=round(a.factor("head_ratio"), 3), axes={}); plan["heads"][0].pop("beak", None); plan["heads"][0].pop("ears", None); a.why["head"] = []; a.because("head", "Eyes on short stalks, and small jaws below them", gene)
    long = a.factor("leg_length"); mark = {"owner": plan["trunk"]["owner"]} if plan["trunk"].get("owner") else {}; c = F["claws"]; arms = max(1, COUNT.get(a["arm_count"], 2) // 2) if a.said("arm_count") else 1
    plan["limbs"] = [{"part": "fore_arthropod", "at": round(1 - i / (n - 1), 3) if n > 1 else .5, "role": "leg", "length": round((F.get("stride", .76) - .05 * abs(i - 1)) * long, 3), "thick": round(F.get("girth", .72) * a.factor("bulk") ** .5, 3), "spread": 1.0, "slope": F["slope"], "fan": round(118 - 66 * (1 - i / max(1, n - 1)) if n > 1 else 90, 1), **mark} for i in range(n)]
    plan["limbs"] += [{"part": "arm_pincer", "at": round(1.0 - .12 * i, 3), "role": "arm", "length": round(c["length"] * a.factor("arm_length"), 3), "thick": c["thick"], "swing": .1 * i, **mark} for i in range(arms)]
    plan["stand"] = round(F["stand"] * (.6 + .4 * long), 3); state["crouch"] = 0.0
    if t := F.get("tail"): plan["tail"] = {**t, "length": round(t["length"] * a.factor("tail_length"), 3), **mark}; a.because("tail", "A tail in rings that ends in a fan", gene)
    else: plan.pop("tail", None); a.because("tail", "The tail is folded away under the shell", gene)
    for part, text in (("legs", f"{n * 2} jointed legs and {'two' if arms == 1 else arms * 2} pincers"), ("feet", "Each leg ends in a point")): a.why[part] = []; a.because(part, text, "leg_count" if part == "legs" and a.said("leg_count") else gene)
