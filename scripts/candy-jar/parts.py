"""What sits on the sweets: light, faces, ears, the crown."""
import numpy as np
from lib import *
from balls import SIZE

INK = hx('4b1f3c')


def light(D, plush=False):
    """Light from the top left and shade at the bottom right. Drawn unrotated over the body."""
    p = Pic(D)
    r = np.hypot(p.u, p.v) / (D / 2)
    x, y = p.u / (D / 2), p.v / (D / 2)
    inside = r <= 1 - .6 * 2 / D
    dark = hx('3a1650')
    k = smooth(.35, 1.25, x * .55 + y * .83 + r * r * .35)
    a = np.zeros_like(r)
    rgb = np.zeros(r.shape + (3,))

    def over(c, m):
        nonlocal a, rgb
        m = np.clip(m, 0, 1) * inside
        o = m + a * (1 - m)
        rgb = np.where((o > 0)[..., None], (c * m[..., None] + rgb * (a * (1 - m))[..., None]) / np.maximum(o, 1e-6)[..., None], rgb)
        a = o
    steps = lambda m, n: np.floor(m * n + .5) / n
    over(dark, steps(k, 6) * (.34 if plush else .38))
    # light that bounces back from below
    if not plush:
        b = np.clip(1 - np.abs(r - .9) / .055, 0, 1) * smooth(.55, .95, x * .6 + y * .8)
        over(hx('ffe9f4'), steps(b, 3) * .34)
    t = smooth(.25, 1.15, -(x * .55 + y * .83) + .1)
    over(hx('fff6ff'), steps(t, 5) * (.26 if plush else .30))
    if not plush:
        ang = np.arctan2(y, x)
        q = np.abs(((ang - np.radians(-128)) + np.pi) % (2 * np.pi) - np.pi)
        band = (np.abs(r - .76) < .075 * np.clip(1.15 - q / .62, 0, 1) ** .5) & (q < .58)
        over(hx('ffffff'), band * .88)
        dot = np.hypot(x - np.cos(np.radians(-170)) * .76, y - np.sin(np.radians(-170)) * .76) < max(.052, .75 * 2 / D)
        over(hx('ffffff'), dot * .8)
    p.rgb, p.a = rgb, a
    return p.image(hard=False)


# ---- faces --------------------------------------------------------------------

def dash(p, cx, cy, w, h, color, bend=0.):
    """An eye that is a line; ends drop or rise by `bend` pixels."""
    k = np.clip((p.u - cx) / (w / 2), -1, 1)
    p.paint(color, (np.abs(p.u - cx) <= w / 2) & (np.abs(p.v - cy - bend * k * k) <= h / 2))


def stroke(p, pts, w, color):
    d = np.full(p.u.shape, 1e9)
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        dx, dy = x2 - x1, y2 - y1
        t = np.clip(((p.u - x1) * dx + (p.v - y1) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(p.u - x1 - t * dx, p.v - y1 - t * dy))
    p.paint(color, d <= w / 2)


def arc(cx, cy, rx, ry, a0, a1, n=14):
    t = np.radians(np.linspace(a0, a1, n))
    return list(zip(cx + rx * np.cos(t), cy + ry * np.sin(t)))


def eyes(p, kind, ex, ey, w, h, color):
    for s in (-1, 1):
        if kind == 'calm':
            dash(p, s * ex, ey, w, h, color)
        elif kind == 'happy':
            stroke(p, arc(s * ex, ey + w * .28, w * .5, w * .52, 180, 360), h, color)
        elif kind == 'shock':
            r = max(w * .36, 1.0)
            p.paint(color, np.hypot(p.u - s * ex, (p.v - ey) / 1.15) <= r)
            if r >= 1.8:
                p.paint(hx('ffffff'), np.hypot(p.u - s * ex + r * .32, p.v - ey + r * .4) <= max(.52, r * .34))
        elif kind == 'squeeze':
            stroke(p, [(s * (ex + w * .42), ey - w * .42), (s * (ex - w * .42), ey), (s * (ex + w * .42), ey + w * .42)], h, color)


def candy_face(D, kind, y=.0, ink=INK, blush='ff6f93'):
    """The deadpan face everyone in 糖果王國 has. Sizes are whole pixels so it stays crisp."""
    p = Pic(D)
    odd = D % 2
    half = .5 if not odd else 0.
    tab = {16: (3.5, 3, 1), 22: (5, 4, 1), 28: (6.5, 5, 1), 32: (7.5, 5, 1), 35: (8, 5, 1), 43: (10, 7, 2), 52: (12, 8, 2), 62: (14.5, 9, 2), 72: (16.5, 11, 2)}
    ex, w, h = tab[D]
    ey = round(D * y)
    # keep whole-pixel edges: centre of a w-wide run on the pixel grid
    fx = lambda c, w: np.floor(c - w / 2 + (D / 2) % 1 + .5) - (D / 2) % 1 + w / 2
    ex = fx(ex, w)
    ey = fx(ey, h)
    big = D >= 34
    if D >= 20:
        for s in (-1, 1):
            p.paint(hx(blush), (ellipse(p.u, p.v, s * (ex + w * .42), ey + max(3, D * .105), max(1.5, D * .062), max(1, D * .04)) < 1) * .62)
    if big and kind == 'happy' or (big and kind == 'squeeze'):
        h = max(h, 1.35)
    eyes(p, kind, ex, ey, w, h, ink)
    my = ey + max(2, round(D * .105))
    m = max(1., D * .045)
    lw = 1.0 if D < 38 else 1.35 if D < 55 else 1.6
    if D < 20:
        p.paint(ink, (np.abs(p.u) <= .5 + half) & (np.abs(p.v - fx(my, 1)) <= .5))
    elif kind == 'shock':
        p.paint(ink, ellipse(p.u, p.v, 0, my + 1, max(1.05, D * .045), max(1.2, D * .055)) < 1)
        if D >= 38:
            p.paint(hx('d9647f'), ellipse(p.u, p.v, 0, my + 1.6, D * .024, D * .022) < 1)
    elif kind == 'happy' and big:
        mouth = (ellipse(p.u, p.v, 0, my - .4, D * .078, D * .105) < 1) & (p.v > my - .4)
        p.paint(ink, mouth)
        p.paint(hx('ff8fa6'), mouth & (ellipse(p.u, p.v, 0, my + D * .09, D * .05, D * .045) < 1))
    elif kind == 'squeeze':
        stroke(p, [(-m * 1.6, my + .6), (-m * .55, my - .4), (m * .55, my + .9), (m * 1.6, my - .1)], lw, ink)
    else:                                            # the little "ω" of rabbits
        stroke(p, arc(-m, my, m, m * .95, 0, 180), lw, ink)
        stroke(p, arc(m, my, m, m * .95, 0, 180), lw, ink)
    return p.image(hard=False)


def noah_face(kind):
    D = 84
    p = Pic(D)
    p.u, p.v = p.u * 75 / D, p.v * 75 / D          # drawn at 75, grown with the sweet
    ink = hx('5d2340')
    for s in (-1, 1):
        p.paint(hx('ff7f9c'), (ellipse(p.u, p.v, s * 22, 9, 4.6, 2.8) < 1) * .55)
    ey = 0
    eyes(p, kind, 16, ey, 11, 2 if kind == 'calm' else 2.1, ink)
    p.paint(hx('c9577a'), polygon(p.u, p.v, [(-2.5, 5.5), (2.5, 5.5), (1.2, 7.9), (-1.2, 7.9)]))
    if kind == 'happy':
        mouth = (ellipse(p.u, p.v, 0, 9.4, 4.4, 5.6) < 1) & (p.v > 9.4)
        p.paint(ink, mouth)
        p.paint(hx('ff8fa6'), mouth & (ellipse(p.u, p.v, 0, 14.6, 3, 2.6) < 1))
    elif kind == 'shock':
        p.paint(ink, ellipse(p.u, p.v, 0, 11.6, 2.5, 3) < 1)
        p.paint(hx('e0708c'), ellipse(p.u, p.v, 0, 12.8, 1.5, 1.4) < 1)
    elif kind == 'squeeze':
        stroke(p, [(-5, 11.6), (-2, 10), (1.6, 12), (5, 10.2)], 1.6, ink)
    else:                                            # the small x under his nose
        stroke(p, [(0, 7.6), (0, 9.4)], 1.5, ink)
        stroke(p, [(-2.7, 11.6), (0, 9.4), (2.7, 11.6)], 1.5, ink)
    return p.image(hard=False)


def lili_face(kind):
    D = 98
    p = Pic(D)
    p.u, p.v = p.u * 88 / D, p.v * 88 / D          # drawn at 88, grown with the sweet
    ink = hx('141a3c')
    for s in (-1, 1):
        p.paint(hx('ff9fb0'), (ellipse(p.u, p.v, s * 27, 13, 5, 3) < 1) * .5)
        cx, cy = s * 16, -2.5
        if kind in ('calm', 'shock'):
            r = 7.0 if kind == 'calm' else 7.6
            p.paint(ink, ellipse(p.u, p.v, cx, cy, r * .92, r) < 1)
            p.paint(hx('38b2f2'), ellipse(p.u, p.v, cx, cy + .6, r * .74, r * .80) < 1)
            p.paint(hx('8fe0ff'), ellipse(p.u, p.v, cx, cy + 3.2, r * .5, r * .32) < 1)
            q = .5 if kind == 'calm' else .32
            p.paint(hx('0b1030'), ellipse(p.u, p.v, cx - s * .7, cy - .1, r * q, r * q * 1.1) < 1)
            p.paint(hx('ffffff'), ellipse(p.u, p.v, cx - 2.1, cy - 2.6, 1.75, 1.75) < 1)
            p.paint(hx('ffffff'), ellipse(p.u, p.v, cx + 2.3, cy + 2.2, .9, .9) < 1)
    if kind in ('happy', 'squeeze', 'blink'):
        eyes(p, {'blink': 'calm'}.get(kind, kind), 16, -2, 12, 2.3, ink)
    p.paint(ink, (ellipse(p.u, p.v, 0, 9, 6.4, 4.4) < 1))
    p.paint(hx('8b95c8'), ellipse(p.u, p.v, -1.8, 7.2, 2, 1) < 1)
    if kind == 'happy':
        mouth = (ellipse(p.u, p.v, 0, 15.2, 7.4, 9) < 1) & (p.v > 15.2)
        p.paint(ink, mouth)
        p.paint(hx('ff7f98'), mouth & (ellipse(p.u, p.v, 0, 23, 5, 4.6) < 1))
        stroke(p, [(0, 12), (0, 15.6)], 1.5, ink)
    elif kind == 'shock':
        p.paint(ink, ellipse(p.u, p.v, 0, 19, 3.6, 4.2) < 1)
        p.paint(hx('ff7f98'), ellipse(p.u, p.v, 0, 20.8, 2.2, 2) < 1)
    elif kind == 'squeeze':
        stroke(p, [(-8, 18.6), (-4, 16.2), (0, 18.8), (4, 16.2), (8, 18.6)], 1.6, ink)
    else:
        stroke(p, [(0, 12), (0, 15.4)], 1.5, ink)
        stroke(p, arc(-5, 14.2, 5, 4.2, 10, 165), 1.6, ink)
        stroke(p, arc(5, 14.2, 5, 4.2, 15, 170), 1.6, ink)
    return p.image(hard=False)


def erdi_face(kind):
    D = 114
    p = Pic(D)
    p.u, p.v = p.u * 102 / D, p.v * 102 / D          # drawn at 102, grown with the sweet
    ink = hx('43152c')
    for s in (-1, 1):
        p.paint(hx('ff8aa2'), (ellipse(p.u, p.v, s * 30, 13, 6, 3.4) < 1) * .5)
    if kind == 'calm':
        for s in (-1, 1):
            dash(p, s * 22, 3, 15, 2.6, ink)
    else:
        eyes(p, kind, 21.5, 2.5, 14, 2.7, ink)
    p.paint(hx('a83e5c'), heart(p.u, p.v, 0, 9.8, 11.6))
    p.paint(hx('f07a90'), heart(p.u, p.v, 0, 9.6, 9.6))
    p.paint(hx('ffc6cf'), ellipse(p.u, p.v, -1.9, 8, 1.3, 1) < 1)
    if kind == 'happy':
        mouth = (ellipse(p.u, p.v, 0, 17, 6.2, 8) < 1) & (p.v > 17)
        p.paint(ink, mouth)
        p.paint(hx('ff7f98'), mouth & (ellipse(p.u, p.v, 0, 24, 4.2, 4) < 1))
    elif kind == 'shock':
        p.paint(ink, ellipse(p.u, p.v, 0, 20, 3.4, 4) < 1)
        p.paint(hx('ff7f98'), ellipse(p.u, p.v, 0, 21.6, 2.1, 2) < 1)
    elif kind == 'squeeze':
        stroke(p, [(-7, 19.4), (-3.5, 17.4), (0, 19.6), (3.5, 17.4), (7, 19.4)], 1.7, ink)
    else:
        stroke(p, arc(-3.6, 16, 3.6, 3.4, 0, 170), 1.6, ink)
        stroke(p, arc(3.6, 16, 3.6, 3.4, 10, 180), 1.6, ink)
    return p.image(hard=False)


def rogue_face(kind):
    """刁民: a sly look, and a panicked one."""
    D = 32
    p = Pic(D)
    ink = hx('20132f')
    if kind == 'sly':
        for s in (-1, 1):
            p.paint(hx('fff3c4'), (ellipse(p.u, p.v, s * 5.5, 1.5, 3.6, 2.9) < 1) & (p.v > .2 + s * 0))
            p.paint(ink, ellipse(p.u, p.v, s * 5.5 + 1.2, 1.9, 1.35, 1.6) < 1)
            stroke(p, [(s * 9, -1.4), (s * 2.6, .5)], 1.5, ink)
        stroke(p, arc(1, 6, 4.4, 3, 20, 165), 1.3, ink)
        p.paint(hx('ffffff'), polygon(p.u, p.v, [(2.4, 8.2), (4.6, 7.4), (3.8, 10.3)]))
    else:
        eyes(p, 'squeeze', 5.5, 1.5, 6, 1.4, hx('fff3c4'))
        p.paint(ink, ellipse(p.u, p.v, 0, 8, 2.4, 2.6) < 1)
        p.paint(hx('e0708c'), ellipse(p.u, p.v, 0, 9.1, 1.4, 1.1) < 1)
    return p.image(hard=False)


# ---- ears: pointing up, the pivot at the bottom centre ---------------------------

def ear(w, h, outer, inner, line, hi, deep, kind='rabbit', seed=1, iw=.52, ih=.74):
    p = Pic(w, h)
    x, y = p.u / (w / 2), (p.v + h / 2) / h             # y: 0 tip .. 1 root
    if kind == 'rabbit':
        y = np.maximum(y, 1e-6)
        prof = np.where(y < .34, np.sqrt(np.clip(1 - ((y - .34) / .34) ** 2, 0, 1)), 1 - .40 * (np.maximum(y - .34, 0) / .66) ** 1.6)
        body = np.abs(x) <= prof * .97
        yi = (y - (1 - ih) * .62) / ih
        pi = np.where(yi < .34, np.sqrt(np.clip(1 - ((yi - .34) / .34) ** 2, 0, 1)), 1 - .25 * (np.maximum(yi - .34, 0) / .66) ** 1.6)
        ins = (np.abs(x) <= pi * iw) & (yi > 0)
    else:
        body = np.abs(x) <= np.clip(y * 1.02 + .03, 0, 1) ** .74 * .98
        yi = (y - .24) / .76
        ins = (np.abs(x) <= np.clip(yi, 0, 1) ** .8 * iw) & (yi > 0)
    p.paint(outer, body)
    from scipy.ndimage import gaussian_filter
    rng = np.random.default_rng(seed)
    n = gaussian_filter(rng.standard_normal(p.u.shape), (S * 1.6, S * .33))   # hairs along the ear
    n /= n.std()
    p.tint(hi, body * np.clip(n * .45 - .15, 0, .75) + body * .45 * smooth(.3, -1, x))
    p.tint(deep, body * np.clip(-n * .45 - .2, 0, .6) + body * .5 * smooth(.35, 1.1, x))
    p.tint(inner[1], ins)
    p.tint(inner[0], ins * smooth(1.05, .2, np.abs(x) / iw + .3 * (y > .7)))
    p.outline(line, 1.2)
    return p.image()


def noah_ear():
    return ear(23, 44, hx('f8a9b6'), (hx('fcebdd'), hx('eec3b8')), hx('a54d68'), hx('fdc8cf'), hx('e4849b'), seed=4)


def lili_ear():
    return ear(35, 36, hx('2d3f86'), (hx('f3e7dd'), hx('cdb7bd')), hx('141a47'), hx('4d60a8'), hx('1b2660'), 'husky', 5, .56)


def erdi_ear():
    return ear(32, 62, hx('f9c1cc'), (hx('f08a9c'), hx('d9647f')), hx('a9536d'), hx('ffe6ea'), hx('e893a8'), seed=6, iw=.46, ih=.72)


def crown():
    """朕's crown, sitting between his ears."""
    p = Pic(36, 27)
    gold, hi, deep, line = hx('ffc94f'), hx('fff0ad'), hx('e2913a'), hx('93503a')
    pts = [(-15, 10), (-16.5, -5), (-8.4, 1.5), (0, -10), (8.4, 1.5), (16.5, -5), (15, 10)]
    body = polygon(p.u, p.v, pts) | (ellipse(p.u, p.v, 0, 9.6, 15, 3) < 1)
    p.paint(gold, body)
    p.tint(hi, body * smooth(2, -14, p.u + p.v * .3) * .9)
    p.tint(deep, body * smooth(4, 15, p.u) * .8)
    band = body & (p.v > 5.2 + .0 * p.u)
    p.tint(hx('f2ae3f'), band)
    p.tint(hi, body & (np.abs(p.v - 5.2) < .5))
    p.outline(line, 1.1)
    for x, y, r, c, l in [(-16.2, -6.4, 2.3, 'fff3f6', 'ffffff'), (16.2, -6.4, 2.3, 'fff3f6', 'ffffff'), (0, -10.4, 2.7, 'fff3f6', 'ffffff')]:
        p.paint(line, np.hypot(p.u - x, p.v - y) < r + .7)
        p.paint(hx(c), np.hypot(p.u - x, p.v - y) < r - .3)
    p.paint(hx('97304f'), heart(p.u, p.v, 0, 8.2, 9.4))
    p.paint(hx('f0587a'), heart(p.u, p.v, 0, 8.2, 7.4))
    p.paint(hx('ffc6cf'), ellipse(p.u, p.v, -1.4, 6.9, 1, .8) < 1)
    for s in (-1, 1):
        p.paint(line, np.hypot(p.u - s * 9, p.v - 8.6) < 2.2)
        p.paint(hx('8fd0ff'), np.hypot(p.u - s * 9, p.v - 8.6) < 1.4)
    return p.image()


def face(level, kind):
    D = SIZE[level - 1]
    if level == 9:
        return noah_face(kind)
    if level == 10:
        return lili_face(kind)
    if level == 11:
        return erdi_face(kind)
    y = {1: .04, 2: .06, 3: 0, 4: 0, 5: 0, 6: 0, 7: .03, 8: 0}[level]
    return candy_face(D, kind, y)


def compose(level, kind='calm', angle=0.):
    """A whole sweet, for looking at."""
    from balls import MAKERS
    D = SIZE[level - 1]
    W = int(D * 2)
    out = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    c = W // 2
    R = D / 2
    if level >= 9:
        e, spread, dist, tilt = {9: (noah_ear(), 24, .74, 9), 10: (lili_ear(), 38, .78, 24), 11: (erdi_ear(), 27, .74, 13)}[level]
        for s in (-1, 1):
            im = e if s > 0 else e.transpose(Image.FLIP_LEFT_RIGHT)
            a = np.radians(-90 + s * spread)
            px, py = c + np.cos(a) * R * dist, c + np.sin(a) * R * dist
            pad = Image.new('RGBA', (e.height * 2 + 2,) * 2, (0, 0, 0, 0))
            pad.alpha_composite(im, (pad.width // 2 - e.width // 2, pad.height // 2 - e.height))
            pad = pad.rotate(-s * tilt, Image.BICUBIC)
            out.alpha_composite(pad, (int(px - pad.width / 2), int(py - pad.height / 2)))
    b = MAKERS[level - 1](D)
    out.alpha_composite(b, (c - D // 2, c - D // 2))
    out.alpha_composite(light(D, level >= 9), (c - D // 2, c - D // 2))
    out.alpha_composite(face(level, kind), (c - D // 2, c - D // 2))
    if level == 11:
        k = crown()
        out.alpha_composite(k, (c - k.width // 2, int(c - R - k.height * .62)))
    return out.crop(out.getbbox())


if __name__ == '__main__':
    ims = [compose(l, 'calm') for l in range(1, 12)]
    sheet(ims, 5).save(LOOK + '/composed.png')
    ims = [compose(l, k) for k in ('happy', 'shock', 'squeeze') for l in range(1, 12)]
    sheet(ims, 2, 1500).save(LOOK + '/expr.png')
    from balls import rogue, rainbow
    r1 = rogue(32); r1.alpha_composite(light(32)); r1.alpha_composite(rogue_face('sly'))
    r2 = rogue(32); r2.alpha_composite(light(32)); r2.alpha_composite(rogue_face('panic'))
    w = rainbow(28); w.alpha_composite(light(28)); w.alpha_composite(candy_face(28, 'happy'))
    sheet([r1, r2, w, crown(), noah_ear(), lili_ear(), erdi_ear()], 6).save(LOOK + '/parts.png')
