"""How many different bodies can Jev choose? .venv/bin/python tools/test/space.py [--pairs FILE], about half a minute, no call.

Counted for invented beings, where Jev picks a body and one shape for each region that body has. Real animals, mixtures and changes made later come on top and are not counted.

  offered     every body x every shape it accepts, as in library/*.json
  different   what is left when each shape is really built on each body and compared the way the part panel does it (`rough` in choices.py): two that look alike in a small picture are one
  strict      only what a stranger would tell apart: the shapes in SAME count as one, bodies that stand the same way count as one, and necks, eyes, arms, colours, skins, patterns, sizes, clothes and character are left out

Multiplying is right only when the parts do not undo one another: `independent` exchanges one part of random finished creatures and counts how often nothing changes.
--pairs writes such creatures, before and after, for a look at the 3D bodies.
"""
import json
import random
import sys
from collections import Counter, defaultdict
from math import prod
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from backend import library as L
from backend.choices import rough
from backend.compile import Judged, Site, base, genes, shapes, start, surface

LIB = L.load(); BODIES = LIB["bodies"]; LEFT_OUT = ("neck", "eyes", "arms", "mouth")      # arms: exchanged on 3D bodies they changed the outline by 3 to 4 percent only (4 of 53 pairs, median of all parts 32)
# By eye, from the pictures in static/parts: what one would not bet on a stranger telling apart. When in doubt, the same.
SAME = {
    "head": ["strong_jaws mournful_droop", "broad_ruler small_soft_face heavy_lidded smug_half_lids", "heavy_brow scowling_brow", "round_watcher startled_stare", "hooked_hunter neat_diver", "armoured_jaws smooth_wedge blunt_hunter slim_ribbon long_chewer ancient_beak",
             "great_predator crested_jaws", "smiling_dome endless_mouth cold_hunter eyes_that_meet wide_scoop thousand_windows", "triangle_stare nectar_seeker", "working_jaws velvet_feelers", "human_man human_woman stern_elder deep_set_face", "upright_tube probing_tube",
             "broad_wet_nose fine_grazer long_noble", "hooded_eye plated_wedge"],
    "neck": ["towering_neck swan_neck wading_neck", "dipping_neck arched_neck", "pillar_neck hidden_neck"], "eyes": ["pale_lamps golden_discs", "tiny_dark soft_dark narrow_slits level_bars burning_red blind_white"],
    "crown": ["swept_ridges side_curves", "tall_screws two_spears", "bent_feelers comb_feelers", "small_knobs ring_of_spikes"], "arms": ["skilled_hands climbing_hands endless_arms hooved_arms useless_arms", "heavy_claws soft_paws"],
    "legs": ["thin_hooves running_hooves stilts", "silent_paws broad_paws", "needle_legs six_wires"], "tail": ["upright_fin sickle_fin", "whip soft_curve tuft", "fluke heavy_ridge"], "back": ["feathered_wings small_wings six_wings", "hump two_humps", "needles thorn_row", "tall_plates sail dorsal_fin"]}
KIND = {r: {k: line.split()[0] for line in rows for k in line.split()} for r, rows in SAME.items()}


def made(body: str, picks: dict) -> dict:
    """The creature that these answers give, by the app's own rules."""
    answers = {"kind": {"idea": 1.0}, "body": {body: 1.0}, **{f"shape_{r}": {o or L.OWN: 1.0} for r, o in picks.items()}}
    asked = {k: {"level": 4, "region": k.removeprefix("shape_") if k.startswith("shape_") else None, "options": dict.fromkeys(p, "")} for k, p in answers.items()}; asked["body"]["options"] = dict.fromkeys(BODIES, "")
    j = Judged({"library": "", "description": "", "answers": answers, "asked": asked, "numbers": {}}, LIB); orders, by = base(j); plan, rest = start(j, orders); own, decisions = genes(j)
    site = Site(j, {**plan, **own, "judged": j.judged}, decisions); site.do(by, rest); shapes(j, site); surface(j, site); return site.ph


def form(ph: dict) -> str: return repr((rough(ph["plan"]), rough({k: v for k, v in ph["parts"].items() if k != "skin"})))


OFFER = {b: {r: [None if k == L.OWN else k for k in L.shapes(r, BODIES[b], LIB)] for r in L.regions(BODIES[b], LIB)} for b in BODIES}


def strict(body: str) -> int: return prod(len({KIND[r].get(k, k) for k in keys if k}) for r, keys in OFFER[body].items() if r not in LEFT_OUT)


def different(body: str) -> int:
    bare = form(made(body, {})); return prod(len({form(made(body, {r: k})) if k else bare for k in keys}) for r, keys in OFFER[body].items())


def exchange(n: int):
    """Random finished creatures, each with one part exchanged for a clearly other one: (body, region, before, after)."""
    names, weight = list(BODIES), [prod(map(len, OFFER[b].values())) for b in BODIES]
    for i in range(n):
        b = names[i % len(names)] if i % 2 else random.choices(names, weight)[0]; one = {r: random.choice([k for k in keys if k]) for r, keys in OFFER[b].items()}; r = random.choice(list(one)); now = KIND.get(r, {}).get(one[r], one[r])
        yield b, r, one, {**one, r: random.choice([k for k in OFFER[b][r] if k and KIND.get(r, {}).get(k, k) != now])}


if __name__ == "__main__":
    random.seed(11); ways = defaultdict(list)
    for b in BODIES: ways[BODIES[b]["stands"][0]].append(strict(b))
    if "--pairs" in sys.argv: Path(sys.argv[sys.argv.index("--pairs") + 1]).write_text(json.dumps([{"body": b, "part": r, "from": x[r], "to": y[r], "a": made(b, x), "b": made(b, y)} for b, r, x, y in exchange(70)])); sys.exit()
    print(f"offered    {sum(prod(map(len, o.values())) for o in OFFER.values()):>16,}\ndifferent  {sum(map(different, BODIES)):>16,}\nstrict     {sum(map(max, ways.values())):>16,}  over {len(ways)} ways to stand"); same = Counter(); n = Counter()
    for b, r, x, y in exchange(300): n[r] += 1; same[r] += form(made(b, x)) == form(made(b, y))
    print("independent: nothing changed in", ", ".join(f"{r} {same[r]} of {n[r]}" for r in LIB["regions"]))
