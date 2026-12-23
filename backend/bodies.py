"""The bodies an imagined creature can have, described by their shape and never by a name, so that Jev picks a shape and not an animal.

key: (what Jev reads, how it is built)
  scheme:<name>   the builder's own body of this scheme, with as many legs as given
  like:<animal>   the measured body of a library animal; what covers it, its colours and its details still come from Jev
  alien           a body of its own, laid out by bodies_land.py
"""
from __future__ import annotations

IDEAS = {
    "beast": ("A strong level body on four legs, with a tail", "scheme:standing_on_legs:four"),
    "winged_beast": ("A long level body on four legs, with great wings on its back", "scheme:standing_on_legs:four:wings"),
    "many_legs": ("A long level body carried by eight legs", "scheme:standing_on_legs:eight"),
    "person": ("Upright on two legs with two arms and hands. Only for somebody who works, speaks or handles things as people do", "scheme:upright_two_legs:two"),
    "half_beast": ("An upright chest with arms, rising from a body on four legs", "scheme:stacked_torso:four"),
    "bird": ("A light body on two thin legs, with wings", "scheme:winged_two_legs:two"),
    "long_crawler": ("One long body without any limbs, which winds along the ground", "scheme:long_limbless:none"),
    "soft_arms": ("A soft body on a ring of long boneless arms", "scheme:ring_of_arms:none"),
    "giant": ("A mountain of a body on four thick pillar legs, slow and heavy", "like:hippopotamus"),
    "squat_mouth": ("A squat bag of a body with a very wide mouth and bulging eyes, ready to jump", "like:common_frog"),
    "house_carrier": ("A soft slow body that glides on one foot and carries a spiral house", "like:garden_snail"),
    "shield_walker": ("A slow body on short legs under a heavy dome", "like:galapagos_tortoise"),
    "web_weaver": ("A small body between eight long jointed legs, with many eyes", "like:goliath_birdeater"),
    "side_walker": ("A flat hard shell that walks sideways, with two big pincers and eyes on stalks", "like:edible_crab"),
    "grasper": ("A thin upright body with folded grasping arms, a small triangular head and huge eyes", "like:praying_mantis"),
    "paper_wings": ("A tiny thin body between two very broad delicate wings", "like:monarch_butterfly"),
    "darter": ("A thin straight body with four long clear wings and enormous eyes", "like:emperor_dragonfly"),
    "tiny_worker": ("A small hard body in three parts on six legs, with feelers", "like:red_wood_ant"),
    "swimmer": ("A smooth body with fins, which lives in water", "like:atlantic_salmon"),
    "deep_mouth": ("A round dark body that is nearly all mouth and teeth, with a light on a stalk", "like:humpback_anglerfish"),
    "sea_giant": ("An enormous smooth body with flippers and a broad flat tail", "like:humpback_whale"),
    "flat_glider": ("A wide flat body that glides like a cloth in the water", "like:reef_manta_ray"),
    "spiny_ball": ("A round ball of a body covered in spines", "like:longspine_porcupinefish"),
    "curled_rider": ("A small upright body with a bent neck, a tube for a mouth and a curled tail", "like:common_seahorse"),
    "drifting_bell": ("A soft see-through bell that drifts, with long trailing threads", "like:moon_jellyfish"),
    "alien_tripod": ("A round body carried high on three long thin legs, with a stalk that ends in a ring of eyes", "alien"),
    "alien_bell": ("A hollow bell that floats, with one great eye and a light hanging inside", "alien"),
    "alien_crawler": ("A low crawler under rows of hard plates, on ten short legs, with the same face at both ends", "alien"),
    "alien_worm": ("A thick column that stands on its own coil, with round toothed mouths all over it", "alien"),
    "alien_coral": ("A walker on six knotted roots, whose back grows into branches, with petals round a single eye", "alien"),
}


def built(key: str | None) -> dict:
    """What the choice means for the builder: a scheme with its legs, or the animal whose body is used."""
    if key not in IDEAS: return {}
    kind, *rest = IDEAS[key][1].split(":")
    if kind == "like": return {"like": rest[0]}
    if kind == "alien": return {"alien": key, "scheme": "standing_on_legs", "legs": "four"}
    return {"scheme": rest[0], "legs": rest[1], **({"wings": True} if "wings" in rest else {})}


def offered() -> list[str]:
    """The bodies the builder really has. An alien body counts from the moment bodies_land.py can lay it out."""
    from . import bodies_land
    return [k for k, (_, how) in IDEAS.items() if how != "alien" or k in getattr(bodies_land, "ALIENS", {})]
