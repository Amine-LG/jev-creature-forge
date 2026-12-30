"""Animals with a finely sculpted body of their own. Read by bodyplan.py, after the plan is laid out.

Each row of library/measures/figures.json (land animals), figures_sea.json (birds, water, small life) and figures_people.json describes one animal: its parts, how it carries them (pitch, neck), how large each part is on a foreign body (lent), how tall it stands in metres and how fine its scales are.
A breed may share the sculpture of its kind and say where it differs: size of the head, axes (muzzle, cheeks, ears), long and wide or thick of body, legs and tail. young: the same words for its little ones; without them YOUNG is used.
Every region goes to its owner: the lion's head on a horse is the fine lion's head. What the words changed (longer legs, a bigger head) is kept."""
from __future__ import annotations

from .bodies_land import owners
from .species import measures

FIGURES = {**measures("figures"), **measures("figures_sea"), **measures("figures_people")}; HEADS = {row["head"]["part"]: row["head"].get("lent", 1.0) for row in FIGURES.values() if row.get("head")}
HOME = {(row["head"]["part"], row["body"]["part"]) for row in FIGURES.values() if row.get("head") and row.get("body")}          # a head on its own body is not a borrowed one


# Little ones of any animal with fur: a great head with a short face and large eyes, a short round body on short thick legs, a short tail.
YOUNG = {"head": {"size": 1.26, "axes": {"muzzle_length": -.30}, "eyes": 1.18}, "body": {"long": .80, "wide": 1.04}, "legs": {"long": .74, "thick": 1.12}, "tail": {"long": .55, "thick": 1.0}}


# High draws no hair shorter than .0035: a brow or a foot just under it stood bald beside a furry cheek, and a back just at it broke up into flakes.
CLOTHED = {"dress", "don", "wear", "thing", "legs", "arms", "body", "shape", "form"}
SHORTEST = ("forehead", "browspot", "cheek", "bridge", "muzzle", "chin", "leg_lower", "leg_upper", "paw", "ear_out", "throat", "ruff", "nape", "belly", "saddle", "flank", "tail", "tail_tip")


def on_head(o: dict) -> bool:
    """A crown, glasses or a scarf: an ape needs no hands and no upright back for them."""
    from .library import load
    return o.get("do") == "don" and (load()["worn"].get(o.get("value")) or {}).get("at") in {"head", "eyes", "lip", "neck"}


def dress(coat: dict, how: dict | None) -> None:
    """The coat as this animal wears it. length: how long the hair of a region is, next to the usual. like: a region that takes its colour from another one, lighter or darker, so it follows whatever colour was asked for. bare: naked skin with a colour of its own, as on a nose."""
    if not how: return
    for region, (other, light) in how.get("like", {}).items(): coat[region].update({k: [min(.9, x * light) for x in coat[other][k]] for k in ("main", "tip", "root")})
    for region, colour in how.get("bare", {}).items(): coat[region].update(main=list(colour), tip=list(colour), root=[x * .6 for x in colour])
    for region, much in how.get("wet", {}).items(): coat[region]["wet"] = much
    for region, k in how.get("length", {}).items(): coat[region]["length"] *= k
    for region in SHORTEST: coat[region]["length"] = max(coat[region]["length"], .0046) if coat[region]["length"] > .001 else coat[region]["length"]


def shape(plan: dict, a, state: dict) -> None:
    if not a["sculpted"]: return          # a creature from before these sculptures keeps the body it was saved with
    if plan.get("ring") or plan.get("rise") or a["concept_type"] in {"invented", "described"}: return
    who = owners(a); kin = {k: FIGURES.get(v) or {} for k, v in who.items()}; body, own = kin["torso"], who["torso"]; home = lambda k: bool(body) and who[k] == own
    if not any(kin.values()): return
    def own_way(row, region, key, plain=1.0): little = {**YOUNG, **row.get("young", {})} if a["life_stage"] == "young" and row.get("dress") else {}; return row[region].get(key, plain) * little.get(region, {}).get(key, plain)
    def say(region, row, owner):
        if text := row.get("words", {}).get(region): a.why[region] = []; a.because(region, text, "species_like" if who[owner] == a["species_like"] else f"owner_{owner}")
    upright = bool(plan["trunk"].get("beast"))          # an animal that stands on two legs has a chest and arms already; it only gets its own legs, tail, head and coat
    if upright and body.get("knuckles") and home("hind_limbs") and home("front_limbs") and not any(a.said(k) for k in ("leg_count", "arm_count", "stance", "body_plan", "body_scheme")) and not {o.get("do") for o in a.g.get("built") or [] if not on_head(o)} & CLOTHED:
        upright = False; plan["trunk"].pop("beast"); [h.update(size=round(h.get("size", 1.0) * .62, 3)) for h in plan["heads"] if not home("head")]; [plan.pop(k, None) for k in ("figure", "face")]; plan["limbs"] = [{"at": at, "role": "leg", "spread": 1.0} for at in (1.0, 0.0)]          # a great ape walks on its knuckles; it stands up like a person only to wear, hold or do something, or when the words say so
    if upright and body.get("knuckles") and home("front_limbs"):          # standing up it keeps the breadth and the long heavy arms of an ape
        T = plan["trunk"]; T.update(width=round(T.get("width", 1.0) * 1.32, 3), depth=round(T.get("depth", 1.0) * 1.25, 3)); T["arms"].update(thick=round(T["arms"].get("thick", 1.0) * 1.4, 3), length=round(T["arms"].get("length", 1.0) * 1.22, 3)) if T.get("arms") else None
        if T.get("neck") and not a.said("neck_length"): T["neck"]["length"] = round(T["neck"].get("length", 1.0) * .5, 3)          # its head sits between its shoulders
    if body.get("body") and upright: state.update({k: body.get(k) for k in ("pattern", "marks", "dress")})
    elif body.get("body"):
        T, wide = body["body"], max(.75, min(1.45, a.factor("bulk") * a.factor("torso_width") ** .5)) * own_way(body, "body", "wide"); keep = {k: v for k, v in plan["trunk"].items() if k == "owner"}
        plan["trunk"] = {"part": T["part"], **{k: T[k] for k in ("humped", "bears", "grain") if T.get(k)}, "length": round(a.factor("torso_length") * own_way(body, "body", "long"), 3), "width": round(wide, 3), "depth": round((wide / own_way(body, "body", "wide")) ** .6 * T.get("deep", 1.0), 3), "chest": T.get("chest", 1.0), "hips": 1.0, "arch": 0.0, "pitch": T.get("pitch", 0.0), "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": T.get("neck", 0.0), **({"own": True} if T.get("own") else {})}, **keep}
        if (fat := wide / own_way(body, "body", "wide")) > 1.12: plan["trunk"]["belly"] = round(1 + .85 * (fat - 1), 3)          # as in phenotype.py: weight that came with the animal itself
        if body.get("ridged") and a["defence"] != "armour": plan["back"] = [b for b in plan["back"] if b["kind"] != "plate"]          # the sculpture has its own ridges: none are planted on top of them
        if "fins" in body and plan.get("fins"): plan["fins"] = [dict(f) for f in body["fins"]]          # and its own fins
        if body.get("tufts"): plan["tufts"] = body["tufts"]          # how many loose tufts short fur gets where the processor draws them, next to the usual
        say("body", body, "torso"); state["scales"] = body.get("scales"); state |= {"hide": body["hide"]} if body.get("hide") else {}; state["tall"] = body.get("tall"); state["pattern"] = body.get("pattern"); state["marks"] = body.get("marks"); state["dress"] = body.get("dress")
    if body.get("crown") and home("head") and body.get("body") and not upright: [h.update(size=round((h.get("size") or 1.0) * body["crown"], 3)) for h in plan["heads"][:1]]          # a head from before, next to the new body
    if (row := kin["head"].get("head")) and plan["heads"]:
        little = a["life_stage"] == "young" and bool(kin["head"].get("dress"))
        for h in plan["heads"][:1]:
            axes = {k: round(a.factor(k) - 1 + extra, 3) for k in ("muzzle_length", "muzzle_width", "cheek_width", "ear_length", "ear_width") if (extra := row.get("axes", {}).get(k, 0.0) + (YOUNG["head"]["axes"].get(k, 0.0) if little else 0.0)) or k.startswith("muzzle") and a.factor(k) != 1}; size = a.factor("head_ratio") * own_way(kin["head"], "head", "size") * (1.0 if home("head") and not (upright and kin["head"].get("knuckles")) else row.get("lent", 1.0)); h.update(part=row["part"], axes=axes, size=round(size, 3)); h.pop("beak", None); h.pop("ears", None); h.update(ears=dict(row["ears"])) if row.get("ears") and not a.said("ear_scale") and not a.said("has_ears") else None; h.update(acts=True) if row.get("acts") else None; h.update(fringe=row["fringe"]) if row.get("fringe") else None
            if home("head") and row.get("pitch"): h["pitch"] = row["pitch"]
        state["iris"] = kin["head"].get("iris"); state["whiskers"] = float(row.get("whiskers") or 0) or None; eye = a.factor("eye_scale") * own_way(kin["head"], "head", "eyes"); plan["eyes"] = {**plan["eyes"], "size": round(eye if a.said("eye_scale") else max(.8, min(1.35, eye)), 3), "disc": 0.0, "forward": 0.0}; say("head", kin["head"], "head")
    if body.get("arms") and body.get("legs") and not upright and home("hind_limbs") and home("front_limbs") and not a.said("leg_count") and not a.said("arm_count"):          # a kangaroo or a T. rex has two legs and two arms, however its limbs were counted
        plan["limbs"] = [l for l in plan["limbs"] if l["role"] == "leg" and l["at"] <= .5][:1] + ([l for l in plan["limbs"] if l["role"] == "arm"][:1] or [{"at": 1.0, "role": "arm"}])
    for role, owner in (("leg", "hind_limbs"), ("arm", "front_limbs")):
        row = kin[owner].get("legs" if role == "leg" else "arms")
        if not row: continue
        mine = [l for l in plan["limbs"] if l["role"] == role]
        if upright and role == "leg" and body.get("knuckles"): continue          # its own legs are carved bent
        if upright and role == "leg":
            for l in mine: l["part"] = row["hind"]
            continue
        much = a.factor("leg_length" if role == "leg" else "arm_length") * (1.0 if home(owner) else row.get("lent", 1.0)) * own_way(kin[owner], "legs" if role == "leg" else "arms", "long"); thick = (1.0 if home(owner) else row.get("lent", 1.0) ** .6) * own_way(kin[owner], "legs" if role == "leg" else "arms", "thick")
        for l in mine:
            part = row.get("part") or (row.get("fore") or row["hind"] if l["at"] > .5 else row["hind"]); l.update(part=part, length=round(much, 3), thick=round(thick, 3), foot=1.0); [l.pop(k, None) for k in ("splay", "round") if home(owner)]; l.update(spread=round(l.get("spread", 1.0) * row["spread"], 3)) if row.get("spread") and home(owner) and role == "leg" and l["at"] > .5 else None
            if role == "leg" and row.get("hop") and home(owner): l.pop("hop", None); l["bounds"] = True          # it moves in leaps; its sculpture already sits or stands as such an animal does
            if role == "arm": l.update(swing=row.get("swing", 0.0), spread=1.0)
        if mine: say("legs" if role == "leg" else "arms", kin[owner], owner)
    if "tail" in body and not body["tail"] and not a.said("tail_style"): plan["tail"] = None          # a great ape has none
    if (row := body.get("tail")) and plan.get("tail") and not a.said("tail_style"): plan["tail"] = {"part": row["part"], "length": round(a.factor("tail_length") * own_way(body, "tail", "long"), 3), "thick": round(own_way(body, "tail", "thick"), 3), "lift": plan["tail"].get("lift", 0.0) if upright else row.get("lift", 0.0)}; say("tail", body, "torso")


def pupil(size: list, row: dict) -> list:
    """Fear and wonder open the black of the eye wide, anger closes it to a line, as in every cat and bird."""
    wide = row["eyes"].get("open", 1.0); k = max(0.0, min(1.0, (wide - 1.1) / .35)); angry = row["brow"].get("tilt", 0) > .5
    return [round(size[0] + (.44 - size[0]) * k * .8 if size[0] < .44 else size[0], 3) if k else round(size[0] * (.75 if angry else 1), 3), size[1]]


def act(plan: dict, row: dict) -> None:
    """A head that can move its whole face shows a feeling with it: the jaw, the corners of the mouth, the upper lip, the ears, and the skin over the eyes. Nothing is drawn on."""
    M, B, head = row["mouth"], row["brow"], plan["heads"][0]; curve, gap = M.get("curve", 0.0), M.get("open", 0.0); bared = M.get("teeth") == 2
    face = {"jaw": min(1.0, gap * 1.7) if curve <= .3 else min(.5, gap * .6), "smile": max(0.0, curve) * 1.3, "sulk": max(0.0, -curve) * (.3 if bared else 1.1), "snarl": .9 if bared and curve < 0 else .3 if bared else 0.0}
    head["axes"] = {**{k: v for k, v in (head.get("axes") or {}).items() if k not in face}, **{k: round(v, 3) for k, v in face.items() if v > .01}}; head["fold"] = row.get("ears", 0.0)
    tilt = B.get("tilt", 0.0); plan["eyes"].update(brow=round(max(0.0, .10 + .60 * abs(tilt) - .3 * max(0.0, B.get("lift", 0.0))), 3), frown=round(tilt * .8, 3))
    if plan["eyes"].get("pop", 1) > 1: plan["eyes"]["pop"] = round(1 + (plan["eyes"]["pop"] - 1) * .35, 3)          # the face tells it already: the eyes open, they do not swell
    if tilt < -.3: plan["eyes"]["open"] = max(plan["eyes"].get("open", 1.0), .9)          # grief does not narrow the eyes
