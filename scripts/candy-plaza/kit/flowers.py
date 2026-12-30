"""Pixel flowers for the beds: roses, hydrangeas and lavender, 54 pixels per metre like the rest."""
import numpy as np
from PIL import Image

BLOOM = ["..oooo..", ".ohhmmo.", "ohhdmmmo", "ohdhhdmo", "ommdhmdo", "ommmddso", ".osmmso.", "..oooo.."]
SMALL = ["..ooo..", ".ohhmo.", "ohhdmmo", "omdhdmo", "ommdmso", ".ommso.", "..ooo.."]
CLUSTER = ["..oooooo..", ".ohhohhmo.", "ohhmhhmmmo", "ohmhhmhhmo", "omhhmmhmso", "ommmhhmmso", "ommhhmmsso", ".ommmmsso.", "..oooooo.."]
TONES = dict(red=("#ff8a93", "#e8465f", "#b8304f", "#7c1f45"), pink=("#ffd9e2", "#ffa9c0", "#e27a9e", "#a24a78"), cream=("#fffbe6", "#ffe9b0", "#e6bf84", "#a87a62"),
             orange=("#ffc19a", "#fb8a62", "#d3614e", "#8e3b48"), white=("#ffffff", "#f0ecff", "#c9c4ea", "#8d86b6"), blue=("#d6e6ff", "#a2bcf8", "#7690dc", "#4c5ca6"), lilac=("#ead9ff", "#c4a4f4", "#9a78d8", "#6a4ca4"))
LEAF = ("#2c5d4b", "#3f7f57", "#6aa863", "#1e4246")
STEM = ("#4c7d6a", "#6d9c80", "#8fb894", "#30595a")
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def stamp(a, art, x, y, tones):
    h, m, s, o = tones; pal = dict(h=h, m=m, s=s, d=s, o=o)
    for j, row in enumerate(art):
        for i, c in enumerate(row):
            if c != "." and 0 <= y + j < a.shape[0] and 0 <= x + i < a.shape[1]: a[y + j, x + i] = (*rgb(pal[c]), 255)


def leaves(a, r, x0, x1, top, base):
    """A round heap of small leaves, lit from the upper left."""
    w = x1 - x0
    for y in range(top, base):
        k = (y - top) / (base - top); half = w / 2 * min(1, (.62 + .9 * k)) * (1 if k < .86 else .94)
        for x in range(int((x0 + x1) / 2 - half), int((x0 + x1) / 2 + half)):
            a[y, x] = (*rgb(LEAF[0]), 255)
    for _ in range(w * (base - top) // 7):
        x, y = r.integers(x0, x1 - 2), r.integers(top, base - 2)
        if not a[y, x, 3]: continue
        lit = (y - top) / (base - top) + r.uniform(-.25, .25); c = LEAF[2] if lit < .32 else LEAF[1] if lit < .75 else LEAF[3]
        a[y, x] = a[y, min(x + 1, a.shape[1] - 1)] = (*rgb(c), 255)
        if r.random() < .5: a[y + 1, x] = (*rgb(LEAF[1] if c != LEAF[3] else LEAF[3]), 255)


def heap(seed, kinds, w=52, h=46, count=8):
    r = np.random.default_rng(seed); a = np.zeros((h, w, 4), "u1"); leaves(a, r, 3, w - 3, 13, h)
    spots = []
    for _ in range(400):
        x, y = r.integers(1, w - 11), r.integers(3, h - 15)
        if abs(x + 5 - w / 2) > w / 2 * (.66 + .5 * (y / h)) - 4 or any(abs(x - u) < 9 and abs(y - v) < 7 for u, v in spots): continue
        spots.append((x, y))
        if len(spots) == count: break
    for i, (x, y) in enumerate(sorted(spots, key=lambda p: p[1])):
        c = kinds[i % len(kinds)]; stamp(a, CLUSTER if c in ("blue", "lilac") else BLOOM if i % 3 else SMALL, x, y, TONES[c])
    return Image.fromarray(a)


def lavender(seed, w=48, h=52):
    r = np.random.default_rng(seed); a = np.zeros((h, w, 4), "u1")
    for i in range(64):
        x = r.integers(3, w - 3); top = int(h * .52 + r.uniform(-8, 6)); lean = r.uniform(-.12, .12); c = rgb(STEM[r.integers(0, 4)])
        for y in range(top, h):
            u = int(x + (h - y) * lean)
            if 0 <= u < w: a[y, u] = (*c, 255)
    order = np.linspace(4, w - 7, 9) + r.uniform(-1.5, 1.5, 9)
    for i in r.permutation(9):
        x = int(order[i]); top = int(3 + r.uniform(0, 14)); n = r.integers(5, 8); hi, mid, sh, ol = (rgb(c) for c in TONES["lilac"])
        for y in range(top + n * 2, h - 4): a[y, x + 1] = (*rgb(STEM[1]), 255)
        for k in range(n):
            y = top + k * 2; wd = 1 if k == 0 else 2
            for q in range(-wd + 1, wd + 1):
                a[y, min(w - 1, max(0, x + q + k % 2))] = (*(hi if q < 0 or k == 0 else mid), 255); a[y + 1, min(w - 1, max(0, x + q))] = (*(mid if q < 1 else sh), 255)
            a[y + 1, min(w - 1, x + wd + 1)] = (*ol, 255)
    return Image.fromarray(a)


def clumps():
    return dict(rose=heap(3, ("red", "pink", "cream", "red", "orange")), cream=heap(8, ("cream", "white", "pink", "orange")), blue=heap(12, ("blue", "blue", "lilac"), count=7),
                white=heap(21, ("white", "blue", "pink")), lavender=lavender(4), lavender2=lavender(9))


def pots():
    """Round bushes in a cookie pot with an icing rim, for the house doors."""
    out = {}
    for name, seed, kinds in (("rose", 31, ("pink", "red", "pink", "cream")), ("cream", 47, ("cream", "pink", "white"))):
        bush = heap(seed, kinds, w=60, h=50, count=9); a = np.zeros((68, 60, 4), "u1"); pot = [rgb(c) for c in ("#f0bd90", "#e1a373", "#c08058", "#7a4a56")]; rim = [rgb(c) for c in ("#ffffff", "#fff0d8", "#e8cfc4", "#a07884")]
        for y in range(47, 68):
            half = (17 - (y - 47) * .22) if y > 53 else 19
            for x in range(60):
                k = (x + .5 - 30) / half
                if abs(k) > 1: continue
                tone = 3 if abs(k) > 1 - 1.4 / half or y == 67 else 0 if -.62 < k < -.34 else 2 if k > .42 else 1; c = (rim if y <= 53 else pot)[tone]
                if y == 54 and tone != 3: c = pot[2]
                if y in (58, 62) and tone != 3 and (x + y) % 7 == 0: c = pot[3]
                a[y, x] = (*c, 255)
        for i in range(-3, 4):                               # drops of icing
            for y in range(54, 57 + (i % 2)):
                for x in (30 + i * 5 - 1, 30 + i * 5): a[y, x] = (*rim[1 if i < 2 else 2], 255)
        im = Image.fromarray(a); im.alpha_composite(bush, (0, 0)); out[name] = im
    return out
