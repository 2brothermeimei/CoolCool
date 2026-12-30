"""Hand-drawn surfaces for the pixel pictures: bricks, rounded roof tiles, curtains, planks, fir tufts.

Everything works on whole pixels. A surface gets, for every pixel, the point it shows (metres) and
returns a change of colour in OKLab: lightness, green-red, blue-yellow. The palette of the owner's
scene stays; the surfaces only add what a pixel artist would draw on top of it.
"""
import numpy as np

SHADE = np.array([-1, .10, -.22]); LIGHT = np.array([1, -.06, .16])      # darker leans violet, lighter leans warm


def tint(d): return np.where((d < 0)[..., None], -d[..., None] * SHADE, d[..., None] * LIGHT)


def rnd(i, j=0, s=0):
    k = np.sin(np.asarray(i, float) * 127.1 + np.asarray(j, float) * 311.7 + s * 74.7) * 43758.5453; return k - np.floor(k)


def bricks(u, v, px, high=.24, wide=.50, seed=1, joint=.050, worn=.55):
    """Soft stone blocks. Some joints are left out, so the wall stays calm."""
    j = np.floor(v / high); q = v - j * high; w = wide * (.86 + .28 * rnd(j, 3, seed)); s = u / w + .5 * (j % 2) + rnd(j, 9, seed) * .3; i = np.floor(s); p = (s - i) * w
    d = np.zeros(u.shape); tone = rnd(i, j, seed); d += np.select([tone < .16, tone < .34, tone > .88], [-.022, -.011, .016], 0)
    full = rnd(i, j, seed + 5) < worn; edge = np.minimum(np.minimum(p, w - p), np.minimum(q, high - q)); corner = (np.minimum(p, w - p) < 3 * px) & (np.minimum(q, high - q) < 3 * px)
    line = (edge < px) | (corner & (edge < 2 * px)); d = np.where(line, -joint * np.where(full, 1, .42), d)
    d = np.where(~line & (high - q < 3 * px) & (p > 3 * px) & (w - p > 4 * px), d + .024 * np.where(full, 1, .35), d)       # lit upper edge
    d = np.where(~line & (q < 3 * px) & full, d - .018, d)
    speck = rnd(np.floor(u / px / 2), np.floor(v / px / 2), seed + 2); return np.where(~line & (speck > .988), d - .022, d)


def tiles(along, down, px, high=.5, wide=.46, seed=1, drop=.36):
    """Rounded roof tiles in overlapping rows. Returns the row every pixel belongs to and its shading."""
    row = np.full(along.shape, -99.); d = np.zeros(along.shape); done = np.zeros(along.shape, bool); r0 = np.floor(down / high)
    for back in (1, 0):                                      # the row above hangs over this one
        r = r0 - back; s = along / wide + .5 * (r % 2) + .25; i = np.floor(s); a = (s - i) * 2 - 1; top = r * high
        end = top + high + drop * high * np.sqrt(np.maximum(0, 1 - np.abs(a) ** 2.4)); on = ~done & (down < end) & (down >= top)
        left = end - down; b = (down - top) / high; t = rnd(i, r, seed); v = np.select([t < .22, t < .40, t > .84], [-.020, -.010, .014], 0)
        v = np.where((left < 9 * px) & (left >= 2 * px), v - .030, v); v = np.where((left < 5 * px) & (left >= 2 * px), v - .022, v)
        shine = (b > .34) & (b < .98) & (np.abs(a + .16) < .52 - .30 * np.abs(b - .66)); v = np.where(shine, v + .020, v)
        v = np.where((np.abs(a + .34) < .13) & (b > .50) & (b < .84), v + .026, v)
        v = np.where(b < .30, v - .030 * (1 - b / .30), v)                                                      # below the row above
        gap = (1 - np.abs(a)) * wide / 2; v = np.where((gap < 1.0 * px) & (b > .22), -.105, v); v = np.where(left < 2 * px, -.150, v)
        row[on] = r[on]; d[on] = v[on]; done |= on
    return row, d


def planks(u, v, px, wide=.115, seed=1):
    i = np.floor(u / wide); p = u - i * wide; d = (rnd(i, 0, seed) - .5) * .030; g = np.sin(v * (9 + 5 * rnd(i, 1, seed)) + 7 * rnd(i, 2, seed) + 2.2 * np.sin(v * 2.1 + i)); grain = np.floor((p / wide + .10 * g) * 5); d = d - .016 * (rnd(grain, i, seed + 3) > .62) * (rnd(np.floor(v / .21 + rnd(grain, i, 4)), grain, i.max() if i.size else 0) > .35)
    d = np.where(p < px * 1.0, -.075, d); return np.where((p >= px) & (p < 2 * px), d + .022, d)


def curtains(a, b, wide, high, px):
    """Window with drapes; a and b run from 0 to 1 across and upwards. Returns shading and where the cloth hangs."""
    warm = .030 * (1 - b) - .034 * b; warm = np.round(warm / .011) * .011
    side = np.minimum(a, 1 - a) * wide; tie = .34; w = np.where(b > tie, .10 + .15 * np.clip((b - tie) / (1 - tie), 0, 1) ** 1.6, .10 + .07 * np.maximum(0, 1 - b / tie) ** .8) * np.minimum(1.6, wide / .55); cloth = side < w
    fold = np.sin(side / (w + 1e-6) * np.pi * 3.2 + 1.2); c = np.where(fold > .25, .012, np.where(fold < -.45, -.050, -.016)); c = np.where(np.abs(side - w) < px * 1.3, -.105, c); c = np.where(cloth & (np.abs(b - tie) * high < 2.2 * px), -.13, c)
    val = (1 - b) * high; hem = .15 + .035 * np.sin(a * wide / .11 * np.pi) ** 2; top = val < hem; c = np.where(top, np.where(np.sin(a * wide / .055 * np.pi) > .5, .004, -.026), c); c = np.where(top & (hem - val < px * 1.4), -.11, c); cloth |= top
    slant = (a * wide + b * high * .62) % .62; warm = np.where(~cloth & (np.abs(slant - .20) < .034) & (b > .16) & (b < .72), warm + .030, warm); warm = np.where(~cloth & (np.abs(slant - .275) < .012) & (b > .16) & (b < .72), warm + .022, warm)
    return np.where(cloth, c, warm), cloth


def clumps(u, v, px, around, high=.30, wide=.50, seed=1):
    """Fir branches as soft three-lobed clumps in overlapping rows, closed around the tree.
    Returns the middle of the clump every pixel belongs to (u, v) and its shading."""
    d = np.zeros(u.shape); cu, cv = u.copy(), v.copy(); done = np.zeros(u.shape, bool); r0 = np.floor(v / high)
    for back in (2, 1, 0):                                   # v runs downwards; upper rows lie on top
        r = r0 - back; n = np.round(around / (wide * (.88 + .24 * rnd(r, 1, seed)))); w = around / n; s = u / w + .5 * (r % 2) + .37 * rnd(r, 2, seed); f = np.floor(s); a = (s - f) * 2 - 1; i = f % n; jig = rnd(i, r, seed); top = (r + .22 * (rnd(i, r, seed + 1) - .5)) * high
        end = top + high * (1.12 + .34 * jig + .46 * np.sqrt(np.maximum(0, 1 - a * a)) + .15 * np.abs(np.cos(1.5 * np.pi * a))); on = ~done & (v < end) & (v >= top)
        left = end - v; b = (v - top) / (end - top + 1e-9); t = np.select([jig < .25, jig > .78], [-.012, .012], 0)
        t = np.where(b < .34, t - .042 * (1 - b / .34), t); body = ((a + .18) / .66) ** 2 + ((b - .62) / .27) ** 2; t = np.where(body < 1, t + .022, t); t = np.where(body < .34, t + .022, t)
        g = rnd(np.floor((u + v * .35 * np.sign(a)) / (3 * px)), np.floor(v / (6 * px)), seed + 9); t = np.where((g > .82) & (b > .34) & (left > 5 * px), t + .026, t); t = np.where((g < .16) & (b > .30) & (left > 5 * px), t - .028, t)
        t = np.where(left < 8 * px, t - .030, t); t = np.where(left < 5 * px, t - .030, t); t = np.where(left < 2 * px, -.130, t); t = np.where(((1 - np.abs(a)) * w / 2 < px) & (b > .3), -.105, t)
        d[on] = t[on]; cu[on] = (((f - .5 * (r % 2) - .37 * rnd(r, 2, seed) + .5) * w))[on]; cv[on] = (top + high * .8)[on]; done |= on
    return cu, cv, d


def snow(u, v, px, seed=1):
    k = rnd(np.floor(u / px / 2), np.floor(v / px / 2), seed); return np.where(k > .990, .05, np.where(k < .012, -.030, 0))


def cookie(u, v, px, wide=.62, high=.39, seed=1):
    j = np.floor(v / high); s = u / wide + .5 * (j % 2); i = np.floor(s); p, q = (s - i) * wide, v - j * high; edge = np.minimum(np.minimum(p, wide - p), np.minimum(q, high - q)); d = (rnd(i, j, seed) - .5) * .036
    d = np.where(edge < 1.0 * px, -.075, d); d = np.where((high - q < 3 * px) & (edge >= px), d + .030, d)
    hole = np.minimum(np.hypot((p / wide - .28) * wide, (q / high - .5) * high), np.hypot((p / wide - .72) * wide, (q / high - .5) * high)); d = np.where(hole < 2.4 * px, d - .070, d)
    k = rnd(np.floor(u / px / 2), np.floor(v / px / 2), seed + 7); return np.where((k > .965) & (edge > 3 * px), d - .020, np.where((k < .03) & (edge > 3 * px), d + .018, d))


def puffs(u, v, px, size=.34, seed=1):
    """Candy floss: soft balls of different size, heaped at random, each with its own light and shade."""
    d = np.full(u.shape, -.040); best = np.full(u.shape, -1.); ci, cj = np.floor(u / size), np.floor(v / size)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = ci + di, cj + dj; x = (i + .5 + .75 * (rnd(i, j, seed) - .5)) * size; y = (j + .5 + .75 * (rnd(i, j, seed + 1) - .5)) * size; r = size * (.56 + .24 * rnd(i, j, seed + 2)); a, b = (u - x) / r, (v - y) / r; q = np.hypot(a, b); order = rnd(i, j, seed + 3); on = (q < 1) & (order > best)
            t = np.select([rnd(i, j, seed + 4) < .3, rnd(i, j, seed + 4) > .75], [-.010, .010], 0); side = -a * .55 - b * .83                                  # up and to the left is light
            t = np.where(side > .34, t + .026, t); t = np.where((side > .60) & (q < .86), t + .022, t); t = np.where(side < -.36, t - .026, t); t = np.where((side < -.62) | ((q > 1 - 1.4 * px / r) & (side < .2)), t - .030, t)
            d = np.where(on, t, d); best = np.where(on, order, best)
    return d
