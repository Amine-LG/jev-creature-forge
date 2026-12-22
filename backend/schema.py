"""Authored semantic genome: Jev selects meaning; the renderer owns geometry."""
from __future__ import annotations

from dataclasses import dataclass, replace
from functools import reduce
from operator import mul
from .families import FAMILIES
from .species import options as species_options


@dataclass(frozen=True)
class Gene:
    id: str
    label: str
    primitive: str
    instructions: str
    options: dict[str, str] | None = None
    scale: tuple[str, ...] | None = None

    def question(self) -> dict:
        question = {"type": self.primitive, "instructions": self.instructions}
        if self.primitive == "choice":
            question["criteria"] = self.options
        elif self.primitive == "score":
            question["criteria"] = list(self.scale or ())
        return question


def C(id: str, label: str, instructions: str, **options: str) -> Gene:
    return Gene(id, label, "choice", instructions, options=options)


def N(id: str, label: str, instructions: str) -> Gene:
    return Gene(id, label, "noul", instructions)


def S(id: str, label: str, instructions: str, *scale: str) -> Gene:
    return Gene(id, label, "score", instructions, scale=scale)


ARCHETYPE = {
    "human": "Human or human-like person",
    "primate": "Monkey, gorilla, orangutan, chimpanzee, or other non-human primate",
    "dragon": "Mythic reptilian dragon or wyvern",
    "canine": "Wolf, fox, dog, or other canine",
    "feline": "Cat or great-cat creature",
    "ungulate": "Sheep, deer, goat, horse, or hoofed creature",
    "rodent": "Small mammal such as mouse, rabbit, or squirrel",
    "bird": "Avian creature dominated by beak, feathers, and wings",
    "lizard": "Lizard, gecko, crocodilian, or grounded reptile",
    "serpent": "Snake, eel, worm, or limbless long creature",
    "turtle": "Turtle-like creature with a dominant shell",
    "spider": "Spider, scorpion, or arachnid",
    "beetle": "Beetle with a strong carapace silhouette",
    "insect": "Non-beetle insect or many-legged arthropod",
    "fish": "Fish, shark, ray, or aquatic vertebrate",
    "cephalopod": "Octopus, squid, or tentacled aquatic creature",
    "crustacean": "Crab, lobster, shrimp, or armored aquatic arthropod",
    "amphibian": "Frog, salamander, or soft-skinned amphibian",
    "monster": "Original fantasy monster not dominated by an animal family",
    "elemental": "Living construct made of glass, crystal, ice, smoke, or energy",
}

COLORS = {
    "deep_red": "Deep red", "pale_gold": "Pale gold", "dark_brown": "Dark brown skin or pigment",
    "crimson": "Saturated red/crimson", "ember": "Warm red-orange", "orange": "Bright orange",
    "gold": "Metallic gold", "yellow": "Clear sunny yellow", "lime": "Electric yellow-green",
    "emerald": "Deep emerald green", "mint": "Pale mint green", "teal": "Blue-green teal",
    "cyan": "Bright cyan", "ice_blue": "Very pale icy blue", "cobalt": "Rich royal blue",
    "navy": "Very dark blue", "violet": "Deep violet", "magenta": "Vivid magenta",
    "pink": "Clear playful pink", "rose": "Muted rose pink", "white": "Clean white",
    "silver": "Metallic cool silver", "gray": "Neutral gray", "charcoal": "Dark charcoal",
    "black": "Near-black", "brown": "Earthy brown", "tan": "Warm sandy tan",
    "transparent": "Colorless glass-like transparent material",
}

GENES: dict[str, Gene] = {}
WAVES: list[tuple[str, str, tuple[Gene, ...]]] = []


def wave(id: str, label: str, *genes: Gene) -> None:
    WAVES.append((id, label, genes))
    GENES.update({gene.id: gene for gene in genes})


wave("identity", "Identity",
    C("archetype", "Creature family", "Choose the single creature family that best anchors the requested concept. Preserve explicit nouns in the prompt.", **ARCHETYPE),
    C("temperament", "Temperament", "Choose the creature's most fitting emotional character.",
      serene="Calm and serene", timid="Timid and cautious", curious="Curious and alert",
      playful="Playful and friendly", noble="Noble and commanding", fierce="Fierce and confrontational",
      cunning="Cunning and sly", eerie="Eerie and unknowable"),
    S("size", "Size", "How large is the depicted being?",
      "Tiny enough to sit on a fingertip", "Small companion-sized creature", "Human-sized creature",
      "Huge creature that dwarfs a person", "Colossal creature dominating the landscape"),
    S("bulk", "Bulk", "How visually light-to-massive is its build?",
      "Extremely delicate and light", "Slim and lightly built", "Balanced build", "Broad and heavy", "Monumentally bulky"))

wave("plan", "Structural plan",
    C("body_plan", "Body plan", "Choose the reusable structural body plan that best supports the explicit creature family and prompt. Humans and non-human primates use the biped torso plan even when their stance is knuckle-walking; stance and proportions express that difference.",
      biped="Two-legged torso plan with shoulders, hips, and two separate arms; includes humans and knuckle-walking primates",
      quadruped="Horizontal torso carried by four primary legs",
      hexapod="Body carried by six visibly separate legs", octopod="Body carried by eight visibly separate legs",
      serpentine="Long continuous limbless or nearly limbless body", avian="Compact avian body organized around wings and two legs",
      aquatic="Streamlined swimming body organized around fins or tentacles",
      upright_multiarm="Upright torso with more than two arms"),
    C("body_shape", "Body shape", "Choose the dominant body silhouette, considering both family and all explicit proportion words.",
      round="Round, soft, almost spherical torso", compact="Compact athletic torso", long="Elongated horizontal torso",
      serpentine="Continuous serpentine body", upright="Upright humanoid-like torso", broad="Very broad low torso",
      angular="Angular faceted torso", teardrop="Streamlined aquatic teardrop body"),
    C("posture", "Posture", "Choose how the creature carries its body.",
      low="Low to the ground", horizontal="Horizontal animal stance", upright="Upright stance",
      crouched="Crouched and ready", soaring="Airborne or soaring", floating="Weightlessly floating", swimming="Suspended as if swimming"),
    C("stance", "Stance", "Choose how the limbs bear weight and connect the creature to the ground or surrounding medium.",
      plantigrade="Feet planted flat beneath an upright body", digitigrade="Raised-heel animal stance",
      knuckle="Long arms support a forward-leaning knuckle stance", crouched="Compressed crouching stance",
      perched="Light avian perching stance", splayed="Wide many-legged stance", floating="No weight-bearing stance",
      swimming="Suspended swimming stance"))

wave("limbs", "Limb topology",
    C("leg_count", "Legs", "Choose visible legs after reading the previously selected body plan. Unless the prompt explicitly says otherwise: biped and avian have two; quadruped has four; hexapod has six; octopod has eight; serpentine and aquatic have none.",
      none="No legs", two="Two legs", four="Four legs", six="Six legs", eight="Eight legs"),
    C("arm_count", "Arms", "Choose arms separate from legs and wings after reading the body plan. Biped humans and primates normally have two arms; upright_multiarm normally has four; quadruped, hexapod, octopod, serpentine, avian, and aquatic normally have no separate arms.",
      none="No separate arms", two="Two arms", four="Four arms"),
    C("segmentation", "Segmentation", "Choose the visible organization of the torso.",
      organic="Continuous organic torso", two_lobed="Two clearly joined body masses", three_segmented="Three distinct body segments",
      armored="Overlapping articulated armor sections", ringed="Repeated flexible body rings"),
    C("symmetry", "Symmetry", "Choose the main structural symmetry. Prefer bilateral unless the prompt strongly suggests otherwise.",
      bilateral="Mirrored left and right anatomy", radial="Anatomy radiating around a center", asymmetric="Deliberately uneven anatomy"))

wave("proportions", "Proportions",
    S("hand_scale", "Hand size", "How large are the hands relative to the forearms?", "Very small", "Small", "Balanced", "Large", "Massive"),
    S("muzzle_length", "Muzzle projection", "How far does the face project from the cranium?", "Flat face", "Slight projection", "Moderate muzzle", "Long muzzle", "Very long snout"),
    S("brow", "Brow ridge", "How prominent is the brow or cranial ridge?", "Delicate", "Light", "Moderate", "Heavy", "Very heavy"),
    S("torso_length", "Torso length", "How long is the central torso relative to its width? Honor explicit long or compact wording.",
      "Extremely short torso", "Short torso", "Balanced torso", "Long torso", "Extremely elongated torso"),
    S("torso_width", "Torso width", "How wide is the torso itself?",
      "Very narrow torso", "Narrow torso", "Balanced torso", "Broad torso", "Extremely broad torso"),
    S("shoulder_width", "Shoulders", "How broad are the shoulders relative to the hips?",
      "Very narrow shoulders", "Narrow shoulders", "Balanced shoulders", "Broad shoulders", "Enormously broad shoulders"),
    S("hip_width", "Hips", "How broad are the hips or rear limb attachment area?",
      "Very narrow hips", "Narrow hips", "Balanced hips", "Broad hips", "Extremely broad hips"),
    S("arm_length", "Arm length", "How long are the arms relative to the torso?",
      "Tiny arms", "Short arms", "Balanced arms", "Long arms", "Extraordinary ground-reaching arms"),
    S("leg_length", "Leg length", "How long are the legs relative to the torso?",
      "Tiny legs", "Short legs", "Balanced legs", "Long legs", "Extremely long legs"),
    S("head_ratio", "Head ratio", "How large is the head relative to the body?",
      "Very small head", "Small head", "Balanced head", "Large head", "Enormous head"),
    S("neck_length", "Neck length", "How long and visually important is the neck?",
      "No distinct neck", "Short neck", "Ordinary neck", "Long neck", "Extraordinarily long neck"))

wave("appendages", "Appendages",
    N("has_wings", "Wings", "Does the accumulated concept include visible wings?"),
    N("has_tail", "Tail", "Does the accumulated concept include a visible tail?"),
    N("has_horns", "Horns", "Should this creature visibly have horns, antlers, pincers, or a horn-like crown?"),
    N("has_ears", "Ears", "Does the accumulated concept include prominent visible ears?"),
    N("has_fins", "Fins", "Does the accumulated concept include visible swimming fins or flippers?"),
    N("has_visible_eyes", "Visible eyes", "Does the accumulated concept include visible eyes?"))

wave("anatomy", "Anatomy",
    C("head_shape", "Head", "Choose the head geometry that best conveys the accumulated creature concept.",
      round="Round friendly head", blunt="Large blunt muzzle", long_snout="Long tapered snout", beaked="Strong beaked head",
      insectoid="Small insectoid head", angular="Sharp angular draconic head", hammer="Wide hammer-shaped head",
      hooded="Hooded mysterious head", indistinct="No strongly separate head"),
    C("face_structure", "Face structure", "Which facial architecture fits the resolved head?", human="Tall cranium, narrow jaw, small nose", ape="Heavy brow, broad muzzle, recessed eyes", muzzle="Cranium with projecting muzzle", beak="Cranium with beak", simple="Simple face without a muzzle"),
    S("horn_scale", "Horn size", "Relative size of horns or antlers if present.", "Tiny", "Small", "Balanced", "Large", "Monumental"),
    C("wing_count", "Wing count", "If wings are present, choose their requested or most coherent count.",
      two="Two wings", four="Four wings", six="Six wings"),
    C("wing_style", "Wing style", "If wings are present, choose their construction and silhouette.",
      bat="Membranous bat or dragon wings", feathered="Layered feathered wings", insect="Translucent insect wings",
      fin="Broad manta-like wing fins", crystal="Sharp crystalline wings"),
    S("wing_scale", "Wing scale", "If present, how large should the wings appear relative to the body?",
      "Tiny vestigial wings", "Small wings", "Balanced wings", "Large wings", "Enormous scene-dominating wings"),
    C("tail_style", "Tail", "If a tail is present, choose its strongest visual identity.",
      whip="Long tapering whip tail", armored="Segmented armored tail", fluffy="Large fluffy tail",
      feathered="Plumed feathered tail", fish="Forked fish tail", scorpion="Arched stinger tail",
      short="Short simple tail", tentacles="Fan of tail tentacles"),
    S("tail_length", "Tail length", "If present, how long should the tail appear?",
      "Tiny tail", "Short tail", "Balanced tail", "Long tail", "Extremely long sweeping tail"),
    C("horn_style", "Horns", "If horn-like structures are present, choose their requested or most coherent silhouette.",
      curved="Pair of curved horns", straight="Long straight horns", branching="Branching antlers",
      spiral="Spiral ram horns", pincers="Forward pincer-like horns", crown="Crown of many short horns"),
    C("ear_style", "Ears", "If prominent ears are present, choose their silhouette.",
      pointed="Tall pointed ears", round="Round ears", floppy="Long floppy ears", fin="Fin-like ears", feather="Feather-tuft ears"),
    C("eye_count", "Eyes", "Choose the visible eye count, honoring one-eye and no-visible-eye requests.",
      none="No visible eyes", one="One central eye", two="Two eyes", four="Four eyes", many="Cluster of many eyes"),
    C("hands", "Hands", "Which terminal structure fits the arms?",
      human="Five-fingered hands", grasping="Long-fingered grasping hands", paws="Paw-like hands",
      claws="Clawed hands or talons", webbed="Webbed hands", suction="Suction-cup tips", points="Fine insect points"),
    C("feet", "Feet", "Choose the terminal feet or limb tips.",
      human="Plantigrade human feet", grasping="Grasping primate feet", paws="Soft paws", claws="Sharp claws or talons", hooves="Cloven or solid hooves", webbed="Webbed feet",
      suction="Suction-cup tips", points="Fine insect points", tentacles="Tentacle tips"))

wave("material", "Base material & color",
    C("surface", "Surface", "Choose the dominant visible body covering or material. Honor explicit material words.",
      fur="Short dense fur", wool="Thick curly wool", scales="Overlapping reptile scales", feathers="Layered feathers",
      skin="Smooth organic skin", chitin="Glossy segmented chitin", shell="Hard plated shell",
      glass="Transparent or translucent glass", crystal="Faceted crystalline material", slime="Gelatinous slime",
      smoke="Living smoke or vapor"),
    C("primary_color", "Primary color", "Which unscoped color dominates the torso?", **COLORS),
    C("secondary_color", "Accent color", "Which unscoped color is the general accent?", **COLORS),
    C("hair_style", "Hair", "Which separate scalp-hair treatment fits the resolved head?", none="No separate scalp hair", short="Short scalp hair", long="Long flowing scalp hair", crest="A raised scalp crest"),
    C("clothing", "Clothing", "Which clothing treatment fits the accumulated concept?", none="No clothing", tunic="Fitted tunic and trousers", robe="Long robe"),
    C("finish", "Surface finish", "Which surface finish fits the accumulated concept?", matte="Diffuse matte", satin="Soft satin", gloss="Glossy reflective", luminous="Emissive luminous"),
    C("pattern", "Pattern", "Choose how color and surface detail are distributed.",
      veins="Branching luminous veins",
      solid="Mostly solid color", belly="Contrasting underside", spots="Bold spots", stripes="Strong stripes",
      gradient="Smooth color gradient", plates="Contrasting armored plates", runes="Glowing rune markings",
      iridescent="Iridescent shifting highlights", bioluminescent="Bioluminescent points and bands"),
    N("translucent", "Translucency", "Should the material visibly transmit light or appear transparent? Honor glass, transparent, translucent, or ghostly wording."))

wave("regional", "Regional detail",
    *[C(key, label, f"What color belongs to {label.lower()}? Use inherit unless `description` distinguishes this region.", inherit="Inherit the primary body color", **COLORS) for key, label in [
        ("leg_color", "Leg color"), ("arm_color", "Arm color"), ("back_color", "Back color"),
        ("belly_color", "Belly color"), ("face_color", "Face color"), ("eye_color", "Eye color"),
        ("horn_color", "Horn color"), ("claw_color", "Claw color"), ("wing_color", "Wing color"),
        ("tail_color", "Tail color"), ("hair_color", "Hair color"), ("clothing_color", "Clothing color"),
        ("marking_color", "Marking color")]],
    C("horn_finish", "Horn finish", "Finish of horns independently from the body. Preserve explicit matte black horns.", matte="Matte", satin="Satin", gloss="Glossy"),
    C("pattern_placement", "Marking placement", "Choose where the already selected pattern belongs. Keep veins distributed through the body and back patches on the back.", all="Across the body", back="Upper back", belly="Underside", limbs="Limbs only", face="Face only"))

wave("character", "Character",
    C("movement", "Movement", "Choose the movement quality suggested by anatomy and prompt.",
      walk="Balanced upright walk", climb="Agile climbing motion", knuckle_walk="Heavy knuckle-walking gait",
      prowl="Steady prowling gait", bound="Bouncy bounding gait", stalk="Careful stalking gait", scuttle="Rapid many-legged scuttle",
      slither="Fluid slithering motion", lumber="Heavy lumbering gait", flutter="Quick fluttering flight",
      soar="Slow powerful soaring", swim="Flowing swimming motion", float="Ethereal floating motion"),
    C("expression", "Expression", "Choose the face and pose expression that supports its temperament.",
      sweet="Sweet and endearing", alert="Bright and alert", stoic="Calm and stoic", proud="Proud and elevated",
      mischievous="Mischievous grin", fierce="Fierce glare", sleepy="Sleepy and soft", unreadable="Uncanny and unreadable"),
    C("adaptation", "Special detail", "Which optional visual adaptation fits the accumulated concept?",
      none="No extra adaptation", spines="A ridge of back spines", gills="External gills", antennae="Long sensory antennae",
      mane="A dramatic mane or ruff", glow="Glowing organs or markings", ice="Growing ice crystals",
      vents="Heat vents with ember light", extra_mouth="A small secondary mouth", orbs="Small floating orbiting orbs",
      whiskers="Long expressive whiskers", dorsal_sail="A tall dorsal sail"),
    S("strangeness", "Strangeness", "How far should the design depart from an ordinary recognizable animal?",
      "Completely familiar natural animal", "Mostly familiar with one unusual detail", "Balanced fantasy creature",
      "Highly unusual fantasy anatomy", "Surreal and astonishingly strange"))


# Declared below after the three dependency stages are assembled. Keeping a
# single authoritative map prevents historical execution order from becoming
# accidental semantic causality.
GENE_DEPENDENCIES: dict[str, tuple[str, ...]] = {}


VALIDITY = N(
    "is_creature_request", "Creature request",
    "Is the requested subject in `description` a being?",
)

# Structural primitives are independent of species. A six-legged mammal does
# not acquire insect joints merely because it has six legs.
def extend(id: str, **options: str) -> None:
    GENES[id] = replace(GENES[id], options={**GENES[id].options, **options})


extend("archetype", mammal="Other terrestrial mammal", marine_mammal="Aquatic mammal", hybrid="Mixed or invented lineage; retain all named source anatomies")
extend("archetype", bear="Bear or bear-like terrestrial mammal", dinosaur="Non-avian or feathered dinosaur")
extend("body_plan", centauroid="Horizontal lower torso plus upright upper torso; legs below, arms above",
       radial="Limbs radiate around a central body; star-like or radial organism",
       tentacular="Mantle body with a fan of flexible grasping arms, like a cephalopod")
extend("body_plan", quadruped="Horizontal torso bearing legs; usually four, but explicit counts may vary")
extend("stance", unguligrade="Hoof-bearing stance supported on the tips of elongated digits")
GENES["body_plan"] = replace(GENES["body_plan"], instructions=(
    "Which structural arrangement best fits `description`, `explicit_locks`, and the resolved anatomical sources?"))
COUNTS = {"none": "Zero", "one": "One", "two": "Two", "three": "Three", "four": "Four",
          "five": "Five", "six": "Six", "seven": "Seven", "eight": "Eight", "nine": "Nine",
          "ten": "Ten", "eleven": "Eleven", "twelve": "Twelve"}
for key in ("leg_count", "arm_count", "wing_count", "eye_count"):
    extend(key, **COUNTS)
for key in ("hands", "feet", "wing_style", "tail_style", "horn_style", "ear_style", "horn_finish"):
    extend(key, none="Not present")
GENES["arm_count"] = replace(GENES["arm_count"], instructions="How many separate grasping arms does `description` imply, excluding wings and weight-bearing legs?")
GENES["leg_count"] = replace(GENES["leg_count"], instructions="How many weight-bearing legs does `description` imply, excluding arms, fins, tentacles, and wings?")
GENES["has_horns"] = replace(GENES["has_horns"], instructions="Does the accumulated concept include visible horns or antlers?")
GENES["surface"] = replace(GENES["surface"], instructions="Which material or covering dominates the torso?")
GENES["translucent"] = replace(GENES["translucent"], instructions="Does the torso material visibly transmit light?")
GENES["archetype"] = replace(GENES["archetype"], instructions=(
    "Which broad lineage best anchors `description`?"
))
extend("head_shape", trunk="Head with a long flexible trunk", flat="Broad flattened head")
extend("tail_style", flukes="Paired horizontal cetacean tail flukes")
extend("surface", stone="Living stone or rock", bark="Bark or wood", metal="Exposed metal, ceramic, or mechanical panels")
extend("expression", tired="Visibly weary, tired, or exhausted")
extend("ear_style", fan="Broad fan-shaped ears")
extend("feet", pads="Broad columnar feet with small toenails")
GENES["has_tusks"] = N("has_tusks", "Tusks", "Does the accumulated concept include prominent projecting tusks?")
GENES["tusk_scale"] = S("tusk_scale", "Tusk size", "Relative prominence of projecting tusks if present.", "Tiny", "Small", "Moderate", "Large", "Enormous")
GENES["tusk_color"] = C("tusk_color", "Tusk color", "Color of the tusks only; natural ivory can be white or pale gold.", inherit="Inherit primary", **COLORS)
GENE_DEPENDENCIES.update(has_tusks=("archetype",), tusk_scale=("has_tusks", "head_ratio"), tusk_color=("has_tusks", "primary_color"))
GENES["arm_count"] = replace(GENES["arm_count"], instructions=GENES["arm_count"].instructions + " Count a limb serving as a wing only as a wing.")
GENES["leg_count"] = replace(GENES["leg_count"], instructions=GENES["leg_count"].instructions + " Count a limb serving as a wing only as a wing.")
SURFACES = GENES["surface"].options
for region in ("wing", "tail", "face", "leg", "arm"):
    key = f"{region}_surface"
    GENES[key] = C(key, f"{region.title()} covering", f"Select the material or covering of {region} only. Use inherit unless this part differs from the body. A glass wing must not make the body glass.", inherit="Same covering as body", **SURFACES)
    GENE_DEPENDENCIES[key] = ("surface", "body_plan")
for region in ("hand", "foot"):
    key = f"{region}_color"
    GENES[key] = C(key, f"{region.title()} color", f"Color of {region} only. Inherit from its limb unless explicitly different.", inherit="Inherit connected limb color", **COLORS)
    GENE_DEPENDENCIES[key] = ("primary_color", "arm_color" if region == "hand" else "leg_color")

# Visible regional values exist only when deterministic geometry consumes them.
# Left/right is anatomical side.  For side-view bodies the renderer maps the
# two depth layers to anatomical sides so asymmetry remains inspectable.
for region, label in (("left_leg", "Left-leg color"), ("right_leg", "Right-leg color"),
                      ("left_arm", "Left-arm color"), ("right_arm", "Right-arm color"),
                      ("left_hand", "Left-hand color"), ("right_hand", "Right-hand color"),
                      ("left_foot", "Left-foot color"), ("right_foot", "Right-foot color"),
                      ("left_eye", "Left-eye color"), ("right_eye", "Right-eye color"),
                      ("left_ear", "Left-ear color"), ("right_ear", "Right-ear color"),
                      ("left_wing", "Left-wing color"), ("right_wing", "Right-wing color"),
                      ("left_horn", "Left-horn color"), ("right_horn", "Right-horn color"),
                      ("front_leg", "Front-leg color"), ("rear_leg", "Rear-leg color"),
                      ("ear", "Ear color"), ("nose", "Nose color"), ("mouth", "Mouth color")):
    key = f"{region}_color"
    GENES[key] = C(key, label, f"Which color belongs only to the {region.replace('_', ' ')}?",
                     inherit="Inherit from the connected region", **COLORS)
GENES["ear_scale"] = S("ear_scale", "Ear size", "How large are the visible ears relative to the head?",
                         "Tiny", "Small", "Ordinary", "Large", "Enormous")
GENES["eye_scale"] = S("eye_scale", "Eye size", "How large are the visible eyes relative to the head?",
                         "Tiny", "Small", "Ordinary", "Large", "Enormous")
GENES["muzzle_width"] = S("muzzle_width", "Muzzle width", "How broad is the muzzle or projecting face relative to the head?",
                           "Very narrow", "Narrow", "Ordinary", "Broad", "Extremely broad")
GENES["limb_layout"] = C("limb_layout", "Limb construction", "Choose the physical construction of the limbs independently of their count. Six legs can be muscular reptile legs or thin arthropod joints; tentacles remain flexible.", muscular="Jointed muscular limbs", jointed="Thin angular arthropod limbs", tentacles="Flexible tapering tentacles", flippers="Broad swimming flippers")
GENES["wing_surface"] = replace(GENES["wing_surface"], instructions="What material covers the wings only? Use inherit only when it matches the torso covering.")
GENES["tail_surface"] = replace(GENES["tail_surface"], instructions="Which material or covering belongs only to the tail?")
# Five semantic stages. Questions within a stage see the same state and are
# independent; only a real state dependency creates the next request.
GENES["cranial_detail"] = C("cranial_detail", "Cranial detail", "Which cranial silhouette fits the resolved head?", plain="Plain skull silhouette", facial_disc="Forward-facing feather disc around the eyes")
extend("cranial_detail", casque="Tall cranial casque or bony/feathered crest")
GENES["foreleg_style"] = C("foreleg_style", "Foreleg specialization", "Which specialization fits the front pair of walking legs?", walking="Ordinary walking front legs", raptorial="Folded, spined grasping front legs")
GENES["wing_pose"] = C("wing_pose", "Wing rest position", "Which wing pose fits the requested action or resting state?", folded="Folded along the trunk", spread="Extended for flight or display")
GENES["anatomy_family"] = C("anatomy_family", "Anatomical family", "Which reusable skeletal construction family best fits the main torso in `description`?", **{k:v["label"] + ": " + v["guidance"] for k,v in FAMILIES.items()})
GENES["anatomy_mode"] = C("anatomy_mode", "Anatomy rules", "Does `description` alter the selected family's ordinary physical topology or embodiment?", natural="Natural family anatomy; code enforces its invariants", modified="Explicit, hybrid, mechanical, or invented anatomical changes")
_slot_options = {key: value["label"] for key, value in FAMILIES.items()}
GENES["head_family"] = C("head_family", "Head source family", "Which anatomical family supplies the skull, jaw or beak for this composite? Choose from the named head source; do not average it with the trunk.", **_slot_options)
GENES["body_family"] = C("body_family", "Body source family", "Which anatomical family supplies the main spine and torso for this composite?", **_slot_options)
GENES["limb_family"] = C("limb_family", "Limb source family", "Which anatomical family supplies the walking legs, arms, hands and feet for this composite?", **_slot_options)
GENES["appendage_family"] = C("appendage_family", "Appendage source family", "Which anatomical family supplies wings, tail, horns, fins or other major appendages for this composite?", **_slot_options)
# Presence is a Noul judgment. Natural family contracts and explicit locks often
# derive it without a question; modified/composite cases preserve both outcomes.
PRESENCE_GENE_IDS = ("has_wings", "has_tail", "has_horns", "has_tusks", "has_ears", "has_fins", "has_visible_eyes")

GENES["concept_type"] = C("concept_type", "Concept route", "What kind of creature concept does `description` express?",
    ordinary="One named real animal with no requested changes",
    described="One coherent real-animal-style organism described through traits or ecological requirements, without needing a species name",
    modified="One real animal with altered appearance, proportions or extra appendages, retaining a single underlying anatomy",
    hybrid="An explicit combination of anatomical source animals or source families",
    invented="An invented, mythical or fantasy organism",
    unclear="The intended creature concept cannot be determined")
GENES["needs_morphology"] = N("needs_morphology", "Implied morphology", "Does `description` imply recognizable proportions or body shape beyond the broad family defaults, either through functional/ecological requirements or through a named animal whose distinctive silhouette depends on those proportions?")
GENES["needs_appearance"] = N("needs_appearance", "Characteristic appearance", "Does recognizing or coherently depicting `description` depend on characteristic coloration, patterning, or a head/neck silhouette feature beyond a neutral family default? Answer yes for a strongly implied real-animal phenotype or an invented concept needing creative appearance; answer no for a generic family request.")
GENES["neck_adornment"] = C("neck_adornment", "Neck adornment", "Which reusable head-to-neck silhouette feature best fits `description`?", none="No distinct neck adornment", mane="Full mane framing the head and neck", ruff="Compact fur or feather ruff around the neck", frill="Broad membrane or feather frill behind the head")
GENES["neck_adornment_scale"] = S("neck_adornment_scale", "Neck adornment size", "How visually prominent is the selected mane, ruff, or frill?", "Subtle", "Small", "Moderate", "Large", "Dominant silhouette feature")
# --- v4: which real animals this resembles, and how it lives ---------------
_all_species = species_options()
GENES["species_like"] = C("species_like", "Closest real animal", "Which real animal does the whole body in `description` most resemble?", **_all_species)
GENES["head_like"] = C("head_like", "Head likeness", "Which real animal does the head in `description` most resemble?", **_all_species)
GENES["coat_like"] = C("coat_like", "Coat likeness", "Which real animal's fur, feathers or skin colouring does `description` most resemble?", **_all_species)
GENES["limb_like"] = C("limb_like", "Leg likeness", "Which real animal do the legs and feet in `description` most resemble?", **_all_species)
GENES["appendage_like"] = C("appendage_like", "Appendage likeness", "Which real animal supplies the horns, antlers, wings, tail or stinger named in `description`?", **_all_species)
GENES["habitat"] = C("habitat", "Habitat", "Which habitat does `description` place this creature in?", unspecified="No habitat is stated or implied",
    forest="Forest or woodland", savanna="Savanna", grassland="Grassland, meadow or farmland", desert="Desert or dry scrub", mountain="Mountain or cliff", tundra="Open snow, ice or tundra",
    swamp="Swamp, marsh or wetland", river="River or lake", coast="Sea coast", ocean="Open sea", cave="Cave or underground", ruins="Ruins or an abandoned building", urban="Town or home")
GENES["climate"] = C("climate", "Climate or season", "Which climate or season does `description` state or imply?", unspecified="No climate or season is stated or implied",
    arctic="Polar cold", cold="Cold climate or winter", temperate="Mild climate, spring or autumn", hot="Hot and dry climate or summer", tropical="Hot and humid climate")
GENES["diet"] = C("diet", "Way of feeding", "Which way of feeding does `description` state or imply?", unspecified="No way of feeding is stated or implied",
    meat="Hunts or eats meat", fish="Eats fish", insects="Eats insects", plants="Grazes, browses or eats plants", omnivore="Eats both plants and meat")
GENES["life_stage"] = C("life_stage", "Age", "Which age does `description` state or imply?", unspecified="No age is stated or implied", young="Cub, pup, calf, chick or juvenile", adult="Adult in its prime", old="Old or ageing")
GENES["lifestyle"] = C("lifestyle", "Way of moving through life", "Which way of life does `description` state or imply?", unspecified="No way of life is stated or implied",
    stealth="Stalks, hides or ambushes", sprinting="Short fast chases or flight", endurance="Long-distance travel", climbing="Climbs trees or rocks", burrowing="Digs or lives in burrows", swimming="Swims", soaring="Flies or soars", guarding="Stands its ground, guards or fights")
GENES["condition"] = C("condition", "Body condition", "Which body condition does `description` state or imply?", unspecified="No condition is stated or implied",
    pristine="Healthy and sleek", scarred="Scarred or battle-worn", thin="Thin, starved or gaunt", wet="Wet or soaked", muscular="Strong or heavily muscled", fat="Fat or well fed")
# --- v5: what the creature does and needs. Code turns these answers into anatomy. ---
GENES["role"] = C("role", "Way of life", "What does the creature in `description` mainly do?", ambusher="Hides and strikes at close range", chaser="Runs prey down", scavenger="Finds and eats remains", grazer="Eats plants and watches for danger", gatherer="Searches for small food", guardian="Protects a place, a person or a thing", companion="Keeps others company", wanderer="Travels without settling", lurker="Waits, watches and is rarely seen", ruler="Dominates everything around it")
GENES["medium"] = C("medium", "Where its body works", "Through what must the body in `description` move?", land="Firm ground", shallow_water="Shallow water, mud or flooded places", deep_water="Deep open water", air="Air", treetops="Branches", underground="Soil or tight tunnels", cliffs="Steep rock or walls")
GENES["light_level"] = C("light_level", "Light it lives in", "How much light does the creature in `description` live in?", bright="Full daylight", dappled="Broken light under cover", dusk="Twilight or gloom", night="Night", lightless="Total darkness")
GENES["main_sense"] = C("main_sense", "Leading sense", "Which sense would the creature in `description` depend on most?", sight="Daylight sight", night_sight="Sight in very little light", hearing="Hearing", smell="Smell", touch="Touch or whiskers", echolocation="Echoes of its own calls", vibration="Vibration through ground or water")
GENES["mouth"] = C("mouth", "Work of the mouth", "What must the mouth in `description` do?", tear="Bite and tear flesh", crush="Crush bone, shell or stone", hook="Grip and rip with a hooked tip", graze="Crop plants", probe="Reach into narrow places", strain="Sieve food from water or mud", swallow="Swallow food whole")
GENES["defence"] = C("defence", "Defence", "How would the creature in `description` defend itself?", teeth_claws="Teeth and claws", horns="Horns or antlers", armour="Armour", spines="Spines", venom="Venom", grip="Crushing grip", size="Sheer size", hiding="Not being seen", speed="Escape", display="Looking terrifying")
GENES["contact"] = C("contact", "Grip", "What must the feet or limb ends in `description` do?", pads="Tread quietly", claws="Hook into prey, bark or earth", hooves="Run on hard open ground", webbed="Push against water or mud", suckers="Cling to smooth wet surfaces", hands="Hold and handle things")
GENES["bearing"] = C("bearing", "Bearing", "How does the creature in `description` hold itself?", low="Low, close to the ground", level="Level and ordinary", high="Head high", reared="Raised at the front, towering")
GENES["display"] = C("display", "Purpose of its colours", "What should the colours in `description` achieve?", hide="Blend into its surroundings", warn="Warn others away", attract="Attract or impress", glow="Make its own light", plain="Nothing in particular")
GENES["menace"] = S("menace", "Menace", "How frightening would the creature in `description` look to an animal facing it?", "Harmless", "Slightly unsettling", "Commands caution", "Frightening", "Terrifying")
GENES["comfort"] = S("comfort", "Comfort", "How comforting would the creature in `description` look to a child?", "Repellent", "Cold", "Neutral", "Friendly", "Deeply comforting")
GENES["wear"] = S("wear", "Wear", "How worn by time and weather is the body in `description`?", "New and flawless", "Healthy", "Weathered", "Old and marked", "Ancient, eroded and overgrown")
GENES["quickness"] = S("quickness", "Quickness", "How fast does the body in `description` need to move?", "Almost still", "Slow", "Ordinary", "Fast", "Extremely fast")
LIFE_GENE_IDS = ("role", "medium", "light_level", "main_sense", "mouth", "defence", "contact", "bearing", "display", "menace", "comfort", "wear", "quickness")
LIKENESS_GENE_IDS = ("species_like", "head_like", "coat_like", "limb_like", "appendage_like")
ECOLOGY_GENE_IDS = ("habitat", "climate", "diet", "life_stage", "lifestyle", "condition")

_concept = "concept_type needs_morphology needs_appearance " + " ".join(LIFE_GENE_IDS) + " archetype anatomy_family temperament size bulk strangeness"
_routing = "anatomy_mode head_family body_family limb_family appendage_family species_like habitat climate diet life_stage lifestyle condition"
_structure = "body_plan has_wings has_tail has_horns has_tusks has_ears has_fins has_visible_eyes surface primary_color secondary_color neck_adornment finish translucent head_like coat_like limb_like appendage_like"
_morphology = "body_shape posture stance leg_count arm_count segmentation symmetry limb_layout muzzle_length brow torso_length torso_width shoulder_width hip_width head_ratio neck_length"
_detail = "head_shape face_structure muzzle_width cranial_detail foreleg_style wing_pose horn_scale tusk_scale wing_count wing_style wing_scale tail_style tail_length horn_style ear_style ear_scale eye_count eye_scale hands feet hand_scale arm_length leg_length neck_adornment_scale hair_style clothing pattern face_surface leg_surface arm_surface wing_surface tail_surface leg_color left_leg_color right_leg_color front_leg_color rear_leg_color arm_color left_arm_color right_arm_color hand_color left_hand_color right_hand_color foot_color left_foot_color right_foot_color back_color belly_color face_color ear_color left_ear_color right_ear_color nose_color mouth_color eye_color left_eye_color right_eye_color horn_color left_horn_color right_horn_color tusk_color claw_color wing_color left_wing_color right_wing_color tail_color hair_color clothing_color marking_color horn_finish pattern_placement movement expression adaptation"
GATE_GENE_IDS = tuple(_concept.split())

# Re-author dependencies as semantic causality, not historical execution order.
_concept_ids = set(_concept.split())
_structure_ids = set(_structure.split())
_morphology_ids = set(_morphology.split())
for _key in _concept_ids:
    GENE_DEPENDENCIES[_key] = ()
for _key in _routing.split():
    GENE_DEPENDENCIES[_key] = () if _key in ECOLOGY_GENE_IDS else ("concept_type", "anatomy_family", "needs_morphology")
for _key in _structure_ids:
    if _key == "body_plan":
        GENE_DEPENDENCIES[_key] = ("anatomy_family", "body_family", "limb_family", "anatomy_mode")
    elif _key.startswith("has_"):
        GENE_DEPENDENCIES[_key] = ("appendage_family", "anatomy_mode")
    elif _key in LIKENESS_GENE_IDS:
        GENE_DEPENDENCIES[_key] = ("concept_type", "species_like", {"head_like": "head_family", "coat_like": "body_family", "limb_like": "limb_family", "appendage_like": "appendage_family"}[_key])
    elif _key == "surface":
        GENE_DEPENDENCIES[_key] = ("body_family", "anatomy_mode")
    elif _key == "neck_adornment":
        GENE_DEPENDENCIES[_key] = ("head_family", "needs_appearance")
    elif _key in {"primary_color", "secondary_color"}:
        GENE_DEPENDENCIES[_key] = ("archetype", "anatomy_mode", "needs_appearance")
    else:
        GENE_DEPENDENCIES[_key] = ("archetype", "anatomy_mode")
for _key in _morphology_ids:
    parents = {
            "body_shape": ("body_plan", "body_family", "bulk"),
            "posture": ("body_plan", "body_family"), "stance": ("body_plan", "limb_family"),
            "leg_count": ("body_plan", "limb_family", "anatomy_mode"),
            "arm_count": ("body_plan", "limb_family", "anatomy_mode"),
            "segmentation": ("body_plan", "body_family"), "symmetry": ("body_plan", "anatomy_mode"),
            "limb_layout": ("body_plan", "limb_family"),
            "muzzle_length": ("head_family", "size"),
            "brow": ("head_family",), "torso_length": ("body_plan", "body_family", "size"),
            "torso_width": ("body_plan", "body_family", "bulk"),
            "shoulder_width": ("body_plan", "limb_family", "bulk"),
            "hip_width": ("body_plan", "limb_family", "bulk"),
            "head_ratio": ("body_plan", "head_family", "size"),
            "neck_length": ("body_plan", "body_family", "size"),
        }.get(_key, ("anatomy_family", "anatomy_mode", "body_plan"))
    GENE_DEPENDENCIES[_key] = tuple(parents)
for _key in _detail.split():
    parents = {
        "head_shape": ("head_family", "head_ratio"), "face_structure": ("head_family",),
        "cranial_detail": ("head_family",), "foreleg_style": ("limb_family", "leg_count"),
        "wing_pose": ("has_wings", "posture"), "horn_scale": ("has_horns", "head_ratio"),
        "tusk_scale": ("has_tusks", "head_ratio"), "wing_count": ("has_wings",),
        "wing_style": ("has_wings", "appendage_family", "surface"), "wing_scale": ("has_wings", "size"),
        "tail_style": ("has_tail", "appendage_family"), "tail_length": ("has_tail", "body_plan"),
        "horn_style": ("has_horns", "appendage_family"), "ear_style": ("has_ears", "head_family"),
        "ear_scale": ("has_ears", "head_ratio"), "muzzle_width": ("head_family", "head_ratio"),
        "eye_count": ("has_visible_eyes", "symmetry"), "eye_scale": ("has_visible_eyes", "head_ratio"), "hands": ("arm_count", "limb_family"),
        "feet": ("leg_count", "limb_family"), "hand_scale": ("arm_count", "limb_family", "size"),
        "arm_length": ("arm_count", "body_plan", "limb_family", "size"),
        "leg_length": ("leg_count", "body_plan", "limb_family", "size"),
        "movement": ("body_plan", "stance", "leg_count", "arm_count", "has_wings", "has_fins"),
        "expression": ("temperament", "has_visible_eyes"), "adaptation": ("body_plan", "surface", "strangeness", "neck_adornment"),
        "pattern": ("surface", "primary_color", "secondary_color", "needs_appearance"), "hair_style": ("head_family", "surface"),
        "neck_adornment_scale": ("neck_adornment", "head_ratio"),
        "clothing": ("body_plan", "archetype"), "pattern_placement": ("body_plan",),
    }.get(_key)
    if parents is None:
        if _key.startswith("wing_"): parents = ("has_wings", "surface")
        elif _key.startswith("tail_"): parents = ("has_tail", "surface")
        elif _key.startswith("horn_"): parents = ("has_horns", "surface")
        elif _key.startswith("tusk_"): parents = ("has_tusks", "surface")
        elif _key.startswith(("leg_", "left_leg_", "right_leg_", "front_leg_", "rear_leg_", "foot_", "left_foot_", "right_foot_")): parents = ("leg_count", "primary_color", "surface")
        elif _key.startswith(("arm_", "hand_", "left_arm_", "right_arm_", "left_hand_", "right_hand_")): parents = ("arm_count", "primary_color", "surface")
        elif _key.startswith(("eye_", "ear_", "left_eye_", "right_eye_", "left_ear_", "right_ear_", "nose_", "mouth_", "face_")): parents = ("head_family", "primary_color", "surface")
        elif _key.startswith(("left_wing_", "right_wing_")): parents = ("has_wings", "primary_color", "surface")
        elif _key.startswith(("left_horn_", "right_horn_")): parents = ("has_horns", "primary_color", "surface")
        else: parents = ("primary_color", "surface")
    GENE_DEPENDENCIES[_key] = tuple(parents)

_schedule = [
    ("concept", "Concept & construction grammar", _concept),
    ("routing", "Relevant anatomical sources", _routing),
    ("structure", "Structure, presence & material", _structure),
    ("morphology", "Morphology & proportions", _morphology),
    ("detail", "Anatomy, regions & behavior", _detail),
]
WAVES[:] = [(id, label, tuple(GENES[key] for key in keys.split())) for id, label, keys in _schedule]
MUTABLE_GENE_IDS = tuple(GENES)


def public_schema() -> dict:
    return {
        "waves": [{"id": wid, "label": label,
                   "genes": [{"id": g.id, "label": g.label, "primitive": g.primitive,
                              "options": g.options, "scale": g.scale,
                              "depends_on": GENE_DEPENDENCIES.get(g.id, ())} for g in genes]}
                  for wid, label, genes in WAVES],
        "mutable": [{"id": gid, "label": GENES[gid].label} for gid in MUTABLE_GENE_IDS],
        "nominal_combinations": nominal_combinations(),
    }


def nominal_combinations() -> int:
    """Conservative finite-space size; scores/nouls count only their visible authored states."""
    sizes = []
    for gene in GENES.values():
        sizes.append(len(gene.options) if gene.options else (len(gene.scale or ()) if gene.primitive == "score" else 2))
    return reduce(mul, sizes, 1)
