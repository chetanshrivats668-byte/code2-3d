#!/usr/bin/env python3
"""Assemble multi-angle preview PNGs into a single labeled contact sheet for visual inspection."""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

PREFERRED_ORDER = ("perspective", "front", "side", "right", "left", "back", "top", "wireframe", "clay", "closeup")


def build_contact_sheet(
    input_dir: Path,
    output_path: Path,
    *,
    tile_size: int = 512,
    columns: int = 3,
) -> dict:
    try:
        from PIL import Image, ImageDraw  # type: ignore
    except ImportError as exc:
        raise RuntimeError("Pillow is required for contact sheet generation (`pip install Pillow`).") from exc

    pngs = [
        p
        for p in sorted(input_dir.glob("*.png"))
        if p.resolve() != output_path.resolve() and p.stem != "contact_sheet"
    ]
    if not pngs:
        raise FileNotFoundError(f"No preview PNG files found in {input_dir}")

    def sort_key(p: Path) -> tuple[int, str]:
        stem = p.stem.lower()
        return (PREFERRED_ORDER.index(stem) if stem in PREFERRED_ORDER else 99, stem)

    pngs.sort(key=sort_key)
    cols = max(1, min(columns, len(pngs)))
    rows = math.ceil(len(pngs) / cols)
    label_h = 28
    pad = 10

    sheet_w = cols * tile_size + (cols + 1) * pad
    sheet_h = rows * (tile_size + label_h) + (rows + 1) * pad
    canvas = Image.new("RGB", (sheet_w, sheet_h), color=(24, 26, 30))
    draw = ImageDraw.Draw(canvas)

    included: list[str] = []
    for idx, img_path in enumerate(pngs):
        r, c = divmod(idx, cols)
        x0 = pad + c * (tile_size + pad)
        y0 = pad + r * (tile_size + label_h + pad)
        im = Image.open(img_path).convert("RGB")
        im.thumbnail((tile_size, tile_size))
        dx = x0 + (tile_size - im.width) // 2
        dy = y0 + label_h + (tile_size - im.height) // 2
        canvas.paste(im, (dx, dy))
        draw.rectangle([x0, y0, x0 + tile_size, y0 + label_h - 2], fill=(38, 42, 48))
        draw.text((x0 + 8, y0 + 7), img_path.stem.upper(), fill=(235, 238, 242))
        included.append(img_path.name)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, format="PNG")
    return {
        "status": "ok",
        "output": str(output_path),
        "sheet_size": [sheet_w, sheet_h],
        "views_included": included,
        "inspection_checklist": [
            "Prompt alignment & mandatory components present",
            "Silhouette readable from front, side, back, and 3/4",
            "Proportions match specification.json",
            "No floating parts or unwanted intersections",
            "Materials & roughness look physically plausible",
            "Wireframe shows clean density without degenerate clusters",
        ],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Create a labeled multi-angle contact sheet from preview PNGs.")
    parser.add_argument("--input", required=True, type=Path, help="Directory containing preview PNGs.")
    parser.add_argument("--output", required=True, type=Path, help="Destination contact_sheet.png path.")
    parser.add_argument("--tile-size", type=int, default=512, help="Max tile size in pixels.")
    parser.add_argument("--columns", type=int, default=3, help="Grid columns (default: 3).")
    args = parser.parse_args(argv)

    result = build_contact_sheet(
        args.input.resolve(),
        args.output.resolve(),
        tile_size=args.tile_size,
        columns=args.columns,
    )
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
