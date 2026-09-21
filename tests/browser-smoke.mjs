import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = {
  temperament: "curious",
  size: 2,
  bulk: 2,
  body_plan: "quadruped",
  body_shape: "compact",
  posture: "horizontal",
  stance: "digitigrade",
  segmentation: "organic",
  symmetry: "bilateral",
  torso_length: 2,
  torso_width: 2,
  shoulder_width: 2,
  hip_width: 2,
  arm_length: 2,
  leg_length: 2,
  head_ratio: 2,
  leg_count: "four",
  arm_count: "none",
  neck_length: 2,
  has_wings: false,
  has_tail: true,
  has_horns: false,
  has_ears: true,
  has_fins: false,
  has_visible_eyes: true,
  head_shape: "round",
  wing_count: "two",
  wing_style: "bat",
  wing_scale: 2,
  tail_style: "short",
  tail_length: 2,
  horn_style: "curved",
  ear_style: "pointed",
  eye_count: "two",
  hands: "paws",
  feet: "paws",
  surface: "skin",
  primary_color: "gray",
  secondary_color: "white",
  pattern: "solid",
  translucent: false,
  movement: "prowl",
  expression: "alert",
  adaptation: "none",
  strangeness: 2,
};
const cases = [
  [
    "human",
    {
      archetype: "human",
      body_plan: "biped",
      posture: "upright",
      stance: "plantigrade",
      leg_count: "two",
      arm_count: "two",
      hands: "human",
      feet: "human",
      has_tail: false,
      has_ears: true,
      ear_style: "round",
      head_shape: "round",
      surface: "skin",
      torso_width: 1.8,
      shoulder_width: 2.2,
      hip_width: 2,
      arm_length: 2,
      leg_length: 3,
      head_ratio: 1.8,
      primary_color: "tan",
      secondary_color: "brown",
    },
  ],
  [
    "monkey",
    {
      archetype: "primate",
      body_plan: "biped",
      posture: "crouched",
      stance: "knuckle",
      leg_count: "two",
      arm_count: "two",
      hands: "grasping",
      feet: "human",
      surface: "fur",
      has_tail: true,
      has_ears: true,
      ear_style: "round",
      tail_style: "whip",
      arm_length: 3.7,
      leg_length: 1.8,
      torso_length: 1.5,
      torso_width: 1.8,
      shoulder_width: 2.5,
      head_ratio: 2.5,
      primary_color: "brown",
      secondary_color: "tan",
    },
  ],
  [
    "gorilla",
    {
      archetype: "primate",
      body_plan: "biped",
      posture: "crouched",
      stance: "knuckle",
      leg_count: "two",
      arm_count: "two",
      hands: "grasping",
      surface: "fur",
      has_tail: false,
      has_ears: true,
      ear_style: "round",
      bulk: 4,
      arm_length: 4,
      leg_length: 1.3,
      torso_width: 4,
      shoulder_width: 4,
      hip_width: 2.7,
      head_ratio: 2.1,
      primary_color: "charcoal",
      secondary_color: "gray",
    },
  ],
  [
    "blue-sheep",
    {
      archetype: "ungulate",
      body_plan: "quadruped",
      primary_color: "cobalt",
      surface: "wool",
      body_shape: "round",
      feet: "hooves",
      has_horns: true,
      horn_style: "spiral",
    },
  ],
  [
    "red-dragon",
    {
      archetype: "dragon",
      body_plan: "quadruped",
      primary_color: "crimson",
      secondary_color: "black",
      surface: "scales",
      head_shape: "angular",
      has_wings: true,
      wing_scale: 4,
      tail_style: "armored",
      feet: "claws",
      has_horns: true,
    },
  ],
  [
    "pink-bird",
    {
      archetype: "bird",
      body_plan: "avian",
      size: 0,
      primary_color: "pink",
      surface: "feathers",
      leg_count: "two",
      has_wings: true,
      wing_count: "four",
      wing_style: "feathered",
      head_shape: "beaked",
      stance: "perched",
    },
  ],
  [
    "glass-lizard",
    {
      archetype: "lizard",
      body_plan: "hexapod",
      body_shape: "long",
      primary_color: "transparent",
      secondary_color: "ice_blue",
      leg_count: "six",
      surface: "glass",
      translucent: true,
      feet: "claws",
    },
  ],
  [
    "orange-monster",
    {
      archetype: "monster",
      body_plan: "quadruped",
      body_shape: "round",
      leg_count: "none",
      primary_color: "orange",
      secondary_color: "pink",
      eye_count: "one",
      size: 1,
      expression: "sweet",
    },
  ],
  [
    "snake",
    {
      archetype: "serpent",
      body_plan: "serpentine",
      body_shape: "serpentine",
      leg_count: "none",
      has_tail: false,
      has_ears: false,
      surface: "scales",
      segmentation: "ringed",
      primary_color: "emerald",
      secondary_color: "lime",
      movement: "slither",
    },
  ],
  [
    "spider",
    {
      archetype: "spider",
      body_plan: "octopod",
      leg_count: "eight",
      has_tail: false,
      has_ears: false,
      segmentation: "two_lobed",
      surface: "chitin",
      feet: "points",
      primary_color: "black",
      secondary_color: "violet",
      movement: "scuttle",
    },
  ],
];

const browser = await chromium.launch({ headless: true });
const screenshotDir=process.env.FORGE_SCREENSHOTS||`artifacts/browser-fixtures-${Date.now()}`;
await mkdir(screenshotDir, { recursive: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 760 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(process.env.FORGE_BASE_URL || "http://127.0.0.1:8050", { waitUntil: "networkidle" });
assert.equal(await page.locator("#api-key").isVisible(), false, "API key input appears only in the popup");
assert.equal(await page.locator("#open-settings").isVisible(), true, "settings button is discoverable");
assert.equal(await page.locator("#api-key").getAttribute("name"), null, "API key cannot enter form or URL data");
await page.locator("#open-settings").click();
assert.equal(await page.locator("#settings-dialog").isVisible(), true, "API settings open from the studio header");
assert.equal(await page.locator("#api-key").getAttribute("type"), "password", "API key is masked by default");
assert.equal(await page.locator("#api-key").getAttribute("autocomplete"), "off", "API key disables browser autocomplete");
assert.equal(await page.locator("#api-key-form").getAttribute("method"), "dialog", "form cannot leak a key through URL submission");
assert.match(await page.locator(".settings-copy").first().textContent(), /server session/i);
await page.locator("#close-settings").click();
assert.equal(
  await page.locator('[data-part="torso"]').count(),
  0,
  "initial forge contains no default animal",
);
assert.equal(await page.locator("[data-prompt]").count(), 0, "prompt stands alone without preset animal buttons");
const cols = await page
  .locator(".shell")
  .evaluate((el) =>
    getComputedStyle(el).gridTemplateColumns.split(" ").map(parseFloat),
  );
assert.ok(
  cols[0] / (cols[0] + cols[1]) > 0.25 && cols[0] / (cols[0] + cols[1]) < 0.32,
  "canvas dominates desktop",
);
assert.equal(
  await page.evaluate(
    () => document.documentElement.scrollHeight <= innerHeight,
  ),
  true,
  "desktop has no page vertical overflow",
);

const signatures = [];
for (const [slug, delta] of cases) {
  const genome = {
    ...base,
    ...delta,
    face_structure:
      slug === "human"
        ? "human"
        : ["monkey", "gorilla"].includes(slug)
          ? "ape"
          : "muzzle",
    face_color: ["monkey", "gorilla"].includes(slug) ? "tan" : "inherit",
    muzzle_length: slug === "human" ? 0 : 2,
    brow: slug === "gorilla" ? 4 : 1,
    hand_scale: slug === "gorilla" ? 4 : 1,
    clothing: slug === "human" ? "tunic" : "none",
    clothing_color: "emerald",
    hair_style: slug === "human" ? "short" : "none",
    hair_color: "black",
    eye_color: "gold",
    horn_color: "gold",
    leg_color: slug === "blue-sheep" ? "white" : "inherit",
    back_color: slug === "gorilla" ? "silver" : "inherit",
  };
  await page.evaluate(
    ({ genome, slug }) => {
      window.CreatureForge.state.genome = genome;
      window.CreatureForge.state.prompt = slug;
      window.CreatureForge.renderCreature(
        document.querySelector("#creature-stage"),
        genome,
        { label: slug },
      );
      document.querySelector("#empty-stage").classList.add("hidden");
      document.querySelector("#specimen-name").textContent = slug;
    },
    { genome, slug },
  );
  await page.waitForTimeout(700);
  const geometry = await page.locator("#creature-stage svg").evaluate((svg) => {
    const sr = svg.getBoundingClientRect(),
      r = svg.querySelector("#specimen").getBoundingClientRect();
    return {
      fitted: svg.dataset.fitted,
      left: r.left - sr.left,
      top: r.top - sr.top,
      right: sr.right - r.right,
      bottom: sr.bottom - r.bottom,
      width: r.width,
      height: r.height,
      plan: svg.dataset.plan,
    };
  });
  assert.equal(geometry.fitted, "true", `${slug} must auto-fit`);
  assert.ok(
    Math.min(geometry.left, geometry.top, geometry.right, geometry.bottom) >=
      -2,
    `${slug} must remain fully visible`,
  );
  assert.ok(
    geometry.width > 90 && geometry.height > 70,
    `${slug} must remain visually prominent`,
  );
  signatures.push(
    `${geometry.plan}:${Math.round(geometry.width)}:${Math.round(geometry.height)}`,
  );
  await page.screenshot({
    path: `${screenshotDir}/v3-fixture-${slug}.png`,
    fullPage: true,
  });
}
assert.ok(
  new Set(signatures).size >= 8,
  "test set must produce materially diverse fitted silhouettes",
);
await page.evaluate(() => {
  window.CreatureForge.state.decisions = [
    {
      index: 1,
      gene: "body_plan",
      label: "Body plan",
      primitive: "choice",
      value: "octopod",
      origin: "inferred",
      probabilities: { octopod: 0.91, hexapod: 0.09 },
    },
  ];
});
await page.locator('[data-gene="body_plan"]').first().click();
assert.equal(
  await page.locator("#part-inspector").isVisible(),
  true,
  "a real pointer click on anatomy opens its genome inspector even with pan enabled",
);
assert.match(await page.locator("#part-gene").textContent(), /Body plan/i);
assert.match(await page.locator("#part-origin").textContent(), /Jev inferred|Inferred/i);
assert.deepEqual(errors, []);
await browser.close();
console.log(
  `browser: fixed viewport, auto-fit, inspection targets, and ${cases.length} silhouettes passed`,
);
