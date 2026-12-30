"""Blender -b --factory-startup --python scripts/solar_rocks.py
Bake rough lobes and impact basins into low-poly rock meshes in game coordinates.
"""
from pathlib import Path
import bmesh
import math
import json
import random
from mathutils import Vector

rng = random.Random(4219)


def rock(level, scale, basin):
    mesh = bmesh.new()
    bmesh.ops.create_icosphere(mesh, subdivisions=level, radius=1)
    centers = [(Vector((.34, .14, .92)).normalized(), basin)]
    for _ in range(12):
        centers.append((Vector([rng.uniform(-1, 1) for _ in range(3)]).normalized(),
                        rng.uniform(.11, .27)))
    for v in mesh.verts:
        x, y, z = v.co
        r = 1 + .09 * math.sin(5 * x + 3 * z) * math.cos(2 * y - x)
        r += rng.uniform(-.075, .075) + .05 * math.cos(3 * y + z)
        for axis, rad in centers:
            d = (v.co - axis).length / rad
            r += rad * (.13 * math.exp(-((d - 1) * 7) ** 2) - .48 * max(0, 1 - d*d))
        v.co = Vector((x*scale[0], y*scale[1], z*scale[2])) * r
    mesh.verts.index_update()
    data = [[round(c, 4) for v in mesh.verts for c in v.co],
            [v.index for face in mesh.faces for v in face.verts]]
    mesh.free()
    return data


models = dict(rock=rock(2, (1.15, .95, 1), .5),
              phobos=rock(3, (1.24, .95, .88), .48),
              deimos=rock(3, (1.32, .85, .88), .24))
out = Path(__file__).resolve().parents[1] / 'src/games/solar/rocks.json'
out.write_text(json.dumps(models, separators=(',', ':')), encoding='utf-8')
