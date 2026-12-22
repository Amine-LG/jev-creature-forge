"""What makes an animal unmistakable, as parts any creature can wear: a trunk, tusks, a shell, a hump, a horn on the nose.

The record of such a part lives in `parts` (kind, size, colour, material), as it does for horns; `mirror` copies what the body
builder needs into the plan. A part belongs to the head or the back that carries it, so it comes along with that owner. In a cross
every animal has to be recognised: when none of its own marks shows, the most likely one, by Jev's odds for that place, is added."""
from __future__ import annotations

import re

from . import revise as R
from .crosses import HUMAN, SPECIAL, extras, family
from .schemes import TRUNKED
from .revise import OWN, RHINO, Cannot, a, called, dress, need, there
from .species import library

ELEPHANTS = tuple(sorted(TRUNKED))
TURTLES = ("green_sea_turtle", "galapagos_tortoise", "common_box_turtle")
NOSES = {**dict.fromkeys(ELEPHANTS, "trunk"), "giant_anteater": "snout", "aardvark": "snout", "malayan_tapir": "snout", "mallard": "bill", "platypus": "bill"}
TUSKS = {**dict.fromkeys(ELEPHANTS, "elephant"), "walrus": "walrus", "wild_boar": "boar", "warthog": "boar", "narwhal": "narwhal"}
BACKS = {**dict.fromkeys(TURTLES, "shell"), "nine_banded_armadillo": "shell", "dromedary": "hump", "bactrian_camel": "hump", "european_hedgehog": "quills", "crested_porcupine": "quills", "stegosaurus": "plates"}
HUMPS = {"bactrian_camel": 2}
WORDS = {"trunk": "a trunk", "snout": "a long snout", "bill": "a flat bill", "shell": "a shell", "snail": "a spiral shell", "hump": "a hump", "quills": "quills", "plates": "plates"}
IVORY, HORN = "e6dabd", "7a6a4c"
CARRIES = {"trunk": "owner_head", "tusks": "owner_head", "ears": "owner_head", "head": "owner_head", "horns": "owner_extras", "wings": "owner_extras", "neck": "owner_torso", "shell": "owner_torso", "mane": "owner_torso", "tail": "owner_tail", "legs": "owner_hind_limbs", "arms": "owner_front_limbs", "coat": "owner_skin"}
WORN = ("trunk", "tusks", "ears", "horns", "wings", "neck", "shell", "tail", "mane")                 # marks that can be put on another body
LONG = {"ears": ("ear_length", 1.5), "neck": ("neck_length", 1.5), "tail": ("tail_length", 1.2)}


def elephant(ph: dict) -> bool: return ph["plan"]["heads"][0]["part"] == "head_elephant"


def marks(source: str) -> tuple[str, ...]:
    """What people know this animal by, most telling first."""
    if source == HUMAN: return ("head", "legs", "arms")
    if source in SPECIAL: return SPECIAL[source]
    axes, kind = library()[source]["axes"], family(source); out = [part for part, (key, least) in LONG.items() if isinstance(axes.get(key), (int, float)) and axes[key] >= least]
    if extras(source): out.append(extras(source))
    if kind == "equine" or library()[source]["coat"].get("pattern") == "mane": out.append("mane")
    if library()[source]["coat"].get("pattern"): out.append("coat")
    return tuple(out + {"arachnid": ["legs"], "cephalopod": ["legs"], "crustacean": ["arms"], "ape": ["head"], "tailed_primate": ["head", "tail"], "serpent": ["head", "coat"], "insect": ["head"]}.get(kind, ["head"]))


# --- the orders ----------------------------------------------------------------------------------------------------

def put(part: str, lenders: dict, plain: str, colour: str | None):
    def do(ph: dict, o: dict) -> tuple[str, str | None]:
        source, parts, plan = o.get("from"), ph["parts"], ph["plan"]; h = plan["heads"][0]; own = part in OWN and elephant(ph)
        if o.get("on") is False:
            need(ph, part, "remove")
            if part == "shell" and plan["trunk"]["part"] == "trunk_turtle": raise Cannot("It is built into its shell, so the shell has to stay.")
            gone = parts.pop(part, None); ph["why"].pop(part, None)
            if own: plan[OWN[part]] = 0
            return f"No {named(part, gone['kind'] if gone else OWN_KIND[part], bare=True)}", None
        if source and source not in lenders: raise Cannot(f"{a(called(source)).capitalize()} has no {part} to lend.")
        kind = lenders.get(source) or o.get("kind") or plain; old = parts.get(part); name = named(part, kind)
        if own:
            if plan.get(OWN[part]) != 0: raise Cannot(f"It already has {name if kind in {'trunk', 'elephant'} or part == 'tusks' else 'a trunk'}.")
            plan.pop(OWN[part]); ph["why"][part] = []; return name.capitalize(), None
        if old and old["kind"] == kind and not source and int(o.get("n") or old.get("count") or 1) == (old.get("count") or 1): raise Cannot(f"It already has {name}.")
        trunk = plan["trunk"]["part"]
        if part != "shell" and h["part"] == "head_arachnid": raise Cannot(f"A spider's face has no room for {name}.")
        if part == "shell" and trunk == "trunk_turtle": raise Cannot("It already lives in a shell, and that fills its whole back.")
        if part == "shell" and trunk in {"trunk_owl", "trunk_penguin"}: raise Cannot(f"The back of this bird cannot carry {name} yet.")
        if part == "shell" and kind == "hump" and R.person(plan) and not plan.get("rise"): raise Cannot("An upright back cannot carry a hump yet." if R.person(plan).get("beast") else "A person's back cannot carry a hump yet.")
        if part == "trunk" and h.get("beak"): h.pop("beak"); parts.pop("beak", None); ph["why"].pop("beak", None)
        row = {"kind": kind, "scale": old["scale"] if old else 1.0}
        if kind == "hump" and (o.get("n") or source in HUMPS): row["count"] = int(o.get("n") or HUMPS[source])
        if colour and kind != "hump":                                 # a trunk and a hump are skin and wear the coat around them; ivory and shell have a colour of their own
            from .phenotype import coat_of, linear
            main = coat_of(source)["saddle"]["main"] if source and part == "shell" else linear(colour); row.update(main=[round(x, 5) for x in main], tip=[round(x * (.9 if part == "tusks" else .5), 5) for x in main], gloss=.4)
        parts[part] = dress(ph, row); ph["why"][part] = []
        return (name.capitalize() if part != "shell" or row.get("count") != 2 else "Two humps") + (f" of {a(called(source))}" if source and kind != "narwhal" else ""), None
    return do


def named(part: str, kind: str, bare: bool = False) -> str:
    text = "the long tusk of a narwhal" if kind == "narwhal" else "tusks" if part == "tusks" else WORDS.get(kind, kind); return text.removeprefix("a ") if bare else text


def mirror(ph: dict) -> None:
    """Copies kind and size of these parts into the plan, the only thing the body builder reads."""
    plan, parts = ph["plan"], ph["parts"]
    for part, key in OWN.items():
        row = parts.get(part)
        if row and (not elephant(ph) or row["scale"] != 1): plan[key] = {"kind": row["kind"], "scale": row["scale"]}
        elif plan.get(key) != 0 or not elephant(ph): plan.pop(key, None)
    others = [b for b in plan.get("back") or [] if b["kind"] not in WORDS]; row = parts.get("shell")
    if row: plan["back"] = [*others, {k: row[k] for k in ("kind", "scale", "count") if k in row}]
    elif len(others) != len(plan.get("back") or []): plan["back"] = others


R.DO.update(trunk=put("trunk", NOSES, "trunk", None), tusks=put("tusks", TUSKS, "boar", IVORY), shell=put("shell", BACKS, "shell", HORN))


# --- who brings what -----------------------------------------------------------------------------------------------

def wear_marks(ph: dict, head: str | None, back: str | None) -> None:
    """The marks that belong to the head and to the back of these animals, put on."""
    for part, source, table in (("trunk", head, NOSES), ("tusks", head, TUSKS), ("shell", back, BACKS)):
        if source not in table or there(ph, part): continue
        try: text, _ = R.DO[part](ph, {"do": part, "from": source}); ph["why"].setdefault(part, []).append({"text": text, "kind": "code", "gene": None})
        except Cannot: pass
    if head in RHINO and not ph["parts"].get("horns"): R.DO["horns"](ph, {"do": "horns", "from": head}); ph["why"].setdefault("horns", []).append({"text": "Two horns on the nose, the front one long", "kind": "code", "gene": None})


def born(ph: dict, genome: dict, answers) -> None:
    """An elephant's head has a trunk, a camel's back has a hump, whoever wears that head or that back."""
    known = lambda key: genome.get(key) if genome.get(key) in library() else None
    if answers["concept_type"] == "hybrid": head, back = answers["owner_head"], answers["owner_torso"]
    else: head, back = (known("head_like") or known("species_like")), known("species_like")
    if answers["concept_type"] != "invented": wear_marks(ph, head, back)
    if answers.said("has_tusks") and answers["has_tusks"] and not there(ph, "tusks"):
        try: R.DO["tusks"](ph, {"do": "tusks"}); ph["why"]["tusks"] = [{"text": "Tusks", "kind": "words", "gene": "has_tusks"}]
        except Cannot: pass


def showing(ph: dict, source: str, part: str, answers) -> bool:
    """Whether this mark of this animal can be seen on the creature."""
    for name, table in (("trunk", NOSES), ("tusks", TUSKS), ("shell", BACKS)):
        if part == name: return there(ph, name) and (ph["parts"].get(name) or {"kind": OWN_KIND.get(name)})["kind"] == table.get(source)
    if part == "horns" and source in RHINO: return (ph["parts"].get("horns") or {}).get("kind") == "rhino"
    if part == "horns": return answers["owner_extras"] == source or answers["owner_head"] == source and bool(ph["parts"].get("horns"))
    return answers[CARRIES[part]] == source


OWN_KIND = {"trunk": "trunk", "tusks": "elephant"}


def both_show(ph: dict, genome: dict, decisions: list[dict] | None, answers) -> None:
    """In a cross, every animal shows at least one of its marks."""
    sources = genome.get("sources") or []
    if answers["concept_type"] != "hybrid" or len(sources) < 2: return
    said = {d["gene"]: d for d in decisions or [] if d.get("gene") in CARRIES.values()}; asked_for = {d.get("value") for d in said.values() if d.get("origin") == "explicit"} | {o.get("from") for o in genome.get("said") or []}
    for source in sources:
        if source == HUMAN or source not in library() or source in asked_for: continue                 # the words already say what this animal gives
        mine = marks(source)
        if any(showing(ph, source, p, answers) for p in mine): continue
        odds = lambda p: ((said.get(CARRIES[p]) or {}).get("probabilities") or {}).get(source, 0)
        for part in sorted((p for p in mine if p in WORN), key=lambda p: (-round(odds(p), 2), mine.index(p))) + [p for p in ("ears", "tail") if p not in mine and answers[CARRIES[p]] != source]:      # an animal without a mark of its own still lends its ears or its tail
            try: text, _ = R.DO[part](ph, {"do": part, "from": source})
            except Cannot: continue
            ph["why"].setdefault(part, []).append({"text": f"{text}, so that both animals show", "kind": "code", "gene": None}); break


# --- the words -----------------------------------------------------------------------------------------------------

SAYS = {"trunk": r"(?<!tree )(?<!tree-)trunks?(?! of (?:a|an|the|old) \w*(?:tree|oak|wood|willow|pine|birch))|proboscis|(?:very |really )?long snouts?", "tusks": r"tusks?|tusked", "shell": r"shells?|carapaces?|humps?|humped|quills?|spines|back plates", "bill": r"(?:duck |flat )?bills?|duckbill"}
LOAN = {"trunk": r"trunk|nose|snout|proboscis|muzzle", "tusks": r"tusks?|horns?|tooth|teeth", "shell": r"shell|carapace|humps?|quills?|spines?|back|plates?", "bill": r"bill|beak|nose|snout|mouth"}
GIVE = r"\b(?:give|gives?|add|grow|grows|put|want|needs?|with|have|has|get|gets|wear|wears|replace|swap|change|turn|carry|carries|carrying|like)\b"
TAKE = r"\b(?:remove|without|no|take|lose|loses|cut|get rid|delete|drop|off|minus)\b"
BORROWED = {"ears": r"\bears?\b", "neck": r"\bneck\b", "mane": r"\bmane\b", "eyes": r"\beyes?\b", "beak": r"\b(?:beak|bill)\b", "muzzle": r"\b(?:muzzle|snout|nose|mouth)\b"}      # details any animal can lend, in its own shape and colours


def loan(source: str, given: str) -> dict | None:
    """The order for a special part these words borrow from this animal: "the nose of an elephant", "a narwhal's horn"."""
    for part, table in (("trunk", NOSES), ("tusks", TUSKS), ("shell", BACKS)):
        if source not in table: continue
        if re.search(rf"\b(?:{LOAN['bill' if table[source] == 'bill' else part]})\b", given.lower()) and (part != "tusks" or table[source] == "narwhal" or "tusk" in given.lower()): return {"do": part, "from": source}
    return None


def kinds(text: str) -> dict[str, dict]:
    """Special parts the words name without saying whose: "a wolf with a trunk", "a pig with two humps"."""
    out = {}
    for part, words in SAYS.items():
        if not (m := re.search(rf"\b(?:{words})\b", text)): continue
        word = m[0]; place = "trunk" if part == "bill" else part
        kind = "bill" if part == "bill" else "snout" if "snout" in word else "hump" if "hump" in word else "quills" if re.search("quill|spines", word) else "plates" if "plate" in word else "snail" if part == "shell" and re.search(r"\b(?:snail|spiral)", text) else {"trunk": "trunk", "tusks": "boar", "shell": "shell"}[part]
        out.setdefault(place, {"do": place, "kind": kind})
    return out


def details(rows: list[dict], prompt: str) -> tuple[list[dict], list[dict]]:
    """Orders for the small parts the first sentence borrows or names. A narwhal that lends its horn lends nothing else."""
    out, orders = [], []; text = prompt.lower(); rest = text
    for r in rows:
        r = {**r, "owns": list(r["owns"])}; out.append(r)
        if not r["accepted"] or not r["given"]: continue
        rest = rest.replace(r["given"].lower(), " @ "); special = loan(r["id"], r["given"]) if r["id"] in library() else None
        if special:
            orders.append(special)
            if special["do"] == "tusks" and "owner_extras" in r["owns"]: r["owns"].remove("owner_extras"); r["accepted"] = bool(r["owns"])
            continue
        orders += [{"do": "beak" if part == "muzzle" and family(r["id"]) in {"avian", "ratite", "penguin"} else part, "from": r["id"]} for part, words in BORROWED.items() if r["id"] in library() and re.search(words, r["given"].lower())]
    has = re.search(r"\b(?:with|has|have|having|grows?|and|plus|wears|wearing|carries|carrying)\b", rest)                                # a trunk may be a tree's or a traveller's; nobody owns a shell but an animal
    orders += [{**o, **({"n": 2} if o.get("kind") == "hump" and re.search(r"\b(?:two|2|double)[ -](?:\w+ )?hump", rest) else {})} for part, o in kinds(rest).items() if (has or part != "trunk") and part not in {x["do"] for x in orders} and not re.search(rf"\b(?:no|without|without an?|without any) (?:\w+ )?(?:{SAYS[part]})\b", rest)]
    return out, orders


def asked(instruction: str, owned: dict, now: dict) -> dict[str, dict]:
    """What a later sentence says about these parts in so many words. `owned` tells whose part it is."""
    from .crosses import mentions
    text = instruction.lower(); out = {}; found = mentions(instruction)
    for f in found:
        if f["given"] and (o := loan(f["id"], f["given"])): out[o["do"]] = o
    if out: return out
    for part, o in kinds(text).items():
        if re.search(TAKE, text): out[part] = {"do": part, "on": False}
        elif re.search(GIVE, text) and (not now(part) or (n := re.search(r"\b(one|two|1|2)[ -](?:\w+ )?hump", text))):
            out[part] = {**o, **({"n": 1 if n[1] in {"one", "1"} else 2} if (n := re.search(r"\b(one|two|1|2)[ -](?:\w+ )?hump", text)) and o["kind"] == "hump" else {})}
    return out


ALIAS = {"trunk": ("muzzle", "beak", "body", "head"), "tusks": ("horns", "muzzle", "head"), "shell": ("coat", "back", "body")}      # what a part is easily taken for
