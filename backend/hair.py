"""Hair and beards, for a human head. library/hair.json says which there are, Jev says which this one has, and
static/forge3d/skin/tresses.js grows them over the measured skull."""

# Hair has its own shades of the colour words: hair called brown or gold is not the brown or gold of paint.
SHADES = {"black": "181310", "dark_brown": "2f1f14", "brown": "5b3a22", "tan": "8c6a44", "pale_gold": "d6b878", "orange": "9c461c",
          "deep_red": "6e2414", "crimson": "962a12", "gray": "8d8985", "white": "e6e3dd"}
WORDS = {"black": "Black", "dark_brown": "Dark brown", "brown": "Brown", "tan": "Light brown", "pale_gold": "Blond", "orange": "Ginger", "deep_red": "Auburn", "gray": "Grey", "white": "White"}
NONE = "none"
PLACE = {"hair": "head", "beard": "chin"}                              # the order, and where its styles sit in the library
USUAL = "dark_brown"


def human_head(ph: dict) -> bool:
    return any(h["part"].endswith(("_human", "_woman", "_man")) for h in ph["plan"]["heads"])


def styles(which: str, lib: dict | None = None) -> dict[str, str]:
    from .library import load
    return {k: e["looks"] for k, e in (lib or load())["hair"].items() if e["at"] == PLACE[which]}


def grow(ph: dict, o: dict) -> tuple[str, str | None]:
    """Another style, another colour, or none. One colour is for both: a new beard takes the colour of the hair."""
    from .library import load
    from .phenotype import COLORS, linear
    from .revise import Cannot
    which, style, colour = o["do"], o.get("value"), o.get("color")
    had, other = ph.get(which), ph.get("beard" if which == "hair" else "hair")
    if style == NONE or o.get("on") is False:
        if not had: raise Cannot(f"It has no {which}.")
        ph.pop(which); return "No beard" if which == "beard" else "No hair", None
    if not human_head(ph): raise Cannot("Only a human head grows that kind of hair.")
    style = style or (had or {}).get("style") or ("short" if which == "hair" else "short_beard")
    own = lambda s: (load()["hair"].get(s) or {}).get("colour")          # snakes are green, whatever the hair before them was; and hair after snakes is no longer green
    had_own = had and had["style"] != style and own(had["style"]) == had["colour"]; colour = colour or own(style) if not (had and had["style"] == style) else colour
    colour = colour or (None if had_own else (had or {}).get("colour")) or (other or {}).get("colour") or USUAL
    if had and had["style"] == style and had["colour"] == colour: raise Cannot(f"Its {which} is like that already.")
    ph[which] = {"style": style, "colour": colour, "color": [round(x, 5) for x in linear(SHADES.get(colour) or COLORS[colour])]}
    looks = styles(which)[style]
    return f"{looks[0]}{looks[1:]}" if not had or had["style"] != style else f"Its {which} is {colour.replace('_', ' ')} now", None
