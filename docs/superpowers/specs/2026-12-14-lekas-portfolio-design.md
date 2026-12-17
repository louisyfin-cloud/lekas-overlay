# Lekas Overlay — portfolio presentation design

Date: 2026-12-14
Status: approved
Branch: `feat/portfolio-presentation`
Checkpoint: `08033f1` (`main`, clean, matches `origin/main`)

## Intent

This repository is being prepared as the first project in a portfolio. The reader
is a prospective employer screening for either a product manager role or a
forward-deployed engineer role. The author has no prior background in either.

Today the repository proves that a small static site was written. It does not
prove what the author actually did: notice a gap in a real event, scope a tool,
make the product calls, and direct a build through to a working artifact.

The work below closes that gap without inflating the claim.

## What is true about this project

These are the facts the presentation is built on. They are verifiable from the
repository, the commit log and the author's account.

- 2,510 finishers across five distances (105 km 420, 105 km Team 29,
  78 km 1,705, 17 km 324, 12 km 32).
- Six commits, 2 Dec 12:49 to 3 Dec 11:18 — roughly 22 hours wall clock.
- ~1,259 lines of site source, 448 lines of tests, 263 lines of scraper,
  zero runtime dependencies, no build step.
- The author was a participant in the event. He noticed that device exports
  (Strava, COROS, Garmin) describe an athlete's own effort, while official
  results place that effort against the field — the part that is worth sharing.
  The organiser did not produce a shareable artifact, so he built one.
- The tool was built as a proof of concept for himself. It was not a launch
  attempt, and it has no users: the Cloudflare D1 database contains zero
  recorded events and no Pages project was ever deployed.

The last point is context for the author, not a section of the presentation.
The documents do not explain why the tool has no audience. They describe what
was built, what was decided, and what the author would do next.

## Goals

- A reader with no context understands, in about 90 seconds, what the tool does
  and why it exists.
- A reader can click a working link and use the tool.
- The repository shows the product reasoning: the problem, the scope cuts, the
  constraints, and the moments where the real world contradicted the plan.
- The presentation is accurate about how the artifact was made, including that
  the author directed AI to write the code. This is framed as the delegation
  decision it was, not as an apology.
- The site looks like it belongs to the event without implying endorsement.

## Non-goals

- Rewriting the application. The scraper, data model, lookup flow and tracking
  behave as they do today.
- Reconstructing a backlog, issue history or PR trail that did not happen.
- Claiming users, adoption, impact or distribution.
- Making the tool official, or seeking anything from the organiser beyond
  permission to keep it up.
- A general design-system overhaul. The CSS stays one small stylesheet.

## Anti-goals

Things that would make this a failure even if it technically works:

- A dead or unreachable demo link.
- A claim about usage or impact that a reader can disprove.
- A polished story that reads as reconstructed theatre.
- Publishing finisher data in a way that exposes the organiser to a complaint.
- A redesign that loses the working product behind it.

## Constraints

- **No third-party requests.** `public/_headers` sets
  `default-src 'self'` and the README promises no third-party requests. This
  rules out Google Fonts, CDN assets and any external image. Fonts must be
  self-hosted, or system fonts.
- **The photo never leaves the device.** Decode, composite and encode happen in
  the browser. Nothing in this work may introduce an upload.
- **The layout module is pure.** `public/layout.js` returns draw operations and
  never touches a canvas, which is what makes every placement testable in Node.
  Changes keep that property.
- **The safe area holds.** Instagram's organic Story safe area is
  `x 65..1015`, `y 250..1580` on a 1080×1920 frame. No new element may break it.
- **Zero dependencies.** The repository has no `node_modules`, no build step and
  no bundler. Self-hosted font files are assets, not packages; the claim stays
  true.
- **Third-party mark.** The event logo belongs to RHB. It is committed to the
  public repository with an explicit unaffiliated statement and an offer of free
  use to the organiser. That is the author's accepted risk, recorded here.

## Approaches considered

### Presentation scope

**A — Present what exists, honestly.** Narrative and metadata only, no product
change. Fast and safe, but proves thinking without proving the person can
operate a product.

**B — Reconstruct the process trail.** A plus a written backlog of scope cuts
labelled as reconstructed. Richer PM evidence, but risks reading as theatre and
is largely fabricated after the fact.

**C — Ship a real iteration now.** Keep the build as-is and add a visibly dated
second pass: measure, decide, rebuild. Strongest evidence of working in a loop.

**Chosen: A, with one narrow slice of C** — the logo and the look-and-feel pass
are real, dated work on the real artifact, which gives C's "I can iterate"
signal without inventing history. B is rejected: the six real commits plus a
written decision log are more convincing than a synthesised backlog.

### Look and feel

**L1 — Brand-native.** Keep the dark base. Replace the amber accent with the
event's blue. Brand colours used for fills and borders only. Barlow Condensed
for headings and for the numbers baked into the exported image.

**L2 — Neutral light.** White page, brand colour only inside the exported image.
Safest, but loses the dark framing that currently makes the preview the hero,
and reads as a form.

**L3 — Full race livery.** Brand-blue surfaces, green accents, bold type
everywhere. High impact, looks amateur within one screen, competes with the
user's photo.

**Chosen: L1.** The dark base is already built and suits a photo tool; the logo
is a white-plated mark that needs a dark ground to read as a badge rather than a
sticker; and blue-on-dark carries the event identity without turning the page
into a race programme.

## Decisions already made

### Logo

- Asset: `Event Logo.png` at the repository root, 522×387, RGB, white
  background, no alpha. Moves to `public/logo.png`.
- Palette measured from the mark: blue `#0068c6`, green `#00793a`, red `#ee2638`,
  yellow `#fce843`.
- ~~**The white plate stays.** The mark contains black and dark-blue type. On a
  transparent background it is illegible against dark photos; on the site's
  `#0e0f11` header it is illegible too. A transparent cut is rejected. The
  organiser's official reversed lockup, if ever supplied, would supersede this.~~
  **Superseded during execution.** The organiser publishes a reversed lockup
  (white outline, dark ground). It was taken from their site, an image model
  removed its starfield to put it on transparency, and it was cropped to the
  mark. The result needs no plate on a photo or on the site header, and it
  supersedes the white-plate compromise exactly as this line anticipated.
- Placement: top-centre inside the safe area, pinned at `y 250`, 320 px wide,
  fixed for every placement — the same mental model as the credit watermark.
  The result block moves; the mark does not.
- Because the logo occupies the top band, the `top` placement anchors below it
  rather than at `y 250`.
- The logo appears in the JPEG Story export and in the site header, and in the
  overlay PNG export, which now carries the mark, the band and the text.

### Colour and type

- `--accent: #ffc857` is replaced by the event blue `#0068c6`.
- Green `#00793a` and red `#ee2638` are fills, borders and data marks only. Both
  fail as body text on `#0e0f11`; the rule is that brand colour never carries
  type.
- Text stays near-white on dark. The existing `--ink` / `--muted` pair is
  retained.
- Barlow Condensed (600) for the headline and the numbers in the canvas;
  Barlow (400/600) for body. Self-hosted `woff2`, with the OFL licence text
  committed alongside.
- Canvas text must wait on `document.fonts.ready` before the first draw, or the
  export silently falls back to a system font.

### Data

- All 2,510 rows stay in the public repository.
- No names are published — already true, and stays true.
- `DATA.md` records provenance, the exact field list, the removal-on-request
  policy, and the absence of any affiliation or warranty.

### Organiser statement

Appears in the site footer and the README: the tool is unofficial, is not
affiliated with or endorsed by RHB Banking Group or the event, and the organiser
is welcome to use, adapt or take over the tool for a future edition, free of
charge, by getting in touch.

### Framing

The story is a proof of concept built for the author's own use, to see whether
he could ship something real. No distribution narrative, no audience claims, no
"here is why it did not take off".

### Credit, contact and licence

- The watermark handle `@islapyou` is replaced everywhere by **`Louis Y.`** —
  in the exported image, the site footer and the README. The default in
  `buildOverlay` and every assertion that names it move with it.
- Because the credit is no longer a social handle, the "Buy me a coffee" link
  and the "Brought to you by @islapyou" line are proposed for removal. A tip jar
  on a proof of concept undercuts the framing, and it points at a handle the
  project no longer uses. Open to a veto.
- Contact for data removal and for the organiser is **`louisyfin@gmail.com`**.
- The organiser has **not** been contacted. No document may imply otherwise.
  `DATA.md` states plainly that no permission has been sought, that the tool is
  unaffiliated, and that the data will be removed on request.
- Licence: **MIT** for the code, in `LICENSE` and in `package.json`. The licence
  carries an explicit carve-out: `public/logo.png` belongs to the organiser and
  is not licensed by this repository, and the results data is the organiser's,
  not the author's to license.

### Sample bib

`50898` already resolves to a 78 km result. A one-line "Try 50898" affordance
under the bib input lets a reader with no bib operate the tool in ten seconds.
This is an explicit carve-out from the "lookup flow behaves as it does today"
non-goal: the lookup logic does not change, only the on-ramp.

### Repository visibility

The repository goes public **after** phase 1 merges, so `DATA.md`, the organiser
statement and the removal policy exist before 2,510 finishers' rows and the RHB
mark are visible to anyone.

## Sequencing

Four phases, each ending in a state that can be verified on its own.

1. **Story and repository.** README rewrite, `docs/case-study.md`,
   `docs/decisions.md`, `DATA.md`, `package.json` metadata, `.gitignore`,
   repository description, topics, homepage and social preview.
2. **Logo in the product.** Asset move, `layout.js` geometry plus new
   assertions, canvas draw, header placement, organiser statement in the footer.
3. **Look and feel.** Palette, self-hosted type, canvas font readiness, empty
   state.
4. **Deploy.** Add `wrangler.toml` with the `DB` binding, create the Pages
   project, deploy, verify the URL, then update the live link. Requires explicit
   approval at the point of deployment, and only after phase 1 is merged.

## Settled during review

The builder review raised eight gaps. These five were resolved without the
author, and are recorded here as the builder's calls.

- **Brand colour never carries type, and that includes the accent swap.**
  `#0068c6` on `#0e0f11` is about 3.6:1, so `.status[data-phase="ready"]` moves
  to `--ink` rather than blue. `button.primary` becomes a white label on the
  blue fill, which measures about 5.5:1 and passes AA. No fifth colour is
  introduced for small text. The focus ring stays blue, since 3:1 applies to
  non-text UI.
- **The canvas type ladder.** The finish time is the hero and keeps its weight:
  Barlow Condensed 700 for the time, Condensed 600 for the distance line.
  Placings, category and the watermark stay in Barlow 400/600, because they are
  reading text rather than display type. Four `woff2` files ship: Condensed 600
  and 700, Barlow 400 and 600. Draw operations gain a `family` field and
  `render.js` gains a family-aware `fontOf`. The digits inside
  `834 of 1,705 · top 49%` are body text, not display.
- **Deployment mechanics.** Direct upload via `wrangler pages deploy`, with a
  committed `wrangler.toml` carrying the D1 binding named `DB` so the deploy is
  reproducible rather than a sequence of dashboard clicks. The README's current
  claim that every push to `main` deploys is therefore corrected, not repeated.
- **Visual verification.** The author's machine has the in-app browser but no
  headless Chromium. Visual work is verified by screenshotting the real page and
  the real exported canvas through that browser. `tools/preview.py` is extended
  to draw `image` operations, and its header states that Pillow substitutes
  DejaVu for Barlow, so previews are positionally faithful and typographically
  approximate.
- **Ordering of disclosure.** `DATA.md`, the organiser statement and the removal
  policy land in phase 1. The repository is not made public until phase 1 is
  merged, so third-party results data and the RHB mark are never visible without
  their provenance and the unaffiliated statement beside them.

## Known coupling and hazards

- `tools/ops.mjs` emits draw operations that `tools/preview.py` rasterises with
  Pillow. A new image operation breaks that offline check unless the preview
  learns to draw it. Either extend it or accept reduced coverage and say so.
- `document.fonts.ready` is required before drawing text in Barlow.
- The existing layout assertions encode the safe-area rule. The logo must be
  added to them, not exempted from them.
- The README currently documents the database as `lekas-events`; the database
  that exists is `lekas-overlay`. The live D1 binding is `DB`.
- `.wrangler/` appeared in the repository root during account inspection. It
  holds account metadata and must be ignored, never committed.

## What is left to the builder

- The exact copy for the README, case study and decision log. The facts above
  are the material; the voice should be plain, first person, and free of
  marketing language.
- The specific empty-state design for the preview before a photo is chosen.
- Which of the two scrapes to lead with in the case study, and how much detail
  each deserves.
- Whether `tools/preview.py` is extended or documented as logo-blind.
- The social preview image, and the screenshot used in the README.
