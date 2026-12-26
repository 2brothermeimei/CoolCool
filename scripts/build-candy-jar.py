#!/usr/bin/env python3
"""Draw the pictures of 朕的糖果罐 (minigames/candy-jar) again.

    python3 scripts/build-candy-jar.py          # atlas.webp, atlas.json and scene.webp

The night garden is put together again from assets-src/mooncake/mooncake_scene.webp,
the people come from the game's own sprites, and everything else is drawn by the
scripts in scripts/candy-jar (balls: the sweets, parts: faces, ears and crown,
jar, icons: skill cards and sparks, logo: the title). The finished title is kept in
assets-src/candy-jar because drawing it needs the font (see candy-jar/fonts.py).
Needs numpy, scipy, pillow and opencv-python.
"""
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent / "candy-jar"
for script in ("scene.py", "pack.py"):
    subprocess.run([sys.executable, str(HERE / script)], cwd=HERE, check=True)
