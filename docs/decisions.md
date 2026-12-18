# Decisions

Every non-obvious choice in this project, with the alternative that lost and
the reason. The case study explains the shape; this file records the moments
where a different answer was available.

---

## Centre anchors on the frame's middle, not the safe band's middle

**Decision.** The `centre` placement centres the result block on y 960, the
middle of the 1920 frame.

**Rejected.** Centring on y 915, the middle of the usable band between the top
250 and the bottom 340.

**Why.** The safe band is asymmetric, because the reply bar is taller than the
camera chrome. Centring inside it moves the block up when the whole point of
"centre" is that it looks centred. Anchoring to the frame means the block stays
put when the reply bar appears.

---

## The credit is a pinned corner watermark, not a result line

**Decision.** The credit sits at the bottom-left of the safe area, 15 px and
grey at 50% opacity, in the same place on all five placements.

**Rejected.** A fourth or fifth line inside the result block, participating in
the layout.

**Why.** A credit inside the block has to be sized and spaced against four
variable-length lines, and it collides the moment a category label shrinks or
grows. Pinning it means it can never touch the result, on any placement, and it
stays quiet enough to be a watermark rather than part of the message.

---

## Landscape photos are never cropped; portrait photos fill

**Decision.** A landscape or square photo is scaled to the frame width and
centred over black. A portrait photo is cover-cropped to fill the frame.

**Rejected.** Cropping everything to 9:16, which is what a naive Story export
does.

**Why.** A portrait photo has spare height, so cropping costs nothing but a
little sky. A landscape photo has no spare height at all: cropping it to 9:16
means throwing away most of the frame, and cyclists photograph themselves
side-on. Black bars are honest; a beheaded photo is not.

---

## The bib number is absent from the image

**Decision.** The overlay prints distance, time and two placings. Not the bib.

**Rejected.** Printing the bib, as most race overlays do.

**Why.** The image is public and permanent. The bib is the one identifier that
could join a face to a result, and it adds nothing the finisher needs on their
own Story. The number is the lookup key, not the message.

---

## Speed is absent from the image

**Decision.** No average speed.

**Rejected.** The obvious fourth metric, and the one every device export leads
with.

**Why.** On a closed highway course, average speed measures the route, not the
rider. It also was not on the official results sheet, so printing it would have
meant computing it and implying an authority it did not have.

---

## No name is ever scraped or committed

**Decision.** The scraper discards names. The cached HTML that contains them is
gitignored. Only bib, times and placings ship.

**Rejected.** Keeping names so the tool could offer a "find me" search.

**Why.** The tool does not need them, and a public repository holding 2,510
people's names next to their finish times is a liability with no upside. Names
also made the scraper fragile: one column shift and the parser starts publishing
someone else's name against someone else's time.

---

## The counter swallows every failure

**Decision.** `public/track.js` wraps the transport in a try/catch and ignores
every error. A blocked, broken or absent counter never surfaces to the user.

**Rejected.** Reporting failures, or failing the download when counting fails.

**Why.** The counter is instrumentation for me. The download is the user's
result, possibly the only copy they have. Nothing about my curiosity belongs in
the path between them and their file.

---

## No build step and no dependencies

**Decision.** Plain ES modules served directly. No bundler, no framework, no
`node_modules`.

**Rejected.** A bundler and a small framework, which would have been faster to
write.

**Why.** The whole product is one page with one canvas. A build step would add a
toolchain to maintain, a supply chain to trust, and a class of failure that only
exists after compilation. The site builds by existing.


---

## The mark is pinned, and the result moves without it

**Decision.** The event mark sits at the top of the safe area on every placement,
at 320×239. The placement control moves the result block only. A `top` result
starts 40 px below the mark.

**Rejected.** Making the mark part of the result block, so one control moved both.

**Why.** The mark is the event's signature, not part of the finisher's result.
Tying them together meant the mark jumped around the frame as people tried
placements, which reads as a sticker rather than a card. Pinning it also makes
the collision impossible by construction: only one placement can reach the top,
and its anchor is derived from the mark's own height.

## The mark sits on transparency

**Decision.** `public/logo.png` is the organiser's reversed lockup on a
transparent background, cropped to the artwork and downscaled to 640 px wide.
The file is derived, not supplied: the original on their site sits on a
starfield, an image model produced a transparent-background version from it, and
that was cropped to the mark. The supplied artwork and the intermediate black
version are kept in `docs/assets/` as provenance.

**Rejected.** Compositing the supplied plate as-is, and recolouring the mark.

**Why.** The reversed lockup already exists, so the earlier white-plate compromise
was no longer needed: its white outline carries the dark type over a dark photo,
and the ink carries it over a bright one. Removing the background is a compositing
choice, not a redraw. Recolouring the mark would be a redraw, which is not mine to do, and the
organiser's own artwork is better than anything I would invent.
