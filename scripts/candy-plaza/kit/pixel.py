"""Turn parts of the Blender scene into pixel-art pictures: flat tones that lean violet
in the shade and warm in the light, and plum outlines wherever something stands in front."""
import ctypes
import math
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[2] / "assets-src/christmas-plaza/parts.npz"
_so = Path(tempfile.gettempdir()) / "candy_raster.so"
subprocess.run(["cc", "-O3", "-shared", "-fPIC", str(HERE / "raster.c"), "-o", str(_so), "-lm"], check=True)
_c = ctypes.CDLL(str(_so))
F = np.ctypeslib.ndpointer("f4", flags="C"); I = np.ctypeslib.ndpointer("i4", flags="C")
_c.raster.argtypes = [F, ctypes.c_int, ctypes.c_int, ctypes.c_int, I, F, F]

DATA = np.load(SOURCE)
NAME = [str(n) for n in DATA["names"]]; SHINE = DATA["shine"]
M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
M1i, M2i = np.linalg.inv(M1), np.linalg.inv(M2)


def lab(c):
    c = np.asarray(c, float); c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); return np.cbrt(np.maximum(c, 0) @ M1.T) @ M2.T


def rgb(q):
    c = np.clip((q @ M2i.T) ** 3 @ M1i.T, 0, 1); return np.where(c <= .0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - .055)


def hexlab(h): return lab([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


PX = 108                     # pixels per metre: two for every pixel of a character
BASE = lab(DATA["colours"]); PLUM = hexlab("#4a2a50")
# deepest shade, shade, own colour, light
STEP = np.array([[-.170, .016, -.046], [-.085, .009, -.026], [0, 0, 0], [.042, -.004, .012]])


class Part:
    def __init__(self, v, n, m, p): self.v, self.n, self.m, self.p = v, n, m, p
    def keep(self, w): return Part(self.v[w], self.n[w], self.m[w], self.p[w])
    def move(self, x=0, y=0, z=0): return Part(self.v + np.array([x, y, z], "f4"), self.n, self.m, self.p)
    def spin(self, a, x=0, z=0):
        """Turn around the upright line through (x, z)."""
        c, s = math.cos(a), math.sin(a); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]], "f4"); o = np.array([x, 0, z], "f4")
        return Part((self.v - o) @ R + o, self.n @ R, self.m, self.p)
    def only(self, *names): return self.keep(np.isin(self.m, [NAME.index(n) for n in names]))
    def drop(self, *names): return self.keep(~np.isin(self.m, [NAME.index(n) for n in names]))
    def pieces(self):
        """Box of every loose piece: number, low corner, high corner."""
        k = np.unique(self.p); lo = np.full((self.p.max() + 1, 3), 1e9); hi = -lo
        np.minimum.at(lo, self.p, self.v.min(1)); np.maximum.at(hi, self.p, self.v.max(1)); return k, lo[k], hi[k]
    def where(self, test):
        """Keep loose pieces for which test(low, high) holds."""
        k, lo, hi = self.pieces(); return self.keep(np.isin(self.p, k[test(lo.T, hi.T)]))


def part(*names):
    q = [(DATA[k + ".v"], DATA[k + ".n"].astype("f4") / 127, DATA[k + ".m"].astype(int), DATA[k + ".p"].astype(int)) for k in names]
    at, ps = 0, []
    for _, _, _, p in q: ps.append(p + at); at += p.max() + 1
    return Part(np.concatenate([a[0] for a in q]), np.concatenate([a[1] for a in q]), np.concatenate([a[2] for a in q]), np.concatenate(ps))


def draw(tri, w, h):
    n = len(tri); tri = np.ascontiguousarray(tri.reshape(n, 9), "f4"); id_ = np.empty(w * h, "i4"); z = np.empty(w * h, "f4"); ba = np.zeros(w * h * 2, "f4")
    _c.raster(tri, n, w, h, id_, z, ba); return id_.reshape(h, w), z.reshape(h, w), ba.reshape(h, w, 2)


def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)


def seen(caster, pos, L, cell=.05, bias=.07):
    """Which points are lit from direction L."""
    L = unit(L); a = unit(np.cross((0, 1, 0), L) if abs(L[1]) < .95 else (1, 0, 0)); b = np.cross(L, a); B = np.stack([a, b, L], 1)
    q = caster.v @ B; lo = q.reshape(-1, 3).min(0) - cell; hi = q.reshape(-1, 3).max(0) + cell; w, h = (int(math.ceil(k / cell)) + 1 for k in (hi - lo)[:2])
    t = q.copy(); t[..., :2] = (t[..., :2] - lo[:2]) / cell; z = draw(t, w, h)[1]
    p = pos @ B; x = ((p[..., 0] - lo[0]) / cell).astype(int); y = ((p[..., 1] - lo[1]) / cell).astype(int); ok = (x >= 0) & (x < w) & (y >= 0) & (y < h)
    return ~ok | (z[y.clip(0, h - 1), x.clip(0, w - 1)] < p[..., 2] + bias)


SKY = [(math.cos(a * 2.39996) * math.sqrt(1 - y * y), y, math.sin(a * 2.39996) * math.sqrt(1 - y * y)) for a, y in enumerate(np.linspace(.10, .97, 40))]
# brightness -> lightness, green-red, blue-yellow and how much colour is left; seven clean steps
RAMP = np.array([[.30, -.175, .018, -.050, .80], [.46, -.115, .012, -.036, .88], [.60, -.062, .007, -.020, .95], [.76, -.018, .002, -.006, 1.], [.92, .012, -.001, .004, 1.], [1.08, .036, -.003, .010, .98], [1.24, .058, -.005, .016, .94]])
GLOSSY = ("CK_gold", "CK_cherry", "CK_blue", "CK_soda", "CK_cassis", "CK_butter", "CK_raspberry", "CK_brass", "CK_teal", "bulb_milk", "bulb_sugar", "bulb_honey", "bulb_fondant")
SHINY = np.isin(NAME, GLOSSY)


def picture(p, project, w, h, light=(-.62, .62, .48), caster=None, gap=.13, outline=True, rim=True, over=3, depth=False, ao=True, sunny=1.0, bright=0.0, skin=None, thick=2, gloss=True):
    """p: what is drawn; project(points) -> pixel x, pixel y, depth in metres; caster: what throws shade;
    skin(at) -> change of colour per pixel, see skins.py; thick: width of the outlines in pixels."""
    caster = p if caster is None else caster; W, H = w * over, h * over
    t = np.stack(project(p.v), -1).astype("f4"); t[..., :2] *= over
    id_, z, ba = draw(t, W, H); hit = id_ >= 0; k = id_[hit]; b = ba[hit]; wt = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1)[..., None]
    lab_ = np.full((H, W), -1); lab_[hit] = p.m[k]; pc = np.full((H, W), -1); pc[hit] = p.p[k]; Q = np.zeros((H, W, 6), "f4"); Q[hit] = np.concatenate([(p.v[k] * wt).sum(1), (p.n[k] * wt).sum(1)], 1)
    # the most common subpixel wins, so every pixel has one clean material
    cell = lambda a: a.reshape(h, over, w, over).swapaxes(1, 2).reshape(h, w, over * over)
    q, zz, pp = cell(lab_), cell(z), cell(pc); same = (q[..., None] == q[..., None, :]).sum(-1); best = same.argmax(-1)
    win = np.take_along_axis(q, best[..., None], -1)[..., 0]; pw = np.take_along_axis(pp, best[..., None], -1)[..., 0]
    m = q == win[..., None]; many = m.sum(-1); dep = np.where(m, zz, 0).sum(-1) / many; dep[win < 0] = -1e6
    mean = np.stack([np.where(m, cell(Q[..., i]), 0).sum(-1) / many for i in range(6)], -1); on = win >= 0; mat = np.maximum(win, 0)
    pos, nor = mean[on][:, :3], mean[on][:, 3:]; nor = nor / (np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9); L = unit(light)
    sun = np.clip(nor @ L, 0, 1) * np.mean([seen(caster, pos + nor * .03 + np.array(o), L, .02, .05) for o in ((0, 0, 0), (.012, .012, 0), (-.012, 0, .012), (0, -.012, -.012))], 0)
    air = np.mean([seen(caster, pos + nor * .04, d, .035, .06) * np.clip(nor @ np.array(d) * .75 + .45, 0, 1) for d in SKY], 0) / .62 if ao else np.full(len(pos), .85)
    v = np.zeros((h, w)); v[on] = .60 * np.clip(air, 0, 1.15) + .60 * sun * sunny + bright; glow = SHINE[mat] & on
    # calm the shading within one material, then cut it into clean steps
    import cv2
    for _ in range(2):
        o = np.where(on, 1., 0); blur = cv2.GaussianBlur(v * o, (0, 0), 1.6) / np.maximum(cv2.GaussianBlur(o, (0, 0), 1.6), 1e-6); v = np.where(on & (np.abs(blur - v) < .14), blur, v)
    step = np.clip(np.abs(v[..., None] - RAMP[:, 0]).argmin(-1), 0, len(RAMP) - 1); step[glow] = 4; r = RAMP[step]
    c = BASE[mat] * np.stack([np.ones((h, w)), r[..., 4], r[..., 4]], -1) + r[..., 1:4]; shine = glow.copy()
    if skin is not None:
        k_, l_, h_ = p.pieces(); lo, hi = np.zeros((2, p.p.max() + 1, 3)); lo[k_], hi[k_] = l_, h_; at = dict(x=mean[..., 0], y=mean[..., 1], z=mean[..., 2], n=mean[..., 3:], mat=mat, on=on, lo=lo[np.maximum(pw, 0)], hi=hi[np.maximum(pw, 0)], px=1 / PX, glow=shine, across=np.broadcast_to((np.arange(w) + .5) / w, (h, w)), down=np.broadcast_to(((np.arange(h) + .5) / h)[:, None], (h, w)))
        c = skin(at, c)
    if gloss:                                                # small round highlights on sugar and metal
        eye = unit(np.asarray(L) + np.array([0, .42, 1.0])); spec = np.zeros((h, w)); spec[on] = nor @ eye; g = on & SHINY[mat] & (spec > .955) & (v > .7); c = np.where(g[..., None], c + (.075, 0, .005), c); c = np.where((g & (spec > .985))[..., None], c + (.07, 0, 0), c)
    if outline:
        front = np.zeros((h, w)); empty = np.zeros((h, w), bool); crease = np.zeros((h, w), bool)
        for ax in (0, 1):
            for s in [s for q_ in range(1, thick + 1) for s in (q_, -q_)]:
                nd, nm = np.roll(dep, s, ax), np.roll(mat, s, ax); e = np.ones((h, w), bool); cut = [slice(None)] * 2; cut[ax] = slice(0, s) if s > 0 else slice(s, None); e[tuple(cut)] = False
                d = np.where(e, dep - nd, 0); front = np.maximum(front, np.where(nd > -1e5, d, 0)); empty |= e & on & (nd < -1e5)
                if s == 1: crease |= e & on & (nd > -1e5) & (np.abs(d) < gap) & (nm != mat) & (np.abs(BASE[mat] - BASE[nm]).sum(-1) > .16)
        line = on & (front > gap); far = on & (front > gap * 3.2)
        c = np.where(crease[..., None] & ~line[..., None], c * .80 + PLUM * .20, c)
        c = np.where(line[..., None], c * .55 + PLUM * .45, c); c = np.where(far[..., None], c * .30 + PLUM * .70, c)
        if rim: c = np.where((on & empty)[..., None], c * .20 + PLUM * .80, c); shine &= ~empty
        shine &= ~line
    out = np.zeros((h, w, 4), "u1"); out[..., :3] = (rgb(c) * 255).round(); out[..., 3] = np.where(shine, 204, 255); out[~on] = 0
    im = Image.fromarray(out); return (im, dep, on) if depth else im


def ortho(right, up, toward, origin, px, w, h):
    """Straight view; origin is the point drawn at the bottom centre of the picture."""
    r, u, t = (np.asarray(k, float) for k in (right, up, toward)); o = np.asarray(origin, float)
    return lambda v: (w / 2 + (v - o) @ r * px, h - (v - o) @ u * px, (v - o) @ t)


def view(pitch, px, w, h, origin=(0, 0, 0), yaw=0.0):
    """From the south, looking down by pitch degrees."""
    a = math.radians(pitch); s, c = math.sin(yaw), math.cos(yaw)
    return ortho((c, 0, -s), (-s * math.sin(a), math.cos(a), -c * math.sin(a)), (s * math.cos(a), math.sin(a), c * math.cos(a)), origin, px, w, h)


def around(p, w, h, y0, y1, a0=0.0, a1=2 * math.pi):
    """Unroll p around the upright axis: left edge a0 (0 is south, growing to the east), top y1.
    Returns the part with copies across the seam and its projection."""
    a = np.arctan2(p.v[..., 0], p.v[..., 2]).astype(float); ref = a[:, :1]; a = ref + (a - ref + math.pi) % (2 * math.pi) - math.pi
    mid = a.mean(1, keepdims=True); a += np.round(((a0 + a1) / 2 - mid) / (2 * math.pi)) * 2 * math.pi
    turns = [k for k in (-1, 0, 1)]; q = Part(*(np.concatenate([x] * 3) for x in (p.v, p.n, p.m, p.p))); A = np.concatenate([a + k * 2 * math.pi for k in turns])
    r = np.hypot(q.v[..., 0], q.v[..., 2])
    def project(v): return (A - a0) / (a1 - a0) * w, (y1 - q.v[..., 1]) / (y1 - y0) * h, r
    return q, project
