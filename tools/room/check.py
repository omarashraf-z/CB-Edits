"""Proves that no furniture stands inside other furniture:  python check.py [mm]
Builds the room and tests every object against every object of another piece (a piece = everything placed after one
wall(...) or at(...) line in room.py), and against the walls. With the word inside, the things of one piece against each other. Lists what goes in deeper than the given millimetres."""
import bpy, inspect, math, os, sys
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); INSIDE = 'inside' in sys.argv; nums = [a for a in sys.argv[1:] if a[0].isdigit()]; LIM = float(nums[0]) / 1000 if nums else .004
src = open(HERE + '/room.py').read(); src = src[:src.index("if __name__ == '__main__':")]; lines = src.split('\n')
first = next(i for i, l in enumerate(lines, 1) if 'slice by slice' in l); last = next(i for i, l in enumerate(lines, 1) if 'the gallery lights' in l)
sys.argv = ['room.py', 'check']; g = {'__file__': HERE + '/room.py', '__name__': 'room'}; seen, piece = set(), {}
def tracer(fr, ev, arg):
    if fr.f_code.co_filename != 'ROOM' or fr.f_code.co_name != '<module>': return None
    def line(f, e, a):
        for o in bpy.data.objects:
            if o.name not in seen: seen.add(o.name); piece[o.name] = cur[0]
        l = f.f_lineno; cur[0] = l; return line
    return line
cur = [0]; sys.settrace(tracer); exec(compile(src, 'ROOM', 'exec'), g); sys.settrace(None)
for o in bpy.data.objects: piece.setdefault(o.name, cur[0])
starts = [i for i, l in enumerate(lines, 1) if first < i < last and (l.startswith('wall(') or l.startswith('at('))]
names = {i: next((lines[j].strip('# ─\n') for j in range(i - 2, max(0, i - 5), -1) if lines[j].startswith('#')), lines[i - 1][:40]) for i in starts}
def group(n): l = piece[n]; q = [s for s in starts if s <= l]; return q[-1] if q and first < l < last else 0
# pieces that share a source line are told apart by where they stand
dg = bpy.context.evaluated_depsgraph_get(); O = []
for o in bpy.data.objects:
    if o.type not in ('MESH', 'CURVE'): continue
    e = o.evaluated_get(dg); me = e.to_mesh(); M = o.matrix_world; vs = [M @ v.co for v in me.vertices]
    if not vs or not me.polygons: continue
    fs = [tuple(p.vertices) for p in me.polygons]; c = [sum((vs[i] for i in f), vs[0] * 0) / len(f) for f in fs]
    lo = [min(v[k] for v in vs) for k in range(3)]; hi = [max(v[k] for v in vs) for k in range(3)]; mat_ = o.data.materials[0].name if o.data.materials else ''
    a = math.degrees(math.atan2((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2)) % 360; O.append(dict(n=o.name, g=group(o.name), v=vs + c, t=BVHTree.FromPolygons(vs, fs), lo=lo, hi=hi, m=mat_, a=a, leaf='leaf' in mat_.lower(), r=math.hypot((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2)))
def deep(A, B):
    """How far A's points go into B."""
    best, at = 0, None
    for p in A['v']:
        if any(p[k] < B['lo'][k] + LIM / 2 or p[k] > B['hi'][k] - LIM / 2 for k in range(3)): continue
        q, n, i, d = B['t'].find_nearest(p)
        if q is None or d <= best or (p - q).dot(n) >= 0: continue
        h = sum(1 for ax in ((1, .013, .007), (-.011, 1, .017), (.019, -.006, 1)) if count(B['t'], p, ax) % 2)
        if h >= 2: best, at = d, p
    return best, at
def count(t, p, ax):
    from mathutils import Vector
    d = Vector(ax).normalized(); n = 0; o = p.copy()
    for _ in range(60):
        q, nn, i, dist = t.ray_cast(o, d)
        if q is None: return n
        n += 1; o = q + d * 1e-5
    return n
F = [o for o in O if o['g']]; print(len(F), 'objects in', len(set(o['g'] for o in F)), 'pieces'); bad = {}
for i, A in enumerate(F):
    for B in F[i + 1:]:
        apart = abs((A['a'] - B['a'] + 180) % 360 - 180)
        if (A['g'] == B['g']) != INSIDE: continue
        if INSIDE and (A['leaf'] or B['leaf'] or 'stem' in A['m'] + B['m']): continue  # a plant may touch itself
        if any(A['lo'][k] > B['hi'][k] or B['lo'][k] > A['hi'][k] for k in range(3)): continue
        d, p = max(deep(A, B), deep(B, A), key=lambda q: q[0])
        if d > LIM: k = tuple(sorted((A['g'], B['g']))) + ((A['n'], B['n']) if INSIDE else ()); o = bad.get(k); bad[k] = max(o or (0,), (d, A['m'], B['m'], [round(x, 2) for x in p]), key=lambda q: q[0])
for (a, b, *_), v in sorted(bad.items(), key=lambda q: -q[1][0]): print(f'{v[0] * 1000:5.0f} mm  {names[a][:44]!r} (line {a}) x {names[b][:44]!r} (line {b}): {v[1]} in {v[2]} at {v[3]}')
walls = {}
for A in F:
    out = max(math.hypot(p[0], p[1]) for p in A['v']); under = min(p[2] for p in A['v'])
    if out > g['R'] + .005: walls[A['g']] = max(walls.get(A['g'], (0, '')), (out - g['R'], A['m']))
    if under < -.006: print(f"  below the floor {-under * 1000:.0f} mm: {names[A['g']][:44]} {A['m']}")
for k, v in walls.items(): print(f'  {v[0] * 1000:4.0f} mm into the wall: {names[k][:44]} ({v[1]})')
print('pieces inside each other:', len(bad)); sys.exit(bool(bad))
