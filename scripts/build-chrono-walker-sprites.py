#!/usr/bin/env python3
"""Build a local first-job bare SE pilot. Never overwrite the live EA assets."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from ro_asset_packing import pack_sprite_atlas, save_png

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "ro-survivors-frontend-2026-12-02/assets"
SRC = ROOT / "sprite-src/chrono_walker/1/bare"
OUT = ROOT / "docs/chrono-walker-se"
BODY = "body_chrono_walker_1_m"
# Hip centres from the artwork, relative to each source cell, not the trim box.
# The one-row original uses 648 source pixels per standing body vs 390 on
# the two-row sheets. Calibrate the *whole strip* before sampling at 74/390.
STRIPS = {
    "idle": (3, 1, 648, [323, 312, 312]),
    "walk": (4, 2, 390, [244, 246, 246, 245, 244, 246, 247, 244]),
    "attack": (4, 2, 390, [232, 224, 221, 231, 232]),
    "cast": (4, 2, 390, [231, 235, 232, 229, 230, 230]),
}


def read_strip(action):
    nx, ny, pitch, centers = STRIPS[action]
    im = Image.open(SRC / f"{action}_se.png").convert("RGBA")
    scale = 74 / pitch
    frames = []
    for n in range(nx * ny):
        tag = f"{action} SE {n+1}"
        y, x = divmod(n, nx)
        tile = im.crop((x*im.width//nx, y*im.height//ny,
                        (x+1)*im.width//nx, (y+1)*im.height//ny))
        box = tile.getchannel("A").point(lambda a: 255 if a >= 128 else 0).getbbox()
        if n >= len(centers):
            if box:
                raise ValueError(f"{tag}: unexpected extra sprite")
            continue
        if not box or min(box[0], box[1], tile.width-box[2], tile.height-box[3]) < 2:
            raise ValueError(f"{tag}: empty or clipped")
        if action == "idle":
            # Keep the three poses on the same sampling grid as the paws move.
            center = centers[n]
            if box[0] < center - 210 or box[2] > center + 210:
                raise ValueError(f"{tag}: outside the idle crop")
            box = (center - 210, box[1], center + 210, box[3])
        tile = tile.crop(box)
        size = tuple(round(dim * scale) for dim in tile.size)
        pixels = np.array(tile.resize(size, Image.Resampling.LANCZOS))
        pixels[:, :, 3] = np.where(pixels[:, :, 3] >= 110, 255, 0)
        tile = Image.fromarray(pixels)
        trim = tile.getbbox()
        if not trim:
            raise ValueError(f"{tag}: empty after scaling")
        tile = tile.crop(trim)
        ox = round((centers[n] - box[0]) * scale) - trim[0]
        if action in ("idle", "walk") and abs(tile.height - 74) > 1:
            raise ValueError(f"{tag}: height {tile.height}")
        frames.append((tile, (ox, tile.height - 4)))
    return frames


def index_frame(frame, palette):
    # Preserve every untouched EA pixel by reusing its exact palette.
    rgba = np.asarray(frame)
    mask = rgba[:, :, 3] == 255
    rgb = rgba[mask, :3].astype(np.int32)
    dist = ((rgb[:, None] - palette[None, 1:255, :3]) ** 2).sum(axis=2)
    out = np.zeros_like(rgba)
    out[mask, 0] = np.argmin(dist, axis=1) + 1
    out[mask, 3] = 255
    return Image.fromarray(out)


def decode(folder, name, action, n=0):
    sheet = json.loads((folder / f"{name}.json").read_text())
    entry = sheet["actions"][action]["dirs"][7][n]
    ident = entry[0] if isinstance(entry, list) else entry
    x, y, w, h, ox, oy = sheet["frames"][ident][:6]
    part = Image.open(folder / sheet["image"]).crop((x,y,x+w,y+h)).convert("RGBA")
    if "palette" in sheet:
        pal = np.array(Image.open(folder / sheet["palette"]).convert("RGBA"))[0]
        part = Image.fromarray(pal[np.array(part)[:, :, 0]])
    return part, ox, oy


def previews(info):
    bg = "#182238"
    grid = Image.new("RGB", (8*84+90, 4*96+24), bg)
    draw = ImageDraw.Draw(grid)
    for i in range(8):
        draw.text((125+84*i, 5), str(i+1), "#fff4db")
    for j, action in enumerate(STRIPS):
        seq = info["actions"][action]
        draw.text((10, j*96+62), action+" SE", "#ffd18c")
        clip = []
        for i in range(len(seq["dirs"][7])):
            part, ox, oy = decode(OUT, BODY, action, i)
            tile = Image.new("RGB", (84,96), bg)
            tile.paste(part, (42-ox, 84-oy), part)
            grid.paste(tile, (90+84*i,24+96*j))
            clip.append(tile)
        # GIF delays are centiseconds. Alternate 90/100 ms to average 95.
        delay = seq["delay"]
        delays = [10*(round((i+1)*delay/10)-round(i*delay/10)) for i in range(len(clip))]
        for zoom in (1,4):
            seq_images = [pic.resize((84*zoom,96*zoom),Image.Resampling.NEAREST) for pic in clip]
            seq_images[0].save(OUT/f"{action}-{zoom}x.gif",save_all=True,
                               append_images=seq_images[1:],duration=delays,loop=0)
            if action == "idle":
                # Timing study only. Keep the normal three-frame export and game data.
                cycle = [seq_images[i] for i in (0, 1, 2, 1)]
                cycle[0].save(OUT/f"ready-idle-{zoom}x.gif", save_all=True,
                              append_images=cycle[1:], duration=[270, 130, 270, 130], loop=0)
    grid.save(OUT/"frames.png")
    comp = Image.new("RGB", (440,144), bg)
    draw = ImageDraw.Draw(comp)
    draw.line((0,109,439,109), fill="#517684")
    for i,(folder,name,title) in enumerate([
        (ASSETS/"parts","body_noah_m","Noah"),(ASSETS/"sprites","npc_lili","NPC Lili"),
        (ASSETS/"parts",BODY,"EA Lili"),(OUT,BODY,"SE pilot")]):
        tile, ox, _ = decode(folder,name,"idle")
        comp.paste(tile,(55+110*i-ox,109-tile.height),tile)
        draw.text((55+110*i,125), title, "#ffe1a9",anchor="mm")
    comp.save(OUT/"compare.png")


def build():
    parts = ASSETS / "parts"
    data = json.loads((parts/f"{BODY}.json").read_text())
    atlas = Image.open(parts/data["image"]).convert("RGBA")
    palette = Image.open(parts/data["palette"]).convert("RGBA")
    pal = np.asarray(palette)[0]
    rendered = [(atlas.crop((x,y,x+w,y+h)),(ox,oy)) for x,y,w,h,ox,oy in data["frames"]]
    if len(data["actions"]) != 13 or palette.size != (256,1) or pal[0,3] != 0:
        raise ValueError("Unexpected EA layout")
    changed = set()
    for action in STRIPS:
        frames = read_strip(action)
        seq = data["actions"][action]
        slots = seq["dirs"][7]
        if len(slots) != len(frames) or seq["delay"] != (95 if action=="walk" else 100):
            raise ValueError(f"{action} SE: unexpected length or delay")
        for n, ((index,dx,dy), (img, anchor)) in enumerate(zip(slots, frames)):
            if index in changed or (dx,dy) != (0,-50):
                raise ValueError(f"{action} SE {n+1}: unexpected slot")
            rendered[index] = index_frame(img,pal),anchor
            changed.add(index)
        print(action, [img.height for img,_ in frames])
    for key,seq in data["actions"].items():
        if len(seq["dirs"]) != 8:
            raise ValueError(f"{key}: unexpected directions")
        for direction,entries in enumerate(seq["dirs"]):
            for n,(idx,_,_) in enumerate(entries):
                updated = (key in STRIPS and direction == 7) or (key in ("attack","cast") and direction == 6)
                if not (0 <= idx < len(rendered)) or (idx in changed) != updated:
                    raise ValueError(f"{key} direction {direction} frame {n+1}: unexpected reference")
    sheet, rects, _ = pack_sprite_atlas(rendered, share_mirrors=False)
    data["frames"] = rects
    for idx,(x,y,w,h,ox,oy) in enumerate(rects):
        if not (0 <= x < x+w <= sheet.width and 0 <= y < y+h <= sheet.height):
            raise ValueError(f"Frame {idx} outside atlas")
        if idx in changed:
            a = pal[np.asarray(rendered[idx][0])[:,:,0]]
            if np.any((a[:,:,0]>200)&(a[:,:,1]<70)&(a[:,:,2]>200)):
                raise ValueError(f"Frame {idx}: magenta residue")
    OUT.mkdir(parents=True,exist_ok=True)
    save_png(sheet, OUT / data["image"])
    (OUT/data["palette"]).write_bytes((parts/data["palette"]).read_bytes())
    (OUT/f"{BODY}.json").write_text(json.dumps(data, separators=(",",":"))+"\n")
    previews(data)
    print(f"{sheet.size}: {len(changed)} pilot frames, {len(rects)-len(changed)} EA frames")


if __name__ == "__main__":
    build()
