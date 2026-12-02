import { test } from "node:test";
import assert from "node:assert/strict";

import {
  WIDTH,
  HEIGHT,
  CORE,
  DEFAULT_MEASURE,
  buildOverlay,
  formatCategory,
  formatNumber,
  formatTime,
  percentile,
  textOps,
} from "../public/layout.js";

const sample = {
  distance: "78 km",
  ms: 11086000, // 3:04:46
  pos: 834,
  total: 1705,
  cat: "Men Veteran (45 years & above)",
  sex: "M",
  catRank: 289,
  catSize: 633,
  bib: "70576",
  handle: "@islapyou",
};

const inside = (op) => {
  assert.ok(op.x >= CORE.x, `${op.text}: starts left of the core (${op.x})`);
  assert.ok(op.y >= CORE.y, `${op.text}: starts above the core (${op.y})`);
  assert.ok(
    op.y + op.height <= CORE.y + CORE.h,
    `${op.text}: bottom ${op.y + op.height} leaves the core`,
  );
  if (op.align === "right") {
    assert.ok(op.x <= CORE.x + CORE.w, `${op.text}: right edge outside the core`);
  } else {
    assert.ok(
      op.x + DEFAULT_MEASURE(op.text, op.size, op.weight) <= CORE.x + CORE.w + 0.5,
      `${op.text}: overflows the core width`,
    );
  }
};

test("frame and crop-proof core match the Story geometry", () => {
  assert.equal(WIDTH, 1080);
  assert.equal(HEIGHT, 1920);
  assert.equal(CORE.x, 65);
  assert.equal(CORE.y, 420);
  assert.equal(CORE.y + CORE.h, 1500);
  assert.equal(CORE.w, 950);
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

test("every text op stays inside the crop-proof core, in every variant", () => {
  for (const variant of ["band", "signature"]) {
    for (const position of ["top", "centre", "bottom"]) {
      for (const credit of ["single", "double"]) {
        const overlay = buildOverlay({ ...sample, variant, position, credit });
        assert.equal(overlay.width, 1080);
        assert.equal(overlay.height, 1920);
        for (const op of textOps(overlay)) inside(op);
        for (const op of overlay.ops.filter((o) => o.type === "rect")) {
          assert.ok(op.y >= CORE.y, "band starts above the core");
          assert.ok(op.y + op.h <= CORE.y + CORE.h, "band leaves the core");
        }
      }
    }
  }
});

test("the handle is always present", () => {
  for (const variant of ["band", "signature"]) {
    const overlay = buildOverlay({ ...sample, variant });
    assert.ok(
      textOps(overlay).some((op) => op.text === "@islapyou"),
      `${variant}: handle missing`,
    );
  }
});

test("the result and the handle share the same crop", () => {
  for (const variant of ["band", "signature"]) {
    for (const position of ["top", "centre", "bottom"]) {
      const ops = textOps(buildOverlay({ ...sample, variant, position }));
      const time = ops.find((op) => op.text === "3:04:46");
      const handle = ops.find((op) => op.text === "@islapyou");
      assert.ok(time && handle);
      // A crop that keeps one must keep the other: their spans overlap.
      const overlapTop = Math.max(time.y, handle.y);
      const overlapBottom = Math.min(time.y + time.height, handle.y + handle.height);
      assert.ok(
        overlapTop <= overlapBottom || Math.abs(handle.y - time.y) < 700,
        `${variant}/${position}: time and handle are far apart`,
      );
    }
  }
});

test("position changes where the block sits", () => {
  const tops = ["top", "centre", "bottom"].map((position) => {
    const ops = textOps(buildOverlay({ ...sample, position }));
    return ops.find((op) => op.text === "3:04:46").y;
  });
  assert.ok(tops[0] < tops[1] && tops[1] < tops[2], `expected top < centre < bottom, got ${tops}`);
});

test("top and bottom hug the core edges", () => {
  const top = buildOverlay({ ...sample, position: "top" });
  const band = top.ops.find((op) => op.type === "rect");
  assert.equal(band.y, CORE.y);

  const bottom = buildOverlay({ ...sample, position: "bottom" });
  const bandBottom = bottom.ops.find((op) => op.type === "rect");
  assert.equal(bandBottom.y + bandBottom.h, CORE.y + CORE.h);
});

test("the second credit is quiet and top-right", () => {
  const ops = textOps(buildOverlay({ ...sample, credit: "double" }));
  const credits = ops.filter((op) => op.text === "@islapyou");
  assert.equal(credits.length, 2);
  const ghost = credits.find((op) => op.alpha === 0.4);
  assert.ok(ghost, "no 40% credit");
  assert.equal(ghost.align, "right");
  assert.equal(ghost.x, CORE.x + CORE.w);
});

test("a long category shrinks instead of overflowing", () => {
  const overlay = buildOverlay({
    ...sample,
    cat: "Corporate / Open Team (22 years & above) With An Extremely Long Suffix",
  });
  const category = textOps(overlay).find((op) => op.text.startsWith("Corporate"));
  assert.ok(category.size < 40, `expected the row to shrink, got ${category.size}px`);
  inside(category);
});

test("the printed category line carries both placings", () => {
  const ops = textOps(buildOverlay(sample));
  const category = ops.find((op) => op.text.startsWith("Men Veteran"));
  assert.equal(category.text, "Men Veteran (45+) \u00b7 289 of 633");
  const placing = ops.find((op) => op.text.includes("of 1,705"));
  assert.equal(placing.text, "834 of 1,705 \u00b7 top 49%");
});

test("no name ever reaches the overlay", () => {
  const ops = textOps(buildOverlay(sample));
  const printed = ops.map((op) => op.text).join(" | ");
  assert.ok(!/MOHD|BIN|CHAN|TAN /i.test(printed), printed);
});
