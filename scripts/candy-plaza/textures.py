"""Pixel textures for the Candy Kingdom plaza.

Doors, windows, flowers and banners are cut from the approved noon street
picture; tiles, stone and cobbles are painted here in the same colours.
SCALE is texture pixels per map unit, the same density as the characters.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
SCALE = 6
INK = (92, 66, 104)
CREAM = (251, 230, 229)
WOOD = (190, 142, 128)
ROOFS = {"purple": (201, 173, 249), "pink": (248, 184, 226), "blue": (150, 184, 246),
         "green": (166, 189, 156), "lilac": (226, 178, 240)}
_ref = None


def ref():
    global _ref
    if _ref is None:
        _ref = Image.open(ROOT / "assets-src/candy-street/noon.webp").convert("RGB")
    return _ref


def shade(c, k):
    """k<1 darkens towards plum, k>1 lightens towards warm white."""
    t = (84, 52, 110) if k < 1 else (255, 246, 250)
    a = 1 - k if k < 1 else k - 1
    return tuple(int(round(x * (1 - a) + y * a)) for x, y in zip(c, t))


def unlit(img):
    """Lamps and windows are stored switched off; night lighting is separate."""
    a = np.asarray(img.convert("RGB")).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    k = np.clip((r - b - 14) / 45, 0, 1) * np.clip((g - 188) / 25, 0, 1)
    v = np.clip((g - 188) / 60, 0, 1)[..., None]
    glass = np.array([176, 196, 240]) * (1 - v) + np.array([226, 238, 255]) * v
    return Image.fromarray((a * (1 - k[..., None]) + glass * k[..., None]).astype("u1"))


def cut(box, mask=None, k=1.0, off=None):
    """off: picture row above which lit glass is switched off."""
    im = ref().crop(box)
    if off:
        im.paste(unlit(im.crop((0, 0, im.width, off - box[1]))), (0, 0))
    m = Image.new("L", im.size, 255 if mask is None else 0)
    if callable(mask):
        mask(ImageDraw.Draw(m), box[0], box[1])
    elif mask is not None:
        m = Image.fromarray((mask(np.asarray(im)) * 255).astype("u1"))
    im = im.convert("RGBA")
    im.putalpha(m)
    if k != 1:
        w, h = round(im.width * k), round(im.height * k)
        a = im.getchannel("A").resize((w, h), Image.LANCZOS).point(lambda v: 255 if v > 127 else 0)
        im = im.convert("RGB").resize((w, h), Image.LANCZOS).convert("RGBA")
        im.putalpha(a)
    return im


def _colour(box, test, k=1.0, grow=1):
    """Cut an object out of the picture by its colour, keeping its outline."""
    im = ref().crop(box)
    a = np.asarray(im).astype(int)
    m = test(a[..., 0], a[..., 1], a[..., 2])
    m = ndimage.binary_closing(m, iterations=2)
    lab, n = ndimage.label(m)
    if n:
        size = ndimage.sum(m, lab, range(1, n + 1))
        m = np.isin(lab, 1 + np.flatnonzero(size > 60))
    m = ndimage.binary_fill_holes(ndimage.binary_dilation(m, iterations=grow))
    im = im.convert("RGBA")
    im.putalpha(Image.fromarray((m * 255).astype("u1")))
    if k != 1:
        size = (round(im.width * k), round(im.height * k))
        al = im.getchannel("A").resize(size, Image.LANCZOS).point(lambda v: 255 if v > 127 else 0)
        im = im.convert("RGB").resize(size, Image.LANCZOS).convert("RGBA")
        im.putalpha(al)
    return im


def arch(x0, y0, x1, y1, rise):
    def draw(d, ox, oy):
        d.ellipse([x0 - ox, y0 - oy, x1 - ox, y0 - oy + 2 * rise], fill=255)
        d.rectangle([x0 - ox, y0 - oy + rise, x1 - ox, y1 - oy], fill=255)
    return draw


K = 0.8


def door():
    return cut((1301, 423, 1404, 605), arch(1302, 424, 1402, 604, 62), K)


def window(small=False):
    if small:
        def m(d, ox, oy):
            arch(1283, 190, 1369, 300, 42)(d, ox, oy)
            d.polygon([(1226 - ox, 318 - oy), (1232 - ox, 296 - oy), (1250 - ox, 286 - oy), (1395 - ox, 280 - oy), (1406 - ox, 312 - oy), (1398 - ox, 336 - oy), (1240 - ox, 346 - oy)], fill=255)
        return cut((1226, 190, 1407, 347), m, K, 281)

    def m(d, ox, oy):
        arch(1497, 430, 1603, 545, 50)(d, ox, oy)
        d.polygon([(1468 - ox, 556 - oy), (1476 - ox, 530 - oy), (1615 - ox, 528 - oy), (1630 - ox, 552 - oy), (1624 - ox, 580 - oy), (1477 - ox, 576 - oy)], fill=255)
    return cut((1467, 430, 1631, 583), m, K, 527)


def lantern():
    def m(d, ox, oy):
        d.polygon([(x - ox, y - oy) for x, y in [(1244, 424), (1266, 424), (1267, 441), (1281, 452), (1278, 462), (1272, 480), (1268, 496), (1256, 505), (1243, 496), (1238, 480), (1231, 462), (1229, 452), (1243, 440)]], fill=255)
    return cut((1228, 423, 1283, 506), m, K, 506)


def banner():
    def m(d, ox, oy):
        d.polygon([(x - ox, y - oy) for x, y in [(29, 310), (115, 310), (115, 428), (72, 449), (29, 428)]], fill=255)
    return cut((29, 310, 116, 450), m)


def bow():
    return _colour((1249, 779, 1303, 868), lambda r, g, b: (b - g > 38) & (b > 150), 0.62)


def wisteria():
    im = _colour((1478, 322, 1604, 424), lambda r, g, b: ((b - g > 34) & (b > 170)) | ((g - r > 6) & (g > b)), 0.8)
    a = np.asarray(im).copy()
    a[-2:, :, 3] = 0
    return Image.fromarray(a)


def foliage(name):
    box = {"pink": (1427, 690, 1487, 748), "purple": (1506, 702, 1576, 772), "blue": (1588, 584, 1650, 640),
           "sakura": (1008, 84, 1062, 132), "hedge": (925, 520, 949, 574), "wisteria": (1478, 296, 1590, 322)}[name]
    return ref().crop(box).convert("RGBA")


BLOOM = {"sakura": (255, 196, 232), "pink": (253, 184, 222), "purple": (206, 180, 252), "blue": (178, 190, 252),
         "hedge": (134, 164, 124)}
# lit crown, body and the lilac shade underneath, as in the street picture
TONES = {"hi": 1.12, "mid": 1.0, "lo": .84}


def tuft(name, tone="mid", small=False):
    """A loose spray of five-petal blossoms (or leaves) with a petal-shaped edge."""
    size = 48 if small else 96
    r = rng(sum(map(ord, name + tone)) + small)
    base = shade(BLOOM[name], TONES[tone])
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = size / 2
    leafy = name == "hedge"
    fr = (4.2 if small else 7.4) * (.8 if leafy else 1)          # blossom radius
    n = int((c * .8 / fr) ** 2 * 2.1)
    spots = []
    for i in range(n):
        q = (c - fr * 1.45) * np.sqrt((i + .5) / n)
        t = i * 2.39996 + .4
        spots.append((c + q * np.cos(t) + r.uniform(-1, 1), c + q * np.sin(t) + r.uniform(-1, 1)))
    def flower(x, y, turn, rad, fill, petals=5):
        for j in range(petals):
            t = turn + 6.2832 * j / petals
            u, v = x + rad * .62 * np.cos(t), y + rad * .62 * np.sin(t)
            d.ellipse([u - rad * .56, v - rad * .56, u + rad * .56, v + rad * .56], fill=fill)
    for x, y in spots:                                           # soft shaded backing
        flower(x, y + 1, .3, fr * 1.24, shade(base, .8))
    for x, y in spots:
        flower(x, y, .3, fr * 1.12, shade(base, .9))
    spots.sort(key=lambda p: p[1] * -1 + r.uniform(-size / 5, size / 5))
    for i, (x, y) in enumerate(spots):
        lit = (c - y) / c
        k = 1.0 + .13 * lit + r.uniform(-.05, .05)
        turn = r.uniform(0, 6.28)
        petals = 4 if name in ("blue", "purple") else 5
        flower(x + .5, y + 1.3, turn, fr, shade(base, k - .13), petals)
        flower(x, y, turn, fr * .93, shade(base, k), petals)
        flower(x - fr * .1, y - fr * .16, turn, fr * .56, shade(base, k + .2), petals)
        if not leafy and i % 4 == 0:
            g = .8 if small else 1.3
            d.ellipse([x - g, y - g, x + g, y + g], fill=(255, 232, 196))
    if leafy and not small:
        for _ in range(3):
            x, y = r.uniform(size * .3, size * .7, 2)
            flower(x, y, r.uniform(0, 6), 6, (255, 246, 250)); d.ellipse([x - 1.6, y - 1.6, x + 1.6, y + 1.6], fill=(255, 214, 130))
    return im


def rng(seed):
    return np.random.default_rng(seed)


def stone_wall(w, h, seed=1, base=CREAM, course=5.0):
    """Cream blocks with soft joints. w and h are map units; edges tile."""
    W, H = round(w * SCALE), round(h * SCALE)
    im = Image.new("RGB", (W, H), shade(base, .86))
    d = ImageDraw.Draw(im)
    r = rng(seed)
    rows = max(1, round(h / course))
    for j in range(rows):
        y0, y1 = round(j * H / rows), round((j + 1) * H / rows)
        n = max(1, round(w / 8))
        off = (j % 2) * .5
        for i in range(-1, n + 1):
            x0, x1 = round((i + off) * W / n), round((i + 1 + off) * W / n)
            s = r.random() if 0 <= i < n - 1 else .5
            c = shade(base, .95 + .07 * s)
            d.rounded_rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], 4, fill=c)
            d.line([x0 + 4, y0 + 1, x1 - 4, y0 + 1], fill=shade(c, 1.45))
            d.line([x0 + 4, y1 - 1, x1 - 4, y1 - 1], fill=shade(c, .9))
    return im.convert("RGBA")


def shingles(w, h, colour, seed=1, row=5.2, wide=6.6, fringe=True):
    """Fat hand-made tiles: every tile has its own tint, a lit lip and a soft shadow."""
    W, H = round(w * SCALE), round(h * SCALE)
    base = ROOFS.get(colour, colour)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = rng(seed)
    ink = shade(base, .68)
    rows = max(1, round(h / row))
    n = max(2, round(w / wide))
    cool, warm = np.array(base) + (-10, -6, 6), np.array(base) + (6, 6, 2)
    for j in range(rows - 1, -1, -1):
        y1 = round((j + 1) * H / rows) - 1
        y0 = round((j - .8) * H / rows)
        depth = 1.05 - .1 * j / max(1, rows - 1)                 # ridge catches more light
        for i in range(-1, n + 1):
            off = .5 * (j % 2)
            jig = r.uniform(-1.5, 1.5) if 0 <= i < n - 1 else 0
            x0, x1 = (i + off) * W / n, (i + 1 + off) * W / n
            y = y1 + (jig if j < rows - 1 else 0)
            t = r.random()
            col = tuple(np.clip(cool * (1 - t) + warm * t, 0, 255))
            k = depth + r.uniform(-.05, .05)
            rad = (x1 - x0) * .46
            d.rounded_rectangle([x0, y0, x1, y], rad, fill=ink)
            d.rounded_rectangle([x0 + 1, y0, x1 - 1, y - 1], rad, fill=shade(col, k - .1))
            d.rounded_rectangle([x0 + 1, y0, x1 - 2, y - 4], rad, fill=shade(col, k))
            d.rounded_rectangle([x0 + 3, y0, x1 - 9, y - 7], rad * .8, fill=shade(col, k + .09))
            d.arc([x0 + 3, y - 2 * rad, x1 - 4, y - 4], 95, 170, fill=shade(col, k + .3), width=2)
    # shade under each course, then a few fallen petals
    if fringe:
        a = np.asarray(im).copy()
        for j in range(1, rows):
            y = round(j * H / rows)
            for q in range(5):
                if y + q < H:
                    a[y + q, :, :3] = (a[y + q, :, :3] * np.array([.93, .915, .96]) ** ((5 - q) / 3)).astype("u1")
        im = Image.fromarray(a)
        d = ImageDraw.Draw(im)
        for _ in range(int(w * h / 90)):
            x, y = r.uniform(6, W - 6), r.uniform(6, H * .85)
            for t in range(5):
                u, v = x + 3 * np.cos(t * 1.257), y + 3 * np.sin(t * 1.257)
                d.ellipse([u - 2.2, v - 2.2, u + 2.2, v + 2.2], fill=(255, 238, 246) if t % 2 else (255, 226, 240))
            d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=(250, 210, 130))
        return im
    bg = Image.new("RGBA", (W, H), ink + (255,))
    bg.alpha_composite(im)
    return bg


def dormer():
    im = stone_wall(14, 14, 6)
    d = ImageDraw.Draw(im)
    win = cut((1283, 190, 1370, 283), arch(1283, 190, 1369, 300, 42), .68, 300)
    x, y = (im.width - win.width) // 2, im.height - win.height - 7
    d.ellipse([x - 5, y - 5, x + win.width + 4, y - 5 + win.width + 9], fill=shade(CREAM, .82))
    d.rectangle([x - 5, y + win.width // 2, x + win.width + 4, y + win.height], fill=shade(CREAM, .82))
    d.ellipse([x - 3, y - 3, x + win.width + 2, y - 3 + win.width + 5], fill=shade(CREAM, 1.4))
    d.rectangle([x - 3, y + win.width // 2, x + win.width + 2, y + win.height], fill=shade(CREAM, 1.4))
    im.alpha_composite(win, (x, y))
    d.rectangle([2, y + win.height, im.width - 3, y + win.height + 5], fill=shade(WOOD, .7))
    d.rectangle([3, y + win.height + 1, im.width - 4, y + win.height + 3], fill=shade(WOOD, 1.2))
    return im


def lace(w=96, h=42):
    """Lavender stone with a cream lace edge hanging from the top."""
    im = stone_wall(16, 7, 3, (212, 194, 240)).resize((w, h), Image.NEAREST)
    d = ImageDraw.Draw(im)
    edge, thread = shade(CREAM, .84), (255, 246, 248)
    d.rectangle([0, 0, w, 9], fill=edge); d.rectangle([0, 0, w, 7], fill=thread)
    for i in range(4):
        x = i * 24
        d.pieslice([x, -4, x + 23, 22], 0, 180, fill=edge); d.pieslice([x, -5, x + 23, 20], 0, 180, fill=thread)
        heart(d, x + 11.5, 9, 5, (246, 178, 208))
        d.ellipse([x + 2, 10, x + 5, 13], fill=(212, 194, 240)); d.ellipse([x + 18, 10, x + 21, 13], fill=(212, 194, 240))
    return im


def verge(colour):
    """One fat lump of the roll that finishes a gable edge (u round, v along)."""
    base = ROOFS[colour]
    im = Image.new("RGBA", (32, 40), shade(base, .58) + (255,))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([-9, 1, 40, 38], 14, fill=shade(base, .9) + (255,))
    d.rounded_rectangle([-9, 1, 40, 31], 13, fill=shade(base, 1.02) + (255,))
    d.rounded_rectangle([5, 5, 26, 20], 8, fill=shade(base, 1.3) + (255,))
    return im


def wood(w=8, h=8, base=WOOD, vertical=True):
    W, H = w * SCALE, h * SCALE
    im = Image.new("RGBA", (W, H), base + (255,))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, H], fill=shade(base, 1.0))
    for k, c in ((.12, 1.28), (.3, 1.1), (.72, .88), (.93, .72)):
        if vertical:
            d.rectangle([W * k, 0, W * k + W * .09, H], fill=shade(base, c))
        else:
            d.rectangle([0, H * k, W, H * k + H * .09], fill=shade(base, c))
    return im


def stripes(a, b, n=8, w=96, h=48, scallop=True):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    step = w / n
    for i in range(n):
        c = a if i % 2 else b
        x0, x1 = round(i * step), round((i + 1) * step) - 1
        d.rectangle([x0, 0, x1, h - (9 if scallop else 0)], fill=c + (255,))
        d.rectangle([x0, h * .62, x1, h - (9 if scallop else 0)], fill=shade(c, .92) + (255,))
        d.line([x0, 0, x0, h - 9], fill=shade(c, .84) + (255,))
        if scallop:
            d.pieslice([x0, h - 17, x1, h - 1], 0, 180, fill=shade(c, .8) + (255,))
            d.pieslice([x0 + 1, h - 18, x1 - 1, h - 3], 0, 180, fill=shade(c, .94) + (255,))
    return im


def gingham():
    n = 60
    y, x = np.mgrid[:n, :n]
    v = ((x // 6) % 2).astype(int) + ((y // 6) % 2)
    p = np.array([[248, 240, 252], [214, 194, 246], [180, 152, 236]], "u1")[v]
    return Image.fromarray(p).convert("RGBA")


def flat(c, size=8):
    return Image.new("RGBA", (size, size), tuple(c) + (255,))


def soft(c, w=48, h=48, lo=.86, hi=1.25):
    """Vertical pixel gradient for rounded stone and plush shapes."""
    im = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(im)
    for i in range(12):
        d.rectangle([0, i * h // 12, w, (i + 1) * h // 12], fill=shade(c, hi + (lo - hi) * (i / 11) ** .8) + (255,))
    return im


def water_top(n=192):
    """Calm pool: pale rings close to the falling water, a few sparkles."""
    y, x = np.mgrid[:n, :n] - n / 2 + .5
    r = np.hypot(x, y) / (n / 2)
    a = np.arctan2(y, x)
    w = .018 * np.sin(a * 9) + .012 * np.sin(a * 14 + 1)
    out = np.zeros((n, n, 3)) + (158, 202, 250)
    out[r + w > .72] = (146, 192, 247)
    out[r + w > .9] = (134, 182, 243)
    for c, t in ((.8, .014), (.93, .01)):
        broken = np.sin(a * 6 + c * 40) > -.35
        out[(np.abs(r + w - c) < t) & broken] = (206, 230, 255)
    im = Image.fromarray(out.astype("u1")).convert("RGBA")
    d = ImageDraw.Draw(im)
    g = rng(8)
    for _ in range(16):
        t, q = g.uniform(0, 6.28), g.uniform(.68, .95) * n / 2
        u, v = n / 2 + q * np.cos(t), n / 2 + q * np.sin(t)
        d.line([u - 3, v, u + 3, v], fill=(246, 252, 255)); d.line([u, v - 3, u, v + 3], fill=(246, 252, 255))
    return im


def water_fall(w=96, h=60):
    """Broad soft ribbons that thin out into drops, not hard stripes."""
    r = rng(5)
    a = np.zeros((h, w, 4), "u1")
    u = np.arange(w) / w * 2 * np.pi
    flow = np.sin(u * 5) + .6 * np.sin(u * 11 + 1) + .35 * np.sin(u * 19 + 2)
    y = np.arange(h)[:, None] / h
    v = flow[None] + .5 * np.sin(y * 3 + u[None] * 3) - .15
    pal = np.array([(166, 206, 251), (190, 221, 254), (217, 236, 255), (246, 251, 255)])
    a[..., :3] = pal[np.digitize(v, (-.7, .2, 1.05))]
    a[..., 3] = 255
    length = .74 + .22 * (np.sin(u * 8 + .5) * .5 + .5)
    a[(y > length[None]) & (r.random((h, w)) < 2)] = 0
    a[:4, :, :3] = (250, 253, 255)
    for x in range(2, w, 5):
        q = int(h * length[x]) + r.integers(1, 5)
        a[q:q + 3, x:x + 2] = (228, 242, 255, 255)
    return Image.fromarray(a)


def foam(w=96, h=16):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i in range(12):
        q = 6 + (i * 5) % 4
        d.ellipse([i * 8 - 1, h / 2 - q, i * 8 + 10, h / 2 + q], fill=(214, 233, 255))
    for i in range(12):
        q = 4 + (i * 5) % 4
        d.ellipse([i * 8, h / 2 - q, i * 8 + 8, h / 2 + q - 1], fill=(250, 253, 255))
    return im


def cookie(n=56):
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([0, 0, n - 1, n - 1], fill=(166, 116, 104, 255))
    d.ellipse([2, 2, n - 3, n - 3], fill=(250, 220, 178, 255))
    d.ellipse([5, 4, n - 9, n - 10], fill=(255, 234, 200, 255))
    r = rng(3)
    for _ in range(11):
        t, q = r.uniform(0, 6.28), r.uniform(0, n * .36)
        x, y = n / 2 + q * np.cos(t), n / 2 + q * np.sin(t)
        d.rectangle([x, y, x + 5, y + 2], fill=(236, 160, 150, 255))
    return im


def heart(draw, cx, cy, s, fill):
    t = np.linspace(0, 2 * np.pi, 60)
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    draw.polygon([(cx + a * s / 16, cy - b * s / 16) for a, b in zip(x, y)], fill=fill)


def carpet(rise):
    w, h = 108, 10 if rise else 15
    im = Image.new("RGBA", (w, h), (232, 150, 186) if rise else (246, 178, 208))
    d = ImageDraw.Draw(im)
    for x0, x1, c in ((0, 2, (206, 128, 168)), (3, 7, (255, 236, 214)), (10, 11, (255, 214, 230))):
        for a, b in ((x0, x1), (w - 1 - x1, w - 1 - x0)):
            d.rectangle([a, 0, b, h], fill=shade(c, .9) if rise else c)
    if not rise: heart(d, w / 2, h / 2, 6, (255, 226, 238))
    return im


def castle_gate():
    w, h = 26 * SCALE, 34 * SCALE
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    def arc(m, c):
        d.ellipse([m, m, w - m - 1, w - m - 1], fill=c)
        d.rectangle([m, w // 2, w - m - 1, h], fill=c)
    arc(0, INK); arc(2, shade(CREAM, .93)); arc(12, INK); arc(15, (181, 146, 232))
    for x in range(21, w - 18, 14):
        d.line([x, 24 + abs(x - w / 2) * .4, x, h], fill=(150, 112, 208))
        d.line([x + 2, 26 + abs(x - w / 2) * .4, x + 2, h], fill=(204, 174, 246))
    d.rectangle([w // 2 - 1, 16, w // 2 + 1, h], fill=INK)
    for y in (h * .42, h * .86):
        d.rectangle([16, y, w - 17, y + 8], fill=(236, 204, 150)); d.rectangle([16, y + 6, w - 17, y + 8], fill=(204, 160, 120))
    heart(d, w / 2, h * .62, 25, INK); heart(d, w / 2, h * .62, 22, (250, 196, 218)); heart(d, w / 2, h * .61, 12, (255, 232, 240))
    return im


def tower_window():
    im = Image.new("RGBA", (48, 72), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for m, c in ((0, shade(CREAM, .8)), (3, shade(CREAM, 1.2)), (8, WOOD), (12, (196, 214, 248))):
        d.ellipse([m, m, 47 - m, 47 - m], fill=c); d.rectangle([m, 24, 47 - m, 71 - m], fill=c)
    d.rectangle([22, 10, 25, 64], fill=WOOD); d.rectangle([10, 34, 37, 37], fill=WOOD)
    d.polygon([(13, 24), (20, 16), (20, 32), (13, 33)], fill=(236, 244, 255))
    return im


def facade(w, h, g, roof, kind, seed):
    """Front of a cottage: stone, corner blocks, timber, windows and door."""
    W, H = round(w * SCALE), round((h + g) * SCALE)
    im = stone_wall(w, h + g, seed)
    d = ImageDraw.Draw(im)
    beam = H - round(h * SCALE)
    for y in range(beam, H, 26):
        for side in (0, 1):
            long = 24 if (y // 26) % 2 else 16
            x = 0 if side == 0 else W - long
            d.rounded_rectangle([x, y, x + long, y + 24], 4, fill=shade(CREAM, .8))
            d.rounded_rectangle([x + 1, y + 1, x + long - 1, y + 22], 4, fill=(240, 210, 214))
    d.rectangle([0, beam - 5, W, beam + 9], fill=shade(WOOD, .62))
    d.rectangle([0, beam - 3, W, beam + 6], fill=WOOD); d.rectangle([0, beam - 3, W, beam - 1], fill=shade(WOOD, 1.35))
    for y in range(14):
        a = np.asarray(im)[beam + 9 + y:beam + 10 + y]
        if y % 2 == 0:
            im.paste(Image.fromarray((a * np.array([.9, .87, .95, 1])).astype("u1")), (0, beam + 9 + y))
    def surround(x0, y0, x1, y1, r):
        d.ellipse([x0 - 9, y0 - 9, x1 + 9, y0 - 9 + 2 * (r + 9)], fill=shade(CREAM, .82)); d.rectangle([x0 - 9, y0 + r, x1 + 9, y1], fill=shade(CREAM, .82))
        d.ellipse([x0 - 7, y0 - 7, x1 + 7, y0 - 7 + 2 * (r + 7)], fill=shade(CREAM, 1.35)); d.rectangle([x0 - 7, y0 + r, x1 + 7, y1], fill=shade(CREAM, 1.35))
    top = window(True)
    tx = W // 2 - top.width // 2
    ty = beam - top.height - 14
    surround(tx + 46, ty, tx + 114, ty + 80, 33)
    im.alpha_composite(top, (tx, ty))
    dr, win = door(), window()
    if kind != "back":
        dx = W // 2 - dr.width // 2
        surround(dx, H - dr.height, dx + dr.width, H, 48)
        im.alpha_composite(dr, (dx, H - dr.height))
        spots = (W * .165, W * .835)
    else:
        spots = (W * .27, W * .73)
    for x in spots:
        x = int(x) - win.width // 2
        y = H - win.height - 16
        surround(x + 24, y, x + 109, y + 90, 40)
        im.alpha_composite(win, (max(0, min(W - win.width, x)), y))
    return im


def side_wall(w, h, seed):
    im = stone_wall(w, h, seed)
    win = window()
    for k in (.27, .73):
        im.alpha_composite(win, (int(im.width * k) - win.width // 2, im.height - win.height - 18))
    d = ImageDraw.Draw(im)
    for y in range(0, 26, 2):
        d.line([0, y, im.width, y], fill=shade(CREAM, .72 + y * .008))
    return im


# ---------------------------------------------------------------- ground ----
def cobble(px, py, sites, base, seed, joint=.5, gap=.8):
    """Colour every (px, py) by its nearest stone; joints follow cell borders."""
    r = rng(seed)
    t = cKDTree(sites)
    dist, idx = t.query(np.stack([px, py], -1), k=3, workers=-1)
    a, b = sites[idx[..., 0]], sites[idx[..., 1]]
    axis = b - a
    n = np.maximum(np.hypot(axis[..., 0], axis[..., 1]), 1e-6)
    edge = (dist[..., 1] ** 2 - dist[..., 0] ** 2) / (2 * n)
    edge = edge - np.clip(1.5 - (dist[..., 2] - dist[..., 0]), 0, 1.5) * .55      # rounded corners
    tone = r.normal(0, .03, len(sites))[idx[..., 0]]
    span = np.maximum(dist[..., 1], 1e-6)
    lit = ((px - a[..., 0]) * -.45 + (py - a[..., 1]) * -.9) / span
    k = 1.0 + tone + np.clip(lit, -.55, .6) * .13
    k = np.where((lit > .36) & (edge > joint + .35), k + .06, k)
    k = np.where(edge < joint + .4, k - .06, k)
    k = np.where(edge < joint, gap, k)
    c = np.asarray(base, float) if np.ndim(base) == 1 else np.asarray(base, float)[idx[..., 0]]
    dark, light = np.array([84, 52, 110.]), np.array([255, 246, 250.])
    k = k[..., None]
    return np.where(k < 1, c * k + dark * (1 - k), c * (2 - k) + light * (k - 1))
