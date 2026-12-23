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
    asked: tuple[str, ...] | None = None          # options worth asking about; the others stay valid for older creatures
    boundary: dict[str, str] | None = None        # what counts as yes and what counts as no, for a Noul

    def question(self) -> dict:
        question = {"type": self.primitive, "instructions": self.instructions}
        if self.primitive == "choice":
            question["criteria"] = {k: v for k, v in self.options.items() if not self.asked or k in self.asked}
        elif self.primitive == "noul" and self.boundary:
            question["criteria"] = self.boundary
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


VALIDITY = replace(N(
    "is_creature_request", "Creature request",
    "Someone is asked which creature they would like to see, and answers with `description`. Can a creature be made from that answer?"), boundary={
    "true": "It names or describes a being, or a thing, a mood, a memory or an idea that can be imagined as one, such as loneliness or a toaster",
    "false": "It asks for something else, such as a text, an answer, a recipe or a program, or it means nothing at all"})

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
MOVE_GENE_IDS = ("move_walk", "move_swim", "move_crawl", "move_fly")
WHOLE_GENE_IDS = ("feature", "wrongness", "believable")


# --- v6: every question rewritten from what the builder needs ----------------
def ask(id: str, instructions: str, **options: str) -> None:
    """Reword a choice. Only the options given here are offered; older options stay valid in saved creatures."""
    GENES[id] = replace(GENES[id], instructions=instructions, options={**GENES[id].options, **options}, asked=tuple(options))


def grade(id: str, instructions: str, *scale: str) -> None:
    GENES[id] = replace(GENES[id], instructions=instructions, scale=scale)


# Named details: asked only when the user describes that part in words code cannot read.
for _part, _name in (("eye", "eyes"), ("horn", "horns or antlers"), ("wing", "wings"), ("tail", "tail")):
    GENES[f"{_part}_color"] = replace(GENES[f"{_part}_color"], instructions=f"Which colour does `description` give the {_name} of the creature?",
                                      options={**GENES[f"{_part}_color"].options, "inherit": f"None: no colour is given for the {_name}"})
grade("horn_scale", "How big are the horns or antlers of the creature in `description`?", "Tiny stubs", "Small", "Ordinary, or nothing is said about their size", "Large", "Enormous, bigger than the head")
grade("tail_length", "How long is the tail of the creature in `description`?", "A tiny stub", "Short", "Ordinary, or nothing is said about its length", "Long", "Extremely long, longer than the body")
grade("wing_scale", "How big are the wings of the creature in `description`?", "Tiny, useless for flight", "Small", "Ordinary, or nothing is said about their size", "Large", "Enormous, dwarfing the body")
grade("ear_scale", "How big are the ears of the creature in `description`?", "Tiny", "Small", "Ordinary, or nothing is said about their size", "Large", "Enormous, bigger than the face")
grade("eye_scale", "How big are the eyes of the creature in `description`?", "Tiny", "Small", "Ordinary, or nothing is said about their size", "Large", "Enormous, filling the face")

ask("role", "What does the creature in `description` mainly do?",
    ambusher="Hides, stalks or lies in wait and strikes at close range", chaser="Runs, swims or flies its prey down in the open",
    guardian="Protects or watches over a place, a person or a thing", companion="Keeps people or others company, comforts or helps them",
    grazer="Feeds quietly on plants or small food and hunts nothing large", wanderer="None of these is stated or implied")
ask("medium", "Where does the creature in `description` spend most of its life?",
    land="On the ground, in trees, on rock or in the air", shallow_water="In a swamp, river, shallows or on a wet shore", deep_water="Under water: in the sea, a deep lake or a flooded place", underground="In soil, tunnels or caves")
ask("light_level", "How much light is there where the creature in `description` lives?",
    bright="Daylight, including shade under trees", dusk="Gloom, twilight or murky water", night="Night with a moon or stars", lightless="No light at all")
ask("main_sense", "What does the creature in `description` find its way and its food with?",
    sight="Its eyes. Also when nothing suggests another sense", hearing="Its ears, including echoes of its own calls", smell="Its nose", touch="Touch, whiskers or vibrations, because it is dark, buried, in a web or in murky water")
ask("mouth", "What is the mouth of the creature in `description` built to do?",
    tear="Bite and tear flesh, with fangs", crush="Crush bone, shell or stone, with a short heavy jaw", hook="Grip and rip, with a hooked beak",
    graze="Crop grass and leaves, with a long face", probe="Reach into narrow holes or flowers, with a long thin snout", swallow="Gulp food whole or sieve it from water, with a wide mouth")
ask("defence", "Which of these does `description` give the creature, or clearly need?",
    hiding="None of these", teeth_claws="Large teeth or claws", horns="Horns or antlers", armour="Armour plates or a shell", spines="Spines", size="Sheer size and weight")
ask("contact", "What are the ends of the limbs of the creature in `description` made for?",
    pads="Stepping quietly, or nothing special", claws="Hooking into prey, bark or earth", hooves="Running on hard open ground", webbed="Pushing against water or mud", suckers="Clinging with suckers, like an octopus or a tree frog")
ask("bearing", "How does the creature in `description` carry its body?",
    level="Level and relaxed. Also when the words suggest nothing else", low="Low and close to the ground, because it stalks, creeps or squeezes through", high="Head raised, because it is proud, watchful or on guard", reared="Front of the body lifted off the ground, because it threatens or towers over others")
ask("display", "What do the colours of the creature in `description` do for it?",
    hide="Help it disappear into its surroundings", warn="Make others notice it: to warn, threaten or impress", plain="Neither is suggested")
grade("menace", "How would another animal react on meeting the creature in `description`?",
      "It would come closer", "It would ignore it", "It would keep its distance", "It would run away", "It would freeze in terror")
grade("comfort", "How would a small child react on meeting the creature in `description`?",
      "Scream and run", "Hide behind a parent", "Stare from a distance", "Smile and come closer", "Hug it and feel safe")
grade("wear", "How old and worn does the body of the creature in `description` look?",
      "New and flawless, or freshly born", "Healthy, with nothing about age or wear stated", "Weathered: scuffed, faded or scratched", "Old and marked: cracked, scarred or eroded", "Ancient: crumbling or overgrown")
grade("quickness", "How fast is the creature in `description` when it moves?",
      "It hardly moves at all", "Slow, like a tortoise", "Ordinary, like a walking dog", "Fast, like a galloping horse", "A blur, like a diving falcon")
grade("size", "How big is the creature in `description`?",
      "Fits in a hand, like a mouse", "Like a cat or a fox", "Like a person, a lion or a horse", "Like an elephant", "Like a house or a whale")
grade("bulk", "How heavily is the creature in `description` built for its size?",
      "Spindly, like a heron or a stick insect", "Lean, like a greyhound or a deer", "Medium, like a wolf or a lion", "Heavy, like a bear or a bull", "Massive, like a hippopotamus")
ask("habitat", "Which place does `description` put the creature in?", **{**{k: v for k, v in GENES["habitat"].options.items()}, "unspecified": "No place is stated or implied", "ruins": "Ruins, a sunken or abandoned building, a church, a temple or a graveyard"})
ask("climate", "Which climate or season does `description` state or imply?", **{k: v for k, v in GENES["climate"].options.items() if k != "temperate"})
ask("life_stage", "Which age does `description` give the creature itself?", unspecified="No age is stated, or it is an adult", young="Cub, pup, chick or juvenile", old="Old or ageing")
ask("condition", "Which body condition does `description` give the creature itself?", **{k: v for k, v in GENES["condition"].options.items() if k != "pristine"} | {"unspecified": "None of these is stated or implied"})
ask("surface", "What covers the body of the creature in `description`?",
    fur="Fur or hair", feathers="Feathers", scales="Scales, like a snake or a fish", skin="Bare skin, like a dolphin, a frog or a person", chitin="A hard shell or armour, like a beetle or a crab",
    stone="Stone", bark="Wood or bark", metal="Metal or machine parts", glass="Clear glass or ice", crystal="Cut crystal or gems", slime="Slime or jelly", smoke="Smoke, shadow or mist")
_plain_colours = {"crimson": "Red", "ember": "Red-orange", "orange": "Orange", "gold": "Gold", "yellow": "Yellow", "emerald": "Green", "teal": "Blue-green", "cobalt": "Blue", "navy": "Very dark blue", "violet": "Purple", "pink": "Pink", "white": "White", "silver": "Silver", "gray": "Gray", "charcoal": "Dark gray", "black": "Black", "brown": "Brown", "tan": "Sand or pale brown"}
ask("primary_color", "Which colour covers most of the body of the creature in `description`?", **_plain_colours)
ask("secondary_color", "Which second colour marks the belly and edges of the creature in `description`?", **_plain_colours)
ask("pattern", "Which markings does the coat or skin of the creature in `description` have?", solid="None, or not suggested", stripes="Stripes", spots="Spots")
ask("neck_adornment", "What frames the neck of the creature in `description`?", none="Nothing, or not suggested", mane="A long mane, like a lion's", ruff="A short thick collar of fur or feathers")
ask("leg_count", "How many legs does the creature in `description` stand on?", four="Four, or no other number is suggested", six="Six, like an insect", eight="Eight, like a spider")
ask("tail_style", "Which tail, if any, fits the creature in `description`?",
    none="No tail", short="A short stub", whip="Long and thin, like a lion's or a rat's", fluffy="A full brush, like a fox's", feathered="A fan of feathers", fish="A fish's upright fin", flukes="A whale's flat flukes", scorpion="A jointed tail ending in a sting", armored="A thick heavy tail, like a crocodile's")
ask("wing_style", "Which wings would the creature in `description` have?", bat="Skin stretched over long fingers, like a bat's", feathered="Feathers, like a bird's", insect="Thin clear panes, like a dragonfly's")
ask("horn_style", "Which horns would the creature in `description` have?", curved="A curved pair, like a bull's", straight="Long and straight, like an oryx's", branching="Branching antlers, like a stag's", spiral="Coiled, like a ram's", crown="A crown of many short horns")
grade("neck_length", "How long is the neck of the creature in `description`?", "No neck: the head sits on the shoulders, like a frog", "Short, like a bear", "Ordinary, like a wolf", "Long, like a horse", "Very long, like a giraffe or a swan")
grade("leg_length", "How long are the legs of the creature in `description`?", "Belly almost on the ground, like a crocodile", "Short, like a badger", "Ordinary, like a wolf", "Long, like a deer", "Stilts, like a giraffe or a crane")
grade("torso_length", "How long is the body of the creature in `description`, without neck and tail?", "Almost round, like a toad", "Short and compact, like a cat sitting", "Ordinary, like a wolf", "Long, like a crocodile", "Very long, like a weasel or a dragon")
grade("head_ratio", "How big is the head of the creature in `description` compared with its body?", "Tiny, like an ostrich", "Small, like a horse", "Ordinary, like a wolf", "Big, like a lion cub", "Huge, like an owl or a cartoon")

GENES["temperament"] = replace(GENES["temperament"], instructions="Which temper fits the creature in `description` best?")

# Four separate amounts instead of one forced way of moving.
GENES["move_walk"] = S("move_walk", "Walking", "How much does the creature in `description` walk or run on legs?", "Never", "A few clumsy steps", "Sometimes, between other ways of moving", "Most of the time", "All the time: its body is built for it")
GENES["move_swim"] = S("move_swim", "Swimming", "How much does the creature in `description` swim?", "Never", "Only to cross water", "Often, but it also lives out of water", "Most of the time", "All the time: it never leaves the water")
GENES["move_crawl"] = S("move_crawl", "Crawling", "How much does the creature in `description` crawl, creep or slither with its body on a surface?", "Never", "Only to squeeze through or hide", "Sometimes, between other ways of moving", "Most of the time", "All the time: it has no other way to move")
GENES["move_fly"] = S("move_fly", "Flying", "How much does the creature in `description` fly?", "Never: it has no wings", "It has wings but barely leaves the ground", "Short flights", "Most of the time", "All the time: it lives in the air")

GENES["body_scheme"] = C("body_scheme", "Body scheme", "How is the whole body of the creature in `description` organised?",
    standing_on_legs="A level trunk carried on four or more legs, like a horse, a lizard or a beetle. Not for bodies whose limbs are boneless arms, and not for two legs",
    upright_two_legs="An upright trunk on two legs with two arms, like a person or an ape. Not for birds",
    ring_of_arms="Soft arms spreading in a ring from one centre, like an octopus or a starfish, with a head above them. Not for jointed legs",
    long_limbless="One long body without limbs, like a snake, an eel or a worm. Not for lizards or fish with fins",
    swimmer="A smooth body with fins or flippers and a driving tail, like a fish, a seal or a whale. Not for animals that only sometimes swim",
    stacked_torso="A second, upright trunk with arms rising from the front of a body that walks on four or more legs, like a centaur. Not for one trunk that merely rears up",
    winged_two_legs="A short trunk on two legs whose front limbs are wings, like a bird or a bat. Not for four-legged bodies that also have wings")
GENES["cross_kind"] = C("cross_kind", "Kind of cross", "How are the animals or people that make up the creature in `description` combined?",
    none="They are not combined: its body is one single animal or being, and any others are only mentioned",
    stacked="One half on top of another: the upper body of one rises from the lower body of another, like a centaur or a mermaid. Not for a single borrowed head, wing or tail",
    swapped="One body with whole parts exchanged, such as the head, the wings, the limbs or the tail, like a griffin. Each part is recognisably one animal",
    blended="Mixed all the way through, like a werewolf. No single part is recognisably one animal")
from .crosses import HUMAN, MIX, OWNERS, animals as _animals
_owner_text = {
    "owner_head": ("Head", "Whose head does the creature in `description` have: skull, face, ears and eyes?"),
    "owner_torso": ("Chest and trunk", "Whose chest and shoulders does the creature in `description` have, directly below the neck?"),
    "owner_front_limbs": ("Front limbs", "Whose arms or front legs does the creature in `description` have?"),
    "owner_hind_limbs": ("Hind limbs", "Whose limbs carry the back or lower body of the creature in `description`?"),
    "owner_skin": ("Skin", "Whose skin, fur, feathers or scales cover most of the creature in `description`?"),
    "owner_tail": ("Tail", "Whose tail does the creature in `description` have?"),
    "owner_extras": ("Wings and horns", "Whose wings or horns does the creature in `description` have?"),
    "owner_posture": ("Posture", "Whose way of standing does the creature in `description` have?"),
    "owner_behaviour": ("Behaviour", "Whose way of moving and behaving does the creature in `description` have?"),
}
for _key, (_label, _text) in _owner_text.items():
    GENES[_key] = Gene(_key, _label, "choice", _text, options={**_animals(), MIX: "Halfway between them, not recognisably one", "none": "None of them"})
GENES["cross_seam"] = C("cross_seam", "Where the cross happens", "Where on the body does one of the animals or people in `built_from` turn into another on the creature in `description`?",
    neck="At the neck: the head is one, everything below it another", shoulders="At the shoulders or chest: the front of the body is one, the back another",
    waist="At the waist or belly: everything above is one, everything below another", hips="At the hips: only the hind legs or the tail are another",
    scattered="In several separate places, or everywhere at once")
GENES["cross_spread"] = S("cross_spread", "How far the cross spreads", "How far do the hair, skin or feathers of one of the animals in `built_from` reach into the other on the creature in `description`?",
    "Only about a hand's width at the join", "As far as the next joint", "Half of the neighbouring part: half the neck or half the flank", "Most of the body, fading towards the far ends", "The whole body, from nose to tail")
GENES["feature"] = C("feature", "What nobody forgets", "What would people remember first after seeing the creature in `description`?",
    eyes="Its eyes", mouth="Its mouth, teeth or beak", limbs="Its legs, arms or tentacles: their number, length or shape", skin="What its body is covered with or made of", silhouette="Its whole outline or size, more than any single part",
    crown="Its horns, antlers, ears or crest", tail="Its tail", wings="Its wings")
GENES["wrongness"] = C("wrongness", "What feels wrong", "What about the body of the creature in `description` should feel wrong to someone who looks at it?",
    nothing="Nothing: it should look like a natural, healthy animal", too_many="It has more of something than an animal should, such as legs, eyes or arms", too_still="It keeps too still, or stares",
    wrong_place="A body part of one animal sits where another animal has something else", wrong_size="Some part is far too big, too long or too small", missing_part="Something every animal has is missing, such as eyes or a face", wrong_material="It is made of something that should not be alive, such as stone or glass")
GENES["believable"] = C("believable", "What must stay believable", "What must look completely real for the creature in `description` to work?",
    face="Its face and expression, so that one can feel with it or read it", weight_and_joints="Its weight and joints, so that it could really stand and move", skin="Its surface close up: hair, scales, stone or wet skin",
    movement="The way it moves", proportions="Its proportions, so that it reads at once as the animal that was named")
GENES["unusual_material"] = replace(N("unusual_material", "Unusual material", "Does `description` say that the body itself is made of something no animal is made of?"),
    boundary={"true": "The body is said to be stone, glass, metal, wood, ice, fire, smoke, cloth, light or another material", "false": "No material is stated, or it is only fur, feathers, scales, skin, shell or bone, or the material belongs to a place or object"})

# --- v7: what it is made of, what grows on it, the one extra that says what it is about, and where it is at home
GENES["made_of"] = C("made_of", "Made of", "What is the body of the creature in `description` made of?", flesh="Flesh, like any animal or person. Also when nothing else is suggested, or when only its fur, its colour or a thing near it is described",
    stone="Stone or rock", metal="Metal, iron, rust or machine parts", gold="Solid gold", glass="Glass", crystal="Crystal, diamond or gems", ice="Ice", bark="Wood, bark or roots", slime="Slime or jelly", energy="Fire, lava, lightning or light", smoke="Smoke, shadow, mist or darkness itself")
GENES["growth"] = C("growth", "What grows on it", "What does `description` say grows on the creature or lies over its body?", none="Nothing is said to, or it is only something near the creature",
    moss="Moss, grass, leaves or ivy", frost="Frost, snow or icicles", crystals="Crystals or gems growing out of it", armour="Armour that was made for it, such as a knight's. Not a natural shell or scales", flowers="Flowers or blossoms")
GENES["mark"] = C("mark", "The detail that says it all", "Which one of these details would show best what the creature in `description` is about?", none="None of these would fit", horns="Big horns, because it is fierce or proud", crown="A crown of horns, because it rules over something", antlers="Antlers, because it belongs to the woods or the old days",
    spines="Spines along its back, because nobody should touch it", plates="Plates on its back, because it is well defended", sail="A tall fin on its back, because it belongs to water or storms", mane="A great mane, because it is grand", ears="Enormous ears, because it listens or is timid", stare="Huge round eyes, because it watches, waits or is surprised",
    many_eyes="Many eyes, because nothing escapes it", sting="A tail with a sting, because it hurts", glow="Glowing eyes, because of light, fire, magic or ghosts")
GENES["home"] = C("home", "Where it is at home", "In which of these places would the creature in `description` be most at home?", swamp="A swamp, a river or a jungle", desert="A desert or a dry savanna", forest="A forest, a meadow or a farm", snow="Snow and ice, or high mountains", water="Under water, in the sea or a deep lake", cave="A cave, or the dark under the ground", ruins="Ruins, an old building, a castle or a city", volcano="A volcano, or among lava and fire", studio="A plain studio")
GENES["primary_color"] = replace(GENES["primary_color"], instructions="Which colour covers most of the body of the creature in `description`? If no colour is given, choose the one that shows best what it is about; gray only for something that really is gray.")
GENES["secondary_color"] = replace(GENES["secondary_color"], instructions="Which second colour marks the belly and edges of the creature in `description`? If none is given, choose one that goes well with what it is about and stands out from its main colour.")
GENES["mark"] = replace(GENES["mark"], asked=tuple(k for k in GENES["mark"].options if k != "none"))      # how sure Jev is decides whether it is used
GENES["home"] = replace(GENES["home"], asked=tuple(k for k in GENES["home"].options if k != "studio"))
GENES["head_count"] = C("head_count", "Heads", "How many heads does the creature in `description` have?", one="One, like almost everything. Also when nothing is said and its name does not imply more", two="Two", three="Three, like Cerberus, or more, like a hydra")
GENES["tail_count"] = C("tail_count", "Tails", "How many tails does the creature in `description` have?", one="At most one. Also when nothing is said and its name does not imply more", two="Two", three="Three", four="Four", five="Five", six="Six", seven="Seven", eight="Eight", nine="Nine or more, like a kitsune")
GENES["garment"] = C("garment", "Clothes", "What colour are the clothes that would suit the person in `description` best, thinking of what they do and where they live?", none="There is no person", gray="Gray, for someone shy or plain", white="White", black="Black", brown="Brown leather or wool", tan="Sand or linen", yellow="Yellow, such as an oilskin", ember="Orange", crimson="Red", pink="Pink", violet="Violet, such as a robe", navy="Dark blue, such as a uniform", cobalt="Bright blue", teal="Sea green", emerald="Green")
GENES["garment"] = replace(GENES["garment"], asked=tuple(k for k in GENES["garment"].options if k != "none"))
GENES["accent"] = C("accent", "Striking colour", "One detail of the creature in `description`, such as its eyes or its markings, has a colour nobody forgets. Which colour says most about what it is or does?", none="No such detail", crimson="Red, for blood, anger or love", ember="Glowing orange, for fire or embers", gold="Gold, for treasure, power or the sun", yellow="Bright yellow, for lamps, joy or a warning", emerald="Green, for growth, poison or envy", teal="Sea green, for water and depth", cobalt="Bright blue, for sadness, cold or the sky", violet="Violet, for magic, dreams or night", pink="Pink, for sweetness or play", white="White, for ghosts, snow or innocence")
GENES["accent"] = replace(GENES["accent"], asked=tuple(k for k in GENES["accent"].options if k != "none"))
GENES["marking"] = C("marking", "Markings", "Which markings would suit the creature in `description` best?", none="None, because it is plain or wants to be overlooked", stripes="Bold stripes, like a sock, a wasp or a prisoner", spots="Spots, like splashes, coins or stars", light="Lines of light along its back, because of fire, magic, dreams or the deep")
GENES["dance"] = C("dance", "Dance", "Music starts to play. Which way of dancing fits the character of the creature in `description` best?", groovy="Groovy: loose hips, relaxed and cool", robot="Robot: stiff, exact, one joint at a time", stomp="Heavy stomp: big feet, big beats, the floor shakes", elegant="Elegant: slow, graceful and proud", chaotic="Chaotic: wild, silly, all over the place",
    moonwalk="Moonwalk: smooth and cool, glides backwards", breakdance="Breakdance: bold and athletic, spins on the floor")
from .bodies import IDEAS as _ideas
GENES["request_kind"] = C("request_kind", "Kind of request", "What does `description` ask for?",
    real="One real animal or one ordinary person, as it is or with something about it changed or added",
    cross="Two or more real animals or people joined in one body. Also a name that stands for such a cross, like centaur, griffin or mermaid",
    invented="An imaginary being that is no known animal and no ordinary person, described by its traits, its role or its place, or known from tales, like a dragon",
    idea="Something that is no living being: a thing, a feeling, a moment or a word that should become a creature",
    not_a_creature="Nothing to be made: a question, a task such as writing a text or a program, or words without meaning")
GENES["body_idea"] = C("body_idea", "Kind of body", "Which of these bodies would show best what the creature in `description` is about?", none="The body of the animals it is made from", **{k: v[0] for k, v in _ideas.items()})
GENES["body_idea"] = replace(GENES["body_idea"], asked=tuple(_ideas))
GENES["voice"] = C("voice", "Voice", "What does the creature in `description` sound like?", growl="A deep growl", roar="A mighty roar or trumpet", purr="A warm purr or hum", squeak="A small squeak", chirp="A chirp or a whistle", hiss="A hiss",
    croak="A croak or a gurgle", click="Dry clicks", chime="A ringing chime", rumble="A slow stony rumble", whisper="A breath or a whisper")
NEW_GENE_IDS = ("dance", "accent", "marking", "garment", "made_of", "growth", "mark", "home", "head_count", "tail_count")

# Which question belongs to which batch. A gene is asked only when code cannot settle it (see planning.py).
_concept = "request_kind voice unusual_material cross_kind made_of growth mark home head_count tail_count garment accent marking dance " + " ".join(LIFE_GENE_IDS) + " " + " ".join(MOVE_GENE_IDS) + " size bulk habitat climate life_stage condition " + " ".join(WHOLE_GENE_IDS) + " concept_type archetype needs_morphology needs_appearance temperament strangeness diet lifestyle"
_routing = "body_idea " + " ".join(OWNERS) + " body_scheme cross_seam cross_spread anatomy_mode anatomy_family"
_structure = "head_family body_family limb_family appendage_family species_like head_like coat_like limb_like appendage_like has_wings has_horns leg_count arm_count limb_layout surface primary_color secondary_color pattern tail_style wing_style horn_style neck_adornment neck_length leg_length torso_length head_ratio finish translucent"
_morphology = "has_tail has_tusks has_ears has_fins has_visible_eyes body_plan movement expression adaptation body_shape posture stance segmentation symmetry muzzle_length brow torso_width shoulder_width hip_width head_shape face_structure cranial_detail foreleg_style hands feet hair_style clothing"
_detail = "muzzle_width wing_pose horn_scale tusk_scale wing_count wing_scale tail_length ear_style ear_scale eye_count eye_scale hand_scale arm_length neck_adornment_scale face_surface leg_surface arm_surface wing_surface tail_surface leg_color left_leg_color right_leg_color front_leg_color rear_leg_color arm_color left_arm_color right_arm_color hand_color left_hand_color right_hand_color foot_color left_foot_color right_foot_color back_color belly_color face_color ear_color left_ear_color right_ear_color nose_color mouth_color eye_color left_eye_color right_eye_color horn_color left_horn_color right_horn_color tusk_color claw_color wing_color left_wing_color right_wing_color tail_color hair_color clothing_color marking_color horn_finish pattern_placement"
GATE_GENE_IDS = tuple("unusual_material cross_kind".split()) + LIFE_GENE_IDS + MOVE_GENE_IDS + ("size", "bulk", "habitat", "climate", "life_stage", "condition") + WHOLE_GENE_IDS + NEW_GENE_IDS + ("temperament",)

# What each answer really depends on. Derived genes list the facts their rule reads; asked genes list the settled
# decisions Jev is shown with the question, and nothing else.
GENE_DEPENDENCIES.clear()
_after = {key: () for key in _concept.split()}
_after |= {key: ("cross_kind",) for key in _routing.split()} | {"body_scheme": ("cross_kind", "medium"), "anatomy_mode": (), "anatomy_family": ("archetype",)}
_after |= {"head_family": ("owner_head", "anatomy_family"), "body_family": ("owner_torso", "anatomy_family"), "limb_family": ("owner_hind_limbs", "anatomy_family"), "appendage_family": ("owner_extras", "owner_tail", "anatomy_family"),
           "species_like": ("owner_torso", "owner_hind_limbs", "cross_kind"), "head_like": ("owner_head",), "coat_like": ("owner_skin", "owner_torso"), "limb_like": ("owner_hind_limbs",), "appendage_like": ("owner_extras", "owner_tail"),
           "has_wings": ("body_scheme", "owner_extras", "move_fly"), "has_horns": ("owner_extras", "defence"), "leg_count": ("body_scheme", "owner_hind_limbs"), "arm_count": ("body_scheme", "owner_front_limbs"), "limb_layout": ("body_scheme", "owner_hind_limbs"),
           "surface": ("wrongness", "medium"), "primary_color": ("owner_skin", "display"), "secondary_color": ("owner_skin", "display"), "pattern": ("owner_skin", "display"), "tail_style": ("body_scheme", "owner_tail"), "wing_style": ("body_scheme", "move_fly", "owner_extras"), "horn_style": ("defence", "owner_extras"),
           "neck_adornment": ("body_scheme",), "neck_length": ("body_scheme",), "leg_length": ("body_scheme",), "torso_length": ("body_scheme",), "head_ratio": ("body_scheme",), "finish": (), "translucent": ("unusual_material",)}
_after |= {key: ("body_scheme",) for key in _morphology.split()} | {"has_tail": ("tail_style",), "has_tusks": ("owner_head",), "has_ears": ("owner_head", "surface", "main_sense"), "has_fins": ("body_scheme",), "has_visible_eyes": (), "body_plan": ("body_scheme", "leg_count"),
           "movement": ("move_walk", "move_swim", "move_crawl", "move_fly", "body_scheme", "leg_count", "role", "bulk"), "expression": (), "adaptation": (), "head_shape": ("mouth", "owner_head"), "hands": ("arm_count", "contact"), "feet": ("leg_count", "contact"), "muzzle_length": ("mouth",)}
_parent = {"wing": "has_wings", "horn": "has_horns", "tail": "has_tail", "tusk": "has_tusks", "ear": "has_ears", "eye": "has_visible_eyes", "arm": "arm_count", "hand": "arm_count", "leg": "leg_count", "foot": "leg_count"}
for _key in _detail.split():
    _words = [w for w in _key.split("_") if w not in {"left", "right", "front", "rear"}]
    _after[_key] = (_parent[_words[0]],) if _words[0] in _parent else ("primary_color",) if _key.endswith("_color") else ("surface",) if _key.endswith("_surface") else ("neck_adornment",) if _key.startswith("neck_") else ("body_scheme",)
GENE_DEPENDENCIES.update(_after)

_schedule = [
    ("concept", "What it is and how it lives", _concept),
    ("routing", "How the body is organised", _routing),
    ("structure", "Parts and covering", _structure),
    ("morphology", "Anatomy that follows", _morphology),
    ("detail", "Named details", _detail),
]
WAVES[:] = [(id, label, tuple(GENES[key] for key in keys.split())) for id, label, keys in _schedule]
MUTABLE_GENE_IDS = tuple(GENES)


def public_schema() -> dict:
    return {
        "waves": [{"id": wid, "label": label,
                   "genes": [{"id": g.id, "label": g.label, "primitive": g.primitive,
                              "options": g.options, "scale": g.scale, "asked": list(g.asked) if g.asked else None,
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
