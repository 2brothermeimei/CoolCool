"""主城小地圖：把原版底圖上每一塊地面，換算成從正上方看的位置。

    python3 scripts/winter-plaza/minimap.py

只取樣，不重畫。地面高度來自 nav.bin，走不到的地方當成高度 0，所以房子和樹會比較長。
範圍就是底圖拍到的地方：從廣場中心往左右各 1088、往北 1504、往南 1216 遊戲單位，
也就是 standalone-candy-plaza.js 的 minimapBounds（每格 32 單位）。
"""
import json
from pathlib import Path
import zlib

import numpy as np
from PIL import Image

FOLDER = Path(__file__).resolve().parents[2] / "ro-survivors-frontend-2026-12-02/assets/maps/prontera_plaza/winter"
LEFT, TOP, WIDE, TALL, UNIT, FINE = -1088, -1504, 544, 680, 4, 4   # 每個小地圖像素是 4 單位，取 4 x 4 個點平均

nav = json.loads((FOLDER / "walk/walk_meta.json").read_text())["nav"]
raw = np.frombuffer(zlib.decompress((FOLDER / "walk/nav.bin").read_bytes()), "<u2").reshape(nav["gh"], nav["gw"])
picture = np.asarray(Image.open(FOLDER / "detail_morning.webp").convert("RGB")).astype(float)

step = UNIT / FINE
gx, gy = np.meshgrid((np.arange(WIDE * FINE) + .5) * step + LEFT, (np.arange(TALL * FINE) + .5) * step + TOP)
x, y = (gx + gy) / 64 / 2 ** .5, (gx - gy) / 64 / 2 ** .5
i, j = np.rint((x - nav["xMin"]) / nav["cellM"]).astype(int), np.rint((y - nav["yMin"]) / nav["cellM"]).astype(int)
inside = (i >= 0) & (j >= 0) & (i < nav["gw"]) & (j < nav["gh"])
floor = np.zeros(gx.shape, int)
floor[inside] = raw[j[inside], i[inside]]
height = np.where(floor > 0, floor / nav["zScale"] - nav["zOffsetM"], 0)
u, v = 1088 + gx, 752 + gy / 2 - 55.426 * height
colour = picture[np.clip(v, 0, picture.shape[0] - 1).astype(int), np.clip(u, 0, picture.shape[1] - 1).astype(int)]
small = colour.reshape(TALL, FINE, WIDE, FINE, 3).mean((1, 3))
Image.fromarray(np.rint(small).astype(np.uint8)).save(FOLDER / "minimap.png", optimize=True)
print("minimap.png", (FOLDER / "minimap.png").stat().st_size // 1024, "KB")
