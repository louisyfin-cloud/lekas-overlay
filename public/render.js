/**
 * Canvas adapter.
 *
 * Executes the draw operations produced by layout.js. It holds no layout
 * decisions of its own: if something is in the wrong place, the bug is in
 * layout.js, not here.
 */

import { WIDTH, HEIGHT, fitPhoto } from "./layout.js";

const STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** The two faces the layout names: condensed for the result, regular for prose. */
const FAMILIES = { display: `"Barlow Condensed", ${STACK}`, body: `Barlow, ${STACK}` };

function fontOf(size, weight, family = "body") {
  return `${weight} ${size}px ${FAMILIES[family] || FAMILIES.body}`;
}

/**
 * The logo is loaded once and drawn from memory. A missing logo skips the
 * operation rather than throwing: the preview must survive a failed image.
 */
let logoImage = null;

export function loadLogo(src = "logo.png") {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      logoImage = image;
      resolve(true);
    };
    image.onerror = () => resolve(false);
    image.src = src;
  });
}

/**
 * Real text measurement, fed back into the layout so nothing overflows.
 * Letter-spacing is added manually because it is applied per character when
 * drawing, and `ctx.letterSpacing` is not available everywhere.
 */
export function makeMeasure(ctx) {
  return (text, size, weight, tracking = 0, family = "body") => {
    ctx.font = fontOf(size, weight, family);
    const base = ctx.measureText(text).width;
    return base + tracking * Math.max(0, text.length - 1);
  };
}

/** Draw one line character by character so tracking is exact. */
function drawTracked(ctx, text, x, y, tracking) {
  if (!tracking) {
    ctx.fillText(text, x, y);
    return;
  }
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + tracking;
  }
}

function lineWidth(ctx, text, tracking) {
  if (!tracking) return ctx.measureText(text).width;
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + tracking;
  return w - tracking;
}

/**
 * Draw the photo where layout.js says it goes. A portrait photo is scaled past
 * the frame edges and clipped by the canvas; a landscape photo is drawn whole,
 * over the black background.
 */
export function drawPhoto(ctx, photo) {
  // A detached <img> can report a layout width of zero; its intrinsic size is
  // the one that matters for the crop.
  const pw = photo.naturalWidth || photo.width;
  const ph = photo.naturalHeight || photo.height;
  if (!pw || !ph) return;
  const box = fitPhoto(pw, ph);
  ctx.drawImage(photo, box.x, box.y, box.w, box.h);
}

function drawOp(ctx, op) {
  if (op.type === "image") {
    if (!logoImage) return;
    ctx.drawImage(logoImage, op.x, op.y, op.w, op.h);
    return;
  }

  if (op.type === "rect") {
    ctx.save();
    ctx.globalAlpha = op.alpha ?? 1;
    ctx.fillStyle = op.fill;
    ctx.fillRect(op.x, op.y, op.w, op.h);
    ctx.restore();
    return;
  }

  if (op.type !== "text") return;

  ctx.save();
  ctx.globalAlpha = op.alpha ?? 1;
  ctx.fillStyle = op.fill || "#ffffff";
  ctx.textBaseline = op.baseline === "top" ? "top" : "alphabetic";
  ctx.font = fontOf(op.size, op.weight, op.family);

  const width = lineWidth(ctx, op.text, op.tracking);
  let x = op.x;
  if (op.align === "right") x = op.x - width;
  else if (op.align === "center") x = op.x - width / 2;

  if (op.shadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 3;
  }

  drawTracked(ctx, op.text, x, op.y, op.tracking);
  ctx.restore();
}

/**
 * @param {HTMLCanvasElement} canvas  already sized to 1080x1920
 * @param {object} opts
 * @param {ImageBitmap|HTMLImageElement|null} opts.photo
 * @param {object|null} opts.overlay  result of buildOverlay()
 * @param {boolean} [opts.transparent]  skip the photo and the black background,
 *   keeping the mark, the band and the text: the overlay as a reusable PNG
 */
export function render(canvas, { photo, overlay, transparent = false }) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  if (!transparent) {
    // Black, not a blur: a landscape photo keeps its whole frame and the bars
    // above and below are the same black as the band.
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (photo) drawPhoto(ctx, photo);
  }

  if (!overlay) return;

  for (const op of overlay.ops) drawOp(ctx, op);
}

/** Re-measure text for the current canvas, so layout fits the real font. */
export function measureFor(canvas) {
  return makeMeasure(canvas.getContext("2d"));
}

export function toBlob(canvas, type = "image/jpeg", quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode failed"))), type, quality);
  });
}
