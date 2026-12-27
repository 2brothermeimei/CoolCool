#!/usr/bin/env python3
"""Carry an approved plush restyle over to a whole sprite sheet.

    python3 scripts/plush-style/plush.py export noah noah.png
    python3 scripts/plush-style/plush.py export c.json old.png
    python3 scripts/plush-style/plush.py check  returned.png [--before earlier.png] [--config c.json] [--save standing.png]
    python3 scripts/plush-style/plush.py colors c.json
    python3 scripts/plush-style/plush.py test   c.json
    python3 scripts/plush-style/plush.py apply  c.json [--write]

export  draws the reference pictures for the image AI: Noah, or the old poses of a config.
check   inspects a picture an image AI returned: pixel grid, background, outline, silhouettes.
colors  lists the old colours, and which ones the approved poses never show.
test    hides one approved pose at a time, paints it, and measures the difference.
apply   restyles every frame. Without --write the result only goes to the preview folder.

The guide is docs/plush-art-style.md. Needs numpy, pillow, scipy and scikit-learn.
"""
import argparse
import io
import json
import os
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
SPRITES = "ro-survivors-frontend-2026-12-02/assets/sprites/"
LOOK = Path(os.environ.get("PLUSH_LOOK") or Path(tempfile.gettempdir()) / "plush-style")
MAGENTA = (255, 0, 255)
PAD = 8


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def code(h):
    return int(h, 16)


def codes(a):
    return a[..., 0].astype(int) << 16 | a[..., 1].astype(int) << 8 | a[..., 2]


def edge(m):
    """The outermost pixels of a silhouette."""
    return m & ~nd.binary_erosion(np.pad(m, 1))[1:-1, 1:-1]


def largest(m):
    lab, n = nd.label(m, np.ones((3, 3)))
    return lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1))) if n else m


# ---- pictures with one pose per island on magenta -----------------------------------

def grid_size(a):
    """How many image pixels make one art pixel."""
    best = 1
    for s in range(2, 17):
        if a.shape[0] % s or a.shape[1] % s:
            continue
        small = a[::s, ::s]
        if (np.repeat(np.repeat(small, s, 0), s, 1) == a).all():
            best = s
    return best


def poses(path):
    """RGBA poses in reading order, one art pixel per pixel."""
    a = np.array(Image.open(path).convert("RGB"))
    s = grid_size(a)
    a = a[::s, ::s]
    lab, _ = nd.label((a != MAGENTA).any(2), np.ones((3, 3)))
    found = []
    for i, box in enumerate(nd.find_objects(lab)):
        m = lab[box] == i + 1
        if m.sum() >= 50:
            found.append((box[0].start, box[0].stop, box[1].start, np.dstack([a[box] * m[..., None], m * 255]).astype("uint8")))
    rows = []
    for f in sorted(found, key=lambda f: (f[0] + f[1]) / 2):
        if rows and f[0] < max(q[1] for q in rows[-1]) - 5:
            rows[-1].append(f)
        else:
            rows.append([f])
    return [f[3] for r in rows for f in sorted(r, key=lambda f: f[2])], s, a


# ---- the old sheet --------------------------------------------------------------------

class Sheet:
    def __init__(self, cfg):
        name, rev = cfg["sheet"], cfg["oldRev"]
        self.path = SPRITES + name
        self.json = json.loads(self.git(rev, ".json"))
        self.image = np.array(Image.open(io.BytesIO(self.git(rev, ".png"))).convert("RGBA"))
        self.boxes = self.json["frames"]
        self.alpha = cfg.get("alpha", 128)

    def git(self, rev, ext):
        try:
            return subprocess.check_output(["git", "show", f"{rev}:{self.path}{ext}"], cwd=ROOT, stderr=subprocess.PIPE)
        except subprocess.CalledProcessError:
            sys.exit(f"Cannot read {self.path}{ext} at {rev}. In a shallow clone run: git fetch --depth 1 origin {rev}")

    def frame(self, i):
        """The frame with hard edges: opaque or empty, nothing between."""
        x, y, w, h = self.boxes[i][:4]
        a = self.image[y:y + h, x:x + w].copy()
        solid = a[..., 3] >= self.alpha
        if self.alpha != 128:                      # a soft halo leaves loose specks behind
            solid = largest(solid)
        soft = a[..., 3:] / 255
        a[..., :3] = np.round(a[..., :3] * soft)
        a[..., 3] = solid * 255
        a[~solid] = 0
        return a


# ---- learning old look -> new look, pixel by pixel ------------------------------------

class Painter:
    def __init__(self, cfg):
        self.cfg = cfg
        self.sheet = Sheet(cfg)
        self.refs = cfg["poses"]
        self.new = dict(zip(self.refs, poses(ROOT / cfg["approved"])[0], strict=True))
        self.fixed = {code(a): rgb(b) for a, b in cfg.get("fixed", {}).items()}
        self.old = {i: self.sheet.frame(i) for i in range(len(self.sheet.boxes))}
        for i in self.refs:
            a, b = self.old[i][..., 3] > 0, self.new[i][..., 3] > 0
            if a.shape != b.shape or (a != b).any():
                sys.exit(f"Approved pose for frame {i} has another silhouette ({b.shape[::-1]}, old {a.shape[::-1]}). "
                         "Try another \"alpha\", or have the pose redrawn on the old shape.")
        seen = Counter()
        for i in self.refs:
            seen.update(codes(self.old[i])[self.old[i][..., 3] > 0].tolist())
        self.body = seen
        self.group()

    def group(self):
        """A few colour families; the distance to each tells a pixel where it sits."""
        c = np.array(sorted(self.body))
        v = np.dstack([c >> 16, c >> 8 & 255, c & 255])[0].astype(float)
        if len(c) > 12:
            from sklearn.cluster import KMeans
            w = np.array([self.body[k] for k in c.tolist()]) ** .5
            lab = KMeans(10, n_init=5, random_state=0).fit(v, sample_weight=w).labels_
        else:
            lab = np.arange(len(c))
        self.families = [c[lab == g] for g in range(lab.max() + 1)]
        self.known, self.known_family = v, lab

    def unmapped(self):
        """Colours that neither an approved pose nor "fixed" explains."""
        out = Counter()
        for i, a in self.old.items():
            for k, n in Counter(codes(a)[a[..., 3] > 0].tolist()).items():
                if k in self.body or k in self.fixed:
                    continue
                v = np.array([k >> 16, k >> 8 & 255, k & 255])
                if np.abs(self.known - v).sum(1).min() > 60:
                    out[k] += n
        return Counter({k: n for k, n in out.items() if n >= 10})     # single stray pixels follow their neighbours

    def features(self, a):
        m = a[..., 3] > 0
        k = np.where(m, codes(a), -1)
        effect = m & np.isin(k, [c for c in self.fixed if c not in self.body])
        body = m & ~effect
        c = a[..., :3].astype(float)
        if body.any() and effect.any():            # look through what is painted over the body
            near = nd.distance_transform_edt(~body, return_distances=False, return_indices=True)
            c = np.where(effect[..., None], c[near[0], near[1]], c)
        c *= m[..., None]
        h, w = m.shape
        out = []
        p = np.pad(c, ((3, 3), (3, 3), (0, 0)))
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                d = abs(dy) + abs(dx)
                if d <= 2 or d == 3 and not dy * dx:
                    out += [p[3 + dy:3 + dy + h, 3 + dx:3 + dx + w, q] for q in range(3)]
        core = nd.binary_opening(np.pad(body, 2))[2:-2, 2:-2] & m
        if core.sum() < 30:
            core = m
        out.append(np.minimum(nd.distance_transform_edt(np.pad(core, 1))[1:-1, 1:-1], 20))
        fam = self.known_family[((c[..., None, :] - self.known) ** 2).sum(-1).argmin(-1)]
        for g in range(len(self.families)):
            t = m & (fam == g)
            out.append(np.minimum(nd.distance_transform_edt(~t), 12) if t.any() else np.full((h, w), 12.))
        light, weight = c.mean(2), m.astype(float)
        for s in (1.5, 3, 6):
            out.append(nd.gaussian_filter(light * weight, s) / np.maximum(nd.gaussian_filter(weight, s), 1e-3))
        ys, xs = np.nonzero(core)
        yy, xx = np.mgrid[:h, :w]
        v = (yy - ys.min()) / max(np.ptp(ys), 1)
        u = (xx - (xs.min() + xs.max()) / 2) / max(np.ptp(xs), 1) * 2
        return np.dstack(out + [v, np.abs(u), u]).astype("float32"), m, body

    def learn(self, refs, trees):
        from sklearn.ensemble import ExtraTreesRegressor
        x, y = [], []
        for i in refs:
            f, m, _ = self.features(self.old[i])
            x.append(f[m])
            y.append(self.new[i][m][:, :3])
        self.model = ExtraTreesRegressor(trees, max_features=.4, n_jobs=-1, random_state=2).fit(np.vstack(x), np.vstack(y))

    def paint(self, i):
        """One restyled frame, and how far its corner moved (x, y)."""
        a = self.old[i]
        if i in self.new_done:
            return self.new_done[i], 0, 0
        lock = next((q for q in self.cfg.get("locks", []) if i in q["frames"]), None)
        if lock:
            a = np.pad(a, ((PAD, PAD), (PAD, PAD), (0, 0)))
        f, m, body = self.features(a)
        k = codes(a)
        z = np.zeros(m.shape + (3,))
        if body.any():
            z[body] = self.model.predict(f[body])
        for c, v in self.fixed.items():
            z[m & (k == c)] = v
        for family in self.cfg.get("smooth", []):
            t = m & np.isin(k, [code(c) for c in family])
            if t.sum() > 12:
                g = np.maximum(nd.gaussian_filter(t.astype(float), .9), 1e-6)
                soft = np.dstack([nd.gaussian_filter(z[..., q] * t, .9) / g for q in range(3)])
                z = np.where(t[..., None], soft * .75 + z * .25, z)
        dx = dy = 0
        if lock:
            z, m = self.lock_part(lock, a, z, m)
        if self.cfg.get("outline"):
            z[edge(m)] = rgb(self.cfg["outline"])
        out = np.dstack([np.round(np.clip(z, 0, 255)), m * 255]).astype("uint8")
        out[~m] = 0
        if lock:
            ys, xs = np.nonzero(m)
            out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            dx, dy = int(xs.min()) - PAD, int(ys.min()) - PAD
        return out, dx, dy

    def lock_part(self, lock, a, z, m):
        """Paste a part that only slides (a head) from the approved pose."""
        ref, rows, (x0, x1) = lock["ref"], lock["rows"], lock["x"]
        old, new = self.old[ref].astype(float), self.new[ref]
        want, have = old[:rows - 4, x0:x1, :3], a[..., :3].astype(float)
        tries = []
        for dy in range(-6, 7):
            for dx in range(-7, 8):
                y, x = PAD + dy, PAD + x0 + dx
                if y >= 0 and x >= 0 and x + want.shape[1] <= a.shape[1]:
                    tries.append((np.abs(have[y:y + want.shape[0], x:x + want.shape[1]] - want).mean(), y, x))
        _, y, x = min(tries)
        part = new[:rows, x0:x1]
        w = part.shape[1]
        zone = np.zeros_like(m)                    # an open side reaches the border of the frame
        zone[:y + rows, 0 if x0 == 0 else x:None if x1 == new.shape[1] else x + w] = True
        pm, pc = np.zeros_like(m), np.zeros_like(z)
        pm[y:y + rows, x:x + w] = part[..., 3] > 0
        pc[y:y + rows, x:x + w] = part[..., :3]
        return np.where((pm & zone)[..., None], pc, z), largest((m & ~zone) | (pm & zone))

    @property
    def new_done(self):
        return self.new if not getattr(self, "hidden", False) else {}


# ---- output ---------------------------------------------------------------------------

def pack(painter, frames):
    """The atlas, on its old layout when no frame changed size."""
    boxes = painter.sheet.boxes
    if all(f.shape[1] == b[2] and f.shape[0] == b[3] for (f, _, _), b in zip(frames, boxes)):
        out = np.zeros_like(painter.sheet.image)
        for (f, _, _), (x, y, w, h, *_) in zip(frames, boxes):
            out[y:y + h, x:x + w] = f
        return out, boxes
    x = y = high = 0
    placed, width = [], max(painter.sheet.image.shape[1], 1024) + 64
    for (f, dx, dy), b in zip(frames, boxes):
        h, w = f.shape[:2]
        if x + w > width:
            x, y, high = 0, y + high + 1, 0
        placed.append([x, y, w, h, b[4] - dx, b[5] - dy])
        x, high = x + w + 1, max(high, h)
    out = np.zeros((y + high, max(p[0] + p[2] for p in placed), 4), "uint8")
    for (f, _, _), (x, y, w, h, *_) in zip(frames, placed):
        out[y:y + h, x:x + w] = f
    return out, placed


def index_colours(a, n, keep):
    from sklearn.cluster import MiniBatchKMeans
    from scipy.spatial import cKDTree
    m = a[..., 3] > 0
    u, inv, count = np.unique(a[m][:, :3], axis=0, return_inverse=True, return_counts=True)
    if len(u) <= n:
        c = u.astype(int)
    else:                                          # the square root lets small things (eyes) keep their colours
        c = np.round(MiniBatchKMeans(n, n_init=2, random_state=0, batch_size=8192).fit(u.astype(float), sample_weight=count ** .5).cluster_centers_).astype(int)
    used = []
    for h in keep:
        d = np.abs(c - rgb(h)).sum(1)
        d[used] = 1e9
        used.append(int(d.argmin()))
        c[used[-1]] = rgb(h)
    idx = np.zeros(m.shape, "uint8")
    idx[m] = cKDTree(c).query(u)[1][inv.ravel()] + 1
    im = Image.fromarray(idx, "P")
    im.putpalette([0, 0, 0] + c.ravel().tolist())
    return im


def preview(painter, atlas, boxes, path):
    """Every action, old above new, as an animation."""
    acts = [(n, a) for n, a in painter.sheet.json["actions"].items()]
    cells = [(n, a["dirs"][d]) for n, a in acts for d in ({0, 2, 4} if len(acts) < 4 else {0}) if d < len(a["dirs"])]
    both = [(painter.sheet.image, painter.sheet.boxes), (atlas, boxes)]
    left, up = (max(b[q] for b in painter.sheet.boxes) + 4 for q in (4, 5))
    w = left + max(b[2] - b[4] for b in painter.sheet.boxes) + 4
    h = up + max(b[3] - b[5] for b in painter.sheet.boxes) + 4
    shots = []
    for t in range(max(len(c[1]) for c in cells) * 2):
        c = Image.new("RGBA", (w * len(cells), h * 2), (120, 140, 125, 255))
        for row, (img, bs) in enumerate(both):
            for col, (_, fs) in enumerate(cells):
                x, y, bw, bh, ax, ay = bs[fs[t % len(fs)]]
                c.alpha_composite(Image.fromarray(img[y:y + bh, x:x + bw]), (col * w + left - ax, row * h + up - ay))
        shots.append(c.resize((c.width * 2, c.height * 2), 0).convert("RGB"))
    pal = shots[0].quantize(255, dither=0)
    shots = [s.quantize(palette=pal, dither=0) for s in shots]
    shots[0].save(path, save_all=True, append_images=shots[1:], duration=110, loop=0)
    print("preview", path, "- columns:", ", ".join(c[0] for c in cells))


# ---- commands -------------------------------------------------------------------------

def export(args):
    if args.config == "noah":                      # his sheet stores palette indexes in the red channel
        folder = ROOT / "ro-survivors-frontend-2026-12-02/assets/parts"
        sheet = np.array(Image.open(folder / "body_noah_m.png").convert("RGBA"))
        pal = np.array(Image.open(folder / "body_noah_m.pal.png").convert("RGBA"))[0]
        data = json.loads((folder / "body_noah_m.json").read_text())
        found = []
        for d in data["actions"]["idle"]["dirs"]:
            x, y, w, h = data["frames"][d[0][0]][:4]
            part = sheet[y:y + h, x:x + w]
            a = pal[part[..., 0]].copy()
            a[..., 3] = (part[..., 3] > 0) * 255
            found.append(a)
    else:
        cfg = json.loads(Path(args.config).read_text())
        old = Sheet(cfg)
        found = [old.frame(i) for i in cfg["poses"]]
    w, h = (max(a.shape[q] for a in found) + 16 for q in (1, 0))
    rows = -(-len(found) // 4)
    out = Image.new("RGB", (w * min(4, len(found)), h * rows), MAGENTA)
    for i, a in enumerate(found):
        im = Image.fromarray(a)
        out.paste(im, (i % 4 * w + (w - im.width) // 2, i // 4 * h + h - 8 - im.height), im)
    out.resize((out.width * 4, out.height * 4), 0).save(args.image)
    print("wrote", args.image, f"{out.width * 4} x {out.height * 4}, 1 art pixel = 4 x 4")


def check(args):
    found, scale, art = poses(args.image)
    ok = True

    def line(good, text):
        nonlocal ok
        ok &= good
        print("ok  " if good else "FIX ", text)

    line(scale > 1, f"pixel grid: 1 art pixel = {scale} x {scale} image pixels" + ("" if scale > 1 else " (not aligned, or not enlarged)"))
    a = art.astype(int)
    fg = (art != MAGENTA).any(2)
    line(bool((~fg).any()), f"pure #ff00ff background covers {(~fg).mean():.0%}")
    pink = fg & (a[..., 0] - a[..., 1] > 90) & (a[..., 2] - a[..., 1] > 90)
    line(not pink.any(), f"magenta tinted pixels left on the sprites: {pink.sum()}")
    black = fg & (a.sum(2) < 60)
    line(not black.any(), f"near-black pixels: {black.sum()}")
    print(f"      {len(found)} poses, reading order")
    for i, p in enumerate(found):
        m = p[..., 3] > 0
        rim = Counter("%06x" % c for c in codes(p)[edge(m)].tolist()).most_common(2)
        print(f"      {i}: {m.shape[1]} x {m.shape[0]}, {len(np.unique(codes(p)[m]))} colours, outline " + ", ".join(f"#{c} {n / edge(m).sum():.0%}" for c, n in rim))
    if args.before:
        _, _, was = poses(args.before)
        if was.shape != art.shape:
            line(False, f"size changed from {was.shape} to {art.shape}")
        else:
            diff = (was != art).any(2)
            lab, _ = nd.label(nd.binary_dilation(diff, iterations=2))
            print(f"      changed art pixels since the earlier picture: {diff.sum()}")
            for b in nd.find_objects(lab):
                print(f"      changed area x {b[1].start}-{b[1].stop}, y {b[0].start}-{b[0].stop}")
    if args.config:
        cfg = json.loads(Path(args.config).read_text())
        sheet = Sheet(cfg)
        for i, p in zip(cfg["poses"], found):
            m, o = p[..., 3] > 0, sheet.frame(i)[..., 3] > 0
            same = m.shape == o.shape
            line(same and not (m != o).any(), f"silhouette of frame {i}: " + (f"{(m != o).sum()} pixels differ" if same else f"{m.shape[::-1]}, old {o.shape[::-1]}"))
    if args.save:
        Image.fromarray(art).save(args.save, optimize=True)
        print("saved one pixel per art pixel:", args.save)
    sys.exit(0 if ok else 1)


def colors(args):
    p = Painter(json.loads(Path(args.config).read_text()))
    print("in the approved poses (learned; a spread near 0 can go in \"fixed\"):")
    for k, n in p.body.most_common(40):
        v = np.vstack([p.new[i][(codes(p.old[i]) == k) & (p.old[i][..., 3] > 0)][:, :3] for i in p.refs])
        print(f"  {k:06x} {n:7} -> {''.join('%02x' % round(q) for q in v.mean(0))}  spread {v.std(0).max():.0f}")
    gap = p.unmapped()
    print("need an entry in \"fixed\":" if gap else "every other colour is covered")
    for k, n in gap.most_common():
        print(f"  {k:06x} {n:7}")


def test(args):
    p = Painter(json.loads(Path(args.config).read_text()))
    p.hidden = True
    p.cfg = {**p.cfg, "locks": []}
    for i in p.refs:
        p.learn([q for q in p.refs if q != i], 120)
        a = p.paint(i)[0]
        m = a[..., 3] > 0
        d = np.abs(a[m][:, :3].astype(int) - p.new[i][m][:, :3])
        print(f"frame {i}: mean difference {d.mean():.1f} of 255, pixels off by more than 40: {(d.max(1) > 40).mean():.1%}")


def apply(args):
    cfg = json.loads(Path(args.config).read_text())
    p = Painter(cfg)
    gap = p.unmapped()
    if gap:
        sys.exit("Colours without a rule, see the colors command: " + ", ".join("%06x" % k for k in gap))
    p.learn(p.refs, 200)
    p.model.n_jobs = 1                             # single frames are too small to share out
    frames = [p.paint(i) for i in range(len(p.sheet.boxes))]
    atlas, boxes = pack(p, frames)
    im = index_colours(atlas, cfg.get("colors", 128), cfg.get("keep", []))
    LOOK.mkdir(parents=True, exist_ok=True)
    data = {**p.sheet.json, "frames": boxes}
    folders = [LOOK] + ([ROOT / SPRITES] if args.write else [])
    for d in folders:
        im.save(d / f"{cfg['sheet']}.png", transparency=0, optimize=True)
        (d / f"{cfg['sheet']}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
        print("wrote", d / f"{cfg['sheet']}.png", (d / f"{cfg['sheet']}.png").stat().st_size, "bytes")
    preview(p, np.array(im.convert("RGBA")), boxes, LOOK / f"{cfg['sheet']}.gif")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(required=True)
    c = sub.add_parser("export")
    c.add_argument("config", help='a config, or the word "noah"')
    c.add_argument("image")
    c.set_defaults(run=export)
    c = sub.add_parser("check")
    c.add_argument("image")
    c.add_argument("--before")
    c.add_argument("--config")
    c.add_argument("--save")
    c.set_defaults(run=check)
    for name, run in (("colors", colors), ("test", test), ("apply", apply)):
        c = sub.add_parser(name)
        c.add_argument("config")
        if name == "apply":
            c.add_argument("--write", action="store_true")
        c.set_defaults(run=run)
    args = ap.parse_args()
    args.run(args)
