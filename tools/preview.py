#!/usr/bin/env python3
"""Rasterise overlay draw operations with Pillow, for visual checking.

There is no headless browser on this machine, so the canvas adapter cannot be
exercised directly. This renders the same operations the adapter receives, over
a synthetic photo, so the layout can be inspected as an image.

    node tools/ops.mjs > /tmp/opencode/ops.json
    python3 tools/preview.py /tmp/opencode/ops.json /tmp/opencode

Pillow renders with DejaVu, so previews are positionally faithful and
typographically approximate: the shipped font is Barlow.

Verification only. Not part of the published site.
"""

from __future__ import annotations

import json
import math
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
HERE = pathlib.Path(__file__).resolve().parent
PUBLIC_DIR = HERE.parent / "public"
FONT_DIR = pathlib.Path("/usr/share/fonts/truetype/dejavu")


def font(size: int, weight: int, family: str = "body") -> ImageFont.FreeTypeFont:
    if family == "display":
        name = "DejaVuSansCondensed-Bold.ttf" if weight >= 700 else "DejaVuSansCondensed.ttf"
    else:
        name = "DejaVuSans-Bold.ttf" if weight >= 700 else "DejaVuSans.ttf"
    return ImageFont.truetype(str(FONT_DIR / name), size)


def background() -> Image.Image:
    """A synthetic photo: sky gradient over a horizon, mid-tones in the middle."""
    img = Image.new("RGB", (W, H))
    px = img.load()
    for y in range(H):
        t = y / H
        r = int(60 + 120 * t)
        g = int(78 + 96 * t)
        b = int(96 + 60 * t)
        for x in range(W):
            n = int(12 * math.sin(x / 90.0) * math.sin(y / 130.0))
            px[x, y] = (max(0, r + n), max(0, g + n), max(0, b + n))
    return img


def draw_text(draw: ImageDraw.ImageDraw, op: dict, base: Image.Image) -> None:
    f = font(op["size"], op["weight"], op.get("family", "body"))
    text = op["text"]
    tracking = op.get("tracking", 0)
    alpha = op.get("alpha", 1.0)
    hex_fill = op.get("fill", "#ffffff").lstrip("#")
    rgb = tuple(int(hex_fill[i : i + 2], 16) for i in (0, 2, 4))

    widths = [draw.textlength(ch, font=f) for ch in text]
    total = sum(widths) + tracking * max(0, len(text) - 1)

    x = op["x"]
    if op.get("align") == "right":
        x -= total
    elif op.get("align") == "center":
        x -= total / 2

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    y = op["y"]

    if op.get("shadow"):
        for dx, dy in ((0, 3), (0, 6)):
            cx = x
            for ch, cw in zip(text, widths):
                ld.text((cx + dx, y + dy), ch, font=f, fill=(0, 0, 0, 150))
                cx += cw + tracking

    cx = x
    for ch, cw in zip(text, widths):
        ld.text((cx, y), ch, font=f, fill=rgb + (int(255 * alpha),))
        cx += cw + tracking

    base.alpha_composite(layer)


def render(entry: dict) -> Image.Image:
    overlay = entry["overlay"]

    # A photo entry carries the box layout.js chose: everything outside it is
    # black, which is how a landscape photo is letterboxed on the canvas.
    box = entry.get("photo")
    if box:
        base = Image.new("RGBA", (W, H), (0, 0, 0, 255))
        photo = background().resize((box["w"], box["h"]))
        base.paste(photo, (box["x"], box["y"]))
    else:
        base = background().convert("RGBA")

    kinds = {op["type"] for op in overlay["ops"]}
    unknown = kinds - {"rect", "image", "text"}
    assert not unknown, f"unknown operation types: {sorted(unknown)}"

    for op in overlay["ops"]:
        if op["type"] == "rect":
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ld = ImageDraw.Draw(layer)
            fill = op["fill"].lstrip("#")
            rgb = tuple(int(fill[i : i + 2], 16) for i in (0, 2, 4))
            ld.rectangle(
                [op["x"], op["y"], op["x"] + op["w"], op["y"] + op["h"]],
                fill=rgb + (int(255 * op.get("alpha", 1.0)),),
            )
            base.alpha_composite(layer)

        elif op["type"] == "image":
            asset = Image.open(PUBLIC_DIR / op["src"]).convert("RGBA")
            asset = asset.resize((op["w"], op["h"]), Image.LANCZOS)
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            layer.alpha_composite(asset, (op["x"], op["y"]))
            base.alpha_composite(layer)

    draw = ImageDraw.Draw(base)
    for op in overlay["ops"]:
        if op["type"] == "text":
            draw_text(draw, op, base)

    # Safe area, drawn as a thin guide only on the preview.
    guide = ImageDraw.Draw(base)
    guide.rectangle([65, 250, 1015, 1580], outline=(255, 60, 60, 180), width=2)

    return base.convert("RGB")


def main() -> None:
    ops_path = pathlib.Path(sys.argv[1])
    out_dir = pathlib.Path(sys.argv[2])
    out_dir.mkdir(parents=True, exist_ok=True)

    for entry in json.loads(ops_path.read_text()):
        img = render(entry)
        path = out_dir / f"{entry['name']}.png"
        img.save(path)
        print(path)


if __name__ == "__main__":
    main()
