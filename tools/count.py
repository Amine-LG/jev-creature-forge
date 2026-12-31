"""Count the choices in the library and the ways to put them together."""
import argparse
import json
import sys
from collections import Counter
from itertools import combinations
from math import comb, prod
from pathlib import Path

if __name__ == "__main__": sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend import clothes, compile, library, machines, people, species


def count():
    lib = library.load()
    parts = {"animals": len(species.library()), "legends": len(lib["legends"]), "people": len(people.WHO)}
    for k in "heads necks eyes mouths crowns arms legs tails backs colours patterns skins growths worn garments habitats dances tempers expressions".split():
        parts[k] = len(lib[k])
    worn = Counter(row["at"] for row in lib["worn"].values())
    slots = {k: len(row["options"]) for k, row in machines.slots(lib).items()}
    parts.update(robot_places=len(slots), robot_options=sum(slots.values()))
    bodies = {k: prod(len(library.shapes(r, b, lib)) for r in library.regions(b, lib))
              for k, b in lib["bodies"].items() if not machines.of(k, lib)}
    plain = {k: v for k, v in bodies.items() if not lib["bodies"][k].get("thing")}
    parts.update(invented_bodies=len(plain), living_things=len(bodies) - len(plain))
    n, places = parts["animals"], len(set(compile.OWNER.values()))
    outfits = {str(i): sum(prod(group) for group in combinations(worn.values(), i)) for i in range(clothes.WORN_EVER + 1)}
    totals = {
        "robot_shapes": prod(v for k, v in slots.items() if k not in {"glow", "finish"}),
        "robot_with_finish_and_glow": prod(slots.values()),
        "robot_with_colours": prod(slots.values()) * parts["colours"] ** 2,
        "two_animals": comb(n, 2) * (2 ** places - 2),
        "three_animals": comb(n, 3) * (3 ** places - 3 * 2 ** places + 3),
        "invented_bodies": sum(plain.values()),
        "living_things": sum(bodies.values()) - sum(plain.values()),
        "ways_to_wear": sum(outfits.values()),
    }
    formulas = [
        "These count choices. Different choices may look alike and some parts only fit certain bodies.",
        "Robot shapes multiply one choice per place except light colour and finish.",
        "Multiply by the finish and light choices to include every place. For painted robots multiply again by the colour count twice, for shell and details. Repainting can override a finish and colours can match.",
        f"Choose an unordered pair or trio of measured animals. Assign each of {places} places to one of them, using every animal at least once.",
        "For each body, multiply the shape counts of its regions, including its own shape or absence where offered. Add invented bodies and things brought to life separately. Robots have their own places.",
        f"Choose zero to {clothes.WORN_EVER} distinct places. Multiply their item counts and add across sets of places, before any fit or colour choices.",
    ]
    return dict(parts=parts, worn_by_place=dict(worn), robot_places=slots, by_body=bodies,
                by_number_worn=outfits, combinations=totals, formulas=formulas)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true", help="write the counts as JSON")
    data = count()
    if parser.parse_args().json:
        print(json.dumps(data, indent=2))
    else:
        for title, rows in data.items():
            if title == "by_body": continue
            print("\n" + title.replace("_", " ").capitalize())
            if title == "formulas": print(*rows, sep="\n")
            else:
                for key, value in rows.items(): print(f"  {key.replace('_', ' '):24} {value:,}")
