"""The night view of 月糖森林 behind the jar, put together from the map's own picture
(assets-src/mooncake/mooncake_scene.webp): its trees, mushrooms, lollipop, lamp,
crystals and grass. The map's pixels are two of its picture's, so all is halved."""
import cv2
import numpy as np
from lib import *

SRC = ROOT + '/assets-src/mooncake/mooncake_scene.webp'
src = np.array(Image.open(SRC).convert('RGB'))
half = np.array(Image.fromarray(src).resize((627, 627), Image.BOX))
hsv = cv2.cvtColor(src, cv2.COLOR_RGB2HSV).astype(float)
H_, S_, V_ = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255


def keep_big(m, least):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
    out = np.zeros_like(m)
    for i in range(1, n):
        if st[i, 4] >= least:
            out |= lab == i
    return out


def fill_holes(m):
    inv = (~m).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
    edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    out = m.copy()
    for i in range(1, n):
        if i not in edge and st[i, 4] < 4000:
            out |= lab == i
    return out


def poly(pts):
    return lambda x, y: polygon(x.astype(float), y.astype(float), pts)


def cut(x0, y0, x1, y1, rule, grow=3, least=300, box=None):
    """A piece of the map with everything but the object made clear; halved."""
    m = rule[y0:y1, x0:x1].copy()
    if box is not None:
        yy, xx = np.mgrid[y0:y1, x0:x1]
        m &= box(xx, yy)
    m = keep_big(m, least)
    m = fill_holes(m)
    if grow:
        m = cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow * 2 + 1,) * 2)) > 0
        m = fill_holes(m)
    w, h = (x1 - x0) // 2, (y1 - y0) // 2
    rgb = src[y0:y0 + h * 2, x0:x0 + w * 2].astype(float)
    a = m[:h * 2, :w * 2].astype(float)
    pm = (rgb * a[..., None]).reshape(h, 2, w, 2, 3).mean((1, 3))
    al = a.reshape(h, 2, w, 2).mean((1, 3))
    c = np.divide(pm, al[..., None], out=np.zeros_like(pm), where=al[..., None] > 0)
    im = Image.fromarray(np.dstack([c, (al >= .5) * 255]).astype(np.uint8), 'RGBA')
    b = im.getbbox()
    return im.crop(b)


pinkish = ((H_ > 262) & (H_ < 350) & (S_ > .16) & (V_ > .40))          # crowns, mushrooms, lollipop
bark = ((H_ > 285) | (H_ < 25)) & (S_ > .16) & (V_ > .22) & (V_ < .66)
violet = ((H_ > 238) & (H_ < 350) & (S_ > .20) & (V_ > .45))


def mirror(im, axis):
    """Complete a tree that the map's edge cuts: the part right of `axis`, both ways."""
    r = im.crop((axis, 0, im.width, im.height))
    out = Image.new('RGBA', (r.width * 2, r.height), (0, 0, 0, 0))
    out.paste(r, (r.width, 0))
    out.paste(r.transpose(Image.FLIP_LEFT_RIGHT), (0, 0))
    return out


def pieces():
    P = {}
    tree = violet | bark
    leafy = (violet & ((S_ > .36) | (np.arange(1254)[:, None] > 1046))) | bark & (np.arange(1254)[:, None] > 1100)
    P['tree_a'] = cut(0, 960, 196, 1238, leafy, 2, 900, poly([(-1, 959), (66, 964), (104, 976), (123, 998), (148, 1009), (156, 1038), (190, 1055), (193, 1086), (185, 1124), (169, 1131), (165, 1147), (138, 1149), (128, 1138), (122, 1150), (92, 1153), (86, 1164), (86, 1240), (-1, 1240)]))
    P['tree_b'] = cut(1096, 14, 1254, 268, tree, 2, 900, poly([(1158, 42), (1166, 28), (1195, 14), (1255, 16), (1255, 238), (1222, 243), (1204, 264), (1172, 264), (1174, 246), (1196, 236), (1194, 198), (1168, 199), (1140, 193), (1134, 179), (1105, 167), (1100, 130), (1111, 102), (1126, 82), (1132, 58)]))
    P['tree_c'] = cut(832, 1112, 1000, 1254, tree, 2, 900, lambda x, y: ~((x < 846) & (y > 1190)) & (x < 994))
    P['tree_d'] = cut(1128, 446, 1254, 712, tree, 2, 900, lambda x, y: ~((y > 640) & (x < 1206)))
    P['bush_v'] = cut(330, 1150, 566, 1254, violet, 2, 900)
    P['bush_v2'] = cut(790, 1185, 894, 1254, violet, 2, 500, poly([(794, 1255), (796, 1221), (806, 1199), (826, 1186), (858, 1188), (875, 1204), (892, 1228), (893, 1255)]))
    P['lolly'] = cut(1026, 18, 1122, 184, pinkish | ((V_ > .62) & (S_ < .42) & (H_ > 250)), 2, 120, lambda x, y: (np.hypot(x - 1077, y - 64) < 44) | ((np.abs(x - 1074) < 26) & (y > 96) & (y < 142)) | ((np.abs(x - 1073) < 8) & (y > 100) & (y < 180)))
    P['mush_a'] = cut(976, 114, 1056, 184, pinkish | ((V_ > .60) & (S_ < .40) & ((H_ < 60) | (H_ > 300))), 2, 120)
    P['mush_b'] = cut(172, 1160, 256, 1234, pinkish | ((V_ > .60) & (S_ < .40) & ((H_ < 60) | (H_ > 300))), 2, 120, lambda x, y: ~((x > 226) & (y > 1212)))
    P['mush_c'] = cut(256, 1130, 320, 1186, pinkish | ((V_ > .60) & (S_ < .40) & ((H_ < 60) | (H_ > 300))), 2, 120)
    P['crystal_a'] = cut(84, 1148, 158, 1222, (V_ > .56) & (H_ > 225) & (H_ < 300), 2, 200)
    P['crystal_b'] = cut(1032, 1150, 1100, 1214, (V_ > .50) & (H_ > 235) & (H_ < 330) & (S_ > .2), 2, 200)
    P['lamp'] = cut(1086, 1032, 1224, 1200, ((H_ < 50) | (H_ > 330)) & (V_ > .46) & (S_ > .20) | pinkish & (V_ > .5) | bark & (S_ > .2), 1, 250, poly([(1108, 1100), (1130, 1088), (1128, 1050), (1144, 1036), (1186, 1036), (1206, 1060), (1220, 1072), (1220, 1106), (1204, 1120), (1204, 1150), (1186, 1152), (1186, 1106), (1174, 1104), (1168, 1128), (1160, 1152), (1186, 1168), (1190, 1192), (1140, 1202), (1096, 1192), (1096, 1168), (1120, 1152), (1108, 1128)]))
    P['flower_a'] = cut(412, 10, 482, 66, pinkish & (V_ > .6), 2, 60)
    P['flower_b'] = cut(180, 1022, 236, 1074, pinkish & (V_ > .6), 2, 60)
    return P


# ---- the picture ------------------------------------------------------------------

VW, VH = 1040, 640                  # art pixels
CX, FLOOR = 520, 490                # where the jar stands: its middle, its floor
MEADOW = 296                        # where grass begins
rng = np.random.default_rng(7)

hh = cv2.cvtColor(half, cv2.COLOR_RGB2HSV).astype(float)
HH, HS, HV = hh[..., 0] * 2, hh[..., 1] / 255, hh[..., 2] / 255


def quilt(rule, w, h, size=44, blend=14, share=.985, lo=None):
    """Texture from the map: many soft-edged patches of the same ground."""
    ok = rule.astype(np.float32)
    mean = cv2.boxFilter(ok, -1, (size, size), anchor=(0, 0), borderType=cv2.BORDER_CONSTANT)
    lum = cv2.boxFilter(HV.astype(np.float32), -1, (size, size), anchor=(0, 0), borderType=cv2.BORDER_CONSTANT)
    ys, xs = np.where(mean[:-size, :-size] > share)
    if lo is not None:
        sel = (lum[ys, xs] > lo[0]) & (lum[ys, xs] < lo[1])
        ys, xs = ys[sel], xs[sel]
    print('  patches to choose from', len(ys))
    acc = np.zeros((h + size * 2, w + size * 2, 3))
    for y in range(0, h + size, size):                # nothing may stay empty
        for x in range(0, w + size, size):
            i = rng.integers(len(ys))
            acc[y:y + size, x:x + size] = half[ys[i]:ys[i] + size, xs[i]:xs[i] + size]
    # each patch covers the older ones to its left and above, but for a ragged soft edge
    step = size - blend
    yy, xx = np.mgrid[0:size, 0:size].astype(float)
    for y in range(0, h + size, step):
        for x in range(0, w + size, step):
            i = rng.integers(len(ys))
            t = half[ys[i]:ys[i] + size, xs[i]:xs[i] + size].astype(float)
            if rng.random() < .5:
                t = t[:, ::-1]
            wob = noise((size, size), 5, int(rng.integers(1 << 30))) * blend * .9
            k = np.minimum(xx if x else xx + 99, yy if y else yy + 99) + wob
            a = np.clip((k - blend * .35) / (blend * .30), 0, 1)[..., None]
            acc[y:y + size, x:x + size] = acc[y:y + size, x:x + size] * (1 - a) + t * a
    return acc[size // 2:size // 2 + h, size // 2:size // 2 + w]


def tinted(im, color, k, light=1.):
    a = np.array(im).astype(float)
    a[..., :3] = (a[..., :3] * light) * (1 - k) + hx(color) * 255 * k
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


def mirror_left(im, axis):
    r = im.crop((0, 0, axis, im.height))
    out = Image.new('RGBA', (axis * 2, im.height), (0, 0, 0, 0))
    out.paste(r, (0, 0)); out.paste(r.transpose(Image.FLIP_LEFT_RIGHT), (axis, 0))
    return out


def put(im, spr, x, y, flip=False):
    """Foot of the sprite at x, y."""
    if flip:
        spr = spr.transpose(Image.FLIP_LEFT_RIGHT)
    x0, y0 = int(x - spr.width / 2), int(y - spr.height)
    sx, sy = max(0, -x0), max(0, -y0)
    if sx or sy:
        spr = spr.crop((sx, sy, spr.width, spr.height)); x0 += sx; y0 += sy
    w, h = min(spr.width, im.width - x0), min(spr.height, im.height - y0)
    if w > 0 and h > 0:
        im.alpha_composite(spr.crop((0, 0, w, h)), (x0, y0))


def planted(spr, seed, depth=5):
    """Grass covers the foot of the sprite unevenly."""
    a = np.array(spr)
    n = noise((1, a.shape[1]), 3.2, seed)[0]
    for x in range(a.shape[1]):
        k = int(round(depth * (.55 + n[x] * 1.6)))
        if k > 0:
            a[a.shape[0] - k:, x, 3] = 0
    # rounded corners
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    r = min(12, w // 4)
    for cx, m in ((r, xx < r), (w - 1 - r, xx > w - 1 - r)):
        a[m & (yy > h - r) & (np.hypot(xx - cx, (yy - (h - r)) * 1.0) > r), 3] = 0
    return Image.fromarray(a, 'RGBA')


def moon(d=104):
    p = Pic(d + 8)
    r = np.hypot(p.u, p.v) / (d / 2)
    p.paint(hx('fff3d6'), r < 1)
    p.tint(hx('ffe3b8'), smooth(.35, 1.1, (p.u * .5 + p.v * .8) / (d / 2) + r * .2) * .9)
    n = noise(p.u.shape, S * 13, 12, 2)
    p.tint(hx('f3d2a2'), np.clip(n * 3 - .35, 0, .5))
    # the rabbit in the moon, pounding sugar
    k = d / 104
    rab = np.zeros(p.u.shape, bool)
    for cx, cy, rx, ry, ro in ((-8, 9, 15, 12, .2), (6, -5, 9.5, 8.6, 0), (4, -21, 3.4, 10, -.16), (12, -20, 3.4, 9.6, .28), (10, 6, 9, 3.6, .5), (-19, 18, 5, 5, 0), (-3, 20, 10, 4, 0)):
        rab |= ellipse(p.u, p.v, cx * k, cy * k, rx * k, ry * k, ro) < 1
    rab |= polygon(p.u, p.v, [(17 * k, 8 * k), (31 * k, 8 * k), (28.5 * k, 23 * k), (19.5 * k, 23 * k)])
    rab |= polygon(p.u, p.v, [(17 * k, -7 * k), (19.6 * k, -8 * k), (27 * k, 8 * k), (24 * k, 8 * k)])
    p.tint(hx('f0c795'), rab * .62)
    p.tint(hx('fffdf0'), (np.abs(r - .95) < .035) & (p.u + p.v < 0))
    return p.image()


def build():
    P = pieces()
    ta = mirror(P['tree_a'], 24)
    tb = mirror_left(P['tree_b'], 56)
    td = mirror_left(P['tree_d'], 57)
    tc = P['tree_c']
    y = np.arange(VH)[:, None] / VH
    stops = [(0, '1b1949'), (.09, '292561'), (.16, '453786'), (.215, '7a55ab'), (.26, 'c088c4'), (.30, 'd9a0c8'), (.42, '3b2f74'), (1, '3b2f74')]
    sky = np.zeros((VH, VW, 3))
    for i in range(3):
        sky[..., i] = np.interp(y, [s[0] for s in stops], [hx(s[1])[i] for s in stops])
    # a little dither, so the sky is made of pixels as well
    b = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47
    d = np.tile(b, (VH // 4 + 1, VW // 4 + 1))[:VH, :VW, None]
    sky = np.floor(sky * 40 + d + .5) / 40
    im = Image.fromarray(np.dstack([np.clip(sky, 0, 1) * 255, np.full((VH, VW), 255)]).astype(np.uint8), 'RGBA')
    px = np.array(im)
    for _ in range(420):
        sx, sy = int(rng.integers(0, VW)), int(rng.integers(0, 215) ** 1.0)
        k = rng.random()
        c = (hx('fff4d8') if k > .4 else hx('c9b8ff')) * 255
        a = rng.uniform(.25, .95) * (1 - sy / 260)
        px[sy, sx, :3] = px[sy, sx, :3] * (1 - a) + c * a
        if k > .93:
            for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= sy + ddy < VH and 0 <= sx + ddx < VW:
                    px[sy + ddy, sx + ddx, :3] = px[sy + ddy, sx + ddx, :3] * (1 - a * .45) + c * a * .45
    im = Image.fromarray(px, 'RGBA')
    # moon and its light
    mx, my = CX - 72, 96
    g = Pic(420)
    r = np.hypot(g.u, g.v) / 210
    g.rgb[:] = hx('ffd9b8'); g.a = np.clip(1 - r, 0, 1) ** 2.1 * .62
    gi = g.image(hard=False)
    im.alpha_composite(gi, (mx - 210, 0), (0, 210 - my))
    m = moon()
    im.alpha_composite(m, (mx - m.width // 2, my - m.height // 2))
    # clouds of sugar low in the sky
    cl = Image.new('RGBA', (VW, VH), (0, 0, 0, 0))
    for cx, cy, s, col in ((150, 132, 1.7, '9a6fc0'), (330, 150, 1.3, 'ad7ecb'), (628, 134, 1.25, '9a6fc0'), (890, 138, 1.9, 'ad7ecb'), (760, 158, 1.2, 'c08fd0'), (30, 156, 1.4, 'c08fd0')):
        q = Pic(int(120 * s), int(44 * s))
        dd = np.full(q.u.shape, 1e9)
        for x, yy, rr in ((-36, 6, 12), (-20, -2, 15), (0, -7, 18), (20, -1, 15), (38, 7, 11), (-6, 6, 18), (14, 8, 14)):
            dd = np.minimum(dd, np.hypot(q.u - x * s, (q.v - yy * s) * 1.3) - rr * s)
        body = (dd < 0) & (q.v < 14 * s)
        q.paint(hx(col), body * .85)
        q.tint(hx('f0c0dd'), body & (np.minimum.reduce([np.hypot(q.u - x * s + 2.5, (q.v - yy * s) * 1.3 + 4) - rr * s for x, yy, rr in ((-20, -2, 15), (0, -7, 18), (20, -1, 15), (-36, 6, 12), (38, 7, 11))]) > -2.2))
        ci = q.image(hard=False)
        cl.alpha_composite(ci, (max(0, int(cx - ci.width / 2)), int(cy - ci.height / 2)))
    im.alpha_composite(cl)
    # far trees, close to the colour of the sky
    far = Image.new('RGBA', (VW, VH), (0, 0, 0, 0))
    kinds = [ta, tb, td]
    x = -30
    while x < VW + 60:
        t = kinds[int(rng.integers(3))]
        t = tinted(t, '5a4796', .70, .8)
        put(far, t, x, 272 + rng.integers(-10, 14), rng.random() < .5)
        x += int(rng.integers(38, 62))
    im.alpha_composite(far)
    mist = np.zeros((VH, VW, 4)); mist[..., :3] = hx('9a74bd') * 255
    mist[..., 3] = (smooth(200, 285, np.arange(VH)) * 95)[:, None]
    im.alpha_composite(Image.fromarray(mist.astype(np.uint8), 'RGBA'))
    deep = np.zeros((VH, VW, 4)); deep[..., :3] = hx('37296f') * 255
    deep[..., 3] = (smooth(196, 262, np.arange(VH)) * 235)[:, None]
    im.alpha_composite(Image.fromarray(deep.astype(np.uint8), 'RGBA'))
    under = Image.new('RGBA', (VW, VH), (0, 0, 0, 0))
    for x in range(-20, VW + 60, 46):
        put(under, tinted(P['bush_v'], '3f327c', .72, .7), x + int(rng.integers(-12, 12)), 304 + int(rng.integers(-6, 5)), rng.random() < .5)
    im.alpha_composite(under)
    # the grass
    grass = (HH > 200) & (HH < 226) & (HS > .30) & (HV > .50) & (HV < .74)
    G = quilt(grass, VW, VH - MEADOW, size=40, blend=14, share=.985, lo=(.59, .645))
    path = (HH > 226) & (HH < 345) & (HS < .37) & (HV > .56) & (HV < .80)
    T = quilt(path, VW, VH - MEADOW, size=20, blend=8, share=.97)
    yy, xx = np.mgrid[0:VH - MEADOW, 0:VW].astype(float)
    n = noise(yy.shape, 9, 3, 2) * 9
    k = yy / (VH - MEADOW)
    mid = CX + 150 * (1 - k) ** 2.0 * np.sign(1) + 26 * np.sin(k * 5.2) - 30 * k
    wide = 16 + 52 * k ** 1.25
    dist = np.abs(xx - mid) + n - wide
    on = dist < 0
    ground = np.where(on[..., None], T, G)
    # grass blades that lean over the edge of the path
    fr = noise(yy.shape, 3.2, 5) * 7
    edge = (dist + fr > -1.5) & (dist + fr < 2.4)
    ground = np.where(edge[..., None], G * .70 + np.array([18, 34, 52]) * .3, ground)
    # darker where the trees stand
    sh = smooth(46, 0, yy) * .62
    ground = ground * (1 - sh[..., None]) + np.array([44, 38, 92]) * sh[..., None]
    gi = Image.fromarray(np.dstack([np.clip(ground, 0, 255), np.full(yy.shape, 255)]).astype(np.uint8), 'RGBA')
    # its far edge is tufted
    top = np.array(gi)
    lim = 7 + noise((1, VW), 5, 8)[0] * 12
    top[..., 3] = np.where(yy < lim, 0, 255)
    near = Image.new('RGBA', (VW, VH), (0, 0, 0, 0))
    near.paste(Image.fromarray(top, 'RGBA'), (0, MEADOW))
    # near trees behind the meadow's edge
    row = Image.new('RGBA', (VW, VH), (0, 0, 0, 0))
    plan = [(ta, 20, 316, 0), (tb, 112, 306, 0), (td, 186, 318, 0), (ta, 268, 308, 1), (tb, 352, 314, 1), (td, 430, 300, 0), (tb, 505, 298, 0), (ta, 590, 304, 0), (td, 676, 312, 1), (tb, 748, 306, 0), (ta, 836, 316, 1), (td, 922, 308, 0), (tb, 1006, 318, 1)]
    for t, x, y0, f in sorted(plan, key=lambda q: q[2]):
        put(row, tinted(t, '4a3a8a', .20, .93), x, y0, bool(f))
    im.alpha_composite(row)
    im.alpha_composite(near)
    # shade under the near trees falls on the grass; then what grows there
    things = []
    add = lambda name, x, y0, f=0, t=.06: things.append((y0, name, x, f, t))
    for x, y0, f in ((70, 332, 0), (232, 336, 1), (318, 330, 0), (420, 326, 1), (640, 330, 0), (712, 336, 1), (800, 332, 0), (960, 336, 1), (560, 322, 0)):
        add('bush_v2' if (x // 10) % 2 else 'bush_v', x, y0, f, .14)
    add('lolly', 318, 404); add('lolly', 846, 380, 1, .1)
    add('lamp', 742, 430)
    add('mush_a', 276, 416); add('mush_b', 214, 452); add('mush_c', 246, 462); add('mush_c', 706, 446, 1); add('mush_a', 905, 446, 1); add('mush_b', 58, 470)
    add('crystal_a', 164, 420); add('crystal_b', 806, 470); add('crystal_a', 980, 430, 1); add('crystal_b', 356, 432, 1)
    for x, y0, nme in ((128, 486, 'a'), (330, 470, 'b'), (300, 560, 'a'), (390, 596, 'b'), (690, 560, 'a'), (640, 604, 'b'), (764, 520, 'b'), (874, 540, 'a'), (936, 600, 'b'), (182, 596, 'b'), (70, 560, 'a'), (244, 520, 'b'), (450, 560, 'b'), (600, 574, 'a')):
        add('flower_' + nme, x, y0)
    add('bush_v', 20, 650, 0, .1); add('bush_v', 1010, 648, 1, .1); add('mush_b', 958, 640, 1); add('mush_a', 96, 638)
    for y0, name, x, f, t in sorted(things):
        spr = P[name]
        sw = spr.width
        s_ = Pic(int(sw * 1.1) + 2, 12)
        s_.rgb[:] = hx('1f2252'); s_.a = np.clip(1.2 - ellipse(s_.u, s_.v, 0, 0, s_.w / 2, 6), 0, 1) * .5
        if not name.startswith('flower'):
            put(im, s_.image(hard=False), x + 2, y0 + 5)
        if name.startswith('bush'):
            spr = planted(spr, x + y0)
        elif name.startswith(('mush', 'crystal')):
            spr = planted(spr, x + y0, 2)
        put(im, tinted(spr, '4a3a8a', t), x, y0, bool(f))
    # light: the lamp, the moon on the clearing, darker rims
    a = np.array(im).astype(float)[..., :3] / 255
    yy, xx = np.mgrid[0:VH, 0:VW].astype(float)
    warm = np.clip(1 - np.hypot((xx - 730) / 150, (yy - 404) / 120), 0, 1) ** 1.7
    a = 1 - (1 - a) * (1 - warm[..., None] * hx('ff9d5c') * .42)
    pool = np.clip(1 - np.hypot((xx - CX) / 360, (yy - 520) / 150), 0, 1) ** 1.2
    a = 1 - (1 - a) * (1 - pool[..., None] * hx('a9a0ff') * .20)
    vig = smooth(.62, 1.28, np.hypot((xx - CX) / (VW * .56), (yy - 330) / (VH * .66)))
    a = a * (1 - .50 * vig[..., None] * np.array([1, 1, .72]))
    low = smooth(560, 640, yy) * .28
    a = a * (1 - low[..., None])
    out = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGB')
    return out


if __name__ == '__main__':
    P = pieces()
    sheet(list(P.values()), 4, 1500, (46, 40, 90)).save(LOOK + '/pieces.png')
    im = build()
    im.save(SOURCE + '/scene.png')
    im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(LOOK + '/scene2x.png')
    print(im.size)
