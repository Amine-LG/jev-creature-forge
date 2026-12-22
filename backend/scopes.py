"""Literal facts and a downward-only anatomical property contract.

This grammar recognizes explicit vocabulary/attachment syntax, not ecological
meaning. Unresolved attachment stays unresolved; it is never a body fallback.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache
from .config import ROOT
from .species import library

CONTRACT = json.loads((ROOT / "static/scope-contract.json").read_text(encoding="utf-8"))
SLOTS = CONTRACT["slots"]
COLORS = dict(zip(
    "red crimson orange gold golden yellow green emerald mint teal cyan blue cobalt navy violet purple magenta pink rose white silver gray grey charcoal black brown tan".split(),
    "crimson crimson orange gold gold yellow emerald emerald mint teal cyan cobalt cobalt navy violet violet magenta pink rose white silver gray gray charcoal black brown tan".split()))
COLORS.update({"deep red":"deep_red", "dark red":"deep_red", "pale gold":"pale_gold", "pale golden":"pale_gold",
               "dark brown":"dark_brown", "pale blue":"ice_blue", "ice blue":"ice_blue", "dark skin":"dark_brown"})
MATERIALS = {"wool":"wool", "woolly":"wool", "fur":"fur", "furry":"fur", "scales":"scales", "scaled":"scales",
             "scaly":"scales", "feathers":"feathers", "feathered":"feathers", "glass":"glass", "crystal":"crystal",
             "crystalline":"crystal", "chitin":"chitin", "slime":"slime", "metal":"metal", "metallic":"metal"}
MAGNITUDES = {"tiny":0., "very small":0., "small":1., "moderate":2., "normal":2., "large":3., "big":3., "huge":4., "enormous":4., "very large":4.}
LENGTHS = {"very short":0., "short":1., "long":3., "very long":4.}
WIDTHS = {"very narrow":0., "narrow":1., "wide":3., "very wide":4.}
BUILDS = {"very thin":0., "thin":1., "slender":1., "delicate":1., "heavy":3., "very heavy":4., "bulky":4.}

# Named anatomical sources are literal attachment facts, not whole-creature
# classifications. Values are reusable morphology sources; some are finer than
# the broad torso families because a local part can be distinctive without
# replacing the entire head/body (for example an elephant-like nose).
SOURCE_FAMILIES = {
    "human":"humanoid", "person":"humanoid", "humanoid":"humanoid",
    "gorilla":"ape", "chimpanzee":"ape", "chimp":"ape", "orangutan":"ape", "ape":"ape",
    "monkey":"tailed_primate",
    "dog":"canine", "wolf":"canine", "fox":"canine",
    "cat":"feline", "lion":"feline", "tiger":"feline",
    "horse":"ungulate", "deer":"ungulate", "goat":"ungulate", "sheep":"ungulate",
    "giraffe":"giraffid", "elephant":"proboscidean",
    "owl":"strigiform", "eagle":"avian", "bird":"avian",
    "crocodile":"crocodilian", "alligator":"crocodilian",
    "lizard":"squamate", "gecko":"squamate",
    "snake":"serpent", "serpent":"serpent",
    "scorpion":"scorpion", "spider":"arachnid",
    "beetle":"insect", "insect":"insect",
    "fish":"fish", "shark":"fish", "ray":"fish",
    "dragon":"dragon", "wyvern":"dragon",
}
SOURCE_TARGETS = {
    "head":"head", "face":"face", "muzzle":"muzzle", "snout":"muzzle",
    "nose":"nose", "mouth":"mouth", "neck":"neck", "eye":"eye", "eyes":"eye",
    "ear":"ear", "ears":"ear", "arm":"arm", "arms":"arm", "leg":"leg", "legs":"leg",
    "hand":"hand", "hands":"hand", "foot":"foot", "feet":"foot", "tail":"tail",
    "wing":"wing", "wings":"wing", "horn":"horn", "horns":"horn", "tusk":"tusk",
    "tusks":"tusk", "claw":"claw", "claws":"claw",
}
_SOURCE_WORDS = "|".join(re.escape(k) for k in sorted(SOURCE_FAMILIES, key=len, reverse=True))
_SOURCE_PARTS = "|".join(re.escape(k) for k in sorted(SOURCE_TARGETS, key=len, reverse=True))
SOURCE_BEFORE_PART = re.compile(
    rf"\b(?:(?P<side>left|right)[ -]+)?(?:(?P<axis>front|rear|hind)[ -]+)?"
    rf"(?P<source>{_SOURCE_WORDS})[ -]+(?P<part>{_SOURCE_PARTS})\b"
)
PART_OF_SOURCE = re.compile(
    rf"\b(?:(?P<side>left|right)[ -]+)?(?:(?P<axis>front|rear|hind)[ -]+)?"
    rf"(?P<part>{_SOURCE_PARTS})[ -]+of[ -]+(?:an?[ -]+|the[ -]+)?(?P<source>{_SOURCE_WORDS})\b"
)

def extract_source_properties(prompt: str) -> list[dict]:
    """Extract explicit local anatomy sources such as `owl eyes` or `nose of an elephant`.

    These records intentionally stay local. They never imply that the entire
    creature belongs to the source family.
    """
    text = prompt.lower()
    out, seen = [], set()
    for pattern in (SOURCE_BEFORE_PART, PART_OF_SOURCE):
        for match in pattern.finditer(text):
            target = SOURCE_TARGETS[match.group("part")]
            key = (target, match.span())
            if key in seen:
                continue
            seen.add(key)
            out.append({
                "target": target,
                "side": match.groupdict().get("side"),
                "axis": "rear" if match.groupdict().get("axis") == "hind" else match.groupdict().get("axis"),
                "index": None,
                "property": "source_family", "value": SOURCE_FAMILIES[match.group("source")],
                "origin": "explicit", "evidence": prompt[match.start():match.end()],
                "span": [match.start(), match.end()], "token_span": [match.start("source"), match.end("source")],
                "token": match.group("source"), "status": "supported",
            })
    return out

def source_spans(prompt: str) -> list[tuple[int, int]]:
    return [tuple(f["span"]) for f in extract_source_properties(prompt)]
ALIASES = {"torso":"body", "skin":"body", "coat":"body", "creature":"body", "entire creature":"body", "whole body":"body",
           "entire body":"body", "body":"body", "underside":"belly", "antler":"horn", "hooves":"claw",
           **dict.fromkeys(("clothes", "tunic", "robe", "shirt", "outfit", "suit", "jacket", "trousers", "pants", "dress", "uniform", "jersey", "sweater", "cloak", "garment", "overalls", "raincoat"), "clothing"), "feet":"foot", "paw":"foot",
           "iris":"eye", "eyed":"eye", "eared":"ear", "winged":"wing", "tailed":"tail",
           "snout":"muzzle", "legged":"leg", "armed":"arm", "vein":"marking", "stripe":"marking", "spot":"marking"}
for _slot in SLOTS:
    ALIASES.setdefault(_slot, _slot)
WORDS = "none one two three four five six seven eight nine ten eleven twelve".split()
ORDINALS = {"first":0,"second":1,"third":2,"fourth":3,"fifth":4,"sixth":5}
PART = re.compile(r"\b(?:(left|right)[ -]+)?(?:(front|rear|hind)[ -]+)?(?:(first|second|third|fourth|fifth|sixth|\d+(?:st|nd|rd|th))[ -]+)?(" +
                  "|".join(re.escape(s) + ("s?" if not s.endswith("s") else "") for s in sorted(ALIASES,key=len,reverse=True)) + r")\b")


def address(match) -> dict:
    name = match.group(4)
    slot = ALIASES.get(name, ALIASES.get(name.rstrip("s")))
    ordinal = match.group(3)
    return {"target":slot, "side":match.group(1), "axis":"rear" if match.group(2)=="hind" else match.group(2),
            "index":ORDINALS.get(ordinal, int(re.sub(r"\D", "", ordinal))-1 if ordinal and ordinal[0].isdigit() else None)}


def property_field(fact: dict) -> str | None:
    fields = SLOTS.get(fact["target"], {}).get("fields", {})
    field = fields.get(fact["property"])
    if fact.get("index") is not None or (fact.get("side") and fact.get("axis")):
        return None
    if fact.get("side") or fact.get("axis"):
        # Legacy projection only. New combinations live in scoped_properties.
        if fact["property"] != "color":
            return None
        field = f"{fact.get('side') or fact.get('axis')}_{fact['target']}_color"
    return field


def supported(fact: dict) -> bool:
    target, prop = fact["target"], fact["property"]
    if target not in SLOTS:
        return False
    if fact.get("index") is not None and target not in {"leg","arm","hand","foot"}:
        return False
    if fact.get("axis") and target not in {"leg","arm","hand","foot"}:
        return False
    if fact.get("side") and target not in {"leg","arm","hand","foot","eye","ear","wing","horn"}:
        return False
    if (fact.get("side") or fact.get("axis") or fact.get("index") is not None) and prop not in {
            "color","material","transparency","finish","length","size","shape","orientation","source_family"}:
        return False
    return prop in SLOTS[target]["fields"] or (prop in CONTRACT["inherit"])


BODY_MATERIALS = {"stone":"stone","granite":"stone","marble":"stone","basalt":"stone","rock":"stone","bark":"bark","wood":"bark","wooden":"bark","ice":"ice","metal":"metal","steel":"metal","iron":"metal","bronze":"metal","crystal":"crystal","glass":"glass","slime":"slime","smoke":"smoke"}


@lru_cache(maxsize=1)
def whole_names() -> set[str]:
    return {"red " + n for n in "deer fox foxes squirrel squirrels wolf wolves kangaroo kangaroos kite kites pandas".split()} | {v["name"].lower() for v in library().values()}


@lru_cache(maxsize=1)
def coloured_names() -> re.Pattern:
    """Library animals whose name begins with a colour: red panda, brown bear, grey wolf, black-backed jackal."""
    names = {n for n in whole_names() if " " in n and n.split()[0] in COLORS}
    return re.compile(r"\b(" + "|".join(sorted({n.split()[0] for n in names}, key=len, reverse=True)) + r")(?=(" + "|".join(re.escape(n[len(n.split()[0]):]) for n in sorted(names, key=len, reverse=True)) + r")\b)", re.I)


def extract_properties(prompt: str) -> list[dict]:
    # In "red panda" the colour is part of the name, not an order to paint. Same length, so every quoted span still fits.
    prompt = coloured_names().sub(lambda m: " " * len(m[1]) if (m[1] + m[2]).lower() in whole_names() else m[1], prompt)
    text = prompt.lower()
    facts = []
    # "made of wet stone" states the material of the whole body; "a stone bridge" does not.
    for made in re.finditer(r"\b(?:made (?:entirely |out )?(?:of|from)|carved (?:from|out of)|built (?:of|from))\s+(?:[a-z]+\s+){0,2}?(" + "|".join(BODY_MATERIALS) + r")\b|\b(" + "|".join(BODY_MATERIALS) + r")\s+(?:creature|beast|monster|animal|being|golem|guardian|predator)\b", text):
        word = 1 if made.group(1) else 2
        facts.append({"target":"body","side":None,"axis":None,"index":None,"property":"material","value":BODY_MATERIALS[made.group(word)],"origin":"explicit",
                      "evidence":prompt[made.start():made.end()],"span":[made.start(),made.end()],"token_span":list(made.span(word)),"token":made.group(word),"status":"supported"})
    vocabularies = [("color",COLORS), ("material",MATERIALS), ("size",MAGNITUDES), ("length",LENGTHS),
                    ("width",WIDTHS), ("bulk",BUILDS), ("finish",{"matte":"matte","glossy":"gloss"}),
                    ("transparency",{"transparent":True,"translucent":True,"opaque":False})]
    for prop, values in vocabularies:
        tokens = re.compile(r"\b(?:" + "|".join(re.escape(s) for s in sorted(values,key=len,reverse=True)) + r")\b")
        for token in tokens.finditer(text):
            # Prevent the short token inside a longer, different-property phrase.
            if prop == "color" and token.group() in {"gold", "blue", "red", "brown"} and any(
                    text[max(0,token.start()-len(prefix)-1):token.start()] == prefix+" " for prefix in ("pale","deep","dark","ice")):
                continue
            if re.search(r"\b(?:not|no|without)\s*$", text[:token.start()]):
                continue
            start = max([0] + [m.end() for m in re.finditer(r"[,;]|\b(?:and|with)\b",text[:token.start()])])
            stop_match = re.search(r"[,;]|\b(?:and|with)\b", text[token.end():])
            end = token.end()+stop_match.start() if stop_match else len(text)
            after = PART.search(text,token.end(),end)
            before = list(PART.finditer(text,start,token.start()))
            part = None
            if after:
                gap = text[token.end():after.start()]
                # "white six-legged animal" is not a white-leg assertion.
                counted = re.search(r"\b(?:"+"|".join(WORDS[1:])+r"|\d+)[ -]*$",gap)
                if len(gap.split()) <= 4 and not counted:
                    part = after
            if before and before[-1].group(4) not in {"legged","winged","armed"} and re.fullmatch(r"\s*(?:(?:is|are|colored|coloured|looks?|of|in)\s+)*",text[before[-1].end():token.start()]):
                part = before[-1]
            target = address(part) if part else {"target":"unresolved","side":None,"axis":None,"index":None}
            if token.group() == "dark skin":
                target["target"] = "body"
            # Only direct base-description adjectives or an explicit body subject
            # can become body facts. A dangling modifier after 'with' cannot.
            if not part and start == 0 and re.match(r"[ -]+(?:\w+[ -]+){0,3}\w+",text[token.end():end]):
                target["target"] = "body"
            if re.search(r"\bgreat\s*$",text[:token.start()]) and prop=="color":
                target["target"] = "unresolved"  # Lexicalized names need semantic interpretation.
            actual_prop = prop
            if prop == "size" and target["target"] in {"leg","arm","tail","neck"}:
                actual_prop = "length"
            lo=min(token.start(),part.start()) if part else token.start()
            hi=max(token.end(),part.end()) if part else token.end()
            fact={**target,"property":actual_prop,"value":values[token.group()],"origin":"explicit",
                  "evidence":prompt[lo:hi],"span":[lo,hi],"token_span":list(token.span()),"token":token.group()}
            fact["status"] = "supported" if supported(fact) else "unresolved" if fact["target"]=="unresolved" else "unsupported"
            facts.append(fact)
    # Source-anatomy phrases are orthogonal to color/size/material facts and can
    # coexist on the same slot (e.g. `big red owl eyes`).
    facts.extend(extract_source_properties(prompt))
    facts.sort(key=lambda f: (f.get("span", [10**9])[0], f.get("property", "")))
    return facts



def unresolved_requests(prompt: str, facts: list[dict]) -> list[dict]:
    """Locate anatomical clauses that contain semantic wording not parsed literally.

    This only decides *where more semantic interpretation is relevant*.  It does
    not decide the property value.  Address specificity is preserved so a phrase
    about a left leg cannot unlock a generic all-leg value or the right leg.
    """
    text = prompt.lower()
    delimiters = list(re.finditer(r"[,;]|\b(?:and|with)\b", text))
    requests: list[dict] = []
    seen = set()
    for part in PART.finditer(text):
        a = address(part)
        if a["target"] in {None, "body"}:
            continue
        start = max([0] + [m.end() for m in delimiters if m.end() <= part.start()])
        end = min([len(text)] + [m.start() for m in delimiters if m.start() >= part.end()])
        chars = list(text[start:end])
        # Remove the anatomical noun itself and every exact property phrase that
        # overlaps this clause. Whatever meaningful wording remains is semantic
        # evidence for this address rather than a reason to ask every slot.
        lo, hi = part.start()-start, part.end()-start
        chars[lo:hi] = " " * (hi-lo)
        for fact in facts:
            flo, fhi = fact.get("span", [0, 0])
            if fhi <= start or flo >= end:
                continue
            x, y = max(flo, start)-start, min(fhi, end)-start
            chars[x:y] = " " * (y-x)
        residue = re.sub(r"[^a-z0-9]+", " ", "".join(chars)).strip()
        stop = {"a","an","the","is","are","was","were","has","have","having","that","which","of","to","in","on","for","its","his","her","their","colored","coloured"}
        words = [w for w in residue.split() if w not in stop]
        if not words:
            continue
        key = (a["target"], a.get("side"), a.get("axis"), a.get("index"), start, end)
        if key in seen:
            continue
        seen.add(key)
        requests.append({**a, "evidence": prompt[start:end].strip(), "span": [start, end]})
    return requests


def unresolved_targets(prompt: str, facts: list[dict]) -> set[str]:
    """Compatibility summary of :func:`unresolved_requests`."""
    return {item["target"] for item in unresolved_requests(prompt, facts)}


def local_semantic_evidence(prompt: str, facts: list[dict], binding: dict) -> str:
    """Return prompt evidence scoped to one anatomical address.

    This is physical state filtering, not an instruction asking Jev to ignore
    unrelated modifiers. Side/axis-specific genes get only matching local
    clauses when those clauses exist.
    """
    text = prompt.lower()
    delimiters = list(re.finditer(r"[,;]|\b(?:and|with)\b", text))
    chunks = []
    for part in PART.finditer(text):
        a = address(part)
        if a["target"] != binding.get("target"):
            continue
        for dim in ("side", "axis", "index"):
            wanted = binding.get(dim)
            if wanted is not None and a.get(dim) != wanted:
                break
        else:
            # A generic field should prefer generic wording. If there is no
            # generic mention we fall back below rather than borrowing a single
            # side's modifier as an all-region value.
            if all(binding.get(dim) is None for dim in ("side", "axis", "index")) and any(a.get(dim) is not None for dim in ("side", "axis", "index")):
                continue
            start = max([0] + [m.end() for m in delimiters if m.end() <= part.start()])
            end = min([len(text)] + [m.start() for m in delimiters if m.start() >= part.end()])
            chunk = prompt[start:end].strip(" ,;")
            if chunk and chunk not in chunks:
                chunks.append(chunk)
    if chunks:
        return " ; ".join(chunks)
    return semantic_evidence(prompt, facts, binding.get("target", "body"), binding.get("property"))


def field_address(field: str) -> dict | None:
    for target, contract in SLOTS.items():
        for prop, name in contract["fields"].items():
            if name == field:
                return {"target":target,"property":prop,"side":None,"axis":None,"index":None}
    match = re.fullmatch(r"(left|right|front|rear)_(\w+)_color",field)
    if match and match[2] in SLOTS:
        return {"target":match[2],"property":"color","side":match[1] if match[1] in {"left","right"} else None,
                "axis":match[1] if match[1] in {"front","rear"} else None,"index":None}
    return None


def semantic_evidence(prompt: str, facts: list[dict], target="body", prop=None) -> str:
    """Physical data isolation, not an instruction hoping the model ignores text."""
    chars = list(prompt)
    for fact in facts:
        if fact["target"] == target and (prop is None or fact["property"] == prop):
            continue
        lo,hi = fact["token_span"]
        chars[lo:hi] = " "*(hi-lo)
    return re.sub(r"\s+", " ", "".join(chars)).strip()


def resolved_address(fact: dict, genome: dict) -> dict:
    result = dict(fact)
    # In a four-legged vertebrate, colloquial arms address forelegs, not newly
    # invented appendages. Pedipalps/actual arms remain arms on other topologies.
    if fact["target"] in {"arm","hand"} and genome.get("body_plan")=="quadruped" and genome.get("arm_count") in {None,"none"}:
        result.update(target="leg" if fact["target"]=="arm" else "foot",axis="front")
        result["alias"] = fact["target"]
    return result


def attachment_questions(prompt, facts):
    """Ambiguous literal attachments are bounded semantic choices, not body fallbacks.

    These judgments are independent of routing and share its initial fan-out.
    At most 16 ambiguous tokens are investigated; the rest remain unapplied.
    """
    addresses = [address(m) for m in PART.finditer(prompt.lower())]
    questions = {}
    for index, fact in enumerate(facts):
        if fact["status"] != "unresolved" or len(questions) >= 16:
            continue
        candidates = {"unclear":"The modifier's anatomical target is not stated clearly"}
        for a in addresses:
            if a["target"] == "body" or not supported({**a,"property":fact["property"]}):
                continue
            key = ".".join(str(a[k]) for k in ("target","side","axis","index") if a[k] is not None)
            candidates[key] = f"The {key} anatomical slot only"
        if len(candidates)>1:
            questions[f"attachment_{index}"] = {"type":"choice",
                "instructions":f"In `description`, which anatomical slot does the literal {fact['property']} modifier `{fact['token']}` at character {fact['token_span'][0]} refer to?",
                "criteria":candidates}
    return questions


def bind_attachments(prompt, facts, answers, request_id):
    addresses = {".".join(str(a[k]) for k in ("target","side","axis","index") if a[k] is not None):a
                 for a in (address(m) for m in PART.finditer(prompt.lower())) if a["target"]!="body"}
    for key, answer in answers.items():
        if not key.startswith("attachment_"):
            continue
        fact=facts[int(key.split("_")[1])]
        choice=answer["choice"]
        fact["binding"]={"origin":"inferred","probabilities":answer["probabilities"],"selected":choice,"request_id":request_id}
        # ``unclear`` is the bounded abstention option. If Jev selects a concrete
        # slot, that typed Choice is the decision; do not invent a second hidden
        # probability threshold that can discard otherwise valid customization.
        if choice in addresses:
            fact.update(addresses[choice],status="supported")
    return facts


def validate_properties(facts):
    if not isinstance(facts,list) or len(facts)>256:
        raise ValueError("Scoped properties must be a list of at most 256 records")
    for fact in facts:
        if not isinstance(fact,dict) or fact.get("target") not in {*SLOTS,"unresolved"}:
            raise ValueError("Unknown anatomical property target")
        if fact.get("property") not in {p for s in SLOTS.values() for p in s["fields"]} | set(CONTRACT["inherit"]):
            raise ValueError("Unknown anatomical property")
        if fact.get("side") not in {None,"left","right"} or fact.get("axis") not in {None,"front","rear"}:
            raise ValueError("Invalid anatomical side/axis")
        if fact.get("index") is not None and (type(fact["index"]) is not int or not 0<=fact["index"]<12):
            raise ValueError("Anatomical index must be between 0 and 11")
        if fact.get("origin") not in {"explicit","inferred","creative","derived","manual"}:
            raise ValueError("Invalid property provenance")
        value = fact.get("value")
        if fact["property"] in {"size","length","width","bulk"}:
            if type(value) not in {int,float} or not 0 <= value <= 4:
                raise ValueError("Invalid anatomical magnitude")
        elif fact["property"] == "transparency":
            if type(value) is not bool:
                raise ValueError("Invalid transparency")
        elif not isinstance(value,str) or not re.fullmatch(r"\w{1,48}",value):
            raise ValueError("Invalid anatomical value")
    return facts
