"""Turn the raw atlases written by bake.mjs into lossless WebP. Usage: pack.py RAW_DIR WEBP_DIR"""
import json
import sys
from pathlib import Path

from PIL import Image

raw, out = map(Path, sys.argv[1:3])
meta = json.loads((raw / "meta.json").read_text())
for kind in ("color", "light"):
    image = Image.frombytes("RGBA", tuple(meta[kind]["size"]), (raw / f"{kind}.rgba").read_bytes())
    image.save(out / f"asura_strike_{kind}.webp", lossless=True, quality=60, method=3)
