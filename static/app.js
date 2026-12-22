import { renderCreature, color } from "/static/renderer.js?v=6";
import {addressForField,addressForRegion,resolveProperty,slots,applyManual} from '/static/scopes.js?v=6';
import { readEvents, responseError } from "/static/transport.js?v=6";
import { EXPORT_FORMAT, EXPORT_SCHEMA_VERSION, CURRENT_GENOME_VERSION, validateImport } from "/static/genome.js?v=6";

import { Stage3D } from "/static/stage3d.js?v=7";

const $ = (s) => document.querySelector(s);
const DRAWN_ADAPTATIONS = new Set(["none", "mane", "spines", "ice", "whiskers"]);
// Optional geometry inspection mode; never affects semantic decisions.
const SILHOUETTE_VIEW = new URLSearchParams(location.search).get("silhouette") === "1";
const els = {
  prompt: $("#prompt"),
  generate: $("#generate"),
  status: $("#status"),
  stage: $("#creature-stage"),
  empty: $("#empty-stage"),
  chip: $("#wave-chip"),
  controls: $("#controls"),
  genome: $("#genome-pane"),
  timeline: $("#timeline-pane"),
  callsPane: $("#calls-pane"),
  geneCount: $("#gene-count"),
  decisionCount: $("#decision-count"),
  callCount: $("#call-count"),
  model: $("#model"),
  calls: $("#calls"),
  latency: $("#latency"),
  cost: $("#cost"),
  name: $("#specimen-name"),
  replay: $("#replay"),
  toast: $("#toast"),
  inspector: $("#part-inspector"),
  partName: $("#part-name"),
  partGene: $("#part-gene"),
  partOrigin: $("#part-origin"),
  partValue: $("#part-value"),
  partEvidence: $("#part-evidence"),
  settings: $("#settings-dialog"),
  apiKey: $("#api-key"),
  settingsFeedback: $("#settings-feedback"),
  keyStatus: $("#key-status"),
  clearApiKey: $("#clear-api-key"),
};

const state = {
  schema: null,
  genome: {},
  decisions: [],
  calls: [],
  snapshots: [],
  branches: [],
  warnings: [],
  constraints: {},
  constraintSupport: [],
  resolvedAnatomy: null,
  provenance: null,
  prompt: "",
  busy: false,
  manual: {},
  manualHistory: [],
  replaying: false,
  stopReplay: false,
  keyConfigured: false,
  keySource: "none",
  activeController: null,
  completionTimer: null,
  view: { scale: 1, x: 0, y: 0 },
  phenotype: null,
  alternatives: [],
};
let stage3d = null;
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const title = (s) =>
  String(s ?? "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
const spoken = (s) => { const t = String(s ?? "").trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const fmt = (v) =>
  typeof v === "boolean"
    ? v
      ? "Yes"
      : "No"
    : typeof v === "number"
      ? v.toFixed(2)
      : title(v);
const money = (v) => (v == null ? "—" : `$${Number(v).toFixed(6)}`);

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => els.toast.classList.remove("show"), 2600);
}
function updateKeyStatus(status) {
  state.keyConfigured = !!status.key_configured;
  state.keySource = status.key_source || "none";
  $("#open-settings").classList.toggle("configured", state.keyConfigured);
  $("#open-settings").setAttribute(
    "aria-label",
    state.keyConfigured ? "Open API settings · key configured" : "Open API settings · key required",
  );
  els.keyStatus.classList.toggle("configured", state.keyConfigured);
  els.keyStatus.querySelector("span").textContent =
    state.keySource === "session"
      ? "Key saved for this server session"
      : state.keySource === "environment"
        ? "Key supplied by your terminal"
        : "No API key configured";
  els.clearApiKey.classList.toggle("hidden", state.keySource !== "session");
}
async function openSettings() {
  if (els.settings.open) return;
  els.apiKey.value = "";
  els.apiKey.type = "password";
  els.settingsFeedback.textContent = "";
  $("#reveal-api-key").textContent = "Show";
  $("#reveal-api-key").setAttribute("aria-pressed", "false");
  $("#reveal-api-key").setAttribute("aria-label", "Show API key");
  els.settings.showModal();
  requestAnimationFrame(() => els.apiKey.focus());
  try {
    const response = await fetch("/api/info", { cache: "no-store" });
    if (!response.ok) throw new Error();
    updateKeyStatus(await response.json());
  } catch {
    els.settingsFeedback.textContent = "Cannot reach the local server. Start backend.app and try again.";
  }
}
async function setApiKey(value) {
  const response = await fetch("/api/settings/api-key", {
    method: "POST",
    headers: { "content-type": "application/json", "x-creature-forge": "1" },
    body: JSON.stringify({ api_key: value }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(response.status === 404
      ? "This server needs restarting to support API settings. Stop it with Ctrl+C, then run backend.app again."
      : result.detail || "Could not update API settings");
    error.status = response.status;
    throw error;
  }
  updateKeyStatus(result);
}
let savingKey = false;
async function submitKey() {
  if (savingKey) return;
  const value = els.apiKey.value;
  if (!value.trim()) {
    els.settingsFeedback.textContent = "Paste a TypeSafe API key first.";
    els.apiKey.focus();
    return;
  }
  savingKey = true;
  els.settingsFeedback.textContent = "";
  els.settings.querySelectorAll("button,input").forEach(el => el.disabled = true);
  $("#save-api-key").textContent = "Saving…";
  try {
    await setApiKey(value);
    els.settings.close();
    toast("Key saved. Forge a creature to use Jev.");
  } catch (error) {
    els.settingsFeedback.textContent = error instanceof TypeError
      ? "Cannot reach the local server. Start backend.app and try again."
      : error.message;
  } finally {
    els.apiKey.value = "";
    savingKey = false;
    els.settings.querySelectorAll("button,input").forEach(el => el.disabled = false);
    $("#save-api-key").textContent = "Save key";
  }
}
function busy(value, label = "Working") {
  state.busy = value;
  document.querySelectorAll("button,select,input").forEach((el) => {
    if (el === els.generate || el.closest(".view-controls")) return;
    if (!el.closest(".tabs") && el.id !== "speed") el.disabled = value;
  });
  const stoppable = value && !!state.activeController && !state.replaying;
  els.generate.disabled = value && !stoppable;
  els.generate.classList.toggle("stop", stoppable);
  els.generate.querySelector("span").textContent = stoppable ? "Stop" : "Forge creature";
  els.generate.querySelector("b").textContent = stoppable ? "■" : "↗";
  els.prompt.disabled = value;
  els.status.className = `status ${value ? "busy" : ""}`;
  els.status.innerHTML = `<b></b> ${value ? label : "Ready"}`;
  els.chip.classList.toggle("hidden", !value);
  if (value) els.chip.querySelector("span").textContent = label;
  els.stage.classList.toggle("constructing", value);
  if (!value) {
    renderEditor();
  }
}

function geneDef(id) {
  for (const wave of state.schema?.waves || []) {
    const found = wave.genes.find((g) => g.id === id);
    if (found) return { ...found, wave: wave.label };
  }
  return { id, label: title(id), wave: "Mutation" };
}
function renderGenome() {
  if (!Object.keys(state.genome).length) {
    els.genome.innerHTML =
      '<div class="empty-list"><div class="helix"></div><p>The semantic genome will assemble here, one decision at a time.</p></div>';
    return;
  }
  const groups = new Map();
  for (const [id, value] of Object.entries({
    ...state.genome,
    ...state.manual,
  })) {
    if(id==='scoped_properties') continue;
    const d = geneDef(id),
      decision = [...state.decisions].reverse().find((x) => x.gene === id);
    if (!groups.has(d.wave)) groups.set(d.wave, []);
    groups.get(d.wave).push({
      id,
      value,
      d,
      origin: Object.hasOwn(state.manual, id)
        ? "manual"
        : decision?.origin || "inferred",
    });
  }
  els.genome.innerHTML = [...groups]
    .map(
      ([wave, items]) =>
        `<div class="gene-wave"><p class="wave-title">${wave}</p><div class="gene-grid">${items.map(({ id, value, d, origin }) => `<button class="gene-card origin-${origin}" data-gene-card="${id}"><small>${d.label}<i>${origin}</i></small><b title="${fmt(value)}">${fmt(value)}</b></button>`).join("")}</div></div>`,
    )
    .join("");
  els.geneCount.textContent = Object.keys(state.genome).length;
}
function probabilities(values = {}) {
  return Object.entries(values)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([key, p]) =>
        `<div class="prob"><span>${title(key)}</span><i style="--p:${Math.round(p * 100)}%"></i><b>${Math.round(p * 100)}%</b></div>`,
    )
    .join("");
}
function addDecision(event) {
  const number = event.index || state.decisions.length;
  const node = document.createElement("details");
  node.className = "timeline-item";
  node.dataset.gene = event.gene;
  node.id = event.node_id || `decision-${number}`;
  if (event.request_id) {
    const index = state.calls.findIndex(c => c.request_id === event.request_id);
    event.callIndex = index >= 0 ? index + 1 : null;
  }
  if (["explicit", "derived"].includes(event.origin)) event.callIndex = null;
  const priorDepths = (event.depends_on || []).map(
    (gene) => [...state.decisions].reverse().find((d) => d.gene === gene)?.dependencyDepth || 0,
  );
  event.dependencyDepth = event.depends_on?.length
    ? Math.min(3, 1 + Math.max(0, ...priorDepths))
    : 0;
  node.style.setProperty("--tree-depth", event.dependencyDepth);
  node.classList.toggle("has-dependencies", !!event.depends_on?.length);
  const dependencyText = (event.depends_on || [])
    .map((gene) => `${title(gene)}: ${fmt(event.dependency_values?.[gene])}`)
    .join(" · ");
  node.innerHTML = `<summary><em>${String(number).padStart(2, "0")}</em><strong>${event.label || title(event.gene)}<i class="origin-tag ${event.origin || "inferred"}">${event.origin || "inferred"}</i></strong><b>${fmt(event.value)}</b></summary><div class="probabilities">${event.origin === "explicit" ? `<p class="constraint-note">Locked from “${escape(event.evidence || "prompt")}” — not a Jev probability.</p>` : probabilities(event.probabilities)}${dependencyText ? `<p class="dependency-link">↳ depends on ${escape(dependencyText)}</p>` : `<p class="dependency-link root">Root semantic decision</p>`}<p class="decision-link">${event.primitive} · ${event.wave_label} · ${event.origin === "explicit" ? "literal prompt parser" : `shared call ${event.callIndex || "—"}`}</p></div>`;
  els.timeline.append(node);
  const details = node.querySelector(".probabilities");
  if (event.origin === "derived") {
    const note = document.createElement("p");
    note.className = "constraint-note";
    note.textContent = `${event.evidence}. Deterministic consequence; no Jev probability.`;
    details.prepend(note);
  }
  if (event.selection_method) {
    const note = document.createElement("p");
    note.className = "decision-link";
    note.textContent = event.selection_method === "candidate_comparison"
      ? `Selected after comparing candidate anatomies. Distribution above is the original proposal; raw comparison is linked below.`
      : "Anatomy from the selected candidate continuation.";
    details.prepend(note);
  }
  for (const gene of event.depends_on || []) {
    const button = document.createElement("button");
    button.className = "subtle dependency-jump";
    button.textContent = `↳ ${title(gene)}`;
    button.addEventListener("click", () => {
      const nodes = [...els.timeline.querySelectorAll(".timeline-item")];
      const parent = nodes.slice(0, nodes.indexOf(node)).reverse().find(n => n.dataset.gene === gene);
      if (parent) { parent.open = true; parent.scrollIntoView({block:"nearest"}); }
    });
    details.append(button);
  }
  els.decisionCount.textContent = state.decisions.length;
  if (event.callIndex) {
    const link = document.createElement("button");
    link.className = "subtle";
    link.textContent = `Inspect call ${event.callIndex} · state + question`;
    link.addEventListener("click", () => {
      document.querySelector('[data-tab="calls"]').click();
      const call = els.callsPane.children[event.callIndex - 1];
      if (call) {
        call.open = true;
        call.scrollIntoView({ block: "nearest" });
      }
    });
    node.querySelector(".probabilities").append(link);
  }
}
function addCall(receipt) {
  if (!receipt) return;
  if (receipt.request_id && state.calls.some(c => c.request_id === receipt.request_id)) return;
  state.calls.push(receipt);
  const node = document.createElement("details");
  node.className = "call-item";
  node.innerHTML = `<summary><span>${receipt.request?.questions ? Object.keys(receipt.request.questions).map(title).join(" · ") : "Jev call"}</span><b>${Math.round(receipt.latency_ms || 0)}ms</b></summary><pre class="raw"></pre>`;
  node.querySelector("pre").textContent = JSON.stringify(receipt, null, 2);
  els.callsPane.append(node);
  els.callCount.textContent = state.calls.length;
  els.calls.textContent = state.calls.length;
  const latency = state.calls.reduce((a, c) => a + (c.latency_ms || 0), 0);
  els.latency.textContent =
    latency > 1000
      ? `${(latency / 1000).toFixed(1)}s`
      : `${Math.round(latency)}ms`;
  const cost = state.calls.reduce(
    (a, c) => a + (c.reported_cost_usd ?? c.estimated_cost_usd ?? 0),
    0,
  );
  els.cost.textContent = money(cost);
}
const VIEW_MIN = .65, VIEW_MAX = 4;
function applyView() {
  const svg = els.stage.querySelector("svg");
  if (!svg) return;
  const {scale,x,y}=state.view;
  svg.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}
function fitView() {
  state.view = {scale:1,x:0,y:0};
  applyView();
}
function zoomView(factor, clientX=null, clientY=null) {
  const rect=els.stage.getBoundingClientRect(), old=state.view.scale,
    next=Math.max(VIEW_MIN,Math.min(VIEW_MAX,old*factor));
  if(next===old)return;
  const px=(clientX ?? rect.left+rect.width/2)-(rect.left+rect.width/2),
    py=(clientY ?? rect.top+rect.height/2)-(rect.top+rect.height/2), ratio=next/old;
  state.view.x=px-(px-state.view.x)*ratio;
  state.view.y=py-(py-state.view.y)*ratio;
  state.view.scale=next;
  applyView();
}
function adopt(result) {
  // A creature changed by an edit or a runner-up: same creature, new genome and history.
  state.genome = result.genome; state.phenotype = result.phenotype; state.alternatives = result.alternatives || []; state.manual = {};
  const known = state.decisions.length;
  for (const decision of result.decisions.slice(known)) { state.decisions.push(decision); addDecision(decision); }
  state.snapshots.push({ ...state.genome });
  renderGenome(); renderEditor(); stage3d?.update(state, { settled: true }); draw(); setStep(state.decisions.length - 1);
}
async function change(instruction) {
  if (state.busy || !state.genome.body_plan) return;
  busy(true, "Working out the change");
  try {
    await stream("/api/edit", { prompt: state.prompt || "creature", instruction, genome: state.genome, history: state.decisions }, async (event) => {
      if (event.type !== "done") return; addCall(event.receipt); adopt(event);
      toast(event.changes.length ? `Changed ${event.changes.map(c => c.label.toLowerCase()).join(", ")}. Everything else stayed the same.` : "Jev found nothing in those words to change, so nothing changed.");
      if (event.changes.length) $("#change").value = "";
    });
  } catch (error) { toast(error.message); if (error.status === 503) { await openSettings(); els.settingsFeedback.textContent = error.message; } }
  finally { busy(false); draw(); }
}
async function useRunnerUp(gene, value) {
  const response = await fetch("/api/switch", { method: "POST", headers: { "content-type": "application/json", "x-creature-forge": "1" }, body: JSON.stringify({ genome: state.genome, history: state.decisions, gene, value }) });
  if (!response.ok) { toast((await responseError(response)).message); return; }
  adopt(await response.json()); toast("Switched using Jev's stored probabilities. No new call.");
}
function draw() {
  const exists = !!state.genome.body_plan;
  if (stage3d?.owns(state)) { els.empty.classList.add("hidden"); els.controls.classList.toggle("hidden", state.busy || !exists); return; }
  els.empty.classList.toggle("hidden", exists);
  els.controls.classList.toggle("hidden", !exists || state.busy);
  renderCreature(
    els.stage,
    applyManual(state.genome,state.manual),
    {
      label: state.prompt || "Generated creature",
      seed: 0,
      silhouette: SILHOUETTE_VIEW,
      // A partial genome changes bounds constantly. Keep one stable camera
      // during generation/replay and fit only after construction completes.
      autoFit: !state.busy,
      duration: state.busy ? 390 : 480,
      materializeDuration: state.busy
        ? 620 / Math.sqrt(Number($("#speed").value) || 2)
        : 520,
    },
  );
  applyView();
  if (state.busy) {
    const gene = state.activeGene;
    const related = gene?.endsWith("_color")
      ? gene === "primary_color"
        ? ".forge-part"
        : `[data-part*="${gene.replace("_color", "")}"]`
      : `[data-gene="${gene}"]`;
    els.stage
      .querySelectorAll(related)
      .forEach((node) => node.classList.add("decision-pulse"));
  }
}
function reset() {
  state.genome = {};
  state.decisions = [];
  state.calls = [];
  state.snapshots = [];
  state.branches = [];
  state.warnings = [];
  state.constraints = {};
  state.constraintSupport = [];
  state.resolvedAnatomy = null;
  state.provenance = null;
  state.manual = {};
  state.manualHistory = [];
  state.view = { scale: 1, x: 0, y: 0 };
  state.phenotype = null; state.alternatives = [];
  stage3d?.reading(state);
  els.timeline.innerHTML = "";
  els.callsPane.innerHTML = "";
  els.inspector.classList.add("hidden");
  els.geneCount.textContent = "0";
  els.decisionCount.textContent = "0";
  els.callCount.textContent = "0";
  els.calls.textContent = "0";
  els.latency.textContent = "—";
  els.cost.textContent = "—";
  els.name.textContent = "Constructing…";
  els.empty.querySelector("p")?.replaceChildren(document.createTextNode("Describe a creature to begin construction."));
  renderGenome();
  draw();
  setStep(-1);
  renderEditor();
}
function captureCreature() {
  if (!state.genome.body_plan) return null;
  return structuredClone({prompt:state.prompt,genome:state.genome,decisions:state.decisions,calls:state.calls,
    snapshots:state.snapshots,branches:state.branches,warnings:state.warnings,constraints:state.constraints,
    constraintSupport:state.constraintSupport,resolvedAnatomy:state.resolvedAnatomy,provenance:state.provenance,
    manual:state.manual,manualHistory:state.manualHistory,view:state.view,phenotype:state.phenotype,alternatives:state.alternatives});
}
function restoreCreature(saved) {
  reset();
  state.prompt=saved.prompt; els.prompt.value=saved.prompt; state.genome=saved.genome; state.snapshots=saved.snapshots;
  state.branches=saved.branches; state.warnings=saved.warnings; state.constraints=saved.constraints;
  state.constraintSupport=saved.constraintSupport; state.resolvedAnatomy=saved.resolvedAnatomy;
  state.provenance=saved.provenance; state.manual=saved.manual; state.manualHistory=saved.manualHistory;
  state.view=saved.view || {scale:1,x:0,y:0};
  for(const receipt of saved.calls)addCall(receipt);
  for(const decision of saved.decisions){state.decisions.push(decision);addDecision(decision);}
  els.name.textContent=spoken(saved.prompt||"Restored creature");
  state.phenotype=saved.phenotype; state.alternatives=saved.alternatives||[];
  renderGenome(); renderEditor(); stage3d?.update(state,{settled:true}); draw(); setStep(state.decisions.length-1);
}

function selectAnatomy(element, gene) {
  els.stage
    .querySelectorAll(".forge-part.selected-part")
    .forEach((node) => node.classList.remove("selected-part"));
  if (element?.classList?.contains("forge-part")) {
    element.classList.add("selected-part");
    return;
  }
  if (gene)
    els.stage
      .querySelectorAll(`[data-gene="${CSS.escape(gene)}"]`)
      .forEach((node) => node.classList.add("selected-part"));
}

const provenanceLabel = (origin) => ({
  explicit: "Explicit",
  inferred: "Jev inferred",
  creative: "Jev creative",
  derived: "Code derived",
  manual: "Manual override",
  genome: "Stored genome",
  default: "Renderer default",
}[origin] || title(origin || "stored genome"));

function showPart(part, gene, element=null) {
  selectAnatomy(element, gene);
  const region=element?.dataset.materialRegion;
  const address=region?addressForRegion(region):addressForField(gene);
  if(address && state.genome.scoped_properties?.length) {
    const g=applyManual(state.genome,state.manual);
    const properties=new Set(['color','material','transparency','finish',...Object.keys(slots[address.target]?.fields||{})]);
    const origins=new Set();
    const details=[...properties].map(property=>{
      const r=resolveProperty(g,address,property);
      if(r.value==null)return null;
      const decision=state.decisions.findLast(d=>d.gene===r.source.field);
      const origin=r.source.origin==='genome' ? (decision?.origin || 'genome') : (r.source.origin || decision?.origin || 'genome');
      origins.add(origin);
      const evidence=r.source.evidence ? ` · “${r.source.evidence}”` : r.source.field ? ` · ${r.source.field}` : '';
      const route=r.chain.map(a=>[a.side,a.axis,a.target,a.index].filter(x=>x!=null).join('.')).join(' ← ');
      return `${property.toUpperCase()} · ${fmt(r.value)} · ${provenanceLabel(origin)}${evidence}\n${route} → ${r.parameter}`;
    }).filter(Boolean);
    const originList=[...origins];
    const summaryOrigin=originList.length===1 ? originList[0] : 'mixed';
    els.partName.textContent=title(part);
    els.partGene.textContent='Resolved anatomical properties';
    els.partOrigin.textContent=originList.length===1 ? provenanceLabel(summaryOrigin) : 'Mixed provenance';
    els.partOrigin.className=summaryOrigin;
    els.partValue.textContent=[address.side,address.axis,address.target,address.index].filter(x=>x!=null).join(' · ');
    els.partEvidence.textContent=details.join('\n\n');
    els.partEvidence.style.whiteSpace='pre-line';
    els.inspector.classList.remove('hidden', 'is-3d');
    return;
  }
  if (Object.hasOwn(state.manual, gene)) {
    els.partName.textContent = title(part);
    els.partGene.textContent = geneDef(gene).label;
    els.partOrigin.textContent = "Manual override";
    els.partOrigin.className = "manual";
    els.partValue.textContent = fmt(state.manual[gene]);
    els.partEvidence.textContent = `Local edit; no Jev call. Original: ${fmt(state.genome[gene])}`;
    els.inspector.classList.remove("hidden", "is-3d");
    return;
  }
  const decision = [...state.decisions].reverse().find((d) => d.gene === gene),
    def = geneDef(gene);
  if (!decision) return;
  els.partName.textContent = title(part);
  els.partGene.textContent = def.label;
  els.partOrigin.textContent = decision.origin || "inferred";
  els.partOrigin.className = decision.origin || "inferred";
  els.partValue.textContent = fmt(decision.value);
  const parents = (decision.depends_on || []).map(key => `${title(key)} ${fmt(decision.dependency_values?.[key])}`).join(" · ");
  els.partEvidence.textContent = decision.origin === "explicit"
    ? `Prompt “${decision.evidence}” → locked ${decision.gene} → ${decision.renderer_rule_id || `geometry:${decision.gene}`}`
    : decision.origin === "derived"
      ? `${decision.evidence} → ${decision.renderer_rule_id || `geometry:${decision.gene}`} · no Jev probability`
      : `${parents ? `${parents} → ` : ""}Jev decision ${decision.index} → ${decision.renderer_rule_id || `geometry:${decision.gene}`} · open Decisions for its distribution`;
  els.inspector.classList.remove("hidden", "is-3d");
}

async function stream(url, payload, onEvent, signal) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-creature-forge": "1" },
    body: JSON.stringify(payload),
    signal,
  }).catch(() => { throw new Error("Could not reach the local Forge server. Start it with python -m backend.app, then refresh this page."); });
  if (!response.ok) {
    throw await responseError(response);
  }
  await readEvents(response, onEvent);
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const paintFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
async function constructionPaint() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Streaming can deliver many gene events in one network chunk. Without a
  // paint boundary the browser processes them all before drawing, so the
  // creature appears to pop in at the end. Yield at least one frame after a
  // drawable snapshot; slower playback speeds get a little extra breathing
  // room without adding a large artificial delay at the default 2x.
  await paintFrame();
  const speed = Number($("#speed").value) || 2;
  if (speed < 2) await pause(16 * (2 / speed - 1));
}


function forgeCompletePulse() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (state.completionTimer) clearTimeout(state.completionTimer);
  els.stage.classList.remove("forge-complete");
  void els.stage.offsetWidth;
  els.stage.classList.add("forge-complete");
  state.completionTimer = setTimeout(() => {
    els.stage.classList.remove("forge-complete");
    state.completionTimer = null;
  }, 920);
}

async function generate() {
  if (state.busy) {
    if (state.activeController) {
      state.activeController.abort();
      els.status.innerHTML = "<b></b> Stopping";
    }
    return;
  }
  const prompt = els.prompt.value.trim();
  if (prompt.length < 2) {
    toast("Describe a creature first.");
    els.prompt.focus();
    return;
  }
  const previous = captureCreature();
  let completed = false;
  state.prompt = prompt;
  reset();
  const controller = new AbortController();
  state.activeController = controller;
  busy(true, "Opening the forge");
  try {
    await stream("/api/generate", { prompt }, async (event) => {
      if (event.type === "call") { addCall(event.receipt); return; }
      if (event.type === "branch") {
        (event.receipts || []).forEach(addCall);
        state.branches.push(event);
        const branch = document.createElement("details");
        branch.className = "call-item branch-trace";
        branch.innerHTML = `<summary><span>Body-plan candidates · ${escape(event.selected?.plan || "no eligible branch")}</span><b>compare</b></summary>`;
        for (const candidate of event.branches) {
          const p = document.createElement("p");
          p.className = "dependency-link";
          p.style.padding = "0 12px";
          p.textContent = `${candidate.id === event.selected?.id ? "✓ Kept" : "Pruned"} · ${title(candidate.plan)} · prior ${Math.round(candidate.prior*100)}% · comparison ${Math.round((event.probabilities?.[candidate.id] || 0)*100)}% · ${Object.entries(candidate.anatomy).map(([k,v])=>`${title(k)}: ${fmt(v)}`).join(" · ")}`;
          branch.append(p);
        }
        els.timeline.append(branch);
        return;
      }
      if (event.type === "routing_contested") {
        const note = document.createElement("p");
        note.className = "constraint-note";
        note.textContent = `Contested route · ${event.question} Kept ${title(event.selected)} after two wordings.`;
        els.timeline.append(note);
        return;
      }
      if (event.type === "start") {
        els.model.textContent = event.model;
        els.name.textContent = spoken(prompt);
        return;
      }
      if (event.type === "validity") {
        addCall(event.receipt);
        const p = Math.round((event.validity?.probability || 0) * 100);
        els.chip.querySelector("span").textContent = `Validity · ${p}% creature request`;
        return;
      }
      if (event.type === "interpretation") {
        const note = document.createElement("p");
        note.className = "constraint-note";
        note.textContent = `Contested gate · ${event.question}`;
        els.timeline.append(note);
        return;
      }
      if (event.type === "rejected") {
        els.name.textContent = "Request not forged";
        els.empty.querySelector("p")?.replaceChildren(document.createTextNode("Describe an animal, person, fantasy creature or invented being to forge. This request was stopped before construction."));
        toast(`Not a creature request · stopped after ${event.totals.requests} Jev call`);
        return;
      }
      if (event.type === "constraints") {
        state.constraints = event.constraints || {};
        state.constraintSupport = event.support || [];
        state.warnings = event.warnings || [];
        for (const message of state.warnings) {
          const note = document.createElement("p");
          note.className = "constraint-note";
          note.textContent = message;
          els.timeline.append(note);
        }
        return;
      }
      if (event.type === "wave_complete") {
        if (event.phenotype) { state.phenotype = event.phenotype; stage3d?.update(state); }
        return;
      }
      if (event.type === "wave_start") {
        els.chip.querySelector("span").textContent =
          `Jev call · ${event.wave_label}`;
        return;
      }
      if (event.type === "gene") {
        addCall(event.receipt);
        event.callIndex =
          ["explicit", "derived"].includes(event.origin) ? null : state.calls.length;
        state.activeGene = event.gene;
        state.genome = { ...event.genome };
        state.decisions.push(event);
        state.snapshots.push({ ...state.genome });
        els.chip.querySelector("span").textContent =
          `${event.origin} · ${event.wave_label} · ${event.label}`;
        addDecision(event);
        renderGenome();
        draw();
        setStep(state.decisions.length - 1);
        if (state.genome.body_plan && !stage3d?.owns(state)) await constructionPaint();
        return;
      }
      if (event.type === "done") {
        els.name.textContent = spoken(prompt);
        state.genome = { ...state.genome, ...(event.genome || {}) };
        state.phenotype = event.phenotype || null; state.alternatives = event.alternatives || [];
        stage3d?.update(state, { settled: true });
        state.resolvedAnatomy = event.resolved_anatomy || null;
        state.provenance = event.provenance || null;
        state.constraintSupport = event.constraint_support || state.constraintSupport;
        for (const item of state.constraintSupport.filter(item => item.status !== "supported")) {
          const note = document.createElement("p");
          note.className = "constraint-note";
          note.textContent = `${title(item.status)} · ${item.phrase}${item.reason ? ` · ${item.reason}` : ""}`;
          els.timeline.append(note);
        }
        state.warnings = [...state.warnings, ...(event.structural_issues || [])];
        if (!DRAWN_ADAPTATIONS.has(state.genome.adaptation || "none")) {
          const note = document.createElement("p");
          note.className = "constraint-note";
          note.textContent = `Renderer limitation · ${title(state.genome.adaptation)} is preserved in the genome but has no dedicated geometry yet.`;
          els.timeline.append(note);
        }
        completed = true;
        toast(`Genome complete · ${event.totals.requests} Jev calls`);
      }
    }, controller.signal);
  } catch (error) {
    if (controller.signal.aborted) {
      if(previous)restoreCreature(previous);
      else { reset(); state.prompt=prompt; }
      toast(previous ? "Generation stopped · previous creature restored." : "Generation stopped cleanly.");
    }
    else toast(error.message);
    if (error.status === 503 || error.code === "authentication") {
      await openSettings();
      els.settingsFeedback.textContent = error.message;
    }
  } finally {
    if (state.activeController === controller) state.activeController = null;
    busy(false);
    draw();
    if (completed && !controller.signal.aborted) forgeCompletePulse();
  }
}


async function replay() {
  if (!state.snapshots.length || state.busy) return;
  const final = { ...state.genome },
    manual = { ...state.manual };
  state.replaying = true;
  state.stopReplay = false;
  busy(true, "Replaying construction");
  $("#stop-replay").disabled = false;
  $("#stop-replay").classList.remove("hidden");
  state.genome = {};
  state.manual = {};
  if (stage3d?.owns(state)) stage3d.replay(state);
  else draw();
  setStep(-1);
  await pause(180);
  for (let i = 0; i < state.snapshots.length && !state.stopReplay; i++) {
    state.activeGene = state.decisions[i]?.gene;
    state.genome = { ...state.snapshots[i] };
    els.chip.querySelector("span").textContent =
      `Replay · ${state.decisions[i]?.label || "decision"} · ${i + 1}/${state.snapshots.length}`;
    draw();
    setStep(i);
    renderGenome();
    await pause(stepDuration());
  }
  state.genome = final;
  state.manual = manual;
  state.replaying = false;
  $("#stop-replay").classList.add("hidden");
  busy(false);
  draw();
  forgeCompletePulse();
  renderGenome();
  setStep(state.decisions.length - 1);
  toast("Replay complete · local edits restored · no API call");
}

function stepDuration() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 20
    : Math.max(35, Math.min(160, 8000 / Math.max(1, state.snapshots.length))) / Number($("#speed").value);
}
function setStep(index) {
  const total =
    state.schema?.waves.reduce((n, w) => n + w.genes.length, 0) || 1;
  $("#construction-progress").style.setProperty(
    "--progress",
    `${Math.max(0, (index + 1) / Math.max(total, state.decisions.length)) * 100}%`,
  );
  $("#step-label").textContent =
    index < 0
      ? "AWAITING STRUCTURE"
      : `${String(index + 1).padStart(2, "0")} / ${Math.max(total, state.decisions.length)} · ${state.decisions[index]?.label || "decision"}`;
  const decisionNodes = [...els.timeline.querySelectorAll(".timeline-item")];
  decisionNodes.forEach((node, i) => {
    node.classList.toggle("current-step", i === index);
    node.classList.toggle("future-step", i > index);
  });
  const active = decisionNodes[index];
  if (active && !els.timeline.classList.contains("hidden"))
    active.scrollIntoView({ block: "nearest" });
}
function renderEditor() {
  const pane = $("#editor-fields");
  pane.replaceChildren();
  if (!state.genome.body_plan) {
    pane.textContent = "Forge a creature to edit its visual genome.";
    return;
  }
  for (const wave of state.schema?.waves || [])
    for (const def of wave.genes) {
      if (
        !Object.hasOwn(state.genome, def.id) ||
        [
          "archetype",
          "temperament",
          "movement",
          "strangeness",
          "size",
        ].includes(def.id)
      )
        continue;
      const locked = !!state.constraints[def.id],
        row = document.createElement("label");
      row.className = "editor-field";
      const label = document.createElement("span");
      label.textContent = def.label + (locked ? " · locked" : "");
      row.append(label);
      let input;
      const value = state.manual[def.id] ?? state.genome[def.id];
      if (def.id.endsWith("_color")) {
        input = document.createElement("input");
        input.type = "color";
        input.value = color(applyManual(state.genome,state.manual), def.id);
      } else if (def.primitive === "score") {
        input = document.createElement("input");
        input.type = "range";
        input.min = "0";
        input.max = String(def.scale.length - 1);
        input.step = ".05";
        input.value = value;
      } else {
        input = document.createElement("select");
        const choices =
          def.primitive === "noul" ? { true: "Yes", false: "No" } : def.options;
        for (const [k, v] of Object.entries(choices || {})) {
          const o = document.createElement("option");
          o.value = k;
          o.textContent = title(k);
          o.title = v;
          input.append(o);
        }
        input.value = String(value);
      }
      input.dataset.editGene = def.id;
      input.disabled = state.busy || (locked && !$("#override-locks").checked);
      input.setAttribute("aria-label", def.label);
      input.addEventListener("input", () => {
        const next =
          def.primitive === "score"
            ? Number(input.value)
            : def.primitive === "noul"
              ? input.value === "true"
              : input.value;
        state.manual[def.id] = next;
        state.manualHistory.push({
          gene: def.id,
          value: next,
          origin: "manual",
          timestamp: new Date().toISOString(),
          overrides_explicit: locked,
        });
        draw();
        renderGenome();
        stage3d?.sculpt(state);
        $("#edit-note").textContent =
          `${Object.keys(state.manual).length} local overrides · no Jev calls`;
      });
      row.append(input);
      pane.append(row);
    }
}

$("#override-locks").addEventListener("change", renderEditor);
$("#reset-edits").addEventListener("click", () => {
  state.manual = {};
  $("#edit-note").textContent = "Hand edits undone";
  stage3d?.sculpt(state);
  draw();
  renderGenome();
  renderEditor();
});
$("#stop-replay").addEventListener("click", () => (state.stopReplay = true));
$("#export").addEventListener("click", () => {
  const data = {
    format: EXPORT_FORMAT,
    export_schema_version: EXPORT_SCHEMA_VERSION,
    genome_schema_version: CURRENT_GENOME_VERSION,
    prompt: state.prompt,
    genome: state.genome,
    manual_overrides: state.manual,
    manual_history: state.manualHistory,
    constraints: state.constraints,
    decisions: state.decisions,
    branches: state.branches,
    warnings: state.warnings,
    constraint_support: state.constraintSupport,
    resolved_anatomy: state.resolvedAnatomy,
    provenance: state.provenance,
    calls: state.calls,
    snapshots: state.snapshots,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "creature-genome.json";
  a.click();
  URL.revokeObjectURL(url);
});

$("#import").addEventListener("click", () => $("#import-file").click());
$("#import-file").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file || state.busy) return;
  try {
    if (file.size > 10_000_000) throw new Error("Import is larger than 10 MB");
    const restored = validateImport(JSON.parse(await file.text()), state.schema);
    reset();
    state.prompt = restored.prompt;
    els.prompt.value = restored.prompt;
    state.genome = restored.genome;
    state.manual = restored.manual_overrides || {};
    state.manualHistory = restored.manual_history || [];
    state.constraints = restored.constraints || {};
    state.constraintSupport = restored.constraint_support || [];
    const calls = restored.calls || [];
    state.calls = [];
    state.snapshots = restored.snapshots?.length ? restored.snapshots : [restored.genome];
    state.branches = restored.branches || [];
    state.warnings = restored.warnings || [];
    state.resolvedAnatomy = restored.resolved_anatomy || null;
    state.provenance = restored.provenance || null;
    for (const receipt of calls) addCall(receipt);
    const decisions = restored.decisions || [];
    for (const decision of decisions) { state.decisions.push(decision); addDecision(decision); }
    els.name.textContent = spoken(restored.prompt || "Imported creature");
    if (stage3d) await stage3d.reopen(state);
    renderGenome(); renderEditor(); draw(); setStep(state.decisions.length - 1);
    toast("Creature opened. No Jev call.");
  } catch (error) {
    toast(`Import rejected · ${error.message}`);
  }
});

async function init() {
  stage3d = await Stage3D.create({ $, els, state, title, escape, toast, geneDef, change, useRunnerUp, addCall, openTab: (name) => document.querySelector(`[data-tab="${name}"]`).click() });
  try {
    const info = await fetch("/api/info").then((r) => r.json());
    state.schema = info.schema;
    updateKeyStatus(info);
    els.model.textContent = info.model;
    if (!info.key_configured) {
      toast("Add your TypeSafe key in settings to forge.");
    }
  } catch {
    toast("Could not load forge schema.");
  }
}

$("#open-settings").addEventListener("click", openSettings);
els.settings.addEventListener("cancel", event => { if (savingKey) event.preventDefault(); });
els.settings.addEventListener("close", () => { els.apiKey.value = ""; els.apiKey.type = "password"; });
$("#close-settings").addEventListener("click", () => els.settings.close());
$("#cancel-settings").addEventListener("click", () => els.settings.close());
$("#reveal-api-key").addEventListener("click", (event) => {
  const reveal = els.apiKey.type === "password";
  els.apiKey.type = reveal ? "text" : "password";
  event.currentTarget.textContent = reveal ? "Hide" : "Show";
  event.currentTarget.setAttribute("aria-pressed", String(reveal));
  event.currentTarget.setAttribute("aria-label", reveal ? "Hide API key" : "Show API key");
});
$("#api-key-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitKey();
});
els.clearApiKey.addEventListener("click", async () => {
  try {
    await setApiKey("");
    els.apiKey.value = "";
    toast(state.keyConfigured ? "Using the environment key." : "Session key forgotten.");
  } catch (error) {
    els.settingsFeedback.textContent = error.message;
  }
});

els.generate.addEventListener("click", generate);
els.prompt.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") generate();
});
els.replay.addEventListener("click", replay);
$("#zoom-in").addEventListener("click",()=>stage3d?.owns(state)?stage3d.view.zoom(1/1.35):zoomView(1.2));
$("#zoom-out").addEventListener("click",()=>stage3d?.owns(state)?stage3d.view.zoom(1.35):zoomView(1/1.2));
$("#fit-view").addEventListener("click",()=>stage3d?.owns(state)?stage3d.whole():fitView());
els.stage.addEventListener("wheel",event=>{
  if(!els.stage.querySelector("#specimen"))return;
  event.preventDefault();
  zoomView(Math.exp(-event.deltaY*.0015),event.clientX,event.clientY);
},{passive:false});
let pan=null,suppressStageClick=false;
els.stage.addEventListener("pointerdown",event=>{
  if(event.button!==0 || !els.stage.querySelector("#specimen"))return;
  // Do not capture the pointer yet. Capturing on pointerdown retargets a
  // normal click to #creature-stage in Chromium, which made anatomy clicks
  // stop reaching the provenance inspector after pan/zoom was introduced.
  pan={id:event.pointerId,x:event.clientX,y:event.clientY,startX:state.view.x,startY:state.view.y,moved:false,captured:false};
});
els.stage.addEventListener("pointermove",event=>{
  if(!pan || pan.id!==event.pointerId)return;
  const dx=event.clientX-pan.x,dy=event.clientY-pan.y;
  if(!pan.moved && Math.hypot(dx,dy)>4) {
    pan.moved=true;
    try {
      els.stage.setPointerCapture(event.pointerId);
      pan.captured=true;
    } catch { /* Pointer may already have ended; click handling still works. */ }
  }
  if(!pan.moved)return;
  state.view.x=pan.startX+dx; state.view.y=pan.startY+dy;
  els.stage.classList.add("panning"); applyView();
});
const endPan=event=>{
  if(!pan || pan.id!==event.pointerId)return;
  suppressStageClick=pan.moved;
  if(pan.captured && els.stage.hasPointerCapture?.(event.pointerId)) {
    try { els.stage.releasePointerCapture(event.pointerId); } catch {}
  }
  pan=null; els.stage.classList.remove("panning");
  setTimeout(()=>{suppressStageClick=false;},0);
};
els.stage.addEventListener("pointerup",endPan);
els.stage.addEventListener("pointercancel",endPan);
els.stage.addEventListener("dblclick",event=>{event.preventDefault();fitView();});
els.stage.addEventListener("click",event=>{
  if(suppressStageClick){event.preventDefault();event.stopImmediatePropagation();}
},true);
document.querySelectorAll(".tabs button").forEach((b) =>
  b.addEventListener("click", () => {
    document
      .querySelectorAll(".tabs button")
      .forEach((x) => x.classList.toggle("active", x === b));
    document
      .querySelectorAll("[data-pane]")
      .forEach((p) =>
        p.classList.toggle("hidden", p.dataset.pane !== b.dataset.tab),
      );
  }),
);
els.stage.addEventListener("click", (event) => {
  const part = event.target.closest("[data-gene]");
  if (part) showPart(part.dataset.part, part.dataset.gene,part);
});
els.genome.addEventListener("click", (event) => {
  const card = event.target.closest("[data-gene-card]");
  if (card)
    showPart(geneDef(card.dataset.geneCard).label, card.dataset.geneCard);
});
$("#close-inspector").addEventListener("click", () => {
  stage3d?.whole();
  els.inspector.classList.add("hidden");
  document
    .querySelectorAll(".selected-part")
    .forEach((x) => x.classList.remove("selected-part"));
});
els.stage.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    const part = event.target.closest("[data-gene]");
    if (part) {
      event.preventDefault();
      showPart(part.dataset.part, part.dataset.gene,part);
    }
  }
});
window.CreatureForge = {
  state,
  renderCreature,
  draw,
  renderGenome,
  renderEditor,
  replay,
  addDecision,
  addCall,
  setStep,
  get stage3d() { return stage3d; },
};
init();
