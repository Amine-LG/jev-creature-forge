"""What the words asked for, checked when the creature stands: every number, and every thing it should have. Whatever is not there is
named in one plain sentence, so nothing a visitor writes disappears without a word."""
from __future__ import annotations

import re
from copy import deepcopy

from .clothes import BARE, WORN
from .crosses import pattern, strangers

DIGITS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve".split())}
AMOUNT = {**DIGITS, "no": 0, "without": 0, "without any": 0, "single": 1, "only one": 1, "dozen": 12, "a dozen": 12, "hundred": 100, "a hundred": 100, "hundreds of": 100, "a thousand": 100, "thousand": 100, "thousands of": 100, "a million": 100, "countless": 100}
NOUNS = {"legs": r"legs?|legged", "arms": r"arms?|armed|tentacles?", "eyes": r"eyes?|eyed", "wings": r"wings?|winged", "head": r"heads?|headed", "tail": r"tails?|tailed", "horns": r"horns?|horned|antlers?", "ears": r"ears?|eared", "tusks": r"tusks?|tusked", "hump": r"humps?|humped",
         "beak": r"beaks?|beaked", "trunk": r"trunks?", "muzzle": r"mouths?|noses?|nosed|snouts?|muzzles?", "neck": r"necks?|necked", "shell": r"shells?"}
LESS = {"legless": "legs", "armless": "arms", "eyeless": "eyes", "wingless": "wings", "headless": "head", "tailless": "tail", "hornless": "horns", "earless": "ears", "toothless": None}
PLURAL = {"head": "heads", "tail": "tails", "hump": "humps", "beak": "beaks", "trunk": "trunks", "muzzle": "mouths", "neck": "necks", "shell": "shells"}
MOST = {"legs": 12, "arms": 6, "eyes": 11, "wings": 6, "head": 3, "tail": 9, "horns": 2, "ears": 2, "tusks": 2, "hump": 2, "beak": 1, "trunk": 1, "muzzle": 1, "neck": 1, "shell": 1}
PAIRED = {"legs", "arms", "wings", "horns", "ears", "tusks"}
NAMES = {v: k for k, v in DIGITS.items()}


def word(n: int) -> str: return "no" if n == 0 else NAMES.get(n, str(n))


def many(part: str, n: int) -> str:
    text = PLURAL.get(part, part); return text if n != 1 else {"head": "head", "tail": "tail"}.get(part, text.removesuffix("s"))


def counts(text: str) -> dict[str, int]:
    """The number the words give to each part: "three eyes", "a five-legged fox", "two pairs of ears", "without a tail"."""
    text = pattern().sub(" @ ", text.lower()).replace("-", " "); text = re.sub(r"\s+", " ", text); out = {}
    number = "|".join(sorted(map(re.escape, AMOUNT), key=len, reverse=True))
    for part, noun in NOUNS.items():
        m = re.search(rf"\b(?P<n>\d+|{number}) (?P<pairs>pairs? of )?(?:(?:a|an|any|visible) )?(?P<more>more |extra |additional |other )?(?:(?!and\b|or\b|with\b|of\b|on\b|in\b|has\b|that\b|{'|'.join(DIGITS)}\b)[a-z]+ ){{0,2}}?(?:{noun})\b", text)
        if not m or m["more"]: continue
        n = int(m["n"]) if m["n"].isdigit() else AMOUNT[m["n"]]; out[part] = min(100, n * (2 if m["pairs"] else 1))
    for w, part in LESS.items():
        if part and re.search(rf"\b{w}\b", text): out[part] = 0
    if re.search(r"\bpairs? of wings\b", text) and "wings" not in out: out["wings"] = 2
    return out


def have(ph: dict, part: str) -> int:
    """How many of this part the creature really has."""
    from .revise import person, there
    plan, parts = ph["plan"], ph["parts"]; ring = (plan.get("ring") or {}).get("count", 0)
    if part == "eyes": return plan["eyes"]["count"]
    if part == "head": return len(plan["heads"])
    if part == "tail": return (1 if there(ph, "tail") else 0) + len(plan.get("tails") or [])
    if part == "legs": return ring or 2 * sum(l["role"] == "leg" for l in plan["limbs"])
    if part == "arms": return ring or 2 * sum(l["role"] == "arm" and l["part"] != "flipper" for l in plan["limbs"]) + (2 if "bust_" in (person(plan) or {"part": ""})["part"] else 0)
    if part == "wings": return 2 * parts["wings"].get("pairs", 1) if parts.get("wings") else 2 if plan["trunk"]["part"] == "trunk_owl" else 0
    if part == "horns": return 0 if not parts.get("horns") else 4 if parts["horns"]["kind"] == "crown" else parts["horns"].get("count", 2)
    if part == "tusks": return 0 if not there(ph, part) else 1 if (parts.get("tusks") or {}).get("kind") == "narwhal" else 2
    if part == "hump": return (parts["shell"].get("count") or 1) if (parts.get("shell") or {}).get("kind") == "hump" else 0
    if part == "ears": return 2 if there(ph, "ears") or "human" in plan["heads"][0]["part"] or "woman" in plan["heads"][0]["part"] else 0
    return 1 if there(ph, part) else 0


def number_orders(text: str) -> list[dict]:
    """The same orders an edit would give, so a number in the first sentence is carried out like a number in a later one."""
    out = []
    for part, n in counts(text).items():
        if part == "hump": out += [{"do": "shell", "on": False}] if n == 0 else [{"do": "shell", "kind": "hump", "n": min(2, n)}]; continue
        if part in {"muzzle", "neck"}: continue
        if n == 0: out.append({"do": "count", "part": part, "n": 0} if part in {"eyes", "legs", "arms", "head"} else {"do": part, "on": False}); continue
        if part in {"tail", "wings", "horns", "tusks", "trunk", "shell", "ears", "beak"}: out.append({"do": part})
        if part in {"legs", "arms", "eyes", "wings", "head", "tail"}: out.append({"do": "count", "part": part, "n": n})
        if part == "horns" and n in {1, 2}: out.append({"do": "count", "part": "horns", "n": n})
    return out


def number_notes(text: str, ph: dict, only: str | None = None) -> list[str]:
    """One sentence for every number that could not be met."""
    out = []
    for part, n in counts(text).items():
        got = have(ph, part)
        if part == "horns" and n and got and ph["parts"]["horns"]["kind"] == "crown" and only in {None, part}: out.append(f"{word(n).capitalize()} {many(part, n)} {'does' if n == 1 else 'do'} not fit here, so it has a crown of small spikes."); continue
        if got == n or only not in {None, part}: continue
        if part == "head" and n == 0: out.append("It needs a head to be a creature."); continue
        if n == 0: out.append(f"I could not take away its {many(part, got)}."); continue
        if n > MOST[part] and got < MOST[part] and got: out.append(f"This body carries no more than {word(got)} {many(part, got)}, so it has {word(got)}.")
        elif n > MOST[part] and got: out.append(f"{word(MOST[part]).capitalize()} {many(part, MOST[part])} {'is' if MOST[part] == 1 else 'are'} the most that fit{'s' if MOST[part] == 1 else ''}, so it has {word(got)}.")
        elif n % 2 and part in PAIRED and got: out.append(f"{many(part, 2).capitalize()} come in pairs here, so it has {word(got)}.")
        else: out.append(f"I could not give this body {word(n)} {many(part, n)}, so it has {word(got) if got else 'none'}.")
    return out


# --- things ---------------------------------------------------------------------------------------------------------

STOP = r"that|which|who|whose|on|in|of|for|from|by|at|to|and|or|with|without|made|as|like|instead|when|while|is|are|was|were|under|over|around|behind|near|where|but|so|because|if|into|through|against|across|along|upon|all|growing|hanging|coming|between|inside|above|below|than|every|it|its|they|he|she|has|have|having|covered"
# A creature can have these without anybody seeing them: they are about its character, and Jev reads them.
UNSEEN = r"\w+(?:ness|ence|ance|ity|tion|sion|ment|ship|hood|ism|dom|ing|ly|ure)|heart|soul|minds?|love|life|lives|time|smile|grin|voice|song|laugh|laughter|attitude|temper|mood|secrets?|past|dreams?|hopes?|fears?|anger|pride|sense|mission|problems?|trouble|name|story|stories|home|friends?|hunger|appetite|taste|habits?|way|style|looks?|gaze|stare|personality|energy|powers?|magic|strength|speed|wish|plans?|job|kind|type|lot|bit|hint|touch|pairs?|trace|mix|blend|cross|face|character|grace|charm|humou?r|issues?|joy|sorrow|sadness|grudge|crush|cold|sleep|night|day|years?|age|size|shape|pattern|colou?rs?|texture|body|build|frame|figure|everything|nothing|something|someone|rest|mouth|jaw|jaws|chin|lips?|cheeks?|muscles?|bones?|joints?|markings?|marks?|patches?|spots?|stripes?|rings?|bands?|dots?|speckles?|scars?|wounds?|wrinkles?|light|glow|shine|shadow|children|people|others|animals?|creatures?|beings?|things?|side|half|front|rear|top|bottom|end|tip|edge|middle"
THINGS = ((r"tooth|teeth|fangs?|tongues?", "Its mouth stays closed here, so I cannot show what is inside it yet."),)


def things(text: str) -> list[str]:
    """The things the words give the creature that nothing in this app can show: "a lantern", "a top hat"."""
    text = re.sub(r"\b(?:from (?:an?|the) [\w-]+ with|(?:has|have|had) (?:never|always|just|already|been|seen|lost|eaten))\b[^,;.]*", " ", text, flags=re.I)      # where it comes from and what it did are not parts of it
    from .edits import PARTS
    from .firstwords import DRAWN, MORE, OVER, STUFF
    from .scopes import COLORS
    known = "|".join([w for _, _, w in PARTS.values()] + list(NOUNS.values()) + list(STUFF.values()) + list(OVER.values()) + list(DRAWN.values()) + list(MORE.values()) + [WORN, BARE, UNSEEN, "tips?|claws?|talons?|hands?|fingers?|beards?|hair|whiskers?|moustache|crest|gills?|webbing|spikes?|spines?|thorns?|quills?|fluff|down|bark|leaves|fingers|toes|thighs?|shoulders?|chest|hips?|waist|hides?|pelts?|coats?|plates?|plating|pincers?|suckers?|feelers?|antennae?|stinger|udders?|hooves|crowns? of horns"])
    clean = pattern().sub(" @ ", text.lower()).replace("’", "'"); found = []
    for w in strangers(text): clean = re.sub(rf"\b{re.escape(w)}\b", " @ ", clean)
    clean = re.sub(r"\s+", " ", clean.replace("'s", ""))
    start = rf"(?:\b(?:covered (?:all over )?(?:in|with)|decorated with|dotted with|studded with|crowned with|wrapped in|draped in|full of|dragging|trailing|pulling|pushing|balancing|hiding|made of|with|holding|carrying|wearing|wears|holds|carries|has|have|having|plus)\s+|(?:\band\s+|,\s*(?:and\s+)?)(?=(?:an?|the|two|three|four|its|his|her)\s))"
    for m in re.finditer(rf"{start}(?P<np>(?:(?!(?:{STOP})\b)[a-z@'-]+(?:\s+|(?=[,.;:!?]|$))){{1,5}})", clean):
        words = m["np"].split(); cut = next((i for i, w in enumerate(words) if i and w.endswith("ing") and re.fullmatch(rf"(?:{known})", words[i - 1])), None); words = words[:cut]; head = words[-1]      # "four arms standing upright" is about the arms
        if m[0].startswith("made of"): continue
        if len(words) == 1 and words[0] in {"a", "an", "the", "its"} or "@" in head or re.fullmatch(rf"(?:{known})", head) or head in COLORS or head.endswith("ed") or head in AMOUNT: continue
        if m[0].lstrip(" ,").startswith("and") and not re.search(r"\b(?:with|holding|carrying|wearing|has|having)\b", clean[:m.start()]): continue
        if head not in found: found.append(head)
    return found


def stuff(text: str) -> str | None:
    """A material the words name that this app does not have: "made of cheese"."""
    from .firstwords import OVER, STUFF
    from .scopes import COLORS
    m = re.search(r"\b(?:made|built|carved|cast|forged|sculpted|shaped|formed|assembled|crafted|constructed|composed|woven|knitted|sewn|stitched|moulded|molded|folded|baked|spun)\s+(?:\w+ly\s+)?(?:out of|of|from|in)\s+(?:an?\s+|the\s+|pure\s+|solid\s+|old\s+|living\s+)*(?P<w>[a-z]+)(?:\s+(?P<x>[a-z]+))?", pattern().sub(" @ ", text.lower()))
    if not m: return None
    from .firstwords import MORE
    names = "|".join([*STUFF.values(), *MORE.values(), *OVER.values(), "fur|hair|feathers?|scales?|skin|wool|leather|fire|water|light|shadows?|clouds?|smoke|fog|mist|stars?|night|earth|mud|clay|sand|snow|bones?|leaves|plants|vines|coal|obsidian|porcelain|ceramic|gemstones?|gems|jewels|energy|dreams?|nothing|two|three|parts"])
    said = [w for w in (m["w"], m["x"]) if w]
    return None if any(re.fullmatch(names, w) or w in COLORS for w in said) else m["w"]


def colours_missing(text: str, ph: dict) -> list[str]:
    """Colours the words give to a marking or to a part, that cannot be seen on the finished creature."""
    from .edits import PARTS
    from .firstwords import WORDS, marked
    from .phenotype import COLORS, linear
    from .revise import PAINTED, called_shade, rows_of, there
    ph = deepcopy(ph); text = re.sub(r"\s+", " ", pattern().sub(" @ ", text.lower())); out = []; shade = "|".join(sorted(WORDS, key=len, reverse=True))
    for o in marked(text):
        want = [round(x * .95, 5) for x in linear(COLORS[o["color"]])]
        if ph.get("pattern") != o["value"] or ph["ink"] != want or ph.get("material"): out.append(f"{called_shade(o['color'])} {o['value']}")
    def near(have, want): 
        a, b = sum(have) or 1e-6, sum(want) or 1e-6; return sum(abs(x / a - y / b) for x, y in zip(have, want)) < .45 and (.25 < a / b < 4 or max(a, b) < .2)
    for part, (_, _, words) in PARTS.items():
        if part in {"coat", "body", "eyes"}: continue
        m = re.search(rf"\b(?P<c>{shade})(?:,? (?!and\b|with\b|on\b|in\b|but\b)[\w-]+)? (?P<n>{words})\b", text)
        if not m or re.search(r"tipped|ringed|spotted|striped|coloured", m[0]): continue
        if two := re.search(rf"\b(?:{shade}) and $", text[:m.start()]): out.append(two[0] + m[0]); continue                     # a part has one colour here
        want, row = linear(COLORS[WORDS[m["c"]]]), ph["parts"].get(part)
        seen = [row["main"]] if row and row.get("main") else [rows[r][:3] for rows in rows_of(ph, part) for r in PAINTED.get(part, ()) if r in rows]
        if there(ph, part) and seen and not any(near(x, want) for x in seen): out.append(f"{m['c']} {m['n']}")
    if m := re.search(rf"\b(?P<c>{shade})[ -](?:tip|tips|tipped|collar)\b", text): out += [f"{m['c']} tips" if "tipped" in m[0] else m[0].replace("-", " ")] if "collar" not in m[0] else []
    from .firstwords import orders as first_words
    from .revise import look, substance
    for o in first_words(text):                                    # "glass horns", "a mossy tail"
        if o["do"] not in {"cover", "over"} or o["part"] in {"coat", "all"}: continue
        part, key = o["part"], "material" if o["do"] == "cover" else "over"; worn = [(ph["parts"].get(part) or {}).get(key), look(ph, part).get(key), ((ph.get("looks") or {}).get("all") or {}).get(key), substance(ph) if key == "material" else None, ph["cover"]]
        if there(ph, part) and o["value"] not in [w.get("kind", w.get("value")) if isinstance(w, dict) else w for w in worn]: out.append(f"{SAID_AS.get(o['value'], o['value'])} {many(part, 2) if part in PLURAL or part.endswith('s') else part}" if part not in {"tail", "head", "neck", "beak"} else f"{SAID_AS.get(o['value'], o['value'])} {part}")
    return out


SAID_AS = {"moss": "mossy", "bark": "wooden", "energy": "glowing", "frost": "frosty"}


def parts_missing(text: str, ph: dict) -> list[str]:
    """Parts the words give it that the finished body does not have."""
    from .edits import PARTS
    from .revise import there
    text = re.sub(r"\s+", " ", pattern().sub(" @ ", text.lower())); counted = counts(text); text = re.sub(r"\b(?:no|without)(?: an?| any)? [\w-]+", " ", text); out = []
    for part in ("wings", "horns", "tail", "beak", "fin", "mane", "trunk", "tusks", "shell", "ears", "arms", "legs"):
        if part in counted or there(ph, part) or part == "shell" and "hump" in counted: continue
        if re.search(rf"\b(?:with|has|have|having)\b(?:(?!\b(?:no|without|instead|like|but)\b)[^.;])*?\b(?:{PARTS[part][2]})\b", text) and not (part == "trunk" and "tree" in text): out.append(part if part in {"wings", "horns", "tusks", "ears", "arms", "legs"} else "fins" if part == "fin" else f"a {part}")
    return out


def missing_things(text: str, ph: dict | None = None) -> list[str]:
    from .firstwords import orders as first_words
    out, gone = [], things(text)
    for words, sentence in THINGS:
        if any(re.fullmatch(words, w) for w in gone): out.append(sentence); gone = [w for w in gone if not re.fullmatch(words, w)]
    if gone: out.append(f"I cannot make {' or '.join('the ' + w for w in gone[:3])} yet, so that is missing.")
    if ph is not None and (none := parts_missing(text, ph)): out.append(f"I could not give this body {' or '.join(none[:3])}, so it goes without.")
    if ph is not None and (lost := list(dict.fromkeys(colours_missing(text, ph)))): out.append(f"I could not do the {' or the '.join(lost[:3])}.")
    if ph is not None and not ph.get("clothes") and any(o["do"] == "dress" for o in first_words(text)): out.append("My clothes only fit a body with the shape of a person, so it wears none.")
    if material := stuff(text): out.append(f"I have no {material} to build with, so I used what comes closest.")
    return out
