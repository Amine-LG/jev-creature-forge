"""Bodies that live in water: fish, whales, crabs, squid, jellyfish. Read by bodyplan.py, which explains what each name means.

A library animal says in its row which form it has (`form=shark`, or `form=shark:hammerhead` when head and body differ). A form is a list of
parts with measures, not a finished animal: head, trunk, tail and fins each follow their own owner, so any of them can stand on another body.
Fins are data (see assembly/fins.js): from and to run along the spine from hips (0) to neck (1), sizes are shares of the body's unit."""
from __future__ import annotations

from .species import measures, library

NOBODY = {None, "none", "none_of_these", "mix", "human"}
FEATURES: dict = {}                                        # families of the water stand in library/measures/families.json
NEAR: dict = {}


FORMS = measures("forms")                                 # library/measures/forms.json: every row is one body, in shares of its own size
SMOOTH = {k for k, F in FORMS.items() if F.get("smooth")}  # fish whose skin shows no scales
HEAD_SIZE: dict = {**{f"head_{F['head']}": 1.0 for F in FORMS.values()}, **{k: row["size"] for k, row in measures("heads").items() if "size" in row}}
TAILS = {"updown": "Flat flukes that beat up and down", "side": "An upright fin that beats from side to side", "ripple": "A thin whip"}
STEER = {"updown": "No legs: two flippers steer", "jet": "No legs: it shoots backwards on a jet of water", "pulse": "No legs: it swims by closing its bell", "ripple": "No legs: the wings carry it through the water", "side": "No legs: paired fins steer"}


def form(animal: str | None, part: int = 0) -> str | None:
    """The form of an animal's body (0) or head (1), or None when it has no form in this book."""
    row = library().get(animal) if animal not in NOBODY else None
    if not row: return None
    names = str(row["axes"].get("form") or "").split(":"); return names[min(part, len(names) - 1)] or None


def head(a, animal: str | None, natural: bool) -> str | None:
    """The head part that belongs to this library animal, or None."""
    name = form(animal, 1); return None if not name else f"head_{FORMS[name]['head']}" if name in FORMS else f"head_{name}"


def shape(plan: dict, a, state: dict) -> None:
    """Lay the plan out for bodies of this book; leave all others alone."""
    natural = a["concept_type"] in {"ordinary", "modified"}; first = plan["heads"][0]
    ashore = {k for k, row in measures("land").items() if row.get("ashore")} if a["sculpted"] and a["medium"] not in {"deep_water", "shallow_water"} else ()          # those bodies stand in the book of the land
    def whose(part): v = a[f"owner_{part}"]; v = v if v not in NOBODY else a["species_like"] if natural and a["species_like"] not in NOBODY else None; return None if v in ashore else v
    if form(whose("skin")) == "jelly" and a["surface"] in {"skin", "fur", None} and not a.said("surface"): a.g["surface"] = "glass"; a.why["coat"] = []; a.because("coat", "Clear jelly that light passes through", "species_like" if natural else "owner_skin")
    if form(whose("skin")) in SMOOTH and a["surface"] == "scales" and not a.said("surface"): a.g["surface"] = "skin"; a.why["coat"] = []; a.because("coat", "Bare smooth skin: this kind of fish shows no scales", "species_like" if natural else "owner_skin")
    if first["part"] == "head_jelly" and not a.said("eye_count"): plan["eyes"]["count"] = 0; a.why["eyes"] = []; a.because("eyes", "No eyes: only light-sensing dots along the rim", "species_like" if natural else "owner_head")
    body, tail = form(whose("torso")), form(whose("tail"))
    if body and FORMS.get(body, {}).get("ring") and plan.get("ring") and not plan.get("rise") and plan["trunk"]["part"].split("_")[0] == "trunk":
        F = FORMS[body]; plan["trunk"].update(part=f"trunk_{F['trunk']}", pitch=0.0, arch=0.0, neck={"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": 0.0}); plan["ring"].update(length=round(plan["ring"]["length"] * F["reach"], 3), thick=round(plan["ring"]["thick"] * F["reach"] ** .5, 3)); a.why["body"] = []; a.because("body", F["text"], "species_like" if natural else "owner_torso")          # it stands on its arms, with nothing between them and its head
    if body and not FORMS.get(body, {}).get("legs") and not FORMS.get(body, {}).get("ring") and plan.get("ring") and not a.said("leg_count"): plan.pop("ring"); plan["limbs"] = []             # a squid carries its arms at its mouth, not under its body
    upper = plan.get("rise") or plan.get("ring") or plan["trunk"]["part"].split("_")[0] == "bust"
    if tail and tail != body and (t := FORMS[tail].get("tail")) and t.get("fin") and plan.get("tail") and plan["tail"].get("fin"): plan["tail"].update(fin=t["fin"], fan=round(1.15 * t.get("fan", .8), 3))
    if not body or upper: hang(first); return
    F, trunk, gene = {**FORMS[body], **(FORMS[body].get("now", {}) if a["sculpted"] else {}), **(FORMS[body].get("kin", {}).get(whose("torso"), {}) if a["sculpted"] else {})}, plan["trunk"], "species_like" if natural else "owner_torso"; bulk = max(.7, min(1.6, a.factor("bulk") * a.factor("torso_width")))
    legs = [l for l in plan["limbs"] if l["role"] == "leg"] if not natural and not F.get("legs") else []                       # a cross may walk on the other animal's legs
    own = first["part"] in {f"head_{F['head']}", f"head_{form(whose('torso'), 1)}"}; girth = F.get("girth", 1.0)
    plan["trunk"] = {"part": f"trunk_{F['trunk']}", "length": round(a.factor("torso_length") * F.get("short", 1), 3), "width": round(bulk * F.get("wide", 1), 3), "depth": round(bulk ** .8 * F.get("deep", 1), 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": F.get("pitch", 0.0), "neck": {"length": round(max(1.0, a.factor("neck_length")), 3), "girth": girth, "pitch": 0.0, "own": True}, **({"owner": trunk["owner"]} if trunk.get("owner") else {})}
    if own: first["size"] = round(a.factor("head_ratio"), 3); first.update({"pitch": F["nod"]} if F.get("nod") else {})
    if F["head"] == "squid" and not own and form(whose("hind_limbs")) == "squid" and not first.get("feelers"): first["feelers"] = [dict(f) for f in FORMS["squid"]["feelers"]]          # its arms are what it has for legs: another head carries them at its mouth
    if F["head"] == "jelly" and not own: plan["bell"] = {"part": "head_jelly", "size": 1.0}; hang(plan["bell"])          # the bell is what a jellyfish has for a head and a body: another head grows on it, not instead of it
    plan["back"] = [dict(b) for b in F.get("back", [])] + [b for b in plan["back"] if b["kind"] in {"shell", "snail", "hump", "quills", "plates"}]
    for part, text in (("body", F["text"]), ("neck", "No neck: the back runs straight into the head")): a.why[part] = []; a.because(part, text, gene)
    a.why["tail"] = []
    if F.get("legs"): hard(plan, a, state, F, gene); hang(first); return
    # --- water: fins instead of limbs, unless the other animal of a cross brings legs to stand on
    plan["fins"] = [{**f, "size": round(f["size"] * a.factor("leg_length"), 3)} if f["kind"] in {"pectoral", "pelvic"} else dict(f) for f in F.get("fins", []) if not (legs and f["kind"] in {"pectoral", "pelvic"})]
    if legs: plan["limbs"] = [l for l in plan["limbs"] if l["part"] != "flipper"]
    else:
        p = F.get("paddles"); plan["limbs"] = [{"part": "flipper", "at": p["at"], "role": "arm", "length": round(p["length"] * a.factor("leg_length"), 3), "thick": p["thick"], "sweep": True}] if p else []
        plan.update(swims=True, stand=F.get("stand", .50)); state["crouch"] = 0.0
        for part, text in (("legs", STEER[F["swim"]]), ("feet", "No feet")): a.why[part] = []; a.because(part, text, gene)
    if t := F.get("tail"): plan["tail"] = {"part": "stalk", "fit": True, "thick": 1.0, **t, "swim": F["swim"], "length": round(t["length"] * a.factor("tail_length"), 3)}; a.because("tail", TAILS[F["swim"]] if t.get("fin") or F["swim"] == "ripple" else "The body runs on into its tail", gene)
    else: plan.pop("tail", None); a.because("tail", "No tail", gene)
    if a["sculpted"] and body == "seal" and plan.get("tail") and not a.said("tail_style"): plan["tail"].update(paired=True, fan=.48); a.why["tail"] = []; a.because("tail", "Two hind flippers held together", gene)
    plan["swim"] = F["swim"]; hang(first)


def hang(first: dict) -> None:
    """A lure, feelers, arms or threads belong to the head that carries them, whatever body it sits on."""
    crown = next((f for f in FORMS.values() if first["part"] == f"head_{f['head']}" and f.get("feelers")), None)
    if crown and not first.get("feelers"): first["feelers"] = [dict(f) for f in crown["feelers"]]


def hard(plan: dict, a, state: dict, F: dict, gene: str) -> None:
    """Crabs and lobsters: jointed legs along the edge of the shell, two pincers in front."""
    from .schemes import COUNT
    asked = COUNT.get(a["leg_count"], 0); n = max(1, asked // 2) if asked and (a.said("leg_count") or gene != "species_like" and asked > 4) else F["legs"]
    if (part := head(a, a["owner_head"] if a["owner_head"] not in NOBODY else a["species_like"], gene == "species_like")): plan["heads"][0].update(part=part, size=round(a.factor("head_ratio"), 3), axes={}); plan["heads"][0].pop("beak", None); plan["heads"][0].pop("ears", None); a.why["head"] = []; a.because("head", "Eyes on short stalks, and small jaws below them", gene)
    long = a.factor("leg_length"); mark = {"owner": plan["trunk"]["owner"]} if plan["trunk"].get("owner") else {}; c = F["claws"]; arms = max(1, COUNT.get(a["arm_count"], 2) // 2) if a.said("arm_count") else 1
    plan["limbs"] = [{"part": "fore_arthropod", "at": round(1 - i / (n - 1), 3) if n > 1 else .5, "role": "leg", "length": round((F.get("stride", .76) - .05 * abs(i - 1)) * long, 3), "thick": round(F.get("girth", .72) * a.factor("bulk") ** .5, 3), "spread": 1.0, "slope": F["slope"], "fan": round(118 - 66 * (1 - i / max(1, n - 1)) if n > 1 else 90, 1), **mark} for i in range(n)]
    plan["limbs"] += [{"part": "arm_pincer", "at": round(1.0 - .12 * i, 3), "role": "arm", "length": round(c["length"] * a.factor("arm_length"), 3), "thick": c["thick"], "swing": .1 * i, **{k: c[k] for k in ("turn", "rise") if k in c}, **mark} for i in range(arms)]
    plan["stand"] = round(F["stand"] * (.6 + .4 * long), 3); state["crouch"] = 0.0
    if t := F.get("tail"): plan["tail"] = {**t, "length": round(t["length"] * a.factor("tail_length"), 3), **mark}; a.because("tail", "A tail in rings that ends in a fan", gene)
    else: plan.pop("tail", None); a.because("tail", "The tail is folded away under the shell", gene)
    for part, text in (("legs", f"{n * 2} jointed legs and {'two' if arms == 1 else arms * 2} pincers"), ("feet", "Each leg ends in a point")): a.why[part] = []; a.because(part, text, "leg_count" if part == "legs" and a.said("leg_count") else gene)
