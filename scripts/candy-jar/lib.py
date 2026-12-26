"""Helpers to draw small pixel sprites: everything is painted at S times the
final size and averaged down, so one sprite pixel is one art pixel."""
import os
from pathlib import Path
import tempfile

import numpy as np
from PIL import Image

ROOT = str(Path(__file__).resolve().parents[2])
SOURCE = ROOT + '/assets-src/candy-jar'                 # the backdrop and the title, kept as pictures
OUT = ROOT + '/ro-survivors-frontend-2026-12-02/minigames/candy-jar'
LOOK = os.environ.get('CANDY_JAR_LOOK') or tempfile.gettempdir()    # contact sheets, only to look at

S = 8


def hx(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255


def grid(w, h=None, s=S):
    """u, v in art pixels from the centre."""
    h = h or w
    x = (np.arange(w * s) + .5) / s - w / 2
    y = (np.arange(h * s) + .5) / s - h / 2
    return np.meshgrid(x, y)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, float)
    return a + (b - a) * (t[..., None] if t.ndim else t)


class Pic:
    """RGB + alpha at S times the size."""

    def __init__(self, w, h=None):
        self.w, self.h = w, h or w
        self.u, self.v = grid(self.w, self.h)
        self.rgb = np.zeros(self.u.shape + (3,))
        self.a = np.zeros(self.u.shape)

    def paint(self, color, mask):
        """Paint a colour (or an RGB field) where mask is 0..1."""
        m = np.clip(np.asarray(mask, float), 0, 1)
        c = np.broadcast_to(color, self.rgb.shape)
        out = m + self.a * (1 - m)
        k = np.divide(m, out, out=np.zeros_like(m), where=out > 0)
        self.rgb = self.rgb + (c - self.rgb) * k[..., None]
        self.a = out
        return self

    def tint(self, color, mask):
        """Colour what is already there, alpha unchanged."""
        m = np.clip(np.asarray(mask, float), 0, 1)
        self.rgb = self.rgb + (np.broadcast_to(color, self.rgb.shape) - self.rgb) * m[..., None]
        return self

    def outline(self, color, px=1.0, grow=False):
        """Darken the edge of the shape, inside it."""
        from scipy.ndimage import distance_transform_edt as edt
        d = edt(self.a > .5) / S
        self.tint(color, (d > 0) & (d <= px))
        return self

    def halo(self, color, px=1.0):
        """Add an edge outside the shape."""
        from scipy.ndimage import distance_transform_edt as edt
        d = edt(self.a <= .5) / S
        ring = (d > 0) & (d <= px)
        self.rgb[ring] = color
        self.a[ring] = 1
        return self

    def image(self, hard=True, levels=0):
        h, w = self.h, self.w
        pm = (self.rgb * self.a[..., None]).reshape(h, S, w, S, 3).mean((1, 3))
        a = self.a.reshape(h, S, w, S).mean((1, 3))
        rgb = np.divide(pm, a[..., None], out=np.zeros_like(pm), where=a[..., None] > 1e-4)
        if hard:
            a = (a >= .5).astype(float)
        if levels:
            rgb = np.round(rgb * levels) / levels
        out = np.dstack([rgb, a])
        return Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')


def ellipse(u, v, cx, cy, rx, ry, rot=0):
    x, y = u - cx, v - cy
    if rot:
        c, s = np.cos(rot), np.sin(rot)
        x, y = x * c + y * s, -x * s + y * c
    return np.hypot(x / rx, y / ry)


def polygon(u, v, pts):
    """Inside test of a polygon, even-odd."""
    inside = np.zeros(u.shape, bool)
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        cond = (y1 > v) != (y2 > v)
        with np.errstate(divide='ignore', invalid='ignore'):
            xi = (x2 - x1) * (v - y1) / (y2 - y1) + x1
        inside ^= cond & (u < xi)
    return inside


def heart(u, v, cx, cy, size):
    """Implicit heart, about `size` wide."""
    x = (u - cx) / (size * .5) * 1.12
    y = -(v - cy) / (size * .5) * 1.12 + .12
    return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0


def star(u, v, cx, cy, r, inner=.5, n=5, rot=-np.pi / 2, soft=0.):
    a = np.arctan2(v - cy, u - cx) - rot
    d = np.hypot(u - cx, v - cy)
    k = np.pi / n
    m = np.abs((a + k) % (2 * k) - k)
    # straight line between the outer tip and the inner corner
    x1, y1 = 1., 0.
    x2, y2 = inner * np.cos(k), inner * np.sin(k)
    px, py = np.cos(m), np.sin(m)
    den = px * (y2 - y1) - py * (x2 - x1)
    edge = (x1 * (y2 - y1) - y1 * (x2 - x1)) / np.where(np.abs(den) < 1e-6, 1e-6, den)
    return d <= r * (edge * (1 - soft) + soft * (inner + (1 - inner) * (.5 + .5 * np.cos(m * n))))


def noise(shape, scale, seed, octaves=1):
    from scipy.ndimage import zoom
    rng = np.random.default_rng(seed)
    out = np.zeros(shape)
    amp = 1.
    total = 0.
    for o in range(octaves):
        sc = scale / 2 ** o
        n = rng.random((int(shape[0] / sc) + 4, int(shape[1] / sc) + 4))
        z = zoom(n, sc, order=3)[:shape[0], :shape[1]]
        out += (z - .5) * amp
        total += amp
        amp *= .5
    return out / total


def sheet(images, scale=5, width=1500, bg=(58, 44, 92), gap=10):
    """Contact sheet for looking at sprites."""
    x = y = gap
    h = 0
    place = []
    for im in images:
        w1, h1 = im.width * scale, im.height * scale
        if x + w1 > width:
            x = gap
            y += h + gap
            h = 0
        place.append((im, x, y))
        x += w1 + gap
        h = max(h, h1)
    out = Image.new('RGBA', (width, y + h + gap), bg + (255,))
    for im, x, y in place:
        out.alpha_composite(im.resize((im.width * scale, im.height * scale), Image.NEAREST), (x, y))
    return out
