"""The jar, its lace and ribbon, the cotton-candy cloud 諾亞 sits on."""
import numpy as np
from lib import *

W, WALL, LIP = 236, 8, 6            # inner width, glass, how far the lip stands out
OX = WALL + LIP                     # x of the inner left wall inside the sprites


def rrect(u, v, x0, y0, x1, y1, r):
    """Signed distance to a rounded rectangle."""
    cx, cy, hw, hh = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    dx, dy = np.abs(u - cx) - hw + r, np.abs(v - cy) - hh + r
    return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r


LINE = hx('7b4a86')
GLASS = hx('efe0ff')


def pic(w, h):
    """u, v measured from the top left corner."""
    p = Pic(w, h)
    p.u, p.v = p.u + w / 2, p.v + h / 2
    return p


def soft(p, color, mask):
    """Glass: paints with partial alpha."""
    return p.paint(color, mask)


def walls(p, x):
    """The two glass walls for a region where they run straight."""
    for side in (0, 1):
        d = x if side == 0 else W - x                     # 0 at the inner face, negative inside the glass
        g = (d <= 0) & (d > -WALL)
        soft(p, GLASS, g * .34)
        soft(p, hx('ffffff'), (g & (d < -1.6) & (d > (-3.6 if side == 0 else -2.8))) * (.62 if side == 0 else .34))
        soft(p, hx('ffc6e4'), (g & (d < -5.2) & (d > -6.8)) * .5)
        soft(p, LINE, (d <= -WALL + 1.15) & (d > -WALL))
        soft(p, hx('fff4ff'), ((d <= .0) & (d > -.9)) * .55)


def mid():
    p = pic(W + 2 * OX, 8)
    walls(p, p.u - OX)
    return p.image(hard=False)


TOP_H = 40                           # sprite height; the rim line is at y = 24
RIM = 24


def top():
    """The front of the rim: lip, lace, the start of the walls."""
    p = pic(W + 2 * OX, TOP_H)
    x, y = p.u - OX, p.v - RIM
    q = Pic(W + 2 * OX, TOP_H)
    below = y > 0
    walls(q := pic(W + 2 * OX, TOP_H), x)
    q.a = q.a * below
    p.rgb, p.a = q.rgb, q.a
    # lace that hangs from the lip
    n = 20
    step = W / n
    c = (np.floor(x / step) + .5) * step
    r = np.hypot(x - c, (y + .5) * .98)
    lace = (r < step * .5) & (y > 0) & (x > 0) & (x < W)
    p.paint(hx('a5628c'), (np.hypot(x - c, (y + .5) * .98) < step * .5 + .7) & (y > 0) & (x > -.5) & (x < W + .5))
    p.paint(hx('fff3ea'), lace)
    p.tint(hx('ecc6d6'), lace & (r > step * .5 - 1.3))
    p.tint(hx('c987ab'), np.hypot(x - c, y - 1.6) < 1.05)
    # the lip
    d = rrect(p.u, p.v, .5, RIM - 10, W + 2 * OX - .5, RIM + 1.5, 5.4)
    p.paint(hx('8f4f7d'), d < 0)
    lip = d < -1.1
    t = (p.v - (RIM - 9)) / 9.5
    col = mix(hx('fff0f7'), hx('f3a9c9'), smooth(.1, 1, t))
    p.tint(col, lip)
    p.tint(hx('ffffff'), lip & (t > .16) & (t < .36) & (p.u > 9) & (p.u < 150))
    p.tint(hx('ffffff'), lip & (t > .16) & (t < .36) & (p.u > 156) & (p.u < 168))
    p.tint(hx('d9789f'), lip & (t > .84))
    # little gold beads
    for i in range(12):
        bx = OX + W * (i + .5) / 12
        dd = np.hypot(p.u - bx, p.v - (RIM - 4.1))
        p.tint(hx('a8623c'), dd < 1.9)
        p.tint(hx('ffd873'), dd < 1.25)
    return p.image(hard=False)


def back_top():
    """What is seen of the far side of the rim."""
    p = pic(W + 2 * OX, 24)
    cx, cy = OX + W / 2, 20.
    e = ellipse(p.u, p.v, cx, cy, W / 2 + 11, 13)
    up = p.v < cy + 3
    p.paint(hx('8f4f7d'), (e < 1) & up)
    p.tint(hx('f3b9d6'), (e < 1 - 1.1 / 13) & up)
    p.tint(hx('fff0f8'), (e < .87) & (e > .80) & up)
    p.paint(hx('8f4f7d'), (ellipse(p.u, p.v, cx, cy + .5, W / 2 + 4, 9.6) < 1) & up)
    p.tint(hx('3a2456'), (ellipse(p.u, p.v, cx, cy + 1, W / 2 + 3, 9) < 1) & up)
    return p.image(hard=False)


CORNER = 30
BOT_H = 74                           # sprite height; the floor is at y = CORNER
BOT_X = 12                           # it is wider than the rest by this, each side


def bottom():
    """Rounded corners, thick base, the satin ribbon with lace."""
    w = W + 2 * OX + 2 * BOT_X
    p = pic(w, BOT_H)
    x, y = p.u - OX - BOT_X, p.v - CORNER              # y = 0 is the floor
    inner = rrect(x, y, 0, -200, W, 0, CORNER)
    outer = rrect(x, y, -WALL, -200, W + WALL, 11, CORNER + 5)
    g = (outer < 0) & (inner > 0)
    soft(p, GLASS, g * .36)
    soft(p, hx('ffb9dc'), g * smooth(-4, 11, y) * .5)
    left = x < W / 2
    soft(p, hx('ffffff'), (g & (inner > 1.6) & (inner < 3.6) & left) * .62)
    soft(p, hx('ffffff'), (g & (inner > 1.6) & (inner < 2.8) & ~left) * .34)
    soft(p, hx('ffc6e4'), (g & (inner > 5.2) & (inner < 6.8)) * .5)
    soft(p, LINE, (outer < 0) & (outer > -1.15))
    soft(p, hx('fff4ff'), ((inner > 0) & (inner < .9)) * .55)
    # lace under the ribbon
    ry0, ry1 = 9., 33.
    n = 22
    x0, x1 = -WALL - 4, W + WALL + 4
    step = (x1 - x0) / n
    c = x0 + (np.floor((x - x0) / step) + .5) * step
    for sy, sgn in ((ry1 - .5, 1), (ry0 + .5, -1)):
        r = np.hypot(x - c, (y - sy))
        m = (x > x0) & (x < x1) & ((y - sy) * sgn > -1)
        p.paint(hx('a5628c'), (r < step * .5 + .8) & m)
        p.paint(hx('fff3ea'), (r < step * .5) & m)
        p.tint(hx('ecc6d6'), (r < step * .5) & (r > step * .5 - 1.4) & m)
        p.tint(hx('c987ab'), (np.hypot(x - c, y - sy - sgn * 2.1) < 1.05) & m)
    # ribbon ends, folded behind
    for s in (-1, 1):
        ex = W / 2 + s * (W / 2 + WALL + 1)
        pts = [(ex - s * 6, ry0 + 6), (ex + s * 12, ry0 + 6), (ex + s * 7.5, (ry0 + ry1) / 2 + 5), (ex + s * 12, ry1 + 5), (ex - s * 6, ry1 + 5)]
        m = polygon(x, y, pts)
        p.paint(hx('8d3f6b'), m)
        from scipy.ndimage import binary_erosion
        p.tint(hx('d9648f'), binary_erosion(m, iterations=int(S * 1.1)))
        p.paint(hx('8d3f6b'), polygon(x, y, [(ex - s * 6, ry1), (ex + s * 6, ry1), (ex - s * 6, ry1 + 5)]))
    d = rrect(x, y, x0 + 1, ry0, x1 - 1, ry1, 3)
    p.paint(hx('8d3f6b'), d < 0)
    rib = d < -1.1
    t = (y - ry0) / (ry1 - ry0)
    p.tint(mix(hx('ff9fc4'), hx('e76f9f'), smooth(0, 1, t)), rib)
    p.tint(hx('ffc6dd'), rib & (t > .07) & (t < .14))
    p.tint(hx('fff3ea'), rib & (np.abs(t - .16) < .02) & ((x % 6) < 3.6))      # stitches
    p.tint(hx('fff3ea'), rib & (np.abs(t - .86) < .02) & ((x % 6) < 3.6))
    return p.image(hard=False)


def back_bottom():
    """The inside of the jar where its corners are round; plain white, coloured by the game."""
    p = pic(W, CORNER)
    p.paint(hx('ffffff'), rrect(p.u, p.v, 0, -200, W, CORNER, CORNER) < 0)
    return p.image(hard=False)


def doily():
    """Lace mat and shadow on the grass."""
    w, h = 300, 58
    p = pic(w, h)
    cx, cy, rx, ry = w / 2, h / 2 - 2, w / 2 - 12, h / 2 - 9
    p.paint(hx('20204a'), smooth(1.14, .9, ellipse(p.u, p.v, cx + 2, cy + 5, w / 2 - 4, h / 2 - 5)) * .55)
    # scallops at equal steps along the edge
    t = np.linspace(0, 2 * np.pi, 2000)
    ln = np.concatenate([[0], np.cumsum(np.hypot(np.diff(np.cos(t) * rx), np.diff(np.sin(t) * ry)))])
    at = np.interp(np.linspace(0, ln[-1], 53)[:-1], ln, t)
    for grow, col in ((1, '8f5c94'), (0, 'fbeef2')):
        for k in at:
            p.paint(hx(col), ellipse(p.u, p.v, cx + np.cos(k) * rx, cy + np.sin(k) * ry, 8 + grow, 5 + grow) < 1)
        p.paint(hx(col), ellipse(p.u, p.v, cx, cy, rx + grow, ry + grow) < 1)
    for k in at:
        p.tint(hx('d3a0c4'), ellipse(p.u, p.v, cx + np.cos(k) * (rx + 2), cy + np.sin(k) * (ry + 1.4), 2, 1.2) < 1)
    e = ellipse(p.u, p.v, cx, cy, rx, ry)
    p.tint(hx('e2b9d2'), (e < .95) & (e > .915))
    p.tint(hx('b98ab8'), smooth(1.0, .55, e) * .6)
    return p.image(hard=False)


def cloud():
    """棉花糖雲."""
    p = Pic(84, 40)
    blobs = [(-26, 5, 14), (-12, -2, 15.5), (4, -4, 17), (20, 0, 15), (31, 7, 10), (-35, 9, 6.5), (0, 8, 17), (14, 9, 13), (-16, 9, 13)]
    d = np.full(p.u.shape, 1e9)
    for x, y, r in blobs:
        d = np.minimum(d, np.hypot(p.u - x, (p.v - y) * 1.12) - r)
    body = (d < 0) & (p.v < 15.5 + 1.6 * np.cos(p.u * .45))
    p.paint(hx('f9b3cd'), body)
    # each puff is lit from the top left
    for x, y, r in sorted(blobs, key=lambda b: b[1]):
        m = body & (np.hypot(p.u - x, (p.v - y) * 1.12) < r)
        k = ((p.u - x) * .5 + (p.v - y) * .85) / r
        p.tint(hx('ffd3e2'), m * smooth(.35, -.25, k))
        p.tint(hx('fff1f4'), m * smooth(-.25, -.75, k))
        p.tint(hx('ee94ba'), m * smooth(.35, .95, k) * .8)
    # sugar threads
    f = noise(p.u.shape, S * 1.8, 9, 2)
    p.tint(hx('fff6f7'), body * np.clip(f * 2 - .15, 0, .5))
    p.tint(hx('e58bb3'), body * np.clip(-f * 2 - .25, 0, .4))
    p.tint(hx('d472a3'), body * smooth(8, 16, p.v) * .6)
    p.outline(hx('a54d78'), 1.15)
    return p.image()


if __name__ == '__main__':
    H = 296
    t, m, b, bt = top(), mid(), bottom(), back_top()
    out = Image.new('RGBA', (W + 2 * OX + 2 * BOT_X + 40, 420), (74, 98, 140, 255))
    x0, y0 = 20 + BOT_X, 50                      # sprite left, rim line
    d = doily()
    out.alpha_composite(d, (out.width // 2 - d.width // 2, y0 + H - 2))
    out.alpha_composite(bt, (x0, y0 - 24 - 6))
    inside = Image.new('RGBA', (W, H - CORNER), (44, 28, 78, 180))
    out.alpha_composite(inside, (x0 + OX, y0))
    bb = np.array(back_bottom()).astype(float); bb[..., :3] = (44, 28, 78); bb[..., 3] *= 180 / 255
    out.alpha_composite(Image.fromarray(bb.astype(np.uint8), 'RGBA'), (x0 + OX, y0 + H - CORNER))
    out.alpha_composite(m.resize((m.width, H - CORNER - (TOP_H - RIM))), (x0, y0 + TOP_H - RIM))
    out.alpha_composite(b, (x0 - BOT_X, y0 + H - CORNER))
    out.alpha_composite(t, (x0, y0 - RIM))
    c = cloud()
    out.alpha_composite(c, (140, 0))
    out.resize((out.width * 4, out.height * 4), Image.NEAREST).save(LOOK + '/jar.png')
    print(out.size)
