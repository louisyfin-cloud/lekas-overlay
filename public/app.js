import { buildOverlay } from "./layout.js";
import { loadLogo, measureFor, render, toBlob } from "./render.js";
import { decodePhoto, describeFailure } from "./photo.js";
import { createTracker } from "./track.js";

const canvas = document.getElementById("preview");
const bibInput = document.getElementById("bib");
const photoInput = document.getElementById("photo");
const statusEl = document.getElementById("status");
const choiceEl = document.getElementById("distance-choice");
const saveBtn = document.getElementById("save");
const saveTextBtn = document.getElementById("save-text");
const dropEl = document.getElementById("drop");
const previewSection = canvas.parentElement;
const track = createTracker();

/**
 * One state object, one paint. The page never asks "is the photo loaded?"
 * in more than one place, so the preview cannot drift out of sync with it.
 */
const state = {
  phase: "idle", // idle | searching | ready | notfound | unsupported | error
  bib: "",
  entry: null,
  photo: null,
  release: null,
  variant: "band",
  position: "bottom-left",
  index: null,
  distances: new Map(),
};

const MESSAGES = {
  idle: "Enter your bib number to find your result.",
  searching: "Looking up your bib…",
  notfound: "No finisher with that bib number. Check the number on your race bib.",
  unsupported: "That browser is too old for this tool. Try a current Chrome, Safari or Firefox.",
  error: "Could not load the results. Check your connection and reload.",
};

function setPhase(phase, message) {
  state.phase = phase;
  statusEl.textContent = message ?? MESSAGES[phase] ?? "";
  statusEl.dataset.phase = phase;
  updateActions();
}

function updateActions() {
  const ready = state.phase === "ready";
  saveBtn.disabled = !ready;
  saveTextBtn.disabled = !ready;
}

async function loadIndex() {
  const res = await fetch("data/index.json");
  if (!res.ok) throw new Error(`index ${res.status}`);
  const data = await res.json();
  state.index = data.bibs;
}

async function loadDistance(key) {
  if (state.distances.has(key)) return state.distances.get(key);
  const res = await fetch(`data/${key}.json`);
  if (!res.ok) throw new Error(`${key} ${res.status}`);
  const data = await res.json();
  const fields = data.fields;
  const rows = new Map();
  for (const row of data.rows) {
    const record = {};
    fields.forEach((field, i) => {
      record[field] = row[i];
    });
    rows.set(String(record.bib), record);
  }
  const distance = { label: data.distance, rows };
  state.distances.set(key, distance);
  return distance;
}

function clearChoices() {
  choiceEl.replaceChildren();
}

/** A bib can in principle appear in two distances; make the user pick. */
function offerChoices(keys) {
  clearChoices();
  for (const key of keys) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = key === "team" ? "105 km Team" : key.replace("d", "") + " km";
    button.addEventListener("click", () => selectDistance(key));
    choiceEl.append(button);
  }
  setPhase("searching", "This bib appears in more than one distance. Choose one.");
}

async function selectDistance(key, token) {
  clearChoices();
  try {
    const distance = await loadDistance(key);
    // A slower lookup must not overwrite a newer one.
    if (token !== undefined && token !== lookupToken) return;
    const row = distance.rows.get(state.bib);
    if (!row) {
      state.entry = null;
      setPhase("notfound");
      paint();
      return;
    }
    state.entry = { ...row, distance: distance.label };
    setPhase("ready", describeEntry(state.entry));
    track("lookup");
    paint();
  } catch (error) {
    state.entry = null;
    setPhase("error");
    paint();
  }
}

function describeEntry(entry) {
  const minutes = Math.floor(entry.ms / 60000);
  return `${entry.distance} · ${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m · ${entry.pos} of ${entry.total}`;
}

let lookupToken = 0;

async function lookup(bib) {
  const token = ++lookupToken;
  const normalized = bib.trim().toUpperCase().replace(/\s+/g, "");
  state.bib = normalized;
  state.entry = null;
  clearChoices();

  if (!normalized) {
    setPhase("idle");
    paint();
    return;
  }
  if (!state.index) {
    setPhase("searching");
    return;
  }

  const match = state.index[normalized];
  if (!match) {
    setPhase("notfound");
    paint();
    return;
  }

  setPhase("searching");
  if (Array.isArray(match)) {
    offerChoices(match);
    paint();
    return;
  }
  if (token !== lookupToken) return;
  await selectDistance(match, token);
}

function overlayFor() {
  if (!state.entry) return null;
  const e = state.entry;
  return buildOverlay(
    {
      distance: e.distance,
      ms: e.ms,
      pos: e.pos,
      total: e.total,
      cat: e.cat,
      sex: e.sex,
      catRank: e.catRank,
      catSize: e.catSize,
      variant: state.variant,
      position: state.position,
    },
    { measure: measureFor(canvas) },
  );
}

function paint() {
  previewSection.dataset.empty = String(!state.entry);
  render(canvas, { photo: state.photo, overlay: overlayFor() });
}

async function pickPhoto(file) {
  if (!file) return;
  try {
    const { photo, release } = await decodePhoto(file);
    state.release?.();
    state.photo = photo;
    state.release = release;
    dropEl.dataset.loaded = "true";
    track("photo");
    paint();
  } catch (error) {
    statusEl.textContent = describeFailure(error);
    statusEl.dataset.phase = "error";
  }
}

function bindSegmented(group) {
  const root = document.querySelector(`[data-group="${group}"]`);
  for (const button of root.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      for (const other of root.querySelectorAll("button")) {
        other.setAttribute("aria-pressed", String(other === button));
      }
      state[group] = button.dataset.value;
      paint();
    });
  }
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function filename(extension) {
  const bib = state.bib || "result";
  return `lekas-2026-${bib}.${extension}`;
}

async function saveStory() {
  if (state.phase !== "ready") return;
  const blob = await toBlob(canvas, "image/jpeg", 0.92);
  track("save", { repeat: true });
  download(blob, filename("jpg"));
}

async function saveTextOnly() {
  if (state.phase !== "ready") return;
  const scratch = document.createElement("canvas");
  scratch.width = canvas.width;
  scratch.height = canvas.height;
  render(scratch, { photo: null, overlay: overlayFor(), transparent: true });
  const blob = await toBlob(scratch, "image/png");
  track("save-png", { repeat: true });
  download(blob, filename("png"));
}

bibInput.addEventListener("input", () => lookup(bibInput.value));
document.querySelector(".linkish").addEventListener("click", (event) => {
  const bib = event.currentTarget.dataset.bib;
  bibInput.value = bib;
  lookup(bib);
});
photoInput.addEventListener("change", (event) => pickPhoto(event.target.files?.[0]));
saveBtn.addEventListener("click", saveStory);
saveTextBtn.addEventListener("click", saveTextOnly);

for (const group of ["variant", "position"]) bindSegmented(group);

for (const event of ["dragenter", "dragover"]) {
  dropEl.addEventListener(event, (e) => {
    e.preventDefault();
    dropEl.dataset.dragging = "true";
  });
}
for (const event of ["dragleave", "drop"]) {
  dropEl.addEventListener(event, (e) => {
    e.preventDefault();
    dropEl.dataset.dragging = "false";
  });
}
dropEl.addEventListener("drop", (e) => pickPhoto(e.dataTransfer?.files?.[0]));

async function start() {
  // Both faces must be in memory before the first paint, or the canvas would
  // measure the fallback stack and the export would disagree with the layout.
  try {
    await Promise.all([
      document.fonts.load('700 150px "Barlow Condensed"'),
      document.fonts.load('600 34px "Barlow Condensed"'),
      document.fonts.load("400 40px Barlow"),
      document.fonts.load("600 34px Barlow"),
    ]);
    await document.fonts.ready;
  } catch {
    // A font failure falls back to the system stack rather than blocking.
  }

  // A missing logo must not stop the page from working.
  await loadLogo("logo.png");

  setPhase("idle");
  paint();

  try {
    await loadIndex();
    if (state.bib) lookup(state.bib);
  } catch {
    setPhase("error");
  }
}

start();
