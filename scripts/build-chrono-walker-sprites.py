#!/usr/bin/env python3
"""Pack first-job bare and sword previews without modifying the live EA assets."""
from io import BytesIO
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw
from ro_asset_packing import pack_sprite_atlas, save_png

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "ro-survivors-frontend-2026-12-02/assets"
SRC = ROOT / "sprite-src/chrono_walker/1/bare"
OUT = ROOT / "docs/chrono-walker-se"
BODY = "body_chrono_walker_1_m"
# One calibration for each entire original strip. Never resize individual
# poses to a new height. Centres are measured from the cell, excluding tails.
DIRECTIONS = ("s", "sw", "w", "nw", "n", "ne", "e", "se")
STRIPS = {
    "idle": [
        (646, [318,296,276]), (642, [299,277,256]),
        (675, [282,283,283]), (605, [328,296,279]),
        (672, [300,295,291]), (625, [320,292,276]),
        (640, [312,312,312]), (648, [323,312,312]),
    ],
    "walk": [
        (386, [227]*8), (394, [231]*8),
        (394, [228]*8), (383, [238]*8),
        (384, [222]*8), (399, [229]*8),
        (405, [234]*8), (390, [244,246,246,245,244,246,247,244]),
    ],
    "attack": [
        (386, [239,234,222,225,240]), (383, [255,231,231,211,256]),
        (385, [239,220,198,208,240]), (390, [232,224,221,231,232]),
    ],
    "cast": [
        (381, [286,233,205,160,287,236]), (372, [265,242,249,230,246,242]),
        (383, [235,235,219,220,237,236]), (390, [231,235,232,229,230,230]),
    ],
}


# Keep the approved SE calibrations together with the thrust fallback notes.
SWORD_SE = {
    "idle": (617, [362, 362, 362]),
    "walk": (399, [216, 205, 193, 193, 199, 203, 195, 194]),
    "attack": (401, [220, 216, 195, 206, 220]),
    "cast": (398, [216, 221, 265, 255, 238, 216]),
}
SWORD_STRIPS = {
    "idle": [
        (608, [407,408,408]), (577, [429,395,367]),
        (612, [414,413,413]), (618, [392,391,391]),
        (602, [348]*3), (611, [335]*3),
        (617, [353,353,354]), SWORD_SE["idle"],
    ],
    "walk": [
        (383, [260,261]*4), (357, [273,239,209,208,274,239,208,210]),
        (388, [248]*8), (393, [232]*8),
        (361, [224,219,214,208,223,221,218,215]), (380, [234,235,234,234,234,235,234,235]),
        (376, [226]*8), SWORD_SE["walk"],
    ],
    "attack": [
        (379, [251,230,215,257,251]), (368, [248,231,246,257,248]),
        (379, [211,208,204,173,211]), SWORD_SE["attack"],
    ],
    "cast": [
        (392, [271,226,207,223,243,234]), (392, [244,244,243,244,244,244]),
        (376, [194,194,193,195,194,195]), SWORD_SE["cast"],
    ],
}


def read_strip(action, direction, pitch, centers, source=SRC):
    nx, ny = (3, 1) if action == "idle" else (4, 2)
    name = DIRECTIONS[direction]
    path = source / f"{action}_{name}.png"
    if action == "walk" and source.name == "sword":
        # Bake the arm rig before downsampling. The wider cells leave room
        # for the blade to swing; the original art stays untouched.
        rig = ROOT / "scripts/chrono-walker-sword-motion.mjs"
        strip = subprocess.check_output(["node", rig, path, name, str(pitch), json.dumps(centers)])
        im = Image.open(BytesIO(strip)).convert("RGBA")
        centers = [pitch] * len(centers)
    else:
        im = Image.open(path).convert("RGBA")
    scale = 74 / pitch
    frames = []
    for n in range(nx * ny):
        tag = f"{action} {name} {n+1}"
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
            if source.name == "sword":
                pad = 270 if name == "se" else pitch
            else:
                pad = 210 if name == "se" else 240
            if box[0] < center - pad or box[2] > center + pad:
                raise ValueError(f"{tag}: outside the idle crop")
            box = (center - pad, box[1], center + pad, box[3])
        elif action == "walk" and source.name == "sword":
            # Keep the head and feet on a fixed pixel grid as the tip moves.
            box = (0, box[1], tile.width, box[3])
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


def decode(folder, name, action, n=0, direction=7):
    sheet = json.loads((folder / f"{name}.json").read_text())
    entry = sheet["actions"][action]["dirs"][direction][n]
    ident = entry[0] if isinstance(entry, list) else entry
    x, y, w, h, ox, oy = sheet["frames"][ident][:6]
    part = Image.open(folder / sheet["image"]).crop((x,y,x+w,y+h)).convert("RGBA")
    if "palette" in sheet:
        pal = np.array(Image.open(folder / sheet["palette"]).convert("RGBA"))[0]
        part = Image.fromarray(pal[np.array(part)[:, :, 0]])
    return part, ox, oy


def direction_preview(action, folder, body, sword):
    bg = "#182238"
    count = len(STRIPS[action][0][1])
    # The N/NE punch extends 41 px to the right of the anchor.
    width = (112 if action == "walk" else 128) if sword else (84 if action == "attack" else 80)
    contact = Image.new("RGB", (44 + width*count, 24 + 88*8), bg)
    draw = ImageDraw.Draw(contact)
    frames = []
    for n in range(count):
        draw.text((44+width//2+n*width, 12), str(n+1), "#ffd18c", anchor="mm")
        poses = Image.new("RGB", (4*width,176), bg)
        for d, label in enumerate(DIRECTIONS):
            img, ox, oy = decode(folder, body, action, n, d)
            tile = Image.new("RGB", (width,88), bg)
            x, y = width//2-ox, 78-oy
            if min(x, y, width-x-img.width, 88-y-img.height) < 0:
                raise ValueError(f"{action} {label} {n+1}: clipped preview")
            tile.paste(img, (x,y), img)
            if n == 0:
                draw.text((22, 68+88*d), label.upper(), "#ffd18c", anchor="mm")
            contact.paste(tile, (44+width*n, 24+88*d))
            poses.paste(tile, (width*(d%4), 88*(d//4)))
        frames.append(poses)
    contact.save(folder/f"{action}-frames.png")
    for zoom in (1,4):
        clip = [img.resize((4*width*zoom,176*zoom), Image.Resampling.NEAREST) for img in frames]
        timing = [100,90,90,100]*2 if action == "walk" else [100]*count
        clip[0].save(folder/f"{action}-8dir-{zoom}x.gif", save_all=True,
                     append_images=clip[1:], duration=timing, loop=0)
        if action == "idle" and not sword:
            clip[0].save(folder/f"ready-8dir-{zoom}x.gif", save_all=True,
                         append_images=[clip[1],clip[2],clip[1]], duration=[270,130,270,130], loop=0)


def previews(info, folder, body, sword):
    for key in STRIPS:
        direction_preview(key, folder, body, sword)
    bg = "#182238"
    width, center = (108, 42) if sword else (84, 42)
    grid = Image.new("RGB", (8*width+90, 4*96+24), bg)
    draw = ImageDraw.Draw(grid)
    for i in range(8):
        draw.text((125+width*i, 5), str(i+1), "#fff4db")
    for j, action in enumerate(STRIPS):
        seq = info["actions"][action]
        draw.text((10, j*96+62), action+" SE", "#ffd18c")
        clip = []
        for i in range(len(seq["dirs"][7])):
            part, ox, oy = decode(folder, body, action, i)
            tile = Image.new("RGB", (width,96), bg)
            x, y = center-ox, 84-oy
            if min(x, y, width-x-part.width, 96-y-part.height) < 0:
                raise ValueError(f"{action} {i+1}: clipped preview")
            tile.paste(part, (x, y), part)
            grid.paste(tile, (90+width*i,24+96*j))
            clip.append(tile)
        # GIF delays are centiseconds. Alternate 90/100 ms to average 95.
        delay = seq["delay"]
        delays = [10*(round((i+1)*delay/10)-round(i*delay/10)) for i in range(len(clip))]
        for zoom in (1,4):
            seq_images = [pic.resize((width*zoom,96*zoom),Image.Resampling.NEAREST) for pic in clip]
            seq_images[0].save(folder/f"{action}-{zoom}x.gif",save_all=True,
                               append_images=seq_images[1:],duration=delays,loop=0)
            if action == "idle" and not sword:
                # Timing study only. Keep the normal three-frame export and game data.
                cycle = [seq_images[i] for i in (0, 1, 2, 1)]
                cycle[0].save(OUT/f"ready-idle-{zoom}x.gif", save_all=True,
                              append_images=cycle[1:], duration=[270, 130, 270, 130], loop=0)
    grid.save(folder/"frames.png")
    comp = Image.new("RGB", (440,144), bg)
    draw = ImageDraw.Draw(comp)
    draw.line((0,109,439,109), fill="#517684")
    for i,(asset_dir,name,title) in enumerate([
        (ASSETS/"parts","body_noah_m","Noah"),(ASSETS/"sprites","npc_lili","NPC Lili"),
        (ASSETS/"parts",body,"EA Lili"),(folder,body,"SE pilot")]):
        tile, ox, _ = decode(asset_dir,name,"idle")
        comp.paste(tile,(55+110*i-ox,109-tile.height),tile)
        draw.text((55+110*i,125), title, "#ffe1a9",anchor="mm")
    comp.save(folder/"compare.png")


def build(sword=False):
    parts = ASSETS / "parts"
    source = SRC.parent/"sword" if sword else SRC
    folder = OUT/"sword" if sword else OUT
    body = "body_chrono_walker_1_sword_m" if sword else BODY
    data = json.loads((parts/f"{body}.json").read_text())
    atlas = Image.open(parts/data["image"]).convert("RGBA")
    palette = Image.open(parts/data["palette"]).convert("RGBA")
    pal = np.asarray(palette)[0]
    rendered = [(atlas.crop((x,y,x+w,y+h)),(ox,oy)) for x,y,w,h,ox,oy in data["frames"]]
    if (len(data["actions"]) != 13 + int(sword) or
            ("chrono_moon_cast" in data["actions"]) != sword or
            palette.size != (256,1) or pal[0,3] != 0):
        raise ValueError("Unexpected EA layout")
    changed = set()
    for action, strips in (SWORD_STRIPS if sword else STRIPS).items():
        seq = data["actions"][action]
        directions = range(8) if len(strips) == 8 else range(1, 8, 2)
        for direction, (pitch, centers) in zip(directions, strips, strict=True):
            if len(strips) == 4 and seq["dirs"][direction - 1] != seq["dirs"][direction]:
                raise ValueError(f"{action}: shared direction pair changed at {direction}")
            frames = read_strip(action, direction, pitch, centers, source)
            slots = seq["dirs"][direction]
            if len(slots) != len(frames) or seq["delay"] != (95 if action=="walk" else 100):
                raise ValueError(f"{action} {direction}: unexpected length or delay")
            for n, ((idx, dx, dy), (img, anchor)) in enumerate(zip(slots, frames)):
                if idx in changed or (dx, dy) != (0, -50):
                    raise ValueError(f"{action} {direction} {n+1}: unexpected slot")
                rendered[idx] = index_frame(img, pal), anchor
                changed.add(idx)
    for key,seq in data["actions"].items():
        if len(seq["dirs"]) != 8:
            raise ValueError(f"{key}: unexpected directions")
        for direction,entries in enumerate(seq["dirs"]):
            for n,(idx,_,_) in enumerate(entries):
                updated = key in STRIPS
                if not (0 <= idx < len(rendered)) or (idx in changed) != updated:
                    raise ValueError(f"{key} direction {direction} frame {n+1}: unexpected reference")
    if len(changed) != 132:
        raise ValueError(f"{body}: unexpected pose count {len(changed)}")
    sheet, rects, _ = pack_sprite_atlas(rendered, share_mirrors=False)
    data["frames"] = rects
    for idx,(x,y,w,h,ox,oy) in enumerate(rects):
        if not (0 <= x < x+w <= sheet.width and 0 <= y < y+h <= sheet.height):
            raise ValueError(f"Frame {idx} outside atlas")
        if idx in changed:
            a = pal[np.asarray(rendered[idx][0])[:,:,0]]
            if np.any((a[:,:,0]>200)&(a[:,:,1]<70)&(a[:,:,2]>200)):
                raise ValueError(f"Frame {idx}: magenta residue")
    folder.mkdir(parents=True,exist_ok=True)
    save_png(sheet, folder / data["image"])
    (folder/data["palette"]).write_bytes((parts/data["palette"]).read_bytes())
    (folder/f"{body}.json").write_text(json.dumps(data, separators=(",",":"))+"\n")
    previews(data, folder, body, sword)
    print(f"{sheet.size}: {len(changed)} pilot frames, {len(rects)-len(changed)} EA frames")


if __name__ == "__main__":
    build()
    build(sword=True)
