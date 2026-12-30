"""Birds with a body of their own: an eagle, a duck and an ostrich share neither outline nor bill. Read by bodyplan.py after the other books.

Each row of library/measures/birds.json is one bird. body, head, leg: the sculpted parts (static/forge3d/assembly/bird.js); long, thick: its legs;
wing: the wing folded over the flank (long: where the tips end, tall: how far down it reaches, colors: shoulder, long coverts, flight feathers, tips);
tail: its feathers (left out: the tail it had, null: none); skin: what is bare or marked, region by region; lent_head: the size of the head on a foreign body;
hover: how high it hangs in the air instead of standing, blade: the colour of the long narrow wings that hold it there.
Head, body and wings each go to their own owner, so an eagle's head sits on a lion and a duck can carry the head of an owl."""
from __future__ import annotations

from .bodies_land import leg, owners
from .species import library, measures

BIRDS = measures("birds"); FEATURES, NEAR = {}, {}
HEAD_SIZE = {f"head_{row['head']}": row["lent_head"] for row in BIRDS.values()}
FLYING = {"soar", "glide", "hover", "fly"}


def head(a, animal: str | None, natural: bool) -> str | None:
    """These heads are put on in shape(), where it is known whether the creature is old enough to keep its former one."""
    return None


def spread(a) -> bool:
    """Whether the words want to see the wings open."""
    return a.said("wing_scale") or a["wing_count"] in {"four", "six"} or a.said("wing_style") and a["wing_style"] != "feathered" or a.said("movement") and a["movement"] in FLYING


def shape(plan: dict, a, state: dict) -> None:
    if a["sculpted"] and plan["heads"] and plan["heads"][0]["part"] == "head_owl" and library().get(owners(a)["head"], {}).get("axes", {}).get("ear_tuft"): state["tufts"] = True
    if not a["sculpted"] or plan.get("ring") or plan.get("rise"): return          # a creature from before these birds keeps the body it was saved with
    who = owners(a); body, face = BIRDS.get(who["torso"]), BIRDS.get(who["head"]); gene = lambda k: "species_like" if who[k] == a["species_like"] else f"owner_{k}"; up = lambda t: t[0].upper() + t[1:]
    if face and plan["heads"] and plan["heads"][0]["part"].startswith(("head_bird", "head_canine", "head_feline", "head_bear")):
        h = plan["heads"][0]; name = f"head_{face['head']}"; own = body is face; h.update(part=name, axes={}, size=round(a.factor("head_ratio") * (1.0 if own else HEAD_SIZE[name]), 3)); [h.pop(k, None) for k in ("beak", "ears")]; plan.pop("nose", None); state.pop("bill", None)
        eye = a.factor("eye_scale"); plan["eyes"] = {"count": plan["eyes"]["count"], "size": round(eye if a.said("eye_scale") else max(.8, min(1.25, eye)), 3), "disc": 0.0, "forward": 0.0}
        state["skin"] = face["skin"]; a.why["head"] = []; a.because("head", up(face["words"][0]), gene("head"))
    if not body or [l for l in plan["limbs"] if l["role"] == "arm"]: return
    legs = [l for l in plan["limbs"] if l["role"] == "leg"]
    if len(legs) != 1: return
    wide = max(.75, min(1.45, a.factor("bulk") * a.factor("torso_width") ** .5)); keep = {k: v for k, v in plan["trunk"].items() if k == "owner"}
    plan["trunk"] = {"part": f"trunk_{body['body']}", "length": round(a.factor("torso_length"), 3), "width": round(wide, 3), "depth": round(wide ** .6, 3), "chest": 1.0, "hips": 1.0, "arch": 0.0, "pitch": 0.0, "neck": {"length": round(a.factor("neck_length"), 3), "girth": 1.0, "pitch": 0.0}, **keep}
    a.why["body"] = []; a.because("body", up(body["words"][1]), gene("torso")); state["crouch"] = 0.0
    if who["hind_limbs"] == who["torso"] or legs[0]["part"] in {"leg_bird", "hind_canine"}: plan["limbs"] = [leg(body["leg"], 0.0, body["long"] * a.factor("leg_length"), body["thick"] * a.factor("leg_length") ** .3, legs[0].get("owner", 0))]
    if body.get("hover") and a["has_wings"] and not a.said("leg_count") and who["hind_limbs"] == who["torso"] and who["extras"] in {who["torso"], None}:
        plan["limbs"] = []; plan["stand"] = body["hover"]; state["blade"] = body["blade"]; [a.why.pop(k, None) for k in ("legs", "feet")]; a.because("legs", "Tiny feet drawn up under the belly: it hangs in the air", gene("torso"))
    elif body["wing"] and a["has_wings"] and not spread(a) and who["extras"] in {who["torso"], None}: state["rest"] = body["wing"]
    if "tail" in body and (a["owner_tail"] == who["torso"] or a["concept_type"] in {"ordinary", "modified"}) and not a.said("tail_style"):
        plan.pop("tail", None); state.pop("fan", None); a.why["tail"] = []
        if body["tail"] and a["has_tail"]: state["plumes"] = {**body["tail"], "long": round(body["tail"]["long"] * a.factor("tail_length"), 3)}; a.because("tail", "Long feathers that lie over each other like a hand of cards", gene("torso"))
    if state.get("fan"): plan.pop("tail", None)
    state["skin"] = {**body["skin"], **(face or {}).get("skin", {})} if face else body["skin"] if not state.get("skin") else state["skin"]
