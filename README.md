# Lekas Story overlay

Live at <https://lekas-overlay.pages.dev>.

Turns a finisher's own photo into a 1080×1920 Instagram Story image carrying
their RHB Lekas Highway Ride 2026 result and the credit `Louis Y.`

<img src="docs/images/site.png" width="390" alt="The tool at phone width: bib 50898 resolved, a demo photo loaded, and the Story preview" />

## Why it exists

I rode the 2026 event. Afterwards I had two kinds of data, and they were not the
same kind of thing.

My device export told me what I did: distance, time, average speed. The official
results told me what I did relative to 1,705 other people in my distance. That
second kind is the part worth posting — "835 of 1,705" is a result, "I rode
78 km" is a diary entry.

Some events ship a shareable card for exactly this. This one did not, so I built
one. It was a proof of concept for myself: I wanted to know whether I could take
a problem I had and ship something real against it.

## What it does

- Looks up a bib in the published results: distance, finish time, overall
  placing and category placing.
- Composites that result over the photo. A portrait photo fills the 9:16 frame;
  a landscape photo is shown whole, centred, with black above and below.
- Keeps every piece of text inside Instagram's Story safe area, so nothing is
  hidden by the reply bar or the camera controls.
- Offers two looks (Band, Signature) and five placements: top, centre, and
  bottom left / centre / right. The credit line is always part of the block.
- Exports a JPEG Story image, or a transparent PNG of the overlay — mark, band and
  text, no photo — so it can be placed on any background.

Enter a bib number, choose a photo, save the image. Nothing is uploaded: the
photo is decoded in the browser and the finished file is written straight to
the device.

<img src="docs/images/story.jpg" width="360" alt="The exported 1080 by 1920 Story image: event mark pinned at the top, result block in a band at bottom left, and the credit Louis Y." />

The screenshots use the sample bib `50898` and a synthetic demo photo; no real
finisher photo is stored in the repository.

## How it was made

I am not a developer. I found the gap, scoped the tool, made the product calls,
and directed AI to write the code — deciding what to cut and what to promise was
the work, and the typing was delegated. What I did not delegate was checking it:
the layout is a pure module, and every placement is asserted by the test suite
in Node rather than eyeballed.

The full account, including what I cut and what the real results site kept
getting wrong, is in [the case study](docs/case-study.md). The individual calls
are in [the decision log](docs/decisions.md).

## Privacy

- No third-party requests, no analytics SDK, no cookies, no ads.
- The photo never leaves the device. It is decoded into memory, drawn to a
  canvas, and encoded locally.
- The only outbound request the page makes is one anonymous counter hit,
  `POST /api/e?e=<event>`, which stores a daily count per event. No bib number,
  no image, no identifier and no IP is stored. See "Event counting".
- No names are published anywhere. The dataset holds a bib, a time and two
  placings, and nothing else.

## Layout rules

The frame is 1080×1920. Instagram's organic Story safe area is 250 px from the
top, 340 px from the bottom and 65 px from each side, so the usable band is
`x 65..1015`, `y 250..1580`. All text is placed inside it.

| placement | anchor | alignment |
| --- | --- | --- |
| `top` | block top at 250 | left at x 65 |
| `centre` | block centred on 960 | left at x 65 |
| `bottom-left` | block bottom at 1580 | left at x 65 |
| `bottom-centre` | block bottom at 1580 | each line centred on 540 |
| `bottom-right` | block bottom at 1580 | right at x 1015 |

Centre uses the frame's middle (960), not the safe band's (915), so a centred
block stays centred when the reply bar hides the bottom margin.

The block is four lines: distance, finish time, overall placing and category
placing. The bib is deliberately absent, and so is speed: both add nothing a
finisher needs on their own Story.

The credit is a watermark rather than a result line: `Louis Y.` at 15px, grey
(`#c8c8c8`) at 50% opacity, pinned to the bottom-left corner of the safe area
(`x 65`, baseline block bottom at 1580). It does not move with the block, so it
can never collide with the result on any placement.

The event mark is pinned at the top of the safe area: 320×239 at `x 380`, `y 250`,
on every placement. It is the organiser's reversed lockup on transparency, so
its white outline carries it over a dark photo and its ink carries it over a
bright one. Because the mark never moves, `top` anchors at
`y 529` — the mark's bottom plus a 40 px gap — rather than at 250. The mark is on
both exports: the Story JPEG and the overlay PNG.

Photos: a portrait photo is cover-cropped to fill the frame. A landscape or
square photo is never cropped; it is scaled to the frame width and centred over
a pure black background. `fitPhoto(w, h)` in `public/layout.js` decides that
box and is unit-tested, so the canvas adapter only draws what it returns.

`public/layout.js` returns draw operations and never touches a canvas, so every
placement is asserted in Node.

## Event counting

Cloudflare can see file requests, not what a visitor does. Four anonymous
events close that gap, one per meaningful step:

| event | fires when | repeats |
| --- | --- | --- |
| `lookup` | a bib resolves to a result | once per page load |
| `photo` | a photo decodes | once per page load |
| `save` | the Story JPEG is saved | every save |
| `save-png` | the transparent PNG is saved | every save |

`public/track.js` owns the whitelist and the once-per-page guard, and swallows
every failure, so a blocked or broken counter can never cost someone their
download. `functions/api/e.js` is a Pages Function that turns one event into one
row: `insert ... on conflict (day, name) do update set n = n + 1`.

### One-time setup

Counting does nothing until the database exists. In the Cloudflare dashboard:

1. Workers & Pages → D1 → Create database, named `lekas-overlay`.
2. Open its console and run:

   ```sql
   create table if not exists events (
     day text,
     name text,
     n integer,
     primary key (day, name)
   );
   ```

3. Pages project → Settings → Bindings → add a D1 database binding named `DB`
   pointing at `lekas-overlay`, for both production and preview.
4. Redeploy, because bindings only take effect on a new deployment.

### Reading the numbers

```sql
select day, name, n from events order by day desc, name;
```

Or in one funnel query:

```sql
select
  sum(case when name = 'lookup' then n end) as lookups,
  sum(case when name = 'photo' then n end) as photos,
  sum(case when name = 'save' then n end) as saves
from events;
```

A row is written only when someone actually reaches that step, so
`save / lookup` is the share of people who found their result and then made an
image.

## Data

Built once from the official results site and shipped as static files:

| file | contents |
| --- | --- |
| `public/data/index.json` | bib → distance key, for every finisher |
| `public/data/d105.json` | 105 km, 420 finishers |
| `public/data/d78.json` | 78 km, 1,705 finishers |
| `public/data/d17.json` | 17 km, 324 finishers |
| `public/data/d12.json` | 12 km, 32 finishers |
| `public/data/team.json` | 105 km Team, 29 finishers |

Row shape, per `fields`:

```
[bib, ms, pos, total, catRank, catSize, cat, sex]
```

`ms` is the finish time in milliseconds. `total` is the distance field size.
`cat` is the category exactly as published, e.g. `Men Veteran (45 years &
above)`; `public/layout.js` compresses the age text for display.

Where this came from, what it deliberately omits, and how to have a row removed
are documented in [DATA.md](DATA.md).

The results site renders positions of 1000 and above with a thousands separator
(`1,001`), and gives women's rows an extra CSS class on the category chip. Both
broke naive parsing and are handled explicitly in `scraper/scrape.py`.

## Refreshing the data

```sh
python3 scraper/scrape.py            # reuse cached pages
python3 scraper/scrape.py --refresh  # refetch everything
```

The scraper validates before writing: contiguous positions from 1, no duplicate
bibs, times in ascending order, and every category's collected count equal to
the field size it publishes. A failed check aborts without writing.

Raw HTML is cached under `scraper/cache/` and gitignored, so names scraped into
the page never reach the repository.

## Development

```sh
python3 -m http.server 8765 --directory public   # serve
node --test tests/                                # layout tests
```

There is no build step and no dependency. The site is plain ES modules.

To check the layout without a browser:

```sh
node tools/ops.mjs > /tmp/ops.json
python3 tools/preview.py /tmp/ops.json /tmp/out
```

`tools/preview.py` rasterises the same draw operations with Pillow, which is how
the layout was verified on a machine with no headless browser.

## Deployment

Cloudflare Pages serves `public/` directly. There is no build step. The
`functions/` folder is picked up automatically as Pages Functions; the counter is
the only one. Deploys are manual:

```sh
wrangler pages deploy public --project-name lekas-overlay
```

`wrangler.toml` carries the D1 binding `DB` for the `lekas-overlay` database.
The site runs without it; the counter does nothing until the binding is live.

## Licence

MIT for the source code. The event mark in `public/logo.png` and the results
data in `public/data/` are not covered by that licence — see [LICENSE](LICENSE).
