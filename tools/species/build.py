"""Check authored measurements against Wikipedia and write backend/species.json.

python tools/species/build.py [--fetch]   (fetches once, then works from the saved evidence)
python tools/species/build.py --add       only the animals that are not in species.json yet, and those named after it; the others stay as they are
"""
import json, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path
HERE = Path(__file__).parent; ROOT = HERE.parents[1]; EV = HERE / "evidence.json"
TITLE = {"reef_manta_ray": "Reef manta ray", "common_stingray": "Common stingray", "european_eel": "European eel", "humpback_anglerfish": "Humpback anglerfish", "common_seahorse": "Hippocampus kuda", "longspine_porcupinefish": "Long-spine porcupinefish", "moon_jellyfish": "Aurelia aurita", "european_squid": "European squid", "edible_crab": "Cancer pagurus", "european_lobster": "Homarus gammarus", "housefly": "Housefly", "red_wood_ant": "Formica rufa", "emperor_dragonfly": "Emperor (dragonfly)", "meadow_grasshopper": "Meadow grasshopper", "garden_snail": "Cornu aspersum", "horse": "Horse", "cattle": "Cattle", "donkey": "African wild ass", "dingo": "Dingo", "domestic_cat": "Cat", "siamese_cat": "Cat", "persian_cat": "Cat", "lioness": "Lion", "puma": "Cougar", "wildcat": "European wildcat", "tyrannosaurus": "Tyrannosaurus", "western_diamondback": "Western diamondback rattlesnake", "common_raccoon": "Raccoon", "praying_mantis": "European mantis", "grey_wolf": "Wolf", "barn_owl": "Western barn owl", "north_american_beaver": "North American beaver", "european_hedgehog": "European hedgehog", "domestic_dog": "Labrador Retriever", "american_cockroach": "American cockroach", "house_mosquito": "Culex pipiens", "common_wasp": "Vespula vulgaris", "emperor_moth": "Saturnia pavonia", "castor_bean_tick": "Ixodes ricinus", "giant_centipede": "Scolopendra gigantea", "red_slug": "Red slug", "common_earthworm": "Lumbricus terrestris", "common_starfish": "Common starfish", "purple_sea_urchin": "Paracentrotus lividus", "ocellaris_clownfish": "Ocellaris clownfish", "swordfish": "Swordfish", "california_sea_lion": "California sea lion", "common_toad": "Common toad", "fire_salamander": "Fire salamander", "ruby_throated_hummingbird": "Ruby-throated hummingbird", "rock_dove": "Rock dove", "griffon_vulture": "Griffon vulture"}
UNIT = {"mm": .1, "cm": 1, "m": 100, "metres": 100, "meters": 100, "centimetres": 1, "g": .001, "kg": 1, "grams": .001, "kilograms": 1, "tonnes": 1000, "t": 1000}
NUM = r"(\d[\d,]*(?:\.\d+)?)"; SPAN = re.compile(NUM + r"(?:\s*(?:–|-|to|and)\s*" + NUM + r")?\s*(mm|cm|metres|meters|centimetres|m|kilograms|kg|grams|g|tonnes|t)\b")


def rows():
    for line in (HERE / "rows.txt").read_text().splitlines():
        if line and line[0] != "#":
            yield line.split("|")


def polite(request):
    """One request at a time, honouring the server's Retry-After."""
    for _ in range(6):
        try:
            return json.load(urllib.request.urlopen(request, timeout=30))
        except urllib.error.HTTPError as error:
            if error.code != 429: raise
            time.sleep(max(5, int(error.headers.get("retry-after") or 30)))
    raise RuntimeError("Wikipedia is still rate limiting; run again later")


def fetch():
    out = json.loads(EV.read_text()) if EV.exists() else {}
    for r in rows():
        if r[0] in out: continue
        q = urllib.parse.urlencode(dict(action="query", prop="extracts|revisions", explaintext=1, rvprop="ids", redirects=1, format="json", formatversion=2, titles=TITLE.get(r[0], r[1])))
        page = polite(urllib.request.Request("https://en.wikipedia.org/w/api.php?" + q, headers={"User-Agent": "species-measurements/1.0"}))["query"]["pages"][0]
        text = page.get("extract", ""); keep = []
        for s in re.split(r"(?<=[.;])\s+(?=[A-Z])", text):
            if SPAN.search(s) and re.search(r"shoulder|wither|height|tall|length|long|tail|weigh|mass|body", s): keep.append(s.strip()[:420])
        out[r[0]] = dict(title=page.get("title"), revision=(page.get("revisions") or [{}])[0].get("revid"), sentences=keep[:26]); time.sleep(2)
        EV.write_text(json.dumps(out, indent=1, ensure_ascii=False))
    return out


def support(value, sentences, words, mass):
    """Smallest relative gap between an authored number and a published range in a relevant sentence."""
    best = (9.0, "")
    for s in sentences:
        if not re.search(words, s, re.I): continue
        for a, b, u in SPAN.findall(s):
            if (u in ("kg", "g", "grams", "kilograms", "tonnes", "t")) != mass: continue
            lo = float(a.replace(",", "")) * UNIT[u]; hi = float((b or a).replace(",", "")) * UNIT[u]
            gap = 0 if lo <= value <= hi else min(abs(value - lo), abs(value - hi)) / value
            if gap < best[0]: best = (gap, s)
    return best


def main():
    ev = json.loads(EV.read_text()) if "--offline" in sys.argv else fetch(); species = {}; weak = []
    for r in rows():
        sid, name, latin, family, dims, cols, fur, pattern, eye, axes, over, eco = r; sh, body, tail, mass = map(float, dims.split(",")); e = ev.get(sid) or dict(title=TITLE.get(sid, name), revision=None, sentences=[]); src = {}
        for key, val, words, m in (("shoulder_cm", sh, "shoulder|wither|height|tall|hands|stand", 0), ("body_cm", body, "length|long|measure|body|size|tall|height", 0), ("tail_cm", tail, "tail", 0), ("mass_kg", mass, "weigh|mass|kg|heav|size", 1)):
            if not val: continue
            gap, s = support(val, e["sentences"], words, m)
            src[key] = dict(checked=gap <= .12, evidence=s) if gap <= .12 else dict(checked=False)
            if gap > .12: weak.append((sid, key, val, round(gap, 2)))
        c = cols.split(); share, hair = map(float, fur.split(",")); iris, pupil = eye.split(","); hab, cli, diet, life = eco.split(",")
        species[sid] = dict(name=name, latin=latin, family=family, measures=dict(shoulder_cm=sh or None, body_cm=body, tail_cm=tail or None, mass_kg=mass), sources=dict(page=e["title"], url="https://en.wikipedia.org/wiki/" + urllib.parse.quote(str(e["title"]).replace(" ", "_")) + f"?oldid={e['revision']}", licence="CC BY-SA 4.0", measures=src),
                            coat=dict(colors=c, tip_share=share, hair_mm=hair, pattern=pattern or None), eye=dict(iris=iris, pupil=pupil), axes={k: (float(v) if re.match(r"^[\d.]+$", v) else v) for k, v in (p.split("=") for p in axes.split(",") if p)},
                            regions={k: v for k, v in (p.split("=") for p in over.split(",") if p)}, ecology=dict(habitat=hab, climate=cli, diet=diet, lifestyle=life))
    if "--add" in sys.argv:          # names after it are made anew from their rows
        old = json.loads((ROOT / "backend/species.json").read_text("utf-8")); order = list(species); place = {k: i for i, k in enumerate(order)}; out = list(old)
        for k in order:
            if k not in old: before = next((o for o in order[:place[k]][::-1] if o in out), None); out.insert(out.index(before) + 1 if before else 0, k)
        species = {k: old[k] if k in old and k not in sys.argv else species[k] for k in out}
    (ROOT / "backend/species.json").write_text(json.dumps(species, indent=1, ensure_ascii=False) + "\n"); n = sum(len(s["sources"]["measures"]) for s in species.values())
    print(len(species), "species;", n - len(weak), "of", n, "measurements supported by the cited page"); return weak, ev


if __name__ == "__main__":
    weak, ev = main()
    for w in weak: print(w)
