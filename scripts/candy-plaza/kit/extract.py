"""Take the parts of the owner's Blender scene that the game needs.

    python3 -I extract.py scene.blend ../../../assets-src/christmas-plaza/parts.npz

Needs the bpy module (pip install bpy). Every part is stored as loose triangles in
metres, x east, y up, z south, with corner normals, a material number and the number
of the loose piece it belongs to. The two houses are turned to face south first.
"""
import math
import sys

import bpy
import numpy as np

SRC, OUT = sys.argv[-2:]
D = 2 ** -.5
# name in the game: (objects, centre in x and z, turn in degrees)
HOUSE = {"hall": (-7.23, -7.32, 42), "church": (7.44, -6.821, -45)}
WANT = {"hall": ["Townhall"], "church": ["Chapel"], "star": ["Tree_Star"], "plinth": ["Tree_Plinth"], "gifts": ["Present_pile"],
        "lamp": ["Candle_00"], "starlamp": ["Candle_01"], "bench_mint": ["Bench02"], "bench_pink": ["Bench03"], "fence": ["Fence_arc02"],
        "ribbon": ["Fence_ribbon"], "rim": ["Biscuit"], "gate": ["Gate_1"], "drifts": ["Winter_snowdrifts"],
        "tree_rose": ["Cotton_-1_0"], "tree_blue": ["Cotton_-1_5"], "tree_grape": ["Cotton_-1_10"], "fir": ["Fir_-1_3"]}
WANT |= {f"pine{k}": [f"Tree_branches_0{k}"] for k in range(6)} | {f"garland{k}": [f"Tree_garland_0{k}"] for k in range(6)}

bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)
names, colours, shine = [], [], []


def material(m):
    if m.name not in names:
        lin = np.array(m.diffuse_color[:3]); s = np.where(lin <= .0031308, 12.92 * lin, 1.055 * lin ** (1 / 2.4) - .055)
        names.append(m.name); colours.append(s); shine.append(m.name.startswith(("bulb", "lampglass")))
    return names.index(m.name)


out = {}
for key, objects in WANT.items():
    V, N, M, P, at = [], [], [], [], 0
    for name in objects:
        ob = bpy.data.objects[name]; me = ob.data; me.calc_loop_triangles()
        A = np.array(ob.matrix_world); slots = np.array([material(m) for m in me.materials])
        co = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]
        n = len(me.loop_triangles)
        vi = np.empty(n * 3, "i4"); me.loop_triangles.foreach_get("vertices", vi); vi = vi.reshape(-1, 3)
        no = np.empty(n * 9, "f4"); me.loop_triangles.foreach_get("split_normals", no); no = no.reshape(-1, 3) @ A[:3, :3].T
        mi = np.empty(n, "i4"); me.loop_triangles.foreach_get("material_index", mi)
        root = np.arange(len(co))                                   # loose pieces, by joined corners
        def top(i):
            while root[i] != i: root[i] = root[root[i]]; i = root[i]
            return i
        for a, b, c in vi:
            r = top(a)
            for q in (b, c): root[top(q)] = r
        piece = np.unique([top(a) for a in vi[:, 0]], return_inverse=True)[1]
        turn = lambda p: np.stack([(p[:, 0] + p[:, 1]) * D, p[:, 2], (p[:, 0] - p[:, 1]) * D], 1)
        V.append(turn(co)[vi]); N.append(turn(no).reshape(-1, 3, 3)); M.append(slots[mi]); P.append(piece + at); at += piece.max() + 1
    V, N = np.concatenate(V), np.concatenate(N)
    if key in HOUSE:
        u, v, a = HOUSE[key]; a = math.radians(a); R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        V, N = (V - (u, 0, v)) @ R, N @ R
    out[key + ".v"] = V.astype("f4").round(4); out[key + ".n"] = (N * 127).round().astype("i1")
    out[key + ".m"] = np.concatenate(M).astype("u1"); out[key + ".p"] = np.concatenate(P).astype("u2")
    print(key, len(V), V.reshape(-1, 3).min(0).round(2), V.reshape(-1, 3).max(0).round(2), at)
out["names"] = np.array(names); out["colours"] = np.array(colours, "f4").round(4); out["shine"] = np.array(shine)
np.savez_compressed(OUT, **out)
