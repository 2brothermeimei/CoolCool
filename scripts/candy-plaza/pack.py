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
LIMIT = 120 * 1024             # small pieces: a broken download on a phone only repeats a little
index_file = ASSETS / "startup-packs.json"
index = json.loads(index_file.read_text(encoding="utf8"))
folder = ASSETS / "maps" / MAP
info = json.loads((folder / "models.json").read_text(encoding="utf8"))
files = ["atlas.png", "light.png", "shadow.png", *info["textures"], *(f"water/w{i}.jpg" for i in range(info["water"]["frames"]))]
packs, chunk, size = [], {}, 0


def flush():
    global chunk, size
    if not chunk:
        return
    body = gzip.compress(json.dumps(chunk, separators=(",", ":")).encode(), 9, mtime=0)
    sha = hashlib.sha256(body).hexdigest()
    name = f"packs/entry-{MAP}-{sha[:16]}.bin"
    (ASSETS / name).write_bytes(body)
    packs.append({"file": name, "sha256": sha, "keys": list(chunk)})
    chunk, size = {}, 0


for old in (ASSETS / "packs").glob(f"entry-{MAP}-*.bin"):
    old.unlink()
total = 0
for name in files:
    raw = (folder / name).read_bytes()
    kind = "jpeg" if name.endswith(".jpg") else "png"
    if kind == "png":
        out = io.BytesIO()
        im = Image.open(io.BytesIO(raw))
        if im.mode == "P":
            im = im.convert("RGB")
        im.save(out, "WEBP", lossless=True, exact=True, quality=100, method=6)
        if out.tell() < len(raw):
            raw, kind = out.getvalue(), "webp"
    if size + len(raw) > LIMIT:
        flush()
    chunk[name] = f"{kind}:{base64.b64encode(raw).decode()}"
    size += len(raw)
    total += len(raw)
flush()
index["media"]["maps"][MAP] = packs
index_file.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
print(f"{len(packs)} packs, {total // 1024} KB")
