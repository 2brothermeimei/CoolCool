"""PNG 轉無損 WebP，轉完逐像素比對（含透明度）。用法：webp.py 來源.png 目的.webp ..."""
import io
import sys

import numpy as np
from PIL import Image

for source, target in zip(sys.argv[1::2], sys.argv[2::2]):
    picture = Image.open(source).convert("RGBA")
    pixels = np.asarray(picture)
    solid = pixels[..., 3].min() == 255
    data = io.BytesIO()
    (picture.convert("RGB") if solid else picture).save(data, "WEBP", lossless=True, quality=100, method=6, exact=True)
    back = np.asarray(Image.open(io.BytesIO(data.getvalue())).convert("RGBA"))
    different = int((back != pixels).any(-1).sum())
    if different:
        raise SystemExit(f"{target}: {different} 個像素不同")
    with open(target, "wb") as file:
        file.write(data.getvalue())
    print(f"{target.rsplit('/', 1)[-1]}: {data.tell() // 1024} KB，不同像素 0")
