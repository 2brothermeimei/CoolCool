"""Particles, items and the pictures on the skill cards."""
import numpy as np
from lib import *
from balls import *
import parts

R = ROOT
F = R + '/ro-survivors-frontend-2026-12-02'
LN = hx('5a2a52')


def outline_of(im, color='5a2a52', px=1):
    """An outline outside a sprite."""
    from scipy.ndimage import binary_dilation
    pad = Image.new('RGBA', (im.width + px * 2, im.height + px * 2), (0, 0, 0, 0))
    pad.alpha_composite(im, (px, px))
    a = np.array(pad)
    m = a[..., 3] > 100
    st = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool)
    ring = binary_dilation(m, st, iterations=px) & ~m
    c = (hx(color) * 255).astype(np.uint8)
    a[ring] = (*c, 255)
    return Image.fromarray(a, 'RGBA')


def sweet(level, kind=None, D=None):
    D = D or SIZE[level - 1]
    im = MAKERS[level - 1](D)
    im.alpha_composite(parts.light(D, level >= 9))
    if kind and D == SIZE[level - 1]:
        im.alpha_composite(parts.face(level, kind))
    return im


# ---- particles ------------------------------------------------------------------

def glow(n=64):
    p = Pic(n)
    r = np.hypot(p.u, p.v) / (n / 2)
    p.rgb[:] = 1
    p.a = np.clip(1 - r, 0, 1) ** 2.2
    return p.image(hard=False)


def dot(n=10):
    p = Pic(n)
    p.paint(hx('ffffff'), np.hypot(p.u, p.v) < n / 2 - 1)
    return p.image(hard=False)


def spark(n, thin=.16):
    p = Pic(n)
    x, y = np.abs(p.u) / (n / 2), np.abs(p.v) / (n / 2)
    p.paint(hx('ffffff'), (x ** .55 + y ** .55) < 1 - thin * .2)
    return p.image(hard=False)


def star_p(n=11):
    p = Pic(n)
    p.paint(hx('ffffff'), star(p.u, p.v, 0, .4, n / 2 - .4, .52, soft=.2))
    p.tint(hx('ffe1b0'), (p.u + p.v * 1.2 > 1.6))
    return p.image()


def heart_p(n=9):
    p = Pic(n)
    p.paint(hx('ffffff'), heart(p.u, p.v, 0, .1, n - .6))
    p.tint(hx('ffc9d4'), (p.u + p.v * 1.2 > 1.4))
    return p.image()


def petal(n=9, flat=1.):
    """The petal of 次元斬, same outline as in standalone-enma-fx.js."""
    P = [(0, 1), (.5, .55), (.68, -.05), (.5, -.7), (.22, -1), (0, -.68), (-.22, -1), (-.5, -.7), (-.68, -.05), (-.5, .55)]
    p = Pic(n)
    k = n / 2 - .3
    m = polygon(p.u, p.v, [(x * k * flat * 1.15, y * k) for x, y in P])
    p.paint(hx('ffb3d3'), m)
    p.tint(hx('ff8fbf'), m & (p.v > n * .12))
    p.tint(hx('ffe3ef'), m & (p.v < -n * .16))
    return p.image()


def puff(n=16):
    p = Pic(n)
    d = np.minimum.reduce([np.hypot(p.u - x, p.v - y) - r for x, y, r in [(-2.6, 1, 4.2), (2.4, 1.4, 4), (0, -2, 4.6)]])
    p.paint(hx('ffffff'), d < 0)
    p.tint(hx('e6cfe6'), (d < 0) & (p.v > 2.4))
    return p.image()


def ring(n=64, w=.10):
    p = Pic(n)
    r = np.hypot(p.u, p.v) / (n / 2)
    p.rgb[:] = 1
    p.a = np.clip(1 - np.abs(r - (1 - w)) / w, 0, 1) ** 1.3
    return p.image(hard=False)


def sprinkle():
    p = Pic(4, 8)
    p.paint(hx('ffffff'), np.hypot(p.u, np.maximum(np.abs(p.v) - 2.2, 0)) < 1.4)
    return p.image()


def streak():
    """A soft beam, bright in the middle; stretched by the game."""
    p = Pic(8, 16)
    p.rgb[:] = 1
    p.a = np.clip(1 - np.abs(p.v) / 7.4, 0, 1) ** 1.6
    im = p.image(hard=False)
    a = np.array(im)
    a[:, :] = a[:, 3:4]
    return Image.fromarray(a, 'RGBA')


def shadow():
    p = Pic(64, 20)
    p.rgb[:] = hx('1c1a44')
    p.a = np.clip(1 - ellipse(p.u, p.v, 0, 0, 32, 10), 0, 1) ** .8 * .62
    return p.image(hard=False)


def carrot():
    p = Pic(17, 26)
    leaf = np.zeros(p.u.shape, bool)
    for a, l in ((-.55, 7), (0, 8.4), (.55, 7)):
        leaf |= ellipse(p.u, p.v, np.sin(a) * l * .5, -6 - np.cos(a) * l * .5, 2, l * .55, a) < 1
    p.paint(hx('6cc3a0'), leaf)
    p.tint(hx('a6e6c4'), leaf & (p.u < -.6))
    body = polygon(p.u, p.v, [(-6, -4.5), (-4.4, -6.6), (4.4, -6.6), (6, -4.5), (3.4, 5.5), (.6, 12.2), (-.6, 12.2), (-3.4, 5.5)])
    p.paint(hx('ff9a45'), body)
    p.tint(hx('ffc48a'), body & (p.u < -1.6))
    p.tint(hx('e8703a'), body & (p.u > 2.2))
    for y, x0, x1 in ((-2, -6, -1.5), (1.6, .4, 5), (4.6, -4, -.6), (8, -.4, 3)):
        p.tint(hx('d5622f'), body & (np.abs(p.v - y) < .5) & (p.u > x0) & (p.u < x1))
    p.outline(hx('8d3f45'), 1.05)
    return p.image()


def gift():
    p = Pic(30, 31)
    box = (np.abs(p.u) < 11.5) & (p.v > -2) & (p.v < 13.5)
    lid = (np.abs(p.u) < 13.2) & (p.v > -6.6) & (p.v <= -1)
    for m, c, h in ((box, 'ff9fc0', 'ffc6d9'), (lid, 'ffb6cf', 'ffdbe7')):
        p.paint(hx(c), m)
        p.tint(hx(h), m & (p.u < -5))
        p.tint(hx('e8719c'), m & (p.u > 7))
    p.tint(hx('e8719c'), box & (p.v < .3))
    for m in (box, lid):
        p.tint(hx('fff3e2'), m & (np.abs(p.u) < 2.6))
        p.tint(hx('ffd37a'), m & (np.abs(p.u) > 1.7) & (np.abs(p.u) < 2.6))
    b, k = bow(p, 0, -9, 8.4)
    p.paint(hx('fff3e2'), b)
    p.tint(hx('ffd9a0'), b & (p.v > -8))
    p.paint(hx('ffc84f'), k)
    p.outline(hx('8d3f6b'), 1.05)
    p.tint(hx('8d3f6b'), (np.abs(p.v + 1.4) < .5) & (np.abs(p.u) < 13))
    return p.image()


def crystal(w=15, h=18):
    """糖晶, the crystal that grows in 月糖森林."""
    p = Pic(w, h)
    a, b = w / 2 - .6, h / 2 - .6
    pts = [(0, -b), (a, -b * .38), (a * .72, b * .72), (0, b), (-a * .72, b * .72), (-a, -b * .38)]
    m = polygon(p.u, p.v, pts)
    p.paint(hx('c9a2f7'), m)
    p.tint(hx('f1ddff'), polygon(p.u, p.v, [(0, -b), (0, b), (-a * .35, b * .2), (-a, -b * .38)]) & m)
    p.tint(hx('ffffff'), polygon(p.u, p.v, [(0, -b), (-a * .35, -b * .2), (-a, -b * .38)]) & m)
    p.tint(hx('a274e6'), polygon(p.u, p.v, [(a, -b * .38), (a * .72, b * .72), (0, b), (a * .4, -b * .1)]) & m)
    p.outline(hx('64409f'), 1.05)
    return p.image()


def bolt(w=26, h=40):
    p = Pic(w, h)
    k = h / 40
    pts = [(3, -19), (-10, 2), (-1.5, 1), (-6, 19), (10.5, -5), (2, -4), (9, -19)]
    m = polygon(p.u, p.v, [(x * k, y * k) for x, y in pts])
    p.paint(hx('ffd84f'), m)
    p.tint(hx('fff6c4'), polygon(p.u, p.v, [(x * k * .62 - .6, y * k * .8) for x, y in pts]) & m)
    p.outline(hx('b0603f'), 1.1)
    return p.image()


def katana(size=None):
    im = Image.open(R + '/assets-src/enma/katana_art.png').convert('RGBA')
    return im.crop(im.getbbox())


def plate(n, ring='ffb6cf'):
    """A round dish: under the next sweet, and small ones on the ribbon."""
    p = Pic(n)
    r = np.hypot(p.u, p.v)
    p.paint(hx('6d2f5e'), r < n / 2 - .1)
    p.tint(hx('fff4ea'), r < n / 2 - 1.5)
    if n > 24:
        p.tint(hx(ring), (r < n / 2 - 2.6) & (r > n / 2 - 3.9))
        p.tint(hx('ffffff'), r < n / 2 - 6)
    return p.image()


def zzz(n):
    p = Pic(n)
    a = n / 2 - 1
    parts.stroke(p, [(-a * .7, -a * .7), (a * .7, -a * .7), (-a * .7, a * .7), (a * .7, a * .7)], max(1.3, n * .17), hx('ffffff'))
    return p.image(hard=False)


# ---- card pictures, 48 x 48 ----------------------------------------------------------

def rays(p, n=12, c='fff0b8', r0=.0, r1=1.0, alpha=.9):
    a = np.arctan2(p.v, p.u)
    r = np.hypot(p.u, p.v) / 24
    p.paint(hx(c), (((a / (2 * np.pi) * n) % 1) < .5) * (r > r0) * smooth(r1, r1 * .55, r) * alpha)


def arrow_up(p, x, y, s, c='ffe27a', l='a8623c'):
    pts = [(0, -1), (.95, 0), (.42, 0), (.42, .95), (-.42, .95), (-.42, 0), (-.95, 0)]
    big = polygon(p.u, p.v, [(x + a * s, y + b * s) for a, b in pts])
    from scipy.ndimage import binary_dilation
    p.paint(hx(l), binary_dilation(big, iterations=int(S * 1.1)))
    p.paint(hx(c), big)
    p.tint(hx('fff8d2'), big & (p.u < x - s * .1))


def put(im, spr, x, y, rot=0, scale=1, flip=False):
    """Paste a sprite with its centre at x, y."""
    if flip:
        spr = spr.transpose(Image.FLIP_LEFT_RIGHT)
    if scale != 1:
        spr = spr.resize((max(1, round(spr.width * scale)), max(1, round(spr.height * scale))), Image.BOX if scale < 1 else Image.NEAREST)
    if rot:
        n = int(np.hypot(spr.width, spr.height)) + 2
        c = Image.new('RGBA', (n * 4, n * 4), (0, 0, 0, 0))
        b = spr.resize((spr.width * 4, spr.height * 4), Image.NEAREST)
        c.alpha_composite(b, (n * 2 - b.width // 2, n * 2 - b.height // 2))
        c = c.rotate(rot, Image.BICUBIC)
        a = np.array(c).astype(float) / 255
        a = a.reshape(n, 4, n, 4, 4)
        pm = (a[..., :3] * a[..., 3:]).mean((1, 3))
        al = a[..., 3].mean((1, 3))
        rgb = np.divide(pm, al[..., None], out=np.zeros_like(pm), where=al[..., None] > 0)
        spr = Image.fromarray((np.dstack([rgb, (al > .5)]) * 255).astype(np.uint8), 'RGBA')
    im.alpha_composite(spr, (int(round(x - spr.width / 2)), int(round(y - spr.height / 2)))) if x - spr.width / 2 >= 0 and y - spr.height / 2 >= 0 else paste_clip(im, spr, int(round(x - spr.width / 2)), int(round(y - spr.height / 2)))
    return im


def paste_clip(im, spr, x, y):
    big = Image.new('RGBA', (im.width + 2 * spr.width, im.height + 2 * spr.height), (0, 0, 0, 0))
    big.alpha_composite(spr, (x + spr.width, y + spr.height))
    im.alpha_composite(big.crop((spr.width, spr.height, spr.width + im.width, spr.height + im.height)))


def head(level, kind='calm', w=44):
    im = parts.compose(level, kind)
    k = w / im.width
    a = np.array(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS))
    a[..., 3] = np.where(a[..., 3] > 120, 255, 0)
    return Image.fromarray(a, 'RGBA')


def noah_head(face=None):
    return Image.open(F + '/assets/icons/job_noah.png').convert('RGBA')


def cards():
    out = {}

    def new():
        return Pic(48)

    def done(name, p, *sprites):
        im = p.image(hard=False) if isinstance(p, Pic) else p
        for s in sprites:
            put(im, *s)
        out[name] = im

    p = new(); rays(p, 14)
    done('power', p, (noah_head(), 24, 26, 0, .82))
    q = new(); arrow_up(q, 39, 37, 7.5)

    def over(name, q):
        out[name].alpha_composite(q.image(hard=False))
    q = new(); q.u, q.v = q.u + 24, q.v + 24; arrow_up(q, 39, 36, 7.5); over('power', q)

    # 黏黏糖漿: two sweets held together by syrup
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    d = np.minimum(np.hypot(p.u - 13, p.v - 26) - 11.5, np.hypot(p.u - 35, p.v - 26) - 11.5)
    neck = (np.abs(p.v - 26 + 0) < 4 + ((p.u - 24) / 7) ** 2 * 3) & (np.abs(p.u - 24) < 12)
    drip = np.zeros(p.u.shape, bool)
    for x, l in ((8, 13), (15, 17), (24, 9), (31, 18), (39, 12)):
        drip |= (np.abs(p.u - x) < 2.4) & (p.v > 26) & (p.v < 26 + l) | (np.hypot(p.u - x, p.v - 26 - l) < 2.9)
    m = (d < 0) | neck | drip
    p.paint(hx('ffb04a'), m); p.tint(hx('ffe08f'), m & (p.v < 22)); p.tint(hx('ee8a35'), m & (p.v > 36))
    p.outline(hx('a8563a'), 1.1)
    done('syrup', p, (sweet(3, 'happy'), 13, 23, 12, .75), (sweet(2, 'happy'), 35, 23, -12, .9))

    # 連環兔踢: the sole of a rabbit's foot, right in your face
    p = new()
    m = star(p.u, p.v, 0, 0, 23.4, .60, 9, rot=.35)
    p.paint(hx('fff0b8'), m); p.tint(hx('ffd56a'), m & ~star(p.u, p.v, 0, 0, 18, .62, 9, rot=.35)); p.outline(hx('b0603f'), 1.1)
    p.u, p.v = p.u + 24, p.v + 24
    from scipy.ndimage import binary_dilation
    foot = np.minimum.reduce([ellipse(p.u, p.v, 24, 28, 11.5, 12.5), ellipse(p.u, p.v, 24, 20, 12.6, 9.5), ellipse(p.u, p.v, 15.6, 14.6, 4.6, 5.4, .35), ellipse(p.u, p.v, 24, 12, 4.8, 5.6), ellipse(p.u, p.v, 32.4, 14.6, 4.6, 5.4, -.35)]) < 1
    p.paint(hx('a54d68'), binary_dilation(foot, iterations=int(S * 1.15)))
    p.paint(hx('f8a9b6'), foot); p.tint(hx('fdcfd6'), foot & (p.u + p.v * .8 < 38)); p.tint(hx('e4849b'), foot & (p.u * .6 + p.v > 49))
    for x, y, rx, ry, ro in ((16, 14.6, 2.5, 3.1, .35), (24, 12.2, 2.7, 3.2, 0), (32, 14.6, 2.5, 3.1, -.35)):
        p.tint(hx('fff1e6'), ellipse(p.u, p.v, x, y, rx, ry, ro) < 1)
    p.tint(hx('fff1e6'), heart(p.u, p.v, 24, 27, 15.5)); p.tint(hx('f3cfc6'), heart(p.u, p.v, 24, 27, 15.5) & (p.v > 31))
    done('chain', p, (spark(9), 7, 9), (spark(9), 41, 40))

    # 力力的大胃王
    done('belly', new(), (head(10, 'happy', 42), 22, 27), (sweet(1), 41, 8), (sweet(2, 'shock'), 38, 40), (star_p(7), 8, 7))

    # 兔兔震地波: the jar jumps
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    for r in (22, 16.5):
        e = ellipse(p.u, p.v, 24, 38, r, r * .36)
        p.paint(hx('ffb9d6'), (np.abs(e - 1) < 1.3 / r) * (p.v > 34))
    glass = (np.abs(p.u - 24) < 11) & (p.v > 10) & (p.v < 36)
    p.paint(hx('8f7cc8'), glass); p.tint(hx('5a4794'), glass & (np.abs(p.u - 24) < 9) & (p.v < 34)); p.outline(hx('7b4a86'), 1)
    p.paint(hx('8d3f6b'), (np.abs(p.u - 24) < 13.6) & (np.abs(p.v - 9.5) < 3)); p.paint(hx('ffc2da'), (np.abs(p.u - 24) < 12.5) & (np.abs(p.v - 9.5) < 1.9))
    p.paint(hx('8d3f6b'), (np.abs(p.u - 24) < 13) & (np.abs(p.v - 36.5) < 2.9)); p.paint(hx('f27fae'), (np.abs(p.u - 24) < 12) & (np.abs(p.v - 36.5) < 1.8))
    for s_ in (-1, 1):
        for i, x in enumerate((16.5, 20.5)):
            a = np.abs(((p.v - 22) / (8 + i * 3)))
            p.paint(hx('fff0b8'), (np.abs(s_ * (p.u - 24) - x + 2.6 * a * a) < .95) & (a < 1))
    done('quake', p, (sweet(2), 19, 28, 10, .8), (sweet(1), 28.5, 30), (sweet(3), 27, 19, 0, .5), (sweet(1), 18, 18, 0, .7))

    # 雷霆追擊
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    d = np.minimum.reduce([np.hypot(p.u - x, (p.v - y) * 1.15) - r for x, y, r in ((13, 11, 8), (24, 8, 9.5), (35, 11, 8), (24, 13, 9))])
    m = (d < 0) & (p.v < 17.5)
    p.paint(hx('a98be0'), m); p.tint(hx('d9c6ff'), m & (p.v < 8)); p.tint(hx('7d5fc0'), m & (p.v > 14)); p.outline(hx('4d3a86'), 1.1)
    done('bolt', p, (bolt(20, 30), 25, 26), (sweet(2, 'shock'), 24, 40, 0, .8), (spark(9), 10, 33), (spark(9), 39, 30))

    # 月兔靈契: two of a kind, drawn to each other by the moon
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    m = (np.hypot(p.u - 24, p.v - 17) < 14.5) & (np.hypot(p.u - 30, p.v - 13) > 12.5)
    p.paint(hx('ffe9a8'), m); p.tint(hx('fff9de'), m & (p.u < 14)); p.outline(hx('b0813f'), 1.1)
    done('magnet', p, (sweet(3, 'happy'), 11, 36, 14, .8), (sweet(3, 'happy'), 37, 36, -14, .8), (heart_red(11), 24, 34), (spark(7), 31, 12), (spark(9), 36, 20))

    # 星兔共鳴: two of a kind, far apart, come together
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    for (x, y) in ((11, 12), (37, 36)):
        for r, al in ((13.5, .9), (17.5, .5)):
            p.paint(hx('ffc6ee'), (np.abs(np.hypot(p.u - x, p.v - y) - r) < .8) * al)
    t = ((p.u - 11) * 26 + (p.v - 12) * 24) / (26 ** 2 + 24 ** 2)
    n_ = ((p.u - 11) * 24 - (p.v - 12) * 26) / np.hypot(26, 24)
    w = 3.4 + 1.2 * np.cos(t * 12)
    p.paint(hx('ff9be0'), (np.abs(n_) < w) * (t > 0) * (t < 1) * .75); p.paint(hx('fff4fb'), (np.abs(n_) < w * .4) * (t > 0) * (t < 1))
    done('echo', p, (outline_of(sweet(2, 'happy')), 11, 12), (outline_of(sweet(2, 'happy')), 37, 36), (star_p(13), 24, 24), (spark(9), 37, 9), (spark(9), 9, 38))

    # 次元擴張
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    glass = (np.abs(p.u - 18) < 12) & (p.v > 15) & (p.v < 41)
    p.paint(hx('b7a4ea'), glass); p.tint(hx('5a4794'), glass & (np.abs(p.u - 18) < 10) & (p.v < 39)); p.outline(hx('7b4a86'), 1)
    ghost = (np.abs(p.u - 18) < 12) & (p.v > 5) & (p.v < 13)
    p.paint(hx('e6d8ff'), ghost * .35)
    dash_ = ((p.u + p.v) % 4 < 2)
    p.paint(hx('ffffff'), (ghost & ((np.abs(np.abs(p.u - 18) - 11.4) < .7) | (np.abs(p.v - 5.6) < .7)) & dash_))
    p.paint(hx('8d3f6b'), (np.abs(p.u - 18) < 14.6) & (np.abs(p.v - 14.5) < 3)); p.paint(hx('ffc2da'), (np.abs(p.u - 18) < 13.5) & (np.abs(p.v - 14.5) < 1.9))
    p.paint(hx('8d3f6b'), (np.abs(p.u - 18) < 14) & (np.abs(p.v - 41.5) < 2.9)); p.paint(hx('f27fae'), (np.abs(p.u - 18) < 13) & (np.abs(p.v - 41.5) < 1.8))
    arrow_up(p, 38, 22, 9)
    done('expand', p, (sweet(2), 13, 34, 0, .8), (sweet(3), 23, 31, 0, .52), (sweet(1), 21, 23, 0, .8))

    # 哈亞酷: the clock runs
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    r = np.hypot(p.u - 27, p.v - 25)
    p.paint(hx('8d3f6b'), r < 17.5); p.paint(hx('ffb6cf'), r < 16.4); p.paint(hx('fff7ee'), r < 12.8)
    p.paint(hx('ffd9a0'), (r < 12.4) & (np.arctan2(p.u - 27, -(p.v - 25)) > 0) & (np.arctan2(p.u - 27, -(p.v - 25)) < 1.9))
    for a in range(0, 360, 90):
        p.paint(LN, np.hypot(p.u - 27 - np.sin(np.radians(a)) * 10.6, p.v - 25 + np.cos(np.radians(a)) * 10.6) < 1.05)
    parts.stroke(p, [(27, 25), (27, 16.4)], 2, LN); parts.stroke(p, [(27, 25), (33, 28.6)], 2, LN)
    p.paint(hx('e8577c'), r - 0 < 1.9)
    for y, x0, x1 in ((14, 1, 9), (22, 0, 7), (30, 1, 8), (38, 4, 13)):
        p.paint(hx('fff0b8'), (np.abs(p.v - y) < 1) & (p.u > x0) & (p.u < x1))
    done('hayaku', p, (star_p(11), 41, 9))

    # 次元斬: a sweet cut clean through
    whole = np.array(outline_of(sweet(4, None)))
    yy, xx = np.mgrid[0:whole.shape[0], 0:whole.shape[1]]
    side = (xx - whole.shape[1] / 2) * .62 + (yy - whole.shape[0] / 2)
    im = Image.new('RGBA', (48, 48), (0, 0, 0, 0))
    for keep, dx, dy in ((side < 0, -3.5, -5), (side >= 0, 3.5, 5)):
        h = whole.copy(); h[~keep] = 0
        put(im, Image.fromarray(h, 'RGBA'), 24 + dx, 24 + dy)
    p = new()
    c_, s_ = np.cos(-.555), np.sin(-.555)
    t, n_ = p.u * c_ + p.v * s_, -p.u * s_ + p.v * c_
    k = np.clip(1 - (np.abs(t) / 25) ** 2, 0, 1)
    for w, c, al in ((3.6, 'ff5fa8', .55), (2.3, 'ffa3cf', .95), (1.1, 'ffffff', 1)):
        p.paint(hx(c), (np.abs(n_) < w * k) * al)
    p.paint(hx('7ad7ff'), ((np.abs(n_ + 4.6 * k) < .6) & (np.abs(t) < 19)) * .95)
    im.alpha_composite(p.image(hard=False))
    done('blade', im, (petal(9), 41, 29, 30), (petal(9), 9, 40, -50), (petal(7), 37, 42, 80), (spark(9), 43, 8))

    # 決鬥!!
    p = new()
    m = star(p.u, p.v, 0, 0, 23.4, .62, 11, rot=.2)
    p.paint(hx('ffd34f'), m); p.tint(hx('fff1a8'), star(p.u, p.v, 0, 0, 17, .62, 11, rot=.2)); p.outline(hx('b0603f'), 1.1)
    p.u, p.v = p.u + 24, p.v + 24
    fist = np.minimum.reduce([ellipse(p.u, p.v, 24, 25, 11, 10)] + [ellipse(p.u, p.v, 15 + i * 5.7, 17.6 + abs(i - 1.5) * .8, 3.6, 4.6) for i in range(4)] + [ellipse(p.u, p.v, 14.5, 28, 4.8, 3.8, .5)])
    from scipy.ndimage import binary_dilation
    p.paint(hx('141a47'), binary_dilation(fist < 1, iterations=int(S * 1.15)))
    p.paint(hx('f6f0e8'), fist < 1); p.tint(hx('d3cbd3'), (fist < 1) & (p.v > 30))
    for i in range(3):
        p.tint(hx('8a83a8'), (np.abs(p.u - 17.9 - i * 5.7) < .6) & (p.v > 15) & (p.v < 22.5))
    cuff = polygon(p.u, p.v, [(14, 34), (34, 34), (37, 46), (11, 46)])
    p.paint(hx('141a47'), binary_dilation(cuff, iterations=int(S * 1.1))); p.paint(hx('2d3f86'), cuff); p.tint(hx('4d60a8'), cuff & (p.u < 18))
    done('crit', p)

    done('rainbow', new(), (gift(), 21, 31, 0, 1), (outline_of(rainbow(24)), 34, 14), (spark(9), 9, 10), (star_p(9), 43, 33), (spark(7), 44, 5))
    out['rainbow'].alpha_composite(new().image())

    # 胡蘿蔔流星雨
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    for x, y, l in ((14, 20, 22), (33, 14, 18), (30, 38, 22)):
        for w, c, al in ((4.4, 'ffd36a', .45), (2.4, 'fff2bc', .8)):
            t = ((p.u - x) * .55 - (p.v - y) * .835)
            s_ = ((p.u - x) * .835 + (p.v - y) * .55)
            p.paint(hx(c), ((np.abs(s_) < w * np.clip(1 - t / l, 0, 1)) & (t > 0)) * al)
    c = carrot()
    done('carrot', p, (c, 13, 21, -33, 1), (c, 33, 14, -33, .8), (c, 31, 37, -33, .9))

    # 諾亞不喜歡這個
    p = new()
    done('dislike', p, (noah_cross(), 20, 24, 0, .84), (sweet(4, None), 37, 36, 20, .62))
    q = new(); q.u, q.v = q.u + 24, q.v + 24
    for c, w in (('7c2446', 5.2), ('ff5f86', 3)):
        parts.stroke(q, [(30.5, 29.5), (43.5, 42.5)], w, hx(c)); parts.stroke(q, [(43.5, 29.5), (30.5, 42.5)], w, hx(c))
    over('dislike', q)

    # 總有刁民想害朕！
    p = new()
    for r, al in ((23.2, .5), (19, .85)):
        d = np.hypot(p.u, p.v)
        p.paint(hx('ffe27a'), (np.abs(d - r) < 1.1) * al)
    rays(p, 16, 'ffd6e6', .5, 1.02, .8)
    done('revive', p, (head(11, 'squeeze', 36), 24, 24))

    # 精準直覺
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    r = np.hypot(p.u - 24, p.v - 21)
    p.paint(hx('8d3f6b'), polygon(p.u, p.v, [(11, 45), (37, 45), (32, 35), (16, 35)])); p.paint(hx('ffb6cf'), polygon(p.u, p.v, [(13, 44), (35, 44), (31, 36), (17, 36)]))
    p.paint(hx('ffd873'), (np.abs(p.v - 40) < .9) & (np.abs(p.u - 24) < 9.4))
    p.paint(hx('64409f'), r < 17.6); p.paint(hx('b59af0'), r < 16.5); p.tint(hx('ecdfff'), (r < 16.5) * smooth(16, 2, np.hypot(p.u - 20, p.v - 16)))
    p.tint(hx('ffffff'), (np.abs(np.hypot(p.u - 24, p.v - 21) - 13) < 1.2) & (p.u < 18) & (p.v < 18))
    done('foresee', p, (sweet(2, 'calm'), 24, 22), (spark(9), 41, 8), (spark(7), 6, 9))

    # 超新星體質
    p = new()
    rays(p, 8, 'ffe9a8', .2, 1.05, .95)
    p.paint(hx('ffffff'), (np.hypot(p.u, p.v) < 13) * .5)
    done('nova', p, (outline_of(sweet(7, 'happy', None).resize((26, 26), Image.BOX)), 24, 24))
    q = new()
    for w, c in ((2.4, 'a8623c'), (1.35, 'ffd873')):
        e = ellipse(q.u, q.v, 0, 1, 21.5, 7, -.32)
        yy = -q.u * np.sin(-.32) + (q.v - 1) * np.cos(-.32)
        q.paint(hx(c), (np.abs(e - 1) * 9 < w) & ((yy > 0) | (np.hypot(q.u, q.v) > 14)))
    over('nova', q)
    put(out['nova'], star_p(9), 42, 13); put(out['nova'], spark(9), 7, 36)

    # 二弟認可的BRO
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    for s_ in (-1, 1):
        t = polygon(p.u, p.v, [(24 + s_ * 2, 28), (24 + s_ * 13, 28), (24 + s_ * 15, 46), (24 + s_ * 9, 42), (24 + s_ * 4, 46)])
        p.paint(hx('e8719c'), t); p.tint(hx('ffa6c4'), t & (np.abs(p.u - 24 - s_ * 8.5) < 1.6))
    p.outline(hx('8d3f6b'), 1.1)
    m = star(p.u, p.v, 24, 24, 17.5, .88, 14)
    p.paint(hx('a8623c'), star(p.u, p.v, 24, 24, 18.8, .88, 14)); p.paint(hx('ffd04f'), m); p.tint(hx('fff0ad'), m & (p.u + p.v < 40))
    r = np.hypot(p.u - 24, p.v - 24)
    p.paint(hx('c9803a'), r < 13.2); p.paint(hx('fff3e2'), r < 12.2)
    done('royal', p, (head(11, 'calm', 21), 24, 22.5))

    # 星光迅捷
    p = new(); p.u, p.v = p.u + 24, p.v + 24
    for w, c, al in ((9, 'b78cff', .45), (6, 'ffa8d8', .6), (3, 'fff6d2', .95)):
        t = ((p.u - 33) * -.72 + (p.v - 33) * -.69)
        s_ = ((p.u - 33) * .69 - (p.v - 33) * .72)
        p.paint(hx(c), ((np.abs(s_) < w * np.clip(1 - t / 42, 0, 1)) & (t > 0)) * al)
    done('swift', p, (outline_of(sweet(3, 'happy')), 33, 33), (star_p(9), 10, 30), (star_p(9), 30, 9), (spark(7), 41, 14))
    return out


def heart_red(n=11):
    p = Pic(n)
    p.paint(hx('ee5a7c'), heart(p.u, p.v, 0, .1, n - .6))
    p.tint(hx('ff9fb4'), ellipse(p.u, p.v, -n * .17, -n * .14, n * .13, n * .1) < 1)
    p.outline(hx('97304f'), 1)
    return p.image()


def noah_cross():
    """諾亞 with his >< face, from his own frames."""
    import json
    im = np.array(Image.open(F + '/assets/parts/body_noah_m.png'))
    pal = np.array(Image.open(F + '/assets/parts/body_noah_m.pal.png'))[0]
    j = json.load(open(F + '/assets/parts/body_noah_m.json'))
    x, y, w, h = j['frames'][116][:4]
    c = pal[im[y:y + h, x:x + w, 0]].copy()
    c[..., 3] = np.where(im[y:y + h, x:x + w, 3] == 0, 0, c[..., 3])
    return Image.fromarray(c, 'RGBA').crop((0, 0, w, 48))


if __name__ == '__main__':
    c = cards()
    sheet(list(c.values()), 4, 1100, (120, 84, 150)).save(LOOK + '/cards.png')
    print(list(c))
    sheet([glow(), dot(), spark(15), spark(9), star_p(), heart_p(), petal(), petal(9, .5), puff(), ring(), sprinkle(), streak(), shadow(), carrot(), gift(), crystal(), crystal(27, 32), bolt(), zzz(7), zzz(9), zzz(11), heart_red()], 5).save(LOOK + '/fx.png')
