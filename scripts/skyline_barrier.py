"""Blender 5.2: blender -b --factory-startup --python scripts/skyline_barrier.py
Build a breakaway road barrier. Bake beveled pieces into small, indexed meshes
so both the offline racer and the arena use the same asset without a loader.
"""
from pathlib import Path
import json
import bmesh
from mathutils import Vector

pieces = []
red, porcelain, amber, charcoal, steel = "ff3215", "fff7de", "ffc024", "202536", "9298a4"


def part(loop, depth, z, color, radius=0):
    mesh = bmesh.new()
    n = len(loop)
    vs = [mesh.verts.new((x, y, z + dz)) for dz in (-depth / 2, depth / 2) for x, y in loop]
    mesh.faces.new(vs[:n][::-1])
    mesh.faces.new(vs[n:])
    for i in range(n):
        j = (i + 1) % n
        mesh.faces.new([vs[i], vs[j], vs[n+j], vs[n+i]])
    bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
    if radius:
        bmesh.ops.bevel(mesh, geom=list(mesh.edges), offset=radius, segments=1, affect='EDGES')
    bmesh.ops.triangulate(mesh, faces=list(mesh.faces))
    mesh.verts.index_update()
    mesh.normal_update()
    pieces[-1].append([color, [round(c, 4) for v in mesh.verts for c in Vector(v.co)],
                       [v.index for f in mesh.faces for v in f.verts]])
    mesh.free()


def box(x, y, w, h, depth, z, color, radius=0):
    part([(x+dx*w/2, y+dy*h/2) for dx, dy in [(-1,-1),(1,-1),(1,1),(-1,1)]], depth, z, color, radius)


# Matching irregular seams with diagonal reflective tape on the front.
for i in range(6):
    pieces.append([])
    def cut(k):
        x = k*.6 - 1.8
        sign = 0 if k in (0,6) else (1 if k%2 else -1)
        return [(x-.06*sign,.43),(x+.08*sign,.78),(x-.03*sign,.95),(x+.05*sign,1.28)]
    part(cut(i)[::-1]+cut(i+1), .21, 0, red, .016)
    x = i*.6-1.5
    part([(x-.24,.46),(x-.01,.46),(x+.24,1.25),(x+.01,1.25)], .015,.109,porcelain)
    box(x,1.254,.53,.026,.01,.12,steel)
    for y in (.52,1.18):
        box(x,y,.05,.05,.014,.13,charcoal,.005)

for sign in (-1,1):
    x = sign*1.46
    pieces.append([])
    box(x,.1,.55,.2,.8,0,charcoal,.045)
    box(x,.38,.16,.52,.15,-.04,steel,.015)
    box(x,.12,.39,.054,.012,.405,amber)
    pieces.append([])
    box(x,1.32,.32,.09,.24,0,charcoal,.023)
    box(x,1.49,.22,.27,.2,0,amber,.05)
    box(x,1.485,.235,.069,.21,0,porcelain,.012)

out = Path(__file__).resolve().parents[1]/'src/games/skyline/barrier.json'
out.write_text(json.dumps(pieces, separators=(',',':')), encoding='utf8')
print('Barrier', len(pieces), out.stat().st_size, 'bytes')
