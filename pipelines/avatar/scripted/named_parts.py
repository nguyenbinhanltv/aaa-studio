"""Finds the named parts of parts.json again in a joined mesh of the workshop (same shape, other scale and place)."""
import json
from mathutils import Vector


def loose_parts(mesh):
    parent=list(range(len(mesh.vertices)))
    def find(i):
        while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
        return i
    for e in mesh.edges:
        a,b=find(e.vertices[0]),find(e.vertices[1])
        if a!=b:parent[b]=a
    parts={}
    for i in range(len(mesh.vertices)):parts.setdefault(find(i),[]).append(i)
    return list(parts.values())


def box(points):
    return [min(p[i] for p in points) for i in range(3)],[max(p[i] for p in points) for i in range(3)]


def named(obj,rows):
    """[(row of parts.json, vertex indices)] of one object; `rows` are exactly the parts that were joined into it."""
    world=[obj.matrix_world@v.co for v in obj.data.vertices];lo,hi=box(world)
    rlo=[min(r['min'][i] for r in rows) for i in range(3)];rhi=[max(r['max'][i] for r in rows) for i in range(3)]
    size=(Vector(hi)-Vector(lo)).length;scale=size/(Vector(rhi)-Vector(rlo)).length
    place=lambda p:[(p[i]-rlo[i])*scale+lo[i] for i in range(3)]
    left=[(r,place(r['min']),place(r['max'])) for r in rows];out=[]
    for part in loose_parts(obj.data):
        a,b=box([world[i] for i in part])
        best=min(left,key=lambda r:max(abs(x-y) for x,y in zip(a+b,r[1]+r[2])),default=None)
        if best is None or max(abs(x-y) for x,y in zip(a+b,best[1]+best[2]))>size*2e-3:raise SystemExit(f'{obj.name}: a part of {len(part)} vertices is not in parts.json')
        left.remove(best);out.append((best[0],part))
    if left:raise SystemExit(f'{obj.name}: {len(left)} named parts are missing, first {left[0][0]["name"]}')
    return out


def read(path):
    return json.load(open(path,encoding='utf-8'))
