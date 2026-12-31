"""Build the main city (map id prontera_plaza): the owner's Christmas plaza.

    python3 scripts/candy-plaza/build.py [output folder]

A round cookie plaza over the soda river, with the city hall in the north-west, the
church in the north-east, the Christmas tree in the middle and five stairs down to the
bridges. The shapes and pictures come from the owner's Blender scene (kit/extract.py and
kit/bake.py); this file only places them and writes the map.

The people here are plush toys, and everything is sized to them. One map unit is one inch
of plush: most residents are 10-20 inches tall, now and then an 8 or a 24 inch one comes by.
PLUSH is the only number that makes the city larger or smaller: a 15 inch toy then stands in
front of the houses and the tree just like the teddy bear in the owner's web page.

x points east, z south, y up. Everything is laid out in the design's own measure, K to the
metre, and turned into map units (10 = one ground tile) when it is written. The game places
its NPCs by itself; NPCS repeats those spots in map units and checks that they stand free.
"""
import json
import math
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
GAME = ROOT / "ro-survivors-frontend-2026-12-02"
ART = ROOT / "assets-src/christmas-plaza/art"
DEST = Path(sys.argv[1]) if len(sys.argv) > 1 else GAME / "assets/maps/prontera_plaza"
PLUSH = 8.5                      # map units per metre of the Blender scene: its teddy is 1.76 m, so 15 inches of plush
K = 11.0                         # layout units per metre
SIZE = PLUSH / K                 # layout units to map units
N, HALF = 64, 320                # map units
FIRST, LAST, PX = 21, 43, 64     # tiles with their own ground picture, and its pixels per tile
ART_PX = 108 / K                 # pixels per layout unit in the baked pictures
RAD = 12.9 * K                   # edge of the plaza
INNER = 110.0                    # the gold line; outside it lies the border with the flower beds
BANK, WATER, BED = -13.86, -20.7, -40.0
STEPS = (140.0, 172.6)           # the stairs run between these distances from the tree
END = 250.0                      # the northern bridges end at the snow bank
BRIDGES = dict(west=445, north_west=END, north_east=END, south_east=525, south_west=525)      # the others run on into the mist
WALK = dict(west=250, north_west=244, north_east=244, south_east=262, south_west=262)         # and players get this far
ENTRIES = dict(west=-110, north_west=-166, north_east=166, south_east=37, south_west=-37)      # degrees from south, east is positive
HOMES = dict(hall=(-7.23 * K, -7.32 * K, 42), church=(7.44 * K, -6.821 * K, -45))
ISLANDS = [(-202, -188, 117), (202, -188, 117), (-300, -290, 205), (300, -290, 205), (0, -372, 150), (-205, 140, 61), (205, 140, 61), (-318, 222, 150), (318, 222, 150)]
BEDS = [(-97, -82), (-78, -56), (-28, -6), (6, 28), (56, 78), (82, 99), (102, 117)]
FENCES = [(-158.2, -117.4), (-102.6, -44.4), (-29.6, 29.6), (44.4, 158.2), (173.6, 186.4)]
BENCHES = [(-68, 10.02, "mint"), (68, 10.02, "pink"), (-17, 10.46, "mint"), (17, 10.46, "pink")]
LAMPS = [(-99.4, 11.31, 1), (-78.5, 11.3, 0), (-50, 11.4, 0), (-25.5, 11.73, 1), (25.5, 11.73, 1), (50, 11.4, 0), (78.5, 11.4, 0), (99.5, 11.35, 1), (-116.4, 11.95, 1), (116.4, 11.95, 1)]
NPCS = dict(lili=(-14, 52), erdi=(15, 52), captain=(36, 43), event=(49, 24), festival=(57, 1), xmas=(65, -20),
            chronicle=(-36, 43), petkeeper=(-49, 24), librarian=(-57, 1), vendor=(27, 70), armory=(63, 50),
            jeweler=(74, 12), smith=(81, -8), skilltest=(-27, 70), presets=(-63, 50), stylist=(-74, 12), tower=(-81, -8),
            arrival=(0, 68))      # map units
sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
far = lambda r: r * K
polar = lambda r, a: (r * sin(rad(a)), r * cos(rad(a)))
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
MILK, PINK, ROSE, COOKIE, CRUST, GOLD, BUTTER, MOCHA, PLUM, SNOW = (rgb(c) for c in ("#fff0d8", "#ffb5c6", "#e65782", "#e1a373", "#b97862", "#ffbc50", "#ffdc96", "#774660", "#5a3358", "#f3f6ff"))
mix = lambda a, b, t: tuple(round(x + (y - x) * t) for x, y in zip(a, b))


# ------------------------------------------------------------ pictures ------
PICS = {}                                                  # name: (sheet, picture); sheet 0 solid, 1 cards that face the player, 2 outline, 3 houses, 4 and 5 tree


def pic(name, sheet=0, make=None):
    if name not in PICS:
        if sheet == 0: sheet = 3 if name.startswith(("hall_", "church_")) else 4 if name in ("pine0", "pine1") else 5 if name.startswith(("pine", "plinth", "skirt")) else 0
        PICS[name] = (sheet, (make() if make else Image.open(ART / f"{name}.png")).convert("RGBA"))
    return name


def size(name): return PICS[name][1].size
def flat(c): return pic("flat_%02x%02x%02x" % c, 0, lambda: Image.new("RGBA", (8, 8), (*c, 255)))


INK = pic("ink", 2, lambda: Image.new("RGBA", (16, 16), (*PLUM, 255)))      # outlines never share a plane with what they surround, or both would flash


# ------------------------------------------------------------ models --------
class Model:
    def __init__(self, name): self.name, self.parts = name, {}

    def face(self, t, pts, uv, out):
        """Flat shape seen from direction out; every shape turns the same way round."""
        p = np.asarray(pts, float); uv = np.asarray(uv, float); n = np.zeros(3)
        for i in range(1, len(p) - 1): n += np.cross(p[i] - p[0], p[i + 1] - p[0])
        if n @ np.asarray(out, float) > 0: p, uv = p[::-1], uv[::-1]
        for i in range(1, len(p) - 1):
            self.parts.setdefault(t, []).append(np.concatenate([p[[0, i, i + 1]], uv[[0, i, i + 1]]], 1))

    def quad(self, t, a, b, c, d, out, u0=0, v0=0, u1=1, v1=1):
        """a top left, b top right, c bottom right, d bottom left."""
        self.face(t, [a, b, c, d], [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], out)

    def sheet(self, t, a, b, c, d, out, *uv):
        """A thin quad that is seen from both sides; everything else is only drawn from outside."""
        for s in (1, -1): self.quad(t, a, b, c, d, [s * v for v in out], *uv)

    def box(self, t, x0, x1, y0, y1, z0, z1, top=None, sides="fblrt"):
        if "f" in sides: self.quad(t, (x0, y1, z1), (x1, y1, z1), (x1, y0, z1), (x0, y0, z1), (0, 0, 1))
        if "b" in sides: self.quad(t, (x1, y1, z0), (x0, y1, z0), (x0, y0, z0), (x1, y0, z0), (0, 0, -1))
        if "l" in sides: self.quad(t, (x0, y1, z0), (x0, y1, z1), (x0, y0, z1), (x0, y0, z0), (-1, 0, 0))
        if "r" in sides: self.quad(t, (x1, y1, z1), (x1, y1, z0), (x1, y0, z0), (x1, y0, z1), (1, 0, 0))
        if "t" in sides: self.quad(t if top is None else top, (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1), (0, 1, 0))

    def spin(self, t, prof, cx=0, cz=0, n=12, v=None, turn=0.0, wrap=1.0, grow=0.0):
        """Round shape from (radius, height) points, top first. The picture goes around `wrap` times per turn."""
        prof = np.asarray(prof, float) + (grow, 0); v = (lambda y: 0.5) if v is None else v
        for i in range(n):
            a, b = turn + 2 * pi * i / n, turn + 2 * pi * (i + 1) / n; g = (a + b) / 2
            ua = (a / (2 * pi) * wrap) % 1; ub = ua + wrap / n
            if ub > 1.0001: ua, ub = max(0, ua - 1), ub - 1
            for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
                q = [(r0, y0, a, ua), (r0, y0, b, ub), (r1, y1, b, ub), (r1, y1, a, ua)]
                q = [k for j, k in enumerate(q) if not (j == 1 and r0 < 1e-6) and not (j == 3 and r1 < 1e-6)]
                s = math.hypot(r1 - r0, y1 - y0) or 1; up = (r0 - r1) * -1 / s if y0 == y1 else (r1 - r0) / s
                out = (sin(g) * abs(y0 - y1) / s, up, cos(g) * abs(y0 - y1) / s)
                self.face(t, [(cx + r * sin(h), y, cz + r * cos(h)) for r, y, h, _ in q], [(u, v(y)) for _, y, _, u in q], out)

    def ring(self, t, r0, r1, y, n, a0=0.0, a1=2 * pi, per=1):
        """Flat ring; the picture spans `per` pieces and its top edge is the inner rim."""
        for i in range(n):
            a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; u = (i % per) / per
            self.quad(t, (r0 * sin(a), y, r0 * cos(a)), (r0 * sin(b), y, r0 * cos(b)), (r1 * sin(b), y, r1 * cos(b)), (r1 * sin(a), y, r1 * cos(a)), (0, 1, 0), u, 0, u + 1 / per, 1)

    def prism(self, t, pts, z0, z1):
        """Closed block with outline pts (x, y) between z0 and z1, for outlines."""
        c = np.mean(pts, 0); uv = [(.5, .5)] * len(pts)
        for z, o in ((z0, -1), (z1, 1)): self.face(t, [(x, y, z) for x, y in pts], uv, (0, 0, o))
        for (xa, ya), (xb, yb) in zip(pts, [*pts[1:], pts[0]]):
            self.quad(t, (xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1), ((xa + xb) / 2 - c[0], (ya + yb) / 2 - c[1], 0))


MODELS, PLACED, LIGHTS = [], [], []
CARDS = Model("cards")


def place(m, x=0.0, z=0.0, y=0.0, a=0.0, s=1.0):
    if m not in MODELS: MODELS.append(m)
    PLACED.append((m, x, y, z, a, s))


def card(name, x, y, z, height, make=None):
    """A picture that always faces the player and stands on (x, y, z)."""
    t = pic(name, 1, make); w, h = size(t); w = height * w / h / 2
    CARDS.quad(t, (x - w, y + height, z), (x + w, y + height, z), (x + w, y, z), (x - w, y, z), (0, 0, 1))


# ------------------------------------------------------------ houses --------
HOUSES = dict(hall=dict(w=5.38, d=3.48, h=3.51, r=1.70, tz=-.236, side=rgb("#b0508c")),
              church=dict(w=4.14, d=4.20, h=3.61, r=1.877, tz=-.367, side=rgb("#d8c4cc")))


def house(name):
    q = HOUSES[name]; m = Model(name); w, d, h, r = (q[k] * K for k in "wdhr"); a, e = w / 2 + .355 * K, d / 2 + .33 * K; X, Z, turn = HOMES[name]
    t = {k: pic(f"{name}_{k}") for k in ("front", "back", "side", "roof", "barge", "eave", "column", "door")}
    W, H = (k / ART_PX for k in size(t["front"])); D, S = (k / ART_PX for k in size(t["side"])); o = .15 * K; lip = .578 * K
    # walls, with the base course standing out a little
    for key, z, s in (("front", d / 2, 1), ("back", -d / 2, -1)):
        uv = lambda x, y: (.5 + s * x / W, 1 - y / H)
        shape = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (0, h + r), (-w / 2, h)]
        m.face(t[key], [(x, y, z) for x, y in shape], [uv(x, y) for x, y in shape], (0, 0, s))
        b = [(-w / 2 - o, lip), (w / 2 + o, lip), (w / 2 + o, 0), (-w / 2 - o, 0)]
        m.face(t[key], [(x, y, z + s * o) for x, y in b], [uv(x, y) for x, y in b], (0, 0, s))
        m.quad(flat(MILK), (-w / 2 - o, lip, z), (w / 2 + o, lip, z), (w / 2 + o, lip, z + s * o), (-w / 2 - o, lip, z + s * o), (0, 1, 0))
    for s in (-1, 1):
        u = lambda z: .5 - s * z / D
        for x, y1, z in ((w / 2, h, d / 2), (w / 2 + o, lip, d / 2 + o)):
            m.quad(t["side"], (s * x, y1, -z), (s * x, y1, z), (s * x, 0, z), (s * x, 0, -z), (s, 0, 0), u(-z), 1 - y1 / S, u(z), 1)
        m.quad(flat(MILK), (s * w / 2, lip, -d / 2), (s * w / 2, lip, d / 2), (s * (w / 2 + o), lip, d / 2), (s * (w / 2 + o), lip, -d / 2), (0, 1, 0))
        for z in (-d / 2, d / 2): m.spin(t["column"], [(.20 * K, h), (.20 * K, 0)], s * w / 2, z, 8, lambda y: 1 - y / h)
    # doorway: an arch that stands out of the wall
    dw, dh = (k / ART_PX for k in size(t["door"])); half, y0, deep = .985 * K, .35 * K, .30 * K; spring = y0 + 2.69 * K - half
    arch = [(-half, y0)] + [(-half * cos(g), spring + half * sin(g)) for g in np.linspace(0, pi, 13)] + [(half, y0)]
    m.face(t["door"], [(x, y, d / 2 + deep) for x, y in arch], [(.5 + x / dw, 1 - (y - y0) / dh) for x, y in arch], (0, 0, 1))
    for (xa, ya), (xb, yb) in zip(arch, arch[1:]):
        m.quad(flat(mix(COOKIE, PLUM, .18)), (xa, ya, d / 2), (xb, yb, d / 2), (xb, yb, d / 2 + deep), (xa, ya, d / 2 + deep), ((xa + xb) / 2, (ya + yb) / 2 - spring + 3, 0))
    big = [(x * 1.055, y0 + (y - y0) * 1.022) for x, y in arch]; m.prism(INK, big, d / 2 + .3, d / 2 + deep - .3)
    for i in range(2):
        x = (1.492 - .184 * i) * K; z1 = d / 2 + (.974 - .357 * i) * K; y1 = (.176 + .181 * i) * K; tread = pic("tread_stone", 0, lambda: plank(MILK, 162, 24))
        m.box(flat(COOKIE), -x, x, 0, y1, d / 2, z1, tread, "flrt"); m.prism(INK, [(-x - .5, .3), (x + .5, .3), (x + .5, y1 + .4), (-x - .5, y1 + .4)], d / 2 + .3, z1 + .5)
    # roof: two slopes, icing under the edges
    line = lambda x: h + r * (1 - abs(x) / a); lift = .13 * K
    for s in (-1, 1):
        m.quad(t["roof"], (0, h + r + lift, -e * s), (0, h + r + lift, e * s), (s * a, h + lift * .8, e * s), (s * a, h + lift * .8, -e * s), (s, 1, 0), *((1, 0, 0, 1) if s > 0 else (1, 0, 0, 1)))
        m.sheet(t["eave"], (s * (a + .6), h + .27 * K, -e), (s * (a + .6), h + .27 * K, e), (s * (a + .6), h - .33 * K, e), (s * (a + .6), h - .33 * K, -e), (s, 0, 0))
        for z, o_ in ((e + .3, 1), (-e - .3, -1)):
            x0 = a + .1 * K; b = .31 * K; c = .10 * K
            m.sheet(t["barge"], (s * x0, line(x0) + c + b, z), (0, h + r + c + b, z), (0, h + r + c - b, z), (s * x0, line(x0) + c - b, z), (0, 0, o_))
    under = flat(mix(q["side"], PLUM, .35))
    for s in (-1, 1): m.quad(under, (0, h + r - 1, -e), (0, h + r - 1, e), (s * a, h - 1, e), (s * a, h - 1, -e), (-s, -1, 0))
    for s in (-1, 1): m.prism(INK, [(0, h + r + lift + 1.0), (s * (a + 1.4), h + 1.6), (s * (a + 1.4), h - 1.4), (0, h + r - .8)], -e - .9, e + .9)
    m.prism(INK, [(-w / 2 - 2.2, 1), (w / 2 + 2.2, 1), (w / 2 + 2.2, h), (-w / 2 - 2.2, h)], -d / 2 - 2.2, d / 2 + 2.2)
    tz = q["tz"] * K; ca, sa = cos(rad(turn)), sin(rad(turn)); world = lambda x, z: (X + x * ca + z * sa, Z + z * ca - x * sa)
    if name == "hall":
        prof = [(0, 6.72), (.315, 6.667), (.744, 6.432), (1.058, 6.085), (1.232, 5.678), (1.23, 5.50), (1.18, 5.49), (1.12, 5.40), (1.10, 5.28), (1.06, 5.27), (1.06, 4.55)]
        prof = [(x * K, y * K) for x, y in prof]; m.spin(pic("hall_dome"), prof, 0, tz, 18, lambda y: (6.72 * K - y) / (2.17 * K)); m.spin(INK, [(0, prof[0][1] + .6), *prof[1:]], 0, tz, 18, grow=.6)
        card("hall_flag", *(lambda p: (p[0], 6.58 * K, p[1]))(world(.9, tz)), 1.12 * K)
    else:
        b, y0, y1 = .77 * K, 3.9 * K, 5.70 * K; k = pic("church_belfry"); f = .80 * K / (size(k)[0] / ART_PX)
        for i in range(4):
            c, s = cos(i * pi / 2), sin(i * pi / 2); P = lambda x, y, z: (x * c + z * s, y, -x * s + z * c + tz)
            m.quad(k, P(-b, y1, b), P(b, y1, b), P(b, y0, b), P(-b, y0, b), (s, 0, c), .5 - f, 0, .5 + f, 1)
        m.prism(INK, [(-b - .6, y0), (b + .6, y0), (b + .6, y1), (-b - .6, y1)], tz - b - .6, tz + b + .6)
        prof = [(0, 7.12 * K), (.666 * K, 6.49 * K), (1.30 * K, 5.69 * K), (.7 * K, 5.66 * K)]; m.spin(pic("church_cap"), prof, 0, tz, 8, lambda y: min(1, (7.21 * K - y) / (1.55 * K)), pi / 8)
        m.spin(INK, [(0, 7.2 * K), (1.30 * K, 5.69 * K + .5), (1.30 * K, 5.66 * K - .4)], 0, tz, 8, turn=pi / 8, grow=.7)
        card("church_cross", *(lambda p: (p[0], 7.0 * K, p[1]))(world(0, tz)), 1.05 * K)
    # warm light at the door, flowers beside the steps
    x, z = world(0, d / 2 + 12); LIGHTS.append((x, z, 58, .62, 24, 0))
    for s, k in ((-1, "pot_rose"), (1, "pot_cream")):
        x, z = world(s * 1.95 * K, d / 2 + .62 * K); card(k, x, 0, z, size(pic(k, 1))[1] * K / 54)
    place(m, X, Z, 0, rad(turn))
    return m


# ------------------------------------------------------------ small pictures drawn here
def plank(c, w, h, edge=.30):
    im = Image.new("RGBA", (w, h), (*c, 255)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w, 2], fill=(*mix(c, (255, 255, 255), .5), 255)); d.rectangle([0, h - 3, w, h], fill=(*mix(c, PLUM, edge), 255)); return im


def block_top(wide, deep, kind, deco="", nose=False):
    """One whole cookie from above, wide x deep in layout units: baked rim, light edge, holes, now and then a star
    or a heart. The colours are those of the plaza floor. nose: the light falls on the front edge, for steps."""
    w, h = round(wide * ART_PX), round(deep * ART_PX); x, z = np.meshgrid((np.arange(w) + .5) / ART_PX - wide / 2, (np.arange(h) + .5) / ART_PX - deep / 2)
    pal = [mix(rgb(q), rgb("#f3cfcb"), .20) for q in COOKIES[kind]]; base, edge, pit = pal; white = (255, 255, 255); r_ = CORNER; qx, qz = np.abs(x) - wide / 2 + r_, np.abs(z) - deep / 2 + r_
    d = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - r_; lit = z > deep / 2 - 1.1 if nose else np.where(np.abs(z) * wide > np.abs(x) * deep, z > 0, x < 0)
    a = np.zeros((h, w, 3)); a[:] = base; dice = np.random.default_rng(kind * 31 + w + h).random((h // 2 + 1, w // 2 + 1)).repeat(2, 0).repeat(2, 1)[:h, :w]
    a[(d < -1.3) & (dice < .012)] = mix(base, edge, .55); a[(d < -1.3) & (dice > .988)] = mix(base, white, .42)
    a[d > -1.25] = mix(base, edge, .40); a[(d > -1.0) & lit] = mix(base, white, .34); a[(d > -.60) & lit] = mix(base, white, .58); a[(d > -.80) & ~lit] = edge; a[(d > -.34) & ~lit] = mix(edge, PLUM, .22); a[d > -.12] = mix(edge, PLUM, .34)
    im = Image.fromarray(a.astype("u1")).convert("RGBA"); g = ImageDraw.Draw(im); mx, my = w / 2, h / 2
    def shape(f, s, c, dx=0, dy=0): g.polygon([(mx + u * s + dx, my + v * s + dy) for u, v in f], fill=(*c, 255))
    star = [(sin(k * pi / 5) * (.5 if k % 2 else 1), -cos(k * pi / 5) * (.5 if k % 2 else 1)) for k in range(10)]; heart = [(sin(q) ** 3, -(13 * cos(q) - 5 * cos(2 * q) - 2 * cos(3 * q) - cos(4 * q)) / 16) for q in np.linspace(0, 2 * pi, 40)]
    if deco: f, s = (star, 25) if deco == "star" else (heart, 20); shape(f, s, mix(MILK, PLUM, .34), 1, 3); shape(f, s * .92, MILK); shape(f, s * .55, (255, 252, 246), -2, -2)
    else:
        for u in ((.20, .80) if w > 80 else (.5,)):
            for v in ((.28, .72) if h > 60 else (.5,)): px, py = round(w * u), round(h * v); g.rectangle([px - 2, py - 2, px + 2, py + 2], fill=(*mix(pit, PLUM, .10), 255)); g.rectangle([px - 2, py - 2, px + 2, py - 1], fill=(*mix(pit, PLUM, .34), 255)); g.line([px - 2, py + 3, px + 2, py + 3], fill=(*mix(base, white, .5), 255))
    return im


def block_side(kind):
    """The baked side of a cookie, light at the upper edge and dark below."""
    base, edge, pit = (mix(rgb(q), rgb("#f3cfcb"), .20) for q in COOKIES[kind]); a = np.zeros((12, 12, 4), "u1"); a[..., 3] = 255
    for y in range(12): a[y, :, :3] = mix(base, (255, 255, 255), .25) if y < 1 else mix(edge, PLUM, .06) if y < 5 else mix(edge, PLUM, .20) if y < 9 else mix(edge, PLUM, .40)
    return Image.fromarray(a)


CORNER = 1.35                                              # how round the corners of a cookie are


def block(m, x0, x1, z0, z1, y, thick, kind, deco="", walls="flr", nose=False):
    """A cookie as a solid block with cut corners. walls: which sides are ever seen, front (south), left, right."""
    wide, deep = round((x1 - x0) * 4) / 4, round((z1 - z0) * 4) / 4; top = pic(f"block{kind}_{wide:.2f}x{deep:.2f}{deco}{'n' if nose else ''}", 0, lambda: block_top(wide, deep, kind, deco, nose)); side = pic(f"block_side{kind}", 0, lambda: block_side(kind)); c = CORNER * .62
    P = [(x0 + c, z0), (x1 - c, z0), (x1, z0 + c), (x1, z1 - c), (x1 - c, z1), (x0 + c, z1), (x0, z1 - c), (x0, z0 + c)]
    m.face(top, [(x, y, z) for x, z in P], [((x - x0) / (x1 - x0), (z - z0) / (z1 - z0)) for x, z in P], (0, 1, 0))
    for k, need in ((2, "r"), (3, "f"), (4, "f"), (5, "f"), (6, "l")):
        if need not in walls and not (k == 3 and "r" in walls) and not (k == 5 and "l" in walls): continue
        (xa, za), (xb, zb) = P[k], P[(k + 1) % 8]; m.quad(side, (xa, y, za), (xb, y, zb), (xb, y - thick, zb), (xa, y - thick, za), ((xa + xb) / 2 - (x0 + x1) / 2, 0, (za + zb) / 2 - (z0 + z1) / 2))


def course(row, gap=.34):
    """Where the cookies of one row begin and end across a bridge: three whole ones, or two between two halves."""
    e = SPAN * K; cuts = (-e, -e / 3, e / 3, e) if row % 2 == 0 else (-e, -e * 2 / 3, 0, e * 2 / 3, e); return [(a + (gap / 2 if a > -e else 0), b - (gap / 2 if b < e else 0)) for a, b in zip(cuts, cuts[1:])]


SPAN = 1.80                                                # metres from the middle to the tips of the cookies; they stick out a little
JOINT = mix(COOKIE, GOLD, .35)                             # caramel between the cookies
FLIGHT = 8                                                 # steps between the landing and the bridge
ORDER = (0, 1, 2, 3, 4, 5, 1, 0, 2, 4, 3, 1, 5, 0)         # colours in turn


def steps():
    """Front edge and height of the landing, of every step and of the first row of the bridge."""
    first = STEPS[0] + 4.0; run = (STEPS[1] - first) / FLIGHT; drop = (.62 - (BANK + .62)) / (FLIGHT + 1); return [(first + run * i, .62 - drop * i) for i in range(FLIGHT + 1)], run, drop


def carpet_path():
    """The carpet lies on every step and hangs over its edge."""
    edge, run, drop = steps(); up = .24; path = [(STEPS[0] - .4, .62 + up)]
    for z, y in edge: path += [(z + .75, y + up), (z + .75, y - drop + up)]
    return path + [(STEPS[1] + 5.2, edge[-1][1] - drop + up)]


CARPET = .74 * K                                           # half its width


def carpet():
    """The whole rose carpet unrolled: gold borders all around, shade where it hangs, light on every edge."""
    path = carpet_path(); w = round(2 * CARPET * ART_PX); at = [0.0]
    for (z0, y0), (z1, y1) in zip(path, path[1:]): at.append(at[-1] + math.hypot(z1 - z0, y1 - y0))
    q = [round(v * ART_PX) for v in at]; h = q[-1]; im = Image.new("RGBA", (w, h), (*ROSE, 255)); d = ImageDraw.Draw(im); dark = lambda c, k: (*mix(c, PLUM, k), 255); lite = lambda c, k: (*mix(c, (255, 255, 255), k), 255)
    for i, (a, b) in enumerate(zip(q, q[1:])):
        if i % 2: d.rectangle([0, a, w, b - 1], fill=dark(ROSE, .26)); d.rectangle([0, b - 3, w, b - 1], fill=dark(ROSE, .40))
        else:
            d.rectangle([0, a, w, a + 5], fill=dark(ROSE, .16)) if i else None
            if i < len(q) - 2: d.rectangle([0, b - 5, w, b - 1], fill=lite(ROSE, .20)); d.rectangle([0, b - 2, w, b - 1], fill=lite(ROSE, .36))
    shade = np.asarray(im)[..., :3].astype(float).mean(-1).copy(); base = sum(ROSE) / 3
    line = Image.new("RGBA", (w, h), (0, 0, 0, 0)); g = ImageDraw.Draw(line)
    for o, k, c in ((3, 5, BUTTER), (13, 2, GOLD)):
        g.rectangle([o - 1, o - 1, w - o, h - o], outline=dark(ROSE, .42), width=k + 2); g.rectangle([o, o, w - 1 - o, h - 1 - o], outline=(*c, 255), width=k)
    for y in (22, h - 25):
        for x in range(24, w - 24, 11): g.rectangle([x, y, x + 3, y + 3], fill=(*BUTTER, 255))
    s = 15; my = (q[2] + q[3]) / 2; heart = [(w / 2 + s * sin(v) ** 3, my - s * (13 * cos(v) - 5 * cos(2 * v) - 2 * cos(3 * v) - cos(4 * v)) / 16) for v in np.linspace(0, 2 * pi, 40)]; g.polygon([(x + 1, y + 2) for x, y in heart], fill=dark(ROSE, .42)); g.polygon(heart, fill=(*MILK, 255))
    im.alpha_composite(line); a = np.asarray(im).astype(float).copy(); gold = np.asarray(line)[..., 3] > 0; k = np.clip(shade / base, .55, 1.12)[..., None]; a[..., :3] = np.where(gold[..., None], np.clip(a[..., :3] * (.35 + .65 * k), 0, 255), a[..., :3]); return Image.fromarray(a.astype("u1"))


def deck_side(w=24, h=68):
    """The side of a bridge: layers of cake down to the water."""
    im = Image.new("RGBA", (w, h), (*mix(PLUM, ROSE, .20), 255)); d = ImageDraw.Draw(im); y = 0
    for c, k in ((mix(JOINT, PLUM, .30), 5), (rgb("#f3a9c6"), 3), (rgb("#df86b4"), 15), (mix(rgb("#df86b4"), PLUM, .4), 2), (MILK, 7), (mix(MILK, PLUM, .3), 1), (GOLD, 8), (mix(CRUST, PLUM, .25), 9), (ROSE, 6), (mix(ROSE, PLUM, .45), 3)): d.rectangle([0, y, w, y + k - 1], fill=(*c, 255)); y += k
    return im


def wood():
    im = Image.new("RGBA", (120, 60)); d = ImageDraw.Draw(im); r = np.random.default_rng(3)
    for i in range(10):
        c = mix(mix(CRUST, COOKIE, r.uniform(0, .55)), PLUM, .08); d.rectangle([i * 12, 0, i * 12 + 11, 60], fill=(*c, 255)); d.line([i * 12, 0, i * 12, 60], fill=(*mix(c, PLUM, .5), 255)); d.line([i * 12 + 1, 0, i * 12 + 1, 60], fill=(*mix(c, (255, 255, 255), .2), 255))
    d.rectangle([0, 0, 120, 1], fill=(*mix(CRUST, PLUM, .6), 255)); return im


def rope():
    im = Image.new("RGBA", (122, 44), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for y, h, c in ((3, 6, MILK), (21, 4, GOLD)):
        d.rectangle([0, y, 122, y + h], fill=(*c, 255)); d.line([0, y, 122, y], fill=(*mix(c, (255, 255, 255), .6), 255)); d.rectangle([0, y + h - 1, 122, y + h], fill=(*mix(c, PLUM, .55), 255))
    return im


GIFTS = [("#f24c65", "#ffdc96"), ("#8ac5dc", "#fff0d8"), ("#ffb5c6", "#be395e"), ("#91dbc4", "#ffdc96"), ("#bba6dc", "#fff0d8"), ("#e65782", "#fff0d8"), ("#ffdc96", "#f24c65"), ("#388798", "#fff0d8")]


def gift_side(c, t, top=False, n=72):
    """Wrapping paper with small dots, a folded lid and a satin ribbon."""
    im = Image.new("RGBA", (n, n), (*c, 255)); d = ImageDraw.Draw(im); white = (255, 255, 255); dark = lambda q, k: (*mix(q, PLUM, k), 255); lite = lambda q, k: (*mix(q, white, k), 255); a, b = n // 2 - 8, n // 2 + 7; e = n - 1
    if top: d.rectangle([0, 0, e, e], fill=lite(c, .34))
    for y in range(5 if top else 27, n, 10):
        for x in range(4 + (y // 10) % 2 * 5, n, 10): d.rectangle([x, y, x + 1, y + 1], fill=lite(c, .62 if top else .30))
    if not top:
        d.rectangle([0, 0, e, 18], fill=lite(c, .30)); d.rectangle([0, 0, e, 2], fill=lite(c, .55)); d.rectangle([0, 17, e, 18], fill=dark(c, .12)); d.rectangle([0, 19, e, 20], fill=dark(c, .50)); d.rectangle([0, 21, e, 24], fill=dark(c, .24)); d.rectangle([n - 16, 25, e, e], fill=dark(c, .13)); d.rectangle([0, n - 7, e, e], fill=dark(c, .16))
    def band(p, q, flat):
        d.rectangle([p, 0, q, e] if not flat else [0, p, e, q], fill=(*t, 255))
        for o, col in ((p, dark(t, .34)), (q, dark(t, .34)), (p + 2, lite(t, .55)), (p + 3, lite(t, .40)), (q - 3, dark(t, .14)), (q - 2, dark(t, .14))): d.line([o, 0, o, e] if not flat else [0, o, e, o], fill=col)
    if top: band(a, b, True)
    band(a, b, False)
    if not top: d.rectangle([a, 19, b, 20], fill=dark(t, .40)); d.rectangle([a + 1, 21, b - 1, 23], fill=dark(t, .20))
    d.rectangle([0, 0, e, e], outline=dark(c, .42)); return im


def gift_bow(t, w=60, h=40):
    """Two full loops, a knot and two ribbon ends."""
    y, x = np.mgrid[:h, :w] + .5; x = x - w / 2; white = (255, 255, 255); a = np.zeros((h, w, 4), "u1"); lite, mid, low, line = (np.array(c) for c in (mix(t, white, .5), t, mix(t, PLUM, .28), mix(t, PLUM, .72)))
    def put(m, c): a[m, :3] = c; a[m, 3] = 255
    for s in (-1, 1):
        u = x * s; tail = (u > 2) & (u < 17) & (np.abs(y - (20 + u * .95)) < 3.6 + u * .10) & (y < h - 1) & (y < 38 - np.abs(u - 13) * .5); big = lambda k: np.hypot((u - 14) / (13.5 - k), (y - 13 + (u - 14) * .22) / (10.5 - k)) < 1
        put(tail, line); put(tail & (np.abs(y - (20 + u * .95)) < 2.0 + u * .08) & (y < 35), low if s > 0 else mid); put(big(0), line); put(big(1.8), mid); put(big(1.8) & (y > 14.5 + u * .12), low); hole = np.hypot((u - 13) / 6.2, (y - 14 + (u - 14) * .22) / 4.0) < 1; put(hole, mix(t, PLUM, .46)); put(big(3) & (np.hypot((u - 13) / 11.0, (y - 9) / 4.6) < 1) & ~hole, lite)
    knot = np.hypot(x / 6.4, (y - 15) / 7.2); put(knot < 1, line); put(knot < .74, mid); put((np.hypot((x + 1.6) / 2.6, (y - 12.4) / 2.6) < 1), lite); return Image.fromarray(a)


# ------------------------------------------------------------ the tree ------
ARCS = [9, 8, 7, 6, 5, 4]
TURN = 0                                                   # degrees
SWAG = [(2.64, 4.01, 3.28), (4.09, 3.43, 3.02), (5.42, 2.87, 2.86), (6.76, 2.31, 2.64), (8.03, 1.72, 2.31), (9.21, 1.18, 1.87)]


def christmas_tree():
    m = Model("tree"); shapes = np.load(ART / "shapes.npz"); g = K
    foot = [(4.0, .75), (4.05, .65), (4.05, .55), (4.02, .55), (3.97, .46), (3.97, .24), (4.14, .23), (4.14, .145), (4.11, .14), (4.11, -.07)]
    foot = [(r * K, max(0, y) * g) for r, y in foot]; side = pic("plinth_side"); m.spin(side, foot, n=48, v=lambda y: min(1, (.75 - y / g) / .82), wrap=8); m.spin(INK, [(foot[0][0], foot[0][1] + .3), (foot[6][0], 0)], n=48, grow=.45)
    m.ring(pic("plinth_top", 0, plinth_top), 0, 4.0 * K, .75 * g, 48, per=48)
    m.spin(pic("plinth_drum"), [(2.42 * K, 1.49 * g), (2.36 * K, 1.42 * g), (2.36 * K, .75 * g)], n=32, v=lambda y: 1 - (y / g - .75) / .75, wrap=8)
    m.ring(flat(mix(ROSE, PLUM, .35)), 0, 2.40 * K, 1.47 * g, 24); m.spin(pic("skirt", 0, skirt), [(3.3 * K, 2.95 * K), (2.62 * K, 2.2 * K), (2.1 * K, 1.44 * g)], n=36, v=lambda y: (2.95 - y / K) / 1.51, wrap=18)      # inner branches, so nobody sees through below the tree
    cols = (72, 64, 56, 48, 40, 32)
    for k in range(6):
        t = pic(f"pine{k}"); dep = shapes[f"pine{k}"]; y0, y1 = shapes[f"pine{k}.y"]; h, w = dep.shape; n = cols[k]
        start = 0 if k == 5 else 1 - (shapes[f"pine{k + 1}.y"][0] + .75 - y0) / (y1 - y0)                # the rest hides under the next layer
        im = PICS[t][1]
        if im.size[1] / h > 3.5 and start: PICS[t] = (PICS[t][0], im.crop((0, round(im.size[1] * start), im.size[0], im.size[1])))
        P = []
        for i in range(n + 1):
            c = dep[:, min(w - 1, int(i % n / n * w))]; ok = np.where(np.isfinite(c))[0]; low = (ok.max() + 1) / h; row = []
            for f in (0, .24, .44, .62, .78, .92, 1):
                v = start + (low - start) * f; r = c[min(ok.max(), max(ok.min(), int(v * h)))]; r = max(r, .02) if f < 1 else c[ok.max()]; y = y1 - v * (y1 - y0); a = 2 * pi * i / n
                row.append((np.array([r * K * sin(a), y * K, r * K * cos(a)]), (i / n, (v - start) / (1 - start))))
            P.append(row)
        for i in range(n):
            g_ = 2 * pi * (i + .5) / n; out = (sin(g_), .6, cos(g_))
            for j in range(6):
                q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]; m.face(t, [p for p, _ in q], [u for _, u in q], out)
            for ja, jb in ((0, 3), (3, 5), (5, 6)):                                                       # outline: the same shape, slightly larger
                E = [(P[i][ja][0], .2), (P[i + 1][ja][0], .2), (P[i + 1][jb][0], -.4 if jb == 6 else .1), (P[i][jb][0], -.4 if jb == 6 else .1)]; k_ = lambda p: 1 + .55 / max(6, math.hypot(p[0], p[2]))
                m.face(INK, [p * (k_(p), 1, k_(p)) + (0, d, 0) for p, d in E], [(.5, .5)] * 4, out)
        # ornaments
        z, r, hh = SWAG[k]; s = 1 - .055 * k
        def at(q, dr):
            a = rad((q - .5 + .52 * (k % 2)) * 360 / ARCS[k] + TURN); L = sin(pi * (q % 1)) ** 1.65 if q % 1 else 0; rd = (r * (.839 + .192 * L) + .066 + dr) * K; return rd * sin(a), (z + .359 * hh - L * .265 * hh) * K, rd * cos(a)
        for i in range(ARCS[k]):
            kind, low = (("bow", -.39), ("star", -.34), ("candy", -.48))[(i + k) % 3]
            for name, q, lo, dr in ((f"orn_{kind}", i, low, .22), (f"orn_ball{(i + k * 4) % 6}", i + .5, -.59, .24)):
                x, y, c = at(q, dr); pic(name, 1); high = size(name)[1] / ART_PX * 1.08 * s; card(name, x, y + lo * K * s, c, high)
    pic("star", 1); card("star", 0, 10.05 * K, 2.5, size("star")[1] / ART_PX)
    # presents around the foot
    r = np.random.default_rng(12)
    def gift(x, y, z, a, w, h, k):
        c, t = (rgb(q) for q in GIFTS[k]); side, top = pic(f"gift{k}", 0, lambda: gift_side(c, t)), pic(f"gift{k}_top", 0, lambda: gift_side(c, t, True)); ca, sa = cos(a), sin(a); P = lambda u, v, q: (x + u * ca + q * sa, y + v, z - u * sa + q * ca); w /= 2
        for i in range(4):
            b = i * pi / 2; cb, sb = cos(b), sin(b); Q = lambda u, v: P(u * cb + w * sb, v, -u * sb + w * cb)
            m.quad(side, Q(-w, h), Q(w, h), Q(w, 0), Q(-w, 0), (sin(a + b), 0, cos(a + b)))
            o = w + .4; Q2 = lambda u, v: P(u * cb + o * sb, v, -u * sb + o * cb); m.quad(INK, Q2(-o, h + .4), Q2(o, h + .4), Q2(o, 0), Q2(-o, 0), (sin(a + b), 0, cos(a + b)))
        m.quad(top, P(-w, h, -w), P(w, h, -w), P(w, h, w), P(-w, h, w), (0, 1, 0)); m.quad(INK, *(P(u * (w + .4), h + .4, v * (w + .4)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))), (0, 1, 0))
        c_, s_ = cos(rad(TURN)), sin(rad(TURN)); card(f"bow{k}", x * c_ + z * s_, y + h - .2, z * c_ - x * s_ + .3, w * 1.12, lambda: gift_bow(t))
    for i in range(19):
        a = 2 * pi * i / 19 + .05; w, h, k = r.uniform(7.0, 10.2), r.uniform(4.5, 9.9), (i * 5) % 8; x, z = 35.8 * sin(a), 35.8 * cos(a); gift(x, .75 * g, z, a - .4, w, h, k)
        if i % 3 == 1 and h < 8.5: gift(x, .75 * g + h, z, a + .3, w * .7, h * .6 + 1, (i * 3) % 8)
    LIGHTS.append((0, 0, 112, .60, 11.4 * K, 32)); LIGHTS.append((0, 56, 52, .30, 36, 0))
    place(m, a=rad(TURN))


def skirt(w=54, h=84):
    """Inner branches in the shade below the tree: three rows of soft scallops, darker further down."""
    im = Image.new("RGB", (w, h)); d = ImageDraw.Draw(im); green = rgb("#2f7f77"); d.rectangle([0, 0, w, h], fill=mix(green, PLUM, .62))
    for row in range(3, -1, -1):
        c = mix(green, PLUM, .30 + .10 * row); y = row * 21 + 4
        for x in range(-27 + row % 2 * 13, w + 27, 27):
            d.ellipse([x, y - 16, x + 27, y + 17], fill=mix(c, PLUM, .35)); d.ellipse([x + 1, y - 18, x + 25, y + 14], fill=c); d.rectangle([x + 6, y + 6, x + 12, y + 7], fill=mix(c, (255, 255, 255), .16))
    return im


def plinth_top():
    """Snow on the foot of the tree, darker below the branches. One wedge that fills a whole turn."""
    w, h = 1200, 188; y = np.arange(h)[:, None] / h; x = np.arange(w)[None]; out = np.zeros((h, w, 3)); out[:] = SNOW
    wave = .015 * np.sin(x / w * 2 * pi * 9) + .012 * np.sin(x / w * 2 * pi * 23)
    out[(y < .90 + wave)] = mix(SNOW, rgb("#9d8fd0"), .28); out[(y < .80 + wave)] = mix(SNOW, rgb("#8274bd"), .52); return Image.fromarray(out.astype("u1"))


# ------------------------------------------------------------ plaza edge ----
def rim():
    m = Model("rim"); n = 72; y = lambda v: v * K; prof = [(13.03, .04), (13.05, -.16), (13.08, -.30), (13.0, -.54), (12.90, -.96), (12.96, -1.14), (12.92, -1.45), (13.0, -1.81), (12.95, -1.90)]
    for i in range(n):
        a, b = 2 * pi * i / n, 2 * pi * (i + 1) / n; g = (a + b) / 2
        for (r0, v0), (r1, v1) in zip(prof, prof[1:]):
            P = lambda r, v, h: (far(r) * sin(h), y(v), far(r) * cos(h)); m.quad(pic("rim"), P(r0, v0, a), P(r0, v0, b), P(r1, v1, b), P(r1, v1, a), (sin(g), .2, cos(g)), 0, (.04 - v0) / 1.94, 1, (.04 - v1) / 1.94)
        m.quad(flat(PLUM), *((q * sin(h), v, q * cos(h)) for q, v, h in ((far(12.95), y(-1.9), a), (far(12.95), y(-1.9), b), (far(12.9), -26, b), (far(12.9), -26, a))), (sin(g), 0, cos(g)))
    m.ring(pic("border", 0, border), INNER, far(13.03), .45, 140, per=10)
    # garland and bows below the southern fence
    w, h = size(pic("ribbon")); t = 14
    for i in range(t):
        a, b = (rad(29 * (2 * k / t - 1)) for k in (i, i + 1)); r = far(13.16)
        m.quad("ribbon", (r * sin(a), y(-.02), r * cos(a)), (r * sin(b), y(-.02), r * cos(b)), (r * sin(b), y(-1.02), r * cos(b)), (r * sin(a), y(-1.02), r * cos(a)), (sin((a + b) / 2), 0, cos((a + b) / 2)), i / t, 0, (i + 1) / t, 1)
    place(m)


COOKIES = [("#f1d4ac", "#ddb48c", "#d7a379"), ("#efafbe", "#dc90ac", "#d4869d"), ("#cebde0", "#b6a1cb", "#b39bc1"), ("#f7debd", "#e8c199", "#e4b28a"), ("#f4c4ca", "#e9a2b5", "#dc96a9"), ("#d8cde8", "#b9b0d6", "#b7a7ce")]
SEAM = rgb("#c096a8")


def border():
    """The plaza's edge from the inside out: gold lines, one course of cookies, white icing."""
    w, h = 288, 164; im = Image.new("RGB", (w, h), SEAM); d = ImageDraw.Draw(im); y = 0
    for c, k in ((MILK, 4), (mix(BUTTER, PLUM, .18), 2), (BUTTER, 8), (mix(BUTTER, PLUM, .3), 2), (MILK, 5), (mix(MILK, PLUM, .3), 1)): d.rectangle([0, y, w, y + k - 1], fill=c); y += k
    order = (0, 4, 2, 3, 1, 5); g = 0
    for j, (wide, high) in enumerate(((72, 53), (72, 53))):
        for i in range(-1, 5):
            x = i * wide + (j % 2) * wide // 2; c = COOKIES[order[(i % 4 + j * 2) % 6]]; biscuit(d, x + 2, y + 2, x + wide - 2, y + high - 1, c); g += 1
        y += high
    d.rectangle([0, y, w, y + 2], fill=mix(GOLD, PLUM, .35)); d.rectangle([0, y + 3, w, y + 7], fill=GOLD); y += 8
    d.rectangle([0, y, w, h], fill=MILK); d.rectangle([0, y, w, y + 2], fill=(255, 250, 240)); d.rectangle([0, h - 5, w, h], fill=mix(MILK, PLUM, .14)); d.rectangle([0, h - 2, w, h], fill=mix(MILK, PLUM, .62)); return im


def biscuit(d, x0, y0, x1, y1, c, r=8):
    base, edge, pit = (rgb(q) for q in c); d.rounded_rectangle([x0, y0, x1, y1], r, fill=edge); d.rounded_rectangle([x0, y0, x1 - 2, y1 - 3], r, fill=mix(base, (255, 255, 255), .38)); d.rounded_rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 3], r - 1, fill=base)
    for u in (.24, .76):
        for v in (.28, .70): px, py = x0 + (x1 - x0) * u, y0 + (y1 - y0) * v; d.rectangle([px - 1, py - 1, px + 1, py + 1], fill=pit)


def filled(name, dark=False):
    """A picture without gaps at its upper edge; dark: a plum post that keeps its golden cap."""
    a = np.asarray(PICS[name][1]).copy(); h, w = a.shape[:2]
    for x in range(w):
        k = np.flatnonzero(a[:, x, 3] > 0); a[:k[0], x] = a[k[0], x]
    if dark: q = a[round(h * .30):, :, :3].astype(float); g = q.mean(-1, keepdims=True) / 255; a[round(h * .30):, :, :3] = np.clip(np.array(PLUM) * (.45 + .95 * g), 0, 255)
    return Image.fromarray(a)


def post(m, x, y, z, base=False, dark=False):
    prof = [(0, 1.06), (.10, 1.03), (.125, .95), (.10, .885), (.175, .88), (.175, .755), (.146, .75), (.146, 0)]; pic("fence_post"); t = pic("post_dark" if dark else "post_gold", 0, lambda: filled("fence_post", dark)); m.spin(t, [(r * K, y + v * K) for r, v in prof], x, z, 7, lambda q: 1 - (q - y) / K / 1.06)
    m.spin(INK, [(0, y + 1.10 * K), (.13 * K, y + .95 * K), (.18 * K, y + .88 * K), (.15 * K, y)], x, z, 7, grow=.28)
    if base: m.spin(flat(ROSE), [(.21 * K, y + .2 * K), (.21 * K, y)], x, z, 7)


def pink_rail():
    """The railing of the stairs: like the fence, with a pink lower rail."""
    a = np.asarray(PICS["fence_rail"][1]).copy(); c = a[..., :3].astype(int); k = (a[..., 3] > 0) & (np.abs(c - (125, 66, 80)).sum(-1) < 40); a[k, :3] = mix(ROSE, PINK, .55); return Image.fromarray(a)


def rails(m, a, b, out, u1=1.0):
    """One bay of white railing between two points."""
    pic("fence_rail"); t = pic("stair_rail", 0, pink_rail); h = .86 * K; a, b = np.array(a, float), np.array(b, float); up = np.array([0, h, 0])
    m.sheet(t, a + up, b + up, b, a, out, 0, 0, u1, 1)
    s = np.cross(b - a, (0, 1, 0)); s = s / np.linalg.norm(s) * .95; y = np.array([0, .86 * K + .02, 0]); m.quad(flat(MILK), a + y - s, b + y - s, b + y + s, a + y + s, (0, 1, 0))


def fences():
    m = Model("fence"); r = far(12.54); bay = 24.6 / r
    for a0, a1 in FENCES:
        a0, a1 = rad(a0), rad(a1); n = max(1, round((a1 - a0) / bay))
        for i in range(n + 1): g = a0 + (a1 - a0) * i / n; post(m, r * sin(g), .4, r * cos(g))
        for i in range(2 * n):
            p, q = (a0 + (a1 - a0) * k / 2 / n for k in (i, i + 1)); u = i % 2 * .5; A, B = ((r * sin(g), r * cos(g)) for g in (p, q)); h = .86 * K; o = (sin(p), 0, cos(p))
            m.sheet(pic("fence_rail"), (A[0], h + .4, A[1]), (B[0], h + .4, B[1]), (B[0], .4, B[1]), (A[0], .4, A[1]), o, u, 0, u + .5, 1)
            m.quad(flat(MILK), *((k * sin(g), .86 * K + .42, k * cos(g)) for k, g in ((r - .95, p), (r - .95, q), (r + .95, q), (r + .95, p))), (0, 1, 0))
    place(m)


def stairs():
    """One flight, going south: every step is a row of whole cookies on a caramel core; placed five times."""
    m = Model("stairs"); w = 1.68 * K; edge, run, drop = steps(); core = flat(mix(JOINT, PLUM, .10)); under = flat(mix(JOINT, PLUM, .48)); wall = pic("wood", 0, wood); n = 0
    z0, (z1, y) = STEPS[0], edge[0]; m.quad(flat(MILK), (-w, y, z0), (w, y, z0), (w, y, z1), (-w, y, z1), (0, 1, 0)); m.box(flat(mix(MILK, PLUM, .10)), -SPAN * K, SPAN * K, y - .95, y, z1 - 1.2, z1 + .5, flat(mix(MILK, (255, 255, 255), .5)), "flrt")
    for i, (z, y) in enumerate(edge):
        low = y - drop; end = z + run if i < FLIGHT else z
        m.quad(under, (-w, y - .5, z), (w, y - .5, z), (w, low - .5, z), (-w, low - .5, z), (0, 0, 1))
        if i < FLIGHT:
            m.quad(core, (-w, low - .5, z), (w, low - .5, z), (w, low - .5, end), (-w, low - .5, end), (0, 1, 0))
            for a, b in course(i):
                n += 1
                if max(abs(a), abs(b)) > CARPET + .5: block(m, a, b, z + .05, end + .5, low, .95, ORDER[(n * 3 + i) % 14], nose=True)
    for q in (-1, 1):
        m.quad(wall, (q * w, .1, STEPS[0]), (q * w, .1, edge[0][0]), (q * w, -26, edge[0][0]), (q * w, -26, STEPS[0]), (q, 0, 0), 0, 0, .12, 1)
        for i, (z, y) in enumerate(edge[:-1]): m.quad(wall, (q * w, y - drop - .5, z), (q * w, y - drop - .5, z + run), (q * w, -26, z + run), (q * w, -26, z), (q, 0, 0), .12 + i * .11, 0, .23 + i * .11, 1)
    # the carpet goes down step by step
    path = carpet_path(); t = pic("carpet", 0, carpet); at = [0.0]
    for (za, ya), (zb, yb) in zip(path, path[1:]): at.append(at[-1] + math.hypot(zb - za, yb - ya))
    for i, ((za, ya), (zb, yb)) in enumerate(zip(path, path[1:])): m.quad(t, (-CARPET, ya, za), (CARPET, ya, za), (CARPET, yb, zb), (-CARPET, yb, zb), (0, 0, 1) if i % 2 else (0, 1, 0), 0, at[i] / at[-1], 1, at[i + 1] / at[-1])
    place_stairs(m)


def bridge(end):
    """Rows of cookies straight across the bridge, every second row moved by half a cookie."""
    m = Model(f"bridge_{end:.0f}"); w = 1.68 * K; y = BANK + .45; z = STEPS[1]; rows = max(1, round((end - z) / (.90 * K))); deep = (end - z) / rows; n = 0
    m.quad(flat(JOINT), (-w, y - .35, z), (w, y - .35, z), (w, y - .35, end), (-w, y - .35, end), (0, 1, 0))
    for q in (-1, 1): m.quad(pic("deck_side", 0, deck_side), (q * w, y - .2, z), (q * w, y - .2, end), (q * w, y - .2 - 68 / ART_PX, end), (q * w, y - .2 - 68 / ART_PX, z), (q, 0, 0)); m.quad(flat(mix(PLUM, ROSE, .20)), (q * w, y - 7, z), (q * w, y - 7, end), (q * w, -26, end), (q * w, -26, z), (q, 0, 0))
    for i in range(rows):
        line = course(i + FLIGHT)
        for k, (a, b) in enumerate(line):
            n += 1; deco = {5: "heart", 11: "star", 17: "star", 24: "heart"}.get(n % 27, "") if b - a > .9 * K else ""; block(m, a, b, z + deep * i + .17, z + deep * (i + 1) - .17, y + .17, 1.0, ORDER[(n * 3 + i) % 14], deco, "l" if k == 0 else "r" if k == len(line) - 1 else "")
    e = 1.52 * K
    for q in (-1, 1):
        z = STEPS[1] + 6
        while z < end - 4:
            post(m, q * e, y, z, dark=True)
            if z + 25 < end: m.sheet(pic("rope", 0, rope), (q * e, y + .80 * K, z), (q * e, y + .80 * K, z + 25), (q * e, y, z + 25), (q * e, y, z), (q, 0, 0))
            z += 25
    return m


def place_stairs(m):
    e = 1.52 * K; y = BANK + .45; low = steps()[0][-1][1]                  # the lower posts stand on the last step
    for q in (-1, 1):
        post(m, q * e, .62, STEPS[0] + 1.6, True); post(m, q * e, low, STEPS[1] - 1.8, True)
        for i in range(2):
            za, zb = (STEPS[0] + 1.6 + (STEPS[1] - 3.4 - STEPS[0]) * k / 2 for k in (i, i + 1)); ya, yb = (.62 + (low - .62) * k / 2 for k in (i, i + 1)); rails(m, (q * e, ya, za), (q * e, yb, zb), (q, 0, 0), .66)
    made = {}
    for k, a in ENTRIES.items(): place(m, a=rad(a)); place(made.setdefault(BRIDGES[k], bridge(BRIDGES[k])) if BRIDGES[k] not in made else made[BRIDGES[k]], a=rad(a))
    g = Model("gate"); pic("gate"); hw, hh = size("gate")[0] / 2 / ART_PX, size("gate")[1] / ART_PX
    for z, o in ((230.6, 1), (228.2, -1)): g.sheet("gate", (-hw, y + hh, z), (hw, y + hh, z), (hw, y, z), (-hw, y, z), (0, 0, o), *((0, 0, 1, 1) if o > 0 else (0, 0, 1, 1)))
    for k in ("north_west", "north_east"): place(g, a=rad(ENTRIES[k]))
    for k in ("north_west", "north_east"):
        for z in (187, 215):
            for q in (-1, 1): a = rad(ENTRIES[k]); x_, z_ = q * (e + 5) * cos(a) + z * sin(a), -q * (e + 5) * sin(a) + z * cos(a); lamp(x_, y - 1, z_, 1)


def lamp(x, y, z, lantern):
    name = "lamp" if lantern else "starlamp"; pic(name, 1); high = size(name)[1] / ART_PX; card(name, x, y, z, high); LIGHTS.append((x, z + 6, 52, .62, y + high * .80, 13))


def furniture(blocks):
    m = Model("beds"); n = 0; r = np.random.default_rng(8)
    order = ("blue", "rose", "lavender", "white", "cream", "rose", "lavender2", "blue", "cream", "lavender", "rose", "white")
    for a0, a1 in BEDS:
        r0, r1 = far(11.04), far(12.0); A0, A1 = rad(a0), rad(a1); k = max(3, round((A1 - A0) * 127 / 11)); wall = pic("bed", 0, bed); high = 4.7
        for i in range(k):
            p, q = A0 + (A1 - A0) * i / k, A0 + (A1 - A0) * (i + 1) / k; g = (p + q) / 2; P = lambda d, y, h: (d * sin(h), y, d * cos(h))
            for d, o in ((r0, -1), (r1, 1)): m.quad(wall, P(d, high, p), P(d, high, q), P(d, 0, q), P(d, 0, p), (o * sin(g), 0, o * cos(g)))
            m.quad(flat(rgb("#2c5d4b")), P(r0, high - .4, p), P(r0, high - .4, q), P(r1, high - .4, q), P(r1, high - .4, p), (0, 1, 0))
            for d in (r0, r1 - 1.2): m.quad(flat(MILK), P(d, high, p), P(d, high, q), P(d + 1.2, high, q), P(d + 1.2, high, p), (0, 1, 0))
        for g in (A0, A1): m.quad(wall, *((d * sin(g), y, d * cos(g)) for d, y in ((r0, high), (r1, high), (r1, 0), (r0, 0))), (cos(g) * (1 if g == A1 else -1), 0, -sin(g) * (1 if g == A1 else -1)))
        c = round((A1 - A0) * 127 / 6.4)
        for i in range(c):
            for j, d in enumerate((r0 + 2.6, r0 + 6.0, r1 - 2.4)):
                if (i + j) % 3 == 2: continue
                g = A0 + (A1 - A0) * (i + .6 + (j % 2) * .3) / (c + .3); name = "flower_" + order[int((g * 127 + 900) // 19) % len(order)]; card(name, d * sin(g), high - 1.2, d * cos(g), (9.4 if "lav" not in name else 11) * r.uniform(.92, 1.06))
    place(m)
    for a, d, col in BENCHES:
        X, Z = polar(far(d), a); place(bench(rgb("#91dbc4") if col == "mint" else PINK, col), X, Z, a=rad(a + 180)); blocks.append(("box", X, Z, 25, 10, rad(a + 180)))
    for a, d, kind in LAMPS:
        x, z = polar(far(d), a); lamp(x, .4, z, kind); blocks.append(("disc", x, z, 4.5))


def bench(c, name):
    """A bench to sit on with the tree in view; the heart sits on its back, towards the flowers."""
    m = Model("bench_" + name); wood_ = flat(mix(ROSE, PLUM, .45)); leg = flat(mix(PLUM, (90, 90, 130), .35)); back = pic("bench_back_" + name, 0, lambda: bench_back(c))
    def part(t, x0, x1, y0, y1, z0, z1, top, e=.38): m.box(t, x0, x1, y0, y1, z0, z1, top); m.box(INK, x0 - e, x1 + e, y0 - e, y1 + e, z0 - e, z1 + e)
    for z0, z1 in ((-2.3, .5), (1.0, 3.8)): part(wood_, -11.2, 11.2, 4.7, 5.6, z0, z1, flat(mix(PINK, (255, 255, 255), .25)))
    part(back, -11.2, 11.2, 6.5, 10.9, -3.7, -3.0, flat(c)); part(flat(MILK), -11.4, 11.4, 10.9, 11.7, -3.9, -2.8, flat(mix(MILK, (255, 255, 255), .5)))
    for s in (-1, 1):
        x = s * 10.4; part(leg, x - .5, x + .5, 0, 6.6, -3.8, -2.9, leg); part(leg, x - .5, x + .5, 0, 7.6, 2.4, 3.3, leg); part(flat(BUTTER), x - .7, x + .7, 7.6, 8.4, -3.0, 3.8, flat(mix(BUTTER, (255, 255, 255), .4)))
        m.spin(flat(GOLD), [(0, 13.2), (.85, 12.7), (.85, 11.9), (.5, 11.7)], s * 11, -3.35, 7); m.spin(INK, [(0, 13.6), (1.2, 12.8), (1.2, 11.8)], s * 11, -3.35, 7)
    return m


def bench_back(c, w=110, h=22):
    im = Image.new("RGBA", (w, h), (*c, 255)); d = ImageDraw.Draw(im); line = (*mix(c, PLUM, .42), 255)
    d.rectangle([0, 0, w, 1], fill=(*mix(c, (255, 255, 255), .45), 255)); d.rectangle([0, h - 3, w, h], fill=(*mix(c, PLUM, .24), 255)); d.line([0, 11, w, 11], fill=line); d.line([0, 12, w, 12], fill=(*mix(c, (255, 255, 255), .35), 255))
    for r, q in ((9, mix(ROSE, PLUM, .35)), (7.6, ROSE), (4.6, BUTTER)):
        d.polygon([(w / 2 + r * sin(t) ** 3, 10.6 - r * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16) for t in np.linspace(0, 2 * pi, 40)], fill=(*q, 255))
    return im


def bed():
    im = Image.new("RGB", (54, 23), PINK); d = ImageDraw.Draw(im); d.rectangle([0, 0, 54, 3], fill=MILK); d.rectangle([0, 4, 54, 4], fill=mix(PINK, PLUM, .5)); d.rectangle([0, 16, 54, 23], fill=COOKIE); d.rectangle([0, 16, 54, 16], fill=mix(COOKIE, PLUM, .5)); d.rectangle([0, 22, 54, 23], fill=mix(COOKIE, PLUM, .6)); d.rectangle([0, 5, 54, 5], fill=mix(PINK, (255, 255, 255), .4)); return im


def shore(x, z):
    """Height of the snow islands and the river bed."""
    d = max(r - math.hypot(x - a, z - b) for a, b, r in ISLANDS); t = min(1, max(0, (d + 12) / 14)); return BED + (BANK - .8 - BED) * t * t * (3 - 2 * t)


def on_bridge(x, z, wide=1.68 * K + 1):
    """Distance along the nearest stairs, or None."""
    for a in ENTRIES.values():
        o, t = x * sin(rad(a)) + z * cos(rad(a)), x * cos(rad(a)) - z * sin(rad(a))
        if abs(t) <= wide and o > INNER: return o
    return None


def winter():
    r = np.random.default_rng(41); done = []; kinds = ("wood_rose", "wood_fir", "wood_blue", "wood_fir", "wood_grape", "wood_fir"); edge = HALF / SIZE - 5
    free = lambda x, z, rim_, lane, gap: max(abs(x), abs(z)) < edge and math.hypot(x, z) > RAD + rim_ and on_bridge(x, z, lane) is None and all(math.hypot(x - u, z - v) > gap * (.8 if s_ else 1) for u, v, s_ in done)
    for i, (a, b, q) in enumerate(ISLANDS):
        for _ in range(round(q * 6)):
            g, d = r.uniform(0, 2 * pi), q * math.sqrt(r.uniform(0, 1)) - 6; x, z = a + d * cos(g), b + d * sin(g)
            if not free(x, z, 22, 34, 27): continue
            k = kinds[len(done) % 6]; done.append((x, z, False)); s = r.uniform(.92, 1.22); card(k, x, BANK - 1.5, z, size(pic(k, 1))[1] / ART_PX * s)
        for _ in range(110):                                  # snowy bushes along the shore
            g = r.uniform(0, 2 * pi); d = q - 4 - r.uniform(0, 6); x, z = a + d * cos(g), b + d * sin(g)
            if any(math.hypot(x - u, z - v) < w - 12 for u, v, w in ISLANDS if (u, v) != (a, b)) or not free(x, z, 12, 27, 14): continue
            done.append((x, z, True)); card(f"drift{len(done) % 4}", x, BANK - 1.2, z, r.uniform(10, 14))


def layout():
    blocks = [("disc", 0, 0, 4.14 * K + 2.5)]
    rim(); christmas_tree(); fences(); stairs(); furniture(blocks); winter()
    for k, (x, z, a) in HOMES.items():
        house(k); q = HOUSES[k]; blocks.append(("box", x, z, q["w"] * K + 9, q["d"] * K + 9, rad(a)))
        c, s = cos(rad(a)), sin(rad(a)); o = (q["d"] / 2 + .5) * K; blocks.append(("box", x + o * s, z + o * c, 3.1 * K, 1.2 * K, rad(a)))
        for t in (-1, 1): u, v = t * 1.95 * K, (q["d"] / 2 + .62) * K; blocks.append(("disc", x + u * c + v * s, z - u * s + v * c, 5))
    place(CARDS)
    return blocks


def solids():
    """The tree and the houses, for the camera: they fade when it comes closer than r + near and is not above them.

    base: the tree keeps everything below it (foot and presents); behind a house everything below it reaches
    `rail` less far, which spares the railing. box: half the width, how far back and front, rail, turn.
    """
    u = lambda v: round(v * PLUSH, 2)
    out = [dict(at=[0, 0], r=u(4.7), base=u(2.05), top=u(12.7), near=u(1.9))]
    for k, (x, z, a) in HOMES.items():
        q = HOUSES[k]; w, d = q["w"], q["d"]; out.append(dict(at=[u(x / K), u(z / K)], r=u(math.hypot(w, d) / 2 + .5), floor=u(.08), base=u(1.25), top=u(8), near=u(1), box=[u(w / 2 + .55), u(d / 2 + .45), u(d / 2 + 1.05), u(.19), a]))
    return out


def doors():
    out = {}
    for k, (x, z, a) in HOMES.items(): o = (HOUSES[k]["d"] / 2 + 1.43) * K + 3; out[k] = (x + o * sin(rad(a)), z + o * cos(rad(a)))
    return out


# ------------------------------------------------------------ ground --------
def terrain():
    """Ground tiles and the heights people walk on, both in map units."""
    heights = np.zeros((N, N, 4), "<f4"); top = np.zeros((N, N), bool); q = 1 / SIZE
    for j in range(N):
        for i in range(N):
            x, z = i * 10 - HALF, j * 10 - HALF; near = math.hypot(max(x, min(0, x + 10)), max(z, min(0, z + 10))) * q
            top[j, i] = near < INNER + 1.5
            for k, (a, b) in enumerate(((0, 0), (10, 0), (0, 10), (10, 10))): heights[j, i, k] = 0 if top[j, i] else -shore((x + a) * q, (z + b) * q) * SIZE
    alt = np.zeros((2 * N, 2 * N, 4), "<f4"); slope = lambda o: .45 + BANK * min(1, max(0, (o - STEPS[0]) / (STEPS[1] - STEPS[0])))
    def y(x, z):
        if math.hypot(x, z) < RAD - 1: return .4 if math.hypot(x, z) > INNER else 0
        o = on_bridge(x, z); return shore(x, z) if o is None else slope(o)
    for j in range(2 * N):
        for i in range(2 * N):
            x, z = (i * 5 - HALF) * q, (j * 5 - HALF) * q; h = 2.5 * q; o = on_bridge(x + h, z + h, 1.68 * K); d = math.hypot(x + h, z + h)
            for k, (a, b) in enumerate(((0, 0), (5 * q, 0), (0, 5 * q), (5 * q, 5 * q))):
                if d < RAD - 1: v = .4 if d > INNER else 0.0
                elif o is not None: v = slope(max((x + a) * sin(rad(g)) + (z + b) * cos(rad(g)) for g in ENTRIES.values()))      # the whole cell belongs to the stairs, so measure along them
                else: v = y(x + a, z + b)
                alt[j, i, k] = -v * SIZE
    return heights, alt, top


def walk_mask(blocks):
    c = ((np.arange(2 * N) + .5) * 5 - HALF) / SIZE; X, Z = np.meshgrid(c, c); R_ = np.hypot(X, Z); A = np.degrees(np.arctan2(X, Z)); ok = R_ < RAD - 8
    for a0, a1 in BEDS: ok &= ~((R_ > far(11.04) - 3) & (((A > a0 - 1.5) & (A < a1 + 1.5)) | ((A + 360 > a0 - 1.5) & (A + 360 < a1 + 1.5))))
    lane = np.zeros_like(ok)
    for k, a in ENTRIES.items(): o, t = X * sin(rad(a)) + Z * cos(rad(a)), X * cos(rad(a)) - Z * sin(rad(a)); lane |= (np.abs(t) < 13.5) & (o > INNER) & (o < WALK[k])
    ok |= lane
    for kind, x, z, *r in blocks:
        if kind == "disc": hit = np.hypot(X - x, Z - z) < r[0]
        else: w, h, a = r; u, v = (X - x) * cos(a) - (Z - z) * sin(a), (X - x) * sin(a) + (Z - z) * cos(a); hit = (np.abs(u) < w / 2) & (np.abs(v) < h / 2)
        ok &= ~hit
    n, lab = cv2.connectedComponents(ok.astype("u1"), connectivity=4); at = lambda x, z: (int((z + HALF) / 5), int((x + HALF) / 5)); home = lab[at(*NPCS["arrival"])]; assert home, "arrival point is blocked"; ok = lab == home
    ends = {k: polar(WALK[k] - 8, a) for k, a in ENTRIES.items()}
    for name, (x, z) in {**NPCS, **{k: (x * SIZE, z * SIZE) for k, (x, z) in {**doors(), **ends}.items()}}.items(): assert ok[at(x, z)], f"{name} is blocked"
    return ok


def cookies(X, Z, fix, at, cell, seed, us, vs, inside=lambda x, z: True):
    """The cookie floor, drawn for the layout points X, Z: cookies on the diagonal with a baked rim, crumbs and
    small holes; some carry a star or a heart. at maps a layout point to the picture; cell(i, j) names a cookie,
    so a floor can repeat; fix stretches the cookies a little until they fit."""
    S = K; D = 2 ** -.5; dice = np.random.default_rng(seed); P, Q = (X + Z) * D, (X - Z) * D; sx, sy = 1.34 * S * fix, .899 * S * fix; j = np.round(Q / sy).astype(int); off = (j % 2) / 2; i = np.round(P / sx - off).astype(int); a, b = P - (i + off) * sx, Q - j * sy
    table = lambda q: (lambda i, j: q[(j + 40) % 80, (i + 40) % 80]); kinds, luck, tone = table(dice.choice(6, (80, 80), p=np.array([24, 16, 12, 20, 17, 11]) / 100)), table(dice.random((80, 80))), table(dice.uniform(-1, 1, (80, 80))); ij = cell(i, j)
    hw, hh, r = .670 * S * fix - .20, .4495 * S * fix - .20, .15 * S; qx, qy = np.abs(a) - hw + r, np.abs(b) - hh + r; d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    kind = kinds(*ij); pal = np.array([[mix(rgb(q), rgb("#f3cfcb"), .20) for q in k] for k in COOKIES], float); base, edge = pal[kind, 0], pal[kind, 1]; white, plum = np.array([255., 255, 255]), np.array(PLUM, float); over = lambda c, m, q, k: np.where(m[..., None], c * (1 - k) + q * k, c)
    # lit from the west and the south, like everything else
    lit = np.where(np.abs(b) * hw > np.abs(a) * hh, -b, -a); w = tone(*ij)[..., None]; body = np.where(w > 0, base * (1 - .16 * w) + white * .16 * w, base * (1 + .14 * w) - edge * .14 * w)
    out = np.where((d < 0)[..., None], body, np.array(SEAM, float)); out = over(out, (d > -1.55) & (d < 0), edge, .30); out = over(out, (d > -.95) & (d < 0) & (lit > 0), white, .30); out = over(out, (d > -.55) & (d < 0) & (lit > 0), white, .24)
    out = np.where(((d > -.75) & (d < 0) & (lit <= 0))[..., None], edge, out); out = over(out, (d > -.32) & (d < 0) & (lit <= 0), plum, .18); out = np.where(((d >= 0) & (d < .34) & (lit <= 0))[..., None], np.array(mix(SEAM, PLUM, .12), float), out)
    crumb = np.random.default_rng(seed + 1).random(X.shape); out = over(out, (d < -1.2) & (crumb < .012), edge, .55); out = over(out, (d < -1.2) & (crumb > .990), white, .40)
    im = Image.fromarray(np.clip(out, 0, 255).astype("u1")); g = ImageDraw.Draw(im)
    star = [(cos(.72 * pi + k * pi / 5) * (.52 if k % 2 else 1), sin(.72 * pi + k * pi / 5) * (.52 if k % 2 else 1)) for k in range(10)]
    heart = [(sin(-t) ** 3, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16) for t in np.linspace(0, 2 * pi, 27)[:-1]]
    for v in vs:
        for u in us:
            p, q = (u + (v % 2) / 2) * sx, v * sy; x, z = (p + q) * D, (p - q) * D
            if not inside(x, z): continue
            c = cell(u, v); k = kinds(*c); deco = luck(*c); w = lambda shape, s, dx=0, dz=0: [at(x + e * s + dx, z - f * s + dz) for e, f in shape]
            if deco < .08: c_ = MILK if deco > .028 else BUTTER; g.polygon(w(star, 2.7, .1, .35), fill=mix(c_, PLUM, .34)); g.polygon(w(star, 2.35), fill=c_); g.polygon(w(star, 1.25, -.15, -.2), fill=mix(c_, (255, 255, 255), .55))
            elif deco < .15: g.polygon(w(heart, 2.4, .1, .35), fill=mix(MILK, PLUM, .34)); g.polygon(w(heart, 2.05), fill=MILK); g.polygon(w(heart, 1.0, -.2, -.3), fill=(255, 252, 246))
            elif deco > .30:
                for e in (-.319, .319):
                    for f in (-.178, .178): pp, qq = p + e * S, q + f * S; cx, cy = at((pp + qq) * D, (pp - qq) * D); g.rectangle([cx - 1, cy - 1, cx + 1, cy + 1], fill=tuple(int(t) for t in pal[k, 2] * .90)); g.line([cx - 1, cy - 1, cx + 1, cy - 1], fill=mix(tuple(int(t) for t in pal[k, 2]), PLUM, .30)); g.line([cx - 1, cy + 2, cx + 1, cy + 2], fill=mix(rgb(COOKIES[k][0]), (255, 255, 255), .5))
    return im


def paint_ground():
    n = (LAST - FIRST) * PX; c = ((np.arange(n) + .5) * 10 / PX + FIRST * 10 - HALF) / SIZE; X, Z = np.meshgrid(c, c); at = lambda x, z: ((x * SIZE + HALF - FIRST * 10) * PX / 10, (z * SIZE + HALF - FIRST * 10) * PX / 10)
    im = cookies(X, Z, 1, at, lambda i, j: (i, j), 960, range(-18, 19), range(-24, 25), lambda x, z: 58 < math.hypot(x, z) < INNER - 3)
    # the pink ring with stars around the tree
    R_ = np.hypot(X, Z); out = np.asarray(im).astype(float)
    for r0, r1, col in ((40, 56.2, SEAM), (40, 53.6, PINK), (47.2, 48.0, mix(GOLD, PLUM, .2)), (53.6, 54.05, mix(BUTTER, PLUM, .45)), (54.05, 55.1, BUTTER), (55.1, 55.7, MILK), (56.2, 56.8, BUTTER), (56.8, 57.1, SEAM)): out = np.where(((R_ >= r0) & (R_ < r1))[..., None], np.array(col, float), out)
    im = Image.fromarray(out.astype("u1")); g = ImageDraw.Draw(im)
    for k in range(40):
        t = k * pi / 20; x, z = 50.8 * sin(t), 50.8 * cos(t); s = 2.1 if k % 2 == 0 else 1.45; shape = [(sin(q * pi / 5 + t) * s * (.47 if q % 2 else 1), cos(q * pi / 5 + t) * s * (.47 if q % 2 else 1)) for q in range(10)]; g.polygon([at(x + e, z + f) for e, f in shape], fill=MILK if k % 2 == 0 else BUTTER)
    # spare corners hold snow and river bed
    for k, (u, v) in enumerate(SNOWS + BEDS_):
        q = np.random.default_rng(70 + k); y, x = np.mgrid[:PX, :PX] * 2 * pi / PX; f = np.sin(x + q.uniform(0, 6)) * np.sin(y + q.uniform(0, 6)) + .6 * np.sin(2 * x + y + q.uniform(0, 6)) + .4 * np.sin(3 * y - x)
        tones = [rgb(h) for h in (("#dfe8fb", "#e9f0ff", "#f6f9ff") if k < 4 else ("#6f86c4", "#7890cc", "#8199d2"))]; t = np.array(tones)[np.digitize(f, (-.75, .8))].astype("u1"); tile = Image.fromarray(t); w = ImageDraw.Draw(tile)
        if k < 4:
            for _ in range(3): a_, b_ = q.integers(4, PX - 5, 2); w.rectangle([a_, b_, a_ + 1, b_], fill=(255, 255, 255)); w.rectangle([a_, b_ + 1, a_ + 1, b_ + 1], fill=(205, 216, 244))
        im.paste(tile, (u * PX, v * PX))
    return im


SNOWS = [(0, 0), (1, 0), (0, 1), (1, 1)]
BEDS_ = [(LAST - FIRST - 1, 0), (LAST - FIRST - 2, 0)]


# ------------------------------------------------------------ output --------
LIGHT = dict(longitude=40, latitude=60, diffuse=[.10, .095, .08], ambient=[.915, .91, .925])


def world_triangles():
    out = []
    for m, x, y, z, a, s in PLACED:
        for t, chunks in m.parts.items():
            if t == INK: continue
            v = np.concatenate(chunks)[:, :3] * s; p = np.stack([v[:, 0] * cos(a) + v[:, 2] * sin(a) + x, v[:, 1] + y, -v[:, 0] * sin(a) + v[:, 2] * cos(a) + z], 1) * SIZE
            if PICS[t][0] == 1:                              # cards count as round shapes from above
                q = p.reshape(-1, 6, 3); lo, hi = q.min(1), q.max(1); r = (hi[:, 0] - lo[:, 0]) * (.10 if "lamp" in t else .42); g = np.arange(9) * pi / 4; e = np.stack([np.sin(g), 0 * g, np.cos(g)], 1); c = (lo + hi) / 2; c[:, 2] = lo[:, 2]
                parts = []
                for f in ((.2, .45, .7, .9) if "lamp" in t or "wood" in t else (.55,)):
                    k = c.copy(); k[:, 1] = lo[:, 1] + (hi[:, 1] - lo[:, 1]) * f; w = r * (1 if "lamp" not in t or f < .85 else 2.4) * (.3 if "wood" in t and f < .3 else 1)
                    parts += [np.stack([k, k + w[:, None] * e[i], k + w[:, None] * e[i + 1]], 1) for i in range(8)]
                p = np.concatenate(parts).reshape(-1, 3)
            out.append((t, p.reshape(-1, 3, 3)))
    return out


def shadow_map(tris, size_=1024):
    lo, la = rad(LIGHT["longitude"]), rad(LIGHT["latitude"]); L = np.array([-cos(la) * sin(lo), sin(la), cos(la) * cos(lo)]); k = size_ / (2 * HALF); c = (np.arange(size_) + .5) / k - HALF; X, Z = np.meshgrid(c, c); plaza = np.hypot(X, Z) < far(11.2) * SIZE; out = np.ones((size_, size_), "f4")
    see = {t: np.asarray(PICS[t][1])[..., 3].astype(float).mean() / 255 for t in PICS}
    for level, where in ((0, plaza), (BANK * SIZE, ~plaza)):
        im = np.zeros((size_, size_), "u1")
        for t, p in tris:
            if t in ("border", "ribbon", "carpet") or t.startswith("block") or see[t] < .30: continue
            q = p[p[:, :, 1].max(1) > level + 1]; y = np.maximum(q[:, :, 1] - level, 0); f = np.stack([q[:, :, 0] - L[0] / L[1] * y, q[:, :, 2] - L[2] / L[1] * y], -1)
            for poly in np.round((f + HALF) * k * 16).astype(np.int32): cv2.fillConvexPoly(im, poly, 255, cv2.LINE_8, 4)
        s = 1 - cv2.GaussianBlur(im, (0, 0), .9).astype("f4") / 255 * .33
        if level == 0:                                       # soft dark ring where the foot of the tree meets the floor
            s *= 1 - .10 * np.clip(1 - (np.hypot(X, Z) - 4.14 * PLUSH) / 6, 0, 1)
        out = np.where(where, s, out)
    return Image.fromarray((out * 255).astype("u1"))


def minimap(ground_im, tris, size_=512):
    k = size_ / (2 * HALF); c = (np.arange(size_) + .5) / k - HALF; X, Z = np.meshgrid(c, c); a = np.zeros((size_, size_, 3), "u1"); a[:] = rgb("#93a6e0"); R_ = np.hypot(X, Z)
    for x, z, r in (np.array(ISLANDS) * SIZE): a[np.hypot(X - x, Z - z) < r - 2] = rgb("#e6eeff")
    g = np.asarray(ground_im.resize((round((LAST - FIRST) * 10 * k),) * 2, Image.LANCZOS)); o = round(FIRST * 10 * k); big = np.zeros_like(a); big[o:o + len(g), o:o + len(g)] = g; inside = R_ < (INNER + 1) * SIZE; a[inside] = big[inside]; a = a.copy()
    mean = {}
    for t, (_, im) in PICS.items(): q = np.asarray(im).reshape(-1, 4); q = q[q[:, 3] > 127]; mean[t] = q[:, :3].mean(0) if len(q) else np.zeros(3)
    allp = [(p[:, 1].mean(), t, p) for t, ps in tris for p in ps if p[:, 1].max() > (.3 if t in ("border",) or "tread" in t else 2) or t.startswith("block") or t == "carpet"]
    for h, t, p in sorted(allp, key=lambda v: v[0]): cv2.fillConvexPoly(a, np.round((p[:, [0, 2]] + HALF) * k).astype(np.int32), tuple(float(min(255, v)) for v in mean[t] * min(1.1, .94 + max(0, h) / 400)))
    return Image.fromarray(a)


def water_frames(out, count=16, n=128):
    """Calm soda with long pale streaks, looping and tiling."""
    pal = np.array([rgb(c) for c in ("#86a0dc", "#93ade4", "#abc0ee", "#dbe8ff")], "u1"); r = np.random.default_rng(17); out.mkdir(parents=True, exist_ok=True)
    marks = [(r.integers(0, n), r.integers(0, n // 2) * 2, r.integers(6, 30), r.uniform(0, 2 * pi), r.choice([0, 2, 2, 3], p=[.3, .3, .25, .15])) for _ in range(210)]
    for i in range(count):
        t = 2 * pi * i / count; a = np.full((n, n), 1)
        for x, y, w, f, tone in marks:
            k = .5 + .5 * sin(t + f)
            if tone == 3 and k < .45: continue
            w_ = max(2, round(w * (.35 + .65 * k) * (.5 if tone == 3 else 1))); x0 = round(x + 3 * sin(t + f * 2)); a[y, np.arange(x0 - w_ // 2, x0 + w_ // 2) % n] = tone
            if tone == 2 and w > 18: a[(y + 1) % n, np.arange(x0 - w_ // 4, x0 + w_ // 3) % n] = tone
        Image.fromarray(pal[a]).save(out / f"w{i}.jpg", quality=90, subsampling=0)


PAD = 4                                                    # every picture repeats its edge, so smaller copies of a sheet stay clean


def sheets():
    """Pack the pictures into few sheets, so the whole city needs only a handful of draw calls.
    In a sheet 0 is empty, 204 solid and 255 shining: the edge of a picture then never passes through "shining"."""
    out, where = [], {}
    for sheet, wide in ((0, 2048), (1, 2048), (2, 24), (3, 2048), (4, 2576), (5, 2048)):
        names = sorted((k for k, (s, _) in PICS.items() if s == sheet and k in USED), key=lambda k: -size(k)[1]); x = y = row = 0; spots = []
        for k in names:
            w, h = size(k)
            if x + w + 2 * PAD > wide: x, y, row = 0, y + row, 0
            spots.append((k, x + PAD, y + PAD)); x += w + 2 * PAD; row = max(row, h + 2 * PAD)
        im = np.zeros((y + row, wide, 4), "u1")
        for k, u, v in spots:
            p = np.asarray(PICS[k][1]).copy(); q = p[..., 3].copy(); p[..., 3] = np.where(q == 204, 255, np.where(q > 127, 204, 0)); p[q <= 127] = 0; h, w = p.shape[:2]
            im[v - PAD:v + h + PAD, u - PAD:u + w + PAD] = np.pad(p, ((PAD, PAD), (PAD, PAD), (0, 0)), "edge"); where[k] = (len(out), u / wide, v / im.shape[0], w / wide, h / im.shape[0], .02 / wide, .02 / im.shape[0])
        out.append(Image.fromarray(im))
    return out, where


def calm(im, colours=128):
    """A sheet with one palette, the way a pixel artist keeps it. Halves the download, too."""
    a = np.asarray(im).copy(); q = Image.fromarray(a[..., :3][a[..., 3] > 0][None]).quantize(colours, Image.Quantize.MEDIANCUT, kmeans=1, dither=Image.Dither.NONE); a[..., :3][a[..., 3] > 0] = np.asarray(q.convert("RGB"))[0]; return Image.fromarray(a)


def save_png(im, path, colours=None):
    if colours: im = im.convert("RGB").quantize(colours, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    im.save(path, optimize=True)


def main():
    global USED
    blocks = layout(); USED = {t for m, *_ in PLACED for t in m.parts}
    ambient = json.loads((GAME / "assets/maps/prontera_plaza/ambient.json").read_text()); old = GAME / "assets/maps/prontera_plaza/sounds"; sounds = {p.name: p.read_bytes() for p in old.iterdir()} if old.exists() else {}
    if DEST.exists(): shutil.rmtree(DEST)
    (DEST / "models").mkdir(parents=True)
    if sounds: (DEST / "sounds").mkdir(); [(DEST / "sounds" / k).write_bytes(b) for k, b in sounds.items()]
    heights, alt, top = terrain(); heights.tofile(DEST / "heights.bin"); alt.tofile(DEST / "altitude.bin"); walk = walk_mask(blocks); walk.astype("u1").tofile(DEST / "walk.bin"); (DEST / "walls.bin").write_bytes(b"")
    ground_im = paint_ground(); save_png(ground_im, DEST / "atlas.png", 256); n = LAST - FIRST; cells = np.zeros((N, N, 8), "<f4"); e = .5 / (n * PX)
    for j in range(N):
        for i in range(N):
            a, b = (i - FIRST, j - FIRST) if top[j, i] else (SNOWS[(i * 7 + j * 5) % 4] if -heights[j, i].min() > (WATER - 5) * SIZE else BEDS_[(i + j) % 2])
            u0, u1, v0, v1 = a / n + e, (a + 1) / n - e, b / n + e, (b + 1) / n - e; cells[j, i] = u0, v0, u1, v0, u0, v1, u1, v1
    cells.tofile(DEST / "cells.bin")
    pages, where = sheets(); data, models, at = [], [], 0
    for m in MODELS:
        groups = {}
        for t, chunks in m.parts.items():
            page, u, v, w, h, ex, ey = where[t]; q = np.concatenate(chunks).copy(); q[:, 3] = u + ex + q[:, 3].clip(0, 1) * (w - 2 * ex); q[:, 4] = v + ey + q[:, 4].clip(0, 1) * (h - 2 * ey); groups.setdefault(page, []).append(q)
        meshes = []
        for page, q in sorted(groups.items()): q = np.concatenate(q) * (1, -1, -1, 1, 1); meshes.append(dict(tex=page, offset=at, count=len(q))); at += q.size; data.append(q)
        models.append(dict(file="candy/" + m.name, meshes=meshes))
    np.concatenate(data).astype("<f4").tofile(DEST / "models.bin")
    for i, im in enumerate(pages): save_png(calm(im), DEST / f"models/t{i}.png")
    instances = [dict(m=MODELS.index(m), pos=[round(x * SIZE, 3), round(-y * SIZE, 3), round(-z * SIZE, 3)], rot=[0, round(-math.degrees(a), 3), 0], scale=[round(s * SIZE, 5)] * 3) for m, x, y, z, a, s in PLACED]
    water = dict(level=round(-WATER * SIZE, 3), type=0, waveHeight=.25, waveSpeed=1.6, wavePitch=50, animSpeed=4, frames=16, shore=1, alpha=.96)
    text = lambda name, v: (DEST / name).write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    # lit: sheets with shining pixels; cards: pictures that face the player; outline: dark shell around the models; reach: farthest walk from the middle; solids: fade when the camera comes too near
    text("models.json", dict(textures=[f"models/t{i}.png" for i in range(len(pages))], models=models, instances=instances, water=water, light=LIGHT, lit=[0, 1, 3, 4, 5], cards=[1], outline=[2],
         lights=[[round(float(v * (1 if i == 3 else SIZE)), 2) for i, v in enumerate(q)] for q in LIGHTS], solids=solids(), reach=round(max(WALK.values()) * SIZE), edgeFog=4))
    water_frames(DEST / "water"); tris = world_triangles(); shadow = shadow_map(tris); shadow.save(DEST / "shadow.png", optimize=True)
    dark = 255 - np.asarray(shadow).astype(float); save_png(Image.fromarray(np.stack([dark * .30, dark * .13, dark * .86], -1).clip(0, 255).astype("u1")), DEST / "light.png")
    save_png(minimap(ground_im, tris), DEST / "minimap.png", 256); text("ambient.json", ambient)
    text("map.json", dict(name="prontera_plaza", source="scripts/candy-plaza/build.py", models="models.json", ambient="ambient.json", collision=dict(file="walk.bin", w=2 * N, h=2 * N), altitude=dict(file="altitude.bin", w=2 * N, h=2 * N), width=N, height=N, lightmapCell=6,
         atlas="atlas.png", cells="cells.bin", heights="heights.bin", walls="walls.bin", zoom=10, shadow="shadow.png", light="light.png", minimap="minimap.png", center=[0, 0]))
    size_ = [sum(k["count"] // 3 for k in m["meshes"]) for m in models]
    print(json.dumps(dict(triangles=sum(size_[k["m"]] for k in instances), sheets=[p.size for p in pages], models=len(MODELS), cards=sum(len(c) for c in CARDS.parts.values()), lights=len(LIGHTS), walk=int(walk.sum()), kb=sum(p.stat().st_size for p in DEST.rglob("*") if p.is_file()) // 1024)))


if __name__ == "__main__":
    main()
