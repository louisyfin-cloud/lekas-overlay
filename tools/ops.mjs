/**
 * Emit overlay draw operations as JSON for the Pillow preview renderer.
 * Verification only; not shipped to the site.
 *
 *   node tools/ops.mjs > /tmp/opencode/ops.json
 */
import { buildOverlay, fitPhoto } from "../public/layout.js";

const sample = {
  distance: "78 km",
  ms: 11086000,
  pos: 834,
  total: 1705,
  cat: "Men Veteran (45 years & above)",
  sex: "M",
  catRank: 289,
  catSize: 633,
  handle: "@islapyou",
};

const positions = ["top", "centre", "bottom-left", "bottom-centre", "bottom-right"];

const out = [];
for (const variant of ["band", "signature"]) {
  for (const position of positions) {
    out.push({
      name: `${variant}-${position}`,
      overlay: buildOverlay({ ...sample, variant, position }),
    });
  }
}

// Photo placement, so the letterbox rule is visible and not just asserted.
out.push({
  name: "photo-landscape",
  overlay: buildOverlay({ ...sample, position: "bottom-left" }),
  photo: fitPhoto(4000, 3000),
});
out.push({
  name: "photo-portrait",
  overlay: buildOverlay({ ...sample, position: "bottom-right" }),
  photo: fitPhoto(3000, 4000),
});

process.stdout.write(JSON.stringify(out));
