"""What the first sentence says about single parts, as the same orders an edit gives: "a bear with a gold head", "a deer whose antlers are burning"."""
from __future__ import annotations

import re

from .clothes import WORN
from .crosses import LEATHER, a, body, extras, family, pattern
from .edits import PARTS
from .revise import RHINO
from .scopes import COLORS as WORDS

STUFF = {"stone": r"stone|marble|granite|rock|rocky", "metal": r"metal|metallic|steel|iron|copper|bronze|brass|chrome|silver|tin", "gold": r"gold|golden|gilded", "glass": r"glass|glassy", "crystal": r"crystal|crystalline|diamond|ruby|sapphire|amethyst|quartz|jewel(?:l?ed)?", "ice": r"ice|icy|frozen",
         "bark": r"wood|wooden|bark|oak", "slime": r"slime|slimy|jelly|goo", "energy": r"fire|flames?|flaming|fiery|burning|blazing|lava|molten|lightning|glowing", "smoke": r"smoke|smoky|shadow|shadowy|mist|misty"}
OVER = {"moss": r"moss|mossy|moss-covered|ivy|overgrown", "frost": r"frost|frosty|frosted|frost-covered|snow-covered|icicles", "crystals": r"crystals|gems|crystal-covered|diamonds", "armour": r"armou?r|armou?red|armou?r-plated", "flowers": r"flowers?|flowery|flowering|blossoms?|blossoming|roses|daisies"}
WHOLE = {"body", "coat"}
SOFT = {"mane", "tail", "coat", "belly", "back", "ears", "eyes", "neck"}                       # golden here is a colour, not a metal
COLOURED = ("beak", "mane", "neck", "fin", "belly", "back", "feet", "ears", "trunk", "tusks", "shell")                                                       # the other colours are read by the constraints
GROUP = lambda table: "|".join(f"(?P<{k}>{w})" for k, w in table.items())
NOUNS = {p: rf"(?:{w})" for p, (_, _, _, w) in PARTS.items() if p not in WHOLE}


def orders(prompt: str) -> list[dict]:
    """Orders for the parts the words describe. A material that belongs to an animal's name, as in golden eagle, belongs to nobody's part."""
    text = pattern().sub(" @ ", prompt.lower()).replace("’", "'"); out, spent = [], set()
    text = re.sub(r"\s+", " ", text)
    for table, make in ((OVER, lambda p, k: {"do": "over", "part": p, "value": k, "by": .85}), (STUFF, lambda p, k: {"do": "cover", "part": p, "value": k})):
        for part, noun in NOUNS.items():
            before = rf"\b(?:{GROUP(table)})(?: and \w+)? (?:(?!with\b|and\b|on\b|in\b|that\b|who\b|of\b)[\w@'-]+ ){{0,2}}{noun}\b"
            after = rf"\b{noun} (?:(?:is|are|was|were|made|all|solid|entirely|completely|covered|overgrown|encased|out|carved|grown|that|which|of|in|with|from|on|like|pure|sheer|living|a|the) ){{1,5}}(?:\w+ )?(?:{GROUP(table)})\b"
            lies = rf"\b(?:{GROUP(table)}) (?:(?:growing|grows|grow|lying|all) )?(?:on|over|along|across|around|from|out of|in) (?:its|the|his|her|their) (?:\w+ )?{noun}\b"
            for form in (before, after, lies):
                m = re.search(form, text)
                if not m or part in spent: continue
                kind, word = next((k, m[k]) for k in table if m[k])
                if kind == "gold" and word == "golden" and part in SOFT or kind == "crystals" and table is OVER and form is before and "covered" not in word: continue
                if part == "eyes" and kind not in {"energy", "crystal", "glass", "gold"}: continue
                out.append(make(part, kind)); spent.add(part)
                if kind == "energy" and not re.search("light|glow", word): out.append({"do": "paint", "part": part, "value": "ember"})                   # fire is orange; other light is pale
                break
    shade = "|".join(sorted(WORDS, key=len, reverse=True))
    for part in COLOURED:
        if part not in spent and (m := re.search(rf"\b(?P<c>{shade})(?: [\w-]+)? {NOUNS[part]}\b", text)) and not re.search(r"\b(?:with|and)\b", m[0]): out.append({"do": "paint", "part": part, "value": WORDS[m["c"]]})
    if m := re.search(rf"\b(?P<c>{shade})(?: [\w-]+)? nose\b", text): out.append({"do": "paint", "part": "nose", "value": WORDS[m["c"]]})
    if re.search(rf"\b(?:in|with|wears?|wearing|has|having|dressed)\b[^.;]*\b(?:{WORN})\b", text) and not re.search(rf"\b(?:no|without) (?:\w+ )?(?:{WORN})\b", text): out.append({"do": "dress"})      # a body that would go without wears them because the words say so
    if m := re.search(rf"\b(?P<c>{shade})(?: [\w-]+)? (?:{WORN})\b", text): out.append({"do": "paint", "part": "clothes", "value": WORDS[m["c"]]})
    return out


def first(prompt: str) -> list[dict]:
    """Every order in the first sentence: what the whole is made of, the parts it is given, how each part looks, and the marking."""
    text = re.sub(r"\s+", " ", pattern().sub(" @ ", prompt.lower()).replace("’", "'"))
    has = r"\b(?:with|has|have|having|plus)\b(?:(?!\b(?:no|without|of|like|but)\b)[^.;])*?"
    given = re.sub(r"\b(?:no|without)(?: an?| any)? [\w-]+", " ", text)
    parts = [{"do": part, "on": True} for part in ("beak", "mane", "fin") if re.search(rf"{has}\b{NOUNS[part]}\b(?! of\b)", given) and not re.search(rf"@ (?:\w+ )?{NOUNS[part]}\b", text)]
    return whole(text) + parts + orders(prompt) + marked(text)


DRAWN = {"stripes": r"stripes?|bands?|rings?", "spots": r"spots?|dots?|speckles?|freckles|patches"}
MORE = {"stone": r"jade|onyx|obsidian|slate|basalt|limestone|sandstone|concrete|clay|terracotta|bricks?|pebbles?", "metal": r"pewter|titanium|alumini?um|platinum|rust|rusty|lead|zinc|tinfoil|nickel", "bark": r"driftwood|timber|twigs?|willow|pine|cedar|mahogany|bamboo|roots?|branches", "crystal": r"emeralds?|topaz|opals?|garnets?|gemstones?|gems", "ice": r"icicles?|frozen water"}      # other names of what the kit has
SHAPED = r"(?:made|built|carved|cast|forged|sculpted|chisell?ed|shaped|formed|assembled|crafted|blown|hewn|cut|moulded|molded|welded|hammered|turned|constructed|composed|consisting)"


def material_of(word: str) -> str | None:
    """The material of this app a word stands for."""
    return next((k for table in (STUFF, MORE) for k, w in table.items() if re.fullmatch(w, word)), None)


def whole(text: str) -> list[dict]:
    """What the whole creature is made of, however it is said: "cast in bronze", "whose body is jade", "a statue of slate"."""
    for form in (rf"\b{SHAPED}\s+(?:\w+ly\s+)?(?:out of|of|from|in|into|to)\s+(?P<x>[a-z ]+)", r"\b(?:whose|its|his|her|with a) (?:whole |entire )?(?:body|skin|flesh|hide)\s+(?:is|was|of|made of|like)\s+(?P<x>[a-z ]+)"):
        for m in re.finditer(form, text):
            if re.search(rf"\b(?:{'|'.join(NOUNS.values())})\b(?: \w+)?\s*$", text[:m.start()]): continue                   # horns made of glass say nothing about the rest
            for w in m["x"].split()[:4]:
                if w in {"with", "and", "but", "who", "that"}: break
                if kind := material_of(w): return [{"do": "cover", "part": "coat", "value": kind}]
    return []


def marked(text: str) -> list[dict]:
    """A marking in a colour of its own: "with blue spots", "green tiger stripes"."""
    shade = "|".join(sorted(WORDS, key=len, reverse=True)); out = []
    for kind, words in DRAWN.items():
        if m := re.search(rf"\b(?P<c>{shade})(?:,? (?!and\b|with\b|on\b|in\b)[\w@-]+){{0,2}} (?:{words})\b", text) or re.search(rf"\b(?:{words}) (?:that are |which are |are |in |of )(?:\w+ )?(?P<c>{shade})\b(?! (?:light|fire|flames?|smoke|glow))", text): out.append({"do": "pattern", "value": kind, "color": WORDS[m["c"]]})
    return out[:1]


FEATHERED = {"avian", "ratite", "penguin"}
LENDS = {"tail": lambda i: body(i)["tail"] != "none", "legs": lambda i: body(i)["legs"] != "none" or body(i)["scheme"] == "ring_of_arms", "wings": lambda i: family(i) in FEATHERED | {"insect"} or i in LEATHER, "horns": lambda i: extras(i) == "horns" or i in RHINO}
OWNS = {"tail": ("owner_tail",), "legs": ("owner_front_limbs", "owner_hind_limbs"), "wings": ("owner_extras",), "horns": ("owner_extras",)}
SAID = {"tail": r"\btail", "legs": r"\b(?:legs?|feet)\b", "wings": r"\bwing", "horns": r"\b(?:horn|antler)"}


def lent(rows: list[dict]) -> tuple[list[dict], list[dict], str | None]:
    """Parts the words borrow from an animal: the rows without parts that animal does not have, the orders that bring the others
    in their own colours and covering, and one sentence about the ones that cannot come."""
    out, orders_, sorry = [], [], []
    for r in rows:
        r = {**r, "owns": list(r["owns"])}; out.append(r)
        if not r["accepted"] or not r["given"]: continue
        for part, said in SAID.items():
            if not set(OWNS[part]) <= set(r["owns"]) or not re.search(said, r["given"].lower()): continue
            if LENDS[part](r["id"]): orders_.append({"do": "wear", "part": "legs", "from": r["id"]} if part == "legs" else {"do": part, "from": r["id"]}); continue
            r["owns"] = [o for o in r["owns"] if o not in OWNS[part]]
            sorry.append(f"{a(r['word'] or 'animal').capitalize()} has no {part} to lend, so " + (f"the {part} are my own idea." if part in {"wings", "horns"} else f"the {part} did not change." if part == "tail" else "the legs did not change."))
            if not r["owns"]: r["accepted"] = False                                                 # it was only named for that part
    return out, orders_, " ".join(sorry) or None
