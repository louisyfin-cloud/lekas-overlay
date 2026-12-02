/**
 * Pure layout for the 1080x1920 Story overlay.
 *
 * This module decides *what* is drawn and *where*. It never touches a canvas,
 * so every position can be asserted in Node. The canvas adapter in render.js
 * only executes the returned operations.
 *
 * Geometry contract
 * -----------------
 * The whole frame is 1080x1920. Instagram's organic Story safe area is
 * 250 px from the top, 340 px from the bottom and 65 px from each side, so the
 * usable band is y 250..1580, x 65..1015.
 *
 * The crop-proof core is the central 1:1 square: any crop that keeps a square
 * of the frame keeps y 420..1500. The credit and the result both live inside
 * it, so a crop that removes the handle also removes the time.
 */

export const WIDTH = 1080;
export const HEIGHT = 1920;

export const SAFE = Object.freeze({ top: 250, bottom: 340, side: 65 });

/** Central 1:1 square, intersected with the side safe margins. */
export const CORE = Object.freeze({
  x: SAFE.side,
  y: (HEIGHT - WIDTH) / 2,
  w: WIDTH - SAFE.side * 2,
  h: WIDTH,
});

const INK = "#ffffff";
const BAND = "#0b0b0c";

const SEX_WORD = { M: "Men", F: "Women" };

function pad2(n) {
  return String(n).padStart(2, "0");
}

/**
 * Milliseconds to a finish time. Hours drop a leading zero, matching the
 * results sheet ("3:04:46", "1:52:58"), because a leading zero reads as a
 * stopwatch rather than a result.
 */
export function formatTime(ms) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

export function formatNumber(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** Finishing percentile, rounded up so "top 1%" is never claimed too early. */
export function percentile(pos, total) {
  if (!total) return 0;
  return Math.max(1, Math.ceil((pos / total) * 100));
}

/**
 * Category label in the form the overlay prints.
 *
 * The sheet writes ages out in full ("Men Open (22 years & above)"); the
 * overlay compresses them. Labels that already name the sex are left alone,
 * and a mixed team is never given one.
 */
export function formatCategory(label, sex) {
  let text = String(label)
    .replace(/\((\d+)\s+years?\s*&\s*above\)/i, "($1+)")
    .replace(/\((\d+)\s*-\s*(\d+)\s+years?\s+old\)/i, "($1\u2013$2)")
    .trim();

  const namesSex = /(^|\s)(men|women|boys|girls)\b/i.test(text);
  const mixed = /\bteam\b/i.test(text);
  if (!namesSex && !mixed && SEX_WORD[sex]) {
    text = `${SEX_WORD[sex]} \u00b7 ${text}`;
  }
  return text;
}

/**
 * Coarse width estimate, used only when no real measurer is supplied (tests).
 * The browser always passes canvas `measureText`, so published output is
 * measured rather than guessed.
 */
export const DEFAULT_MEASURE = (text, size, weight, tracking = 0) =>
  text.length * size * (weight >= 700 ? 0.62 : 0.55) + tracking * Math.max(0, text.length - 1);

/**
 * Shrink a row until it fits the content width. Nothing is truncated: a long
 * category label gets smaller, never clipped.
 */
function fit(text, size, weight, tracking, maxWidth, measure, min = 24) {
  let s = size;
  while (s > min && measure(text, s, weight, tracking) > maxWidth) s -= 2;
  return s;
}

/** One text row, measured before it is placed. */
function row(text, opts, measure, maxWidth) {
  const tracking = opts.tracking ?? 0;
  const size = fit(text, opts.size, opts.weight ?? 600, tracking, maxWidth, measure);
  return {
    text,
    size,
    weight: opts.weight ?? 600,
    alpha: opts.alpha ?? 1,
    tracking,
    height: Math.round(size * (opts.lineHeight ?? 1.2)),
  };
}

function block(rows, gaps) {
  const height = rows.reduce((sum, r) => sum + r.height, 0) + gaps.reduce((a, b) => a + b, 0);
  return { rows, gaps, height };
}

/**
 * Place a block inside the core and emit the text operations.
 * `pad` is the band's vertical breathing room; the block plus pad is what gets
 * anchored, so the band itself can never leave the crop-proof square.
 */
function placeBlock(b, position, pad) {
  const min = CORE.y + pad;
  const max = CORE.y + CORE.h - pad - b.height;
  let y;
  if (position === "top") y = min;
  else if (position === "bottom") y = max;
  else y = CORE.y + (CORE.h - b.height) / 2 - pad;
  y = Math.min(Math.max(y, min), Math.max(min, max));
  return Math.round(y);
}

function emitBlock(b, top, x, align) {
  const ops = [];
  let y = top;
  b.rows.forEach((r, i) => {
    ops.push({
      type: "text",
      x,
      y,
      text: r.text,
      size: r.size,
      weight: r.weight,
      alpha: r.alpha,
      tracking: r.tracking,
      height: r.height,
      align,
      baseline: "top",
    });
    y += r.height;
    if (i < b.gaps.length) y += b.gaps[i];
  });
  return ops;
}

/**
 * Build the overlay.
 *
 * @param {object} o
 * @param {string} o.distance   e.g. "78 km"
 * @param {number} o.ms         finish time in milliseconds
 * @param {number} o.pos        overall position
 * @param {number} o.total      finishers in the distance
 * @param {string} o.cat        category label as published
 * @param {string} o.sex        "M" or "F"
 * @param {number} o.catRank    position within the category
 * @param {number} o.catSize    finishers in the category
 * @param {string} o.bib
 * @param {string} o.handle     e.g. "@islapyou"
 * @param {"band"|"signature"} [o.variant]
 * @param {"top"|"centre"|"bottom"} [o.position]
 * @param {"single"|"double"} [o.credit]
 */
export function buildOverlay(o, options = {}) {
  const measure = options.measure || DEFAULT_MEASURE;
  const variant = o.variant === "signature" ? "signature" : "band";
  const position = ["top", "centre", "bottom"].includes(o.position) ? o.position : "bottom";
  const credit = o.credit === "double" ? "double" : "single";
  const handle = o.handle || "@islapyou";
  const r = (text, opts) => row(text, opts, measure, CORE.w);

  const timeText = formatTime(o.ms);
  const placing = `${formatNumber(o.pos)} of ${formatNumber(o.total)} \u00b7 top ${percentile(o.pos, o.total)}%`;
  const category = `${formatCategory(o.cat, o.sex)} \u00b7 ${formatNumber(o.catRank)} of ${formatNumber(o.catSize)}`;

  const b =
    variant === "band"
      ? block(
          [
            r(`BIB ${o.bib}`, { size: 26, weight: 600, tracking: 2, alpha: 0.6 }),
            r(o.distance.toUpperCase(), { size: 34, weight: 600, tracking: 4, alpha: 0.82 }),
            r(timeText, { size: 150, weight: 800, lineHeight: 1.1 }),
            r(placing, { size: 40, weight: 500, alpha: 0.92 }),
            r(category, { size: 40, weight: 500, alpha: 0.72 }),
            r(handle, { size: 38, weight: 700 }),
          ],
          [10, 18, 26, 12, 26],
        )
      : block(
          [
            r(`BIB ${o.bib}`, { size: 22, weight: 600, tracking: 2, alpha: 0.55 }),
            r(o.distance.toUpperCase(), { size: 28, weight: 600, tracking: 4, alpha: 0.8 }),
            r(timeText, { size: 96, weight: 700, lineHeight: 1.1 }),
            r(placing, { size: 34, weight: 500, alpha: 0.9 }),
            r(category, { size: 34, weight: 500, alpha: 0.72 }),
            r(handle, { size: 32, weight: 700 }),
          ],
          [10, 14, 18, 8, 20],
        );

  const pad = variant === "band" ? 56 : 0;
  const top = placeBlock(b, position, pad);
  const ops = [];

  if (variant === "band") {
    ops.push({
      type: "rect",
      x: 0,
      y: top - pad,
      w: WIDTH,
      h: b.height + pad * 2,
      fill: BAND,
      alpha: 0.62,
    });
  }

  const textOps = emitBlock(b, top, CORE.x, "left");
  if (variant === "signature") {
    for (const op of textOps) op.shadow = true;
  }
  ops.push(...textOps);

  if (credit === "double") {
    // The ghost credit owns the top-right of the core, unless the band has
    // claimed it, in which case it drops just below the band.
    const band = ops.find((op) => op.type === "rect");
    const ghostY =
      band && band.y < CORE.y + 120
        ? Math.min(band.y + band.h + 24, CORE.y + CORE.h - 36)
        : CORE.y;

    ops.push({
      type: "text",
      x: CORE.x + CORE.w,
      y: ghostY,
      text: handle,
      size: 30,
      weight: 600,
      alpha: 0.4,
      tracking: 0,
      height: Math.round(30 * 1.2),
      align: "right",
      baseline: "top",
      shadow: variant === "signature",
    });
  }

  return { width: WIDTH, height: HEIGHT, variant, position, ops };
}

/** Every text operation, for assertions and for the preview renderer. */
export function textOps(overlay) {
  return overlay.ops.filter((op) => op.type === "text");
}
