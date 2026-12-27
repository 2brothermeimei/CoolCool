"""The eleven sweets of 朕的糖果罐, 刁民糖 and 彩虹糖. Bodies only: light, faces
and ears are separate sprites, because the light stays put while a sweet rolls."""
import numpy as np
from lib import *

# diameter of each level, in art pixels (the sim uses the same numbers)
SIZE = [16, 22, 28, 35, 43, 52, 62, 72, 84, 98, 114]


def base(D):
    p = Pic(D)
    p.r = np.hypot(p.u, p.v) / (D / 2)
    p.t = np.arctan2(p.v, p.u)
    p.x, p.y = p.u / (D / 2), p.v / (D / 2)
    return p


def rim(p, deep, line, px=1.15, k=.55, start=.66):
    """Deeper colour towards the edge, then the outline."""
    D = p.w
    p.tint(deep, k * smooth(start, 1, p.r))
    p.tint(line, p.r > 1 - px * 2 / D)
    return p


def star_sugar(D):                                   # 1 星星糖
    p = base(D)
    edge = 1 - .10 * (.5 - .5 * np.cos(p.t * 6 + np.pi / 2 * 6))
    p.paint(hx('ffd766'), p.r <= edge)
    p.tint(hx('fff2b4'), star(p.x, p.y, 0, .03, .74, .52))
    p.tint(hx('f0a63c'), .75 * smooth(.62, 1, p.r / edge) * ~star(p.x, p.y, 0, .03, .74, .52))
    p.tint(hx('a85a44'), p.r > edge - 1.15 * 2 / D)
    return p.image()


def strawberry(D):                                   # 2 草莓軟糖
    p = base(D)
    p.paint(hx('f7627c'), p.r <= 1)
    p.tint(hx('ff8b98'), .8 * smooth(.85, .1, p.r))
    rim(p, hx('d63a63'), hx('97304f'))
    for a, r in [(20, .66), (90, .7), (160, .66), (55, .74), (125, .74), (-14, .74), (194, .74)]:
        a = np.radians(a)
        p.tint(hx('ffe9b8'), ellipse(p.u, p.v, np.cos(a) * r * D / 2, np.sin(a) * r * D / 2, .72, 1.1) < 1)
    # the leaf cap
    cap = np.zeros_like(p.r, bool)
    for a in (-90, -52, -128, -22, -158):
        a = np.radians(a)
        cap |= ellipse(p.x, p.y, np.cos(a) * .7, np.sin(a) * .74, .36, .16, a) < 1
    cap &= p.r <= 1 - 1.0 * 2 / D
    p.tint(hx('6cc3a0'), cap)
    p.tint(hx('a6e6c4'), cap & (p.y < -.74))
    return p.image()


def mint(D):                                         # 3 薄荷糖
    p = base(D)
    p.paint(hx('f6fffb'), p.r <= 1)
    k = (p.t + 1.5 * p.r ** 1.15) / (2 * np.pi) * 7
    f = np.abs((k % 1) - .5) * 2
    p.tint(hx('63cdb4'), smooth(.42, .56, f))
    p.tint(hx('a9ecd8'), smooth(.42, .56, f) * smooth(.5, .1, p.r) * .7)
    rim(p, hx('3ba192'), hx('2f7480'), k=.45, start=.72)
    return p.image()


def orange(D):                                       # 4 蜜柑軟糖
    p = base(D)
    p.paint(hx('ff9a45'), p.r <= 1)
    p.tint(hx('fff0cf'), p.r < .84)
    k = (p.t / (2 * np.pi) * 8 + .5) % 1
    # segments with rounded corners: distance to the spokes in pixels
    spoke = np.sin(np.abs((k - .5)) * 2 * np.pi / 8 * np.where(k > .5, 1, 1)) * p.r * D / 2
    wide = np.abs(((p.t / (2 * np.pi) * 8) % 1) - .5) * 2 * np.pi / 8 * p.r * D / 2
    seg = (np.pi / 8 * p.r * D / 2 - wide > .85) & (p.r < .76) & (p.r > .1)
    p.tint(hx('ffb14f'), seg)
    p.tint(hx('ffd07e'), seg & (p.r < .52))
    p.tint(hx('ff9238'), seg & (p.r > .68))
    p.tint(hx('ea7430'), .7 * smooth(.88, 1, p.r))
    p.tint(hx('ac4a3a'), p.r > 1 - 1.15 * 2 / D)
    return p.image()


def soda(D):                                         # 5 汽水果凍
    p = base(D)
    p.paint(hx('6db4f4'), p.r <= 1)
    p.tint(hx('b7e4ff'), .9 * smooth(.95, .0, p.r))
    rim(p, hx('3f7fdc'), hx('38509f'), k=.75, start=.6)
    for x, y, r in [(-.55, .42, .11), (-.36, .62, .07), (.58, .34, .08), (.42, .62, .12), (.02, .74, .06), (-.7, .1, .06),
                    (.7, -.02, .055), (-.2, -.66, .08), (.26, -.7, .055), (.52, -.44, .07), (-.56, -.42, .055)]:
        d = np.hypot(p.x - x, p.y - y)
        p.tint(hx('e9f8ff'), (d < r) * .85)
        p.tint(hx('8fcbf9'), (d < r - 1.0 * 2 / D) * .85)
    return p.image()


def cookie(D):                                       # 6 巧克力豆餅乾
    p = base(D)
    n = noise(p.r.shape, 22, 5, 2)
    edge = 1 - .035 * (.5 + .5 * np.cos(p.t * 9 + 1)) - .02 * (.5 + .5 * np.cos(p.t * 14))
    p.paint(hx('e6ab6c'), p.r <= edge)
    p.tint(hx('f5cb92'), .9 * smooth(.95, .05, p.r) + n * .5)
    p.tint(hx('d08f52'), np.clip(n * 3 - .35, 0, .6))
    p.tint(hx('c07a44'), .75 * smooth(.76, 1, p.r / edge))
    p.tint(hx('86483a'), p.r > edge - 1.15 * 2 / D)
    rng = np.random.default_rng(3)
    for a, r, s in [(-70, .62, .15), (-118, .66, .13), (-20, .72, .14), (168, .7, .14), (28, .7, .12), (62, .68, .15), (112, .66, .14), (142, .74, .1), (-95, .28, .1), (90, .84, .08), (-152, .72, .1), (-45, .8, .08)]:
        a = np.radians(a)
        cx, cy, rot = np.cos(a) * r, np.sin(a) * r, rng.uniform(0, 3)
        e = ellipse(p.x, p.y, cx, cy, s, s * .82, rot)
        p.tint(hx('5c2f33'), e < 1)
        p.tint(hx('8a4f45'), ellipse(p.x, p.y, cx - .03, cy - .035, s * .55, s * .4, rot) < 1)
    return p.image()


def basketball(D):                                   # 7 諾亞的愛心籃球, after assets/noah_basketball.png
    p = base(D)
    p.paint(hx('f7a0b2'), p.r <= 1)
    p.tint(hx('fcbcc7'), .85 * smooth(.95, .0, p.r))
    n = noise(p.r.shape, 10, 8)
    p.tint(hx('f08fa6'), np.clip(n * 2, 0, .35))
    seam = hx('b4607c')
    w = 1.55 * 2 / D / 1.0
    z = np.sqrt(np.clip(1 - p.r ** 2, 0, 1))
    lines = (np.abs(p.x) < w * .62) & ((p.y < -.8) | (p.y > .5))
    lines |= (np.abs(p.y - .04) < w * .62) & (np.abs(p.x) > .60)
    for side in (-1, 1):
        d = np.hypot(p.x - side * 1.36, p.y - .04) - .77
        lines |= np.abs(d) < w * .62
    d = np.hypot(p.x, p.y - 1.42) - .93
    lines |= (np.abs(d) < w * .62) & (np.abs(p.x) < .74)
    p.tint(seam, lines & (p.r < 1))
    p.tint(hx('ffe9a8'), ((np.hypot(p.x - .5, p.y + .52) < .035) | (np.hypot(p.x + .55, p.y - .5) < .035) | (np.hypot(p.x - .42, p.y - .62) < .03) | (np.hypot(p.x + .46, p.y + .58) < .03)))
    rim(p, hx('dc7090'), hx('9c4a68'), k=.6, start=.7)
    # the golden heart with wings, on the forehead
    hy = -.56 * D / 2
    for side in (-1, 1):
        for i, (dx, dy, rx, ry) in enumerate([(6, -1.5, 4.1, 1.9), (5.3, .7, 3.2, 1.6)]):
            e = ellipse(p.u, p.v, side * dx, hy + dy, rx, ry, side * -.32)
            p.tint(hx('a8623c'), e < 1.3)
        for i, (dx, dy, rx, ry) in enumerate([(6, -1.5, 4.1, 1.9), (5.3, .7, 3.2, 1.6)]):
            e = ellipse(p.u, p.v, side * dx, hy + dy, rx, ry, side * -.32)
            p.tint(hx('ffdf87'), e < 1)
    p.tint(hx('a8623c'), heart(p.u, p.v, 0, hy, 11))
    p.tint(hx('ffc84f'), heart(p.u, p.v, 0, hy, 9))
    p.tint(hx('fff0b0'), ellipse(p.u, p.v, -1.5, hy - 1.2, 1.2, 1.0) < 1)
    return p.image()


def bow(p, cx, cy, s, light='f7a3c4', mid='e3719f', line='8d3f6b'):
    """A satin bow, about 2s wide."""
    body = np.zeros_like(p.u, bool)
    for side in (-1, 1):
        wing = polygon(p.u, p.v, [(cx, cy), (cx + side * s * .95, cy - s * .62), (cx + side * s * 1.02, cy), (cx + side * s * .95, cy + s * .55)])
        tail = polygon(p.u, p.v, [(cx, cy), (cx + side * s * .62, cy + s * .98), (cx + side * s * .3, cy + s * .92), (cx + side * s * .12, cy + s * .6)])
        body |= wing | tail
    knot = np.hypot(p.u - cx, p.v - cy) < s * .28
    return body, knot


def lollipop(D):                                     # 8 彩虹棒棒糖, after the one in 月糖森林
    p = base(D)
    p.paint(hx('f4ecff'), p.r <= 1)
    k = (p.t + 3.6 * p.r) / (2 * np.pi) * 6
    f = k % 3
    c1, c2, c3 = hx('b290f0'), hx('8fc4f8'), hx('f3a6dc')
    band = lambda i: smooth(.0, .08, (f - i)) * smooth(.56, .48, (f - i))
    p.tint(c1, band(0))
    p.tint(c2, band(1))
    p.tint(c3, band(2))
    # the outer ring with blocks
    ring = (p.r > .8)
    blocks = ((p.t / (2 * np.pi) * 12) % 1) < .5
    p.tint(hx('6f4fb0'), (p.r > .775) & (p.r < .82))
    p.tint(hx('c9aef8'), ring & blocks & (p.r > .82))
    p.tint(hx('fbf3ff'), ring & ~blocks & (p.r > .82))
    rim(p, hx('7f62c8'), hx('5b4196'), k=.5, start=.82)
    return p.image()


def rainbow(D):                                      # 彩虹糖: merges with anything
    p = base(D)
    cols = [hx(c) for c in ('ff8fa8', 'ffc27a', 'fff09a', '9be8b4', '9ad2ff', 'c9a6ff')]
    k = ((p.t + 2.2 * p.r) / (2 * np.pi)) % 1 * 6
    c = np.zeros_like(p.rgb)
    for i in range(6):
        d = np.minimum(np.abs(k - i - .5), 6 - np.abs(k - i - .5))
        c += cols[i] * np.clip(1 - np.clip(d - .32, 0, 1) / .36, 0, 1)[..., None] * (d < .68)[..., None]
    total = np.zeros_like(p.r)
    for i in range(6):
        d = np.minimum(np.abs(k - i - .5), 6 - np.abs(k - i - .5))
        total += np.clip(1 - np.clip(d - .32, 0, 1) / .36, 0, 1) * (d < .68)
    p.paint(c / np.maximum(total, 1e-3)[..., None], p.r <= 1)
    p.tint(hx('ffffff'), .75 * smooth(.7, 0, p.r))
    p.tint(hx('8b5cae'), p.r > 1 - 1.15 * 2 / D)
    return p.image()


def rogue(D):                                        # 刁民糖: liquorice in a thief's headscarf
    p = base(D)
    p.paint(hx('6a4f86'), p.r <= 1)
    p.tint(hx('8f74ad'), .7 * smooth(.8, 0, np.hypot(p.x, p.y - .25)))
    rim(p, hx('43305e'), hx('2f2148'), k=.7, start=.6)
    inside = p.r <= 1 - 1.15 * 2 / D
    cloth = inside & (p.y < -.30 + .16 * np.cos(p.x * 1.6))
    p.tint(hx('4fae9d'), cloth)
    p.tint(hx('8fdcc6'), cloth & (p.y < -.72))
    for x, y in [(-.5, -.5), (0, -.72), (.5, -.5), (-.2, -.42), (.24, -.42), (-.72, -.3), (.72, -.3)]:
        d = np.hypot(p.x - x, p.y - y)
        p.tint(hx('f2fff8'), cloth & (np.abs(d - .085) < .038))
    p.tint(hx('2f7a74'), inside & (np.abs(p.y - (-.30 + .16 * np.cos(p.x * 1.6))) < .045))
    return p.image()


# ---- plush: 諾亞, 力力, 二弟 ----------------------------------------------------

def fur(p, seed, strength=1., flow=None, length=2.6, dens=1.0):
    """Short hairs that run down and outwards from the crown. -1..1."""
    from scipy.ndimage import map_coordinates
    D = p.w
    rng = np.random.default_rng(seed)
    n = noise(p.r.shape, S * .85 / dens, seed)
    fx, fy = flow if flow is not None else (p.x * .9, .55 + .3 * p.y + 0 * p.x)
    m = np.hypot(fx, fy) + 1e-6
    fx, fy = fx / m, fy / m
    yy, xx = np.mgrid[0:p.r.shape[0], 0:p.r.shape[1]].astype(float)
    acc = np.zeros_like(p.r)
    steps = 9
    for i in range(steps):
        k = (i / (steps - 1) - .5) * 2 * length * S
        acc += map_coordinates(n, [yy + fy * k, xx + fx * k], order=1, mode='reflect')
    acc /= acc.std() + 1e-6
    return np.clip(acc * .5, -1, 1) * strength


def plush_edge(p, n, depth=.018):
    """A slightly tufted circle."""
    return 1 - depth * (.5 + .5 * np.cos(p.t * n)) - depth * .6 * (.5 + .5 * np.cos(p.t * (n * 1.7) + 1))


def noah(D):                                         # 9
    p = base(D)
    e = plush_edge(p, 26, .012)
    p.paint(hx('f8a9b6'), p.r <= e)
    p.tint(hx('fdc3cb'), .85 * smooth(1.05, .1, np.hypot(p.x, p.y + .25)))
    f = fur(p, 11)
    p.tint(hx('ffd9dd'), np.clip(f - .25, 0, 1) * .8)
    p.tint(hx('ea8b9f'), np.clip(-f - .3, 0, 1) * .75)
    p.tint(hx('e27f97'), .7 * smooth(.74, 1, p.r))
    # tie knot and collar at the bottom
    collar = (np.abs(p.y - (.80 + .10 * (1 - (p.x / .8) ** 2) - .06)) < .035) & (np.abs(p.x) < .62)
    p.tint(hx('c55b7c'), collar)
    # the muzzle
    m = ellipse(p.x, p.y, 0, .25, .33, .27)
    p.tint(hx('fbe6da'), m < 1)
    p.tint(hx('f0c9bf'), (m < 1) * smooth(.72, 1, m) * (p.y > .22) * .9)
    tie = polygon(p.x, p.y, [(-.10, .72), (.10, .72), (.075, .86), (.13, .985), (-.13, .985), (-.075, .86)])
    p.tint(hx('c9577a'), tie)
    p.tint(hx('ee86a0'), tie & (np.abs(p.x + .02) < .055) & (p.y > .74))
    p.tint(hx('9c3f60'), polygon(p.x, p.y, [(-.10, .845), (.10, .845), (.085, .872), (-.085, .872)]))
    p.tint(hx('a54d68'), p.r > e - 1.2 * 2 / D)
    return p.image()


def lili(D):                                         # 10
    p = base(D)
    e = plush_edge(p, 22, .016)
    navy, light, deep = hx('525aa9'), hx('6d75c0'), hx('3f4793')
    p.paint(navy, p.r <= e)
    f = fur(p, 21, length=3)
    p.tint(light, np.clip(f - .2, 0, 1) * .8 + .35 * smooth(1, .1, np.hypot(p.x, p.y + .6)))
    p.tint(deep, np.clip(-f - .3, 0, 1) * .7)
    p.tint(deep, .65 * smooth(.78, 1, p.r))
    cream, shade = hx('f3dbd5'), hx('dfb8ae')
    # the husky mask: brow spots, cheeks, muzzle
    wob = .018 * np.cos(p.t * 34)
    mask = np.zeros_like(p.r, bool)
    for q in (-1, 1):
        mask |= ellipse(p.x, p.y, q * .325, -.14, .27, .30, q * -.32) < 1 + wob
        mask |= ellipse(p.x, p.y, q * .46, .27, .43, .33, q * .10) < 1 + wob
        mask |= polygon(p.x, p.y, [(q * .55, .02), (q * .97, .20), (q * .80, .50), (q * .4, .5)])
    mask |= ellipse(p.x, p.y, 0, .50, .60, .46) < 1 + wob
    notch = polygon(p.x, p.y, [(-.115, -.6), (.115, -.6), (.075, -.12), (.028, .06), (-.028, .06), (-.075, -.12)])
    mask &= ~notch
    mask &= p.r < .945 - .025 * np.cos(p.t * 26)
    p.tint(cream, mask)
    f2 = fur(p, 22, length=2.4)
    p.tint(shade, mask * np.clip(f2 - .35, 0, 1) * .7)
    p.tint(shade, mask * smooth(.70, .95, p.r) * .75 * (p.y > .1))
    p.tint(hx('fbeae5'), mask * (ellipse(p.x, p.y, 0, .36, .30, .22) < 1) * .8)
    p.tint(hx('2b2963'), p.r > e - 1.2 * 2 / D)
    return p.image()


def erdi(D):                                         # 11
    p = base(D)
    e = plush_edge(p, 24, .026)
    p.paint(hx('f9c1cc'), p.r <= e)
    p.tint(hx('fddbe0'), .85 * smooth(1.05, .1, np.hypot(p.x, p.y + .25)))
    f = fur(p, 31, length=3.6, dens=.8, flow=(p.x * 1.1 + .001, .32 + .35 * p.y))
    p.tint(hx('ffeef0'), np.clip(f - .2, 0, 1) * .85)
    p.tint(hx('ee9fb1'), np.clip(-f - .25, 0, 1) * .85)
    p.tint(hx('e68fa6'), .7 * smooth(.74, 1, p.r))
    # two puffs of the muzzle
    puffs = np.minimum(ellipse(p.x, p.y, -.155, .30, .20, .165), ellipse(p.x, p.y, .155, .30, .20, .165))
    p.tint(hx('d98a9c'), puffs < 1.08)
    p.tint(hx('fff5f1'), puffs < 1)
    p.tint(hx('f3d9d6'), (puffs < 1) * (p.y > .37) * .8)
    # the white fur collar
    c = p.y - (.66 + .10 * (1 - (p.x) ** 2) * 1.4)
    scal = .035 * np.abs(np.cos(p.x * 14))
    band = (c > -.07 - scal) & (c < .115 + scal) & (p.r <= e)
    p.tint(hx('c98fa0'), band)
    band2 = (c > -.045 - scal) & (c < .09 + scal) & (p.r <= e)
    p.tint(hx('fff8f4'), band2)
    g = noise(p.r.shape, S * 1.4, 77)
    p.tint(hx('ead9de'), band2 * np.clip(g * 3, 0, .8))
    p.tint(hx('a9536d'), p.r > e - 1.2 * 2 / D)
    p.tint(hx('97304f'), heart(p.u, p.v, 0, .87 * D / 2, 12.4))
    p.tint(hx('ee6b84'), heart(p.u, p.v, 0, .87 * D / 2, 10.4))
    p.tint(hx('ffc0c8'), ellipse(p.u, p.v, -1.8, .87 * D / 2 - 1.6, 1.3, 1.0) < 1)
    return p.image()


MAKERS = [star_sugar, strawberry, mint, orange, soda, cookie, basketball, lollipop, noah, lili, erdi]

if __name__ == '__main__':
    ims = [m(d) for m, d in zip(MAKERS, SIZE)] + [rainbow(28), rogue(32)]
    sheet(ims, 5).save(LOOK + '/balls.png')
