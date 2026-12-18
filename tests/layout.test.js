import { test } from "node:test";
import assert from "node:assert/strict";

import {
  WIDTH,
  HEIGHT,
  MARGIN,
  SAFE,
  POSITIONS,
  WATERMARK,
  LOGO,
  TOP_CONTENT_Y,
  WATERMARK_CLEARANCE,
  DEFAULT_MEASURE,
  buildOverlay,
  fitPhoto,
  formatCategory,
  formatNumber,
  formatTime,
  percentile,
  textOps,
} from "../public/layout.js";

const POSITION_KEYS = ["top", "centre", "bottom-left", "bottom-centre", "bottom-right"];
const VARIANTS = ["band", "signature"];

const sample = {
  distance: "78 km",
  ms: 11086000, // 3:04:46
  pos: 834,
  total: 1705,
  cat: "Men Veteran (45 years & above)",
  sex: "M",
  catRank: 289,
  catSize: 633,
};

const CREDIT = "Louis Y.";

const textOf = (overlay) => textOps(overlay).map((op) => op.text);

/** The result block, without the pinned watermark. */
const blockOps = (overlay) => textOps(overlay).filter((op) => !op.watermark);

/** The event mark, which heads the card. */
const logoOp = (overlay) => overlay.ops.find((op) => op.type === "image");

const widthOf = (op) => DEFAULT_MEASURE(op.text, op.size, op.weight, op.tracking);

/** Horizontal span of an op once its alignment is applied. */
const spanOf = (op) => {
  const w = widthOf(op);
  if (op.align === "right") return [op.x - w, op.x];
  if (op.align === "center") return [op.x - w / 2, op.x + w / 2];
  return [op.x, op.x + w];
};

test("frame and safe area match the Story geometry", () => {
  assert.equal(WIDTH, 1080);
  assert.equal(HEIGHT, 1920);
  assert.deepEqual({ ...MARGIN }, { top: 250, bottom: 340, side: 65 });
  assert.equal(SAFE.x, 65);
  assert.equal(SAFE.right, 1015);
  assert.equal(SAFE.y, 250);
  assert.equal(SAFE.bottom, 1580);
  assert.equal(SAFE.w, 950);
  assert.equal(SAFE.h, 1330);
});

test("five placements, each with its own alignment", () => {
  assert.deepEqual(Object.keys(POSITIONS), POSITION_KEYS);
  assert.equal(POSITIONS.top.x, 65);
  assert.equal(POSITIONS.top.align, "left");
  assert.equal(POSITIONS.centre.align, "left");
  assert.equal(POSITIONS["bottom-left"].x, 65);
  assert.equal(POSITIONS["bottom-left"].align, "left");
  assert.equal(POSITIONS["bottom-centre"].x, 540);
  assert.equal(POSITIONS["bottom-centre"].align, "center");
  assert.equal(POSITIONS["bottom-right"].x, 1015);
  assert.equal(POSITIONS["bottom-right"].align, "right");
});

test("finish times print as results, not stopwatches", () => {
  assert.equal(formatTime(6778170), "1:52:58");
  assert.equal(formatTime(11086000), "3:04:46");
  assert.equal(formatTime(3599000), "59:59");
  assert.equal(formatTime(3600000), "1:00:00");
});

test("thousands are separated", () => {
  assert.equal(formatNumber(1705), "1,705");
  assert.equal(formatNumber(999), "999");
  assert.equal(formatNumber(1234567), "1,234,567");
});

test("percentile rounds up and never claims zero", () => {
  assert.equal(percentile(1, 1705), 1);
  assert.equal(percentile(834, 1705), 49);
  assert.equal(percentile(1705, 1705), 100);
  assert.equal(percentile(1, 0), 0);
});

test("category labels spell out the sex exactly once", () => {
  assert.equal(formatCategory("Men Open (22 years & above)", "M"), "Men Open (22+)");
  assert.equal(
    formatCategory("Women Veteran (40 years & above)", "F"),
    "Women Veteran (40+)",
  );
  assert.equal(
    formatCategory("Young Adults Boys (17-21 years old)", "M"),
    "Young Adults Boys (17\u201321)",
  );
  assert.equal(
    formatCategory("Open to all (17 years & above)", "M"),
    "Men \u00b7 Open to all (17+)",
  );
  assert.equal(
    formatCategory("Open to all (17 years & above)", "F"),
    "Women \u00b7 Open to all (17+)",
  );
  assert.equal(formatCategory("VIP Men", "M"), "VIP Men");
  // A mixed team is never labelled with one sex.
  assert.equal(
    formatCategory("Corporate / Open Team (22 years & above)", "M"),
    "Corporate / Open Team (22+)",
  );
});

test("nothing is drawn outside the safe area, in any variant or position", () => {
  for (const variant of VARIANTS) {
    for (const position of POSITION_KEYS) {
      const overlay = buildOverlay({ ...sample, variant, position });
      assert.equal(overlay.width, 1080);
      assert.equal(overlay.height, 1920);

      for (const op of textOps(overlay)) {
        const [left, right] = spanOf(op);
        assert.ok(op.y >= SAFE.y, `${variant}/${position} ${op.text}: starts above 250`);
        assert.ok(
          op.y + op.height <= SAFE.bottom,
          `${variant}/${position} ${op.text}: bottom ${op.y + op.height} passes 1580`,
        );
        assert.ok(left >= SAFE.x - 0.5, `${variant}/${position} ${op.text}: left ${left}`);
        assert.ok(right <= SAFE.right + 0.5, `${variant}/${position} ${op.text}: right ${right}`);
      }

      const logo = logoOp(overlay);
      assert.ok(logo.x >= SAFE.x && logo.x + logo.w <= SAFE.right, `${variant}/${position}: logo off the side`);
      assert.ok(logo.y >= SAFE.y && logo.y + logo.h <= SAFE.bottom, `${variant}/${position}: logo off the band`);

      for (const op of overlay.ops.filter((o) => o.type === "rect")) {
        assert.ok(op.y >= SAFE.y, `${variant}/${position}: band starts above 250`);
        assert.ok(op.y + op.h <= SAFE.bottom, `${variant}/${position}: band passes 1580`);
      }
    }
  }
});

test("the top sits under the mark and every bottom clears the watermark", () => {
  const bandOf = (overlay) => overlay.ops.find((op) => op.type === "rect");

  for (const variant of VARIANTS) {
    const pad = variant === "band" ? 56 : 0;
    const inset = variant === "band" ? 56 : WATERMARK_CLEARANCE;

    const top = buildOverlay({ ...sample, variant, position: "top" });
    const band = bandOf(top);
    if (band) assert.equal(band.y, TOP_CONTENT_Y);
    assert.equal(blockOps(top)[0].y, TOP_CONTENT_Y + pad);

    for (const position of ["bottom-left", "bottom-centre", "bottom-right"]) {
      const overlay = buildOverlay({ ...sample, variant, position });
      const rect = bandOf(overlay);
      if (rect) assert.equal(rect.y + rect.h, SAFE.bottom);
      const ops = blockOps(overlay);
      const last = ops[ops.length - 1];
      assert.equal(last.y + last.height, SAFE.bottom - inset);
    }
  }
});

test("centre centres the result block on the frame's middle", () => {
  for (const variant of VARIANTS) {
    const ops = blockOps(buildOverlay({ ...sample, variant, position: "centre" }));
    const middle = (ops[0].y + ops[ops.length - 1].y + ops[ops.length - 1].height) / 2;
    assert.ok(Math.abs(middle - 960) <= 1, `${variant}: block centre ${middle}, expected 960`);
  }
});

test("position changes where the block sits", () => {
  const tops = POSITION_KEYS.map(
    (position) => blockOps(buildOverlay({ ...sample, position }))[0].y,
  );
  const [top, centre, left, mid, right] = tops;
  assert.ok(top < centre && centre < left, `expected top < centre < bottom, got ${tops}`);
  assert.equal(left, mid, "the three bottom placements share a top edge");
  assert.equal(mid, right);
});

test("alignment follows the placement", () => {
  const aligned = (position) =>
    blockOps(buildOverlay({ ...sample, position })).map((op) => op.align);
  assert.deepEqual(new Set(aligned("top")), new Set(["left"]));
  assert.deepEqual(new Set(aligned("centre")), new Set(["left"]));
  assert.deepEqual(new Set(aligned("bottom-left")), new Set(["left"]));
  assert.deepEqual(new Set(aligned("bottom-centre")), new Set(["center"]));
  assert.deepEqual(new Set(aligned("bottom-right")), new Set(["right"]));
});

test("the credit is a small grey watermark, pinned to the bottom-left corner", () => {
  for (const variant of VARIANTS) {
    for (const position of POSITION_KEYS) {
      const ops = textOps(buildOverlay({ ...sample, variant, position }));
      const marks = ops.filter((op) => op.watermark);
      assert.equal(marks.length, 1, `${variant}/${position}: expected one watermark`);
      const mark = marks[0];
      assert.equal(mark.text, CREDIT);
      assert.equal(mark.size, WATERMARK.size);
      assert.equal(mark.size, 15, "the credit lost half its 30px size");
      assert.equal(mark.alpha, 0.5);
      assert.equal(mark.fill, "#c8c8c8");
      assert.equal(mark.align, "left");
      assert.equal(mark.x, 65);
      assert.equal(mark.y + mark.height, 1580);
      // Same corner on every placement: the watermark never follows the block.
      assert.equal(ops[ops.length - 1], mark, `${variant}/${position}: watermark is not last`);
    }
  }
});

test("the block is distance, time and two placings", () => {
  const texts = blockOps(buildOverlay(sample)).map((op) => op.text);
  assert.deepEqual(texts, [
    "78 KM",
    "3:04:46",
    "834 of 1,705 \u00b7 top 49%",
    "Men Veteran (45+) \u00b7 289 of 633",
  ]);
});

test("the display face carries the distance and the time only", () => {
  const families = blockOps(buildOverlay(sample)).map((op) => op.family);
  assert.deepEqual(families, ["display", "display", "body", "body"]);
  const mark = textOps(buildOverlay(sample)).find((op) => op.watermark);
  assert.equal(mark.family, "body");
});

test("no bib number and no speed reach the overlay", () => {
  for (const variant of VARIANTS) {
    const printed = textOf(buildOverlay({ ...sample, variant, bib: "70576" })).join(" | ");
    assert.ok(!/BIB/i.test(printed), printed);
    assert.ok(!printed.includes("70576"), printed);
    assert.ok(!/KM\/H|SPEED/i.test(printed), printed);
  }
});

test("a long category shrinks instead of overflowing", () => {
  const overlay = buildOverlay({
    ...sample,
    cat: "Corporate / Open Team (22 years & above) With An Extremely Long Suffix",
  });
  const category = textOps(overlay).find((op) => op.text.startsWith("Corporate"));
  assert.ok(category.size < 40, `expected the row to shrink, got ${category.size}px`);
  const [left, right] = spanOf(category);
  assert.ok(left >= SAFE.x && right <= SAFE.right + 0.5, `overflowed to ${left}..${right}`);
});

test("a landscape photo is shown whole, black above and below", () => {
  const box = fitPhoto(4000, 3000);
  assert.equal(box.mode, "contain");
  assert.equal(box.x, 0);
  assert.equal(box.w, WIDTH);
  assert.equal(box.h, 810);
  assert.equal(box.y, 555);
  assert.ok(box.y > 0 && box.y + box.h < HEIGHT, "no black bars");
  assert.equal(box.y, HEIGHT - (box.y + box.h), "bars are uneven");
});

test("a square photo is shown whole too", () => {
  const box = fitPhoto(2000, 2000);
  assert.equal(box.mode, "contain");
  assert.equal(box.h, WIDTH);
  assert.equal(box.y, (HEIGHT - WIDTH) / 2);
});

test("a portrait photo fills the frame", () => {
  const box = fitPhoto(3000, 4000);
  assert.equal(box.mode, "cover");
  assert.equal(box.h, HEIGHT);
  assert.equal(box.w, 1440);
  assert.equal(box.x, -180);
  assert.ok(box.x <= 0 && box.x + box.w >= WIDTH, "does not cover the width");
});

test("a 9:16 photo maps onto the frame exactly", () => {
  assert.deepEqual(fitPhoto(1080, 1920), {
    x: 0,
    y: 0,
    w: 1080,
    h: 1920,
    mode: "cover",
  });
});

test("a photo with no dimensions still yields a usable box", () => {
  const box = fitPhoto(0, 0);
  assert.ok([box.x, box.y, box.w, box.h].every(Number.isInteger));
  assert.ok(box.w > 0 && box.h > 0);
});

test("no name ever reaches the overlay", () => {
  const printed = textOf(buildOverlay(sample)).join(" | ");
  assert.ok(!/MOHD|BIN|CHAN|TAN /i.test(printed), printed);
});

test("the credit is the author's name, not a social handle", () => {
  const mark = textOps(buildOverlay(sample)).find((op) => op.watermark);
  assert.equal(mark.text, "Louis Y.");
  assert.ok(!mark.text.startsWith("@"), "a handle is still printed");
});

test("the logo is pinned at the top of the safe area, on every placement", () => {
  for (const variant of VARIANTS) {
    for (const position of POSITION_KEYS) {
      const op = logoOp(buildOverlay({ ...sample, variant, position }));
      assert.ok(op, "no image operation emitted");
      assert.equal(op.src, "logo.png");
      assert.equal(op.w, 320);
      assert.equal(op.h, 239);
      assert.equal(op.x, 380);
      assert.equal(op.y, 250);
    }
  }
});

test("the logo never moves with the placement", () => {
  const boxes = POSITION_KEYS.map((position) => logoOp(buildOverlay({ ...sample, position })));
  for (const box of boxes.slice(1)) assert.deepEqual(box, boxes[0]);
});

test("no text or band ever overlaps the logo", () => {
  for (const variant of VARIANTS) {
    for (const position of POSITION_KEYS) {
      const overlay = buildOverlay({ ...sample, variant, position });
      const logo = logoOp(overlay);
      const logoBottom = logo.y + logo.h;

      for (const op of blockOps(overlay)) {
        assert.ok(op.y >= logoBottom, `${variant}/${position}: text enters the logo`);
      }

      const band = overlay.ops.find((op) => op.type === "rect");
      if (band) {
        assert.ok(band.y >= logoBottom, `${variant}/${position}: band paints over the logo`);
      }
    }
  }
});

test("no result text ever overlaps the watermark", () => {
  for (const variant of VARIANTS) {
    for (const position of POSITION_KEYS) {
      const overlay = buildOverlay({ ...sample, variant, position });
      const mark = textOps(overlay).find((op) => op.watermark);
      for (const op of blockOps(overlay)) {
        assert.ok(
          op.y + op.height <= mark.y,
          `${variant}/${position}: ${op.text} runs into the watermark`,
        );
      }
    }
  }
});
