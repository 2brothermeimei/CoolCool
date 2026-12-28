#!/usr/bin/env python3
"""Pack the 遠征隊長's full set of actions into one game sheet.

    python3 scripts/candy-npc/build-captain.py            # preview only, in test-results/candy-npc/
    python3 scripts/candy-npc/build-captain.py --write    # also writes expedition_captain.{json,png}

The approved frames live in assets-src/expedition-captain/<action>_<view>_sheet.png with
a _timing.json beside each. Pixels are copied as they are. Standing comes from
npc_knight, the sheet he uses in town, so both show the same captain.

Anchors are measured here, not read from the timing files (those count from different
corners): y is the row under the lowest foot, x lines the head up with the standing
picture of the same view, so he never jumps sideways when the action changes.
"""
import argparse, json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets-src/expedition-captain"
OUT = ROOT / "ro-survivors-frontend-2026-12-02/assets/sprites"
NAME = "expedition_captain"
WIDTH = 1024
# The game counts clockwise from south as seen on screen: S SW W NW N NE E SE.
DIRS = ["front", "front-left", "left", "back-left", "back", "back-right", "right", "front-right"]
# Drawn for four views and shared by eight, like 諾亞's.
PUNCH = ["right", "left", "left", "back-left", "back-left", "back-right", "right", "right"]
HEAD = 45  # rows from the top that hold only the head


def cut(sheet, box):
    return np.array(sheet.crop(box).convert("RGBA"))


def trim(a, ax, ay):
    ys, xs = np.nonzero(a[..., 3])
    x, y = xs.min(), ys.min()
    return a[y:ys.max() + 1, x:xs.max() + 1], int(ax - x), int(ay - y)


def load(action, view):
    timing = json.loads((SRC / f"{action}_{view}_timing.json").read_text("utf8"))
    sheet = Image.open(SRC / f"{action}_{view}_sheet.png")
    w, h = timing["frameWidth"], timing["frameHeight"]
    return [cut(sheet, (i * w, 0, i * w + w, h)) for i in range(timing["frameCount"])], timing


def head(a, ax, size=400):
    """Head silhouette on a common canvas, ax at the middle, top row at 0."""
    out = np.zeros((HEAD, size), bool)
    ys, _ = np.nonzero(a[..., 3])
    m = a[ys.min():ys.min() + HEAD, :, 3] > 0
    x = size // 2 - ax
    out[:m.shape[0], x:x + m.shape[1]] = m
    return out


def anchor_x(frames, stand):
    """The one x for the whole strip that puts the heads on the standing head."""
    target = head(stand[0], stand[1])
    return min(range(20, frames[0].shape[1] - 10),
               key=lambda x: sum(int((head(f, x) ^ target).sum()) for f in frames))


def build():
    frames, index = [], {}

    def add(a, ax, ay):
        a, ax, ay = trim(a, ax, ay)
        key = (a.shape, a.tobytes(), ax, ay)
        if key not in index:
            index[key] = len(frames)
            frames.append((a, ax, ay))
        return index[key]

    town = json.loads((OUT / "npc_knight.json").read_text("utf8"))
    art = Image.open(OUT / "npc_knight.png")
    idle, stand = [], {}
    for view, ids in zip(DIRS, town["actions"]["idle"]["dirs"]):
        row = []
        for i in ids:
            x, y, w, h, ax, ay = town["frames"][i]
            row.append(add(cut(art, (x, y, x + w, y + h)), ax, ay))
        idle.append(row)
        stand[view] = frames[row[0]]

    def strip(action, view, match=None):
        cells, timing = load(action, view)
        ax = anchor_x(cells[:match], stand[view])
        ay = max(int(np.nonzero(c[..., 3])[0].max()) for c in cells) + 1
        return [add(c, ax, ay) for c in cells], timing

    actions = {"idle": {"delay": town["actions"]["idle"]["delay"], "dirs": idle}}
    for action in ("walk", "ready", "sit", "hurt"):
        rows = [strip(action, view) for view in DIRS]
        actions[action] = {"delay": rows[0][1]["durationsMs"][0], "dirs": [r[0] for r in rows]}
    # The sheet format has one delay per action: the average keeps the length and the hit time.
    punch = {view: strip("attack", view, 1) for view in dict.fromkeys(PUNCH)}
    total = sum(punch["right"][1]["durationsMs"])
    actions["attack"] = {"delay": round(total / len(punch["right"][0])), "dirs": [punch[v][0] for v in PUNCH]}
    fall, timing = strip("dead", "front", 1)
    actions["die"] = {"delay": timing["durationsMs"][0], "dirs": [fall] * 8}
    for a in actions.values():
        a["sounds"] = {}

    x = y = row = 0
    boxes = [None] * len(frames)
    for i in sorted(range(len(frames)), key=lambda i: (-frames[i][0].shape[0], i)):
        h, w = frames[i][0].shape[:2]
        if x + w > WIDTH:
            x, y, row = 0, y + row + 1, 0
        boxes[i] = (x, y)
        x, row = x + w + 1, max(row, h)
    sheet = np.zeros((y + row, WIDTH, 4), np.uint8)
    for (a, _, _), (bx, by) in zip(frames, boxes):
        sheet[by:by + a.shape[0], bx:bx + a.shape[1]] = a
    data = {"image": NAME + ".png",
            "frames": [[bx, by, a.shape[1], a.shape[0], ax, ay] for (a, ax, ay), (bx, by) in zip(frames, boxes)],
            "actions": actions}
    return data, sheet


def preview(data, sheet, path):
    """Every action and view on one ground line; the thin line is the anchor."""
    cw, ch = 120, 112
    longest = max(len(d) for a in data["actions"].values() for d in a["dirs"])
    out = Image.new("RGBA", (cw * longest, ch * 8 * len(data["actions"])), (120, 170, 120, 255))
    art = Image.fromarray(sheet)
    for r, (view, row) in enumerate((v, d) for a in data["actions"].values() for v, d in enumerate(a["dirs"])):
        for c, i in enumerate(row):
            x, y, w, h, ax, ay = data["frames"][i]
            out.paste((90, 130, 90, 255), (c * cw + 55, r * ch, c * cw + 56, r * ch + ch))
            out.alpha_composite(art.crop((x, y, x + w, y + h)), (max(0, c * cw + 55 - ax), r * ch + 104 - ay))
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--write", action="store_true")
    data, sheet = build()
    preview(data, sheet, ROOT / "test-results/candy-npc/captain.png")
    print(len(data["frames"]), "frames", sheet.shape[1], "x", sheet.shape[0],
          {k: (len(v["dirs"][0]), v["delay"]) for k, v in data["actions"].items()})
    if args.parse_args().write:
        # About 57 colours in all, so an indexed PNG holds them exactly at a third of the size.
        colors, ids = np.unique(sheet.reshape(-1, 4), axis=0, return_inverse=True)
        if len(colors) > 256 or not set(colors[:, 3]) <= {0, 255}:
            raise SystemExit("too many colours or half-clear pixels for an indexed PNG")
        png = Image.fromarray(ids.reshape(sheet.shape[:2]).astype(np.uint8), "P")
        png.putpalette(colors[:, :3].tobytes())
        png.save(OUT / f"{NAME}.png", optimize=True, transparency=bytes(colors[:, 3]))
        assert (np.array(Image.open(OUT / f"{NAME}.png").convert("RGBA")) == sheet).all()
        (OUT / f"{NAME}.json").write_text(json.dumps(data, separators=(",", ":")))
