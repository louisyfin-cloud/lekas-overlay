/**
 * Pure layout for the 1080x1920 Story overlay.
 *
 * This module decides *what* is drawn and *where*. It never touches a canvas,
 * so every position can be asserted in Node. The canvas adapter in render.js
 * only executes the returned operations.
 *
 * Geometry contract
 * -----------------
 * The whole frame is 1080x1920. Instagram's organic Story safe area is 250 px
 * from the top, 340 px from the bottom (the reply bar) and 65 px from each
 * side, so the usable band is y 250..1580, x 65..1015. Nothing is drawn
 * outside it, and the text block is anchored to one edge of it.
 */

export const WIDTH = 1080;
export const HEIGHT = 1920;

export const MARGIN = Object.freeze({ top: 250, bottom: 340, side: 65 });

/** The rectangle text may occupy, in frame coordinates. */
export const SAFE = Object.freeze({
  x: MARGIN.side,
  y: MARGIN.top,
  w: WIDTH - MARGIN.side * 2,
  h: HEIGHT - MARGIN.top - MARGIN.bottom,
  right: WIDTH - MARGIN.side,
  bottom: HEIGHT - MARGIN.bottom,
});

/**
 * The five placements. A table rather than a branch: each entry fixes the
 * vertical anchor, the horizontal alignment, and the x the text hangs from.
 *
 * Centre is the frame's centre (960), not the safe band's centre (915), so a
 * centred block stays centred when the reply bar hides the bottom margin.
 */
export const POSITIONS = Object.freeze({
  top: { anchor: "top", align: "left", x: SAFE.x },
  centre: { anchor: "centre", align: "left", x: SAFE.x },
  "bottom-left": { anchor: "bottom", align: "left", x: SAFE.x },
  "bottom-centre": { anchor: "bottom", align: "center", x: WIDTH / 2 },
  "bottom-right": { anchor: "bottom", align: "right", x: SAFE.right },
});

export const DEFAULT_POSITION = "bottom-left";
export const DEFAULT_VARIANT = "band";

/**
 * The credit is a watermark, not a result line: one small grey mark in the
 * bottom-left corner of the safe area, in the same place on every placement.
 */
export const WATERMARK = Object.freeze({
  text: "Louis Y.",
  size: 15,
  weight: 600,
  alpha: 0.5,
  fill: "#c8c8c8",
  lineHeight: 1.2,
});

export const WATERMARK_HEIGHT = Math.round(WATERMARK.size * WATERMARK.lineHeight);

/**
 * The event mark, pinned to the top of the safe area on every placement.
 *
 * 320x239 is the mark's own ratio at 320 px wide. It is the organiser's
 * reversed lockup on a transparent background, so it needs no plate: the white
 * outline carries its dark type over any photo.
 */
export const LOGO = Object.freeze({ w: 320, h: 239, x: 380, y: 250, src: "logo.png" });

/** Space between the mark and anything anchored under it. */
export const LOGO_GAP = 40;

/** Where a `top` placement's outer edge sits, under the mark: 529. */
export const TOP_CONTENT_Y = LOGO.y + LOGO.h + LOGO_GAP;

/** Gap between the last result line and the pinned watermark strip. */
export const WATERMARK_GAP = 16;

/** How much bottom a block without a band yields to the watermark strip. */
export const WATERMARK_CLEARANCE = WATERMARK_HEIGHT + WATERMARK_GAP;

const BAND_FILL = "#0b0b0c";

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
 * Where a photo of w x h goes in the frame.
 *
 * Portrait photos fill the frame: the frame is narrower than the photo, so the
 * photo is scaled to cover and the overflow is split evenly, which keeps faces
 * near the middle. Landscape photos are never cropped: the whole photo is
 * scaled to the frame width and centred, leaving pure black above and below.
 *
 * A square counts as landscape, so it is shown whole rather than cropped.
 */
export function fitPhoto(w, h) {
  const pw = Math.max(1, Math.round(w || 0));
  const ph = Math.max(1, Math.round(h || 0));

  if (pw >= ph) {
    const dh = Math.round((ph * WIDTH) / pw);
    return { x: 0, y: Math.round((HEIGHT - dh) / 2), w: WIDTH, h: dh, mode: "contain" };
  }

  const scale = Math.max(WIDTH / pw, HEIGHT / ph);
  const dw = Math.round(pw * scale);
  const dh = Math.round(ph * scale);
  return {
    x: Math.round((WIDTH - dw) / 2),
    y: Math.round((HEIGHT - dh) / 2),
    w: dw,
    h: dh,
    mode: "cover",
  };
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
    family: opts.family ?? "body",
    height: Math.round(size * (opts.lineHeight ?? 1.2)),
  };
}

function block(rows, gaps) {
  const height = rows.reduce((sum, r) => sum + r.height, 0) + gaps.reduce((a, b) => a + b, 0);
  return { rows, gaps, height };
}

/**
 * Top edge of the text block. `pad` is the band's breathing room, so the band
 * and the text are anchored together: the band's outer edge sits on the
 * margin, the text sits `pad` inside it.
 */
function blockTop(anchor, height, pad, bottomInset) {
  if (anchor === "top") return TOP_CONTENT_Y + pad;
  if (anchor === "bottom") return SAFE.bottom - bottomInset - pad - height;
  return HEIGHT / 2 - height / 2;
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
      family: r.family,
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
 * Four lines: distance, finish time, overall placing, category placing. The
 * event mark is pinned at the top of the safe area and the watermark at the
 * bottom-left, so the placement control moves the result and nothing else.
 * The bib is deliberately absent: the image is public and the number adds
 * nothing a finisher needs on their own Story.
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
 * @param {string} [o.handle]   the credit mark; defaults to WATERMARK.text
 * @param {"band"|"signature"} [o.variant]
 * @param {"top"|"centre"|"bottom-left"|"bottom-centre"|"bottom-right"} [o.position]
 */
export function buildOverlay(o, options = {}) {
  const measure = options.measure || DEFAULT_MEASURE;
  const variant = o.variant === "signature" ? "signature" : "band";
  const position = POSITIONS[o.position] ? o.position : DEFAULT_POSITION;
  const { anchor, align, x } = POSITIONS[position];
  const handle = o.handle || WATERMARK.text;
  const r = (text, opts) => row(text, opts, measure, SAFE.w);

  const timeText = formatTime(o.ms);
  const placing = `${formatNumber(o.pos)} of ${formatNumber(o.total)} \u00b7 top ${percentile(o.pos, o.total)}%`;
  const category = `${formatCategory(o.cat, o.sex)} \u00b7 ${formatNumber(o.catRank)} of ${formatNumber(o.catSize)}`;

  const b =
    variant === "band"
      ? block(
          [
            r(o.distance.toUpperCase(), {
              size: 34,
              weight: 600,
              tracking: 4,
              alpha: 0.82,
              family: "display",
            }),
            r(timeText, { size: 150, weight: 800, lineHeight: 1.1, family: "display" }),
            r(placing, { size: 40, weight: 500, alpha: 0.92 }),
            r(category, { size: 40, weight: 500, alpha: 0.72 }),
          ],
          [18, 26, 12],
        )
      : block(
          [
            r(o.distance.toUpperCase(), {
              size: 28,
              weight: 600,
              tracking: 4,
              alpha: 0.8,
              family: "display",
            }),
            r(timeText, { size: 96, weight: 700, lineHeight: 1.1, family: "display" }),
            r(placing, { size: 34, weight: 500, alpha: 0.9 }),
            r(category, { size: 34, weight: 500, alpha: 0.72 }),
          ],
          [14, 18, 8],
        );

  const pad = variant === "band" ? 56 : 0;
  const bottomInset = variant === "band" ? 0 : WATERMARK_CLEARANCE;
  const top = Math.round(blockTop(anchor, b.height, pad, bottomInset));
  const ops = [];

  // Pinned above every placement: the result moves, the mark does not.
  ops.push({
    type: "image",
    src: LOGO.src,
    x: LOGO.x,
    y: LOGO.y,
    w: LOGO.w,
    h: LOGO.h,
  });

  if (variant === "band") {
    ops.push({
      type: "rect",
      x: 0,
      y: top - pad,
      w: WIDTH,
      h: b.height + pad * 2,
      fill: BAND_FILL,
      alpha: 0.74,
    });
  }

  const textOps = emitBlock(b, top, x, align);
  if (variant === "signature") {
    for (const op of textOps) op.shadow = true;
  }
  ops.push(...textOps);

  // Pinned, not placed: the watermark never moves with the block, so the
  // result and the credit cannot collide.
  ops.push({
    type: "text",
    x: SAFE.x,
    y: SAFE.bottom - WATERMARK_HEIGHT,
    text: handle,
    size: WATERMARK.size,
    weight: WATERMARK.weight,
    alpha: WATERMARK.alpha,
    fill: WATERMARK.fill,
    tracking: 0,
    family: "body",
    height: WATERMARK_HEIGHT,
    align: "left",
    baseline: "top",
    watermark: true,
  });

  return { width: WIDTH, height: HEIGHT, variant, position, ops };
}

/** Every text operation, for assertions and for the preview renderer. */
export function textOps(overlay) {
  return overlay.ops.filter((op) => op.type === "text");
}
