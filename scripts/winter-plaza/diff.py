"""比對兩張圖：印出「不同像素 全部像素 尺寸」。第三個參數會輸出「原版、遊戲、差異圖」並排。

只要紅綠藍任何一個值差 1，就算一個不同像素，差異圖上把它畫成全白。
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

a, b = (Image.open(path).convert("RGB") for path in sys.argv[1:3])
if a.size != b.size:
    raise SystemExit(f"尺寸不同 {a.size} {b.size}")
different = (np.asarray(a) != np.asarray(b)).any(-1)
print(int(different.sum()), different.size, f"{a.width}x{a.height}")
if len(sys.argv) > 3:
    gap, top = 24, 96
    sheet = Image.new("RGB", (a.width * 3 + gap * 2, a.height + top), "#fffaf0")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc", 56, index=3)
    white = Image.fromarray((different * 255).astype(np.uint8)).convert("RGB")
    for i, (picture, title) in enumerate([(a, "原版"), (b, "遊戲"), (white, f"差異圖：不同像素 {int(different.sum())}")]):
        x = i * (a.width + gap)
        sheet.paste(picture, (x, top))
        draw.text((x + 20, 6), title, font=font, fill="#4a2646")
    sheet.save(sys.argv[3])
