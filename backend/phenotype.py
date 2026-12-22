"""Turn a genome into a body: pure code, no model call.

Order of authority, weakest first:
  1. the resembled animals, blended by Jev's stored probabilities
  2. ecology (climate, habitat, diet, lifestyle, age, condition)
  3. proportions and colours Jev inferred for creatures that are not plain animals
  4. the user's explicit words, which always win
Every step writes down why, so each visible part can explain itself.
"""
from __future__ import annotations

import math

from .config import ROOT
from .species import NONE, blend_weights, library, mix

PHENOTYPE_VERSION = 1
# Library family -> (3D asset, the animal its rest shape was fitted to, height of that rest shape in metres)
ASSETS = {
    "canine": ("canine", "grey_wolf", .75),
    "feline": ("feline", "lion", 1.10),
    "ungulate": ("ungulate", "red_deer", 1.20),
    "equine": ("equine", "horse", 1.55),
}
AXES = ("leg_length", "leg_thickness", "torso_length", "chest_depth", "bulk", "neck_length", "neck_thickness", "head_size", "muzzle_length",
        "muzzle_width", "cheek_width", "ear_length", "ear_width", "tail_length", "tail_thickness", "paw_size")
LIMITS = {"ear_length": (.4, 3.1), "ear_width": (.5, 2.2), "leg_length": (.5, 1.7), "bulk": (.65, 1.5), "tail_length": (.15, 2.0), "neck_length": (.6, 2.8), "muzzle_length": (.45, 1.6)}
REGIONS = ("ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw",
           "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank")
# Colour, hair length in metres, tip colour, share of dark-tipped hair, undercoat, wet gloss.
WOLF = {
    "ear_in": ("d6ccbd", .016, "a99b89", .15, "a1958a", 0), "ear_out": ("7c6450", .010, "1c1714", .5, "4d4037", 0), "nose": ("1b1817", 0, "1b1817", 0, "0f0d0c", 1), "lid": ("1b1614", 0, "1b1614", 0, "100d0b", .8), "lip": ("1b1614", 0, "1b1614", 0, "130f0e", .7),
    "bridge": ("7e6650", .005, "2d2520", .5, "50443a", 0), "muzzle": ("dfd6c8", .008, "b9ac9a", .12, "a3978a", 0), "chin": ("eee8de", .011, "d8cebf", .08, "b1a69a", 0), "browspot": ("ded2bf", .011, "a08f7a", .12, "8f8172", 0), "cheek": ("e2d9ca", .052, "8a7b6b", .14, "a1958a", 0),
    "eyering": ("5c4c40", .007, "1f1916", .55, "433830", 0), "forehead": ("75675a", .015, "16110f", .62, "4f463e", 0), "tail": ("82735f", .064, "161211", .55, "5f564d", 0), "tail_tip": ("2c2521", .060, "0b0908", .8, "332d29", 0),
    "pad": ("231f1d", 0, "231f1d", 0, "211c1a", .25), "paw": ("cfc2ae", .009, "9b8a74", .12, "8b7f70", 0), "leg_lower": ("bfa98b", .014, "8b7760", .2, "7f7263", 0), "leg_upper": ("a18d74", .028, "3f352d", .38, "6d6357", 0),
    "throat": ("ddd4c5", .080, "7d7062", .2, "978d81", 0), "ruff": ("9c8e7c", .094, "17120f", .52, "6f675d", 0), "nape": ("6e6255", .084, "0c0908", .7, "575048", 0), "belly": ("cfc4b3", .054, "897c6c", .15, "8d8478", 0), "saddle": ("71665a", .068, "0a0807", .74, "575049", 0), "flank": ("978a78", .052, "211b18", .46, "6b635a", 0),
}
# Which of a species' nine library colours paints each region: back side belly legs face muzzle ear tail tail tip.
SOURCE = {"ear_in": 2, "ear_out": 6, "bridge": 4, "muzzle": 5, "chin": 5, "browspot": 5, "cheek": 5, "eyering": 4, "forehead": 4, "tail": 7, "tail_tip": 8, "paw": 3, "leg_lower": 3, "leg_upper": 1, "throat": 2, "ruff": 1, "nape": 0, "belly": 2, "saddle": 0, "flank": 1}
BARE = ("nose", "lid", "lip", "pad")
GROUPS = {"back_color": ("saddle", "nape"), "belly_color": ("belly", "throat", "chin"), "face_color": ("bridge", "muzzle", "cheek", "forehead", "eyering", "browspot"), "ear_color": ("ear_in", "ear_out"), "leg_color": ("leg_lower", "leg_upper"), "foot_color": ("paw",), "tail_color": ("tail", "tail_tip"), "nose_color": ("nose",)}
COLORS = {"deep_red": "7a1a16", "pale_gold": "d8c088", "dark_brown": "3a261a", "crimson": "a01a20", "ember": "b84a1c", "orange": "c86a1e", "gold": "b88a2c", "yellow": "d8b830", "lime": "9ac030", "emerald": "1f7a48", "mint": "a0d8bc", "teal": "1f7a7a", "cyan": "30a8c0",
          "ice_blue": "bcd8e4", "cobalt": "2448a0", "navy": "1a2444", "violet": "5a2c90", "magenta": "b02a88", "pink": "e09ab0", "rose": "b8707c", "white": "f0eee8", "silver": "b0b4b8", "gray": "85827e", "charcoal": "34322f", "black": "141210", "brown": "6a4a30", "tan": "b8986c"}
PUPIL = {"round": (.36, .36), "slit": (.13, .52), "horizontal": (.62, .24)}
GLASSY = {"glass", "crystal", "ice", "energy", "smoke", "metal", "stone", "slime"}
WORDS = {"leg_length": "legs", "leg_thickness": "leg thickness", "torso_length": "body", "chest_depth": "chest", "bulk": "build", "neck_length": "neck", "neck_thickness": "neck thickness", "head_size": "head", "muzzle_length": "muzzle", "muzzle_width": "muzzle width",
         "cheek_width": "cheeks", "ear_length": "ears", "ear_width": "ear width", "tail_length": "tail", "tail_thickness": "tail fullness", "paw_size": "feet"}


def linear(code: str) -> list[float]:
    out = []
    for i in (0, 2, 4):
        c = int(code[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return out


def luma(c) -> float:
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


def toward(a, b, t) -> list[float]:
    return [x + (y - x) * t for x, y in zip(a, b)]


def coat_of(species_id: str) -> dict[str, dict]:
    """One animal's coat, region by region, in linear light."""
    s = library()[species_id]
    coat, special = s["coat"], s["coat"]["colors"] == ["*wolf"]
    colors = coat["colors"] + coat["colors"][-1:] * 9
    if len(coat["colors"]) == 3:                    # back, side, belly only
        b, d, u = coat["colors"]
        colors = [b, d, u, d, d, u, d, b, b]
    short = (coat["hair_mm"] / 60) ** .85 if coat["hair_mm"] else 0
    out = {}
    for region in REGIONS:
        main, length, tip, share, root, wet = WOLF[region]
        if special or region in BARE:
            out[region] = {"main": linear(main), "length": length, "tip": linear(tip), "share": share, "root": linear(root), "wet": wet}
        else:
            slot = 4 if region == "cheek" and s["family"] in {"ungulate", "equine", "bovine", "bear", "feline"} else SOURCE[region]
            c = linear(colors[slot] if colors[slot] != "0" else colors[0])
            level = min(1, .55 + 1.6 * luma(c))
            out[region] = {"main": c, "length": max(.0032, length * short), "tip": [x * .16 for x in c] if coat["tip_share"] > .05 else [x * .72 for x in c],
                           "share": share * coat["tip_share"] / .62 if coat["tip_share"] > .05 else .22, "root": [x * .62 * level for x in c], "wet": 0}
        if region in s["regions"] and isinstance(s["regions"][region], str) and len(s["regions"][region]) == 6:
            c = linear(s["regions"][region]); out[region].update(main=c, root=[x * .62 for x in c], tip=[x * .6 for x in c])
    if s["family"] == "feline" and region_size(s) > 40: out["nose"].update(main=linear("6e4038"), tip=linear("6e4038"), root=linear("5a322c"), wet=.55)
    if s["family"] == "equine":                       # long mane and tail, bare-looking face
        dark = linear("17110d") if s["coat"]["pattern"] != "zebra" else linear("241d18")
        for region, length in {"nape": .20, "tail": .42, "tail_tip": .46}.items(): out[region].update(length=length if s["coat"]["pattern"] == "mane_horse" else {"nape": .06, "tail": .03, "tail_tip": .20}[region], main=dark if region != "tail" or s["coat"]["pattern"] == "mane_horse" else out[region]["main"], root=[x * .6 for x in dark], tip=[x * 1.6 for x in dark], share=.3)
    if s["family"] == "ungulate": out["nose"].update(root=linear("0d0b0a"), wet=.8); out["ear_in"]["main"] = toward(out["ear_in"]["main"], linear("d8cdbd"), .5)
    if s["coat"]["pattern"] == "mane":
        for region, length in {"ruff": .15, "nape": .17, "throat": .15, "cheek": .035}.items():
            c = linear("5a3820" if region != "cheek" else "8a5c34")
            out[region].update(length=length, main=c, root=[x * .5 for x in c], tip=linear("1f120b"), share=.5)
    return out


def region_size(s: dict) -> float:
    return s["measures"]["shoulder_cm"] or 0


def axes_of(species_id: str, base_id: str) -> dict[str, float]:
    """Proportions relative to the mesh's own animal: measured where the library has measurements, authored elsewhere."""
    s, b = library()[species_id], library()[base_id]
    m, n = s["measures"], b["measures"]
    out = {}
    if m["shoulder_cm"] and n["shoulder_cm"]:
        out["leg_length"] = 1 + ((m["shoulder_cm"] / m["body_cm"]) / (n["shoulder_cm"] / n["body_cm"]) - 1) * 1.1
        out["bulk"] = ((m["mass_kg"] / m["body_cm"] ** 3) / (n["mass_kg"] / n["body_cm"] ** 3)) ** .22
    if m["tail_cm"] and n["tail_cm"]:
        out["tail_length"] = (m["tail_cm"] / m["body_cm"]) / (n["tail_cm"] / n["body_cm"])
    # Small animals have relatively larger, rounder heads.
    out.update({k: v for k, v in s["axes"].items() if k in AXES})
    return {k: min(max(v, .5), 2.9) for k, v in out.items()}


class Body:
    def __init__(self):
        self.axes = {k: 1.0 for k in AXES}
        self.why: dict[str, list[dict]] = {}

    def because(self, part: str, text: str, kind: str, gene: str | None = None):
        self.why.setdefault(part, []).append({"text": text, "kind": kind, "gene": gene})

    def scale(self, axis: str, factor: float, text: str, kind: str, gene: str | None = None):
        if abs(factor - 1) < .015:
            return
        self.axes[axis] *= factor
        self.because(PART_OF[axis], text, kind, gene)


PART_OF = {"leg_length": "legs", "leg_thickness": "legs", "torso_length": "body", "chest_depth": "body", "bulk": "body", "neck_length": "neck", "neck_thickness": "neck", "head_size": "head", "muzzle_length": "muzzle", "muzzle_width": "muzzle",
           "cheek_width": "head", "ear_length": "ears", "ear_width": "ears", "tail_length": "tail", "tail_thickness": "tail", "paw_size": "feet"}
GENE_AXES = {"leg_length": ("leg_length",), "neck_length": ("neck_length",), "muzzle_length": ("muzzle_length",), "muzzle_width": ("muzzle_width",), "head_ratio": ("head_size",), "ear_scale": ("ear_length", "ear_width"),
             "tail_length": ("tail_length",), "torso_length": ("torso_length",), "bulk": ("bulk", "leg_thickness"), "torso_width": ("bulk",)}
EXPLICIT = (.45, .72, 1.0, 1.35, 1.7)
COLD = {"arctic": 2, "cold": 1, "temperate": 0, "hot": -1, "tropical": -1}


def percent(f: float) -> str:
    return f"{abs(round((f - 1) * 100))}% {'larger' if f > 1 else 'smaller'}"


def interpolate(table, v: float) -> float:
    i = min(int(max(v, 0)), len(table) - 2)
    return table[i] + (table[i + 1] - table[i]) * (min(max(v, 0), len(table) - 1) - i)


def ecology(genome: dict, own: dict, body: Body) -> dict:
    """Known ecological rules, applied only where the request departs from the animal's own way of life."""
    state = {"hair": 1.0, "pale": 0.0, "dark": 0.0, "wet": 0.0, "crouch": 0.0, "age": "adult", "grey": 0.0, "scars": 0.0, "scale": 1.0}
    climate = genome.get("climate", "unspecified"); habitat = genome.get("habitat", "unspecified"); diet = genome.get("diet", "unspecified")
    if climate in COLD:
        shift = COLD[climate] - COLD.get(own["climate"], 0)
        if shift:
            state["hair"] *= 1 + (.28 if shift > 0 else .22) * shift
            body.because("coat", f"{climate} climate: {'longer, denser' if shift > 0 else 'shorter, thinner'} coat than usual", "ecology", "climate")
            for axis, step in (("ear_length", -.09), ("leg_length", -.025), ("bulk", .045)):   # Allen's and Bergmann's rules
                body.scale(axis, 1 + step * shift, f"{climate} climate: {WORDS[axis]} changed to {'keep' if shift > 0 else 'lose'} heat", "ecology", "climate")
    if habitat != "unspecified" and habitat != own["habitat"]:
        if habitat == "desert": state["pale"] = .22; body.scale("ear_length", 1.12, "desert: larger ears shed heat", "ecology", "habitat"); body.because("coat", "desert: paler, sand-toned coat", "ecology", "habitat")
        elif habitat == "forest": state["dark"] = .12; body.because("coat", "forest: slightly darker coat", "ecology", "habitat")
        elif habitat == "tundra": state["pale"] = .18; state["hair"] *= 1.12; body.scale("paw_size", 1.12, "snow: broader feet", "ecology", "habitat")
        elif habitat == "swamp": state["wet"] = .55; body.scale("paw_size", 1.12, "swamp: broader feet on soft ground", "ecology", "habitat"); body.because("coat", "swamp: damp, clumped coat", "ecology", "habitat")
        elif habitat == "mountain": body.scale("leg_length", .95, "mountain: shorter, stronger legs", "ecology", "habitat"); body.scale("chest_depth", 1.08, "mountain: deeper chest", "ecology", "habitat")
    if diet != "unspecified" and diet != own["diet"]:
        if diet == "meat": body.scale("cheek_width", 1.08, "meat eater: larger jaw muscles", "ecology", "diet")
        elif diet == "plants": body.scale("bulk", 1.06, "plant eater: larger gut", "ecology", "diet"); body.scale("muzzle_width", 1.08, "plant eater: broader muzzle", "ecology", "diet")
        elif diet in {"fish", "insects"}: body.scale("muzzle_length", 1.1, f"eats {diet}: longer, narrower muzzle", "ecology", "diet"); body.scale("muzzle_width", .9, f"eats {diet}: longer, narrower muzzle", "ecology", "diet")
    life = genome.get("lifestyle", "unspecified")
    if life != own["lifestyle"]:
        if life == "sprinting": body.scale("leg_length", 1.07, "sprinter: longer legs", "ecology", "lifestyle"); body.scale("chest_depth", 1.1, "sprinter: deep chest", "ecology", "lifestyle"); body.scale("bulk", .92, "sprinter: slim body", "ecology", "lifestyle")
        elif life == "burrowing": body.scale("leg_length", .88, "digger: shorter legs", "ecology", "lifestyle"); body.scale("paw_size", 1.15, "digger: large feet", "ecology", "lifestyle")
        elif life == "climbing": body.scale("tail_length", 1.12, "climber: longer tail for balance", "ecology", "lifestyle"); body.scale("paw_size", 1.08, "climber: large feet", "ecology", "lifestyle")
        elif life == "swimming": body.scale("paw_size", 1.15, "swimmer: broad feet", "ecology", "lifestyle"); body.scale("neck_thickness", 1.06, "swimmer: strong neck", "ecology", "lifestyle")
        elif life == "guarding": body.scale("bulk", 1.08, "stands its ground: heavier build", "ecology", "lifestyle"); body.scale("neck_thickness", 1.08, "stands its ground: thicker neck", "ecology", "lifestyle")
    if life == "stealth": state["crouch"] = .55; body.because("body", "stalking: body held low, head level with the back", "ecology", "lifestyle")
    stage = genome.get("life_stage", "unspecified")
    if stage == "young":
        state.update(age="young", scale=.5)
        for axis, f in (("head_size", 1.28), ("muzzle_length", .74), ("muzzle_width", 1.05), ("leg_thickness", 1.14), ("paw_size", 1.24), ("tail_length", .8), ("torso_length", .9), ("neck_length", .85)):
            body.scale(axis, f, f"young: {WORDS[axis]} {percent(f)}", "ecology", "life_stage")
    elif stage == "old":
        state.update(age="old", grey=.45)
        body.scale("bulk", .94, "old: muscle has thinned", "ecology", "life_stage"); body.because("muzzle", "old: grey muzzle and brows", "ecology", "life_stage"); body.because("eyes", "old: slightly clouded eyes", "ecology", "life_stage")
    condition = genome.get("condition", "unspecified")
    if condition == "scarred": state["scars"] = 1.0; body.because("coat", "scarred: old wounds where hair no longer grows", "ecology", "condition")
    elif condition == "thin": body.scale("bulk", .82, "thin: little fat or muscle", "ecology", "condition"); body.scale("leg_thickness", .9, "thin: bony legs", "ecology", "condition")
    elif condition == "wet": state["wet"] = 1.0; body.because("coat", "soaked: hair clings in dark locks", "ecology", "condition")
    elif condition == "muscular": body.scale("bulk", 1.1, "muscular build", "ecology", "condition"); body.scale("leg_thickness", 1.12, "muscular legs", "ecology", "condition")
    elif condition == "fat": body.scale("bulk", 1.2, "well fed", "ecology", "condition")
    return state


def recolour(row: dict, target, amount: float, reference: float) -> None:
    """Repaint a region while keeping its own light and dark structure."""
    for key in ("main", "tip", "root"):
        level = min(max((luma(row[key]) + .02) / (reference + .02), .25), 1.8)
        row[key] = toward(row[key], [min(1, x * level) for x in target], amount)


def scene_for(genome: dict, own: dict) -> dict:
    habitat = genome.get("habitat", "unspecified"); climate = genome.get("climate", "unspecified")
    habitat = own["habitat"] if habitat == "unspecified" else habitat
    winter = climate in {"arctic", "cold"} or (climate == "unspecified" and own["climate"] == "arctic") or habitat == "tundra"
    if winter: return {"sky": "snowy_forest_path_01", "ground": "snow", "name": "winter woodland", "exposure": 2.2}
    if habitat == "desert": return {"sky": "goegap", "ground": "sand", "name": "desert edge", "exposure": 1.7}
    if habitat in {"savanna", "grassland"}: return {"sky": "kiara_5_noon", "ground": "dry", "name": "dry savanna" if habitat == "savanna" else "open grassland", "exposure": 1.7}
    if habitat in {"swamp", "river", "coast", "ocean"}: return {"sky": "near_the_river_01", "ground": "mud", "name": "wetland edge", "exposure": 1.8}
    if habitat == "mountain": return {"sky": "alps_field", "ground": "rock", "name": "mountain meadow", "exposure": 1.8}
    return {"sky": "autumn_forest_04", "ground": "leaves", "name": "autumn forest", "exposure": 1.8}


HORN_STYLES = {"curved": "curved", "straight": "straight_long", "branching": "antlers", "spiral": "spiral", "pincers": "pincers", "crown": "crown"}
WING_KINDS = {"insect": "insect", "bat": "bat", "feathered": "feathered"}


def parts_of(genome: dict, weights: dict, origin: dict, body: "Body", coat: dict) -> dict:
    """Horns, wings and stinger: which kind, how large, what colour, and why."""
    parts, lib = {}, library(); lead = max(weights, key=weights.get); family = lib[lead]["family"]; donor = genome.get("appendage_like")
    said = lambda gene: origin.get(gene) in {"explicit", "edit"}
    colour = lambda gene, default: linear(COLORS[genome[gene]]) if genome.get(gene) in COLORS and (said(gene) or genome.get("concept_type") == "invented") else default
    size = lambda gene: interpolate((.45, .72, 1.0, 1.3, 1.65), genome[gene]) if isinstance(genome.get(gene), (int, float)) and (said(gene) or genome.get("concept_type") in {"invented", "hybrid"}) else 1.0
    own = lib[lead]["axes"].get("horns"); given = lib[donor]["axes"].get("horns") if donor in lib else None
    if genome.get("has_horns", own is not None) and not (genome.get("has_horns") and not own and genome.get("concept_type") == "ordinary"):
        kind = own if own and donor in {lead, None, NONE} else given
        if said("horn_style") or not kind: kind = HORN_STYLES.get(genome.get("horn_style"), "curved")
        scale = {"small_antlers": .5, "palmate": 1.1}.get(kind, 1.0) * size("horn_scale"); antler = kind in {"antlers", "small_antlers", "palmate"}
        base = linear("6a4a30") if antler else linear("4a3c30") if kind != "nubs" else coat["forehead"]["main"]
        parts["horns"] = {"kind": "antlers" if antler else kind, "scale": round(scale, 3), "main": colour("horn_color", base), "tip": colour("horn_color", linear("d8c8a8") if antler else [x * .5 for x in base]), "gloss": {"matte": .05, "gloss": .9}.get(genome.get("horn_finish"), .3)}
        source = lib[donor]["name"].lower() if given and kind == given else lib[lead]["name"].lower() if own and kind == own else None
        body.because("horns", f"{'Antlers' if antler else 'Horns'} of a {source}" if source else "You asked for horns" if said("has_horns") else "Imagined with horns", "species" if source else "explicit" if said("has_horns") else "inferred", "appendage_like" if source else "horn_style")
    if genome.get("has_wings"):
        kind = WING_KINDS.get(genome.get("wing_style"), "feathered"); main = colour("wing_color", coat["saddle"]["main"])
        parts["wings"] = {"kind": kind, "scale": round(size("wing_scale"), 3), "main": main, "tip": [x * .35 for x in main], "spread": 1}
        body.because("wings", f"{'You asked for' if said('has_wings') else 'Imagined with'} {kind} wings, joined above the shoulder blades", "explicit" if said("has_wings") else "inferred", "has_wings")
        if said("wing_color"): body.because("wings", f"You asked for {genome['wing_color'].replace('_', ' ')} wings", "explicit", "wing_color")
    if genome.get("tail_style") == "scorpion":
        main = colour("tail_color", linear("3a2618")); parts["tail"] = {"kind": "scorpion", "scale": 1.0, "main": main, "tip": [x * .3 for x in main]}
        body.axes["tail_length"] = .15; body.because("tail", "Stinger tail: five segments and a barb, joined at the tail root", "explicit" if said("tail_style") else "inferred", "tail_style")
    if family in {"feline", "canine"}: parts["whiskers"] = {"length": 1.0 if family == "feline" else .55, "main": linear("e8e2d8") if family == "feline" else linear("2a2622")}
    return parts


def build(genome: dict, decisions: list[dict] | None = None) -> dict:
    """The complete, deterministic description the renderer draws."""
    origin = {}
    for d in decisions or []:
        origin[d.get("gene")] = d.get("origin")
    stored = genome.get("likeness") or {}
    whole = genome.get("species_like", NONE)
    weights = blend_weights(stored.get("species_like") or ({whole: 1.0} if whole != NONE else {}))
    if whole in library() and (whole not in weights or weights[whole] < max(weights.values())):          # the user switched to a runner-up
        weights = {whole: 1.0}
    if not weights:
        return {"version": PHENOTYPE_VERSION, "asset": None, "fallback": "No real animal is close enough to build a realistic body from.", "why": {}}
    top = max(weights, key=weights.get); lead = library()[top]; family = lead["family"]
    names = " + ".join(f"{library()[k]['name']} {round(w * 100)}%" for k, w in sorted(weights.items(), key=lambda kv: -kv[1]))
    if family not in ASSETS:
        return {"version": PHENOTYPE_VERSION, "asset": None, "species": weights, "label": names, "fallback": f"There is no realistic 3D body for {lead['name'].lower()} yet, so this creature uses the 2D drawing.", "why": {}}
    if genome.get("leg_count") not in {None, "four"} or genome.get("concept_type") == "hybrid" and genome.get("body_plan") not in {None, "quadruped"}:
        return {"version": PHENOTYPE_VERSION, "asset": None, "species": weights, "label": names, "fallback": "This body plan has no realistic 3D version yet, so this creature uses the 2D drawing.", "why": {}}
    asset, base, height = ASSETS[family]; body = Body()
    body.because("body", f"Built from: {names}", "species", "species_like")

    def likeness(gene: str) -> dict[str, float]:
        chosen = genome.get(gene, whole)
        if chosen in {None, NONE, whole}: return weights
        found = blend_weights(stored.get(gene) or {chosen: 1.0})
        return found if found.get(chosen, 0) >= max(found.values(), default=1) else {chosen: 1.0}

    head, coat_from, limb = likeness("head_like"), likeness("coat_like"), likeness("limb_like")
    measured = {k: axes_of(k, base) for k in {*weights, *head, *limb} if library()[k]["family"] == family}
    for axis in AXES:
        source = head if PART_OF[axis] in {"head", "muzzle", "ears"} else limb if PART_OF[axis] in {"legs", "feet"} else weights
        usable = {k: w for k, w in source.items() if k in measured} or weights
        total = sum(usable.values()); factor = sum(w * measured[k].get(axis, 1.0) for k, w in usable.items()) / total
        body.scale(axis, factor, f"{WORDS[axis].capitalize()} {percent(factor)} than a {library()[base]['name'].lower()}'s, from {max(usable, key=usable.get).replace('_', ' ')}", "species", "species_like")
    state = ecology(genome, lead["ecology"], body)

    # Proportions Jev inferred, then the user's own words.
    concept = genome.get("concept_type"); explicit_axes = set()
    for gene, axes in GENE_AXES.items():
        value = genome.get(gene)
        if not isinstance(value, (int, float)) or isinstance(value, bool): continue
        said = origin.get(gene) in {"explicit", "edit"}
        if said:
            f = interpolate(EXPLICIT, value)
            for axis in axes: body.scale(axis, f, f"You asked for it: {WORDS[axis]} {percent(f)}", "explicit", gene); explicit_axes.add(axis)
        elif concept in {"invented", "hybrid"}:
            f = 1 + (value - 2) * .10
            for axis in axes: body.scale(axis, f, f"Imagined creature: {WORDS[axis]} {percent(f)}", "inferred", gene)
    for axis in AXES:
        low, high = LIMITS.get(axis, (.55, 1.9)); body.axes[axis] = min(max(body.axes[axis], low), high)

    # Coat: blend whole coats in linear light, then ecology, then colours.
    coats = {k: coat_of(k) for k in coat_from if library()[k]["coat"]["hair_mm"] or library()[k]["coat"]["colors"]}
    total = sum(coat_from.values()); coat = {}
    for region in REGIONS:
        rows = [(coat_from[k] / total, coats[k][region]) for k in coats]
        coat[region] = {"main": [sum(w * r["main"][i] for w, r in rows) for i in range(3)], "tip": [sum(w * r["tip"][i] for w, r in rows) for i in range(3)], "root": [sum(w * r["root"][i] for w, r in rows) for i in range(3)],
                        "length": sum(w * r["length"] for w, r in rows), "share": sum(w * r["share"] for w, r in rows), "wet": sum(w * r["wet"] for w, r in rows)}
    coat_lead = max(coat_from, key=coat_from.get); body.because("coat", f"Coat of {library()[coat_lead]['name'].lower()}", "species", "coat_like")
    sand, grey = linear("d8c09a"), linear("c8c4bc")
    for region, row in coat.items():
        if region in BARE: continue
        row["length"] *= state["hair"]
        for key in ("main", "root", "tip"):
            if state["pale"]: row[key] = toward(row[key], sand, state["pale"])
            if state["dark"]: row[key] = [x * (1 - state["dark"]) for x in row[key]]
            if state["grey"]: row[key] = toward(row[key], grey, state["grey"] * {"muzzle": 1.6, "chin": 1.5, "browspot": 1.6, "bridge": 1.1, "eyering": 1.2, "cheek": .9, "forehead": .7}.get(region, .28) * .8)
    # Hair is stored in real millimetres; a small animal shown large needs its coat enlarged with it.
    stature = (height / max(.12, (lead["measures"]["shoulder_cm"] or height * 100) / 100)) ** .7
    for region in REGIONS: coat[region]["length"] *= stature
    reference = luma(coat["flank"]["main"])
    primary = genome.get("primary_color")
    strength = 1.0 if origin.get("primary_color") in {"explicit", "edit"} else .55 if concept == "invented" else 0
    if primary in COLORS and strength:
        for region in REGIONS:
            if region not in BARE: recolour(coat[region], linear(COLORS[primary]), strength * (.55 if region in {"belly", "throat", "chin", "muzzle", "ear_in"} and primary not in {"black", "white"} else .92), reference)
        body.because("coat", f"{'You asked for' if strength == 1 else 'Imagined as'} {primary.replace('_', ' ')}", "explicit" if strength == 1 else "inferred", "primary_color")
    for gene, regions in GROUPS.items():
        value = genome.get(gene)
        if value in COLORS and origin.get(gene) in {"explicit", "edit"}:
            for region in regions: recolour(coat[region], linear(COLORS[value]), 1, luma(coat[region]["main"]))
            body.because({"foot_color": "feet", "leg_color": "legs", "ear_color": "ears", "tail_color": "tail", "face_color": "head", "nose_color": "muzzle"}.get(gene, "coat"), f"You asked for {value.replace('_', ' ')}", "explicit", gene)

    eye_from = lead if genome.get("head_like", whole) in {whole, NONE, None} else library().get(genome["head_like"], lead)
    iris = [x * .8 for x in linear(eye_from["eye"]["iris"])]; body.because("eyes", f"Eyes of {eye_from['name'].lower()}", "species", "species_like")
    if genome.get("eye_color") in COLORS and origin.get("eye_color") in {"explicit", "edit"}:
        iris = linear(COLORS[genome["eye_color"]]); body.because("eyes", f"You asked for {genome['eye_color'].replace('_', ' ')} eyes", "explicit", "eye_color")
    if state["age"] == "old": iris = toward(iris, [.35, .36, .36], .25)

    ratio = lead["measures"]["shoulder_cm"] or height * 100
    metres = sum(w * (library()[k]["measures"]["shoulder_cm"] or ratio) for k, w in weights.items()) / 100 * state["scale"]
    if origin.get("size") in {"explicit", "edit"}: metres *= interpolate((.4, .7, 1, 1.5, 2.4), genome["size"]); body.because("body", "You asked for this size", "explicit", "size")
    surface = genome.get("surface"); material = surface if surface in GLASSY and (origin.get("surface") == "explicit" or concept == "invented") else None
    if material: body.because("coat", f"Made of {material}", "explicit" if origin.get("surface") == "explicit" else "inferred", "surface")
    pattern = library()[coat_lead]["coat"]["pattern"]
    if origin.get("pattern") == "explicit": pattern = {"stripes": "stripes", "spots": "spots"}.get(genome.get("pattern"), pattern)
    if pattern == "stripes": body.because("coat", "Stripes run around the body along the skin, as a tiger's do", "species", "pattern")
    parts = parts_of(genome, weights, origin, body, coat); own = lead["ecology"]
    glass = linear(COLORS[primary]) if primary in COLORS and primary not in {"white", "gray"} else [.72, .86, .84]
    return {
        "version": PHENOTYPE_VERSION, "asset": asset, "species": {k: round(w, 4) for k, w in weights.items()}, "label": names, "height_m": round(metres, 3),
        "axes": {k: round(v - 1, 4) for k, v in body.axes.items()},
        "coat": {r: [*(round(x, 5) for x in c["main"]), round(c["length"], 5), *(round(x, 5) for x in c["tip"]), round(c["share"], 4), *(round(x, 5) for x in c["root"]), round(c["wet"], 3)] for r, c in coat.items()},
        "pattern": pattern, "ink": [x * .9 for x in linear("1c130d")] if pattern != "white_spots" else linear("efe6d6"), "material": material, "glass": glass, "parts": parts, "translucent": bool(genome.get("translucent")) or material in {"glass", "crystal", "ice"},
        "eye": {"iris": [round(x, 4) for x in iris], "pupil": list(PUPIL.get(eye_from["eye"]["pupil"], PUPIL["round"]))},
        "state": {k: v for k, v in state.items() if k != "scale"}, "movement": genome.get("movement", "walk"), "expression": genome.get("expression", "alert"),
        "scene": scene_for(genome, own), "why": body.why, "fallback": None,
    }


def buildable() -> dict[str, str]:
    """Animals with a realistic 3D body, as choice options."""
    return {**{k: f"{s['name']} ({s['latin']})" for k, s in library().items() if s["family"] in ASSETS}, NONE: "None of these animals is a meaningful likeness"}


def alternatives(genome: dict, decisions: list[dict], *, close: float = .22) -> list[dict]:
    """Answers Jev was unsure about, with the runner-up that can replace them without a new call."""
    found = []
    for d in decisions or []:
        p = {k: v for k, v in (d.get("probabilities") or {}).items() if isinstance(v, (int, float))}
        if d.get("primitive") != "choice" or d.get("origin") in {"explicit", "derived"} or len(p) < 2: continue
        ranked = sorted(p.items(), key=lambda kv: -kv[1]); (a, pa), (b, pb) = ranked[:2]
        if genome.get(d["gene"]) not in {a, b}: continue
        if pa - pb <= close and pb >= .15 and b != NONE:
            found.append({"gene": d["gene"], "label": d.get("label", d["gene"]), "current": genome.get(d["gene"]), "options": [{"value": a, "p": round(pa, 3)}, {"value": b, "p": round(pb, 3)}]})
    return found
