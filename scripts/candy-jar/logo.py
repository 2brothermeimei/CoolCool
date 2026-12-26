"""The title, in glazed sugar."""
import numpy as np
from PIL import ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt
from lib import *
import parts
from balls import bow

FONT = LOOK + '/title900.ttf'
CREAM, PLUM, DEEP = hx('fff4e6'), hx('6d2f5e'), hx('45204a')


def glyph(p, ch, cx, cy, size, rot):
    """Mask of one character, centre at cx, cy (art pixels from the top left)."""
    f = ImageFont.truetype(FONT, int(size * S))
    n = int(size * S * 1.5)
    im = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = d.textbbox((0, 0), ch, font=f)
    d.text((n / 2 - (x0 + x1) / 2, n / 2 - (y0 + y1) / 2), ch, font=f, fill=255)
    im = im.rotate(rot, Image.BICUBIC)
    big = Image.new('L', (p.w * S, p.h * S), 0)
    big.paste(im, (int(cx * S - n / 2), int(cy * S - n / 2)))
    return np.array(big) > 127


def title(two_lines=True):
    if two_lines:
        w, h = 262, 192
        spec = [('朕', 64, 66, 64, -5, 'gold'), ('的', 119, 76, 43, 4, 'cream'),
                ('糖', 50, 141, 78, -3, 'pink'), ('果', 131, 138, 76, 2, 'mint'), ('罐', 211, 141, 78, 4, 'lilac')]
    else:
        w, h = 420, 118
        spec = [('朕', 58, 68, 82, -4, 'gold'), ('的', 128, 78, 54, 3, 'cream'), ('糖', 200, 68, 82, -3, 'pink'), ('果', 285, 66, 80, 2, 'mint'), ('罐', 368, 68, 82, 3, 'lilac')]
    tones = {'gold': ('fff0a0', 'ffc243', 'ef8f34'), 'cream': ('fff3f6', 'ffc3d6', 'f08fb0'), 'pink': ('ffc4d6', 'ff7fa8', 'e84f86'),
             'mint': ('d2fff0', '6ed8c0', '35a99f'), 'lilac': ('eadcff', 'b392f6', '8560dc')}
    p = Pic(w, h)
    p.u, p.v = p.u + w / 2, p.v + h / 2
    masks = [(glyph(p, c, x, y, s, r), t, x, y, s) for c, x, y, s, r, t in spec]
    allm = np.logical_or.reduce([m[0] for m in masks])
    d = edt(~allm) / S
    # thickness below, two rims
    for dy in range(int(4.2 * S), 0, -4):
        p.paint(DEEP, np.roll(d <= 5.6, dy, axis=0))
    p.paint(PLUM, d <= 5.6)
    p.paint(CREAM, d <= 3.9)
    p.tint(hx('f3cfd8'), (d <= 3.9) & np.roll(d > 3.9, -int(1.2 * S), axis=0))
    rng = np.random.default_rng(5)
    for m, t, cx, cy, s in masks:
        hi, mid, low = (hx(c) for c in tones[t])
        dd = edt(~m) / S
        p.paint(low * .72 + PLUM * .28, dd <= 1.15)
        k = (p.v - (cy - s * .46)) / (s * .92)
        p.paint(mix(mix(hi, mid, smooth(0, .42, k)), low, smooth(.55, 1.05, k)), m)
        ins = edt(m) / S
        # a wave of gloss over the upper half
        wave = k < .46 + .035 * np.sin(p.u / 5.5 + cx)
        p.tint(hx('ffffff'), (m & wave & (ins > .9)) * .34)
        # light caught on the edge
        edge = (ins > 1.0) & ~(np.roll(np.roll(ins > 1.0, int(1.5 * S), axis=0), int(.9 * S), axis=1))
        p.tint(hx('ffffff'), edge * (.92 * smooth(1.0, .2, k)))
        shade = (ins > .2) & ~(np.roll(np.roll(ins > .2, -int(1.3 * S), axis=0), -int(.5 * S), axis=1))
        p.tint(low * .8 + PLUM * .2, shade * .55)
        # sprinkles inside the strokes
        ys, xs = np.where(ins > 3.1)
        cols = ['ffffff', 'fff2a8', 'ffb3d0', 'a9e8ff']
        used = []
        for _ in range(400):
            if len(used) >= (9 if s > 60 else 3):
                break
            i = rng.integers(len(ys)); x, y = xs[i] / S, ys[i] / S
            if all(np.hypot(x - a, y - b) > 9 for a, b in used):
                used.append((x, y))
                a = rng.uniform(0, 3.1)
                p.tint(hx(cols[len(used) % 4]), (ellipse(p.u, p.v, x, y, 2.3, 1.0, a) < 1) * .95)
    im = p.image(hard=False)
    crown = parts.crown()
    x, y = (spec[0][1], spec[0][2] - spec[0][3] * .5)
    big = Image.new('RGBA', (60, 60), (0, 0, 0, 0)); big.alpha_composite(crown, (12, 18))
    big = big.resize((240, 240), Image.NEAREST).rotate(9, Image.BICUBIC).resize((60, 60), Image.BOX)
    im.alpha_composite(big, (int(x - 30 - 5), max(0, int(y - 40))))
    # a bow at the corner of 罐
    q = Pic(34, 30)
    b, k = bow(q, 0, -3, 13)
    q.paint(hx('ff9fc4'), b); q.tint(hx('ffd0e2'), b & (q.v < -5)); q.tint(hx('e76f9f'), b & (q.v > 3)); q.paint(hx('ffc6dc'), k)
    q.outline(hx('8d3f6b'), 1.1)
    bx, by = spec[-1][1] + spec[-1][3] * .40, spec[-1][2] - spec[-1][3] * .50
    im.alpha_composite(q.image(), (int(bx - 17), max(0, int(by - 13))))
    return im


if __name__ == '__main__':
    a, b = title(True), title(False)
    a.save(SOURCE + '/logo2.png'); b.save(SOURCE + '/logo1.png')
    bg = Image.open(SOURCE + '/scene.png').convert('RGBA').crop((300, 0, 740, 330))
    bg.alpha_composite(a, (89, 18)); 
    bg.resize((bg.width * 3, bg.height * 3), Image.NEAREST).save(LOOK + '/logo.png')
    bg = Image.open(SOURCE + '/scene.png').convert('RGBA').crop((300, 0, 740, 160)); bg.alpha_composite(b, (10, 14))
    bg.resize((bg.width * 3, bg.height * 3), Image.NEAREST).save(LOOK + '/logo_b.png')
