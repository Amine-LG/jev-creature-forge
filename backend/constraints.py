"""Deterministic extraction of literal prompt constraints from the bounded genome vocabulary."""
from __future__ import annotations

import re

from .clothes import WORN


def _constraint(value, evidence: str) -> dict:
    return {"value": value, "evidence": evidence.strip(), "origin": "explicit"}


def _legacy_constraints(prompt: str) -> dict[str, dict]:
    text = prompt.lower()
    locked: dict[str, dict] = {}

    families = [
        (r"\borangutan\b|\bchimpanzee\b|\bchimp\b|\bgorilla\b|\bmonkey\b|\bape\b", "primate"),
        (r"\bhuman\b|\bperson\b|\bhumanoid\b", "human"),
        (r"\bdragon\b|\bwyvern\b", "dragon"), (r"\bsheep\b|\bgoat\b|\bdeer\b|\bhorse\b", "ungulate"),
        (r"\bwolf\b|\bfox\b|\bdog\b", "canine"), (r"\bcat\b|\blion\b|\btiger\b", "feline"),
        (r"\bbird\b|\beagle\b|\bowl\b", "bird"), (r"\bsnake\b|\bserpent\b|\bworm\b", "serpent"),
        (r"\blizard\b|\bgecko\b|\bcrocodile\b", "lizard"), (r"\bspider\b|\bscorpion\b", "spider"),
        (r"\bbeetle\b", "beetle"), (r"\bfish\b|\bshark\b|\bray\b", "fish"),
        (r"\boctopus\b|\bsquid\b|\bcephalopod\b", "cephalopod"), (r"\bfrog\b|\bsalamander\b", "amphibian"),
        (r"\bmonster\b", "monster"),
    ]
    slot_sources = [
        (r"crocodile", "crocodilian"), (r"cat|lion|tiger", "feline"),
        (r"wolf|fox|dog", "canine"), (r"sheep|goat|deer|horse", "ungulate"),
        (r"human|person|humanoid", "humanoid"), (r"gorilla|chimpanzee|orangutan|ape", "ape"),
        (r"monkey", "tailed_primate"), (r"dragon|wyvern", "dragon"),
        (r"bird|eagle|owl", "avian"), (r"lizard|gecko", "squamate"),
        (r"snake|serpent", "serpent"), (r"spider|scorpion", "arachnid"),
        (r"beetle|insect", "insect"), (r"fish|shark|ray", "fish"),
    ]
    # Any named animal used as a local part source must not also be counted as
    # the base creature. `dog with owl eyes and scorpion tail` still anchors on
    # dog; owl/scorpion are local source evidence only.
    from .scopes import source_spans
    scoped_spans: list[tuple[int, int]] = list(source_spans(prompt))
    for noun, family in slot_sources:
        if match := re.search(rf"\b(?:{noun})\s+(?:face|head)\b", text):
            locked["head_family"] = _constraint(family, match.group())
            scoped_spans.append(match.span())
        if match := re.search(rf"\b(?:{noun})\s+(?:body|torso)\b", text):
            locked["body_family"] = _constraint(family, match.group())
            locked["limb_family"] = _constraint(family, match.group())
            scoped_spans.append(match.span())

    # A family noun used only as a regional source ("crocodile face") must not
    # erase the literal base creature ("human").  This is syntax, not semantic
    # inference: Jev still decides unstated morphology.
    family_hits = []
    for pattern, value in families:
        for match in re.finditer(pattern, text):
            if any(start <= match.start() < end for start, end in scoped_spans):
                continue
            family_hits.append((value, match))
    if len(family_hits) == 1 and not re.search(r"\b(?:not|unlike|hybrid|cross|mix)\b", text):
        value, match = family_hits[0]
        locked["archetype"] = _constraint(value, match.group())
        base_family = {
            "human": "humanoid", "primate": "ape", "dragon": "dragon", "canine": "canine",
            "feline": "feline", "ungulate": "ungulate", "bird": "avian", "lizard": "squamate",
            "serpent": "serpent", "spider": "arachnid", "beetle": "insect", "fish": "fish",
            "cephalopod": "generalized", "amphibian": "generalized", "monster": "generalized",
        }.get(value)
        if base_family and scoped_spans:
            locked.setdefault("anatomy_family", _constraint(base_family, match.group()))
            locked.setdefault("body_family", _constraint(base_family, match.group()))
            locked.setdefault("limb_family", _constraint(base_family, match.group()))
            locked.setdefault("appendage_family", _constraint(base_family, match.group()))
            if any(locked.get(slot, {}).get("value") not in (None, base_family)
                   for slot in ("head_family", "body_family", "limb_family", "appendage_family")):
                locked["anatomy_mode"] = _constraint("modified", "regional anatomy source")

    colors = {
        "red": "crimson", "crimson": "crimson", "orange": "orange", "gold": "gold", "golden": "gold",
        "yellow": "yellow", "green": "emerald", "emerald": "emerald", "mint": "mint", "teal": "teal",
        "cyan": "cyan", "blue": "cobalt", "cobalt": "cobalt", "navy": "navy", "violet": "violet", "purple": "violet",
        "magenta": "magenta", "pink": "pink", "rose": "rose", "white": "white", "silver": "silver", "gray": "gray",
        "grey": "gray", "charcoal": "charcoal", "black": "black", "brown": "brown", "tan": "tan",
    }
    colors.update({"deep red": "deep_red", "dark red": "deep_red", "pale gold": "pale_gold",
                   "pale golden": "pale_gold", "dark brown": "dark_brown", "dark skin": "dark_brown",
                   "pale blue": "ice_blue", "ice blue": "ice_blue"})
    # Bounded literal grammar, not a semantic fallback. Stop at the NEXT color or clause.
    # Unrecognized phrasing remains unlocked and is resolved by Jev.
    expression = r"\b(?:" + "|".join(re.escape(c) for c in sorted(colors, key=len, reverse=True)) + r")\b"
    hits = list(re.finditer(expression, text))
    # Canonical bilateral regions.  These are literal routing facts, not semantic
    # guesses: "red left eye" must never become a red body merely because the
    # base creature has an unusual topology.
    regions = {
        "left legs?|left-legged": "left_leg_color", "right legs?|right-legged": "right_leg_color",
        "left arms?|left-armed": "left_arm_color", "right arms?|right-armed": "right_arm_color",
        "left hands?": "left_hand_color", "right hands?": "right_hand_color",
        "left (?:feet|foot)": "left_foot_color", "right (?:feet|foot)": "right_foot_color",
        "left eyes?|left-eyed": "left_eye_color", "right eyes?|right-eyed": "right_eye_color",
        "left ears?|left-eared": "left_ear_color", "right ears?|right-eared": "right_ear_color",
        "left wings?|left-winged": "left_wing_color", "right wings?|right-winged": "right_wing_color",
        "left horns?|left antlers?": "left_horn_color", "right horns?|right antlers?": "right_horn_color",
        "front legs?|front-legged": "front_leg_color", "rear legs?|hind legs?|rear-legged": "rear_leg_color",
        "legs?|legged": "leg_color", "arms?|armed": "arm_color", "hands?": "hand_color", "feet|foot": "foot_color", "backs?": "back_color",
        "belly|underside": "belly_color", "faces?|faced": "face_color", "eyes?|eyed": "eye_color",
        "ears?|eared": "ear_color", "noses?": "nose_color", "mouths?|lips?": "mouth_color",
        "horns?|horned|antlers?": "horn_color", "tusks?": "tusk_color", "claws?|clawed|hooves?": "claw_color", "wings?|winged": "wing_color",
        "tails?|tailed": "tail_color", "hair": "hair_color", "clothes|clothing|tunic|robe": "clothing_color",
        "markings?|veins?|stripes?|spots?": "marking_color", "skin": "primary_color"
    }
    # A color may modify a sourced head phrase ("white wolf face") rather
    # than immediately preceding the generic word "face".  Reuse the same
    # bounded source vocabulary used by head-family extraction.
    head_source_pattern = "(?:" + "|".join(f"(?:{noun})" for noun, _ in slot_sources) + ")\\s+(?:face|head)"
    regions[head_source_pattern] = "face_color"
    for i, match in enumerate(hits):
        end = hits[i+1].start() if i+1 < len(hits) else len(text)
        suffix = re.split(r"[,;]|\band\b|\bwith\b", text[match.end():end])[0]
        value = colors[match.group()]
        if re.search(r"\b(?:not|no)\s*$", text[:match.start()]):
            continue
        # A title-like "great <color> <family noun>" can be a lexicalized
        # common name, not an asserted body color. Leave it to Jev rather than
        # creating a false explicit lock; ordinary "black wolf" remains locked.
        if (re.search(r"\bgreat\s*$", text[:match.start()]) and
                re.match(r"\s+(?:shark|whale|ray|bird|cat|dog|wolf|bear|snake|fish)\b", suffix)):
            continue
        # A color is local only when its part immediately follows it ("blue eyes",
        # "blue-eyed") or in the authored covering phrase "silver fur on its back".
        # This deliberately does not scan arbitrarily far: "white six-legged lizard"
        # means a white creature, not white legs.
        region_matches = [(m.start(), gene, m) for pattern, gene in regions.items()
                          if (m := re.search(r"^\s*-?\s*(?:" + pattern + r")\b", suffix))]
        covering = re.search(r"^\s*(?:fur|scales|feathers|skin)\s+(?:on\s+)?(?:its\s+|the\s+)?(back|belly|underside|face|legs?|arms?)\b", suffix)
        if covering:
            covering_regions = {"back": "back_color", "belly": "belly_color", "underside": "belly_color",
                                "face": "face_color", "leg": "leg_color", "legs": "leg_color",
                                "arm": "arm_color", "arms": "arm_color"}
            region_matches.append((covering.start(1), covering_regions[covering.group(1)], covering))
        if match.group() == "dark skin":
            region_matches = [(0, "primary_color", match)]
        # Predicative and possessive forms: "eyes are blue", "its tail is red".
        prefix = re.split(r"[,;]|\band\b|\bwith\b", text[:match.start()])[-1]
        for pattern, gene in regions.items():
            reverse = re.search(r"\b(?:" + pattern + r")(?:\s+(?:is|are|colored|coloured))?\s*$", prefix)
            if reverse:
                region_matches = [(0, gene, reverse)]
                break
        if region_matches:
            _, gene, _ = min(region_matches, key=lambda item: item[0])
            locked[gene] = _constraint(value, (match.group() + suffix).strip())
            locked[gene]["color_token"] = match.group()
            locked[gene]["color_span"] = [match.start(), match.end()]
        elif "primary_color" not in locked and not re.match(rf"\W*(?:[\w-]+ )?(?:{WORN}|{MARKS})\b", text[match.end():]):      # the red of a red shirt is not the colour of the skin
            locked["primary_color"] = _constraint(value, match.group())

    if re.search(r"\b(?:clothes|clothing|tunic|robe)\b", text):
        locked["clothing"] = _constraint("robe" if "robe" in text else "tunic", "explicit clothing")
    if re.search(r"\b(?:matte|glossy)\s+(?:(?:deep|pale)\s+)?(?:\w+\s+)?(?:horns?|antlers?)\b", text):
        locked["horn_finish"] = _constraint("matte" if "matte" in text else "gloss", "horn finish")
    elif re.search(r"\bmatte\b|\bglossy\b", text):
        locked["finish"] = _constraint("matte" if "matte" in text else "gloss", "surface finish")
    for word, value in (("veins", "veins"), ("markings", "stripes"), ("stripes", "stripes"), ("spots", "spots")):
        if re.search(rf"\b{word}\b", text):
            locked["pattern"] = _constraint(value, word)
    if re.search(r"\bantlers?\b", text):
        locked["horn_style"] = _constraint("branching", "antlers")

    names = "none one two three four five six seven eight nine ten eleven twelve".split()
    count_words = {**{str(i): name for i, name in enumerate(names)}, **{name: name for name in names},
                   "zero": "none", "no": "none"}
    for endings, gene in (("legs?|legged", "leg_count"), ("arms?|armed", "arm_count"),
                          ("wings?|winged", "wing_count"), ("eyes?|eyed", "eye_count"),
                          ("tentacles?", "arm_count"), ("heads?|headed", "head_count"), ("tails?|tailed", "tail_count")):
        adjective = r"(?:(?:long|short|huge|tiny|enormous|glass|feathered|transparent|muscular|flexible|tentacle|blue|red|white|black|golden)\s+){0,3}"
        match = re.search(rf"\b({'|'.join(count_words)})[ -]{adjective}(?:{endings})\b", text)
        if match:
            token = match.group(1)
            value = count_words[token]
            if gene in {"head_count", "tail_count"}:                                                # "no tail" is another question; more than can be built becomes the most there is
                if value == "none": continue
                value = names[min(names.index(value), 3 if gene == "head_count" else 9)]
            locked[gene] = _constraint(value, match.group())

    if re.search(r"\bwings?\b|\bwinged\b", text): locked["has_wings"] = _constraint(True, "wing")
    if re.search(r"\bhorns?\b|\bantlers?\b", text): locked["has_horns"] = _constraint(True, "horn/antler")
    if re.search(r"\btusks?\b", text): locked["has_tusks"] = _constraint(True, "tusk")
    if re.search(r"\btail\b", text): locked["has_tail"] = _constraint(True, "tail")
    for noun, gene in (("wings?", "has_wings"), ("horns?", "has_horns"), ("tusks?", "has_tusks"), ("ears?", "has_ears"), ("fins?", "has_fins"), ("tail", "has_tail")):
        match = re.search(rf"\b(?:no|without) (?:{noun})\b|\b(?:wingless|tailless)\b", text)
        if match and (not match.group().endswith("less") or match.group() == {"has_wings":"wingless", "has_tail":"tailless"}.get(gene)):
            locked[gene] = _constraint(False, match.group())
    if re.search(r"\bno (?:visible )?eyes?\b|\beyeless\b", text):
        locked["has_visible_eyes"] = _constraint(False, "no visible eyes")
        locked["eye_count"] = _constraint("none", "no visible eyes")
    elif re.search(r"\bone[ -]eyed\b|\bone eye\b", text):
        locked["has_visible_eyes"] = _constraint(True, "one eye")
        locked["eye_count"] = _constraint("one", "one eye")
    for count_gene, presence in (("wing_count", "has_wings"), ("eye_count", "has_visible_eyes")):
        if count_gene in locked:
            locked[presence] = _constraint(locked[count_gene]["value"] != "none", locked[count_gene]["evidence"])

    for key, value, words in LIFE_WORDS:
        found = re.search(rf"\b(?:{words})\b", text)
        # "guards an old church": the adjective belongs to the church, not to the creature.
        if found and key in {"condition", "life_stage"} and re.search(r"\b(?:guards?|guarding|protects?|in|on|near|under|from|for|through|haunts?|eats?|hunts?)\b[^,;]*$", text[:found.start()]): continue
        if found: locked.setdefault(key, _constraint(value, found.group()))
    surfaces = {"wool": "wool", "woolly": "wool", "fur": "fur", "furry": "fur", "scales": "scales",
                "scaled": "scales", "scaly": "scales", "feathers": "feathers", "feathered": "feathers", "glass": "glass",
                "crystal": "crystal", "chitin": "chitin", "slime": "slime", "transparent": "glass", "translucent": "glass"}
    for word, value in surfaces.items():
        for match in re.finditer(rf"\b{word}\b", text):
            if re.search(r"\b(?:no|without|not)\s*$", text[:match.start()]):
                continue
            after = text[match.end():]
            modifiers = r"(?:(?:" + "|".join(re.escape(c) for c in sorted(colors, key=len, reverse=True)) + r")\s+)?"
            region = re.match(r"\s*(?:on\s+(?:its\s+|the\s+)?)?" + modifiers + r"(wings?|tails?|faces?|legs?|arms?)\b", after)
            if region:
                locked[region.group(1).rstrip('s') + "_surface"] = _constraint(value, match.group() + region.group())
            else:
                reverse = re.search(r"\b(wings?|tails?|faces?|legs?|arms?)\s+(?:is|are)\s*$", text[:match.start()])
                if reverse:
                    locked[reverse.group(1).rstrip('s') + "_surface"] = _constraint(value, reverse.group() + word)
                else:
                    locked.setdefault("surface", _constraint(value, word))
                    if value == "glass":
                        locked["translucent"] = _constraint(True, word)
    if match := re.search(r"\b(?:stinger|stinging) tail\b|\btail (?:with a|that ends in a) sting(?:er)?\b", text): locked["tail_style"] = _constraint("scorpion", match.group())
    if re.search(r"\bfeathered tail\b", text): locked["tail_style"] = _constraint("feathered", "feathered tail")
    for region, scale in (("wing", "wing_scale"), ("horn", "horn_scale"), ("ear", "ear_scale"), ("arm", "arm_length"), ("leg", "leg_length"), ("tail", "tail_length"), ("neck", "neck_length"), ("mane", "neck_adornment_scale"), ("ruff", "neck_adornment_scale"), ("frill", "neck_adornment_scale")):
        m = re.search(rf"\b(enormous|huge|very long|tiny)\s+(?:\w+\s+)?{region}s?\b", text)
        if m:
            locked[scale] = _constraint(0.0 if m.group(1) == "tiny" else 4.0, m.group())
    if re.search(r"\bvery long arms?\b|\benormously? long arms?\b", text): locked["arm_length"] = _constraint(4.0, "very long arms")
    if (match := re.search(r"\bvery thin torso\b|\bextremely narrow torso\b", text)):
        locked["torso_width"] = _constraint(0.0, match.group())
        locked["bulk"] = _constraint(0.0, match.group())
    for word, value in (("biped", "biped"), ("quadruped", "quadruped"), ("hexapod", "hexapod"),
                        ("octopod", "octopod"), ("serpentine", "serpentine"), ("radial", "radial")):
        if re.search(rf"\b{word}\b", text):
            locked["body_plan"] = _constraint(value, word)
    if re.search(r"\bround\b(?!\s+(?:eyes?|head|ears?))", text): locked["body_shape"] = _constraint("round", "round")
    if re.search(r"\blong (?:body|torso)\b", text): locked["torso_length"] = _constraint(4.0, "long body/torso")
    if re.search(r"\blong tail\b", text): locked["tail_length"] = _constraint(4.0, "long tail")
    for pattern, value in ((r"\bmane\b", "mane"), (r"\b(?:neck|feather|fur|furry)?[ -]*ruff\b", "ruff"),
                           (r"\b(?:neck|head)?[ -]*frill\b", "frill")):
        if match := re.search(pattern, text):
            locked["neck_adornment"] = _constraint(value, match.group())
    for pattern, value in ((r"\btiny\b", 0.0), (r"\bsmall\b", 1.0), (r"\bmassive\b|\bhuge\b|\benormous\b", 4.0)):
        match = next((m for m in re.finditer(pattern, text)
                      if not re.match(r"\s+(?:(?:\w+)\s+)?(?:wings?|horns?|antlers?|eyes?|ears?|head|arms?|legs?|tail|mane|ruff|frill)\b", text[m.end():])), None)
        if match:
            locked["size"] = _constraint(value, match.group())
            break
    if re.search(r"\bradial\b", text):
        locked["symmetry"] = _constraint("radial", "radial")
    # Common shape words are exact user constraints when the genome has a
    # matching bounded representation.  Jev remains responsible for implied
    # morphology that the user did not state.
    for pattern, value in ((r"\bpointed ears?\b", "pointed"), (r"\bround ears?\b", "round"),
                           (r"\bfloppy ears?\b", "floppy"), (r"\bfan(?:-shaped)? ears?\b", "fan"),
                           (r"\bfin(?:-like)? ears?\b", "fin"), (r"\bfeather(?:ed|-tuft)? ears?\b", "feather")):
        if match := re.search(pattern, text):
            locked["ear_style"] = _constraint(value, match.group())
            locked.setdefault("has_ears", _constraint(True, match.group()))
    for pattern, value in ((r"\bfeather(?:ed)? wings?\b", "feathered"), (r"\b(?:bat|membranous) wings?\b", "bat"),
                           (r"\binsect wings?\b", "insect"), (r"\bcrystal(?:line)? wings?\b", "crystal")):
        if match := re.search(pattern, text):
            locked["wing_style"] = _constraint(value, match.group())
            locked.setdefault("has_wings", _constraint(True, match.group()))
    for pattern, value in ((r"\bfluffy tail\b", "fluffy"), (r"\barmored tail\b", "armored"),
                           (r"\bfeathered tail\b", "feathered"), (r"\bscorpion tail\b", "scorpion"),
                           (r"\bwhip tail\b", "whip")):
        if match := re.search(pattern, text):
            locked["tail_style"] = _constraint(value, match.group())
            locked.setdefault("has_tail", _constraint(True, match.group()))

    # Regional colors imply that the referenced anatomy is visible.  A paired
    # left/right arm request also gives us an exact two-arm fact unless the
    # user supplied another explicit arm count.  Do not infer a two-leg count
    # from left/right leg colors: quadrupeds and arthropods still have sides.
    if any(key in locked for key in ("left_eye_color", "right_eye_color", "eye_color")):
        locked.setdefault("has_visible_eyes", _constraint(True, "explicit eye color"))
    if any(key in locked for key in ("left_ear_color", "right_ear_color", "ear_color")):
        locked.setdefault("has_ears", _constraint(True, "explicit ear color"))
    if any(key in locked for key in ("left_wing_color", "right_wing_color", "wing_color")):
        locked.setdefault("has_wings", _constraint(True, "explicit wing color"))
    if any(key in locked for key in ("left_horn_color", "right_horn_color", "horn_color")):
        locked.setdefault("has_horns", _constraint(True, "explicit horn color"))
    if "left_arm_color" in locked and "right_arm_color" in locked and "arm_count" not in locked:
        locked["arm_count"] = _constraint("two", "left and right arm")

    for prefix, presence in (("wing", "has_wings"), ("tail", "has_tail"), ("horn", "has_horns"), ("tusk", "has_tusks"), ("ear", "has_ears"), ("eye", "has_visible_eyes")):
        for suffix in ("_color", "_surface"):
            key = prefix + suffix
            if key in locked:
                locked.setdefault(presence, _constraint(True, locked[key]["evidence"]))
    return locked


def constraint_warnings(prompt: str, locked: dict) -> list[str]:
    """Disclose exact requests outside the renderer's vocabulary, never clamp them."""
    warnings = []
    for m in re.finditer(r"\b(\d+)[ -](legs?|arms?|wings?|eyes?|tentacles?)\b", prompt.lower()):
        if int(m.group(1)) > 12:
            warnings.append(f"Exact request '{m.group()}' exceeds the supported count range 0–12.")
    if re.search(r"\b(?:four|five|six|seven|eight|nine|ten|eleven|twelve|many|[4-9]|\d\d+)[ -]head(?:s|ed)\b", prompt.lower()): warnings.append("Three heads are the most that fit on one body.")
    return warnings


def constraint_support(prompt: str, locked: dict) -> list[dict]:
    """Report representation status without pretending unsupported text succeeded."""
    records = [{"field": key, "phrase": value["evidence"], "status": "supported"}
               for key, value in locked.items()]
    text = prompt.lower()
    for match in re.finditer(r"\b(?:four|five|six|seven|eight|nine|ten|eleven|twelve|many|[4-9]|\d\d+)[ -]head(?:s|ed)\b", text):
        records.append({"field": None, "phrase": match.group(), "status": "unsupported", "reason": "Three heads are the most that fit on one body."})
    for match in re.finditer(r"\b(\d+)[ -](legs?|arms?|wings?|eyes?|tentacles?)\b", text):
        if int(match.group(1)) > 12:
            records.append({"field": None, "phrase": match.group(), "status": "unsupported",
                            "reason": "Visible appendage counts are bounded to 0–12."})
    return records


def resolve_constraint_support(records: list[dict], genome: dict) -> list[dict]:
    """Finalize conditional renderer support after body topology is known."""
    resolved = []
    horizontal = genome.get("body_plan") in {"quadruped", "hexapod", "octopod", "centauroid"}
    for record in records:
        item = dict(record)
        if item.get("field") in {"front_leg_color", "rear_leg_color"} and not horizontal:
            item.update(status="partially_supported",
                        reason="Front/rear leg regions require a horizontal attachment axis; the general leg color remains representable.")
        if (item.get("field") or "").startswith(("left_", "right_")) and genome.get("symmetry") == "radial":
            item.update(status="partially_supported",
                        reason="Left/right is ambiguous on radial anatomy; the override is preserved but has no unique bilateral side.")
        resolved.append(item)
    return resolved


MARKS = r"stripes?|spots?|dots?|speckles?|freckles|patches|bands?|rings?|markings?|patterns?|tips?|collars?"                # what a colour may belong to without being the colour of the skin
CREATIVE_GENES = {"temperament", "pattern", "secondary_color", "expression", "adaptation", "strangeness"}


# Exact words that settle a question about how the creature lives, so Jev is not asked to second-guess them.
LIFE_WORDS = (("light_level", "lightless", r"(?:total|complete|utter|pitch) (?:darkness|dark|black)|lightless|sunless"), ("role", "guardian", r"guards|guarding|guardian|protects"),
              ("condition", "wet", r"wet|soaked|dripping"), ("condition", "scarred", r"scarred|battle-worn"), ("life_stage", "old", r"old|elderly|ageing|aging"), ("life_stage", "young", r"young|baby|cub|pup|kitten|juvenile"),
              ("defence", "venom", r"venomous|poisonous"), ("defence", "armour", r"armou?red"), ("contact", "hooves", r"hooves|hoofed"), ("contact", "claws", r"clawed"), ("contact", "suckers", r"suckers"))


def extract_constraints(prompt: str, properties=None) -> dict[str, dict]:
    """Compatibility projection of structured facts into existing typed genes.

    Regional appearance/magnitude ownership is decided only by scopes.py. The
    older grammar remains for counts, named source families and discrete shapes.
    """
    from .scopes import extract_properties, field_address, property_field
    from .families import SLOT_FIELDS, construction_family
    from .schema import GENES
    locked = _legacy_constraints(prompt)
    scoped = extract_properties(prompt) if properties is None else properties
    governed = {"color","material","transparency","finish","size","bulk","length","width"}
    for key in list(locked):
        binding = field_address(key)
        if binding and binding["property"] in governed:
            del locked[key]
    # A name that is only scenery ("would frighten a shark"), or one of several names in a cross, says nothing about the whole body.
    from .crosses import one_whole_body
    if not one_whole_body(prompt):
        for key in ("archetype", "anatomy_family", "body_family", "limb_family", "appendage_family"):
            if locked.get(key, {}).get("origin") == "explicit" and "scope" not in locked[key]: del locked[key]
    if locked.get("arm_count", {}).get("evidence") == "left and right arm" and locked.get("archetype", {}).get("value") in {"canine","feline","ungulate","lizard"}:
        del locked["arm_count"]  # Terms bind to forelimbs; they do not add another pair.
    for fact in scoped:
        if fact["status"] != "supported":
            continue
        key = property_field(fact)
        if key in GENES:
            value = construction_family(fact["value"]) if (
                fact["property"] == "source_family" and key in SLOT_FIELDS
            ) else fact["value"]
            locked[key] = {**_constraint(value, fact["evidence"]), "scope":fact,
                           "color_span":fact["token_span"] if fact["property"]=="color" else None}
        if fact["property"] == "transparency" and fact["value"] and fact["target"] != "body" and not fact.get("side") and fact.get("index") is None:
            surface = fact["target"] + "_surface"
            if surface in GENES:
                locked[surface] = {**_constraint("glass",fact["evidence"]),"scope":fact}
        presence = {"ear":"has_ears","eye":"has_visible_eyes","wing":"has_wings","horn":"has_horns","tail":"has_tail"}.get(fact["target"])
        if presence:
            locked.setdefault(presence, _constraint(True,fact["evidence"]))
    return locked
