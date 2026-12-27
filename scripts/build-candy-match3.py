#!/usr/bin/env python3
"""糖果王國 聖誕三消 (minigames/candy-match3)：把 assets-src/candy-match3 組成遊戲頁面。

    python3 scripts/build-candy-match3.py

原始碼在 assets-src/candy-match3/src：data.js（關卡和數值）、pops.js（跳出來的字）、
audio.js、cover.js、main.js、page.html。改完執行這支，會重新產生 minigames/candy-match3/index.html。
背景圖和聲音直接放在 minigames/candy-match3 的 img/ 和 audio/。
需要：pip install pillow fonttools brotli（少了也能跑，只是檔案會變大）。
"""
import base64
import io
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HERE = ROOT / "assets-src/candy-match3"
OUT = ROOT / "ro-survivors-frontend-2026-12-02/minigames/candy-match3/index.html"
MIME = {".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
        ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".woff2": "font/woff2"}


def data_uri(data, ext):
    return "data:%s;base64,%s" % (MIME[ext], base64.b64encode(data).decode())


def picture(name):
    """PNG 轉成比較小的 WebP；沒有 Pillow 就直接用 PNG。"""
    path = HERE / "art" / name
    try:
        from PIL import Image
    except ImportError:
        return data_uri(path.read_bytes(), ".png")
    out = io.BytesIO()
    Image.open(path).save(out, "WEBP", quality=90, method=6)
    return data_uri(out.getvalue(), ".webp")


def font(name, chars):
    """只留下用得到的字；沒有 fonttools 就放整個字型。"""
    path = HERE / "fonts" / name
    try:
        import brotli  # noqa: F401  (woff2 需要)
        from fontTools import subset
    except ImportError:
        return data_uri(path.read_bytes(), ".woff2")
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["kern", "liga"]
    f = subset.load_font(str(path), options)
    s = subset.Subsetter(options)
    s.populate(unicodes=sorted(chars))
    s.subset(f)
    out = io.BytesIO()
    subset.save_font(f, out, options)
    return data_uri(out.getvalue(), ".woff2")


def main():
    page = (HERE / "src/page.html").read_text(encoding="utf-8")
    code = {k: (HERE / "src" / (k.lower() + ".js")).read_text(encoding="utf-8") for k in ("DATA", "AUDIO", "COVER", "POPS", "MAIN")}
    used = {ord(c) for c in page + "".join(code.values()) + "　，。：！？（）"} | set(range(32, 127))
    # 跳出來的字用另一個圓胖的字型：只放 PRAISE、POP_TEXT 和道具名字用到的字
    jelly = "".join(re.findall(r"const (?:PRAISE|POP_TEXT)=.*", code["DATA"]) + re.findall(r"id:'\w+',\s*pic:.*?name:'([^']*)'", code["DATA"]))
    parts = {
        "FONTJ": font("chiron-goround-tc-900.woff2", {ord(c) for c in jelly} | set(range(32, 127)) | {0x3000}),
        "FONTL": font("fusion-pixel-12px-proportional-tc-latin-400-normal.woff2", set(range(32, 127)) | {0xB7, 0x221E, 0x2713}),
        "FONT": font("fusion-pixel-12px-proportional-tc-extra-400-normal.woff2", used),
        "CANDIES": picture("candies.png"),
        "SPECIAL": picture("special.png"),
        "ICONS": data_uri((HERE / "art/effects.png").read_bytes(), ".png"),
        "GEM": data_uri((HERE / "art/gem.webp").read_bytes(), ".webp"),
    }
    for key, value in {**parts, **code}.items():
        page = page.replace("/*%s*/" % key, value)
    page = page.replace("/*TEST*/\n", "")

    OUT.write_text(page, encoding="utf-8", newline="\n")
    print("完成：%s（%d KB）" % (OUT, OUT.stat().st_size // 1024))


if __name__ == "__main__":
    main()
