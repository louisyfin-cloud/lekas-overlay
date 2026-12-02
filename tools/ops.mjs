/**
 * Emit overlay draw operations as JSON for the Pillow preview renderer.
 * Verification only; not shipped to the site.
 *
 *   node tools/ops.mjs > /tmp/opencode/ops.json
 */
import { buildOverlay } from "../public/layout.js";

const sample = {
  distance: "78 km",
  ms: 11086000,
  pos: 834,
  total: 1705,
  cat: "Men Veteran (45 years & above)",
  sex: "M",
  catRank: 289,
  catSize: 633,
  bib: "70576",
  handle: "@islapyou",
};

const out = [];
for (const variant of ["band", "signature"]) {
  for (const position of ["top", "centre", "bottom"]) {
    out.push({
      name: `${variant}-${position}`,
      overlay: buildOverlay({ ...sample, variant, position, credit: "double" }),
    });
  }
}

process.stdout.write(JSON.stringify(out));
