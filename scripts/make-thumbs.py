#!/usr/bin/env python3
"""Build lightweight WebP previews for the atlas cards and hero plate.

Requires Pillow (python3 -m pip install pillow). The full-resolution plates in
public/maps/ remain the source of truth for the Leaflet map overlays.

Usage: python3 scripts/make-thumbs.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "maps"
DST = SRC / "thumbs"
MAX_SIDE = 1000


def main() -> None:
    DST.mkdir(parents=True, exist_ok=True)
    for path in sorted(SRC.iterdir()):
        if path.suffix.lower() not in {".jpg", ".jpeg", ".webp", ".png"} or not path.is_file():
            continue
        image = Image.open(path).convert("RGB")
        image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
        out = DST / f"{path.stem}.webp"
        image.save(out, "WEBP", quality=80, method=6)
        print(f"{out.relative_to(ROOT)}  {image.size[0]}x{image.size[1]}  {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
