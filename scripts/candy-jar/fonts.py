"""One small font from Chiron GoRound TC (SIL OFL): only the characters the game shows.
The npm package has the font cut into many files; take what is needed from each, and join."""
import glob
import os
import re
import sys
import tempfile

from fontTools import merge, subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

from lib import LOOK

# npm pack @fontsource-variable/chiron-goround-tc, unpacked; its folder goes in CHIRON_FONT
PKG = os.environ.get('CHIRON_FONT', 'package') + '/files/chiron-goround-tc-*-wght-normal.woff2'
_index = {}


def index():
    if not _index:
        for f in sorted(glob.glob(PKG)):
            for c in TTFont(f, lazy=True).getBestCmap():
                _index.setdefault(c, f)
    return _index


def build(chars, weight, out, flavor=None):
    need = {}
    missing = []
    for c in sorted(set(chars)):
        f = index().get(ord(c))
        if f:
            need.setdefault(f, set()).add(ord(c))
        elif c.strip():
            missing.append(c)
    parts = []
    with tempfile.TemporaryDirectory() as d:
        for i, (f, cs) in enumerate(need.items()):
            t = TTFont(f)
            t = instancer.instantiateVariableFont(t, {'wght': weight})
            o = subset.Options()
            o.layout_features = ['kern', 'palt', 'vert']
            o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
            o.notdef_outline = True
            o.hinting = False
            o.drop_tables += ['vhea', 'vmtx', 'VORG', 'BASE', 'GPOS', 'GSUB', 'GDEF', 'STAT', 'HVAR', 'MVAR', 'avar', 'DSIG', 'gasp']
            s = subset.Subsetter(o)
            s.populate(unicodes=cs)
            s.subset(t)
            p = os.path.join(d, f'{i}.ttf')
            t.flavor = None
            t.save(p)
            parts.append(p)
        if len(parts) == 1:
            m = TTFont(parts[0])
        else:
            m = merge.Merger().merge(parts)
        if flavor:
            m.flavor = flavor
        m.save(out)
    return missing


if __name__ == '__main__':
    miss = build('朕的糖果罐0123456789×+,！', 900, LOOK + '/title900.ttf')
    print('missing', miss, os.path.getsize(LOOK + '/title900.ttf'))
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (1200, 420), '#3a2c5c')
    d = ImageDraw.Draw(im)
    d.text((20, 10), '朕的糖果罐', font=ImageFont.truetype(LOOK + '/title900.ttf', 200), fill='#ffd3e2')
    d.text((20, 280), '0123456789×+,！', font=ImageFont.truetype(LOOK + '/title900.ttf', 90), fill='#fff')
    im.save(LOOK + '/font.png')
