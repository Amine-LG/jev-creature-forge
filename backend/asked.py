"""How many of each part a creature has, and one plain sentence for every number that could not be met."""
from __future__ import annotations

PLURAL = {"head": "heads", "tail": "tails", "hump": "humps", "beak": "beaks", "trunk": "trunks", "muzzle": "mouths", "neck": "necks", "shell": "shells"}
MOST = {"legs": 12, "arms": 6, "eyes": 11, "wings": 6, "head": 3, "tail": 9, "horns": 2, "ears": 2, "tusks": 2, "hump": 2, "beak": 1, "trunk": 1, "muzzle": 1, "neck": 1, "shell": 1}
PAIRED = {"legs", "arms", "wings", "horns", "ears", "tusks"}
NAMES = dict(enumerate("zero one two three four five six seven eight nine ten eleven twelve".split()))


def word(n: int) -> str: return "no" if n == 0 else NAMES.get(n, str(n))


def many(part: str, n: int) -> str:
    text = PLURAL.get(part, part); return text if n != 1 else {"head": "head", "tail": "tail"}.get(part, text.removesuffix("s"))


def have(ph: dict, part: str) -> int:
    """How many of this part the creature really has."""
    from . import machines
    from .revise import person, there
    plan, parts = ph["plan"], ph["parts"]; ring = (plan.get("ring") or {}).get("count", 0)
    if "machine" in plan:
        now = plan["machine"]
        if part == "horns": return 2 if now.get("antlers") or now.get("horned") else 1 if now.get("spire") else now.get("wires", 1) if now.get("antenna") else 0
        if part == "ears": return 2 if any(now.get(k) for k in ("round_ears", "sails", "floppy", "phones", "tall_ears")) else 0
        return {"eyes": plan["eyes"]["count"], "head": 1, "legs": machines.legs(ph), "arms": 2, "wings": machines.wings(ph), "tusks": 2 * int(there(ph, part))}.get(part, int(there(ph, part)))
    if part == "eyes": return plan["eyes"]["count"]
    if part == "head": return len(plan["heads"])
    if part == "tail": return (1 if there(ph, "tail") else 0) + len(plan.get("tails") or [])
    if part == "legs": return ring or 2 * sum(l["role"] == "leg" for l in plan["limbs"])
    if part == "arms": return ring or 2 * sum(l["role"] == "arm" and l["part"] != "flipper" for l in plan["limbs"]) + (2 if "bust_" in (person(plan) or {"part": ""})["part"] else 0)
    if part == "wings": return 2 * parts["wings"].get("pairs", 1) if parts.get("wings") else 2 if plan["trunk"]["part"] == "trunk_owl" else 0
    if part == "horns": return 0 if not parts.get("horns") else 8 if parts["horns"]["kind"] == "crown" else parts["horns"].get("count", 2)
    if part == "tusks": return 0 if not there(ph, part) else 1 if (parts.get("tusks") or {}).get("kind") == "narwhal" else 2
    if part == "hump": return (parts["shell"].get("count") or 1) if (parts.get("shell") or {}).get("kind") == "hump" else 0
    if part == "ears": return 2 if there(ph, "ears") or (plan["heads"] or [{}])[0].get("part") in {"head_human", "head_woman"} else 0
    return 1 if there(ph, part) else 0


def number_notes(wanted: dict[str, int], ph: dict, only: str | None = None) -> list[str]:
    """One sentence for every number that could not be met."""
    out = []
    for part, n in wanted.items():
        got = have(ph, part)
        if part == "horns" and n and got and (ph["parts"].get("horns") or {}).get("kind") == "crown" and only in {None, part}: out.append(f"{word(n).capitalize()} {many(part, n)} {'does' if n == 1 else 'do'} not fit here, so it has a crown of small spikes."); continue
        if got == n or only not in {None, part}: continue
        if part == "head" and n == 0 and ph["plan"]["heads"]: out.append("It needs a head to be a creature."); continue
        if n == 0: out.append(f"I could not take away its {many(part, got)}."); continue
        if n > MOST[part] and got < MOST[part] and got: out.append(f"This body carries no more than {word(got)} {many(part, got)}, so it has {word(got)}.")
        elif n > MOST[part] and got: out.append(f"{word(MOST[part]).capitalize()} {many(part, MOST[part])} {'is' if MOST[part] == 1 else 'are'} the most that fit{'s' if MOST[part] == 1 else ''}, so it has {word(got)}.")
        elif n % 2 and part in PAIRED and got: out.append(f"{many(part, 2).capitalize()} come in pairs here, so it has {word(got)}.")
        else: out.append(f"I could not give this body {word(n)} {many(part, n)}, so it has {word(got) if got else 'none'}.")
    return out
