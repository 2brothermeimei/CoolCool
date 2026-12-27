#!/usr/bin/env python3
"""Draw Noah's two auras in the Candy Kingdom pixel style.

    pip install numpy Pillow
    python3 scripts/build-noah-aura.py            # writes assets/noah_aura.png and noah_aura_floor.png

兔行者光圈   heart-lace magic circle, light ribbons, gold hearts (reference: assets-src/noah-aura/rabbit-walker.webp)
超新星光圈   lollipop-swirl nebula in a cream-gold halo with a lace edge, crystal moon and candy stars

Everything is 1:1 with Noah's body sheet (he stands 74 px tall). Shapes are functions of
position; every output pixel takes one flat colour, so there is no blur or soft edge.
Only the ground veil and the nebula are see-through, each in a few flat steps.

noah_aura_floor.png  the circle from straight above; the game lays it on the ground and turns it
noah_aura.png        rows: floor in perspective (character panels), ribbons, halo, then small sprites

Depth: the ribbons are split into the half that passes in front of Noah (_near) and the half
behind him (_far). The halo hangs on his back, so it is drawn for each way he can turn: 0 faces
us or away, 45 is a diagonal, 90 is edge-on. The gold ring and the see-through nebula (veil) are
separate, because the game thins the veil when the halo is between us and Noah.
The layout below is mirrored by NOAH_AURA_SHEET in standalone-noah.js.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ro_asset_packing import save_png

ASSETS = Path(__file__).resolve().parent.parent / "ro-survivors-frontend-2026-12-02" / "assets"
FRAMES = 16                       # one loop; every row repeats after this many frames
FLOOR, SQUASH = 112, .40          # top-down texture size, and height/width in the panels
FLAT = (112, 50)
FLAT_SMALL = (88, 40)             # the save-slot picture is only 90 px wide
RIBBON = (104, 62)
HALO = (96, 96)
HALO_SCALE = .9                  # radii below are written for a 90 px wide ring
TAU = np.pi * 2

# name: (colour, alpha, weight). When several shapes share a pixel the heaviest one wins,
# which keeps one-pixel lines unbroken after the circle is squashed.
INK = {
    "none": ("#000000", 0, 1.0),
    "veil": ("#ffd9e4", 185, 1.0), "veil2": ("#ffe9ec", 215, 1.0),
    "cream": ("#ffedc4", 205, 1.0), "cream2": ("#ffe2a4", 225, 1.0), "milk": ("#fff8ea", 80, 1.0),
    "petal": ("#ffe6ec", 255, 1.0), "petal2": ("#fbbccd", 255, 1.2),
    "rose": ("#e58dab", 255, 3.0), "rose2": ("#c9668b", 255, 3.2), "blush": ("#f7a9bf", 255, 2.4),
    "gold": ("#e8b456", 255, 3.0), "gold2": ("#c98f45", 255, 3.2), "shine": ("#fff6d8", 255, 2.2),
}
NAMES = list(INK)
ID = {n: i for i, n in enumerate(NAMES)}
RGBA = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] + [a] for c, a, _ in INK.values()], np.uint8)
WEIGHT = np.array([w for *_, w in INK.values()])


def heart(x, y, s):
    """True inside a plump heart about 2*s wide; its point faces +y."""
    x, y = np.abs(x) / s, -y / s
    lobes = np.hypot(x - .47, y - .32) < .55
    # straight sides run from the point to where they touch the lobes
    cx, cy, d = .47, 1.32, np.hypot(.47, 1.32)
    t = np.arctan2(cx, cy) + np.arcsin(.55 / d)
    side = (x * np.cos(t) - (y + 1) * np.sin(t) < 0) & (y < .32) & ((x - .47) * np.sin(t) + (y - .32) * np.cos(t) < 0)
    return lobes | side | ((x < .47) & (np.abs(y - .1) < .22))


def star4(x, y, s):
    x, y = np.abs(x), np.abs(y)
    return np.sqrt(x) + np.sqrt(y) - np.sqrt(s)


def circle(x, y, spin):
    """Label map of the 兔行者 magic circle seen from above. spin is in radians."""
    out = np.full(x.shape, ID["none"])
    r, a = np.hypot(x, y), np.arctan2(y, x) - spin

    def put(mask, name):
        out[mask] = ID[name]

    def around(n, phase=0.0):
        """Angle folded into n equal slices, as local (sideways, outward) coordinates."""
        f = (a - phase + np.pi / n) % (TAU / n) - np.pi / n
        return r * np.sin(f), r * np.cos(f)

    # lace edge: scallops with an eyelet, and a heart charm on every second one
    sx, sr = around(16)
    loop = np.hypot(sx, sr - 44.4)
    put(loop < 7.2, "rose"); put(loop < 5.9, "petal"); put(np.hypot(sx, sr - 48) < 1.2, "blush")
    hx, hr = around(8)
    put(heart(hx, -(hr - 49.2), 6.4), "rose2"); put(heart(hx, -(hr - 49.4), 4.8), "petal2")
    put(np.hypot(hx + 2, hr - 51) < 1.0, "petal")
    # double pink rim
    put(r < 45, "rose"); put(r < 43.5, "petal"); put(r < 41.9, "blush"); put(r < 40.7, "veil2")
    # pink field: hearts pointing at Noah, gold stars between them
    put(r < 38.6, "veil")
    ix, ir = around(8, np.pi / 8)
    put(heart(ix, -(ir - 33.6), 6.4), "rose"); put(heart(ix, -(ir - 33.8), 4.7), "petal")
    gx, gr = around(8)
    put(star4(gx, gr - 34.8, 5.6) < 0, "gold"); put(np.hypot(gx, gr - 34.8) < 1.1, "shine")
    # golden plate with a beaded rim
    put(r < 27.6, "gold"); put(r < 26.2, "cream2"); put(r < 21.6, "cream")
    bx, br = around(16)
    put(np.hypot(bx, br - 23.9) < 1.3, "gold"); put(np.hypot(bx, br - 23.9) < .6, "shine")
    put(r < 17.4, "gold"); put(r < 16.2, "milk")
    return out


def rasterise(fn, w, h, cx, cy, sy=1.0, ss=6):
    """Sample a label function ss*ss times per pixel and keep the label with the largest say."""
    o = (np.arange(ss) + .5) / ss
    xs = (np.arange(w)[:, None] + o[None]).ravel() - cx
    ys = ((np.arange(h)[:, None] + o[None]).ravel() - cy) / sy
    lab = fn(*np.meshgrid(xs, ys)).reshape(h, ss, w, ss)
    votes = np.stack([(lab == i).sum((1, 3)) * WEIGHT[i] for i in range(len(NAMES))])
    return RGBA[votes.argmax(0)]


# ---- light ribbons ----------------------------------------------------------
def ribbons(phase, near):
    """Two strands of light that climb around Noah: the half nearer to us, or the half behind him."""
    w, h = RIBBON
    img = np.zeros((h, w, 4), np.uint8)
    #        body       highlight  underside  lift lag  width
    bands = [("#f7a9bf", "#ffe1e8", "#d9789a", 0, 0, 1.9), ("#f5cd78", "#fff6d8", "#d39c4c", 4.5, .22, 1.1)]
    n = 700
    u = np.linspace(0, 1, n)
    for strand in (0, np.pi):
        for main, light, edge, lift, lag, thick in bands:
            a = strand + lag + phase + u * .56 * TAU
            px = w / 2 + np.cos(a) * (45 - 6 * u)
            py = h - 17 - lift - u ** 1.7 * 26 + np.sin(a) * 14
            th = thick * np.sin(np.pi * u) * (1 + .3 * np.sin(a))       # closer is wider
            for i in np.nonzero((np.sin(a) >= 0) == near)[0]:
                x, top, bot = int(px[i]), int(round(py[i] - th[i])), int(round(py[i] + th[i]))
                if u[i] > .9 and x % 3:                  # loose dots at the tail
                    continue
                for y in range(max(0, top), min(h, bot + 1)):
                    c = main if bot == top else light if y == top else edge if y == bot else main
                    if not near:                         # the far side sits in shade
                        c = main if y == top else edge
                    img[y, x] = [*hexrgb(c), 255]
    return img


def hexrgb(c):
    return [int(c[i:i + 2], 16) for i in (1, 3, 5)]


# ---- 超新星 halo -------------------------------------------------------------
def halo(k, part, size, turn):
    """k in 0..1 is the position in the loop; part is "ring" or "veil"; turn is the disc's apparent width."""
    w, h = size
    ss = 6
    o = (np.arange(ss) + .5) / ss
    x, y = np.meshgrid((np.arange(w)[:, None] + o[None]).ravel() - w / 2, (np.arange(h)[:, None] + o[None]).ravel() - h / 2)
    up = np.clip(.5 - y / np.hypot(x, y).clip(1) * .5, 0, 1)              # light comes from above
    edge_on = turn < .5
    rim = 3.0 if edge_on else 1.6 * (1 - turn)           # a turned disc shows its thickness
    x = np.sign(x) * np.maximum(0, np.abs(x) - rim) / turn
    r, a = np.hypot(x, y) / HALO_SCALE, np.arctan2(y, x)
    pal = [("#000000", 0, 1.)]
    lab = np.zeros(x.shape, int)

    def put(mask, colour, alpha=255, weight=1.):
        key = (colour, alpha, weight)
        if key not in pal:
            pal.append(key)
        lab[mask] = pal.index(key)
    # lace: 20 scallops, each with an eyelet
    n = 20
    f = (a + k * TAU / n + np.pi / n) % (TAU / n) - np.pi / n
    sx, sr = r * np.sin(f), r * np.cos(f)
    d = np.hypot(sx, sr - 38.4)
    put(d < 6.3, "#d47898", 255, 2.6); put((d < 6.3) & (up > .55), "#e58dab", 255, 2.6)
    put(d < 5.0, "#ffe3ea"); put((d < 5.0) & (up < .4), "#fbc9d6")
    put(np.hypot(sx, sr - 41) < 1.15, "#f0a0b8", 255, 2.0)
    # golden band
    put(r < 38.6, "#c08a48", 255, 2.6)
    put(r < 37.3, "#f3c878"); put((r < 37.3) & (up > .5), "#f9da97")
    put((r < 36.6) & (r > 35.4) & (up > .3), "#fff6d8", 255, 1.4)
    put(r < 34.3, "#d39c4c", 255, 2.6)
    ring = lab.copy()
    lab[:] = 0
    # nebula: a lollipop swirl that thins out towards the middle, so Noah stays readable
    put(r < 33.1, "#cdb8f8", 175)
    arms = 6
    t = ((a - k * TAU / arms - r * .062) * arms / TAU) % 1
    put((r < 33.1) & (t < .34), "#ffc6da", 185); put((r < 33.1) & (t > .5) & (t < .72), "#b9c6fd", 180)
    put((r < 33.1) & (t > .34) & (t < .42), "#fff3dc", 205)
    put(r < 14, "#ffeef3", 150)
    if part == "ring":
        lab = np.where(r < (30 if edge_on else 33.1), 0, ring)
    # beads on a periwinkle thread
    if not edge_on:
        put(np.abs(r - 30.2) < .55, "#a99be6", 200, 1.8)
    m = 24
    f = (a - k * TAU / m + np.pi / m) % (TAU / m) - np.pi / m
    if not edge_on:
        put(np.hypot(r * np.sin(f), r * np.cos(f) - 30.2) < 1.35, "#fffaf0", 255, 2.2)
    if part == "veil":
        lab[r >= 34.3] = 0
    lab = lab.reshape(h, ss, w, ss)
    votes = np.stack([(lab == i).sum((1, 3)) * pal[i][2] for i in range(len(pal))])
    table = np.array([[*hexrgb(c), al] for c, al, _ in pal], np.uint8)
    return table[votes.argmax(0)]


# ---- small sprites, one letter per pixel ------------------------------------
MOON = """
......ddddd......
....ddlllmmd.....
...dllwlmmd......
..dllwlmmd.......
..dlwllmd........
.dllwlmmd....g...
.dlllllmd...gyg..
.dlllllmd..gywyg.
.dmllllmmd..gyg..
.dmlllllmmd..g...
..dmllllllmddd...
..dmmlllllllmmdd.
...dmmmlllllmmd..
....ddmmmmmmdd...
......dddddd.....
"""
STAR = """
.....o.....
....oao....
....oao....
oooohaaoooo
oahhhaaaabo
.oahhaaabo.
..ohaaabo..
..oaaaabo..
.oaaabaabo.
.oabbobbbo.
.ooo...ooo.
"""
GOLD_HEART = """
.oo...oo.
ohao.oaao
ohhaoaabo
ohaaaaabo
.oaaaabo.
..oaabo..
...obo...
....o....
"""
TWINKLE_L = """
....o....
....o....
...oao...
..o.w.o..
ooawwwaoo
..o.w.o..
...oao...
....o....
....o....
"""
TWINKLE_S = """
..o..
..a..
oawao
..a..
..o..
"""
DOT = """
ao
"""
GOLD = dict(o="#d39c4c", a="#f9da97", h="#fffbe8", b="#efbf68", w="#fffbe8")


def stencil(text, colours):
    rows = text.strip("\n").split("\n")
    out = np.zeros((len(rows), max(map(len, rows)), 4), np.uint8)
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c != ".":
                out[y, x] = [*hexrgb(colours[c]), 255]
    return out


def sprites():
    candy = {"pink": ("#c9668b", "#ffb9cd", "#fff0f3", "#f497b3"), "lilac": ("#8f78c8", "#d8c4fb", "#f7f0ff", "#b9a0ec"),
             "blue": ("#6f86cf", "#b9ccfb", "#f0f5ff", "#96aeef"), "mint": ("#6fa99a", "#bfe6d8", "#f2fffa", "#98cfbe"),
             "cream": ("#c98f45", "#ffe6ab", "#fffbe8", "#f5c878")}
    out = {"moon": stencil(MOON, dict(d="#8f78c8", l="#e4d5ff", m="#b9a0ec", w="#ffffff", g="#d39c4c", y="#ffe6ab"))}
    for name, (o, a, h, b) in candy.items():
        out["star_" + name] = stencil(STAR, dict(o=o, a=a, h=h, b=b))
    out["heart"] = stencil(GOLD_HEART, GOLD)
    out["twinkle"] = stencil(TWINKLE_L, GOLD)
    out["spark"] = stencil(TWINKLE_S, GOLD)
    out["spark_lilac"] = stencil(TWINKLE_S, dict(o="#9d86cf", a="#d8c4fb", w="#ffffff"))
    out["dot"] = stencil(DOT, dict(a="#f3c878", o="#d39c4c"))
    return out


def build(out=ASSETS):
    out = Path(out)
    top = rasterise(lambda x, y: circle(x, y, 0), FLOOR, FLOOR, FLOOR / 2, FLOOR / 2)
    save_png(Image.fromarray(top, "RGBA"), out / "noah_aura_floor.png")
    rows, layout, y = [], {}, 0
    for name, (w, h), fn in (
        ("flat", FLAT, lambda i: rasterise(lambda x, yy: circle(x, yy, TAU / 8 * i / FRAMES), *FLAT, FLAT[0] / 2, FLAT[1] / 2, SQUASH)),
        ("flat_small", FLAT_SMALL, lambda i: rasterise(lambda x, yy: circle(x / .79, yy / .79, TAU / 8 * i / FRAMES), *FLAT_SMALL, 44, 20, SQUASH)),
        ("ribbon_far", RIBBON, lambda i: ribbons(np.pi * i / FRAMES, False)),
        ("ribbon_near", RIBBON, lambda i: ribbons(np.pi * i / FRAMES, True)),
        *[(f"{part}{deg}", size, lambda i, part=part, size=size, turn=turn: halo(i / FRAMES, part, size, turn))
          for deg, size, turn in ((0, HALO, 1), (45, (68, 96), .72), (90, (24, 96), .19))
          for part in ("ring", "veil") if (part, deg) != ("veil", 90)],
    ):
        # eight frames per line keeps the sheet inside every phone's texture limit
        for i in range(FRAMES):
            rows.append((i % 8 * w, y + i // 8 * h, fn(i)))
        layout[name] = [0, y, w, h]
        y += h * (FRAMES // 8)
    x = 0
    small = sprites()
    for name, im in small.items():
        rows.append((x, y, im)); layout[name] = [x, y, im.shape[1], im.shape[0]]
        x += im.shape[1] + 1
    y += max(im.shape[0] for im in small.values())
    sheet = np.zeros((y, max(FLAT[0], RIBBON[0], HALO[0]) * 8, 4), np.uint8)
    for px, py, im in rows:
        sheet[py:py + im.shape[0], px:px + im.shape[1]] = im
    save_png(Image.fromarray(sheet, "RGBA"), out / "noah_aura.png")
    return layout, sheet.shape


if __name__ == "__main__":
    layout, shape = build(*sys.argv[1:2])
    print(shape)
    for name, box in layout.items():
        print(f"  {name}: {box},")
