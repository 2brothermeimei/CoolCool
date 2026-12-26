"""Packs every sprite into one atlas: atlas.webp + atlas.json {name: [x, y, w, h, ax, ay]}."""
import json
import os
import numpy as np
from lib import *
import balls, parts, jar, icons, logo

F = icons.F
out = {}


def add(name, im, ax=None, ay=None):
    """ax, ay: the point of the sprite that is placed; the middle by default."""
    im = im.convert('RGBA')
    w, h = im.size
    ax = w / 2 if ax is None else ax
    ay = h / 2 if ay is None else ay
    b = im.getchannel('A').getbbox() or (0, 0, 1, 1)
    out[name] = (im.crop(b), ax - b[0], ay - b[1])


def frames(name):
    j = json.load(open(f'{F}/assets/sprites/{name}.json'))
    im = Image.open(f'{F}/assets/sprites/{name}.png').convert('RGBA')
    return [(im.crop((x, y, x + w, y + h)), ax, ay) for x, y, w, h, ax, ay in j['frames']]


def noah_frames():
    im = np.array(Image.open(F + '/assets/parts/body_noah_m.png'))
    pal = np.array(Image.open(F + '/assets/parts/body_noah_m.pal.png'))[0]
    j = json.load(open(F + '/assets/parts/body_noah_m.json'))

    def get(i):
        x, y, w, h, ax, ay = j['frames'][i]
        c = pal[im[y:y + h, x:x + w, 0]].copy()
        c[..., 3] = np.where(im[y:y + h, x:x + w, 3] == 0, 0, c[..., 3])
        f = c[..., :3].astype(int)
        # the ground shadow is painted into some frames: pale and grey, low down
        grey = (f.max(-1) - f.min(-1) < 30) & (np.arange(h)[:, None] > h * .62)
        c[grey, 3] = 0
        return Image.fromarray(c, 'RGBA'), ax, ay
    return get


add('px', Image.new('RGBA', (4, 4), (255, 255, 255, 255)))
D = balls.SIZE
for i, (m, d) in enumerate(zip(balls.MAKERS, D), 1):
    add(f'b{i}', m(d)); add(f'l{i}', parts.light(d, i >= 9))
    for k in ('calm', 'happy', 'shock', 'squeeze') + (('blink',) if i == 10 else ()):
        add(f'f{i}_{k}', parts.face(i, k))
    c = parts.compose(i, 'happy' if i == 10 else 'calm')
    add(f'w{i}', c)
    n = 17
    k = min(1, n / max(c.size))
    mini = c if k == 1 else c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
    a = np.array(mini); a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
    add(f'm{i}', Image.fromarray(a, 'RGBA'))
add('bw', balls.rainbow(28)); add('lw', parts.light(28)); add('fw', parts.candy_face(28, 'happy'))
add('br', balls.rogue(32)); add('lr', parts.light(32)); add('fr_sly', parts.rogue_face('sly')); add('fr_panic', parts.rogue_face('panic'))
r = balls.rogue(32); r.alpha_composite(parts.light(32)); r.alpha_composite(parts.rogue_face('sly')); add('wr', r)
w = balls.rainbow(28); w.alpha_composite(parts.light(28)); w.alpha_composite(parts.candy_face(28, 'happy')); add('ww', w)
for n, e in (('noah', parts.noah_ear()), ('lili', parts.lili_ear()), ('erdi', parts.erdi_ear())):
    add('ear_' + n, e, e.width / 2, e.height)
add('crown', parts.crown(), 18, 24)

add('jar_top', jar.top(), jar.OX, jar.RIM)
# the straight part is stretched: keep it free of soft edges above and below
add('jar_mid', jar.mid(), jar.OX, 0)
add('jar_bot', jar.bottom(), jar.OX + jar.BOT_X, jar.CORNER)
add('jar_back', jar.back_top(), jar.OX, 30)
add('jar_corner', jar.back_bottom(), 0, jar.CORNER)
add('doily', jar.doily())
c = jar.cloud(); add('cloud', c, c.width / 2, 14)

g = noah_frames()
for n, i in (('sit', 109), ('sit_l', 110), ('sit_r', 113), ('up_l', 77), ('up_r', 84), ('cross', 116), ('stand', 0), ('kick', 68), ('spin1', 118), ('spin2', 121), ('spin3', 122), ('spin4', 125), ('flat', 126)):
    im, ax, ay = g(i); add('noah_' + n, im, ax, ay)
e = frames('npc_erdi'); add('erdi_lie', *e[0])
for i, f in enumerate(frames('erdi')):
    add(f'erdi_{i}', *f)
for i, f in enumerate(frames('npc_lili')):
    if i < 6 or i >= 9:
        add(f'lili_{i}', *f)

add('glow', icons.glow()); add('dot', icons.dot()); add('spark', icons.spark(15)); add('spark_s', icons.spark(9)); add('star', icons.star_p()); add('heart', icons.heart_p())
add('petal', icons.petal()); add('petal2', icons.petal(9, .55)); add('puff', icons.puff()); add('ring', icons.ring()); add('sprinkle', icons.sprinkle()); add('streak', icons.streak())
add('shadow', icons.shadow()); add('carrot', icons.carrot()); add('gift', icons.gift()); add('gem', icons.crystal()); add('gem_l', icons.crystal(27, 32)); add('bolt', icons.bolt()); add('heart_red', icons.heart_red()); add('heart_l', icons.heart_p(15))
add('plate', icons.plate(33)); add('plate_s', icons.plate(20))
for i, n in enumerate((7, 9, 11)):
    add(f'z{i}', icons.zzz(n))
k = icons.katana(); add('katana', k); add('katana_i', Image.open(icons.R + '/assets-src/enma/katana_icon.png'))
for n, im in icons.cards().items():
    add('c_' + n, im)
    b = out['c_' + n]
    out['c_' + n] = (im, 24, 24)                     # cards keep their full 48 x 48
add('logo2', Image.open(SOURCE + '/logo2.png')); add('logo1', Image.open(SOURCE + '/logo1.png'))

# shelves, tallest first
W = 1024
PAD = 2
items = sorted(out.items(), key=lambda t: -t[1][0].height)
x = y = PAD
row = 0
atlas = Image.new('RGBA', (W, 2048), (0, 0, 0, 0))
meta = {}
# fill gaps: keep a list of shelves with their free x
shelves = []
for name, (im, ax, ay) in items:
    w, h = im.width + PAD, im.height + PAD
    best = None
    for s in shelves:
        if s[2] + w <= W and h <= s[1] and (best is None or s[1] < best[1]):
            best = s
    if best is None:
        best = [y, h, PAD]
        shelves.append(best)
        y += h
    px, py = best[2], best[0]
    best[2] += w
    atlas.paste(im, (px, py))
    meta[name] = [px, py, im.width, im.height, round(ax, 2), round(ay, 2)]
H = y + PAD
print('atlas', W, H, 'sprites', len(meta))
atlas = atlas.crop((0, 0, W, H))
# rows that are stretched sideways or down need their edge colours outside
def bleed(name, above, below):
    X, Y, w, h = meta[name][:4]
    a = np.array(atlas)
    if above:
        a[Y - 1, X:X + w] = a[Y, X:X + w]
    if below:
        a[Y + h, X:X + w] = a[Y + h - 1, X:X + w]
    return Image.fromarray(a, 'RGBA')
for n, above, below in (('jar_mid', 1, 1), ('px', 1, 1), ('jar_top', 0, 1), ('jar_bot', 1, 0)):
    atlas = bleed(n, above, below)
O = OUT
os.makedirs(O, exist_ok=True)
atlas.save(O + '/atlas.webp', lossless=True, quality=100, method=6, exact=False)
json.dump(meta, open(O + '/atlas.json', 'w'), separators=(',', ':'))
bg = Image.new('RGBA', atlas.size, (74, 60, 110, 255)); bg.alpha_composite(atlas); bg.save(LOOK + '/atlas.png')
sc = Image.open(SOURCE + '/scene.png').convert('RGB')
sc.save(O + '/scene.webp', quality=90, method=6)
