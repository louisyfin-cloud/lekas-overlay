#!/usr/bin/env python3
"""Copy RHB Lekas Highway Ride 2026 results into static JSON.

The site needs a bib number, a finish time and two placings. Names are never
extracted: the row parser reads only the position, bib, time and category, so no
personal data reaches the repository or the published site.

The all-results view stops at 1,000 rows, so the field is collected one category
at a time. Each category view still shows the overall position alongside the
category rank, which is why it can be the only source.

    python3 scraper/scrape.py            # use cached pages when present
    python3 scraper/scrape.py --refresh  # always refetch
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import time
import urllib.error
import urllib.request

BASE = (
    "https://results.checkpointspot.asia/results.aspx"
    "?CId=17036&RId=10948&EId={eid}&g={gender}&c={cat}&dt=0&PageNo={page}"
)
ALL = (
    "https://results.checkpointspot.asia/results.aspx"
    "?CId=17036&RId=10948&EId={eid}&dt=0&PageNo={page}"
)
UA = "Mozilla/5.0 (compatible; lekas-overlay/1.0; one-off results copy)"
DELAY_S = 0.7
RETRIES = 3

# EId is the distance tab on the results site. The key is the filename stem.
DISTANCES = [
    (1, "d105", "105 km"),
    (2, "d78", "78 km"),
    (3, "d17", "17 km"),
    (4, "d12", "12 km"),
    (5, "team", "105 km Team"),
]

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data"
CACHE = ROOT / "scraper" / "cache"

ROW_SPLIT = re.compile(r'(?=<tr data-href="myresults\.aspx)')
# Positions of 1000 and above are rendered with a thousands separator ("1,001"),
# so a plain \d+ silently drops every row past 999.
POS = re.compile(r'rtv3-pos">([\d,]+)<')
# Bibs are numeric on the shorter distances (50732) and prefixed on the 105 km
# (M1383), so accept alphanumerics rather than digits.
BIB = re.compile(r'</span></td>\s*<td[^>]*>\s*([A-Za-z0-9_-]+)\s*</td>')
TIME = re.compile(r'ltw-time[^>]*>\s*([\d:.]+)\s*<')
# Women's rows carry an extra class ("rtv3-chip rtv3-chip-f"), so the quote can
# follow more than just the base class name.
CAT = re.compile(r'rtv3-chip[^"]*"[^>]*>([^<]+)</a>')
CATSUB = re.compile(r'rtv3-sub">([\d,]+)\s+of\s+([\d,]+)<')
MAXPAGE = re.compile(r'PageNo=(\d+)')
CATLINK = re.compile(r'g=(\d+)&amp;c=(\d+)"[^>]*>([^<]+)</a>')


def parse_time(text: str) -> int:
    """'01:52:58.17' -> milliseconds."""
    parts = text.strip().split(":")
    if len(parts) != 3:
        raise ValueError(f"unexpected time {text!r}")
    hours, minutes, seconds = parts
    return round((int(hours) * 3600 + int(minutes) * 60 + float(seconds)) * 1000)


def parse_rows(html: str) -> list[dict]:
    """Extract the fields the overlay needs. Deliberately ignores names."""
    rows = []
    for block in ROW_SPLIT.split(html)[1:]:
        block = block.split("</tr>", 1)[0]
        pos, bib, tm = POS.search(block), BIB.search(block), TIME.search(block)
        if not (pos and bib and tm):
            continue
        cat, catsub = CAT.search(block), CATSUB.search(block)
        rows.append(
            {
                "bib": bib.group(1),
                "ms": parse_time(tm.group(1)),
                "pos": int(pos.group(1).replace(",", "")),
                "cat": re.sub(r"\s+", " ", cat.group(1)).strip() if cat else "",
                "cat_rank": int(catsub.group(1).replace(",", "")) if catsub else None,
                "cat_size": int(catsub.group(2).replace(",", "")) if catsub else None,
            }
        )
    return rows


def discover_categories(html: str) -> set[tuple[int, int, str]]:
    """(gender, code, label) for every category link on the page."""
    return {
        (int(m.group(1)), int(m.group(2)), re.sub(r"\s+", " ", m.group(3)).strip())
        for m in CATLINK.finditer(html)
    }


def max_page(html: str) -> int:
    pages = [int(p) for p in MAXPAGE.findall(html)]
    return max(pages) if pages else 1


def fetch(url: str, cache_name: str, refresh: bool) -> str:
    CACHE.mkdir(parents=True, exist_ok=True)
    cached = CACHE / cache_name
    if cached.exists() and not refresh:
        return cached.read_text(encoding="utf-8", errors="ignore")
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    last = None
    for attempt in range(RETRIES):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                body = response.read().decode("utf-8", errors="ignore")
            cached.write_text(body, encoding="utf-8")
            time.sleep(DELAY_S)
            return body
        except (urllib.error.URLError, TimeoutError) as error:
            last = error
            time.sleep(DELAY_S * (attempt + 2))
    raise SystemExit(f"failed to fetch {url}: {last}")


def scrape_distance(eid: int, key: str, label: str, refresh: bool) -> list[dict]:
    """Collect the whole field for one distance, category by category."""
    first = fetch(ALL.format(eid=eid, page=1), f"{eid}-all-1.html", refresh)
    pages = max_page(first)
    seen: set[tuple[int, int, str]] = set(discover_categories(first))
    for page in range(2, pages + 1):
        seen |= discover_categories(fetch(ALL.format(eid=eid, page=page), f"{eid}-all-{page}.html", refresh))
    if not seen:
        raise SystemExit(f"{key}: no categories discovered")

    rows: dict[str, dict] = {}
    for gender, cat, cat_label in sorted(seen):
        page_one = fetch(
            BASE.format(eid=eid, gender=gender, cat=cat, page=1),
            f"{eid}-{gender}-{cat}-1.html",
            refresh,
        )
        cat_pages = max_page(page_one)
        collected = parse_rows(page_one)
        for page in range(2, cat_pages + 1):
            collected.extend(
                parse_rows(
                    fetch(
                        BASE.format(eid=eid, gender=gender, cat=cat, page=page),
                        f"{eid}-{gender}-{cat}-{page}.html",
                        refresh,
                    )
                )
            )
        for row in collected:
            # Two categories can share a label (the 17 km has an "Open to all"
            # for each sex), so identity is the (gender, code) pair, not the text.
            row["cat"] = cat_label
            row["cat_key"] = (gender, cat)
            row["sex"] = "M" if gender == 1 else "F"
            rows.setdefault(row["bib"], row)
        print(f"    {cat_label[:44]:44s} {len(collected):5d} rows, {cat_pages:3d} pages")

    return sorted(rows.values(), key=lambda r: r["pos"])


def validate(key: str, rows: list[dict]) -> None:
    if not rows:
        raise SystemExit(f"{key}: no rows parsed")

    bibs = [r["bib"] for r in rows]
    if len(set(bibs)) != len(bibs):
        raise SystemExit(f"{key}: duplicate bibs {sorted({b for b in bibs if bibs.count(b) > 1})[:5]}")

    positions = [r["pos"] for r in rows]
    if positions != list(range(1, len(rows) + 1)):
        gaps = [(i + 1, p) for i, p in enumerate(positions) if p != i + 1][:5]
        raise SystemExit(f"{key}: positions not contiguous, first mismatches {gaps}")

    times = [r["ms"] for r in rows]
    if any(b < a for a, b in zip(times, times[1:])):
        bad = next(i for i, (a, b) in enumerate(zip(times, times[1:])) if b < a)
        raise SystemExit(f"{key}: times out of order at position {bad + 2}")

    # Each category states its own field size. The rows collected must match it,
    # which catches a category whose pages stopped early.
    sizes: dict[tuple[int, int], int] = {}
    labels: dict[tuple[int, int], str] = {}
    counts: dict[tuple[int, int], int] = {}
    for row in rows:
        if not row["cat"] or row["cat_size"] is None:
            raise SystemExit(f"{key}: row at position {row['pos']} has no category")
        cat_key = row["cat_key"]
        sizes.setdefault(cat_key, row["cat_size"])
        labels.setdefault(cat_key, row["cat"])
        counts[cat_key] = counts.get(cat_key, 0) + 1
        if not 1 <= row["cat_rank"] <= row["cat_size"]:
            raise SystemExit(f"{key}: category rank {row['cat_rank']} outside 1..{row['cat_size']}")
    for cat_key, size in sizes.items():
        if counts[cat_key] != size:
            raise SystemExit(
                f"{key}: {labels[cat_key]} states {size} finishers, collected {counts[cat_key]}"
            )
    if sum(sizes.values()) != len(rows):
        raise SystemExit(f"{key}: category sizes sum to {sum(sizes.values())}, collected {len(rows)}")


def write_distance(key: str, label: str, rows: list[dict]) -> None:
    payload = {
        "race": "RHB Lekas Highway Ride 2026",
        "date": "2026-11-28",
        "distance": label,
        "fields": ["bib", "ms", "pos", "total", "catRank", "catSize", "cat", "sex"],
        "rows": [
            [
                r["bib"],
                r["ms"],
                r["pos"],
                len(rows),
                r["cat_rank"],
                r["cat_size"],
                r["cat"],
                r["sex"],
            ]
            for r in rows
        ],
    }
    path = OUT / f"{key}.json"
    path.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"  {key:5s} {label:12s} {len(rows):5d} rows  {path.stat().st_size / 1024:6.1f} KB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="refetch even when cached")
    args = parser.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    index: dict[str, list[str]] = {}

    for eid, key, label in DISTANCES:
        print(f"  {key} ({label})")
        rows = scrape_distance(eid, key, label, args.refresh)
        validate(key, rows)
        write_distance(key, label, rows)
        for row in rows:
            index.setdefault(row["bib"], []).append(key)

    shared = {bib: keys for bib, keys in index.items() if len(keys) > 1}
    flat = {bib: keys[0] if len(keys) == 1 else keys for bib, keys in index.items()}
    (OUT / "index.json").write_text(json.dumps({"bibs": flat}, separators=(",", ":")) + "\n")
    print(f"  index {len(flat)} bibs")
    if shared:
        print(f"  NOTE: {len(shared)} bibs appear in more than one distance: {list(shared)[:5]}")


if __name__ == "__main__":
    main()
