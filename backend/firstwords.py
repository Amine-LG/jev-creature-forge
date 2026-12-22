"""What the first sentence says about single parts, as the same orders an edit gives: "a bear with a gold head", "a deer whose antlers are burning"."""
from __future__ import annotations

import re

from .crosses import pattern
from .edits import PARTS
from .scopes import COLORS as WORDS

STUFF = {"stone": r"stone|marble|granite|rock|rocky", "metal": r"metal|metallic|steel|iron|copper|bronze|brass|chrome|silver|tin", "gold": r"gold|golden|gilded", "glass": r"glass|glassy", "crystal": r"crystal|crystalline|diamond|ruby|sapphire|amethyst|quartz|jewel(?:l?ed)?", "ice": r"ice|icy|frozen",
         "bark": r"wood|wooden|bark|oak", "slime": r"slime|slimy|jelly|goo", "energy": r"fire|flames?|flaming|fiery|burning|blazing|lava|molten|lightning|glowing", "smoke": r"smoke|smoky|shadow|shadowy|mist|misty"}
OVER = {"moss": r"moss|mossy|moss-covered|ivy|overgrown", "frost": r"frost|frosty|frosted|frost-covered|snow-covered|icicles", "crystals": r"crystals|gems|crystal-covered|diamonds", "armour": r"armou?r|armou?red|armou?r-plated", "flowers": r"flowers?|flowery|flowering|blossoms?|blossoming|roses|daisies"}
WHOLE = {"body", "coat"}
SOFT = {"mane", "tail", "coat", "belly", "back", "ears", "eyes", "neck"}                       # golden here is a colour, not a metal
COLOURED = ("beak", "mane", "neck", "fin")                                                       # the other colours are read by the constraints
GROUP = lambda table: "|".join(f"(?P<{k}>{w})" for k, w in table.items())
NOUNS = {p: rf"(?:{w})" for p, (_, _, w) in PARTS.items() if p not in WHOLE}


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
    return out
