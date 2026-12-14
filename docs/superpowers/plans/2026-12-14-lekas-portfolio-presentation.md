# Lekas Overlay Portfolio Presentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn a finished but never-launched tool into a portfolio piece that proves its author can find a problem, scope it, and direct a build — with a working demo, a real logo, and a brand-native look.

**Architecture:** No rewrite. A pure layout module gains one image operation and a type family, the canvas adapter executes it, and the surrounding page takes the event's palette and type. Narrative documents sit beside the code and explain the decisions rather than restating them.

**Tech Stack:** Plain ES modules, `<canvas>`, Cloudflare Pages Functions, D1, Node's built-in test runner, Pillow for offline previews. No dependencies, no build step.

**Spec:** `docs/superpowers/specs/2026-12-14-lekas-portfolio-design.md`

## Global Constraints

- Frame is `1080×1920`. Safe area is `x 65..1015`, `y 250..1580`.
- `public/layout.js` is pure: it returns draw operations and never touches a canvas.
- No third-party requests. `public/_headers` sets `default-src 'self'`. Fonts are self-hosted; there is no Google Fonts.
- The photo never leaves the device. Nothing may introduce an upload.
- Zero dependencies, no build step, no bundler.
- Brand blue `#0068c6` never carries type. White type on blue fill only.
- Credit text is exactly `Louis Y.`
- Contact address is exactly `louisyfin@gmail.com`
- Licence is MIT, with a carve-out for `public/logo.png` and the results data.
- The repository is not made public until Task 6.
- Nothing is committed to `main`. Work stays on `feat/portfolio-presentation`.
- Logo geometry: 300 px wide, 222 px tall, left edge 390, top edge 250.

## Review Focus

Input classes and failure modes the spec implies that no Node test reaches, most likely first. Each is verified in the browser in the task that owns the code.

- **A bib that appears in two distances.** `index.json` stores an array for those, and the user must still be able to pick one. The sample-bib affordance must not bypass that path.
- **A photo that fails to decode** — corrupt file, or HEIC in a browser without support. The status line must show `describeFailure`, never a silently blank canvas.
- **A canvas painted before the font has loaded.** The export silently falls back to a system font and the whole type decision evaporates.
- **The transparent PNG** must contain no logo and no black background.
- **A landscape photo with the logo at the top.** The white plate lands on the letterbox bar; it must look deliberate, not broken.

---

### Task 1: Repository hygiene and licence

**Files:**
- Modify: `.gitignore`
- Create: `LICENSE`
- Modify: `package.json`

**Interfaces:**
- Consumes: nothing.
- Produces: a repository that a public reader can legally use, and that does not commit Cloudflare account metadata.

- [ ] **Step 1: Ignore the wrangler state directory**

Add `.wrangler/` to `.gitignore` on its own line, after `scraper/cache/`.

- [ ] **Step 2: Verify nothing from wrangler is staged**

Run: `git status --short`
Expected: no line mentioning `.wrangler/` or `wrangler-account.json`.

- [ ] **Step 3: Write `LICENSE`**

MIT licence text, copyright line `Copyright (c) 2026 Louis Y.`, followed by this carve-out paragraph at the end of the file:

> This licence covers the source code in this repository. It does not cover
> `public/logo.png`, which is the RHB Lekas Highway Ride 2026 event mark and
> remains the property of its owner, nor the results data under `public/data/`,
> which is compiled from the organiser's published results and is not the
> author's to license. Neither is granted for reuse by this licence.

- [ ] **Step 4: Add package metadata**

In `package.json`, add `"license": "MIT"` and `"repository": { "type": "git", "url": "https://github.com/louisyfin-cloud/lekas-overlay.git" }`. Do not add `homepage` yet — the URL does not resolve until Task 15 deploys it.

- [ ] **Step 5: Verify the metadata parses**

Run: `node -e "const p=require('./package.json'); console.log(p.license, p.repository.url)"`
Expected: `MIT https://github.com/louisyfin-cloud/lekas-overlay.git`

- [ ] **Step 6: Commit**

```bash
git add .gitignore LICENSE package.json
git commit -m "Add licence, repository metadata and ignore wrangler state"
```

---

### Task 2: Data provenance and removal policy

**Files:**
- Create: `DATA.md`

**Interfaces:**
- Consumes: nothing.
- Produces: the document the spec requires to exist before the repository becomes public.

- [ ] **Step 1: Write `DATA.md` with these sections, in this order**

1. **What is here** — five files, one per distance, plus `index.json` mapping bib to distance. 2,510 rows.
2. **Where it came from** — scraped from the organiser's published official results, with the event date `2026-11-28`. `scraper/scrape.py` regenerates it.
3. **What each row holds** — `[bib, ms, pos, total, catRank, catSize, cat, sex]`, one line per field.
4. **What is deliberately absent** — names. No name is scraped, stored or published, and the raw HTML cache that contains them is gitignored.
5. **Why bib numbers remain** — the tool cannot work without them, and they are already published by the organiser. A bib alone is not a name.
6. **Permission** — state plainly that no permission has been sought from the organiser, that this is an unofficial tool with no affiliation or endorsement, and that the offer of free use stands whenever they see it.
7. **Removal on request** — any finisher or the organiser can ask for a row, a file or the whole dataset to be removed by writing to `louisyfin@gmail.com`, and it will be done. Do not promise a timeframe.
8. **Accuracy** — times and placings are reproduced as published; errors in the source are reproduced too.

- [ ] **Step 2: Verify the claims against the data**

Run: `node -e "const i=require('./public/data/index.json'); console.log(Object.keys(i.bibs).length)"`
Expected: `2510`

- [ ] **Step 3: Verify no name reaches the repository**

Run: `git grep -nIi -e "MOHD" -e "BIN " -- public/data | head`
Expected: no output.

- [ ] **Step 4: Commit**

```bash
git add DATA.md
git commit -m "Document data provenance, permission and removal policy"
```

---

### Task 3: Rename the credit to Louis Y.

**Files:**
- Modify: `public/layout.js:44-53`, `public/layout.js:239-245`
- Modify: `public/app.js:162-181`
- Modify: `public/index.html:81-92`
- Test: `tests/layout.test.js:24-36`

**Interfaces:**
- Consumes: `WATERMARK`, `buildOverlay`.
- Produces: `WATERMARK.text === "Louis Y."`; `buildOverlay` no longer takes a `handle` for the default case. `app.js` stops passing `handle`.

- [ ] **Step 1: Write the failing test**

In `tests/layout.test.js`, change `CREDIT` to `"Louis Y."` and remove `handle: "@islapyou"` from `sample`. Add:

```js
test("the credit is the author's name, not a social handle", () => {
  const mark = textOps(buildOverlay(sample)).find((op) => op.watermark);
  assert.equal(mark.text, "Louis Y.");
  assert.ok(!mark.text.startsWith("@"), "a handle is still printed");
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test tests/`
Expected: FAIL — `the credit is the author's name` reports `@islapyou`.

- [ ] **Step 3: Implement**

`public/layout.js`: `WATERMARK.text` becomes `"Louis Y."`, and the default in `buildOverlay` becomes `const handle = o.handle || WATERMARK.text;`. Update the JSDoc `@param` line for `handle`.
`public/app.js`: delete the `handle: "@islapyou",` line from `overlayFor`.
`public/index.html`: replace the `Brought to you by @islapyou` paragraph with `Built by Louis Y.` and delete the Buy me a coffee link and its sentence.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/`
Expected: PASS, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add public/layout.js public/app.js public/index.html tests/layout.test.js
git commit -m "Credit the author by name instead of a social handle"
```

---

### Task 4: Case study and decision log

**Files:**
- Create: `docs/case-study.md`
- Create: `docs/decisions.md`

**Interfaces:**
- Consumes: the facts in the spec's "What is true about this project".
- Produces: the two documents the README links to.

- [ ] **Step 1: Write `docs/case-study.md`**

Sections, in order, first person, plain voice, no marketing language:

1. **The gap** — device exports describe your own effort; official results place it against the field. That relative placing is the part worth sharing. The event published no shareable artifact.
2. **What I built** — one paragraph, pointing at the live tool.
3. **What I cut, and why** — a table with one row per cut: the bib number on the image, speed, accounts, uploads, a leaderboard, a browsable results index. One sentence of reason each.
4. **The two constraints that decided everything** — the photo never leaves the device; no third-party requests. Note that both are product promises that forced technical choices, including self-hosted fonts.
5. **Where the real site contradicted the plan** — positions of 1000+ render with a thousands separator; women's rows carry an extra CSS class. Both broke naive parsing. This is the strongest paragraph in the document; give it room.
6. **What I would do next** — product, not distribution. The reversed logo lockup from the organiser, HEIC handling, per-distance leaderboards. No audience claims.
7. **How it was made** — one honest paragraph: the author scoped it and made the product calls; AI wrote the code under that direction. Name what was checked rather than trusted: the layout is unit-tested in Node, and every placement was rasterised offline before it shipped.

- [ ] **Step 2: Write `docs/decisions.md`**

One entry per decision. Each entry is a heading plus three lines: **Decision**, **Rejected**, **Why**. Entries, in this order:

- Centre anchors on the frame's middle (960), not the safe band's middle (915).
- The credit is a pinned corner watermark, not a result line.
- Landscape photos are never cropped; portrait photos fill.
- The bib number is absent from the image.
- Speed is absent from the image.
- No name is ever scraped or committed.
- The event counter swallows every failure, so a broken counter can never cost someone their download.
- No build step and no dependencies.
- Fonts are self-hosted, never fetched from Google.
- The logo sits on its white plate rather than a transparent cut.
- The look is brand-native rather than full race livery.

- [ ] **Step 3: Verify every claim is already true in the code**

For each entry, open the file it describes and confirm. Specifically confirm `960` at `public/layout.js:192`, the watermark pin at `public/layout.js:294-310`, `PAGE` whitespace handling in `scraper/scrape.py`, and the swallow-all behaviour in `public/track.js`. Fix any entry the code contradicts.

- [ ] **Step 4: Commit**

```bash
git add docs/case-study.md docs/decisions.md
git commit -m "Write the case study and decision log"
```

---

### Task 5: README rewrite

**Files:**
- Rewrite: `README.md`

**Interfaces:**
- Consumes: `docs/case-study.md`, `docs/decisions.md`, `DATA.md`.
- Produces: the page a reader lands on.

- [ ] **Step 1: Restructure `README.md`**

Keep the existing engineering detail — it is good and it is evidence. Change the framing and the order:

1. Title, then one sentence on what it does.
2. One sentence on what it does. No screenshot yet — Task 14 adds it, and a broken image reference is worse than none.
3. Four lines of why, drawn from case study section 1. First person.
4. **What it does** — the existing bullets, trimmed.
5. **How it was made** — the honest paragraph from case study section 7, in two sentences, with a link to `docs/case-study.md`.
6. **Privacy** — keep verbatim; it is a strength.
7. **Layout rules** — keep, but add one paragraph on the logo: 300×222 at `y 250`, top-centre, and that `top` placement therefore anchors at `y 512`.
8. **Data** — keep the table, link to `DATA.md`.
9. **Development** and **Deployment** — keep, corrected per Task 15.
10. **Licence** — MIT for code, with the logo and data carve-out stated in one sentence.

- [ ] **Step 2: Remove every claim that is not true today**

Search for and delete: the `Live at` line (until Task 16 restores it with a working URL), and `Every push to main deploys` (Task 15 replaces it with the real mechanism). Run: `grep -nEi "live at|every push" README.md` — expected: no output.

- [ ] **Step 3: Verify links resolve**

Run: `grep -oE "\]\([^)]+\)" README.md | sort -u`
Expected: every relative path exists on disk. Check each with `test -f`.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "Lead the README with the problem and the build story"
```

---

### Task 6: Make the repository public

**Files:** none.

**Interfaces:**
- Consumes: Task 2 (`DATA.md`) and Task 5 (README) merged.
- Produces: a repository a prospective employer can open.

- [ ] **Step 1: Confirm the prerequisites are on `main`**

Run: `git log --oneline main..feat/portfolio-presentation`
Expected: every task from 1 to 5 listed. If any is missing, stop — the disclosure must not happen ahead of the documents.

- [ ] **Step 2: Merge to main**

Run: `git checkout main && git merge --no-ff feat/portfolio-presentation && git checkout feat/portfolio-presentation`
Expected: fast-forward-free merge commit; work continues on the feature branch.

- [ ] **Step 3: Push and flip visibility**

Run: `git push origin main`
Then: `gh repo edit louisyfin-cloud/lekas-overlay --visibility public --accept-visibility-change-consequences`
Expected: `git ls-remote --heads origin` lists `main`, and a logged-out `curl -s -o /dev/null -w "%{http_code}" https://api.github.com/repos/louisyfin-cloud/lekas-overlay` returns `200`.

- [ ] **Step 4: Set the description and topics**

Run: `gh repo edit louisyfin-cloud/lekas-overlay --description "Turn a finisher's own photo into an Instagram Story image carrying their official race result. Vanilla JS, no dependencies, photo never leaves the device." --add-topic canvas --add-topic cloudflare-pages --add-topic vanilla-js --add-topic portfolio`

- [ ] **Step 5: Confirm**

Run: `gh repo view louisyfin-cloud/lekas-overlay --json visibility,description,repositoryTopics`
Expected: `PUBLIC`, the description above, four topics.

---

### Task 7: Logo geometry in the pure layout

**Files:**
- Create: `public/logo.png` (moved from `Event Logo.png`)
- Modify: `public/layout.js`
- Test: `tests/layout.test.js`

**Interfaces:**
- Consumes: `SAFE`, `blockTop`.
- Produces: `LOGO` and `TOP_CONTENT_Y` exports; `buildOverlay` emits one operation of shape `{ type: "image", src: "logo.png", x: 390, y: 250, w: 300, h: 222 }`; `top` placement anchors at `TOP_CONTENT_Y`.

- [ ] **Step 1: Move the asset**

```bash
git mv "Event Logo.png" public/logo.png
```
Run: `node -e "require('fs').statSync('public/logo.png')"` — expected: no error. Then verify it is still 522×387 with `python3 -c "from PIL import Image; print(Image.open('public/logo.png').size)"`.

- [ ] **Step 2: Write the failing tests**

```js
test("the logo is fixed at the top of the safe area", () => {
  const op = buildOverlay(sample).ops.find((o) => o.type === "image");
  assert.ok(op, "no image operation emitted");
  assert.equal(op.src, "logo.png");
  assert.equal(op.w, 300);
  assert.equal(op.h, 222);
  assert.equal(op.x, 390);
  assert.equal(op.y, 250);
});

test("the logo stays inside the safe area and in the same place on every placement", () => {
  const boxes = POSITION_KEYS.map((position) =>
    buildOverlay({ ...sample, position }).ops.find((o) => o.type === "image"),
  );
  for (const op of boxes) {
    assert.ok(op.x >= SAFE.x && op.x + op.w <= SAFE.right, "logo leaves the side margins");
    assert.ok(op.y >= SAFE.y && op.y + op.h <= SAFE.bottom, "logo leaves the vertical band");
  }
  assert.deepEqual(boxes[0], boxes[4], "the logo moved with the placement");
});

test("no text or band ever overlaps the logo", () => {
  for (const variant of VARIANTS) {
    for (const position of POSITION_KEYS) {
      const overlay = buildOverlay({ ...sample, variant, position });
      const logo = overlay.ops.find((o) => o.type === "image");
      const logoBottom = logo.y + logo.h;
      for (const op of overlay.ops.filter((o) => o.type !== "image")) {
        const bottom = op.type === "rect" ? op.y + op.h : op.y + op.height;
        const overlaps = op.y < logoBottom && bottom > logo.y;
        assert.ok(!overlaps, `${variant}/${position}: ${op.type} collides with the logo`);
      }
    }
  }
});

test("top placement hangs below the logo", () => {
  for (const variant of VARIANTS) {
    const pad = variant === "band" ? 56 : 0;
    const overlay = buildOverlay({ ...sample, variant, position: "top" });
    const block = blockOps(overlay)[0];
    const logo = overlay.ops.find((o) => o.type === "image");
    assert.equal(block.y, logo.y + logo.h + 40 + pad);
  }
});
```

- [ ] **Step 3: Run them to verify they fail**

Run: `node --test tests/`
Expected: four failures; the first reports `no image operation emitted`.

- [ ] **Step 4: Implement**

In `public/layout.js`, export:

```js
export const LOGO = Object.freeze({ w: 300, h: 222, x: 390, y: 250, src: "logo.png" });
export const LOGO_GAP = 40;
export const TOP_CONTENT_Y = LOGO.y + LOGO.h + LOGO_GAP; // 512
```

`blockTop` returns `TOP_CONTENT_Y + pad` for the `top` anchor instead of `SAFE.y + pad`. In `buildOverlay`, push the image operation first, before the band rect, so the band can never paint over it.

Update the existing test `top sits on 250 and every bottom sits on 1580` to assert `512` instead of `250`, and rename it to `top hangs below the logo and every bottom sits on 1580`.

- [ ] **Step 5: Run all tests**

Run: `node --test tests/`
Expected: PASS, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add public/logo.png public/layout.js tests/layout.test.js
git commit -m "Pin the race logo at the top of the safe area"
```

---

### Task 8: Draw the logo, and keep it out of the PNG

**Files:**
- Modify: `public/render.js`
- Modify: `public/app.js`

**Interfaces:**
- Consumes: the `image` operation from Task 7.
- Produces: `render(canvas, { photo, overlay, transparent })` draws image operations unless `transparent` is true.

- [ ] **Step 1: Add image drawing to the canvas adapter**

In `drawOp`, handle `op.type === "image"` before the text branch: `ctx.drawImage(image, op.x, op.y, op.w, op.h)`. The image comes from a module-level `let logoImage = null` and an exported `loadLogo(src) => Promise<void>` that assigns it. If `logoImage` is null, skip the operation silently rather than throwing — a missing logo must not break the preview.

- [ ] **Step 2: Skip image operations when rendering transparent**

In `render`, loop `overlay.ops` and `continue` past `op.type === "image"` when `transparent` is true, with a comment saying the text-only export is text only by definition.

- [ ] **Step 3: Load the logo before the first paint**

In `public/app.js`, wrap the existing module-tail initialisation (`setPhase("idle")`, `paint()`, `loadIndex()`) in an `async function start()`. Inside it, `await loadLogo("logo.png")` before the first `paint()`. Call `start()` at the end of the module. A failed logo load must not prevent the page from starting: catch and continue.

- [ ] **Step 4: Verify by screenshot**

Start `python3 -m http.server 8765 --directory public`, open `http://localhost:8765` in the in-app browser, enter `50898`, choose a portrait photo. Confirm: the logo appears top-centre over the image; choosing `Top` moves the result block below it.

Then repeat with a landscape photo and confirm the white plate sits on the black letterbox bar and reads as deliberate.

Then download the PNG and confirm it is transparent, with text but no logo and no black.

- [ ] **Step 5: Commit**

```bash
git add public/render.js public/app.js
git commit -m "Draw the logo on the Story image but not on the text export"
```

---

### Task 9: Teach the offline preview about images

**Files:**
- Modify: `tools/preview.py`

**Interfaces:**
- Consumes: the operation stream from `tools/ops.mjs`, which already emits every operation unchanged.
- Produces: a preview that draws the logo instead of silently omitting it.

- [ ] **Step 1: Declare the font substitution in the module docstring**

Add one sentence: Pillow renders with DejaVu, so previews are positionally faithful and typographically approximate; the shipped font is Barlow.

- [ ] **Step 2: Draw image operations**

In `render`, alongside the existing rect pass, handle `op["type"] == "image"` by opening `PUBLIC_DIR / op["src"]` with `Image.open(...).convert("RGBA")`, resizing to `(op["w"], op["h"])` with `Image.LANCZOS`, and compositing at `(op["x"], op["y"])`. Resolve `PUBLIC_DIR` as the repository's `public` directory relative to the script.

- [ ] **Step 3: Fail loudly on an unknown operation type**

After the rect, image and text passes, collect operation types and `assert` every type is one of `rect`, `image`, `text`. Silent skipping is the bug this task exists to prevent.

- [ ] **Step 4: Run it**

```bash
node tools/ops.mjs > /tmp/opencode/ops.json
python3 tools/preview.py /tmp/opencode/ops.json /tmp/opencode
```
Expected: ten PNGs written. Open `/tmp/opencode/band-top.png` in the image viewer and confirm the logo is present and the text block sits below it.

- [ ] **Step 5: Commit**

```bash
git add tools/preview.py
git commit -m "Rasterise the logo in the offline preview"
```

---

### Task 10: Self-host the type

**Files:**
- Create: `public/fonts/barlow-400.woff2`
- Create: `public/fonts/barlow-600.woff2`
- Create: `public/fonts/barlow-condensed-600.woff2`
- Create: `public/fonts/barlow-condensed-700.woff2`
- Create: `public/fonts/OFL.txt`

**Interfaces:**
- Consumes: nothing.
- Produces: four font files and their licence, served from `fonts/`.

- [ ] **Step 1: Fetch the CSS and extract the woff2 URLs**

```bash
mkdir -p public/fonts /tmp/opencode/fonts
curl -sS -H 'User-Agent: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36' \
  'https://fonts.googleapis.com/css2?family=Barlow:wght@400;600&family=Barlow+Condensed:wght@600;700&display=swap' \
  > /tmp/opencode/fonts/barlow.css
grep -oE 'https://[^)]+\.woff2' /tmp/opencode/fonts/barlow.css | sort -u
```
Expected: at least four URLs. Download them into `/tmp/opencode/fonts/`.

- [ ] **Step 2: Verify they are real woff2 files**

Run: `for f in /tmp/opencode/fonts/*.woff2; do printf '%s ' "$f"; head -c4 "$f"; echo; done`
Expected: every file begins with `wOF2`.

- [ ] **Step 3: Place them under the four names above**

Match by the `font-family` and `font-weight` blocks in the CSS, not by URL order. Then verify each file's size is between 10 KB and 60 KB. If any exceeds 60 KB it is the wrong subset — fetch the `latin` subset only, using `&subset=latin` or the `unicode-range` block that covers `U+0000-00FF`.

- [ ] **Step 4: Add the licence**

Save the SIL Open Font License 1.1 text as `public/fonts/OFL.txt`, naming Barlow and Barlow Condensed. It is served, not linked, so it satisfies the licence's redistribution term.

- [ ] **Step 5: Commit**

```bash
git add public/fonts
git commit -m "Vendor Barlow and Barlow Condensed with their licence"
```

---

### Task 11: Wire the type through CSS and canvas

**Files:**
- Modify: `public/style.css`
- Modify: `public/layout.js`
- Modify: `public/render.js`
- Modify: `public/app.js`
- Test: `tests/layout.test.js`

**Interfaces:**
- Consumes: the four font files from Task 10.
- Produces: `@font-face` declarations; a `family` field on text operations with values `"display"` or `"body"`; `render.js` `fontOf(size, weight, family)`; a page that does not paint until both families are ready.

- [ ] **Step 1: Write the failing test**

```js
test("the display face carries the distance and the time only", () => {
  const families = blockOps(buildOverlay(sample)).map((op) => op.family);
  assert.deepEqual(families, ["display", "display", "body", "body"]);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test tests/` — expected: FAIL with `[undefined, undefined, undefined, undefined]`.

- [ ] **Step 3: Implement the layout field**

In `public/layout.js`, `row()` copies `opts.family ?? "body"` onto the operation. The distance row and the time row in both variants pass `family: "display"`. The watermark operation gets `family: "body"`.

- [ ] **Step 4: Implement the CSS declarations**

In `public/style.css`, four `@font-face` blocks pointing at `fonts/*.woff2`, `font-display: swap`, and `unicode-range` matching what was vendored. Set `body { font-family: Barlow, ...system stack... }` and headings (`h1`, `input[type="text"]`, `.drop-title`) to `"Barlow Condensed", Barlow, ...`.

- [ ] **Step 5: Implement the canvas families**

In `public/render.js`, replace the single `FAMILY` constant with:

```js
const FAMILIES = { display: '"Barlow Condensed", ' + STACK, body: 'Barlow, ' + STACK };
```

`fontOf(size, weight, family = "body")` reads from it. `makeMeasure` must pass the family through, and `drawOp` must set `ctx.font = fontOf(op.size, op.weight, op.family)`.

- [ ] **Step 6: Block the first paint on the fonts**

In `public/app.js` `start()`, before `loadLogo`, await each face explicitly and then `document.fonts.ready`:

```js
await Promise.all([
  document.fonts.load('700 150px "Barlow Condensed"'),
  document.fonts.load('600 34px "Barlow Condensed"'),
  document.fonts.load('400 40px Barlow'),
  document.fonts.load('600 34px Barlow'),
]);
await document.fonts.ready;
```

Do not remove the `measureFor(canvas)` call in `overlayFor`; measurement must use the loaded face.

- [ ] **Step 7: Verify**

Run: `node --test tests/` — expected: PASS.
Then serve and screenshot the page, and export a Story image. Confirm in the exported JPEG that the time is a condensed face and not the system sans.

- [ ] **Step 8: Commit**

```bash
git add public/style.css public/layout.js public/render.js public/app.js tests/layout.test.js
git commit -m "Set the page and the export in Barlow"
```

---

### Task 12: Event palette

**Files:**
- Modify: `public/style.css`

**Interfaces:**
- Consumes: nothing.
- Produces: `--brand: #0068c6` replacing `--accent`, with brand colour confined to fills, borders and focus rings.

- [ ] **Step 1: Replace the accent token**

Rename `--accent` to `--brand` with value `#0068c6`; delete `--accent-ink`, which becomes unused. Update every reference.

- [ ] **Step 2: Apply the no-type rule**

- `button.primary`: `background: var(--brand)`, `color: #ffffff`.
- `.status[data-phase="ready"]`: `color: var(--ink)`.
- `footer a`: `color: var(--ink)` with the existing underline retained.
- `.drop[data-dragging="true"]`: `border-color: var(--brand)`, `background: rgba(0, 104, 198, 0.10)`.
- `.drop[data-loaded="true"]`: `border-color: rgba(0, 104, 198, 0.55)`.
- `.group button[aria-pressed="true"]`: `border-color: rgba(0, 104, 198, 0.6)`.
- Focus outline: `var(--brand)`.

- [ ] **Step 3: Verify contrast**

Compute the contrast of white on `#0068c6` and of `#f4f5f7` on `#0e0f11`. Both must be at least 4.5:1. Record the measured numbers in the commit body.

- [ ] **Step 4: Verify nothing blue carries text**

Run: `grep -nE "color: *var\(--brand\)|color: *#0068c6" public/style.css`
Expected: no output.

- [ ] **Step 5: Commit**

```bash
git add public/style.css
git commit -m "Move the palette onto the event's blue"
```

---

### Task 13: Empty state and sample bib

**Files:**
- Modify: `public/index.html`
- Modify: `public/app.js`
- Modify: `public/style.css`

**Interfaces:**
- Consumes: `lookup(bib)`, `state.phase`.
- Produces: a preview that is not a black 9:16 void before a result exists, and a one-click sample bib.

- [ ] **Step 1: Add the sample affordance**

Under `#status`, add:

```html
<p class="hint">
  No bib number? <button type="button" class="linkish" data-bib="50898">Try 50898</button>.
</p>
```

`50898` resolves to 78 km, 3:04:46, 835 of 1,705.

- [ ] **Step 2: Wire it**

In `public/app.js`, add one listener on `.linkish` that sets `bibInput.value = button.dataset.bib` and calls `lookup(bibInput.value)`. It must go through `lookup`, not `selectDistance`, so a two-distance bib still offers the choice.

- [ ] **Step 3: Replace the void**

Give the preview section `data-empty="true"` in the markup. In `paint()`, set `previewSection.dataset.empty = String(!state.entry)`. In CSS, when `data-empty="true"`, cap the canvas to `aspect-ratio: 9 / 16`, `max-height: 220px`, and overlay a centred `Your Story image will appear here` card on the section. When a result exists, the section returns to full width.

- [ ] **Step 4: Verify**

Serve, screenshot the empty page at 390 px wide. Confirm the preview is a compact card, not a full-screen black rectangle, and that `Try 50898` fills the input and renders a result.

Then choose a corrupt file — a `.txt` renamed to `.jpg` — and confirm the status line shows a readable failure message and the rest of the page still works. A blank canvas with no message is a failure.

- [ ] **Step 5: Commit**

```bash
git add public/index.html public/app.js public/style.css
git commit -m "Give the empty page something to show and a bib to try"
```

---

### Task 14: Screenshots for the README

**Files:**
- Create: `docs/images/site.png`
- Create: `docs/images/story.jpg`
- Modify: `README.md`

**Interfaces:**
- Consumes: the finished page and the export.
- Produces: the visual the README opens with.

- [ ] **Step 1: Capture the page**

Serve, open at 390×844, look up `50898`, pick a photo, and screenshot the full page. Save as `docs/images/site.png`. Keep it under 400 KB; re-encode if needed.

- [ ] **Step 2: Capture the export**

Download the Story JPEG from the same state and save it as `docs/images/story.jpg`. It is 1080×1920; accept the size.

- [ ] **Step 3: Point the README at them**

Replace the placeholder image reference from Task 5 with `docs/images/site.png`, and add `docs/images/story.jpg` beside the "What it does" section.

- [ ] **Step 4: Commit**

```bash
git add docs/images README.md
git commit -m "Show the tool and its output in the README"
```

---

### Task 15: Reproducible deploy

**Files:**
- Create: `wrangler.toml`
- Modify: `README.md`

**Interfaces:**
- Consumes: the existing D1 database `lekas-overlay`, id `f0446ff8-e737-425f-930a-08828608958c`.
- Produces: a Pages project named `lekas-overlay` with a `DB` binding, deployed from the repository.

- [ ] **Step 1: Write `wrangler.toml`**

```toml
name = "lekas-overlay"
pages_build_output_dir = "public"
compatibility_date = "2026-12-01"

[[d1_databases]]
binding = "DB"
database_name = "lekas-overlay"
database_id = "f0446ff8-e737-425f-930a-08828608958c"
```

- [ ] **Step 2: Confirm the binding is what the function expects**

Read `functions/api/e.js` and confirm it reads `env.DB`. If the name differs, fix `wrangler.toml` rather than the function.

- [ ] **Step 3: Deploy — requires the author's explicit go-ahead**

Run: `npx --no-install wrangler pages deploy public --project-name lekas-overlay`
Expected: a deployment URL ending `lekas-overlay.pages.dev`.

- [ ] **Step 4: Verify the site and the counter**

Run: `curl -s -o /dev/null -w "%{http_code}" https://lekas-overlay.pages.dev` — expected `200`.
Then `curl -s -X POST "https://lekas-overlay.pages.dev/api/e?e=lookup"` — expected `204` or `200`.
Then `npx --no-install wrangler d1 execute lekas-overlay --remote --command "select day, name, n from events order by day desc, name;"` — expected one row, `lookup`, `1`.

- [ ] **Step 5: Correct the README's deployment claim**

Replace `Every push to main deploys` with the actual mechanism: deploy with `wrangler pages deploy public --project-name lekas-overlay`, and note that `wrangler.toml` carries the `DB` binding.

- [ ] **Step 6: Commit**

```bash
git add wrangler.toml README.md
git commit -m "Deploy from the repository with a committed D1 binding"
```

---

### Task 16: Restore the live link

**Files:**
- Modify: `README.md`
- Modify: `docs/case-study.md`

**Interfaces:**
- Consumes: the verified URL from Task 15.
- Produces: the claim, backed by a `200`.

- [ ] **Step 1: Re-verify before claiming**

Run: `curl -s -o /dev/null -w "%{http_code}" https://lekas-overlay.pages.dev`
Expected: `200`. If it is not, stop; do not write the line.

- [ ] **Step 2: Add the line**

Under the title: `Live at <https://lekas-overlay.pages.dev>.` Add the same link to case study section 2.

- [ ] **Step 3: Set the repository homepage**

Run: `gh repo edit louisyfin-cloud/lekas-overlay --homepage https://lekas-overlay.pages.dev`

Also add `"homepage": "https://lekas-overlay.pages.dev"` to `package.json`, now that the URL resolves.

- [ ] **Step 4: Commit, merge and push**

```bash
git add README.md docs/case-study.md package.json
git commit -m "Link the live tool"
git checkout main && git merge --no-ff feat/portfolio-presentation && git push origin main
git checkout feat/portfolio-presentation
```

- [ ] **Step 5: Final gate**

Run: `node --test tests/` and `git status --short`.
Expected: all tests pass, working tree clean, `main` and `origin/main` identical.
