"""Refresh only the plaza's download packs after build.py.

    python3 scripts/candy-plaza/pack.py

npm run build:startup would also recompress every other map and portrait.
"""
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parents[2] / "ro-survivors-frontend-2026-12-02/assets"
MAP = "prontera_plaza"
LIMIT = 310 * 1024             # one large picture or a few small ones: a broken download on a phone does not start all over
index_file = ASSETS / "startup-packs.json"
index = json.loads(index_file.read_text(encoding="utf8"))
folder = ASSETS / "maps" / MAP
info = json.loads((folder / "models.json").read_text(encoding="utf8"))
files = ["atlas.png", "light.png", "shadow.png", *info["textures"], *(f"water/w{i}.jpg" for i in range(info["water"]["frames"]))]


def shrink(name):
    raw = (folder / name).read_bytes()
    if name.endswith(".jpg"):
        return "jpeg", raw
    im, out = Image.open(io.BytesIO(raw)), io.BytesIO()
    (im.convert("RGB") if im.mode == "P" else im).save(out, "WEBP", lossless=True, exact=True, quality=100, method=6)
    return ("webp", out.getvalue()) if out.tell() < len(raw) else ("png", raw)


# The biggest pictures first, each into the first pack with room for it: that needs the fewest downloads.
pictures = sorted(((name, *shrink(name)) for name in files), key=lambda p: -len(p[2]))
groups = []
for picture in pictures:
    for group in groups:
        if sum(len(raw) for _, _, raw in group) + len(picture[2]) <= LIMIT:
            group.append(picture)
            break
    else:
        groups.append([picture])
for old in (ASSETS / "packs").glob(f"entry-{MAP}-*.bin"):
    old.unlink()
packs = []
for group in groups:
    chunk = {name: f"{kind}:{base64.b64encode(raw).decode()}" for name, kind, raw in group}
    body = gzip.compress(json.dumps(chunk, separators=(",", ":")).encode(), 9, mtime=0)
    sha = hashlib.sha256(body).hexdigest()
    name = f"packs/entry-{MAP}-{sha[:16]}.bin"
    (ASSETS / name).write_bytes(body)
    packs.append({"file": name, "sha256": sha, "keys": list(chunk)})
index["media"]["maps"][MAP] = packs
index_file.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
print(f"{len(packs)} packs, {sum(len(raw) for _, _, raw in pictures) // 1024} KB")
