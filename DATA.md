# Data

## What is here

Six files under `public/data/`, shipped as static assets:

| file | contents |
| --- | --- |
| `index.json` | every bib number, mapped to the distance file it appears in |
| `d105.json` | 105 km, 420 finishers |
| `d78.json` | 78 km, 1,705 finishers |
| `d17.json` | 17 km, 324 finishers |
| `d12.json` | 12 km, 32 finishers |
| `team.json` | 105 km Team, 29 finishers |

That is 2,510 finishers in total.

## Where it came from

Scraped once from the organiser's published official results at
<https://results.checkpointspot.asia/results.aspx>, for the RHB Lekas Highway
Ride 2026 held on 2026-11-28.

`scraper/scrape.py` regenerates it. The scraper validates before writing —
contiguous positions from 1, no duplicate bibs, times in ascending order, and
every category's collected count equal to the field size it publishes — and
aborts without writing if a check fails.

## What each row holds

Rows follow the `fields` array in each file:

```
[bib, ms, pos, total, catRank, catSize, cat, sex]
```

- `bib` — the race bib number, as published.
- `ms` — finish time in milliseconds.
- `pos` — overall position in the distance.
- `total` — number of finishers in the distance.
- `catRank` — position within the category.
- `catSize` — number of finishers in the category.
- `cat` — category label exactly as published, e.g. `Men Veteran (45 years & above)`.
- `sex` — `M` or `F`, as published.

## What is deliberately absent

Names. No name is scraped, stored, committed or published.

The raw HTML the scraper downloads does contain names, because the results site
prints them. That cache lives in `scraper/cache/`, which is gitignored and never
leaves the machine that ran the scrape.

## Why bib numbers remain

The tool is a bib lookup. Without the bib number there is no way to find a
result, so the number is the one identifier that has to stay.

Bib numbers are already published by the organiser on a public results page. A
bib number on its own is not a name, and this repository holds nothing that
joins the two.

## Permission

This is an unofficial tool. It is not affiliated with, endorsed by, or operated
by RHB Banking Group or the RHB Lekas Highway Ride.

No permission has been sought from the organiser. That is stated plainly rather
than glossed over. If the organiser would like to use, adapt or take over this
tool for a future edition, it is theirs free of charge — write to
<louisyfin@gmail.com>.

## Removal on request

Any finisher, or the organiser, can ask for a row, a file, or the whole dataset
to be removed by writing to <louisyfin@gmail.com>, and it will be removed from
this repository and from any deployment of it.

## Accuracy

Times and placings are reproduced as published by the organiser. Errors in the
source are reproduced too. The results site renders positions of 1000 and above
with a thousands separator, and gives women's rows an extra CSS class on the
category chip; both are handled explicitly by the scraper rather than worked
around by hand.
