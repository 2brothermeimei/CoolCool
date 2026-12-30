"""Bake the owner's Blender parts into the pixel-art pictures the city is built from.

    python3 scripts/candy-plaza/kit/bake.py [picture ...]

Writes assets-src/christmas-plaza/art/*.png and shapes.npz. Needs numpy, Pillow and a C
compiler. build.py only reads the results, so this runs again only when the art changes.
Pictures hold 108 pixels per metre (12.7 per map unit, see PLUSH in build.py): two for every
pixel of a character. skin.py draws the surfaces; pixels with an alpha of 204 shine at night.
"""
import sys

import cv2

from pixel import *  # noqa: F403
from pixel import PX
from skin import bricks, clumps, cookie, curtains, planks, puffs, snow, tiles, tint

ART = SOURCE.parent / "art"; ART.mkdir(exist_ok=True)
WANT = sys.argv[1:]
SUN = (-.50, .62, .60)
K = PX                       # pixels per metre
SHAPES = {}
SIZE = {}


def save(name, im):
    im.save(ART / f"{name}.png", optimize=True); SIZE[name] = im.size


def want(name): return not WANT or any(name.startswith(w) for w in WANT)


def crop(im):
    """Cut the empty border, but keep the picture centred on the foot."""
    x0, y0, x1, y1 = im.getbbox(); w = im.size[0]; m = min(x0, w - x1); return im.crop((m, y0, w - m, im.size[1]))


# ---------------------------------------------------------------- surfaces
def flat_snow(at, c, around=False):
    """Glitter on every heap of snow, and soft shading on icing."""
    s = np.isin(at["mat"], [NAME.index(k) for k in ("CK_snow", "CK_whip")]) & at["on"]; n = at["n"]
    if around: a = at["across"] * 2 * math.pi; n = np.stack([n[..., 0] * np.cos(a) - n[..., 2] * np.sin(a), n[..., 1], n[..., 0] * np.sin(a) + n[..., 2] * np.cos(a)], -1)      # as seen from outside, wherever it hangs
    sun = n @ unit((-.45, .72, .53)); d = np.select([sun < .10, sun < .38, sun < .62, sun < .80], [-.150, -.100, -.056, -.022], .004)
    return np.where(s[..., None], hexlab("#fbfaff") + d[..., None] * (1, -.13, .40) + tint(snow(at["x"] + at["z"], at["y"], at["px"])), c)


FIR = [NAME.index(k) for k in ("CK_spruce", "CK_evergreen", "CK_darkmint", "CK_needles", "CK_branches", "CK_pine")]


GREEN = np.array([hexlab(c) for c in ("#0f3546", "#17505c", "#22706f", "#318a7e", "#4ba48d", "#74c09f", "#a2d9b5")])


def fir_skin(k, r, tall):
    """Every clump of needles has one tone: dark below the layer above, light towards the sun, paler near the top."""
    def paint(at, c):
        s = np.isin(at["mat"], FIR) & at["on"]; turn = 2 * math.pi * r; cu, cv, d = clumps(at["across"] * turn, at["down"] * tall, at["px"], turn, seed=k + 1)
        a = cu / r; sun = .5 + .5 * (np.cos(a) * .77 - np.sin(a) * .64); low = cv / tall; t = -.6 + 4.1 * np.clip((low - .42) / .40, 0, 1) + 1.5 * sun + .22 * k - 1.3 * np.clip((low - .90) / .08, 0, 1)
        t = np.clip(np.round(t * 2) / 2, 0, 6); f = np.floor(t).astype(int); q = t - f; tone = GREEN[f] * (1 - q[..., None]) + GREEN[np.minimum(6, f + 1)] * q[..., None]; under = s & (at["mat"] == NAME.index("CK_darkmint")) & (at["down"] > .72); tone = np.where(under[..., None], GREEN[0] * .7 + GREEN[1] * .3, tone)
        return flat_snow(at, np.where(s[..., None], tone + tint(np.where(under, d * .5, d)), c), True)
    return paint


def star_skin(at, c):
    """Ten facets, light and shade in turn."""
    s = np.isin(at["mat"], [NAME.index(k) for k in ("bulb_sugar", "bulb_fondant", "CK_gold")]) & at["on"] & (at["hi"][..., 0] - at["lo"][..., 0] > 1); mid = (at["lo"] + at["hi"]) / 2; a = np.arctan2(at["x"], at["y"] - 10.95); f = np.floor(a / (math.pi / 5)) % 2; d = np.where(f == 0, .016, -.040); rr = np.hypot(at["x"], at["y"] - 10.95); d = d - .030 * np.round(np.clip(rr / .9, 0, 1) * 3) / 3; return np.where(s[..., None], c + tint(d), c)


def icing(at, c):
    """The white edge of a roof: shining on top, soft violet towards the bottom."""
    s = np.isin(at["mat"], [NAME.index("CK_sugar")]) & at["on"]; j = np.cumsum(s, 0); left = np.cumsum(s[::-1], 0)[::-1]; d = np.select([j < 4, j < 8, left < 4, left < 10], [.05, .025, -.10, -.045], 0); return flat_snow(at, np.where(s[..., None], c + tint(d), c))


def cotton(at, c):
    """The crowns of the candy-floss trees."""
    big = (at["hi"] - at["lo"]).max(-1) > .75; s = big & at["on"] & ~np.isin(at["mat"], [NAME.index(k) for k in ("CK_snow", "CK_whip", "CK_mocha", "CK_plum", "CK_gold", "CK_butter")])
    u = at["across"] * at["across"].shape[1] * at["px"]; v = at["down"] * at["down"].shape[0] * at["px"]; return flat_snow(at, np.where(s[..., None], c + tint(puffs(u, v, at["px"])), c))


def cane(at, c):
    s = np.isin(at["mat"], [NAME.index(k) for k in ("CK_sugar", "CK_cherry", "CK_raspberry", "CK_strawberry")]) & at["on"]; i = (at["across"] - .5) * at["across"].shape[1]; j = at["down"] * at["down"].shape[0]; red = (j + i * .8) % 17 < 8; d = np.where(red[..., None], hexlab("#e8506a"), hexlab("#fff4e6")); return np.where(s[..., None], d + (c - BASE[at["mat"]]) * .7 + (.05, 0, 0), c)


def velvet(at, c):
    s = at["mat"] == NAME.index("CK_raspberry"); f = np.sin(at["across"] * 2 * math.pi * 5 + .5 * np.sin(at["across"] * 4 * math.pi)); d = np.select([f > .72, f > .15, f < -.80, f < -.30], [.030, .008, -.090, -.040], -.012); return np.where((s & at["on"])[..., None], c + tint(d), c)


def dome_skin(at, c):
    s = np.isin(at["mat"], [NAME.index(k) for k in ("CK_mint", "CK_soda", "CK_blueberry", "CK_blueberry_cream")]) & at["on"]; u = at["across"] * 2 * math.pi * 1.2; d = tiles(u, 9 - at["y"], at["px"], .17, 2 * math.pi * 1.2 / 40)[1]; return flat_snow(at, np.where(s[..., None], c + tint(d * .8), c), True)


def house_skin(name, q, drapes):
    door = "CK_teal" if name == "hall" else "CK_raspberry"
    def paint(at, c):
        x, y, z, n, lo, hi, px, on = (at[k] for k in ("x", "y", "z", "n", "lo", "hi", "px", "on")); is_ = lambda *k: np.isin(at["mat"], [NAME.index(v) for v in k]) & on
        side = np.abs(n[..., 0]) > np.abs(n[..., 2]); u = np.where(side, z, x); a0 = np.where(side, lo[..., 2], lo[..., 0]); a1 = np.where(side, hi[..., 2], hi[..., 0]); wide, high = a1 - a0, hi[..., 1] - lo[..., 1]; plain = np.abs(n[..., 1]) < .3
        def put(m, d): nonlocal c; c = np.where(m[..., None], c + tint(d), c)
        put(is_("CK_icing", "CK_sugar", "CK_strawberry_milk", "CK_blueberry_cream") & (wide > 1.3) & (high > 1.0) & plain & (y > .4), bricks(u + 7 * side, y - .45, px))
        post = is_("CK_sugar", "CK_strawberry", "CK_butter", "CK_raspberry") & (wide < .55) & (np.abs(np.abs(x) - q["w"] / 2) < .25) & (np.abs(np.abs(z) - q["d"] / 2) < .25)
        a = np.clip((u - a0) / np.maximum(wide, .01), 0, 1); put(post, np.select([a < .10, a < .20, (a > .26) & (a < .46), a > .90, a > .74], [-.050, -.016, .034, -.085, -.044], 0))
        put(is_("CK_baked") & plain, cookie(u + 3 * side, y, px, .58, .39)); put(is_("CK_cookie") & plain & (wide > 1.5), cookie(u, y + .02, px, .74, .5, 4) * .5)
        put(is_(door) & plain & (np.abs(x) < .74) & (y < 2.9) & ~side & (wide > .3), planks(x, y, px, .118))
        glass = is_("lampglass_frost") & plain; b = np.clip((y - lo[..., 1]) / np.maximum(high, .01), 0, 1); s, cloth = curtains(a, b, np.maximum(wide, .05), np.maximum(high, .05), px); room = glass & (wide < 1.25) & (high > .7) & (np.abs(np.abs(x)) > .75)
        base = hexlab("#ffd98f"); c = np.where((glass & ~(room & cloth))[..., None], base + tint(np.where(room, s, .030 * (1 - b) - .030 * b)), c); c = np.where((room & cloth)[..., None], hexlab(drapes) + tint(s), c)
        return flat_snow(at, c)
    return paint


def roof_skin(name, down, high, first):
    """Two rows of rounded tiles on every stripe of the owner's roof; a row has one colour from end to end."""
    slats = [NAME.index(k) for k in (("CK_mint", "CK_teal") if name == "hall" else ("CK_raspberry", "CK_icing"))]
    def paint(at, c):
        s = np.isin(at["mat"], slats) & at["on"]; dn = down(at["x"], at["y"]); row, d = tiles(at["z"] + 40, dn - first, at["px"], high, .335); stripe = np.floor(row / 2); shade = c - BASE[at["mat"]]; new = c.copy()
        for k in np.unique(stripe[s]):
            band = s & (np.floor((dn - first) / high / 2) == k); m = np.bincount(at["mat"][band], minlength=len(NAME)).argmax() if band.any() else slats[0]; hit = s & (stripe == k); new[hit] = BASE[m] + shade[hit] * .8 + (.012, 0, 0)
        return flat_snow(at, np.where(s[..., None], new + tint(d), c))
    return paint


# ---------------------------------------------------------------- houses
HOUSES = dict(hall=dict(w=5.38, d=3.48, h=3.51, r=1.70, door=1.38, top=2.36, tower=(0, -.236), drapes="#ffcfd6", row=.249, first=.10),
              church=dict(w=4.14, d=4.20, h=3.61, r=1.877, door=1.38, top=2.36, tower=(0, -.367), drapes="#ddcdf4", row=.249, first=.10))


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
    parts = [body, *turned]; back = Part(*(np.concatenate([getattr(b, k) for b in parts]) for k in "vnm"), np.concatenate([b.p + 9999 * i for i, b in enumerate(parts)]))
    W, H = round((w + .5) * K), round((h + r + .3) * K); wall = dict(caster=p, rim=False, skin=house_skin(name, q, q["drapes"]), bright=.06)
    save(f"{name}_front", picture(body, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0), K, W, H), W, H, SUN, **wall))
    save(f"{name}_back", picture(back, ortho((-1, 0, 0), (0, 1, 0), (0, 0, -1), (0, 0, 0), K, W, H), W, H, (.5, .62, -.6), **wall))
    D, H2 = round((d + .5) * K), round(h * K)
    save(f"{name}_side", picture(body, ortho((0, 0, 1), (0, 1, 0), (-1, 0, 0), (0, 0, 0), K, D, H2), D, H2, (-.62, .62, .45), **wall))
    # roof: one slope seen square on, and the icing along its edges
    run = math.hypot(a, r); s = (-a / run, -r / run); nrm = (-r / run, a / run); L = round(2 * e * K); R = round((run + .1) * K)
    slab = top.where(lambda lo, hi: hi[0] < .4)
    save(f"{name}_roof", picture(slab, lambda v: (L / 2 + v[..., 2] * K, (v[..., 0] * s[0] + (v[..., 1] - h - r - .12) * s[1]) * K, v[..., 0] * nrm[0] + (v[..., 1] - h - r) * nrm[1]), L, R, (-.55, .78, .30), caster=p, rim=False, skin=roof_skin(name, lambda x, y: x * s[0] + (y - h - r) * s[1], q["row"], q["first"])))
    B = round(.62 * K); half = round((a + .1) * K)
    save(f"{name}_barge", picture(top.keep(top.v[..., 2].mean(1) > e - .2), lambda v: (half + v[..., 0] * K, B * .5 - (v[..., 1] - line(v[..., 0]) - .10) * K, v[..., 2]), half, B, SUN, rim=False, gap=.3, skin=icing, bright=.62))
    E = round(.60 * K)
    save(f"{name}_eave", picture(top.where(lambda lo, hi: mid(lo[0], hi[0]) < -a + .3), lambda v: (L / 2 + v[..., 2] * K, (h + .27 - v[..., 1]) * K, -v[..., 0]), L, E, (-.62, .62, .45), gap=.3, skin=icing, bright=.62))
    # corner column
    c = p.where(lambda lo, hi: (np.abs(mid(lo[0], hi[0]) + w / 2) < .03) & (np.abs(mid(lo[2], hi[2]) - d / 2) < .03) & (hi[0] - lo[0] < .5)).move(x=w / 2, z=-d / 2)
    save(f"{name}_column", picture(*around(c, 72 * 2, H2, 0, h), 72 * 2, H2, SUN, rim=False, outline=False, bright=.06))
    # doorway
    door = body.where(lambda lo, hi: (np.maximum(np.abs(lo[0]), np.abs(hi[0])) < q["door"] / 2 + .32) & (lo[2] > d / 2 - .02) & (lo[1] > .3) & (hi[1] < q["top"] + .75))
    W, H = round((q["door"] + .62) * K), round((q["top"] + .34) * K)
    save(f"{name}_door", picture(door, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, .35, 0), K, W, H), W, H, SUN, skin=wall["skin"], bright=.06))
    # tower
    y0, y1 = h + r * .30, up.v[..., 1].max(); t = up.move(x=-tx, z=-tz)
    if name == "hall":
        H = round(3.2 * K); t = Part(*(getattr(up, k) for k in "vnmp")).move(x=-tx, z=-tz); dome = t.where(lambda lo, hi: lo[1] < 6.68)
        save("hall_dome", picture(*around(dome, 2 * K * 4, round((6.72 - 4.55) * K * 1.25), 4.55, 6.72), 2 * K * 4, round((6.72 - 4.55) * K * 1.25), SUN, rim=False, gap=.2, skin=dome_skin, bright=.08))
        save("hall_flag", crop(picture(t.where(lambda lo, hi: hi[1] > 6.68), ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (.35, 6.60, 0), K, 180, 200), 180, 200, SUN)))
    else:
        box = t.drop('CK_snow').where(lambda lo, hi: hi[1] < 5.72); s_ = round(1.84 * K); b_ = round((5.70 - 3.9) * K)
        save("church_belfry", picture(box, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 3.9, 0), K, s_, b_), s_, b_, SUN, rim=False, skin=wall["skin"], bright=.06))
        cap = t.where(lambda lo, hi: (lo[1] > 5.6) & (lo[1] < 7.1))
        save("church_cap", picture(*around(cap, 8 * 104, round(1.55 * K * 1.3), 5.66, 7.21), 8 * 104, round(1.55 * K * 1.3), SUN, rim=False, skin=dome_skin, bright=.08))
        save("church_cross", crop(picture(t.where(lambda lo, hi: lo[1] >= 7.0), view(12, K, 120, 144, (0, 7.12, 0)), 120, 144, SUN)))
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
        w = round(2 * math.pi * r * K * .94); h = round(math.hypot(r, height) * K * .94)
        both = Part(*(np.concatenate([getattr(b, a) for b in (pines[k], small[k])]) for a in "vnm"), np.concatenate([pines[k].p, small[k].p + 9999]))
        y0, y1 = pines[k].v[..., 1].min(), pines[k].v[..., 1].max()
        q, pr = around(both, w, h, y0, y1); im = picture(q, pr, w, h, SUN, caster=whole, rim=False, gap=.16, skin=fir_skin(k, r, y1 - y0), bright=.12)
        save(f"pine{k}", im)
        q, pr = around(pines[k], w, h, y0, y1); _, dep, on = picture(q, pr, w, h, SUN, outline=False, depth=True, ao=False)
        dep = np.where(on, dep, np.nan)
        SHAPES[f"pine{k}"] = dep[::8, ::8].astype("f4"); SHAPES[f"pine{k}.y"] = np.array([y0, y1], "f4")

if want("orn"):
    # one ornament of every kind, seen from the front and a little above
    def swag(k, t, dr=0.0):
        a = math.radians((t - .5 + .52 * (k % 2)) * 360 / ARCS[k]); L = math.sin(math.pi * (t % 1)) ** 1.65 if t % 1 else 0
        z, r, h = [(2.64, 4.01, 3.28), (4.09, 3.43, 3.02), (5.42, 2.87, 2.86), (6.76, 2.31, 2.64), (8.03, 1.72, 2.31), (9.21, 1.18, 1.87)][k]
        rd = r * (.839 + .192 * L) + .066 + dr; return np.array([rd * math.sin(a), z + .359 * h - L * .265 * h, rd * math.cos(a)]), a
    def cut(k, t, dr, lift, size, name, test):
        at, a = swag(k, t, dr); g = part(f"garland{k}").where(lambda lo, hi: ((hi - lo).max(0) > .13) & ((hi - lo).max(0) < 3) & (np.sqrt((((lo + hi) / 2 - (at + (0, lift, 0))[:, None]) ** 2).sum(0)) < test))
        g = g.move(*-at).spin(a); lo, hi = g.v.reshape(-1, 3).min(0), g.v.reshape(-1, 3).max(0); w = round((hi[0] - lo[0] + .1) * K); h = round((hi[1] - lo[1] + .18) * K)
        save("orn_" + name, picture(g, view(18, K, w, h, ((lo[0] + hi[0]) / 2, lo[1] - .03, 0)), w, h, SUN, gap=.16, bright=.14, skin=cane if name == "candy" else None)); return round(lo[1], 2)
    k = 0
    print("bow", cut(0, 0, .078, -.1, .5, "bow", .45), "star", cut(0, 1, .078, 0, .5, "star", .30), "candy", cut(0, 2, .078, -.1, .5, "candy", .5))
    for c in range(6):                                               # six ball colours
        for i in range(9):
            if [i_ for i_ in range(9) if (i_ % 6) == c][0] == i:
                print("ball", c, cut(0, i + .5, .09, -.33, .3, f"ball{c}", .30))
if want("star"):
    s = part("star"); save("star", crop(picture(s, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 10.0, 0), K, 260, 320), 260, 320, SUN, skin=star_skin)))
if want("plinth"):
    p = part("plinth"); foot = p.where(lambda lo, hi: (hi[1] < 1.6)); h = round(.82 * K); w = round(2 * math.pi * 4.1 * K)
    # sixteen bulbs repeat, so a quarter turn is enough
    q, pr = around(p.where(lambda lo, hi: hi[1] < .76), w // 8, h, -.07, .75, 0, math.pi / 4); save("plinth_side", picture(q, pr, w // 8, h, SUN, rim=False, outline=False, ao=False, sunny=0, bright=.27, skin=flat_snow))
    q, pr = around(p.where(lambda lo, hi: (lo[1] > .7) & (hi[1] < 1.6)), 202, 80, .75, 1.5, 0, math.pi / 4); save("plinth_drum", picture(q, pr, 202, 80, SUN, rim=False, outline=False, ao=False, sunny=0, bright=.27, skin=velvet))

# ---------------------------------------------------------------- furniture
if want("lamp"):
    save("lamp", crop(picture(part("lamp").move(11.155, -.05, 1.845), view(20, K, 180, 460), 180, 460, SUN)))
    s = part("starlamp"); lo, hi = s.v.reshape(-1, 3).min(0), s.v.reshape(-1, 3).max(0)
    save("starlamp", crop(picture(s.move(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2), view(20, K, 180, 460), 180, 460, SUN)))
if want("fence"):
    f = part("fence"); post = lambda lo, hi: (hi[0] - lo[0] > .2) & (hi[0] - lo[0] < .5) & (hi[2] - lo[2] < .5)
    step = math.radians(57.2 / 28); a0 = math.radians(-28.6) + step * 10
    rails = f.where(lambda lo, hi: ~post(lo, hi)); w = round(5 * step * 12.54 * K); h = round(.86 * K)
    q, pr = around(rails, w, h, 0, .86, a0, a0 + 5 * step); save("fence_rail", picture(q, pr, w, h, SUN, gap=.3))
    x, z = 12.54 * math.sin(a0), 12.54 * math.cos(a0)
    one = f.where(lambda lo, hi: post(lo, hi) & (np.hypot((lo[0] + hi[0]) / 2 - x, (lo[2] + hi[2]) / 2 - z) < .1)).move(-x, 0, -z)
    save("fence_post", picture(*around(one, 120, round(1.06 * K), 0, 1.06), 120, round(1.06 * K), SUN, rim=False, outline=False))
if want("rim"):
    p = part("rim"); per = 2 * math.pi / 56; near = np.abs(np.arctan2(p.v[..., 0], p.v[..., 2])).max(1) < .5; p = p.keep(near); w = round(per * 12.95 * K); h = round(1.94 * K)
    q, pr = around(p, w, h, -1.90, .04, -per / 2, per / 2); save("rim", picture(q, pr, w, h, (-.4, .62, .68), rim=False, gap=.09))
if want("ribbon"):
    p = part("ribbon"); g = p.where(lambda lo, hi: hi[2] < 20); a = math.radians(29); w = round(2 * a * 13.1 * K); h = round(1.0 * K)
    q, pr = around(g, w, h, -1.02, -.02, -a, a); save("ribbon", picture(q, pr, w, h, SUN, gap=.2))
if want("gate"):
    a = math.radians(166); g = part("gate").move(-27.84 * math.sin(a), 1.26, -27.84 * math.cos(a)).spin(-math.radians(14)); W, H = round(3.9 * K), round(3.0 * K)
    print("gate", g.v.reshape(-1, 3).min(0), g.v.reshape(-1, 3).max(0))
    save("gate", picture(g, ortho((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0), K, W, H), W, H, SUN))

# ---------------------------------------------------------------- winter woods, seen the way the game's camera looks
if want("wood"):
    for name, key in (("wood_blue", "tree_blue"), ("wood_rose", "tree_rose"), ("wood_grape", "tree_grape"), ("wood_fir", "fir")):
        p = part(key); lo, hi = p.v.reshape(-1, 3).min(0), p.v.reshape(-1, 3).max(0)
        im = picture(p.move(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2), view(34, K, 560, 760, (0, 0, 0)), 560, 760, SUN, skin=flat_snow if "fir" in key else cotton); save(name, crop(im)); print(name, im.getbbox(), SIZE[name])
if want("drift"):
    p = part("drifts"); k, lo, hi = p.pieces(); c = (lo + hi) / 2; rng = np.random.default_rng(5); done = []
    for i in rng.permutation(len(k)):
        near = np.hypot(*(c[:, [0, 2]] - c[i, [0, 2]]).T) < .75
        if near.sum() < 6 or any(np.hypot(*(c[i, [0, 2]] - d)) < 3 for d in done): continue
        done.append(c[i, [0, 2]]); g = p.keep(np.isin(p.p, k[near])); m = g.v.reshape(-1, 3); im = picture(g.move(-(m[:, 0].min() + m[:, 0].max()) / 2, -m[:, 1].min(), -(m[:, 2].min() + m[:, 2].max()) / 2), view(34, K, 320, 220, (0, 0, 0)), 320, 220, SUN, skin=flat_snow); save(f"drift{len(done) - 1}", crop(im))
        if len(done) == 4: break

if want("flower"):
    from flowers import clumps as heaps
    from flowers import pots
    for name, im in heaps().items(): save("flower_" + name, im)
    for name, im in pots().items(): save("pot_" + name, im)

if SHAPES: np.savez_compressed(ART / "shapes.npz", **SHAPES)
print(sum((ART / f"{n}.png").stat().st_size for n in SIZE) // 1024, "KB,", sum(a * b for a, b in SIZE.values()) // 1000, "k pixels")
