"""A role is not another body. "Make her a pirate" keeps the body, the face, the hair and the voice and changes what tells the role:
clothes, things worn and held, perhaps hair or beard, the temper, the colour of the clothes, and the place when the role lives there.
Which of the two a sentence asks for, a role or another kind of being, is Jev's to say: in two wordings, in the first request. No role is
named here and no word of the request is looked up; what tells a role is chosen from the library.
"""
from __future__ import annotations

from . import library as shelf
from .hair import human_head, styles as hair_styles

NOT, OWN, TURNS = "not_mentioned", "own", "turns"
SLOTS = {"head": (("head",), "on its head"), "face": (("eyes", "lip"), "on its face"), "neck": (("neck",), "at its neck"),
         "back": (("back",), "on its back"), "waist": (("waist",), "at its waist"), "hand": (("hand",), "in its hand")}
MOST = 4                                     # as many new things as a role puts on at once
LIKELY = .5                                  # and only what Jev finds more likely than anything else at that place put together
STILL = .4                                   # below this, a thing of the old role comes off
SURE_HAIR = .6                               # hair and beard stay unless Jev is this sure the role has others


def choice(text: str, **options) -> dict: return {"type": "choice", "instructions": text, "criteria": options}


def first() -> dict:
    """Whether the words give the creature a part to play or make it somebody else. Both wordings have the same keys and are averaged."""
    return {TURNS: choice("Does `request` say that the creature should become something? If so, can the creature in `creature_now` be that as it is, or does it take the body of another living thing?",
                          **{NOT: "No: `request` does not say what it should become or be"},
                          role="It can be that as it is: a job, a rank, a title, a trade or a character in a story, such as a sailor, a nurse, a mayor or a villain",
                          kind="It takes another body: another animal or kind of being, or a man instead of a woman or the other way round"),
            f"{TURNS}_again": choice("A costume designer and a sculptor read `request`. Whose work is it to turn the creature in `creature_now` into what it asks for?",
                          kind="The sculptor's: it asks for another animal, another kind of being or the other sex, so the body itself is made anew",
                          role="The costume designer's: it asks for a calling, a position or a character, so the same one is dressed and equipped for it",
                          **{NOT: "Neither: `request` does not turn it into anybody"})}


def turns(answers: dict | None) -> str | None:
    """"role", "kind" or None, from both wordings."""
    both = [p for k in (TURNS, f"{TURNS}_again") if (p := ((answers or {}).get(k) or {}).get("probabilities"))]
    if not both: return None
    p = {k: sum(x.get(k, 0) for x in both) / len(both) for k in {k for x in both for k in x}}; best = max(p, key=p.get)
    return best if best != NOT else None


def role(answers: dict | None) -> bool: return turns(answers) == "role"


def can_hold(row: dict, ph: dict) -> bool:
    from .clothes import UPRIGHT, upright
    from .revise import SCULPTED, there
    return there(ph, "arms") or there(ph, "muzzle") if row["at"] == "hand" else upright(ph) or row["id"] == "backpack" and SCULPTED.get() and bool(ph["plan"]["heads"]) if row["at"] in UPRIGHT else bool(ph["plan"]["heads"])


def questions(ph: dict) -> dict:
    """What would tell the role on this creature, every list from the library. "Keep it" is always an answer."""
    lib = shelf.load(); ask = {}; have = {w["id"]: w for w in ph.get("worn") or []}
    lead = "`request` gives the creature in `creature_now` a role. It keeps its body and face."
    for slot, (at, where) in SLOTS.items():
        offered = {k: e["looks"] for k, e in lib["worn"].items() if e["at"] in at and e["at"] != "lip" and k not in have and can_hold(e, ph)}          # a moustache is a face, and a role keeps that
        if offered: ask[f"role_{slot}"] = choice(f"{lead} Which thing {where} would show people that role at once?", **{OWN: f"Nothing new {where}: people with this role are not known by such a thing"}, **offered)
    for k in have:
        ask[f"keeps_{k}"] = {"type": "noul", "instructions": f"{lead} It wears or holds this now: {lib['worn'][k]['looks'].lower()}. Would it still have it in the new role?",
                             "criteria": {"true": "Yes: it suits the new role as well as the old one", "false": "No: it belongs to what it was before and would mislead people"}}
    ask["role_clothes"] = choice(f"{lead} Which clothes would show people that role at once?", **{OWN: "The clothes it has on, or none, as now"}, **shelf.texts("garments"))
    ask["role_cloth"] = choice(f"{lead} Which colour do people expect the clothes of that role to have?", **{OWN: "No colour in particular"}, **shelf.texts("colours"))
    if human_head(ph):
        for which in ("hair", "beard"):
            ask[f"role_{which}"] = choice(f"{lead} Are people with that role known by a certain {which}?", **{OWN: f"No: it keeps the {which} it has"}, **({"none": f"Yes: by having no {which}"} if ph.get(which) else {}), **hair_styles(which))
    ask["role_temper"] = choice(f"{lead} Which temper do people expect of that role?", **{OWN: "It keeps its own temper"}, **shelf.texts("tempers"))
    places = {k: f"It has to be there: {t[0].lower()}{t[1:]}" for k, t in shelf.texts("habitats").items() if k != "studio"}
    if "water" in places: places["water"] = "It has to be deep under the water, at " + places["water"][len("It has to be there: "):] + ". Only for those who live and breathe down there, not for those who sail on it, fish in it or swim for a while"
    ask["role_place"] = choice(f"{lead} Does everybody with that role live or work in one of these places, so that it would look wrong anywhere else?", **{OWN: "No: people with that role are met in many places, or in none of these"}, **places)
    return ask


IDS = ("role_head", "role_face", "role_neck", "role_back", "role_waist", "role_hand", "role_clothes", "role_cloth", "role_hair", "role_beard", "role_temper", "role_place")
SHORT = {TURNS: "A role, or another kind of being?", "role_head": "What on its head shows the role?", "role_face": "What on its face?", "role_neck": "What at its neck?", "role_back": "What on its back?",
         "role_waist": "What at its waist?", "role_hand": "What in its hand?", "role_clothes": "Which clothes show the role?", "role_cloth": "In which colour?", "role_hair": "Other hair for the role?",
         "role_beard": "Another beard for the role?", "role_temper": "Which temper for the role?", "role_place": "Does the role live somewhere else?"}


def carry_out(j, site, become) -> None:
    """The role on the creature, after everything the words ask for outright, which counts more."""
    lib = j.lib; said = {c["id"].removeprefix(site.prefix) for c in site.changes}
    if TURNS in j.all:
        if j.pick(TURNS) == "role": j.did[TURNS] = ["A role: it keeps its body, its face and its hair, and is dressed for it."]
        elif j.pick(TURNS) == "kind": j.did[TURNS] = ["Another kind of being: its body changes."]
    chance = lambda id: (j.all.get(id) or {}).get(j.pick(id), 0)
    taken = {lib["worn"][w["id"]]["at"] for w in site.ph.get("worn") or [] for c in site.changes if (c.get("order") or {}).get("do") == "don" and c["order"].get("value") == w["id"]}
    worn = {w["id"] for w in site.ph.get("worn") or []}
    for id in [i for i in j.all if i.startswith("keeps_")]:          # the old role first: what goes makes room
        key = id.removeprefix("keeps_")
        if key not in worn: j.did[id] = ["Your words took care of that."]
        elif j.all[id].get("yes", 1) < STILL: site.do(id, [{"do": "don", "value": key, "on": False}], "jev")
        else: j.did[id] = ["It keeps it."]
    taken = {lib["worn"][w["id"]]["at"] for w in site.ph.get("worn") or [] for c in site.changes if (c.get("order") or {}).get("do") == "don" and c["order"].get("value") == w["id"]}
    wanted = []
    for id in sorted((id for id in IDS[:6] if id in j.all), key=lambda id: -chance(id)):
        if j.pick(id) in {None, OWN} or chance(id) <= LIKELY and id not in j.instead: j.did[id] = ["Nothing new there."]
        else: wanted.append(id)
    for i, id in enumerate(wanted):
        key = j.pick(id)
        if lib["worn"][key]["at"] in taken: j.did[id] = ["Your words put something there already."]
        elif i >= MOST: j.did[id] = [f"{MOST} new things tell it already."]
        elif not site.do(id, [{"do": "don", "value": key}], "jev"): j.did[id] = j.did.get(id) or ["This body cannot carry it."]
    if "role_clothes" in j.all:
        kind = j.pick("role_clothes")
        if kind in {None, OWN}: j.did["role_clothes"] = ["It keeps what it wears."]
        elif said & {"wears", "wears_kind", "speaks_clothes"} or (site.ph.get("clothes") or {}).get("kind") == kind: j.did["role_clothes"] = ["It is dressed like that already."]
        else: site.do("role_clothes", [{"do": "dress", "part": "clothes", "value": kind}], "jev")
    if "role_cloth" in j.all:
        colour = j.pick("role_cloth")
        if colour in {None, OWN} or "wears_colour" in said or not site.ph.get("clothes"): j.did["role_cloth"] = ["The colour stays."]
        else: site.do("role_cloth", [{**o, "part": "clothes"} for o in (lib["colours"].get(colour) or {}).get("build", [])], "jev")
    for which in ("hair", "beard"):
        id = f"role_{which}"
        if id not in j.all: continue
        style = j.pick(id)
        if style in {None, OWN} or which in said or chance(id) < SURE_HAIR and id not in j.instead or style == "none" and not site.ph.get(which): j.did[id] = [f"It keeps its {which}."]
        else: site.do(id, [{"do": which, "value": style}], "jev")
    if "role_temper" in j.all:
        if j.pick("role_temper") in {None, OWN} or "temper" in said: j.did["role_temper"] = ["It keeps its temper."]
        else: become(j, site, "role_temper", "temper", j.pick("role_temper"))
    if "role_place" in j.all:
        entry = lib["habitats"].get(j.pick("role_place"))
        if not entry or "place" in said: j.did["role_place"] = ["It stays where it is."]
        else: site.do("role_place", [{"do": "place", "value": entry["build"]["habitat"]}], "jev")
    site.changes.sort(key=lambda c: c["id"].removeprefix(site.prefix).startswith("keeps_"))          # what came off is told last
