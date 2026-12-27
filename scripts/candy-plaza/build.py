"""Build the Candy Kingdom plaza (map id prontera_plaza) from scratch.

    python3 scripts/candy-plaza/build.py [output folder]

Ground, heights, collision, models, shadows, water and minimap all come from
this file. x points east, z south, y up; the unit is the map's own (10 = one
ground tile). The game keeps players inside |x|,|z| <= 160 and
|x| + |z| <= 180 and places its NPCs by itself, so the layout is drawn around
those limits. NPCS below only checks that every NPC still stands on free ground.
"""
import json
import math
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import textures as T  # noqa: E402

GAME = T.ROOT / "ro-survivors-frontend-2026-12-02"
DEST = Path(sys.argv[1]) if len(sys.argv) > 1 else GAME / "assets/maps/prontera_plaza"
N = 64                       # ground tiles per side
HALF = N * 5
FIRST, LAST = 9, 55          # tiles with their own picture; the rest is in the edge fog
PX = 56                      # ground texture pixels per tile
WATER = -3.6
TERRACE = 14.0
NPCS = dict(vendor=(475, 584), armory=(362, 720), smith=(652, 408), jeweler=(560, 496), captain=(141, 378),
            chronicle=(-153, 384), petkeeper=(-250, 352), festival=(377, 135), xmas=(517, 150), presets=(-362, 720),
            stylist=(-475, 584), librarian=(-211, 910), tower=(-652, 408), lili=(0, 275), erdi=(280, 45),
            skilltest=(320, 440), event=(259, 257), arrival=(0, 330))
R = np.random.default_rng(20261227)
sin, cos, pi = math.sin, math.cos, math.pi


# ------------------------------------------------------------ mesh helpers ---
TEX, IMG = {}, []


def tex(name, make=None):
    if name not in TEX:
        TEX[name] = len(IMG)
        IMG.append(make())
    return TEX[name]


class Model:
    def __init__(self, name):
        self.name, self.parts = name, {}

    def tri(self, t, p, uv):
        self.parts.setdefault(t, []).append(np.concatenate([np.asarray(p, float).reshape(-1, 3), np.asarray(uv, float).reshape(-1, 2)], 1))

    def quad(self, t, a, b, c, d, u0=0, v0=0, u1=1, v1=1):
        """a top left, b top right, c bottom right, d bottom left."""
        self.tri(t, [a, b, c, a, c, d], [(u0, v0), (u1, v0), (u1, v1), (u0, v0), (u1, v1), (u0, v1)])

    def tiled(self, t, a, b, d, tw, th):
        """Quad repeated in whole tiles, because the renderer clamps textures."""
        a, b, d = (np.asarray(v, float) for v in (a, b, d))
        ex, ey = b - a, d - a
        w, h = np.linalg.norm(ex), np.linalg.norm(ey)
        nx, ny = max(1, round(w / tw)), max(1, math.ceil(h / th - .05))
        for i in range(nx):
            for j in range(ny):
                p = a + ex * i / nx + ey * j / ny
                self.quad(t, p, p + ex / nx, p + ex / nx + ey / ny, p + ey / ny)

    def box(self, t, x0, x1, y0, y1, z0, z1, top=None, tw=None, th=None, sides="fblrt"):
        top = t if top is None else top
        f = (lambda *q: self.tiled(*q, tw, th)) if tw else (lambda k, a, b, d: self.quad(k, a, b, np.add(b, np.subtract(d, a)), d))
        if "f" in sides: f(t, (x0, y1, z1), (x1, y1, z1), (x0, y0, z1))
        if "b" in sides: f(t, (x1, y1, z0), (x0, y1, z0), (x1, y0, z0))
        if "l" in sides: f(t, (x0, y1, z0), (x0, y1, z1), (x0, y0, z0))
        if "r" in sides: f(t, (x1, y1, z1), (x1, y1, z0), (x1, y0, z1))
        if "t" in sides: f(top, (x0, y1, z0), (x1, y1, z0), (x0, y1, z1))

    def lathe(self, t, prof, cx=0, cz=0, n=12, fold=2, vs=None, a0=0, a1=2 * pi):
        """Spin (radius, y) points; u folds back and forth so clamped tiles meet."""
        prof = np.asarray(prof, float)
        vs = np.linspace(0, 1, len(prof)) if vs is None else vs
        k = lambda i: 1 - abs(1 - (i * fold * 2 / n) % 2)
        for i in range(n):
            p, q = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
            ua, ub = k(i), k(i + 1)
            for j in range(len(prof) - 1):
                (r0, y0), (r1, y1) = prof[j], prof[j + 1]
                A, B = (cx + r0 * sin(p), y0, cz + r0 * cos(p)), (cx + r0 * sin(q), y0, cz + r0 * cos(q))
                C, D = (cx + r1 * sin(q), y1, cz + r1 * cos(q)), (cx + r1 * sin(p), y1, cz + r1 * cos(p))
                if r0 > 1e-6: self.tri(t, [A, B, C if r1 > 1e-6 else D], [(ua, vs[j]), (ub, vs[j]), (ub, vs[j + 1])])
                if r1 > 1e-6: self.tri(t, [A, C, D], [(ua, vs[j]), (ub, vs[j + 1]), (ua, vs[j + 1])])

    def disc(self, t, r, y, cx=0, cz=0, n=16):
        for i in range(n):
            p, q = 2 * pi * i / n, 2 * pi * (i + 1) / n
            self.tri(t, [(cx, y, cz), (cx + r * sin(p), y, cz + r * cos(p)), (cx + r * sin(q), y, cz + r * cos(q))],
                     [(.5, .5), (.5 + .5 * sin(p), .5 + .5 * cos(p)), (.5 + .5 * sin(q), .5 + .5 * cos(q))])

    def ball(self, t, c, r, n=10, m=6, fold=2, vfold=1, sy=1.0, sx=1.0, sz=1.0, top=0.0, low=1.0):
        c = np.asarray(c, float)
        tri = lambda x: 1 - abs(1 - x % 2)
        def P(i, j):
            a, b = 2 * pi * i / n, pi * (top + (low - top) * j / m)
            return c + r * np.array([sin(b) * sin(a) * sx, cos(b) * sy, sin(b) * cos(a) * sz])
        for i in range(n):
            for j in range(m):
                u = [tri(k * fold * 2 / n) for k in (i, i + 1)]
                v = [tri(k * vfold / m) for k in (j, j + 1)]
                a, b, d, e = P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)
                if j or top: self.tri(t, [a, b, d], [(u[0], v[0]), (u[1], v[0]), (u[1], v[1])])
                if j < m - 1 or low < 1: self.tri(t, [a, d, e], [(u[0], v[0]), (u[1], v[1]), (u[0], v[1])])

    def tube(self, t, path, r, n=6, per=1.0):
        """Round tube along points, one texture lump per path piece."""
        path = [np.asarray(p, float) for p in path]
        rings = []
        for i, p in enumerate(path):
            d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            s = np.cross(d, (0, 0, 1) if abs(d[2]) < .8 else (0, 1, 0)); s /= np.linalg.norm(s)
            o = np.cross(s, d)
            rr = r[i] if np.ndim(r) else r
            rings.append([p + rr * (cos(2 * pi * k / n) * s + sin(2 * pi * k / n) * o) for k in range(n + 1)])
        for i in range(len(path) - 1):
            for k in range(n):
                self.quad(t, rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k], 1 - abs(1 - 2 * k / n), 0, 1 - abs(1 - 2 * (k + 1) / n), 1)

    def card(self, t, c, w, h, a=0.0, two=False):
        """Upright cut-out picture standing on c."""
        for k in ((0, pi / 2) if two else (0,)):
            s, z = cos(a + k) * w / 2, -sin(a + k) * w / 2
            x, y, q = c
            self.quad(t, (x - s, y + h, q - z), (x + s, y + h, q + z), (x + s, y, q + z), (x - s, y, q - z))


MODELS, PLACED = [], []


def place(m, x=0, z=0, y=None, a=0.0, s=1.0):
    if m not in MODELS:
        MODELS.append(m)
    PLACED.append((m, x, ground(x, z) if y is None else y, z, a, s))


# --------------------------------------------------------------- terrain -----
def river_x(z):
    return -140 - 50 * (min(abs(z), 125) / 92) ** 2


def ground(x, z):
    """Terrain height at one point (not on tile edges of the terrace)."""
    if abs(x) < 60 and z < -120:
        return TERRACE
    if abs(x) < 25 and z < -100:
        return TERRACE * (-100 - z) / 20
    d = abs(x - river_x(z)) / math.hypot(1, 100 * min(abs(z), 125) / 92 ** 2)
    k = min(1, max(0, (19 - d) / 13))
    return -9 * k * k * (3 - 2 * k)


def bridge_y(x):
    t = (x + 140) / 23
    return 6.5 * (1 - t * t) + .3 if abs(t) < 1 else None


def terrain():
    heights = np.zeros((N, N, 4), "<f4")
    for j in range(N):
        for i in range(N):
            x, z = i * 10 - HALF, j * 10 - HALF
            cx, cz = x + 5, z + 5
            for k, (a, b) in enumerate(((0, 0), (10, 0), (0, 10), (10, 10))):
                px, pz = x + a, z + b
                if abs(cx) < 60 and cz < -120: h = TERRACE
                elif abs(cx) < 20 and -120 < cz < -100: h = TERRACE * (-100 - pz) / 20
                else: h = ground(px + (cx - px) * .001, pz + (cz - pz) * .001) if not (cz > -120 and abs(cx) < 60 and pz <= -100) else 0
                heights[j, i, k] = -h
    alt = np.zeros((2 * N, 2 * N, 4), "<f4")
    for j in range(2 * N):
        for i in range(2 * N):
            t = heights[j // 2, i // 2]
            for k, (a, b) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
                u, v = (i % 2 + a) / 2, (j % 2 + b) / 2
                alt[j, i, k] = (t[0] * (1 - u) + t[1] * u) * (1 - v) + (t[2] * (1 - u) + t[3] * u) * v
                x, z = (i + a) * 5 - HALF, (j + b) * 5 - HALF
                if abs((j + .5) * 5 - HALF) < 10 and -165 < (i + .5) * 5 - HALF < -115:
                    alt[j, i, k] = -(bridge_y(x) or 0)
    return heights, alt


# --------------------------------------------------------------- models ------
def stone(): return tex("stone", lambda: T.stone_wall(16, 15, 9))
def lav(): return tex("lav", lambda: T.stone_wall(16, 5, 4, (206, 186, 236)))
def cream(): return tex("cream", lambda: T.soft(T.CREAM))
def woodv(): return tex("wood", lambda: T.wood())
def woodh(): return tex("woodh", lambda: T.wood(vertical=False))
def gold(): return tex("gold", lambda: T.soft((246, 208, 128), 24, 24, .8, 1.5))
def plush(name, c): return tex("plush_" + name, lambda: T.soft(c, 24, 48, .8, 1.25))
def leaf(name): return tex("leaf_" + name, lambda: T.foliage(name))


def puff(m, name, c, r, count=12, sy=.86, low=-.35, size=1.25, shade=0.0):
    """Blossom sprays laid over a small core: bright on top, lilac underneath."""
    core = tex("core_" + name, lambda: T.flat(T.shade(T.BLOOM[name], .84)))
    small = r < 7
    c = np.asarray(c, float)
    m.ball(core, c, r * .8, 6, 4, 1, 1, sy)
    for i in range(count):
        y = 1 - (1 - low) * (i + .3) / count
        a = i * 2.39996 + r
        q = math.sqrt(max(0, 1 - y * y))
        d = np.array([q * sin(a), y, q * cos(a)])
        lit = y + shade
        tone = "hi" if lit > .5 else "mid" if lit > -.08 else "lo"
        t = tex(f"tuft_{name}_{tone}_{int(small)}", lambda: T.tuft(name, tone, small))
        n = d + (0, .35, 0); n /= np.linalg.norm(n)              # lean the sprays towards the sky
        side = np.cross((0, 1, 0), n)
        side = np.array([1.0, 0, 0]) if np.linalg.norm(side) < 1e-3 else side / np.linalg.norm(side)
        up = np.cross(n, side)
        p = c + d * r * (1, sy, 1)
        h = r * size * (.52 + .07 * (i % 3))
        m.quad(t, p - side * h + up * h, p + side * h + up * h, p + side * h - up * h, p - side * h - up * h)


def curved_roof(m, colour, w, y0, y1, z0, z1, seed, over=6):
    """Gable roof along z with slightly flared slopes and rolled ends."""
    slope = [(0, y1), (w * .27, y0 + (y1 - y0) * .44), (w / 2 + over, y0 - 3)]
    pts = []
    for k in np.linspace(0, 1, 6):
        a, b, c = (np.array(p) for p in slope)
        pts.append((1 - k) ** 2 * a + 2 * k * (1 - k) * b + k * k * c)
    length = sum(np.linalg.norm(pts[i + 1] - pts[i]) for i in range(5))
    t = tex(f"roof_{colour}_{round(length)}_{round(z1 - z0)}", lambda: T.shingles(z1 - z0, length, colour, seed))
    under = tex("under", lambda: T.flat((150, 112, 140)))
    run = 0
    for i in range(5):
        step = np.linalg.norm(pts[i + 1] - pts[i])
        v0, v1 = run / length, (run + step) / length
        run += step
        for s in (1, -1):
            (xa, ya), (xb, yb) = pts[i], pts[i + 1]
            m.quad(t, (s * xa, ya, z1), (s * xa, ya, z0), (s * xb, yb, z0), (s * xb, yb, z1), 0, v0, 1, v1)
            if i > 2:
                m.quad(under, (s * xa, ya - 1.6, z1), (s * xa, ya - 1.6, z0), (s * xb, yb - 1.4, z0), (s * xb, yb - 1.4, z1))
    v = tex("verge_" + colour, lambda: T.verge(colour))
    lumps = max(6, round(length / 5.2))
    for z in (z0, z1):
        for s in (1, -1):
            path = []
            for k in np.linspace(0, 1, lumps + 1):
                a, b, c = (np.array(p) for p in slope)
                q = (1 - k) ** 2 * a + 2 * k * (1 - k) * b + k * k * c
                path.append((s * q[0], q[1] - .3, z))
            m.tube(v, path, 2.7, 6)
    m.tube(v, [(0, y1 + .4, z) for z in np.linspace(z0 - 1, z1 + 1, max(4, round((z1 - z0) / 6)))], 2.3, 6)
    return slope


def chimney(m, x, z, y0, y1):
    m.box(stone(), x - 4, x + 4, y0, y1, z - 4, z + 4)
    m.box(cream(), x - 5.4, x + 5.4, y1, y1 + 3.6, z - 5.4, z + 5.4)
    m.lathe(tex("pot", lambda: T.soft((204, 152, 130))), [(0, y1 + 8), (2.6, y1 + 8), (3, y1 + 7), (2.5, y1 + 6.6), (2.7, y1 + 3.5)], x, z, 8)


def star(m, c, r):
    x, y, z = c
    for k in range(10):
        a, b = pi * k / 5, pi * (k + 1) / 5
        ra, rb = (r, r * .5) if k % 2 == 0 else (r * .5, r)
        for s in (1, -1):
            m.tri(gold(), [(x, y, z + s * r * .3), (x + ra * sin(a), y + ra * cos(a), z), (x + rb * sin(b), y + rb * cos(b), z)], [(.5, .1), (.2, .8), (.8, .8)])


def cottage(name, colour, seed, w=58, d=40, h=27, g=31, extra=()):
    m = Model(name)
    front = tex(f"front_{w}_{h}_{g}_{seed % 2}", lambda: T.facade(w, h, g, colour, "front", seed % 2 + 1))
    back = tex(f"back_{w}_{h}_{g}", lambda: T.facade(w, h, g, colour, "back", 3))
    side = tex(f"side_{d}_{h}", lambda: T.side_wall(d, h, 5))
    H = h + g
    for t, z, s in ((front, d / 2, 1), (back, -d / 2, -1)):
        uv = lambda x, y: (.5 + s * x / w, 1 - y / H)
        pent = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (0, H), (-w / 2, h)]
        for i in (1, 2, 3):
            p = [pent[0], pent[i], pent[i + 1]]
            m.tri(t, [(x, y, z) for x, y in p], [uv(x, y) for x, y in p])
    m.quad(side, (-w / 2, h, -d / 2), (-w / 2, h, d / 2), (-w / 2, 0, d / 2), (-w / 2, 0, -d / 2))
    m.quad(side, (w / 2, h, d / 2), (w / 2, h, -d / 2), (w / 2, 0, -d / 2), (w / 2, 0, d / 2))
    curved_roof(m, colour, w, h + 2, H + 3, -d / 2 - 5, d / 2 + 5, seed)
    # steps and the little tiled roof above the door
    for r_, y_ in ((8.4, 1), (6.4, 2)):                    # two rounded cream steps
        m.lathe(tex("tread", lambda: T.stone_wall(16, 3, 16, (246, 230, 238))), [(0, y_), (r_ - .6, y_), (r_, y_ - .5), (r_, 0)], 0, d / 2, 10, 2, a0=-pi / 2, a1=pi / 2)
    hood = tex("hood_" + colour, lambda: T.shingles(24, 11, colour, seed + 7, 5.5, 6))
    v = tex("verge_" + colour, lambda: T.verge(colour))
    if "awning" not in extra:
        arc = [(15.5 * sin(a), 17.5 + 10 * cos(a)) for a in np.linspace(-1.35, 1.35, 7)]
        for i in range(6):
            (xa, ya), (xb, yb) = arc[i], arc[i + 1]
            m.quad(hood, (xa, ya + 1.5, d / 2), (xb, yb + 1.5, d / 2), (xb, yb, d / 2 + 7.5), (xa, ya, d / 2 + 7.5), i / 6, .3, (i + 1) / 6, .92)
        m.tube(v, [(x, y, d / 2 + 7.5) for x, y in arc], 1.7, 6)
    chimney(m, w * .25, -d * .36, h + 6, H + 5)
    # a dormer window on each slope, so the roofs have a face from above
    dw = tex("dormer", T.dormer)
    ds = tex("dormerside", lambda: T.stone_wall(12, 13, 6, (244, 216, 222)))
    dr = tex("dormerroof_" + colour, lambda: T.shingles(23, 12, tuple(min(255, c + 12) for c in T.ROOFS[colour]), seed + 11, 4.6, 5.4))
    for s in (1, -1):
        xf, xb, y0, y1, yr, zc = s * 28, s * 8, h + 6, h + 20, h + 27, 4
        m.quad(dw, (xf, y1, zc + s * 7), (xf, y1, zc - s * 7), (xf, y0, zc - s * 7), (xf, y0, zc + s * 7))
        m.tri(ds, [(xf, y1, zc + 7), (xf, y1, zc - 7), (xf, yr, zc)], [(0, .5), (1, .5), (.5, 0)])
        for q in (1, -1):
            m.quad(ds, (xf, y1, zc + q * 7), (xb, y1, zc + q * 7), (xb, y0, zc + q * 7), (xf, y0, zc + q * 7))
            m.quad(dr, (xf + s * 2.5, yr + 1, zc), (xb - s * 3, yr + 1, zc), (xb - s * 3, y1 - 1.6, zc + q * 9.6), (xf + s * 2.5, y1 - 1.6, zc + q * 9.6))
            m.tube(cream(), [(xf + s * 2.5, yr + 1 - (yr - y1 + 2.6) * k, zc + q * 9.6 * k) for k in np.linspace(0, 1, 5)], 1.35, 5)
    if "awning" in extra:
        t = tex("awning", lambda: T.stripes((244, 164, 214), (255, 242, 248)))
        for x in (-w * .335, w * .335):
            m.quad(t, (x - 9, 24.5, d / 2), (x + 9, 24.5, d / 2), (x + 10, 18.5, d / 2 + 8), (x - 10, 18.5, d / 2 + 8))
    if "star" in extra: star(m, (0, H - 1, d / 2 + 8.5), 6)
    if "bunny" in extra:
        s = tex("sign", lambda: T.banner())
        m.quad(s, (-5.5, H - 3, d / 2 + 8.6), (5.5, H - 3, d / 2 + 8.6), (5.5, H - 20, d / 2 + 8.6), (-5.5, H - 20, d / 2 + 8.6))
    if "wisteria" in extra or "roses" in extra:
        k = tex("hang", T.wisteria)
        for s in (1, -1):
            for i, z in enumerate(np.linspace(-d / 2, d / 2 + 4, 6)):
                puff(m, "purple" if "wisteria" in extra else "pink", (s * (w / 2 + 3), h + 2 + (i % 2) * 1.6, z), 4.6 + (i % 3) * .5, 9, .86, -.3, 1.3)
            if "wisteria" in extra:
                for z in (-10, 8, d / 2 + 5):
                    m.quad(k, (s * (w / 2 + 5.4), h + 1, z + 8), (s * (w / 2 + 5.4), h + 1, z - 8), (s * (w / 2 + 5.4), h - 11, z - 8), (s * (w / 2 + 5.4), h - 11, z + 8))
                x = s * (w / 2 - 6)
                m.quad(k, (x - 8, h + 2, d / 2 + 6.4), (x + 8, h + 2, d / 2 + 6.4), (x + 8, h - 9, d / 2 + 6.4), (x - 8, h - 9, d / 2 + 6.4))
    return m


def tree(colour, k=1.0, seed=0):
    m = Model("tree_" + colour)
    r = np.random.default_rng(seed)
    bark = tex("bark", lambda: T.wood(8, 8, (150, 112, 128)))
    m.tube(bark, [(0, -1, 0), (.6, 8, 0), (-.6, 17, .4), (0, 27, 0)], [4.6 * k, 3.1 * k, 2.6 * k, 2.2 * k], 7)
    for a in (0.6, 2.7, 4.6):
        m.tube(bark, [(0, 14, 0), (6 * sin(a), 21, 6 * cos(a)), (11 * sin(a), 28, 11 * cos(a))], [2, 1.5, 1], 5)
    # a wide cloud of separate sprays: shaded skirt, full middle, bright crown
    for i in range(7):
        a = i * 2 * pi / 7 + r.uniform(-.2, .2)
        puff(m, colour, (15 * k * sin(a), 29 + r.uniform(-1.5, 2), 15 * k * cos(a)), r.uniform(7.6, 9.4) * k, 11, .8, -.6, 1.3, -.25)
    for i in range(5):
        a = i * 2 * pi / 5 + .5 + r.uniform(-.2, .2)
        puff(m, colour, (9.5 * k * sin(a), 38 + r.uniform(-1, 2.4), 9.5 * k * cos(a)), r.uniform(8, 9.4) * k, 11, .82, -.3, 1.3, .05)
    puff(m, colour, (0, 46, 0), 9 * k, 12, .82, -.2, 1.3, .3)
    return m


def bush(colour, big=False):
    m = Model("bush_" + colour)
    if big:
        puff(m, "hedge", (0, 2, 0), 8.6, 12, .7, .05, 1.2)
        for x, y, z, r in ((-5, 6, 3, 4.4), (4.6, 6.6, 3.6, 4.8), (0, 8.2, -2.6, 4.8), (-6.8, 4.6, -3.2, 3.6), (6.8, 4.4, -3, 3.8)):
            puff(m, colour, (x, y, z), r, 7, .86, 0, 1.55)
    else:
        puff(m, "hedge", (0, 1, 0), 4.8, 8, .7, .05, 1.3)
        puff(m, colour, (0, 4.6, 0), 4.6, 9, .86, -.15, 1.45)
    return m


def cypress():
    m = Model("cypress")
    for y, r in ((5, 6.6), (11, 5.8), (17, 4.8), (22, 3.5), (26, 2.2)):
        puff(m, "hedge", (0, y, 0), r, 8, .9, -.3, 1.25)
    for i in range(9):
        y = 4 + i * 2.3; a = i * 2.4; r = 6.6 - y * .17
        puff(m, "pink", (r * sin(a), y, r * cos(a)), 1.1, 5, .9, -.2, 1.7)
    return m


def lamp():
    """Slim rose-wood lamp: curved arm, bunny banner and a posy at the foot."""
    m = Model("lamp")
    w = tex("lampwood", lambda: T.wood(8, 8, (206, 158, 150)))
    g = gold()
    m.lathe(cream(), [(0, 3), (3.4, 3), (4.2, 2), (4.4, 0)], n=10)
    m.lathe(w, [(.95, 37), (1.05, 14), (1.9, 12.6), (1.9, 11.4), (1.3, 10.4), (2, 5), (2.8, 3)], n=8, fold=2)
    for y in (13.2, 30): m.lathe(g, [(1.2, y + .9), (1.9, y), (1.2, y - .9)], n=8, fold=1)
    m.tube(w, [(0, 36, 0), (.2, 40, 0), (2, 43.4, 0), (5, 44.4, 0), (7.8, 43, 0), (8.6, 40.6, 0)], [.95, .9, .85, .8, .75, .6], 6)
    m.tube(w, [(.6, 34, 0), (3.6, 35.4, 0), (5, 38, 0), (3.6, 39.6, 0), (2.7, 38.4, 0)], .5, 5)
    glass = tex("lampglass", lambda: T.soft((232, 238, 254), 24, 24, .96, 1.5))
    x = 8.6
    m.ball(g, (x, 41.4, 0), .8, 6, 4, 1)
    m.lathe(w, [(0, 41), (1, 40.2), (3.7, 37.6), (3.7, 36.9), (2.9, 36.9)], x, 0, 8, 2)
    m.lathe(glass, [(2.8, 36.9), (2.1, 32)], x, 0, 8, 2)
    m.lathe(w, [(2.4, 32.1), (2.3, 31.3), (0, 29.8)], x, 0, 8, 2)
    m.tube(w, [(-7.6, 29, 0), (1, 29, 0)], .55, 5); m.ball(g, (-7.9, 29, 0), .9, 6, 4, 1)
    b = tex("sign", T.banner)
    m.quad(b, (-7.4, 29.2, .1), (-1, 29.2, .1), (-1, 18.8, .1), (-7.4, 18.8, .1))
    t = tex("bow", T.bow)
    for z in (1.6, -1.6): m.quad(t, (-2.3, 15.6, z), (2.3, 15.6, z), (2.3, 8.4, z), (-2.3, 8.4, z))
    for i in range(6): puff(m, ("pink", "purple", "blue")[i % 3], (3 * sin(i * pi / 3), 3.4, 3 * cos(i * pi / 3)), 1.7, 6, .85, .1, 1.6)
    return m


def fence(bows=True):
    """One 12-unit bay: a post with a round cap and two rails to the east."""
    m = Model("fence")
    c = cream()
    m.box(c, -1.6, 1.6, 0, 8.4, -1.6, 1.6, sides="fblr")
    m.ball(c, (0, 9.8, 0), 2.5, 7, 4, 1, 1, .85)
    for y in (2.6, 6):
        m.box(c, 1.6, 10.4, y, y + 1.9, -.6, .6, sides="fbt")
    m.box(c, 5.1, 6.9, .5, 8.6, -.75, .75, sides="fblrt")
    if bows:
        t = tex("bow", T.bow)
        for z in (1.75, -1.75):
            m.quad(t, (-2.4, 8.8, z), (2.4, 8.8, z), (2.4, 1, z), (-2.4, 1, z))
    return m


def post():
    m = Model("post")
    m.box(cream(), -1.6, 1.6, 0, 8.4, -1.6, 1.6, sides="fblr")
    m.ball(cream(), (0, 9.8, 0), 2.5, 7, 4, 1, 1, .85)
    return m


def fountain():
    m = Model("fountain")
    s, w, c = lav(), tex("pool", T.water_top), cream()
    fall = tex("fall", T.water_fall)
    for i in range(16):
        a, b = 2 * pi * i / 16, 2 * pi * (i + 1) / 16
        P = lambda r, y, t: (r * sin(t), y, r * cos(t))
        m.quad(tex("lace", T.lace), P(28.2, 6.8, a), P(28.2, 6.8, b), P(28.8, 0, b), P(28.8, 0, a))
        m.quad(c, P(24.6, 7.6, a), P(24.6, 7.6, b), P(29, 7.6, b), P(29, 7.6, a), 0, 0, 1, .5)
        m.quad(c, P(29, 7.6, a), P(29, 7.6, b), P(29, 5.8, b), P(29, 5.8, a), 0, .5, 1, 1)
        m.quad(c, P(24.6, 7.6, a), P(24.6, 7.6, b), P(24.6, 4, b), P(24.6, 4, a), 0, .4, 1, 1)
        if i % 2 == 0:
            m.ball(c, P(26.8, 9, a), 1.9, 8, 5, 1, 1, .85)
        else:
            puff(m, ("pink", "purple")[i // 2 % 2], P(26.8, 7.9, a), 1.9, 7, .8, .05, 1.5)
    m.disc(w, 24.8, 5.2, n=20)
    fm = tex("foam", T.foam)
    for r_, y_ in ((18.4, 5.5), (11.2, 20.9)):                # froth where the water lands
        m.lathe(fm, [(r_ - 1.6, y_ + .1), (r_ + 1.4, y_ + .1)], n=20, fold=5)
    m.lathe(c, [(3.4, 21), (3, 14), (5.5, 7), (7.4, 4)], n=12)
    m.lathe(c, [(14.6, 21.4), (15, 20.2), (12.4, 17.6), (5, 15.4), (3.4, 14.8)], n=16)
    m.disc(w, 14.2, 20.6, n=16)
    m.lathe(fall, [(14.9, 20.6), (16.4, 17), (17.3, 11), (17.6, 5)], n=16, fold=4)
    m.lathe(c, [(2.6, 33), (2.4, 28), (4, 23), (5, 20)], n=10)
    m.lathe(c, [(8.6, 33.4), (9, 32.4), (7, 30.4), (2.6, 28.8)], n=14)
    m.disc(w, 8.3, 32.7, n=14)
    m.lathe(fall, [(8.9, 32.6), (10, 29.6), (10.5, 25), (10.6, 20.8)], n=14, fold=3)
    # plush bunny with a crown, sitting on the top tier
    p, q = plush("pink", (248, 182, 196)), plush("cream", (253, 236, 228))
    ink = tex("ink", lambda: T.flat((120, 62, 88)))
    y = 33
    m.lathe(c, [(0, y + 2), (5.4, y + 2), (6, y), (6, y - 1)], n=12)
    m.ball(p, (0, y + 7.5, 0), 6, 12, 8, 1, 1, 1.02)
    m.ball(q, (0, y + 7, 2.2), 4.4, 10, 6, 1, 1, 1.02)
    m.ball(p, (0, y + 17.5, .6), 6.6, 14, 9, 1, 1, .88, 1.1)
    m.ball(q, (0, y + 15.8, 5.4), 2.7, 9, 6, 1, 1, .75, 1.3)
    m.ball(q, (0, y + 8, -5.8), 2.6, 8, 5, 1)
    heart = plush("heart", (236, 120, 158))
    m.ball(heart, (-.8, y + 9.4, 5.9), 1.25, 7, 5, 1); m.ball(heart, (.8, y + 9.4, 5.9), 1.25, 7, 5, 1)
    m.lathe(heart, [(1.75, y + 9), (0, y + 6.8)], 0, 5.9, 8)
    for s_ in (1, -1):
        m.ball(p, (s_ * 3.4, y + 27, -.4), 2.3, 9, 8, 1, 1, 2.4, 1, .8)
        m.ball(q, (s_ * 3.4, y + 27, .9), 1.5, 7, 6, 1, 1, 2.5, 1, .6)
        m.ball(p, (s_ * 5, y + 8.5, 3), 2.1, 8, 6, 1, 1, 1.2)
        m.ball(q, (s_ * 3.6, y + 3.2, 4.4), 2.5, 8, 6, 1, 1, .8, 1, 1.3)
        m.box(ink, s_ * 2.7 - 1, s_ * 2.7 + 1, y + 18, y + 18.6, 6.6, 6.9, sides="fblrt")
        m.ball(heart, (s_ * 4.8, y + 15.9, 5), 1, 6, 4, 1, 1, .7)
    m.ball(heart, (0, y + 16.9, 7.9), .6, 6, 4, 1)
    m.lathe(gold(), [(3.3, y + 24.6), (3, y + 22.4)], n=10)
    for i in range(5):
        a = 2 * pi * i / 5
        b = a + pi / 5
        P = lambda t, h: (3.3 * sin(t), h, 3.3 * cos(t))
        m.tri(gold(), [P(a - pi / 5, y + 24.4), P(b, y + 24.4), P(a, y + 27.6)], [(0, 1), (1, 1), (.5, 0)])
        m.ball(heart, P(a, y + 27.8), .6, 6, 4, 1)
    return m


def bench():
    m = Model("bench")
    w = woodh()
    m.box(w, -8, 8, 3.8, 4.8, -2.4, 2.6)
    for y in (6, 8.6): m.box(w, -8, 8, y, y + 1.8, -3, -2.2)
    for x in (-6.6, 6.6): m.box(woodv(), x - .7, x + .7, 0, 10.6, -3.2, -2); m.box(woodv(), x - .7, x + .7, 0, 4, 1.2, 2.4)
    return m


def tea_table():
    m = Model("tea")
    g = tex("gingham", T.gingham)
    m.disc(g, 6.4, 8, n=14)
    m.lathe(tex("cloth", lambda: T.stripes((206, 182, 246), (248, 240, 252), 8, 96, 40)), [(6.4, 8), (7.0, 3.8)], n=14, fold=3)
    m.lathe(woodv(), [(1, 5), (1, 1.2), (3.5, 0)], n=8)
    m.lathe(woodv(), [(.55, 31), (.55, 8)], n=6)
    u = tex("umbrella", lambda: T.stripes((190, 160, 244), (252, 244, 252), 2, 48, 64))
    for i in range(12):
        a, b = 2 * pi * i / 12, 2 * pi * (i + 1) / 12
        u0, u1 = ((0, .48) if i % 2 else (.52, 1))
        prev = (0, 31)
        for k, (r, y) in enumerate(((6.8, 28.6), (11.5, 24.4), (12.4, 22.0))):
            v0, v1 = (0, .4, .8, 1)[k:k + 2]
            P = lambda r_, y_, t: (r_ * sin(t), y_, r_ * cos(t))
            m.quad(u, P(prev[0], prev[1], a), P(prev[0], prev[1], b), P(r, y, b), P(r, y, a), u0, v0, u1, v1)
            prev = (r, y)
    m.ball(plush("lilac", (196, 166, 244)), (0, 31.6, 0), 1.4, 8, 5, 1)
    c, pk = cream(), plush("heart", (236, 120, 158))
    m.ball(c, (-2.0, 9.8, .8), 1.7, 8, 5, 1); m.ball(gold(), (-2.0, 11.7, .8), .55, 6, 4, 1)
    m.lathe(c, [(0, 9.4), (2.1, 9.4), (2.3, 8.8), (.9, 8)], 2.4, 1.6, 8)
    for x, z in ((1.8, 1.3), (3.2, 2.1)): m.ball(plush("pink", (248, 182, 196)), (x, 10.2, z), .95, 6, 4, 1); m.ball(pk, (x, 11.2, z), .45, 5, 4, 1)
    chair = tex("wicker", lambda: T.wood(8, 8, (232, 192, 156)))
    # 3 chairs kept strictly inside radius 14 (center at r=10.0, outer radius 3.4 -> max 13.4)
    for a in (pi / 2, -pi / 2, pi):
        x, z = 10.0 * sin(a), 10.0 * cos(a)
        m.lathe(chair, [(0, 4.4), (3.1, 4.4), (3.3, 3.4), (2.7, 0)], x, z, 10)
        m.ball(g, (x, 4.8, z), 2.8, 8, 4, 2, 1, .4)
        m.lathe(chair, [(3.3, 10.2), (3.5, 6.6), (3.2, 3)], x, z, 8, 2, a0=a - 1.3, a1=a + 1.3)
    return m


def rose_arch(w=19, h=29):
    m = Model("rose_arch")
    for z in (-2.5, 2.5):
        m.tube(woodv(), [(-w, 0, z), (-w, h * .55, z)] + [(-w * cos(a), h * .55 + h * .4 * sin(a), z) for a in np.linspace(.3, pi - .3, 7)] + [(w, h * .55, z), (w, 0, z)], .9, 5)
    pts = [(-w, y) for y in (3, 8, 13)] + [(-w * cos(a), h * .55 + h * .4 * sin(a)) for a in np.linspace(.15, pi - .15, 9)] + [(w, y) for y in (13, 8, 3)]
    for i, (x, y) in enumerate(pts):
        puff(m, "hedge", (x, y, 0), 3.8, 8, 1, -.9, 1.3)
        for k in (-1, 1):
            puff(m, "pink", (x + (i % 3 - 1) * 1.4, y + 1, k * 3), 2.2, 6, .9, -.4, 1.6)
    return m


def tree_island(r=15):
    """Low circular stone curb (radius 15) with hydrangea ring around a central sakura tree."""
    m = Model("tree_island")
    m.lathe(cream(), [(r - 2.0, 2.2), (r - 1.8, 3.8), (r - .2, 3.8), (r, 0)], n=18)
    m.lathe(leaf("hedge"), [(0, 4.4), (r - 1.8, 2.8)], n=18)
    for i in range(10):
        t = 2 * pi * i / 10
        puff(m, ("pink", "purple", "blue")[i % 3], ((r - 5.2) * sin(t), 4.6, (r - 5.2) * cos(t)), 2.7, 6, .85, .1, 1.5)
    return m


def bridge():
    m = Model("bridge")
    s, c = lav(), cream()
    xs = np.linspace(-23, 23, 13)
    Y = [6.5 * (1 - (x / 23) ** 2) + .3 for x in xs]
    deck = tex("deck", lambda: T.stone_wall(8, 20, 12, (196, 176, 230)))
    for i in range(12):
        a, b, ya, yb = xs[i], xs[i + 1], Y[i], Y[i + 1]
        m.quad(deck, (a, ya, -10), (b, yb, -10), (b, yb, 10), (a, ya, 10))
        for z in (-10, 10):
            under = lambda x: max(-8, 3.6 - 14 * (x / 19) ** 2) if abs(x) < 19 else -8
            q = lambda x, y: (abs(((x + 23) / 16) % 2 - 1), (10 - y) / 18)
            za = z + (1.2 if z > 0 else -1.2)
            p = [(a, ya + 5), (b, yb + 5), (b, under(b)), (a, under(a))]
            m.tri(s, [(*p[k], za) for k in (0, 1, 2, 0, 2, 3)], [q(*p[k]) for k in (0, 1, 2, 0, 2, 3)])
            zb = z - (1.2 if z > 0 else -1.2)
            m.quad(s, (a, ya + 5, zb), (b, yb + 5, zb), (b, yb, zb), (a, ya, zb), 0, 0, 1, .4)
            m.quad(c, (a, ya + 5, za), (b, yb + 5, za), (b, yb + 5, zb), (a, ya + 5, zb))
    for x in (-23, 23):
        for z in (-10, 10):
            m.box(c, x - 2.2, x + 2.2, 0, 9, z - 2.2, z + 2.2); m.ball(c, (x, 11, z), 2.8, 9, 6, 1, 1, .85)
    return m


def tower(m, x, z, r, h, colour, cone, windows=True, n=14):
    s = tex(f"tower_{round(r)}", lambda: T.stone_wall(16, 15, 21))
    for y in np.arange(0, h, 15):
        y1 = min(h, y + 15)
        m.lathe(s, [(r, y1), (r, y)], x, z, n, max(2, round(r / 4)), [1 - (y1 - y) / 15, 1])
    m.lathe(cream(), [(r + 1, h + 2.6), (r + 2.4, h + 1.4), (r + 1.6, h - 1.4), (r, h - 3)], x, z, n)
    L = math.hypot(r + 4, cone)
    t = tex(f"cone_{colour}_{round(r)}", lambda: T.shingles(max(14, r * 1.5), L, colour, 31, 5.6, 7))
    prof = [(0, h + cone), ((r + 4) * .3, h + cone * .6), ((r + 4) * .66, h + cone * .24), (r + 4, h)]
    m.lathe(t, prof, x, z, n + 2, 4, [0, .42, .76, 1])
    m.lathe(gold(), [(0, h + cone + 5), (.7, h + cone + 3), (.7, h + cone - 1)], x, z, 6)
    m.ball(gold(), (x, h + cone + 1.5, z), 1.7, 8, 5, 1)
    if windows:
        w = tex("towerwin", T.tower_window)
        for y in np.arange(18, h - 12, 24):
            zz = z + r * cos(pi / n) + .5
            m.quad(w, (x - 4, y + 12, zz), (x + 4, y + 12, zz), (x + 4, y, zz), (x - 4, y, zz))


def castle():
    m = Model("castle")
    s = stone()
    m.box(s, -46, 46, 0, 40, -30, 0, tw=16, th=15, sides="fblrt")
    for x in np.arange(-42, 43, 12):
        m.box(cream(), x - 3.6, x + 3.6, 40, 45, -3.5, 1.2)
    g = tex("gate", T.castle_gate)
    m.box(s, -18, 18, 0, 44, 0, 5, tw=16, th=15, sides="flr")
    m.quad(g, (-13, 34, 5.4), (13, 34, 5.4), (13, 0, 5.4), (-13, 0, 5.4))
    curved = Model("x")
    curved_roof(curved, "pink", 38, 44, 62, -6, 8, 41, 3)
    for t, p in curved.parts.items(): m.parts.setdefault(t, []).extend(p)
    m.tri(s, [(-18, 44, 5), (18, 44, 5), (0, 61, 5)], [(0, 1), (1, 1), (.5, 0)])
    star(m, (0, 52, 6.4), 5)
    b = tex("sign", T.banner)
    for x in (-27, 27): m.quad(b, (x - 5, 34, .6), (x + 5, 34, .6), (x + 5, 18, .6), (x - 5, 18, .6))
    tower(m, -46, 0, 11, 58, "purple", 36)
    tower(m, 46, 0, 11, 58, "purple", 36)
    tower(m, -24, -34, 9, 78, "pink", 32)
    tower(m, 24, -34, 9, 78, "pink", 32)
    tower(m, 0, -44, 13, 96, "purple", 46)
    return m


def terrace():
    m = Model("terrace")
    s, c = stone(), cream()
    h = TERRACE
    cap = tex("cap", lambda: T.stone_wall(12, 2, 14))
    for x0, x1 in ((-60, -20), (20, 60)):
        m.tiled(s, (x0, h, -119.9), (x1, h, -119.9), (x0, 0, -119.9), 16, 15)
        m.box(cap, x0, x1, h, h + 2, -122, -119, tw=12, th=2)
        for x in np.arange(x0 + 2, x1, 6.0):
            m.lathe(c, [(.9, h + 7), (1.5, h + 5), (.8, h + 3.6), (1.2, h + 2)], x, -120.5, 6, 1)
        m.box(cap, x0, x1, h + 7, h + 9, -122, -119, tw=12, th=2)
        for x in (x0, x1):
            m.box(c, x - 2.6, x + 2.6, 0, h + 11, -123, -117.6); m.ball(c, (x, h + 13.4, -120.3), 3.2, 10, 6, 1, 1, .85)
    for sgn in (1, -1):
        x = 60 * sgn
        m.tiled(s, (x, h, -120), (x, h, -260), (x, 0, -120), 16, 15)
        m.box(cap, x - 1.5, x + 1.5, h, h + 7, -260, -122, tw=12, th=7)
    step = tex("step", lambda: T.stone_wall(16, 2, 15, (228, 208, 234)))
    tread = tex("tread", lambda: T.stone_wall(16, 3, 16, (246, 230, 238)))
    n = 8
    for i in range(n):
        z, y = -100 - i * 20 / n, h * (i + 1) / n
        m.tiled(step, (-20, y, z), (20, y, z), (-20, y - h / n - .2, z), 16, 3)
        m.tiled(tread, (-20, y, z - 20 / n), (20, y, z - 20 / n), (-20, y, z), 16, 4)
        rug, rise = tex("rug", lambda: T.carpet(False)), tex("rugrise", lambda: T.carpet(True))
        m.quad(rug, (-9, y + .15, z - 20 / n), (9, y + .15, z - 20 / n), (9, y + .15, z + .2), (-9, y + .15, z + .2))
        m.quad(rise, (-9, y + .15, z + .2), (9, y + .15, z + .2), (9, y - h / n, z + .2), (-9, y - h / n, z + .2))
    for x in (-21.5, 21.5):
        a, b = x - 1.8, x + 1.8
        for q in (a, b): m.quad(s, (q, 6, -98), (q, h + 6, -120), (q, 0, -120), (q, 0, -98))
        m.quad(c, (a, 6, -98), (b, 6, -98), (b, h + 6, -120), (a, h + 6, -120))
        m.box(c, x - 2.8, x + 2.8, 0, 8.5, -100, -94.6); m.ball(c, (x, 11, -97.3), 3.2, 10, 6, 1, 1, .85)
    return m


def flower_bed(a0, a1, r0=40, r1=56):
    m = Model("bed")
    n = 9
    P = lambda r, y, t: (r * sin(t), y, r * cos(t))
    soil = leaf("hedge")
    A = np.linspace(a0, a1, n + 1)
    for i in range(n):
        for r in (r0, r1): m.quad(lav(), P(r, 3, A[i]), P(r, 3, A[i + 1]), P(r, 0, A[i + 1]), P(r, 0, A[i]), 0, 0, .8, .6)
        for k in range(2):
            ra, rb = r0 + (r1 - r0) * k / 2, r0 + (r1 - r0) * (k + 1) / 2
            m.quad(soil, P(ra, 2.4, A[i]), P(ra, 2.4, A[i + 1]), P(rb, 2.4, A[i + 1]), P(rb, 2.4, A[i]))
    for t in (a0, a1): m.quad(lav(), P(r0, 3, t), P(r1, 3, t), P(r1, 0, t), P(r0, 0, t))
    for i, t in enumerate(np.linspace(a0 + .06, a1 - .06, 11)):
        for k, r in enumerate((r0 + 4, r1 - 4)):
            puff(m, ("pink", "purple", "blue")[(i + k) % 3], P(r, 4.2, t), 3.3 + .5 * ((i + k) % 2), 7, .85, .1, 1.5)
    return m


def stepping():
    m = Model("cookie")
    m.disc(tex("cookie", T.cookie), 3.5, .7, n=14)
    m.lathe(tex("cookieside", lambda: T.soft((206, 156, 132), 16, 8, .8, 1.1)), [(3.5, .7), (3.5, 0)], n=14)
    return m


# --------------------------------------------------------------- layout ------
DOOR_PATHS = [
    ((78, -114), (66, -102)),     # NE pink shop -> plaza paving
    ((126, -65), (110, -55)),     # ENE blue tea house -> plaza paving
    ((-78, -114), (-66, -102)),   # NW purple house -> plaza paving
    ((-199, -45), (-188, -12)),   # W-N green house -> west road
    ((132, 71), (114, 57)),       # ESE lilac shop -> plaza paving
    ((84, 130), (68, 110)),       # SE pink shop -> plaza paving
    ((-84, 130), (-68, 110)),     # SW blue house -> plaza paving
    ((-205, 41), (-188, 12)),     # W-S purple house -> west road
]


def _seg_dist(px, pz, x0, z0, x1, z1):
    dx, dz = x1 - x0, z1 - z0
    L2 = dx * dx + dz * dz
    t = np.clip(((px - x0) * dx + (pz - z0) * dz) / L2, 0.0, 1.0)
    return np.hypot(px - (x0 + t * dx), pz - (z0 + t * dz))


def layout():
    blocks = []                                   # ("disc", x, z, r) or ("box", x, z, w, d, angle)
    solid = lambda x, z, r: blocks.append(("disc", x, z, r))
    # Central fountain (ring road 31..57 kept completely clear; north arc flower beds removed)
    place(fountain()); solid(0, 0, 31)
    # Castle forecourt terrace & castle
    place(terrace(), y=0)
    place(castle(), 0, -190, TERRACE)
    blocks.append(("box", 0, -205, 130, 46, 0))
    blocks += [("box", x, -120, 40, 7, 0) for x in (-40, 40)] + [("box", x, -108, 5, 28, 0) for x in (-21.5, 21.5)]
    for i, x in enumerate((-37, -31, -25, 25, 31, 37)):
        place(bush(("pink", "purple", "blue")[i % 3]), x, -185.5, TERRACE, s=1.1)
    # West river arch bridge
    place(bridge(), -140, 0, 0)
    # 8 cottages (positions and orientations preserved)
    homes = [("pink", 2, 98, -134, -45, ("awning",)), ("blue", 3, 150, -80, -58, ("star",)),
             ("purple", 4, -98, -134, 45, ("wisteria",)), ("green", 5, -226, -52, 76, ("roses",)),
             ("lilac", 6, 154, 88, -128, ("bunny",)), ("pink", 7, 101, 152, -142, ("roses",)),
             ("blue", 8, -101, 152, 142, ("star",)), ("purple", 9, -232, 48, 104, ("wisteria",))]
    for i, (c, seed, x, z, a, extra) in enumerate(homes):
        place(cottage(f"cottage_{i}", c, seed, extra=extra), x, z, a=math.radians(a))
        blocks.append(("box", x, z, 62, 46, math.radians(a)))
    # 2 symmetric tree islands at (±64, -64), radius 15: low stone ring + central sakura + hydrangeas
    trees = {c: tree(c, seed=i) for i, c in enumerate(("sakura", "purple", "pink"))}
    island = tree_island(15)
    for x, z, a in ((-64, -64, .6), (64, -64, 3.8)):
        place(island, x, z)
        place(trees["sakura"], x, z, a=a, s=1.05)
        solid(x, z, 15)
    # Outer trees only behind houses and around the map perimeter (inner plaza trees removed)
    for c, x, z, s in (("sakura", 78, -172, 1.25), ("sakura", -78, -172, 1.3),
                       ("purple", 150, -136, 1.3), ("sakura", -150, -136, 1.3),
                       ("sakura", 206, -46, 1.3), ("purple", 202, 44, 1.2),
                       ("sakura", -262, 0, 1.15), ("sakura", 58, 194, 1.1), ("purple", -58, 194, 1.1),
                       ("sakura", 162, 144, 1.3), ("sakura", -154, 142, 1.25), ("pink", 208, -102, 1.3),
                       ("sakura", -222, -106, 1.35), ("pink", -226, 102, 1.3),
                       ("sakura", 118, -190, 1.3), ("pink", -122, -190, 1.35),
                       ("purple", 90, -214, 1.4), ("sakura", -92, -216, 1.3), ("sakura", 214, 96, 1.3)):
        place(trees[c], x, z, a=R.uniform(0, 6), s=s)
        if abs(x) + abs(z) < 190: solid(x, z, 6)
    # 10 paired lamps, arms always facing the road
    l = lamp()
    lamps = [
        (-19, -82, 0.0), (19, -82, pi),                # North pair (facing N-S avenue)
        (-100, -17, -pi / 2), (-100, 17, pi / 2),      # West pair (facing E-W avenue)
        (100, -17, -pi / 2), (100, 17, pi / 2),        # East pair (facing E-W avenue)
        (-24, 92, 0.0), (24, 92, pi),                  # South inner pair (facing N-S avenue)
        (-19, 156, 0.0), (19, 156, pi),                # South outer pair (facing N-S avenue)
    ]
    for x, z, a in lamps:
        place(l, x, z, a=a, s=.7); solid(x, z, 4)
    # 5 benches: 2 behind tree islands facing fountain, 1 facing west river, 2 in castle forecourt facing center
    b = bench()
    benches = [
        (-48, -48, pi / 4),
        (48, -48, -pi / 4),
        (-108, -34, -pi / 2),
        (-48, -150, pi / 2),
        (48, -150, -pi / 2),
    ]
    for x, z, a in benches:
        place(b, x, z, a=a)
        blocks.append(("box", x, z, 16.5, 6.5, a))
    # 2 cypresses in the castle forecourt
    cy = cypress()
    for x, z in ((-44, -134), (44, -134)):
        place(cy, x, z, s=1.02); solid(x, z, 7)
    # 1 outdoor tea set for the blue tea house, strictly within radius 14 and clear of E-W avenue
    place(tea_table(), 128, -33, a=math.radians(-20))
    solid(128, -33, 14)
    # 3 rose arches spanning the south, east and west avenues (pillars outside road surface)
    arch_ = rose_arch(19, 29)
    place(arch_, 0, 176, a=0.0); solid(-19, 176, 5); solid(19, 176, 5)
    place(arch_, 178, 0, a=pi / 2); solid(178, -19, 5); solid(178, 19, 5)
    place(arch_, -170, 0, a=pi / 2); solid(-170, -19, 5); solid(-170, 19, 5)
    # Yard fences enclosing house gardens only, with wide openings at every door path
    f, e = fence(), post()
    bushes = {c: bush(c) for c in ("pink", "purple", "blue")}
    big = {c: bush(c, True) for c in ("pink", "purple", "blue")}
    def run(x0, z0, x1, z1, gaps=()):
        L = math.hypot(x1 - x0, z1 - z0); n = max(1, round(L / 12)); a = math.atan2(-(z1 - z0), x1 - x0)
        for i in range(n):
            t = (i + .5) / n
            if any(abs(t * L - g) < w for g, w in gaps): continue
            x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
            place(f, x, z, a=a, s=L / n / 12); solid(x + (x1 - x0) / n / 2, z + (z1 - z0) / n / 2, 6)
            nx, nz = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
            place(e, x + (x1 - x0) / n, z + (z1 - z0) / n)
            r = math.hypot(nx, nz)
            c = ("pink", "purple", "blue")[i % 3]
            # Hydrangeas neatly lined along the inside (yard side) of each fence bay
            place(big[c] if i % 2 else bushes[c], nx + nx / r * 8.5, nz + nz / r * 8.5, a=R.uniform(0, 6))
    run(62, -128, 150, -44, ((21.2, 14), (89.9, 14)))     # NE yard (pink shop + blue tea house)
    run(-62, -128, -120, -70, ((21.2, 14),))              # NW yard (purple house)
    run(66, 140, 154, 44, ((19.4, 14), (95.6, 14)))       # SE yard (pink shop + lilac shop)
    run(-66, 140, -116, 90, ((19.7, 14),))                # SW yard (blue house)
    # Cookie stepping stones along every house door path (walkable)
    ck = stepping()
    for (x0, z0), (x1, z1) in DOOR_PATHS:
        n = max(3, round(math.hypot(x1 - x0, z1 - z0) / 8.5))
        for k in range(n):
            q = (k + .5) / n
            place(ck, x0 + (x1 - x0) * q, z0 + (z1 - z0) * q)
    # Neat rows of hydrangeas along the river banks (outside bridge, paths, houses and plaza paving)
    names = ("pink", "purple", "blue")
    for idx, z in enumerate(range(-148, 156, 13)):
        if abs(z) < 25: continue
        for s in (-1, 1):
            x = river_x(z) + s * 25.5
            # Keep east bank clear of plaza paving / west bench / NPCs
            if s == 1 and abs(x) + abs(z) < 184 and z > -115 and z < 115: continue
            if any(math.hypot(x - bx, z - bz) < 35 for _, _, bx, bz, *_ in homes): continue
            if any(_seg_dist(x, z, x0, z0, x1, z1) < 13 for (x0, z0), (x1, z1) in DOOR_PATHS): continue
            c = names[(idx + (0 if s > 0 else 1)) % 3]
            place(big[c], x, z, a=R.uniform(0, 6), s=.95); solid(x, z, 7)
    # Neat rows of hydrangeas flanking each house's front wall (clear of doors)
    for idx, (_, _, x, z, a, _) in enumerate(homes):
        t = math.radians(a)
        for j, dx in enumerate((-25, -17, 17, 25)):
            X, Z = x + dx * cos(t) + 23.5 * sin(t), z - dx * sin(t) + 23.5 * cos(t)
            place(bushes[names[(idx + j) % 3]], X, Z, a=R.uniform(0, 6), s=1.0)
    return blocks


def walk_mask(blocks):
    c = (np.arange(2 * N) + .5) * 5 - HALF
    X, Z = np.meshgrid(c, c)
    ok = (np.abs(X) <= 164) & (np.abs(Z) <= 164) & (np.abs(X) + np.abs(Z) <= 184)
    on_bridge = (np.abs(Z) < 10) & (X > -166) & (X < -112)
    d = np.abs(X - np.vectorize(river_x)(Z))
    ok &= (d > 21) | on_bridge
    side = (np.abs(X) > 60) | (Z > -120)
    ok &= ~((np.abs(X) > 18) & (Z < -96) & (Z > -122) & (np.abs(X) < 62) & (Z < -116))
    ok &= ~((np.abs(X) > 56) & (np.abs(X) < 63) & (Z < -116))
    ok &= side | (Z > -166)
    for kind, x, z, *r in blocks:
        if kind == "disc": hit = np.hypot(X - x, Z - z) < r[0]
        else:
            w, h, a = r
            u, v = (X - x) * cos(a) - (Z - z) * sin(a), (X - x) * sin(a) + (Z - z) * cos(a)
            hit = (np.abs(u) < w / 2) & (np.abs(v) < h / 2)
        ok &= ~(hit & ~on_bridge)
    n, lab = cv2.connectedComponents(ok.astype("u1"), connectivity=4)
    home = lab[int((52 + HALF) / 5), int(HALF / 5)]
    assert home, "arrival point is blocked"
    ok = lab == home
    for name, (x, z) in NPCS.items():
        i, j = int((x / 6.4 + HALF) / 5), int((z / 6.4 + HALF) / 5)
        assert ok[j, i], f"{name} is blocked"
    return ok


# --------------------------------------------------------------- ground ------
def paint_ground():
    n = (LAST - FIRST) * PX
    c = (np.arange(n) + .5) * 10 / PX + FIRST * 10 - HALF
    X, Z = np.meshgrid(c, c)
    noise = lambda s, k: cv2.resize(np.random.default_rng(s).random((k, k)).astype("f4"), (n, n), interpolation=cv2.INTER_CUBIC)
    # lawn: two quiet greens; blades, clover and flowers are drawn on top later
    a = np.clip(noise(1, 9) * .7 + noise(2, 26) * .3, 0, 1)[..., None]
    grid = ((np.arange(n)[:, None] // 3 + np.arange(n)[None] // 3) % 2)[..., None]
    step = np.where(a + grid * .035 > .5, 1.0, 0.0)
    out = np.array([150, 178, 148]) * (1 - step) + np.array([160, 187, 156]) * step
    rnd = np.random.default_rng(4)
    ang, rad = np.arctan2(X, Z), np.hypot(X, Z)
    W = (noise(7, 40) - .5) * 4
    rx = np.vectorize(river_x)(Z)
    D = np.abs(X - rx) / np.hypot(1, 100 * np.minimum(np.abs(Z), 125) / 92 ** 2)
    # Octagonal purple plaza paving + castle forecourt
    octa = np.maximum.reduce([
        (np.abs(X) + np.abs(Z) - 182) * .7071,
        np.abs(Z) - 162,
        X - 150,
        -X - 118,
        np.where(np.abs(X) > 24, -Z - 116, -200),
    ])
    forecourt = np.maximum(np.abs(X) - 58, np.maximum(-192 - Z, Z + 118))
    pave = np.minimum(octa, forecourt)
    pave = np.where((D < 25) & (np.abs(Z) > 12), np.maximum(pave, 25 - D), pave)
    # Planned roads (completely clear): N-S |x|<=13 (z>=-166), E-W |z|<=12, fountain ring 31<=r<=57
    ns_road = np.maximum(np.abs(X) - 13, np.maximum(-192 - Z, Z - 228))
    ew_road = np.maximum(np.abs(Z) - 12, np.abs(X) - 228)
    ring_road = np.abs(rad - 44) - 13
    road = np.minimum(np.minimum(ns_road, ew_road), ring_road)
    # Door paths (width 6) from each cottage door to plaza paving / west road
    door_path = np.full_like(X, 99.0)
    for (x0, z0), (x1, z1) in DOOR_PATHS:
        door_path = np.minimum(door_path, _seg_dist(X, Z, x0, z0, x1, z1) - 3.0)
    # Plaza: small rounded stones in lavender, periwinkle and rose-lilac
    def stones(dx, dz, jx, jz):
        return np.array([(x + rnd.uniform(-jx, jx), z + rnd.uniform(-jz, jz)) for j, z in enumerate(np.arange(-232, 232, dz)) for x in np.arange(-232, 232, dx) + (j % 2) * dx / 2])
    pts = stones(6.2, 4.5, .9, .5)
    mix = np.array([(204, 184, 236), (212, 190, 236), (196, 184, 238), (218, 192, 232), (202, 178, 230)])
    plaza = T.cobble(X, Z, pts, mix[rnd.integers(0, 5, len(pts))], 5)
    # Avenues: warm cream blocks with a few blush ones
    pts = stones(5.2, 3.7, .35, .2)
    warm = np.array([(248, 230, 230), (244, 224, 230), (250, 234, 226), (242, 216, 228)])
    avenue = T.cobble(X, Z, pts, warm[rnd.choice(4, len(pts), p=(.4, .28, .22, .1))], 8, .36, .86)
    # Fountain ring: stones follow the circle, with a rose band and a lilac band
    ring, tone = [], []
    bands = [(250, 234, 230), (244, 190, 214), (250, 234, 230), (246, 226, 232), (212, 194, 240), (250, 234, 230), (244, 190, 214)]
    for i, r in enumerate(np.arange(31.5, 58, 4.0)):
        c_ = round(2 * pi * r / 5.6)
        for j in range(c_):
            t = 2 * pi * (j + .5 * (i % 2)) / c_
            ring.append((r * sin(t), r * cos(t))); tone.append(bands[min(i, 6)])
    circle = T.cobble(X, Z, np.array(ring), np.array(tone), 6, .36, .86)
    # Each quarter of the plaza gets an inlaid border and its own rosette
    inside = np.maximum(pave, -road)
    out = np.where((door_path < 0)[..., None], avenue, out)
    out = np.where((pave < 0)[..., None], plaza, out)
    def band(m, colour):
        nonlocal out
        out = np.where(m[..., None], out * .25 + np.array(colour, float) * .75, out)
    paved = (pave < 0) & (road > 0)
    band(paved & (np.abs(inside + 7.2) < 1.5), (238, 200, 226))
    band(paved & (np.abs(np.abs(inside + 7.2) - 1.7) < .3), (176, 146, 206))
    for cx, cz, r0 in ((-68, 62, 17), (68, 62, 17), (-64, -64, 21), (64, -64, 21)):
        dx, dz = X - cx, Z - cz
        q, t = np.hypot(dx, dz), np.arctan2(dx, -dz)
        petal = r0 * (.62 + .3 * np.abs(np.cos(t * 2.5)) ** .8 - .1 * (np.abs(np.cos(t * 2.5)) > .985))
        band(paved & (q < r0 + 3), (222, 204, 242))
        band(paved & (np.abs(q - r0 - 3) < 1.1), (252, 236, 240))
        band(paved & (np.abs(np.abs(q - r0 - 3) - 1.3) < .3), (176, 146, 206))
        if r0 < 20:                                              # sakura mosaic in the open southern squares
            band(paved & (q < petal + .7), (196, 128, 172))
            band(paved & (q < petal), (248, 196, 222))
            band(paved & (q < petal * .72), (254, 218, 234))
            band(paved & (q < petal) & (np.abs(np.sin(t * 2.5)) > .996) & (q > 5), (222, 150, 190))
            band(paved & (q < 4.2), (222, 160, 120)); band(paved & (q < 3.6), (255, 226, 160))
    out = np.where((road < 0)[..., None], avenue, out)
    out = np.where((ring_road < 0)[..., None] | (rad < 32)[..., None], circle, out)
    # Continuous curbs: outer plaza edge + unified road curb (breaks automatically at ring/avenue junctions)
    def curb(dist, w, colour, seg, mask=True):
        nonlocal out
        m = (np.abs(dist) < w) & (D > 21) & mask
        along = np.where((rad < 62) & (rad > 28), ang * 57, (X - Z) * .7 + (X + Z) * .7)
        joint = (along % seg) < .5
        col = np.where(joint[..., None], np.array(T.shade(colour, .8)), np.where((dist < -w * .2)[..., None], np.array(T.shade(colour, 1.18)), np.array(colour)))
        col = np.where((np.abs(dist) > w - .45)[..., None], np.array(T.shade(colour, .74)), col)
        out = np.where(m[..., None], col, out)
    curb(np.where(pave < 40, pave, 99), 1.6, (246, 230, 238), 7, mask=(road > 1.2) & (door_path > 1.0))
    on_stairs = (np.abs(X) < 22) & (Z < -98) & (Z > -122)
    curb(np.where(np.abs(road) < 8, road, 99), 1.25, (236, 190, 218), 6, mask=(rad > 32.5) & ~on_stairs)
    # sandy river banks
    bank = np.clip((23 - D) / 9, 0, 1)
    under = np.array([198, 184, 214]) * (1 - bank[..., None] * .35) + np.array([110, 150, 214]) * bank[..., None] * .35
    out = np.where((D < 23 + W * .4)[..., None], under + (np.sin(X * 1.7 + noise(12, 60) * 9) * .8)[..., None], out)
    im = Image.fromarray(np.clip(out, 0, 255).astype("u1"))
    d = ImageDraw.Draw(im)
    P = lambda x, z: ((x + HALF - FIRST * 10) * PX / 10, (z + HALF - FIRST * 10) * PX / 10)
    # heart mosaic on the south avenue at (0, 104) (ground pattern, walkable)
    cx, cy = P(0, 104)
    for s, c in ((92, (206, 132, 176)), (88, (252, 236, 240)), (74, (206, 128, 170)), (71, (244, 178, 208)), (44, (250, 206, 224))):
        T.heart(d, cx, cy, s, c)
    tile = np.asarray(im).copy()
    jx, jy = np.meshgrid(np.arange(-96, 96), np.arange(-90, 100))
    for u, v in zip(jx.ravel(), jy.ravel()):
        x, y = int(cx) + u, int(cy) + v
        if tuple(tile[y, x]) in ((244, 178, 208), (250, 206, 224)) and (u % 17 == 0 or (v + (u // 17 % 2) * 8) % 16 == 0):
            tile[y, x] = (228, 158, 194)
    im = Image.fromarray(tile); d = ImageDraw.Draw(im)
    # meadow: little grass blades, clover and daisies on the lawns only
    keep = (np.minimum(np.minimum(pave, road), door_path) > 2) & (D > 26)
    for i in range(9000):
        u, v = rnd.integers(6, n - 6, 2)
        if not keep[v, u]: continue
        dark = rnd.random() < .5
        c = (130, 160, 132) if dark else (182, 206, 172)
        d.line([u, v, u - 2, v - 5], fill=c); d.line([u + 1, v, u + 1, v - 7], fill=c); d.line([u + 2, v, u + 5, v - 4], fill=c)
    # scattered blossoms, five petals and a warm centre
    for _ in range(520):
        x, z = rnd.uniform(-215, 215, 2)
        r_ = abs(x - river_x(z))
        if r_ < 24 or math.hypot(x, z) < 31: continue
        px, pz = P(x, z); on = abs(x) + abs(z) < 180
        c = [(255, 224, 238), (250, 200, 226), (255, 244, 248)][rnd.integers(3)]
        q = 2 if on else 3
        if on and rnd.random() < .4: continue
        for t in range(5):
            u, v = px + 1.35 * q * sin(t * 1.257), pz - 1.35 * q * cos(t * 1.257)
            d.ellipse([u - q - 1, v - q - 1, u + q + 1, v + q + 1], fill=T.shade(c, .72))
        for t in range(5):
            u, v = px + 1.35 * q * sin(t * 1.257), pz - 1.35 * q * cos(t * 1.257)
            d.ellipse([u - q + .4, v - q + .4, u + q - .4, v + q - .4], fill=c)
        d.rectangle([px - 1, pz - 1, px + 1, pz + 1], fill=(248, 204, 120))
    return im


# --------------------------------------------------------------- output ------
def world_triangles():
    out = []
    for m, x, y, z, a, s in PLACED:
        for t, chunks in m.parts.items():
            v = np.concatenate(chunks)[:, :3] * s
            p = np.stack([v[:, 0] * cos(a) + v[:, 2] * sin(a) + x, v[:, 1] + y, -v[:, 0] * sin(a) + v[:, 2] * cos(a) + z], 1)
            out.append((t, p.reshape(-1, 3, 3)))
    return out


LIGHT = dict(longitude=40, latitude=66, diffuse=[.26, .23, .19], ambient=[.82, .80, .84])


def shadow_map(tris, heights, size=1024):
    lo, la = math.radians(LIGHT["longitude"]), math.radians(LIGHT["latitude"])
    L = np.array([-cos(la) * sin(lo), sin(la), cos(la) * cos(lo)])
    k = size / (2 * HALF)
    out = np.full((size, size), 1.0, "f4")
    see = [np.asarray(im)[..., 3].mean() / 255 for im in IMG]
    for level in (0, TERRACE):
        im = np.zeros((size, size), "u1")
        for t, p in tris:
            if see[t] < .45: continue
            q = p[(p[:, :, 1].max(1) > level + 1.2)]
            y = np.maximum(q[:, :, 1] - level, 0)
            f = np.stack([q[:, :, 0] - L[0] / L[1] * y, q[:, :, 2] - L[2] / L[1] * y], -1)
            for poly in np.round((f + HALF) * k * 16).astype(np.int32): cv2.fillConvexPoly(im, poly, 255, cv2.LINE_8, 4)
        s = 1 - cv2.GaussianBlur(im, (0, 0), 1.6).astype("f4") / 255 * .24
        c = (np.arange(size) + .5) / k - HALF
        X, Z = np.meshgrid(c, c)
        top = (np.abs(X) < 60) & (Z < -120)
        out = np.where(top == bool(level), s, out)
    return Image.fromarray((out * 255).astype("u1"))


def minimap(ground_im, tris, size=512):
    k = size / (2 * HALF)
    im = Image.new("RGB", (size, size), (157, 179, 154))
    g = ground_im.resize((round((LAST - FIRST) * 10 * k),) * 2, Image.LANCZOS)
    im.paste(g, (round(FIRST * 10 * k),) * 2)
    a = np.asarray(im).copy()
    c = (np.arange(size) + .5) / k - HALF
    X, Z = np.meshgrid(c, c)
    a[np.abs(X - np.vectorize(river_x)(Z)) < 14] = (146, 188, 246)
    mean = []
    for t in IMG:
        q = np.asarray(t).reshape(-1, 4); mean.append(q[q[:, 3] > 127][:, :3].mean(0))
    flat = [(p[:, 1].mean(), t, p) for t, ps in tris for p in ps if p[:, 1].max() > 2.5]
    for h, t, p in sorted(flat, key=lambda v: v[0]):
        col = mean[t] * min(1.08, .9 + h / 260)
        cv2.fillConvexPoly(a, np.round((p[:, [0, 2]] + HALF) * k).astype(np.int32), tuple(float(min(255, v)) for v in col))
    return Image.fromarray(a)


def water_frames(out, count=16, n=128):
    """A looping, tiling ripple in four pixel colours."""
    y, x = np.mgrid[:n, :n] * 2 * pi / n
    pal = np.array([[136, 180, 244], [150, 194, 250], [174, 212, 255], [226, 242, 255]], "u1")
    out.mkdir(parents=True, exist_ok=True)
    for i in range(count):
        t = 2 * pi * i / count
        v = np.sin(x * 2 + np.sin(y * 3 + t) * 1.1 + t) + np.sin(y * 4 + np.sin(x * 2 - t) * 1.3) * .8 + np.sin(x * 3 - y * 2 + t) * .5
        q = np.where(v > 1.75, 3, np.where(v > 1.2, 2, np.where(v > -.3, 1, 0)))
        Image.fromarray(pal[q]).save(out / f"w{i}.jpg", quality=90, subsampling=0)


def save_png(im, path, colours=None):
    if colours:
        im = im.convert("RGB").quantize(colours, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    im.save(path)


def main():
    blocks = layout()
    keep = DEST / "sounds"
    sounds = {p.name: p.read_bytes() for p in keep.iterdir()} if keep.exists() else {}
    ambient = json.loads((GAME / "assets/maps/prontera_plaza/ambient.json").read_text())
    if DEST.exists(): shutil.rmtree(DEST)
    (DEST / "models").mkdir(parents=True)
    if sounds:
        keep.mkdir()
        for name, b in sounds.items(): (keep / name).write_bytes(b)
    heights, alt = terrain()
    heights.tofile(DEST / "heights.bin"); alt.tofile(DEST / "altitude.bin")
    walk = walk_mask(blocks); walk.astype("u1").tofile(DEST / "walk.bin")
    (DEST / "walls.bin").write_bytes(b"")
    ground_im = paint_ground()
    save_png(ground_im, DEST / "atlas.png", 256)
    n = LAST - FIRST
    cells = np.zeros((N, N, 8), "<f4")
    e = .5 / (n * PX)
    for j in range(N):
        for i in range(N):
            a = i if FIRST <= i < LAST else FIRST + (i * 7) % 2
            b = j if FIRST <= j < LAST else FIRST + (j * 5) % 2
            if a != i or b != j: a, b = FIRST + (i * 7 + j) % 2, FIRST + (j * 5 + i) % 2
            u0, u1, v0, v1 = (a - FIRST) / n + e, (a - FIRST + 1) / n - e, (b - FIRST) / n + e, (b - FIRST + 1) / n - e
            cells[j, i] = u0, v0, u1, v0, u0, v1, u1, v1
    cells.tofile(DEST / "cells.bin")
    data, models, at = [], [], 0
    for m in MODELS:
        meshes = []
        for t, chunks in m.parts.items():
            v = np.concatenate(chunks) * (1, -1, -1, 1, 1)
            meshes.append(dict(tex=t, offset=at, count=len(v))); at += v.size; data.append(v)
        models.append(dict(file="candy/" + m.name, meshes=meshes))
    np.concatenate(data).astype("<f4").tofile(DEST / "models.bin")
    for i, im in enumerate(IMG): im.save(DEST / f"models/t{i}.png")
    instances = [dict(m=MODELS.index(m), pos=[round(x, 3), round(-y, 3), round(-z, 3)], rot=[0, round(-math.degrees(a), 3), 0], scale=[round(s, 4)] * 3) for m, x, y, z, a, s in PLACED]
    water = dict(level=-WATER, type=0, waveHeight=.25, waveSpeed=2, wavePitch=50, animSpeed=3, frames=16, shore=1, alpha=.72)
    text = lambda name, v: (DEST / name).write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    text("models.json", dict(textures=[f"models/t{i}.png" for i in range(len(IMG))], models=models, instances=instances, water=water, light=LIGHT))
    water_frames(DEST / "water")
    tris = world_triangles()
    shadow_map(tris, heights).save(DEST / "shadow.png")
    dark = 255 - np.asarray(Image.open(DEST / "shadow.png")).astype(float)     # lilac light inside the shade
    save_png(Image.fromarray(np.stack([dark * .32, dark * .12, dark * .8], -1).clip(0, 255).astype("u1")), DEST / "light.png")
    save_png(minimap(ground_im, tris), DEST / "minimap.png", 256)
    text("ambient.json", ambient)
    text("map.json", dict(name="prontera_plaza", source="scripts/candy-plaza/build.py", models="models.json", ambient="ambient.json",
         collision=dict(file="walk.bin", w=2 * N, h=2 * N), altitude=dict(file="altitude.bin", w=2 * N, h=2 * N), width=N, height=N, lightmapCell=6,
         atlas="atlas.png", cells="cells.bin", heights="heights.bin", walls="walls.bin", zoom=10, shadow="shadow.png", light="light.png", minimap="minimap.png", center=[0, 0]))
    print(json.dumps(dict(triangles=sum(len(p) for _, p in tris), textures=len(IMG), models=len(MODELS), objects=len(PLACED), walk=int(walk.sum()),
                          kb=sum(p.stat().st_size for p in DEST.rglob("*") if p.is_file()) // 1024)))


if __name__ == "__main__":
    main()
