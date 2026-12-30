"""Turn a genome into a drawable creature: pure code, no model call.

bodyplan.py decides the anatomy. This module adds what covers it (coat, colour, pattern, material, eyes),
the parts that join it (horns, wings, sting), and the place it stands in. The user's own words always win;
then Jev's answers; then rules and defaults written here. Every visible choice records which of the three decided it.
"""
from __future__ import annotations


from . import figures, people
from .bodies import built
from .bodyplan import BOOKS, WORDS_ORIGIN, Answers, clamp, design, interpolate, lead
from .bodies_water import form
from .clothes import dressed, stand_out, wear
from .card import dance, manner, ratings
from .crosses import body as anatomy
from .plainly import spoken_plainly
from .revise import BROAD, PARTS, SCULPTED, copied, count, paint as repaint, person, spoken as called_colour, MADE, MATERIAL_TONE, SETTING, SETTINGS, Cannot, called, dress, look, made_of, over, revise, say, skins, spoken, there, tint
from .schemes import edge
from .special import both_show, born, mirror
from .species import NONE, blend_weights, library

PHENOTYPE_VERSION = 2
AXES = ("leg_length", "leg_thickness", "torso_length", "chest_depth", "bulk", "neck_length", "neck_thickness", "head_size", "muzzle_length",
        "muzzle_width", "cheek_width", "ear_length", "ear_width", "tail_length", "tail_thickness", "paw_size")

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
ALONG = {"forehead": 0, "bridge": 0, "muzzle": 1, "cheek": 1, "browspot": 1, "eyering": 1}      # a head without a neck goes on in the colours of the body behind it: dark above, plain at the side
GROUPS = {"back_color": ("saddle", "nape"), "belly_color": ("belly", "throat", "chin"), "face_color": ("bridge", "muzzle", "cheek", "forehead", "eyering", "browspot"), "ear_color": ("ear_in", "ear_out"), "leg_color": ("leg_lower", "leg_upper"), "foot_color": ("paw",), "tail_color": ("tail", "tail_tip"), "nose_color": ("nose",)}
COLORS = {"deep_red": "7a1a16", "pale_gold": "d8c088", "dark_brown": "3a261a", "crimson": "a01a20", "ember": "b84a1c", "orange": "c86a1e", "gold": "b88a2c", "yellow": "d8b830", "lime": "9ac030", "emerald": "1f7a48", "mint": "a0d8bc", "teal": "1f7a7a", "cyan": "30a8c0",
          "ice_blue": "bcd8e4", "cobalt": "2448a0", "navy": "1a2444", "violet": "5a2c90", "magenta": "b02a88", "pink": "e09ab0", "rose": "b8707c", "white": "f0eee8", "silver": "b0b4b8", "gray": "85827e", "charcoal": "34322f", "black": "141210", "brown": "6a4a30", "tan": "b8986c"}
PUPIL = {"round": (.36, .36), "slit": (.13, .52), "horizontal": (.62, .24)}
FEATHERS = {"throat": .050, "ruff": .058, "nape": .058, "flank": .060, "saddle": .070, "belly": .050, "leg_upper": .048, "leg_lower": .014, "tail": .11, "tail_tip": .13, "paw": .006, "cheek": .026, "forehead": .032, "muzzle": .012, "chin": .024, "bridge": .010, "eyering": .0032, "browspot": .006, "ear_in": .012, "ear_out": .014}
GLASSY = {"glass", "crystal", "ice", "energy", "smoke", "slime"}
SCALES = {"small_mammal": 13, "crocodilian": 26, "chelonian": 30, "fish": 40, "serpent": 62, "squamate": 58}      # rows of scales along a length of one body unit: a pangolin wears plates, a snake fine rows
COVER = {"fur": "fur", "wool": "fur", "scales": "scales", "feathers": "feathers", "skin": "skin", "chitin": "chitin", "shell": "chitin", "stone": "stone", "bark": "bark", "metal": "metal", "gold": "metal"}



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


def human_coat() -> dict[str, dict]:
    """Bare skin with hair on the scalp that runs on down the neck. The tone is a plain middle one: the question is never put to Jev."""
    skin, hair = linear("a8734f"), linear("1c1410"); warm = {"cheek": "b0704f", "eyering": "8e5d42", "paw": "a06a4a", "ear_in": "a5644a", "ear_out": "a86c4c", "belly": "ad7a57", "throat": "a8724f", "chin": "a57050"}; out = {}
    for region in REGIONS:
        c = linear(warm[region]) if region in warm else skin; out[region] = {"main": c, "length": 0, "tip": [c[0] * .92, c[1] * .74, c[2] * .70], "share": 0, "root": [x * .7 for x in c], "wet": 0}
    out["lip"].update(main=linear("8c4a40"), tip=linear("8c4a40"), root=linear("8c4a40"), wet=.09); out["lid"].update(main=linear("7a4c38"), tip=linear("7a4c38"), root=linear("4a2c22"), wet=.09)
    out["nape"].update(main=hair, length=.13, tip=[x * 1.7 for x in hair], share=.25, root=[x * .6 for x in hair]); return out


def coat_of(species_id: str) -> dict[str, dict]:
    """One animal's coat, region by region, in linear light."""
    if species_id == "human": return human_coat()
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
            slot = 4 if region == "cheek" and s["family"] in {"ungulate", "equine", "bovine", "bear", "feline"} else ALONG.get(region, SOURCE[region]) if form(species_id) else SOURCE[region]
            c = linear(colors[slot] if colors[slot] != "0" else colors[0])
            level = min(1, .55 + 1.6 * luma(c))
            out[region] = {"main": c, "length": max(.0032, length * short), "tip": [x * .16 for x in c] if coat["tip_share"] > .05 else [x * .72 for x in c],
                           "share": share * coat["tip_share"] / .62 if coat["tip_share"] > .05 else .22, "root": [x * .62 * level for x in c], "wet": 0}
        if region in s["regions"] and isinstance(s["regions"][region], str) and len(s["regions"][region]) == 6:
            c = linear(s["regions"][region]); out[region].update(main=c, root=[x * .62 for x in c], tip=[x * .6 for x in c])
    if s["family"] == "feline" and region_size(s) > 40: out["nose"].update(main=linear("6e4038"), tip=linear("6e4038"), root=linear("5a322c"), wet=.55)
    if s["axes"].get("face") == "bare":               # a row says that its animal has skin on its face, and hair only from the brow up
        for region in ("bridge", "muzzle", "chin", "browspot", "eyering", "cheek", "ear_in", "ear_out"): out[region].update(length=.0006, tip=list(out[region]["main"]), root=[x * .8 for x in out[region]["main"]])
        out["forehead"].update({k: list(v) if isinstance(v, list) else v for k, v in out["nape"].items()}, length=out["forehead"]["length"])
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
    return {k: min(max(v, .12 if k == "tail_length" else .4), 3.2) for k, v in out.items()}


COLD = {"arctic": 2, "cold": 1, "temperate": 0, "hot": -1, "tropical": -1}
# What a creature must match to go unseen there: back colour, underside colour.
SURROUNDINGS = {"forest": ("4a3a26", "8a7a5c"), "savanna": ("a07c48", "d8c49a"), "grassland": ("7c6a3c", "c8b888"), "desert": ("b8935c", "e4d2ac"), "mountain": ("6c6860", "b4aea2"), "tundra": ("dcdad4", "f2f0ea"), "swamp": ("3e4028", "7e7a56"), "river": ("4a4c3c", "a8a48c"),
                "coast": ("6a6c66", "c4c2b6"), "ocean": ("24384a", "b8c4c8"), "cave": ("5c5650", "a49c92"), "ruins": ("5a5a50", "96948a"), "urban": ("5c5854", "a09a92")}


def recolour(row: dict, target, amount: float, reference: float) -> None:
    """Repaint a region while keeping its own light and dark structure."""
    for key in ("main", "tip", "root"):
        level = min(max((luma(row[key]) + .02) / (reference + .02), .25), 1.8)
        own = [luma(row[key])] * 3 if amount >= .9 else row[key]              # nothing of the old hue shows through a full coat
        row[key] = toward(own, [min(1, x * level) for x in target], amount)


def scene_for(genome: dict, own: dict) -> dict:
    habitat = genome.get("habitat", "unspecified"); climate = genome.get("climate", "unspecified")
    habitat = own["habitat"] if habitat == "unspecified" else habitat
    if habitat == "ruins": return {"sky": "autumn_forest_04", "ground": "rock", "name": "overgrown ruins", "exposure": 1.5}
    winter = climate in {"arctic", "cold"} or (climate == "unspecified" and own["climate"] == "arctic") or habitat == "tundra"
    if winter: return {"sky": "snowy_forest_path_01", "ground": "snow", "name": "winter woodland", "exposure": 2.2}
    if habitat == "desert": return {"sky": "goegap", "ground": "sand", "name": "desert edge", "exposure": 1.7}
    if habitat in {"savanna", "grassland"}: return {"sky": "kiara_5_noon", "ground": "dry", "name": "dry savanna" if habitat == "savanna" else "open grassland", "exposure": 1.7}
    if habitat in {"swamp", "river", "coast", "ocean"} or habitat == "unspecified" and genome.get("medium") == "shallow_water": return {"sky": "near_the_river_01", "ground": "mud", "name": "wetland edge", "exposure": 1.8}
    if habitat == "mountain": return {"sky": "alps_field", "ground": "rock", "name": "mountain meadow", "exposure": 1.8}
    return {"sky": "autumn_forest_04", "ground": "leaves", "name": "autumn forest", "exposure": 1.8}


HORN_STYLES = {"curved": "curved", "straight": "straight_long", "branching": "antlers", "spiral": "spiral", "pincers": "pincers", "crown": "crown"}
WING_KINDS = {"insect": "insect", "bat": "bat", "feathered": "feathered"}


def parts_of(a: Answers, state: dict, coat: dict) -> dict:
    """Horns, wings, sting and whiskers: which kind, how large, what colour, and why."""
    parts, lib = {}, library(); body = lead(a, "species_like") if state["natural"] else None; donor = lib.get(a["appendage_like"]); own = body["axes"].get("horns") if body else None; given = donor["axes"].get("horns") if donor else None
    colour = lambda gene, default: linear(COLORS[a[gene]]) if a[gene] in COLORS and (a.said(gene) or not state["natural"]) else default
    wants = bool(a["has_horns"]) or own is not None or a["defence"] == "horns" and not state["natural"] and (a["concept_type"] != "hybrid" or any(lib.get(x, {}).get("axes", {}).get("horns") for x in a.g.get("sources") or []))      # two animals without horns do not make a third with them
    if wants and not (a.said("has_horns") and not a["has_horns"]) and (a.said("has_horns") or not (state["natural"] and not own and a["concept_type"] == "ordinary")):
        kind = own if own and donor in (body, None) else given
        if a.said("horn_style") or not kind: kind = HORN_STYLES.get(a["horn_style"], "curved")
        antler = kind in {"antlers", "small_antlers", "palmate"}; scale = {"small_antlers": .5, "palmate": 1.1}.get(kind, 1.0) * a.factor("horn_scale") * (1 + .10 * (float(a["menace"]) - 2) if not state["natural"] else 1); base = linear("6a4a30") if antler else linear("4a3c30") if kind != "nubs" else coat["forehead"]["main"]
        parts["horns"] = {"kind": "antlers" if antler and kind != "palmate" else kind, "scale": round(scale, 3), "main": colour("horn_color", base), "tip": colour("horn_color", linear("d8c8a8") if antler else [x * .5 for x in base]), "gloss": {"matte": .05, "gloss": .9}.get(a["horn_finish"], .3)}
        gene = "has_horns" if a["has_horns"] else "defence"; a.because("horns", f"{'Antlers' if antler else 'A crown of spikes' if kind == 'crown' else 'Horns'}{' shaped like those of a ' + donor['name'].lower() if given and kind == given and donor else ''}" + (" to defend itself" if gene == "defence" else ""), "appendage_like" if given and kind == given and not a.said("has_horns") else gene)
    if a["has_wings"] and state.get("folded"): a.because("wings", "Its wings lie folded along its sides, part of the same skin", "has_wings")
    elif a["has_wings"] and state.get("rest"):          # a bird at rest: main is the colour of the shoulder; whoever repaints it repaints the whole wing
        row = state["rest"]; own = a["concept_type"] == "ordinary" and not a.said("primary_color"); dyes = [linear(c) for c in row["colors"]] if own else [[min(.9, x * k) for x in coat["saddle"]["main"]] for k in (1.1, .85, .6, .35)]; main = colour("wing_color", dyes[0])
        parts["wings"] = {"kind": "feathered", "shape": "resting", "scale": round(a.factor("wing_scale"), 3), "main": main, "tip": dyes[3], "spread": 0, "pairs": 1, "long": row["long"], "tall": row["tall"], **{k: row[k] for k in ("top", "taper", "press") if k in row}, **({"bars": linear(row["bars"])} if own and "bars" in row else {}), "colors": dyes, "skin": [round(x, 5) for x in coat["flank"]["main"]]}; a.because("wings", "Two wings folded along its sides, one row of feathers over the next", "has_wings")
    elif a["has_wings"]:
        kind = WING_KINDS.get(a["wing_style"], "feathered"); blade = state.get("blade") if kind == "feathered" else None; main = colour("wing_color", linear(blade) if blade and a["concept_type"] == "ordinary" and not a.said("primary_color") else coat["saddle"]["main"] if a["surface"] != "stone" else coat["flank"]["main"]); held = state.get("wing_shape") if kind == "insect" else None; pairs = 1 if held and not a.said("wing_count") else max(1, min(3, {"four": 2, "six": 3}.get(a["wing_count"], 1)))
        parts["wings"] = {"kind": kind, "scale": round(a.factor("wing_scale"), 3), "main": main, "tip": [x * .35 for x in main], "spread": 1, "pairs": pairs, **({"shape": held} if held else {"shape": "blade"} if blade else {"shape": "broad"} if kind == "insect" and {a["appendage_like"], a["owner_extras"], a["species_like"]} & BROAD else {})}
        a.because("wings", f"{ {1: 'Two', 2: 'Four', 3: 'Six'}[pairs]} {kind} wings, joined above the shoulder blades", "has_wings")
        if a.said("wing_color"): a.because("wings", f"{a['wing_color'].replace('_', ' ').capitalize()} wings", "wing_color")
    if state.get("feelers"): base = coat["forehead"]["main"]; parts["feelers"] = {"kind": state["feelers"], "scale": 1.0, "main": [x * .45 for x in base]}; a.because("head", "Two feelers to smell and touch with", "owner_head")
    if state.get("fan"):          # a tail that is all feathers: its colours are those of the bird that gives it
        lender = library()[state["fan"]]; roles = lender["coat"]["colors"]; dye = lambda i, r: linear(roles[i]) if a["concept_type"] == "hybrid" and len(roles) > 8 and len(roles[i]) == 6 else list(coat[r]["main"]); eyed = lender["coat"].get("pattern") == "train"
        parts["tail"] = {"kind": "eyes" if eyed else "feathers", "scale": round(max(.5, min(2.0, a.factor("tail_length") if a.said("tail_length") or a["concept_type"] != "ordinary" or eyed else lender["axes"].get("tail_length") or 1.0)), 3), "main": colour("tail_color", dye(7, "tail")), "tip": dye(4, "nape") if eyed else dye(8, "tail_tip")}
    if row := state.get("plumes"):
        own = a["concept_type"] == "ordinary" and not a.said("primary_color"); dyes = [linear(c) for c in row["colors"]] if own else [list(coat["tail"]["main"]), [x * .45 for x in coat["tail"]["main"]]]; main = colour("tail_color", dyes[0])
        parts["tail"] = {"kind": "plumes", "scale": 1.0, "main": main, "tip": dyes[1], **{k: v for k, v in row.items() if k != "colors"}, "colors": dyes}
    if state.get("bill"): parts["beak"] = {"kind": "beak", "scale": 1.0, "main": linear(state["bill"])}
    if state.get("crest"): parts["crest"] = {"kind": "crest", "scale": 1.0, "main": list(coat["nape"]["main"])}
    elif state.get("tufts"): parts["crest"] = {"kind": "crest", "shape": "tufts", "scale": 1.0, "main": list(coat["forehead"]["main"])}
    if state.get("lamp"): parts["lamp"] = {"kind": "lamp", "scale": 1.0, "main": [1.0, .62, .18]}
    if state.get("gills"): parts["gills"] = {"kind": "feathered", "scale": 1.0, "main": [.42, .055, .065]}; a.because("neck", "Feathery gills that stand out behind the head", "adaptation" if a.said("adaptation") else "owner_head")
    if state["stinger"]:
        main = colour("tail_color", list(coat["flank"]["main"])); parts["tail"] = {"kind": "scorpion", "scale": 1.0, "main": main, "tip": [x * .3 for x in main]}
    if state["whiskers"] and COVER.get(a["surface"], "fur") in {"fur", "skin"}: parts["whiskers"] = {"length": state["whiskers"], "main": linear("2a2622") if state["whiskers"] < .6 else linear("e8e2d8")}
    return parts


def blend(coats: list[tuple[float, dict]]) -> dict:
    out = {}
    for region in REGIONS:
        rows = [(w, c[region]) for w, c in coats]
        out[region] = {k: [sum(w * r[k][i] for w, r in rows) for i in range(3)] for k in ("main", "tip", "root")} | {k: sum(w * r[k] for w, r in rows) for k in ("length", "share", "wet")}
    return out


def measured_coat(a: Answers, stored: dict) -> tuple[dict | None, dict | None]:
    """The coat of a real animal, when the words name one or Jev saw one there."""
    name = a["coat_like"] if a["coat_like"] not in {None, NONE} else a["species_like"]
    weights = blend_weights(stored.get("coat_like") or stored.get("species_like") or {name: 1.0}) if name in library() else {}
    if name in library() and weights.get(name, 0) < max(weights.values(), default=1): weights = {name: 1.0}
    if not weights: return None, None
    first = library()[max(weights, key=weights.get)]; a.because("coat", f"Colours measured from a {first['name'].lower()}", "coat_like" if a.judged("coat_like") or a.said("coat_like") else "species_like")
    total = sum(weights.values()); return blend([(w / total, coat_of(k)) for k, w in weights.items()]), first


def imagined_coat(a: Answers) -> dict:
    """Colours from purpose: hide in this place, warn, attract; lighter below, as in nearly every animal."""
    coat = coat_of("grey_wolf"); back, under = linear(COLORS.get(a["primary_color"], COLORS["brown"])), linear(COLORS.get(a["secondary_color"], COLORS["tan"])); place = SURROUNDINGS.get(a["habitat"])
    if a["primary_color"] == a["secondary_color"] and a["display"] != "warn": under = toward(under, linear("efe4d0"), .45)          # one named colour still gets a lighter underside
    if a["primary_color"] in COLORS and (a.said("primary_color") or a["light_level"] != "lightless"): a.because("coat", f"Main colour {a['primary_color'].replace('_', ' ')}", "primary_color")
    if a["display"] == "hide" and place and not a.said("primary_color") and a["light_level"] != "lightless": back, under = toward(back, linear(place[0]), .62), toward(under, linear(place[1]), .62); a.because("coat", f"Coloured to disappear in {a['habitat']} surroundings", "display")
    elif a["display"] in {"warn", "attract"} and a["light_level"] != "lightless": under = toward(under, [min(1, x * 1.8) for x in under], .5); a.because("coat", "Strong contrast that warns others away" if a["display"] == "warn" else "Bright contrast meant to be seen", "display")
    if a["light_level"] == "lightless" and not a.said("primary_color") and a["surface"] not in MADE and a["accent"] in {None, "none"} and not (a.judged("primary_color") and a["primary_color"] not in {"white", "gray", "tan", "pink", "pale_gold"}): pale = linear("d9cbc0"); back, under = toward(back, pale, .72), toward(under, pale, .8); a.because("coat", "Evolved without light: skin and coat have lost their pigment", "light_level")
    below = {"belly": 1, "throat": .9, "chin": 1, "muzzle": .7, "ear_in": .8, "cheek": .5, "browspot": .7, "paw": .35, "leg_lower": .25}
    for region, row in coat.items():
        if region in BARE: continue
        c = toward(back, under, below.get(region, 0)); shade = {"saddle": .78, "nape": .74, "tail_tip": .5, "forehead": .85, "bridge": .8, "ear_out": .7}.get(region, 1); c = [x * shade for x in c]
        row.update(main=c, tip=toward([x * .32 for x in c], under, .25 if a["display"] == "attract" else 0), root=[x * .6 for x in c], share=row["share"] * .8)
    return coat


def build(genome: dict, decisions: list[dict] | None = None, report: list | None = None) -> dict:
    """The complete, deterministic description the renderer draws: the described creature, then every edit in order."""
    age = SCULPTED.set(genome.get("sculpted"))
    try: return _build(genome, decisions, report)
    finally: SCULPTED.reset(age)


def little(ph: dict, genome: dict) -> None:
    """A baby has a large head, large eyes and short limbs. Bodies with a sculpted row of their own (birds, dinosaurs, reptiles, swimmers) came out as small adults."""
    plan = ph["plan"]
    if not genome.get("sculpted") or genome.get("life_stage") != "young" or not plan.get("heads"): return
    if plan["heads"][0].get("size") != (described({**genome, "life_stage": "adult"}, None)["plan"].get("heads") or [{}])[0].get("size"): return          # its body has a young shape already
    for h in plan["heads"]: h["size"] = round(min(h.get("size", 1) * 1.36, max(1.9, h.get("size", 1))), 3)
    plan["eyes"]["size"] = round(plan["eyes"].get("size", 1) * (1.15 if plan["heads"][0].get("part") == "head_owl" else 1.55), 3); T = plan["trunk"]; T["length"] = round(T.get("length", 1) * .84, 3)
    if (neck := plan["trunk"].get("neck")) and neck.get("length", 1) >= .6: neck["length"] = round(neck.get("length", 1) * .68, 3)
    for l in plan.get("limbs") or []: l["length"] = round(l.get("length", 1) * .88, 3); l["thick"] = round(l.get("thick", 1) * 1.1, 3)
    if plan.get("tail") and plan["tail"].get("length"): plan["tail"]["length"] = round(plan["tail"]["length"] * .82, 3)


def _build(genome: dict, decisions: list[dict] | None, report: list | None) -> dict:
    ph = described(genome, decisions); slim = ph["plan"]["trunk"].get("width") or 1; ph["height_m"] = genome.get("metres") or ph["height_m"]; its_tail(ph, genome); its_legs(ph, genome); its_neck(ph, genome); little(ph, genome); ph = revise(ph, genome.get("built")); first = stand_out(copied(ph), named({**genome, "edits": []}) | ({"clothes"} if people.today(genome) else set())) if genome.get("edits") else None; ph = revise(ph, genome.get("edits"), report); stand_out(ph, named(genome) | ({"clothes"} if people.today(genome) else set()), first); readable(ph); people.grow(ph, genome); a = Answers(genome, decisions); body = lead(a, "species_like") if a["concept_type"] in {"ordinary", "modified"} else None
    ph["manner"] = manner(a, ph, body["measures"].get("mass_kg") if body else 70 if genome.get("sources") == ["human"] else None); ph["manner"].update(dance(a, decisions)); genome.get("voice") and ph["manner"].update(voice=genome["voice"]); ph["ratings"] = ratings(genome, decisions); ph["name"] = (genome.get("card") or {}).get("name")
    if genome.get("sculpted") and len(ph["plan"].get("heads") or []) > 1: ph["plan"]["sculpted"] = 1          # each neck and each single eye is then placed from its own head (assemble.js); saved creatures keep theirs
    if genome.get("sculpted") and len({i for i, limb in enumerate(ph["plan"].get("limbs") or []) if limb.get("role") == "leg"}) > 1: ph["plan"]["apart"] = 1          # an elbow resting on a knee does not grow together with it (skin.js)
    if genome.get("sculpted") and ph.get("worn"): ph["worn"] = [{**w, "dim": 1} if w.get("shape") == "phone" else w for w in ph["worn"]]          # a screen lights the hand, not the whole face
    if genome.get("sculpted"):
        if ph["plan"].get("thing") and not ph.get("look") and not ph["plan"]["heads"]: ph["look"] = {"mouth": {"curve": .18, "wide": .55}}          # a thing with eyes and no mouth looked unfinished
        if (tail := ph["plan"].get("tail")) and tail.get("length", 1) > 1 and str(tail.get("part", "")).startswith("tail_"): ph["plan"]["tail"] = {**tail, "neat": 1}          # only what hangs out is made longer, not what lies in the rump
        if ph["plan"].get("limbs") and not str(ph["plan"]["trunk"].get("part", "")).endswith("frog"):          # folded legs: as long as a giraffe's they were a heap of beams round the body
            ph["plan"]["limbs"] = [{**x, "length": min(1.0, x.get("length", 1)), "thick": min(1.0 if ph["plan"]["trunk"].get("size", 1) <= 1.2 else .62, x.get("thick", 1))} if str(x.get("part", "")).endswith("frog") else x for x in ph["plan"]["limbs"]]
        for x in ph["plan"].get("limbs") or []:          # the little arms of a tyrannosaur were sunk in its chest, and drawn out thin they could not be sewn on at all
            if x.get("part") == "fore_theropod" and x.get("role") == "arm": x["length"] = round(max(1.25, 1.4 * x.get("length", 1)), 3); x["thick"] = round(max(1.15 * x.get("thick", 1), .66 * x["length"]), 3)
        ph["fine"] = 1          # metal in straight panels and light in its own colour (skin/matter.js)
        if ph.get("second"): ph["plan"]["ivory"] = 1          # tusks and teeth stay ivory where two skins become one
        seen_marks(ph); T = ph["plan"]["trunk"]; more = (T.get("width") or 1) / slim
        if more > 1.05 and any(l["role"] == "leg" and l["at"] > .5 for l in ph["plan"]["limbs"]): heavy(ph["plan"], more)          # weight hangs under the middle of a body on four legs: width alone is only seen from the front
        if shell := T.pop("bears", None): ph["plan"]["back"] = [b for b in ph["plan"].get("back") or [] if b["kind"] != shell]          # the sculpture of an armadillo wears its shell already
        own = T.pop("humped", None); there = [b for b in ph["plan"].get("back") or [] if b["kind"] == "hump"]
        if own and len(there) == 1 and (part := own.get(str(there[0].get("count") or 1))): T["part"] = part; ph["plan"]["back"] = [b for b in ph["plan"]["back"] if b["kind"] != "hump"]          # the sculpture of a camel has its hump already
        for b in ph["plan"].get("back") or []: b.update(tall=1.35) if b["kind"] == "hump" else None          # a real hump stands higher than the root of the neck beside it
    return spoken_plainly(ph)


def its_tail(ph: dict, genome: dict) -> None:
    """A mixture has the tail of the animal that gives it: a sculpted body kept its own, and the tail of a crocodile or a scorpion was lost."""
    from .revise import Cannot, tail
    lends, body, legs = (genome.get(f"owner_{k}") for k in ("tail", "torso", "hind_limbs"))
    if not genome.get("sculpted") or not genome.get("has_tail") or lends not in library() or body in {None, lends} or genome.get("body_scheme") in {"stacked_torso", "ring_of_arms", "long_limbless", "swimmer"}: return
    was = copied(ph)
    try: tail(ph, {"from": lends})
    except Cannot: ph.clear(); ph.update(was)


def its_legs(ph: dict, genome: dict) -> None:
    """The bare legs of a bird keep their own skin and colour under another body: a cat on chicken legs shows them."""
    from .revise import donor, lend
    lends, body = (genome.get(f"owner_{k}") for k in ("hind_limbs", "torso")); limbs = ph["plan"].get("limbs") or []
    if genome.get("sculpted") and lends in library() and body not in {None, lends} and limbs and all(l.get("part") == "leg_bird" for l in limbs): lend(ph, ph["coat"], donor(lends)["coat"], ("leg_lower", "paw", "pad"))


def its_neck(ph: dict, genome: dict) -> None:
    """Half penguin, half giraffe: who gives the head and the legs of a mixture brings its long neck, too."""
    from .revise import neck_shape
    gives, neck = genome.get("owner_head"), ph["plan"]["trunk"].get("neck") or {}; kind = {"giraffe": "towering_neck", "greater_flamingo": "swan_neck", "mute_swan": "swan_neck", "grey_heron": "wading_neck", "common_ostrich": "wading_neck"}.get(gives)
    if genome.get("sculpted") and kind and genome.get("concept_type") == "hybrid" and genome.get("limb_like") == gives and genome.get("species_like") != gives and neck.get("length", 1) < 1.5 and ph["plan"]["trunk"]["part"].startswith("trunk_"): neck_shape(ph, kind)


def heavy(plan: dict, more: float) -> None:
    """Weight on four legs: a hanging belly, a thicker neck, full cheeks and stout legs. Width alone is only seen from the front."""
    T = plan["trunk"]; T["belly"] = round(min(1.75, T.get("belly", 1) * (1 + 1.3 * (more - 1))), 3); T["neck"]["girth"] = round(T["neck"].get("girth", 1) * (1 + .5 * (more - 1)), 3)
    for h in plan["heads"][:1]: axes = dict(h.get("axes") or {}); axes["cheek_width"] = round(axes.get("cheek_width", 0) + .7 * (more - 1), 3); h["axes"] = axes
    for l in plan["limbs"]: l["thick"] = round(l.get("thick", 1) * (1 + .35 * (more - 1)), 3)


def seen_marks(ph: dict) -> None:
    """An orange tabby has darker orange stripes: marks in the colour of the coat itself could not be seen, so they become a deep shade of it."""
    ink, coat = ph.get("ink"), ph.get("coat") or {}
    if ph.get("pattern") in {None, "none"} or not ink or "flank" not in coat: return
    under = coat["flank"][:3]
    if max(abs(a - b) for a, b in zip(ink, under)) >= .12 * max(*under, .25): return
    if max(under) <= .06: ph["ink"] = [round(min(.9, x * 3 + .05), 5) for x in under]; return
    ph["ink"] = [round(x * .55, 5) for x in under]
    for region, row in coat.items():          # and between the stripes the coat is paler, as on every real ginger cat
        if region not in {"nose", "lid", "lip", "pad", "ear_in"} and max(abs(a - b) for a, b in zip(row[:3], under)) < .45 * max(under):
            for i in (0, 4): row[i:i + 3] = [round(x + (y - x) * .30, 5) for x, y in zip(row[i:i + 3], (.80, .55, .32))] if len(row) >= i + 3 else row[i:i + 3]


def named(genome: dict) -> set[str]:
    """What the visitor named a colour for: things worn, and "clothes"."""
    edits, made = [*(genome.get("edits") or []), *(genome.get("said") or [])], [o for o in genome.get("built") or [] if o.get("who") in {"words", "you"} or o.get("named")]
    return {"clothes" if o["do"] == "paint" else o.get("value") for o in [*edits, *made] if o["do"] == "don" and o.get("color") or o["do"] == "paint" and o.get("part") in {"clothes", "coat"} and ("who" not in o or o.get("who") != "jev")}


def readable(ph: dict) -> None:
    """The smallest head an upright body may have, as a share of its standing height (assembly/neck.js, bearing): a sixth, more when
    something is worn on it, less for the plain figure of a person. What was said about the head (`said`) counts against that share."""
    plan = ph["plan"]; heads = plan.get("heads") or []; plan.pop("face", None)
    if len(heads) != 1 or not person(plan): return
    worn = any(w["at"] in {"head", "eyes", "lip"} for w in ph.get("worn") or []); plain = heads[0]["part"] in {"head_human", "head_woman"} and not plan.get("shape")
    plan["face"] = {"least": round((.150 if plain else .168) * (1.14 if worn else 1.0) * heads[0].get("said", 1.0), 4)}


# The one detail Jev chose for an imagined creature, in the words of the questions the builder already reads.
MARKS = {"horns": {"has_horns": True, "horn_style": "curved"}, "crown": {"has_horns": True, "horn_style": "crown"}, "antlers": {"has_horns": True, "horn_style": "branching"}, "spines": {"adaptation": "spines"}, "plates": {"defence": "armour"}, "sail": {"adaptation": "dorsal_sail"}, "mane": {"neck_adornment": "mane"},
         "ears": {"has_ears": True, "ear_scale": 4.0}, "stare": {"has_visible_eyes": True, "eye_scale": 4.0, "main_sense": "sight"}, "many_eyes": {"has_visible_eyes": True, "eye_count": "six", "main_sense": "sight"}, "sting": {"has_tail": True, "tail_style": "scorpion"}, "glow": {"has_visible_eyes": True, "main_sense": "sight"}}


def marked(genome: dict, decisions: list[dict] | None) -> tuple[dict, list[dict], dict]:
    """Put the chosen detail and the material into the answers they concern. What the user said about them stays."""
    said = {d.get("gene") for d in decisions or [] if d.get("origin") in WORDS_ORIGIN}; told = next((d.get("probabilities") or {} for d in reversed(decisions or []) if d.get("gene") == "mark"), {}); chosen = genome.get("mark") if told.get(genome.get("mark"), 1) >= .3 or any(d.get("gene") == "mark" and d.get("origin") == "switched" for d in decisions or []) else None
    if chosen == "many_eyes" and genome.get("head_count") in {"two", "three"}: chosen = None                      # several heads already see everything
    wish = dict(MARKS.get(chosen, {})) if genome.get("concept_type") == "invented" or genome.get("sources") == ["human"] else {}; source = dict.fromkeys(wish, "mark")
    if genome.get("made_of") not in {None, "flesh"} and not ("surface" in said and genome.get("surface") in MADE): wish["surface"] = genome["made_of"]; source["surface"] = "made_of"; wish["unusual_material"] = True; source["unusual_material"] = "made_of"
    wish = {k: v for k, v in wish.items() if k not in said or k == "surface"}; rows = [d for d in decisions or [] if d.get("gene") not in wish]
    return {**genome, **wish}, rows + [{"gene": k, "origin": "inferred", "value": v} for k, v in wish.items()] if decisions else decisions, source


def described(genome: dict, decisions: list[dict] | None = None) -> dict:
    before, before_decisions = genome, decisions; genome, decisions, moved = marked(genome, decisions); ph = drawn_from(genome, decisions)
    for rows in ph["why"].values():
        for r in rows:
            if r["gene"] in moved: r["gene"] = moved[r["gene"]]
    if genome.get("mark") == "glow" and moved.get("has_visible_eyes") == "mark" and ph["plan"]["eyes"]["count"]: look(ph, "eyes")["material"] = "energy"; ph["why"].setdefault("eyes", []).append({"text": "Its eyes glow", "kind": "jev", "gene": "mark"})
    a = Answers(genome, decisions); ph = imagine(ph, genome, a); wears(ph, genome, a, before_decisions); ph["habitat"] = habitat_of(before, ph)
    if ph["state"].get("moss") and ph["habitat"] not in {"forest", "swamp", "ruins"}:                          # old stone cracks everywhere, but moss needs rain
        ph["state"]["moss"] = 0
        for r in ph["why"].get("coat", []): r["text"] = r["text"].replace("eroded, cracked and grown over with moss", "eroded and cracked")
    return ph


# The detail Jev chose for a being whose body was borrowed from an animal, as orders for the builder.
DETAIL = {"horns": {"do": "horns", "kind": "curved"}, "crown": {"do": "horns", "kind": "crown"}, "antlers": {"do": "horns", "kind": "branching"}, "spines": {"do": "back", "kind": "spine"}, "plates": {"do": "shell", "kind": "plates"}, "sail": {"do": "fin", "on": True},
          "mane": {"do": "mane", "on": True}, "ears": {"do": "scale", "part": "ears", "by": 1.8}, "stare": {"do": "scale", "part": "eyes", "by": 1.4}, "many_eyes": {"do": "count", "part": "eyes", "n": 6}, "sting": {"do": "tail", "from": "emperor_scorpion"}, "glow": {"do": "cover", "part": "eyes", "value": "energy"}}


def imagine(ph: dict, genome: dict, a: Answers) -> dict:
    """An idea that took the body of an animal: only the body is borrowed. Its covering, its colours and its details are what Jev chose."""
    if "like" not in built(genome.get("body_idea")): return ph
    sure = lambda gene, orders: [(gene, o) for o in orders]; rows = []; skin, made = genome.get("surface"), genome.get("made_of"); main, under = genome.get("primary_color"), genome.get("secondary_color"); accent, marking = genome.get("accent"), genome.get("marking")
    if made in {None, "flesh"} and skin in COVER and COVER[skin] != ph["cover"]: rows += sure("surface", [{"do": "cover", "value": skin}])
    if main in COLORS and not a.said("primary_color"): rows += sure("primary_color", [{"do": "paint", "part": "coat", "value": main}])
    if under in COLORS and under != main: rows += sure("secondary_color", [{"do": "paint", "part": "belly", "value": under}])
    if marking in {"stripes", "spots", "flowing"}: rows += sure("marking", [{"do": "pattern", "value": marking, **({"color": accent} if accent in COLORS else {})}])
    if marking == "light" and made != "energy": rows += sure("marking", [{"do": "cover", "part": "back", "value": "energy"}, *([{"do": "paint", "part": "back", "value": accent}] if accent in COLORS else [])])
    if accent in COLORS and ph["plan"]["eyes"]["count"] and not a.said("eye_color"): rows += sure("accent", [{"do": "paint", "part": "eyes", "value": accent}])
    if genome.get("mark") in DETAIL: rows += sure("mark", [DETAIL[genome["mark"]]])
    for gene, order in rows:
        before = {p: len(r) for p, r in ph["why"].items()}; ph = revise(ph, [order])
        for part, why in ph["why"].items():
            for r in why[before.get(part, 0) if len(why) >= before.get(part, 0) else 0:]:
                if r.get("gene") is None: r.update(kind="jev", gene=gene)
    ph["label"] = ""; return ph


def darken(ph: dict) -> None:
    """Rock that light runs through is dark: the colour is the light's."""
    for rows in skins(ph):
        reference = luma(rows["flank"][:3])
        for row in rows.values(): tint(row, linear("37302c"), .98, reference)


PLACE_OF = {"wing": "wings", "tail": "tail", "face": "head", "leg": "legs", "arm": "arms"}


def wears(ph: dict, genome: dict, a: Answers, decisions: list[dict] | None = None) -> None:
    """Materials and coverings the words or Jev gave, on the whole body or on one part. The same code as an edit, so both look the same."""
    surface = a["surface"]
    if surface in MADE:
        look(ph, "all")["material"] = surface; natural = a["concept_type"] in {"ordinary", "modified", "hybrid"}; tone = MATERIAL_TONE[surface]
        if (natural or surface == "gold") and not a.said("primary_color"):                                    # the brown of a horse does not belong on a horse of metal
            for rows in skins(ph):
                reference = luma(rows["flank"][:3])
                for r, row in rows.items(): tint(row, linear(tone[0]), tone[1], reference)
        elif surface in {"ice", "energy", "slime", "smoke"} and not a.said("primary_color"): ph["glass"] = linear(tone[0])
        if natural and surface in GLASSY and not a.said("primary_color"): ph["glass"] = linear(tone[0])
        for key in ("wings", "horns", "tail"):
            if ph["parts"].get(key): dress(ph, ph["parts"][key])
    for region, part in PLACE_OF.items():
        value = a[f"{region}_surface"]
        if value in {None, "inherit"} or not (a.said(f"{region}_surface") or a.judged(f"{region}_surface")) or not there(ph, part): continue
        try: text, _ = made_of(ph, part, value); ph["why"].setdefault(part, []).append({"text": text, "kind": a.source(f"{region}_surface"), "gene": f"{region}_surface"})
        except Cannot: pass
    if a["wing_style"] == "crystal" and ph["parts"].get("wings") and "material" not in ph["parts"]["wings"]: made_of(ph, "wings", "crystal")
    for gene, part in (("horn_color", "horns"), ("wing_color", "wings")):
        if a[gene] == "gold" and a.said(gene) and ph["parts"].get(part) and "material" not in ph["parts"][part]: made_of(ph, part, "gold")      # golden horns are gold, not yellow
    accent, marking = (genome.get(k) if genome.get(k) not in {None, "none"} and genome.get("concept_type") == "invented" else None for k in ("accent", "marking"))
    lit = {o.get("part") for o in genome.get("said") or [] if o["do"] == "cover" and o["value"] == "energy"}; eyes_only = lit == {"eyes"}       # "glowing eyes": the words put the light in the eyes and nowhere else
    if accent:                                                                                            # one colour nobody forgets: in its eyes, its markings and the light on it
        bright = linear(COLORS[accent]); name = "orange" if accent == "ember" else called_colour(accent)
        if ph["plan"]["eyes"]["count"] and not a.said("eye_color") and "human" not in ph["plan"]["heads"][0]["part"]:
            ph["eye"]["iris"] = [round(x, 4) for x in bright]; ph["why"]["eyes"] = [r for r in ph["why"].get("eyes", []) if not r["text"].startswith(("Dark", "Amber"))] + [{"text": f"{name.capitalize()} eyes: the colour nobody forgets", "kind": a.source("accent"), "gene": "accent"}]
            if (ph.get("looks") or {}).get("eyes", {}).get("material") == "energy": ph["looks"]["eyes"]["color"] = [round(x, 4) for x in bright]
        if marking in {"stripes", "spots", "flowing"} and not a.said("pattern") and ph["material"] is None and ph["cover"] in {"fur", "skin", "wet", "scales", "feathers", "chitin"}: ph["pattern"], ph["ink"] = marking, [round(x, 5) for x in bright]; ph["why"].setdefault("coat", []).insert(0, {"text": f"{name.capitalize()} {marking}, because they suit what it does", "kind": a.source("marking"), "gene": "marking"})
        if marking == "light" and not eyes_only and there(ph, "back"):
            if ph["cover"] == "stone": darken(ph)                                                       # rock first, then the light in it
            try: made_of(ph, "back", "energy"); repaint(ph, {"part": "back", "value": accent}); ph["why"].setdefault("back", []).insert(0, {"text": f"Lines of {name} light run along its back", "kind": a.source("marking"), "gene": "marking"})
            except Cannot: pass
    odds = next((d.get("probabilities") or {} for d in reversed(decisions or []) if d.get("gene") == "made_of"), {}); second = max((k for k in odds if k not in {"flesh", surface, genome.get("made_of"), *(("energy",) if eyes_only else ())}), key=odds.get, default=None)
    if marking != "light" and second and odds[second] >= .15 and a["concept_type"] == "invented" and not a.said("surface") and there(ph, "back"):        # what Jev also saw in it runs along its back
        if second == "energy" and surface == "stone": darken(ph)
        try: made_of(ph, "back", second); repaint(ph, {"part": "back", "value": a["primary_color"]}) if a["primary_color"] in COLORS and second == "energy" else None; ph["why"].setdefault("back", []).insert(0, {"text": f"Jev also saw {'fire and light' if second == 'energy' else 'wood' if second == 'bark' else second} in it, so it runs along its back", "kind": "jev", "gene": "made_of"})
        except Cannot: pass
    if genome.get("sources") == ["human"] and genome.get("mark") not in {None, "none"} and a["medium"] in {"deep_water", "shallow_water"} and not a.said("primary_color"):      # nobody ordinary, and at home in the water
        for rows in skins(ph):
            reference = luma(rows["flank"][:3])
            for row in rows.values(): tint(row, linear("2f7479"), .62, reference)
        ph["why"].setdefault("coat", []).insert(0, {"text": "Skin the colour of deep water, where it lives", "kind": a.source("medium"), "gene": "medium"})
    if ph["plan"]["eyes"]["count"] == 1 and a.said("eye_scale") and float(a["eye_scale"] or 0) >= 3: ph["plan"]["eyes"]["size"] = max(ph["plan"]["eyes"].get("size", 1.0), 2.4)      # a single huge eye has the whole face
    for gene, part, words in (("head_count", "head", "heads"), ("tail_count", "tail", "tails")):
        n = {"two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9}.get(genome.get(gene))
        if n and (part == "head" or there(ph, "tail") and not ph["parts"].get("tail")): text, _ = count(ph, {"part": part, "n": n}); ph["why"].setdefault(part, []).insert(0, {"text": text, "kind": a.source(gene), "gene": gene})
    worn = a["garment"] if a["garment"] not in {None, "none"} else None
    someone = "judged" in genome and person(ph["plan"]) and ("human" in (genome.get("sources") or []) or genome.get("body_idea") in {"person", "half_beast"})      # a person's chest is covered, whoever asked for it and whatever it is made of
    if someone or dressed(ph, bool(worn) or any(o["do"] == "dress" or o.get("part") == "clothes" for o in genome.get("said") or []), bare_person(a)):
        wear(ph, worn or accent)
        if any(o["do"] == "dress" or o.get("part") == "clothes" for o in genome.get("said") or []): ph["clothes"]["asked"] = True
        if someone: ph["clothes"]["always"] = True
        if worn: ph["why"].setdefault("body", []).insert(0, {"text": f"{'Orange' if worn == 'ember' else called_colour(worn).capitalize()} clothes suit what it does", "kind": a.source("garment"), "gene": "garment"})
    born(ph, genome, a)
    said = [o for o in genome.get("said") or [] if o["do"] in {*PARTS, "count", "pattern"} or o["do"] == "wear" and ph["second"] is None or o["do"] != "wear" and "part" in o and there(ph, o["part"])]; missed = []; done = revise(ph, said, missed); ph.clear() if done is not ph else None; ph.update(done)                    # what the first sentence says about one part, done the way an edit does it
    ph["missed"] = [m["note"] for m in missed if not m["done"] and not m["note"].startswith("It already")]          # said once, when the creature is born
    if "judged" not in genome: both_show(ph, genome, decisions, a)                                      # since then Jev says by which part each animal is known
    mirror(ph)
    if any(o["do"] == "over" and o["value"] == a["growth"] for o in said): return
    growing = {"crystals": "crystal", "frost": "ice"}.get(a["growth"]); worn = {a[f"{r}_surface"] for r in PLACE_OF} | {a["wing_style"], surface}
    if a["growth"] not in {None, "none"} and growing not in worn:                                             # crystal wings are not crystals growing on the whole lion
        try: text, _ = over(ph, {"part": "all", "value": a["growth"], "by": .85}); ph["why"].setdefault("coat", []).insert(0, {"text": text, "kind": a.source("growth"), "gene": "growth"})
        except Cannot: pass


def habitat_of(genome: dict, ph: dict) -> str:
    """Jev's choice of a place. Creatures from before that question get the place their old answers point to."""
    if genome.get("home") in SETTINGS: return genome["home"]
    for key in ("habitat", "climate"):
        if genome.get(key) in SETTING and genome.get(key) != "temperate": return SETTING[genome[key]]
    if genome.get("medium") == "deep_water": return "water"
    if genome.get("light_level") == "lightless" or genome.get("medium") == "underground": return "cave"
    animal = library().get(genome.get("species_like")); own = (animal or {}).get("ecology") or {}; return SETTING.get(own.get("habitat")) or SETTING.get(own.get("climate")) or "studio"


def drawn_from(genome: dict, decisions: list[dict] | None = None) -> dict:
    plan, a, state = design(genome, decisions); lib = library(); natural = state["natural"]; body = lead(a, "species_like") if natural else None
    hybrid = a["concept_type"] == "hybrid"; coat, coat_from = measured_coat(a, genome.get("likeness") or {}) if natural or hybrid else (None, None); coat = coat or imagined_coat(a)
    first = (state.get("owners") or {}).get("first")                  # with two skins, the first belongs to the animal that carries the body
    if first == "human" or not first and bare_person(a): coat, coat_from = human_coat(), None; a.because("coat", "Human skin, in a plain middle tone", "owner_skin")
    elif first in lib and first != a["coat_like"]: coat, coat_from = coat_of(first), lib[first]
    climate, habitat = a["climate"], a["habitat"]; own = body["ecology"] if body else {"climate": "temperate", "habitat": "unspecified", "diet": "unspecified", "lifestyle": "unspecified"}

    # What covers the body: the words, then Jev, then what the measured animal wears.
    surface = a["surface"]; material = surface if surface in GLASSY else None; cover = COVER.get(surface, "fur")
    if first and not material and not a.said("surface") and not a["unusual_material"]: cover = COVER.get(anatomy(first)["surface"], "fur")
    if cover == "skin" and state["wet"] > .5: cover = "wet"
    hair = 1.0
    if natural: hair = 1.0
    else: hair = .55 + .12 * float(a["comfort"])
    if climate in COLD:
        shift = COLD[climate] - (COLD.get(own["climate"], 0) if body else 0)
        if shift and cover in {"fur", "feathers"}: hair *= 1 + (.28 if shift > 0 else .22) * shift; a.because("coat", f"{climate.capitalize()} climate: {'longer, denser' if shift > 0 else 'shorter, thinner'} coat", "climate")
        if shift > 0 and natural and "ear_length" in plan["heads"][0]["axes"]: plan["heads"][0]["axes"]["ear_length"] = round(plan["heads"][0]["axes"]["ear_length"] - .09 * shift, 3); a.because("ears", "Cold climate: shorter ears lose less heat", "climate")
    if state["wet"] > .8 and not natural and cover == "fur": hair *= .55; a.because("coat", "Short sleek coat for water", "medium")
    if natural and habitat not in {"unspecified", own["habitat"]}:
        sand = linear("d8c09a" if habitat == "desert" else "d4d4d4"); tone = {"desert": .22, "tundra": .06}.get(habitat, 0); dark = .12 if habitat == "forest" else 0
        if tone or dark: a.because("coat", f"{habitat.capitalize()}: {'paler' if tone else 'slightly darker'} coat", "habitat")
        for region, row in coat.items():
            if region not in BARE: row.update({k: [x * (1 - dark) for x in toward(row[k], sand, tone)] for k in ("main", "tip", "root")})
    if cover != "fur" or not natural: a.because("coat", {"fur": "Covered in fur", "feathers": "Covered in overlapping feathers", "scales": "Covered in overlapping scales", "skin": "Bare skin", "wet": "Bare wet skin", "chitin": "A hard glossy shell", "stone": "Made of stone", "bark": "Made of bark", "metal": "Made of gold" if surface == "gold" else "Made of metal"}[cover] if not material else f"Made of {material}", "surface")
    feathers = FEATHERS
    stature = (.75 / max(.12, (body["measures"]["shoulder_cm"] or 75) / 100)) ** .7 if body else 1.0
    grey = linear("c8c4bc"); mane = (not natural or a.said("neck_adornment")) and (a["neck_adornment"] in {"mane", "ruff"} or a["adaptation"] == "mane")   # a real animal already wears its own
    from .revise import LOCKS
    long = lambda x: x if x > LOCKS else 0                                                                # a horse of metal keeps its mane and its tail, forged; short hair is lost in the metal
    for region, row in coat.items():
        if region in BARE: continue
        row["length"] = long(row["length"]) * hair if cover in {"stone", "bark", "metal"} and not material else 0 if material or cover not in {"fur", "feathers"} else feathers[region] * hair if cover == "feathers" else max(.0032, row["length"] * hair * stature)
        if mane and cover in {"fur", "feathers"} and region in {"ruff", "nape", "throat"}: row["length"] = max(row["length"], (.10 if a["neck_adornment"] == "ruff" else .15) * a.factor("neck_adornment_scale"))
        if state["grey"]:
            t = state["grey"] * AGED.get(region, .28) * .8; row.update({k: toward(row[k], grey, min(1, t)) for k in ("main", "tip", "root")})
    if mane: a.because("neck", "A mane or ruff around the neck", "neck_adornment" if a["neck_adornment"] in {"mane", "ruff"} else "adaptation")
    paint(a, coat, coat_from, natural or hybrid)
    if cover not in {"fur", "feathers", "skin", "wet"} and not material:            # stone, shell and scale have no wet nose or lips
        for region, near in {"nose": "bridge", "lip": "muzzle", "lid": "eyering", "pad": "paw"}.items(): coat[region].update({k: [x * .8 for x in coat[near][k]] for k in ("main", "tip", "root")}, wet=0)

    second = other_skin(a, state, plan, coat, cover, hair) if state.get("owners") else None
    stern = float(a["menace"]) >= 2.5 and float(a["comfort"]) < 2.8; eye_from = lead(a, "head_like") if natural or hybrid else None
    iris = [x * .8 for x in linear(eye_from["eye"]["iris"])] if eye_from else linear("d89a28" if stern else "5a3a22"); pupil = eye_from["eye"]["pupil"] if eye_from else "slit" if a["role"] == "ambusher" else "round"
    if plan["eyes"]["count"]: a.because("eyes", f"Eye colour measured from a {eye_from['name'].lower()}" if eye_from else "Amber eyes that stare" if stern else "Dark gentle eyes", "head_like" if eye_from and a.judged("head_like") else "species_like" if eye_from else "menace" if stern else "comfort")
    if a["eye_color"] in COLORS and (a.said("eye_color") or not natural and a.judged("eye_color")): iris = linear(COLORS[a["eye_color"]]); a.because("eyes", f"{a['eye_color'].replace('_', ' ').capitalize()} eyes", "eye_color")
    if a["life_stage"] == "old": iris = toward(iris, [.35, .36, .36], .25)
    wide = PUPIL.get(pupil, PUPIL["round"]); wide = [min(.62, x * (1.35 if a["light_level"] in {"night", "lightless"} else 1.12 if float(a["comfort"]) > 2.6 else 1)) for x in wide]

    metres = (state.get("tall") or (body["measures"]["shoulder_cm"] or 75) / 100) if body else interpolate((.04, .40, 1.1, 3.2, 9.0), a["size"])
    if body and a.said("size"): metres *= interpolate((.4, .7, 1, 1.5, 2.4), a["size"])
    if a["life_stage"] == "young": metres *= .5
    if not body or a.said("size"): a.because("body", f"About {metres:.1f} m at the shoulder" if metres >= 1 else f"About {round(metres * 100)} cm at the shoulder", "size")
    pattern = coat_from["coat"]["pattern"] if coat_from else {"stripes": "stripes", "spots": "spots", "flowing": "flowing", "belly": "none", "gradient": "none", "solid": "none"}.get(a["pattern"], "none")
    if body and state.get("pattern") and pattern == body["coat"]["pattern"]: pattern = state["pattern"]          # drawn as this animal really wears it
    if a.said("pattern"): pattern = {"stripes": "stripes", "flowing": "flowing", "spots": pattern if pattern in {"tear_spots", "big_spots"} else "spots"}.get(a["pattern"], pattern)
    if pattern in {"stripes", "spots", "tear_spots", "big_spots", "flowing"}: a.because("coat", f"{'Stripes' if pattern == 'stripes' else 'A few large spots' if pattern == 'big_spots' else 'Flowing colours' if pattern == 'flowing' else 'Spots'} that follow the skin around the body", "pattern" if not coat_from or a.said("pattern") else "coat_like")
    if state.get("skin") and SCULPTED.get() and hybrid and plan["limbs"] and a["owner_head"] != a["owner_hind_limbs"]: state["skin"] = {r: c for r, c in state["skin"].items() if r not in {"paw", "leg_lower"}}          # an eagle's yellow feet are not a lion's
    if state.get("skin"): figures.dress(coat, {"bare": {r: linear(c) for r, c in state["skin"].items() if not a.said("primary_color") or r in {"nose", "lip", "paw", "leg_lower"}}})          # the bill, the feet and the marks a bird is known by
    if body and coat_from is body and cover == (state.get("dress") or {}).get("cover", "fur"): figures.dress(coat, state.get("dress"))
    if (state.get("dress") or {}).get("wool") and coat_from is body and cover == "fur": state["wool"] = True          # tight curls, as on a poodle
    wear = float(a["wear"]); state["scale"] = round(interpolate((150, 130, 110, 92, 78), float(a["menace"]))); state |= {"scales": state.get("scales") or (coat_from or body or {}).get("axes", {}).get("scales") or SCALES.get((coat_from or body or {}).get("family"), 44)} if cover == "scales" else {}; state["moss"] = round(clamp((wear - 1.4) * .42, 0, 1), 3) if cover in {"stone", "bark"} else 0
    if cover in {"stone", "bark"}:
        plan["relief"] = {"amount": round(.006 + .004 * wear, 4)}
        if state["moss"] > .1: a.because("coat", "Worn by time: eroded, cracked and grown over with moss", "wear")
    parts = parts_of(a, state, coat); primary = a["primary_color"]; glass = linear(COLORS[primary]) if primary in COLORS and primary not in {"white", "gray", "transparent"} else [.72, .86, .84]
    label = f"Measured from {body['name'].lower()}" if body else ", ".join(x for x in (a["role"], {"land": "", "ruins": ""}.get(a["medium"], a["medium"].replace("_", " "))) if x).capitalize() if a.judged("role") else ""
    return {
        "version": PHENOTYPE_VERSION, "plan": plan, "label": label, "height_m": round(metres, 3), "cover": cover, **({"looks": {"all": {"material": "wool"}}} if state.pop("wool", False) else {}),
        "coat": {r: [*(round(x, 5) for x in c["main"]), round(c["length"], 5), *(round(x, 5) for x in c["tip"]), round(c["share"], 4), *(round(x, 5) for x in c["root"]), round(c["wet"], 3)] for r, c in coat.items()},
        "pattern": pattern, **({"marks": marks} if (marks := state.get("marks") if cover == "fur" else state.get("worn") if cover == "scales" else None) else {}), "ink": linear(coat_from["regions"]["ink"]) if coat_from and "ink" in coat_from["regions"] and pattern == coat_from["coat"]["pattern"] else [x * .9 for x in linear("1c130d")] if "white_spots" not in {pattern, (marks or {}).get(pattern)} else linear("efe6d6"), "material": material, "glass": glass, "parts": parts,
        "second": second, "eye": {"iris": [round(x, 4) for x in iris], "pupil": [round(x, 3) for x in wide], **HUMAN_EYE} if "human" in plan["heads"][0]["part"] or "woman" in plan["heads"][0]["part"] else {"iris": [round(x, 4) for x in iris], "pupil": [round(x, 3) for x in wide], **({"size": state["iris"]} if state.get("iris") else {})}, "state": {**({"hide": state["hide"]} if state.get("hide") and cover == "skin" else {}), **{k: state[k] for k in ("wet", "crouch", "grey", "scars", "moss", "scale", "scales") if k in state}}, "movement": a["movement"], "expression": a["expression"],
        "scene": {**scene_for({**DEFAULT_PLACE, **{k: genome[k] for k in DEFAULT_PLACE if k in genome}, "medium": a["medium"]}, own), **mood(a, natural)}, "why": a.why, "fallback": None,
        "approx": f"I have no sculpted {called(name_of(body))} yet, so this is the closest I can build." if natural and body and body["family"] in UNSCULPTED and not carved(plan, body["family"]) else None,
    }


AGED = {"muzzle": 1.6, "chin": 1.5, "browspot": 1.6, "bridge": 1.1, "eyering": 1.2, "cheek": .9, "forehead": .7}      # where grey hair shows first
HUMAN_EYE = {"iris": [.085, .045, .022], "pupil": [.40, .40], "size": .50, "white": [.60, .555, .52]}


def packed(coat: dict) -> dict:
    return {r: [*(round(x, 5) for x in c["main"]), round(c["length"], 5), *(round(x, 5) for x in c["tip"]), round(c["share"], 4), *(round(x, 5) for x in c["root"]), round(c["wet"], 3)] for r, c in coat.items()}


def bare_person(a: Answers) -> bool:
    """The skin that covers most of it is a person's. Imagined creatures and measured animals keep their own route."""
    return a["owner_skin"] == "human" and a["surface"] == "skin" or a["owner_torso"] == "human" and a["body_scheme"] == "upright_two_legs" and a["owner_skin"] in {"mix", "none", None}


def other_skin(a: Answers, state: dict, plan: dict, coat: dict, cover: str, hair: float) -> dict:
    """The second owner's own skin, and how the first one invades it. A material the words name covers both."""
    source = state["owners"]["second"]; mine = coat_of(source); wears = "skin" if source == "human" else COVER.get(anatomy(source)["surface"], "fur")
    if a.said("surface") or a["unusual_material"]:
        wears, feathered = cover, wears == "feathers"
        for region, row in mine.items():                    # one material over the whole body; feathers stay only where the bird is, cut from it
            if region in BARE: row.update({k: list(coat[region][k]) for k in ("main", "tip", "root")}, wet=0); continue
            row.update({k: toward(row[k], coat[region][k], .72) for k in ("main", "tip", "root")}, length=FEATHERS[region] * .62 if feathered else 0)
        if feathered: a.because("coat", f"Feathers on the {a.name(source)}'s side thin out until only {a['surface']} is left", "surface")
    elif wears == "feathers":
        for region, row in mine.items():
            if region not in BARE: row["length"] = FEATHERS[region] * hair
    if state["grey"]:                                           # age shows on both skins; on a person it shows in the hair
        grey = linear("c8c4bc")
        for region, row in mine.items():
            t = state["grey"] * (1.6 if region == "nape" else .1) if source == "human" else state["grey"] * AGED.get(region, .28) * .8
            if region not in BARE: row.update({k: toward(row[k], grey, min(1, t)) for k in ("main", "tip", "root")})
    join = edge(a, {**state, "rise": (plan.get("rise") or {}).get("size")}); join["shift"] = max(join["shift"], -.02) if source == "human" and state["owners"].get("seam") == "waist" else join["shift"]      # a person wears clothes down to the waist, so no coat has to climb over the chest
    a.because("coat", f"Where the {a.name(state['owners']['first'])} ends and the {a.name(source)} begins, one skin grows into the other in tongues and patches", "cross_seam")
    return {"coat": packed(mine), "cover": wears, "edge": join, "plain": source == "human" or not library()[source]["coat"].get("pattern")}


def mood(a: Answers, natural: bool) -> dict:
    """The light a creature lives in: under water, in the dark, or at night. The set is always dim rather than black, so it can be seen."""
    deep, dark, night = a["medium"] == "deep_water", a["light_level"] == "lightless", a["light_level"] == "night"
    if natural or not (deep or dark or night or a["medium"] == "underground"): return {}
    if deep: return {"name": "deep water", "ground": "rock" if a["habitat"] == "ruins" else "sand", "water": .45 if dark else 1.0, "tint": [.34, .70, .78] if dark else [.34, .74, .82], "fog": [.010, .048, .058] if dark else [.030, .150, .185], "murk": .94}
    if dark or a["medium"] == "underground": return {"name": "lightless cave", "ground": "rock", "water": 0, "tint": [.46, .48, .54], "fog": [.012, .012, .015], "murk": .96}
    return {"name": "night", "water": 0, "tint": [.34, .42, .62], "fog": [.012, .018, .034], "murk": .80}


def paint(a: Answers, coat: dict, coat_from: dict | None, measured: bool) -> None:
    """Colours the user named go on last. Jev's colours repaint measured coats only for creatures that are not plain animals."""
    reference = luma(coat["flank"]["main"]); primary = a["primary_color"]
    if measured and primary in COLORS and (a.said("primary_color") or a["concept_type"] == "hybrid" and a.judged("primary_color")):
        named = {"gray": ("grey", "gray"), "orange": (), "gold": ("golden",), "charcoal": ("black",)}.get(primary, (str(primary),))
        if coat_from and a["concept_type"] != "hybrid" and any(w in coat_from["name"].lower().split() for w in named): a.because("coat", f"“{named[0].capitalize()}” is part of the animal's name, so it keeps its own natural colours", "primary_color")
        else:
            for region in REGIONS:
                if region not in BARE: recolour(coat[region], linear(COLORS[primary]), (1.0 if a.said("primary_color") else .6) * (.55 if region in {"belly", "throat", "chin", "muzzle", "ear_in"} and primary not in {"black", "white"} else .92), reference)
            a.because("coat", f"Main colour {primary.replace('_', ' ')}", "primary_color")
    for gene, regions in GROUPS.items():
        if a[gene] in COLORS and a.said(gene):
            for region in regions: recolour(coat[region], linear(COLORS[a[gene]]), 1, luma(coat[region]["main"]))
            a.because({"foot_color": "feet", "leg_color": "legs", "ear_color": "ears", "tail_color": "tail", "face_color": "head", "nose_color": "muzzle"}.get(gene, "coat"), f"{a[gene].replace('_', ' ').capitalize()} here", gene)


DEFAULT_PLACE = {"habitat": "unspecified", "climate": "unspecified"}


# Real animals whose own body is not in the kit: they are built from the nearest parts, and the page says so.
UNSCULPTED = {"ratite", "penguin", "fish", "cetacean", "serpent", "insect", "arachnid", "crustacean", "cephalopod", "squamate", "crocodilian", "amphibian", "turtle", "ape", "tailed_primate", "proboscidean", "dinosaur", "generalized", "bovine"}


HEAD_OF = {"head_arachnid": {"arachnid"}, "head_owl": {"avian"}, "head_dinosaur": {"dinosaur"}, "head_serpent": {"serpent"}, "head_crocodile": {"crocodilian"}, "head_turtle": {"turtle"}, "head_elephant": {"proboscidean"}}


def carved(plan: dict, family: str) -> bool:
    """Whether a body or a head was sculpted for this kind of animal, so nobody has to apologise for it."""
    return family in HEAD_OF.get(plan["heads"][0]["part"], ()) or any(plan["heads"][0]["part"] in book.HEAD_SIZE for book in BOOKS) or plan["heads"][0]["part"] in figures.HEADS or {"trunk_penguin": "penguin", "trunk_turtle": "squamate"}.get(plan["trunk"]["part"]) == family


def name_of(animal: dict) -> str: return next(k for k, v in library().items() if v is animal)


def without_jev(genome: dict, decisions: list[dict] | None) -> dict:
    """The same request with every answer Jev gave replaced by the neutral default. The user's own words stay."""
    kept = [d for d in decisions or [] if d.get("origin") in WORDS_ORIGIN]
    return build({d["gene"]: genome[d["gene"]] for d in kept if d.get("gene") in genome}, kept)


def provenance(phenotype: dict) -> dict[str, list[str]]:
    """Which visible decisions came from Jev, from the user's exact words, and from code."""
    out = {"jev": [], "words": [], "code": []}
    for part, rows in (phenotype.get("why") or {}).items():
        for r in rows: out[r["kind"]].append(f"{part}: {r['text']}" + (f" ({r['gene']})" if r.get("gene") else ""))
    return out


def alternatives(genome: dict, decisions: list[dict], *, close: float = .22) -> list[dict]:
    """Answers Jev was unsure about, with the runner-up that can replace them without a new call."""
    found, drawn, tried = [], None, 0
    for d in decisions or []:
        p = {k: v for k, v in (d.get("probabilities") or {}).items() if isinstance(v, (int, float))}
        if d.get("primitive") != "choice" or d.get("origin") in {"explicit", "derived"} or len(p) < 2: continue
        ranked = sorted(p.items(), key=lambda kv: -kv[1]); (first, pa), (second, pb) = ranked[:2]
        if genome.get(d["gene"]) not in {first, second} or pa - pb > close or pb < .15 or second == NONE: continue
        if (tried := tried + 1) > 8: break                               # each is a whole creature to draw: honest ones have five at most, a history that was made up can claim thousands
        drawn = drawn or {k: v for k, v in build(genome, decisions).items() if k != "why"}
        other = {k: v for k, v in build({**genome, d["gene"]: second if genome[d["gene"]] == first else first}, decisions).items() if k != "why"}
        if drawn == other and drawn["plan"]: continue                     # both answers draw the same animal: nothing to choose
        found.append({"gene": d["gene"], "label": d.get("label", d["gene"]), "current": genome.get(d["gene"]), "options": [{"value": first, "p": round(pa, 3)}, {"value": second, "p": round(pb, 3)}]})
    return found
