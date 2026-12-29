"""Bake the owner's Blender parts into the pixel-art pictures the city is built from.

    python3 scripts/candy-plaza/kit/bake.py [picture ...]

Writes assets-src/christmas-plaza/art/*.png and shapes.npz. Needs numpy, Pillow and a C
compiler. build.py only reads the results, so this runs again only when the art changes.
Pictures hold 6 pixels per map unit; pixels with an alpha of 204 shine at night.
"""
import sys

from pixel import *  # noqa: F403

ART = SOURCE.parent / "art"; ART.mkdir(exist_ok=True)
WANT = sys.argv[1:]
SUN = (-.50, .62, .60)
K = 66                       # pixels per metre for houses, lamps, fence and stairs (11 units per metre)
SHAPES = {}
SIZE = {}


def save(name, im):
    im.save(ART / f"{name}.png", optimize=True); SIZE[name] = im.size


def want(name): return not WANT or any(name.startswith(w) for w in WANT)


def crop(im):
    """Cut the empty border, but keep the picture centred on the foot."""
    x0, y0, x1, y1 = im.getbbox(); w = im.size[0]; m = min(x0, w - x1); return im.crop((m, y0, w - m, im.size[1]))


# ---------------------------------------------------------------- houses
HOUSES = dict(hall=dict(w=5.38, d=3.48, h=3.51, r=1.70, door=1.38, top=2.36, tower=(0, -.236)),
              church=dict(w=4.14, d=4.20, h=3.61, r=1.877, door=1.38, top=2.36, tower=(0, -.367)))


def house(name, q):
    w, d, h, r = q["w"], q["d"], q["h"], q["r"]; tx, tz = q["tower"]; e = d / 2 + .33; a = w / 2 + .355
    p = part(name); mid = lambda lo, hi: (lo + hi) / 2
    line = lambda x: h + r * (1 - np.abs(x) / a)                     # height of the roof over x
    inside = lambda lo, hi, q_: (np.maximum(np.abs(lo[0] - tx), np.abs(hi[0] - tx)) < q_) & (np.maximum(np.abs(lo[2] - tz), np.abs(hi[2] - tz)) < q_)
    tower = lambda lo, hi: inside(lo, hi, 1.4) & (hi[1] > h + r + .10) | (inside(lo, hi, .97) & (lo[1] > 3.3) & (name == "church"))
    roof = lambda lo, hi: ~tower(lo, hi) & ((mid(lo[1], hi[1]) > line(mid(lo[0], hi[0])) - .24) | ((np.maximum(-lo[0], hi[0]) > w / 2 + .24) & (lo[1] > h - .6) & (hi[1] - lo[1] < .8)))
    body = p.where(lambda lo, hi: ~tower(lo, hi) & ~roof(lo, hi)); top = p.where(roof); up = p.where(tower)
    # the back of the design has no windows, so borrow the ones beside the door
    side = body.where(lambda lo, hi: (lo[2] > d / 2 - .1) & (np.abs(mid(lo[0], hi[0])) > w * .22) & (np.maximum(np.abs(lo[0]), np.abs(hi[0])) < w * .5 - .2) & (hi[1] < h - .5) & (lo[1] > .7))
    turned = [side.spin(math.pi)]
    one = side.where(lambda lo, hi: hi[0] < 0); lo_, hi_ = one.v.reshape(-1, 3).min(0), one.v.reshape(-1, 3).max(0)
    turned.append(one.move(x=-(lo_[0] + hi_[0]) / 2).spin(math.pi))
    parts = [body, *turned]; back = Part(*(np.concatenate([getattr(b, k) for b in parts]) for k in "vnmp"))
    W, H = round((w + .5) * K), round((h + r + .3) * K)
    save(f"{name}_front", picture(body, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0), K, W, H), W, H, SUN, caster=p, rim=False))
    save(f"{name}_back", picture(back, ortho((-1, 0, 0), (0, 1, 0), (0, 0, -1), (0, 0, 0), K, W, H), W, H, (.5, .62, -.6), caster=p, rim=False))
    D, H2 = round((d + .5) * K), round(h * K)
    save(f"{name}_side", picture(body, ortho((0, 0, 1), (0, 1, 0), (-1, 0, 0), (0, 0, 0), K, D, H2), D, H2, (-.62, .62, .45), caster=p, rim=False))
    # roof: one slope seen square on, and the icing along its edges
    run = math.hypot(a, r); s = (-a / run, -r / run); nrm = (-r / run, a / run); L = round(2 * e * K); R = round((run + .1) * K)
    slab = top.where(lambda lo, hi: hi[0] < .4)
    save(f"{name}_roof", picture(slab, lambda v: (L / 2 + v[..., 2] * K, (v[..., 0] * s[0] + (v[..., 1] - h - r - .12) * s[1]) * K, v[..., 0] * nrm[0] + (v[..., 1] - h - r) * nrm[1]), L, R, (-.55, .78, .30), caster=p, rim=False))
    B = round(.62 * K); half = round((a + .1) * K)
    save(f"{name}_barge", picture(top.keep(top.v[..., 2].mean(1) > e - .2), lambda v: (half + v[..., 0] * K, B * .5 - (v[..., 1] - line(v[..., 0]) - .10) * K, v[..., 2]), half, B, SUN, rim=False, gap=.3))
    E = round(.60 * K)
    save(f"{name}_eave", picture(top.where(lambda lo, hi: mid(lo[0], hi[0]) < -a + .3), lambda v: (L / 2 + v[..., 2] * K, (h + .27 - v[..., 1]) * K, -v[..., 0]), L, E, (-.62, .62, .45), gap=.3))
    # corner column
    c = p.where(lambda lo, hi: (np.abs(mid(lo[0], hi[0]) + w / 2) < .03) & (np.abs(mid(lo[2], hi[2]) - d / 2) < .03) & (hi[0] - lo[0] < .5)).move(x=w / 2, z=-d / 2)
    save(f"{name}_column", picture(*around(c, 72, H2, 0, h), 72, H2, SUN, rim=False, outline=False))
    # doorway
    door = body.where(lambda lo, hi: (np.maximum(np.abs(lo[0]), np.abs(hi[0])) < q["door"] / 2 + .32) & (lo[2] > d / 2 - .02) & (lo[1] > .3) & (hi[1] < q["top"] + .75))
    W, H = round((q["door"] + .62) * K), round((q["top"] + .34) * K)
    save(f"{name}_door", picture(door, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, .35, 0), K, W, H), W, H, SUN))
    # tower
    y0, y1 = h + r * .30, up.v[..., 1].max(); t = up.move(x=-tx, z=-tz)
    if name == "hall":
        H = round(3.2 * K); t = Part(*(getattr(up, k) for k in "vnmp")).move(x=-tx, z=-tz); dome = t.where(lambda lo, hi: lo[1] < 6.68)
        save("hall_dome", picture(*around(dome, 2 * K * 4, round((6.72 - 4.55) * K * 1.25), 4.55, 6.72), 2 * K * 4, round((6.72 - 4.55) * K * 1.25), SUN, rim=False, gap=.2))
        save("hall_flag", crop(picture(t.where(lambda lo, hi: hi[1] > 6.68), ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (.35, 6.60, 0), K, 90, 100), 90, 100, SUN)))
    else:
        box = t.drop('CK_snow').where(lambda lo, hi: hi[1] < 5.72); s_ = round(1.84 * K); b_ = round((5.70 - 3.9) * K)
        save("church_belfry", picture(box, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 3.9, 0), K, s_, b_), s_, b_, SUN, rim=False))
        cap = t.where(lambda lo, hi: (lo[1] > 5.6) & (lo[1] < 7.1))
        save("church_cap", picture(*around(cap, 8 * 64, round(1.55 * K * 1.3), 5.66, 7.21), 8 * 64, round(1.55 * K * 1.3), SUN, rim=False))
        save("church_cross", crop(picture(t.where(lambda lo, hi: lo[1] >= 7.0), view(12, K, 60, 72, (0, 7.12, 0)), 60, 72, SUN)))
    print(name, "back of", y0.round(2) if hasattr(y0, "round") else y0, y1)


for name, q in HOUSES.items():
    if want(name): house(name, q)

# ---------------------------------------------------------------- the tree
Z = [(2.40, 4.01, 3.28), (3.85, 3.43, 3.02), (5.19, 2.87, 2.86), (6.52, 2.31, 2.64), (7.82, 1.72, 2.31), (9.08, 1.18, 1.87)]
ARCS = [9, 8, 7, 6, 5, 4]
if want("pine"):
    pines = [part(f"pine{k}") for k in range(6)]; strings = [part(f"garland{k}") for k in range(6)]
    small = [g.only("CK_gold", "CK_butter", "bulb_milk", "bulb_sugar", "bulb_honey").where(lambda lo, hi: ((hi - lo).max(0) < .205) | ((hi - lo).max(0) > 2.2)) for g in strings]        # wires and bulbs stay flat; ornaments become cards
    whole = Part(*(np.concatenate([getattr(b, k) for b in pines]) for k in "vnmp"))
    for k, (z0, r, height) in enumerate(Z):
        px = 8.6 * 6; w = round(2 * math.pi * r * px * .92); h = round(math.hypot(r, height) * px * .92)
        both = Part(*(np.concatenate([getattr(b, a) for b in (pines[k], small[k])]) for a in "vnm"), np.concatenate([pines[k].p, small[k].p + 9999]))
        y0, y1 = pines[k].v[..., 1].min(), pines[k].v[..., 1].max()
        q, pr = around(both, w, h, y0, y1); im = picture(q, pr, w, h, SUN, caster=whole, rim=False, gap=.16, levels=(.17, .38, .80))
        save(f"pine{k}", im)
        q, pr = around(pines[k], w, h, y0, y1); _, dep, on = picture(q, pr, w, h, SUN, outline=False, depth=True, ao=False)
        dep = np.where(on, dep, np.nan)
        SHAPES[f"pine{k}"] = dep[::4, ::4].astype("f4"); SHAPES[f"pine{k}.y"] = np.array([y0, y1], "f4")

if want("orn"):
    # one ornament of every kind, seen from the front and a little above
    def swag(k, t, dr=0.0):
        a = math.radians((t - .5 + .52 * (k % 2)) * 360 / ARCS[k]); L = math.sin(math.pi * (t % 1)) ** 1.65 if t % 1 else 0
        z, r, h = [(2.64, 4.01, 3.28), (4.09, 3.43, 3.02), (5.42, 2.87, 2.86), (6.76, 2.31, 2.64), (8.03, 1.72, 2.31), (9.21, 1.18, 1.87)][k]
        rd = r * (.839 + .192 * L) + .066 + dr; return np.array([rd * math.sin(a), z + .359 * h - L * .265 * h, rd * math.cos(a)]), a
    def cut(k, t, dr, lift, size, name, test):
        at, a = swag(k, t, dr); g = part(f"garland{k}").where(lambda lo, hi: ((hi - lo).max(0) > .13) & ((hi - lo).max(0) < 3) & (np.sqrt((((lo + hi) / 2 - (at + (0, lift, 0))[:, None]) ** 2).sum(0)) < test))
        g = g.move(*-at).spin(a); lo, hi = g.v.reshape(-1, 3).min(0), g.v.reshape(-1, 3).max(0); w = round((hi[0] - lo[0] + .1) * 52); h = round((hi[1] - lo[1] + .18) * 52)
        save("orn_" + name, picture(g, view(18, 52, w, h, ((lo[0] + hi[0]) / 2, lo[1] - .03, 0)), w, h, SUN, gap=.16)); return round(lo[1], 2)
    k = 0
    print("bow", cut(0, 0, .078, -.1, .5, "bow", .45), "star", cut(0, 1, .078, 0, .5, "star", .30), "candy", cut(0, 2, .078, -.1, .5, "candy", .5))
    for c in range(6):                                               # six ball colours
        for i in range(9):
            if [i_ for i_ in range(9) if (i_ % 6) == c][0] == i:
                print("ball", c, cut(0, i + .5, .09, -.33, .3, f"ball{c}", .30))
if want("star"):
    s = part("star"); save("star", crop(picture(s, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 10.0, 0), 56, 130, 160), 130, 160, SUN)))
if want("plinth"):
    p = part("plinth"); foot = p.where(lambda lo, hi: (hi[1] < 1.6)); px = 7.8 * 6
    h = round((.75 + .07) * 11 * 6 * .9); w = round(2 * math.pi * 4.1 * px)
    # sixteen bulbs repeat, so a quarter turn is enough
    q, pr = around(p.where(lambda lo, hi: hi[1] < .76), w // 8, h, -.07, .75, 0, math.pi / 4); save("plinth_side", picture(q, pr, w // 8, h, SUN, rim=False, outline=False))
    q, pr = around(p.where(lambda lo, hi: (lo[1] > .7) & (hi[1] < 1.6)), 180, 40, .75, 1.5, 0, math.pi / 4); save("plinth_drum", picture(q, pr, 180, 40, SUN, rim=False, outline=False))

# ---------------------------------------------------------------- furniture
if want("lamp"):
    save("lamp", crop(picture(part("lamp").move(11.155, -.05, 1.845), view(20, 60, 90, 230), 90, 230, SUN)))
    s = part("starlamp"); lo, hi = s.v.reshape(-1, 3).min(0), s.v.reshape(-1, 3).max(0)
    save("starlamp", crop(picture(s.move(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2), view(20, 60, 90, 230), 90, 230, SUN)))
if want("fence"):
    f = part("fence"); post = lambda lo, hi: (hi[0] - lo[0] > .2) & (hi[0] - lo[0] < .5) & (hi[2] - lo[2] < .5)
    step = math.radians(57.2 / 28); a0 = math.radians(-28.6) + step * 10
    rails = f.where(lambda lo, hi: ~post(lo, hi)); w = round(5 * step * 12.54 * K); h = round(.86 * K)
    q, pr = around(rails, w, h, 0, .86, a0, a0 + 5 * step); save("fence_rail", picture(q, pr, w, h, SUN, gap=.3))
    x, z = 12.54 * math.sin(a0), 12.54 * math.cos(a0)
    one = f.where(lambda lo, hi: post(lo, hi) & (np.hypot((lo[0] + hi[0]) / 2 - x, (lo[2] + hi[2]) / 2 - z) < .1)).move(-x, 0, -z)
    save("fence_post", picture(*around(one, 60, round(1.06 * K), 0, 1.06), 60, round(1.06 * K), SUN, rim=False, outline=False))
if want("rim"):
    p = part("rim"); per = 2 * math.pi / 56; near = np.abs(np.arctan2(p.v[..., 0], p.v[..., 2])).max(1) < .5; p = p.keep(near); w = round(per * 12.95 * K); h = round(1.94 * K)
    q, pr = around(p, w, h, -1.90, .04, -per / 2, per / 2); save("rim", picture(q, pr, w, h, (-.4, .62, .68), rim=False, gap=.09))
if want("ribbon"):
    p = part("ribbon"); g = p.where(lambda lo, hi: hi[2] < 20); a = math.radians(29); w = round(2 * a * 13.1 * K); h = round(1.0 * K)
    q, pr = around(g, w, h, -1.02, -.02, -a, a); save("ribbon", picture(q, pr, w, h, SUN, gap=.2))
if want("bench"):
    for col, x in (("mint", 3.06), ("pink", -3.06)):
        p = part("bench_" + col); a = {"mint": 1, "pink": -1}[col]; c = p.v.reshape(-1, 3); m = (c.min(0) + c.max(0)) / 2
        p = p.move(-m[0], -.02, -m[2]); best = None
        for t in np.linspace(0, math.pi, 181):                       # turn it square: the longest side along x
            s = p.spin(t).v[..., 0]; best = max(best or (0, 0), (s.max() - s.min() - (lambda z: z.max() - z.min())(p.spin(t).v[..., 2]), t))
        p = p.spin(best[1]); hi = p.keep(p.v[..., 1].mean(1) > .9).v[..., 2].mean(); p = p.spin(math.pi) if hi > 0 else p
        W, H = round(2.2 * K), round(1.24 * K)
        save(f"bench_{col}", picture(p, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0), K, W, H), W, H, SUN))
        save(f"bench_{col}_top", picture(p.keep(p.v[..., 1].max(1) < .6), ortho((1, 0, 0), (0, 0, -1), (0, 1, 0), (0, 0, .34), K, round(2.06 * K), round(.64 * K)), round(2.06 * K), round(.64 * K), SUN, rim=False))
        print("bench", col, p.v.reshape(-1, 3).min(0), p.v.reshape(-1, 3).max(0))
if want("gate"):
    a = math.radians(166); g = part("gate").move(-27.84 * math.sin(a), 1.26, -27.84 * math.cos(a)).spin(-math.radians(14)); W, H = round(3.9 * K), round(3.0 * K)
    print("gate", g.v.reshape(-1, 3).min(0), g.v.reshape(-1, 3).max(0))
    save("gate", picture(g, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0), K, W, H), W, H, SUN))

# ---------------------------------------------------------------- winter woods, seen the way the game's camera looks
if want("wood"):
    for name, key in (("wood_blue", "tree_blue"), ("wood_rose", "tree_rose"), ("wood_grape", "tree_grape"), ("wood_fir", "fir")):
        p = part(key); lo, hi = p.v.reshape(-1, 3).min(0), p.v.reshape(-1, 3).max(0); px = 52 * 3.6 / (hi[1] - lo[1]) * (1.28 if "fir" not in key else 1.16)
        im = picture(p.move(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2), view(34, px, 280, 340, (0, 0, 0)), 280, 340, SUN, levels=(.42, .66, 1.0)); save(name, crop(im)); print(name, im.getbbox(), SIZE[name])
if want("drift"):
    p = part("drifts"); k, lo, hi = p.pieces(); c = (lo + hi) / 2; rng = np.random.default_rng(5); done = []
    for i in rng.permutation(len(k)):
        near = np.hypot(*(c[:, [0, 2]] - c[i, [0, 2]]).T) < .75
        if near.sum() < 6 or any(np.hypot(*(c[i, [0, 2]] - d)) < 3 for d in done): continue
        done.append(c[i, [0, 2]]); g = p.keep(np.isin(p.p, k[near])); m = g.v.reshape(-1, 3); im = picture(g.move(-(m[:, 0].min() + m[:, 0].max()) / 2, -m[:, 1].min(), -(m[:, 2].min() + m[:, 2].max()) / 2), view(34, 58, 160, 110, (0, 0, 0)), 160, 110, SUN); save(f"drift{len(done) - 1}", crop(im))
        if len(done) == 4: break

if want("flower"):
    from flowers import clumps
    for name, im in clumps().items(): save("flower_" + name, im)

if SHAPES: np.savez_compressed(ART / "shapes.npz", **SHAPES)
print(sum((ART / f"{n}.png").stat().st_size for n in SIZE) // 1024, "KB,", sum(a * b for a, b in SIZE.values()) // 1000, "k pixels")
