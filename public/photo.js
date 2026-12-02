/**
 * Photo decoding.
 *
 * Phones hand us whatever they have: JPEG, PNG, WebP, or Apple's HEIC. Safari
 * decodes HEIC natively; Chrome and Firefox do not. We try the native path
 * first and report a specific failure when it is not available, so the user
 * gets a sentence they can act on instead of a silent no-op.
 *
 * Detection reads the file's own `ftyp` box rather than trusting the MIME type
 * or the extension, both of which lie often enough to matter.
 */

const HEIF_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);

const MAX_EDGE = 2560;

export class PhotoError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/** The file's `ftyp` major brand, lowercased, or null. */
export async function sniffBrand(file) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head.length < 12) return null;
  const box = String.fromCharCode(...head.subarray(4, 8));
  if (box !== "ftyp") return null;
  return String.fromCharCode(...head.subarray(8, 12)).toLowerCase();
}

export function isHeif(brand) {
  return Boolean(brand && HEIF_BRANDS.has(brand));
}

async function shrink(bitmap) {
  const edge = Math.max(bitmap.width, bitmap.height);
  if (edge <= MAX_EDGE) return bitmap;
  const scale = MAX_EDGE / edge;
  const smaller = await createImageBitmap(bitmap, {
    resizeWidth: Math.round(bitmap.width * scale),
    resizeHeight: Math.round(bitmap.height * scale),
    resizeQuality: "high",
  });
  bitmap.close?.();
  return smaller;
}

async function viaImageElement(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new PhotoError("undecodable");
  }
  return { photo: img, release: () => URL.revokeObjectURL(url) };
}

/**
 * @returns {Promise<{photo: ImageBitmap|HTMLImageElement, heif: boolean, release: () => void}>}
 */
export async function decodePhoto(file) {
  const brand = await sniffBrand(file);
  const heif = isHeif(brand);

  try {
    const bitmap = await shrink(
      await createImageBitmap(file, { imageOrientation: "from-image" }),
    );
    return { photo: bitmap, heif, release: () => bitmap.close?.() };
  } catch {
    // Fall through: some browsers refuse createImageBitmap for formats the
    // <img> element still handles.
  }

  try {
    const { photo, release } = await viaImageElement(file);
    return { photo, heif, release };
  } catch {
    throw new PhotoError(heif ? "heif-unsupported" : "undecodable");
  }
}

export function describeFailure(error) {
  if (error?.code === "heif-unsupported") {
    return "This browser cannot open HEIC photos. Save the photo as JPEG first, or open this page in Safari.";
  }
  return "That file could not be read as an image. Try a JPEG or PNG.";
}
