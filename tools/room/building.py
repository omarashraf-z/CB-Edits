"""The Who We Are building, after a Downtown Cairo corner house: a round tower with a dome, curved iron balconies,
carved brackets and garlands, and wings that bend away on both sides. The windows are left open (see-through), so
the page can put the ten rooms behind them.
  [DAY=1] python building.py desktop|phone out.png [pixels wide] [samples]     also writes out.json: where the windows and signs are"""
import bpy, json, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box as rect
from shapely.ops import unary_union
from shapely import affinity
HERE = os.path.dirname(os.path.abspath(__file__)); DAY = bool(os.environ.get('DAY'))
kind, OUT, *rest = sys.argv[1:]; PX = int(rest[0]) if rest else 900; SPP = int(rest[1]) if len(rest) > 1 else 12
PHONE = kind == 'phone'; TILT = math.radians(14); ST, CT = math.sin(TILT), math.cos(TILT); R = random.Random(4)

# ───────── geometry: everything is drawn flat (s along the wall, z up) and wrapped around a path ─────────
BUCKET = {}
def add(m, vs, fs, smooth=False):
    V, F = BUCKET.setdefault((m, smooth), ([], [])); n = len(V); V.extend(vs); F.extend([tuple(i + n for i in f) for f in fs])
class Path:
    """A line on the ground; s runs along it from its middle, d stands out from it towards the street."""
    def __init__(self, pts):
        self.p = np.array(pts, float); seg = np.diff(self.p, axis=0); L = np.hypot(*seg.T); self.s = np.concatenate([[0], np.cumsum(L)]); self.len = self.s[-1]; self.s -= self.len / 2
        n = np.stack([seg[:, 1], -seg[:, 0]], 1) / L[:, None]; self.n = np.vstack([n[:1], (n[1:] + n[:-1]) / 2, n[-1:]]); self.n /= np.hypot(*self.n.T)[:, None]; self.curved = len(pts) > 2
    def at(self, s, d=0): return tuple(np.interp(s, self.s, self.p[:, k]) + d * np.interp(s, self.s, self.n[:, k]) + (0 if self.s[0] <= s <= self.s[-1] else (s - np.clip(s, self.s[0], self.s[-1])) * (self.p[-1] - self.p[-2] if s > 0 else self.p[1] - self.p[0])[k] / np.hypot(*(self.p[-1] - self.p[-2] if s > 0 else self.p[1] - self.p[0]))) for k in (0, 1))
    def pt(self, s, d, z): return (*self.at(s, d), z)
def polys(g): return [] if g.is_empty else [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
def relief(path, g, d0, d1, m, ds=.11, back=False):
    """A flat shape standing out from the wall between d0 and d1."""
    for g in polys(g.simplify(.002)):
        a, _, b, _ = g.bounds; n = max(1, math.ceil((b - a) / ds)) if path.curved else 1; cuts = np.linspace(a, b, n + 1)
        for i in range(n):
            for q in polys(g if n == 1 else g.intersection(rect(cuts[i], -99, cuts[i + 1], 99))):
                if q.area < 1e-7: continue
                rings = [list(q.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in q.interiors]; flat = [c for r in rings for c in r]
                add(m, [path.pt(x, d1, z) for x, z in flat], [t if Vector((0, 0, 1)).dot((Vector((*flat[t[1]], 0)) - Vector((*flat[t[0]], 0))).cross(Vector((*flat[t[2]], 0)) - Vector((*flat[t[0]], 0)))) > 0 else t[::-1] for t in tessellate_polygon([[Vector((x, z, 0)) for x, z in r] for r in rings])])
        for r in [g.exterior, *g.interiors]:
            c = [r.interpolate(t).coords[0] for t in np.linspace(0, r.length, max(4, int(r.length / ds)), endpoint=False)] if path.curved and len(r.coords) < 9 else []
            c = sorted(c + list(r.coords)[:-1], key=lambda p: r.project(Point(p))); k = len(c)
            add(m, [path.pt(x, d, z) for x, z in c for d in (d0, d1)], [(2 * i, 2 * ((i + 1) % k), 2 * ((i + 1) % k) + 1, 2 * i + 1) for i in range(k)])
def sweep(path, s0, s1, prof, m, closed=False, smooth=True, ds=.09):
    """A moulding: a profile of (out, up) pulled along the wall."""
    n = max(1, math.ceil((s1 - s0) / ds)) if path.curved else 1; k = len(prof)
    vs = [path.pt(s, d, z) for s in np.linspace(s0, s1, n + 1) for d, z in prof]; e = k if closed else k - 1
    add(m, vs, [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n) for j in range(e)], smooth)
    add(m, [*vs[:k], *vs[-k:]], [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))])
def lathe(x, y, prof, m, seg=64, smooth=True, bump=None):
    k = len(prof); add(m, [(x + r * math.cos(t) * (bump(t) if bump else 1), y + r * math.sin(t) * (bump(t) if bump else 1), z) for t in np.linspace(0, 2 * math.pi, seg, endpoint=False) for r, z in prof], [(i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + j + 1, i * k + j + 1) for i in range(seg) for j in range(k - 1)], smooth)
def ball(p, r, m, sx=1, sy=1, sz=1, n=7):
    vs = [(p[0] + r * sx * math.sin(a) * math.cos(b), p[1] + r * sy * math.sin(a) * math.sin(b), p[2] + r * sz * math.cos(a)) for a in np.linspace(0, math.pi, n) for b in np.linspace(0, 2 * math.pi, 9)[:-1]]
    add(m, vs, [(i * 8 + j, i * 8 + 8 + j, i * 8 + 8 + (j + 1) % 8, i * 8 + (j + 1) % 8) for i in range(n - 1) for j in range(8)], True)
def arc(r, a0, a1, cx=0, cy=0, n=60): return [(cx + r * math.sin(a), cy - r * math.cos(a)) for a in np.linspace(a0, a1, n)]
def line(pts, w): return LineString(pts).buffer(w / 2, cap_style=2, join_style=1)

# ───────── the pieces ─────────
STONE, TRIM, IRON, WOOD, DARK, SIGN = 'stone', 'trim', 'iron', 'wood', 'dark', 'sign'
def opening(s, w, z, h, rise): return Polygon([(s - w / 2, z), (s + w / 2, z)] + [(s + w / 2 * math.cos(t), z + h - rise + rise * math.sin(t)) for t in np.linspace(0, math.pi, 28)])
def bracket(path, s, z, w=.26, h=.95, d=.8, d0=0):
    c = [(0, 0), (d, 0), (d, -.13 * h), (.93 * d, -.2 * h), (.97 * d, -.3 * h), (.84 * d, -.4 * h), (.62 * d, -.46 * h), (.42 * d, -.58 * h), (.34 * d, -.74 * h), (.36 * d, -.86 * h), (.22 * d, -.96 * h), (0, -h)]
    sweep(path, s - w / 2, s + w / 2, [(d0 + a, z + b) for a, b in c], TRIM, True, False); sweep(path, s - w * .68, s + w * .68, [(d0, z + .03), (d0 + d * 1.05, z + .03), (d0 + d * 1.05, z - .07), (d0, z - .07)], TRIM, True, False)
    for a, b, r in ((.86, -.27, .13), (.3, -.84, .1)): sweep(path, s - w * .62, s + w * .62, [(d0 + a * d + r * h * math.cos(t), z + b * h + r * h * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)], TRIM, True)
    for i in range(4): ball(path.pt(s, d0 + d * (.52 - .07 * i), z - h * (.52 + .13 * i)), .075 - .008 * i, TRIM)
def garland(path, s, z, w, drop, d=.12, n=17, r=.085):
    for i in range(n):
        t = i / (n - 1); x = s - w / 2 + w * t; b = z - drop * (1 - (2 * t - 1) ** 2); k = r * (.65 + .7 * math.sin(math.pi * t))
        ball(path.pt(x, d, b), k, TRIM); ball(path.pt(x + R.uniform(-.04, .04), d + .03, b - k * .7), k * .6, TRIM, n=5)
    for x in (s - w / 2, s + w / 2):
        ball(path.pt(x, d, z), r * 1.25, TRIM)
        for i in range(4): ball(path.pt(x, d, z - .14 - .12 * i), r * (.85 - .15 * i), TRIM, n=5)
def shell(path, s, z, r, d=.1):
    for i in range(9):
        a = math.pi * (i + .5) / 9; relief(path, line([(s + .22 * r * math.cos(a), z + .22 * r * math.sin(a)), (s + r * math.cos(a), z + r * math.sin(a))], r * .3), d, d + .1, TRIM); ball(path.pt(s + r * math.cos(a), d + .06, z + r * math.sin(a)), r * .17, TRIM)
    ball(path.pt(s, d + .06, z), r * .28, TRIM)
def cartouche(path, s, z, r=.36, d=.1):
    relief(path, affinity.scale(Point(s, z).buffer(r), .8, 1.1), 0, d, TRIM); relief(path, affinity.scale(Point(s, z).buffer(r), .8, 1.1).difference(affinity.scale(Point(s, z).buffer(r * .74), .8, 1.1)), d, d + .09, TRIM); ball(path.pt(s, d, z), r * .5, TRIM, 1, .5, 1.3)
    for k in (-1, 1):
        for i in range(6): a = i / 5; ball(path.pt(s + k * (r * .9 + a * r * 1.5), d, z - r * .3 - r * .55 * math.sin(a * 2.4)), r * (.3 - .16 * a), TRIM, n=5)
def scroll(cx, cz, r, turn=1, start=0, k=1): return [(cx + k * r * (1 - .62 * t) * math.cos(start + turn * t * 5.6), cz + r * (1 - .62 * t) * math.sin(start + turn * t * 5.6)) for t in np.linspace(0, 1, 20)]
def ironwork(path, z, h):
    """The railing: scrolls and hoops between bars, a swag of leaves along the top."""
    L = path.len * .994; n = max(2, round(L / .74)); p = L / n; w = .032; g = []
    for i in range(n + 1): g.append(rect(-L / 2 + i * p - w * .6, z, -L / 2 + i * p + w * .6, z + h))
    for i in range(n):
        x = -L / 2 + (i + .5) * p; a = p * .23
        g += [line(scroll(x - a, z + h * .3, h * .17, 1, -1.6, 1), w), line(scroll(x + a, z + h * .3, h * .17, 1, -1.6, -1), w), line(scroll(x - a, z + h * .62, h * .13, -1, 1.6, 1), w), line(scroll(x + a, z + h * .62, h * .13, -1, 1.6, -1), w), Point(x, z + h * .46).buffer(.075).difference(Point(x, z + h * .46).buffer(.043)), rect(x - w / 2, z, x + w / 2, z + h * .39), rect(x - w / 2, z + h * .54, x + w / 2, z + h)]
        for j in range(9): t = j / 8; ball(path.pt(x - p / 2 + p * t, .03, z + h * (.94 - .17 * (1 - (2 * t - 1) ** 2))), .034, IRON, n=4)
    relief(path, unary_union(g), -.016, .016, IRON, ds=.2)
    for a, b, o in ((0, .05, .03), (h * .8, h * .8 + .03, .02), (h - .02, h + .06, .055)): sweep(path, -path.len / 2, path.len / 2, [(-o, z + a), (o, z + a), (o, z + b), (-o, z + b)], IRON, True, False)
SLAB = [(-.32, -.62), (-.2, -.62), (-.16, -.56), (-.04, -.56), (-.02, -.5), (0, -.5), (0, -.08), (.05, -.06), (.07, 0), (-.05, .02)]
def bowed(path, s, w, d):  # the front edge of a balcony: comes out of the wall, runs along it, goes back in
    return Path([path.at(s + w / 2 * (math.copysign(abs(math.sin(t)) ** .55, math.sin(t))), d * abs(math.cos(t)) ** .5) for t in np.linspace(-math.pi / 2, math.pi / 2, 70)])
def balcony(path, s, w, z, d=.85, h=.92, brackets=2, whole=False):
    e = Path([path.at(x, d) for x in np.linspace(s - w / 2, s + w / 2, 80)]) if whole else bowed(path, s, w, d)
    sweep(e, -e.len / 2, e.len / 2, [(a, z + b) for a, b in SLAB], TRIM)
    for zz, o in ((z + .02, -.05), (z - .62, -.3)):  # its floor and its underside
        n = 60; a = [e.pt(x, o, zz) for x in np.linspace(-e.len / 2, e.len / 2, n)]; b = [path.pt(x, -.1, zz) for x in np.linspace(s - w / 2, s + w / 2, n)]; add(TRIM, a + b, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)])
    ironwork(Path([e.at(x, -.1) for x in np.linspace(-e.len / 2, e.len / 2, 90)]), z + .03, h)
    for x in np.linspace(s - w / 2 + (.45 if not whole else .6), s + w / 2 - (.45 if not whole else .6), brackets): bracket(path, x, z - .62, d=d * .8)
def shutter(path, s, z, w, h):
    relief(path, rect(s - w / 2, z, s + w / 2, z + h).difference(unary_union([rect(s - w / 2 + .07, z + a * h + .08, s + w / 2 - .07, z + b * h - .06) for a, b in ((0, .36), (.36, 1))])), .05, .13, WOOD)
    for i in range(int(h / .115)):
        zz = z + .1 + i * .115
        if zz < z + h - .12: sweep(path, s - w / 2 + .05, s + w / 2 - .05, [(.05, zz), (.1, zz - .015), (.115, zz + .01), (.06, zz + .085)], WOOD, True, False)
HOLES, MARK = {}, {}
def window(path, s, w, z, h, key, rise=None, blind=False, crown='cartouche', shut=.46):
    rise = w * .16 if rise is None else rise; o = opening(s, w, z, h, rise); HOLES.setdefault(path, []).append(o)
    f = opening(s, w + .5, z, h + .25, rise * 1.1).difference(o); relief(path, f, 0, .1, TRIM); relief(path, opening(s, w + .22, z, h + .11, rise * 1.05).difference(o), .1, .17, TRIM)
    relief(path, o.difference(opening(s, w - .2, z - .2, h + .1, rise)), -.34, -.22, DARK)  # the frame of the glass doors
    if blind:  # a tall door instead of a room
        relief(path, o, -.4, -.36, DARK)
        for k in (-1, 1):
            for a, b in ((.03, .3), (.33, .72)): relief(path, rect(s + (k * w / 4) - w * .19, z + a * h, s + (k * w / 4) + w * .19, z + b * h), -.36, -.3, WOOD)
        for i in range(-3, 4): relief(path, line([(s + i * w * .035, z + h * .78), (s + i * w * .16, z + h)], .05).intersection(o), -.3, -.24, IRON)
        relief(path, rect(s - w / 2, z + h * .74, s + w / 2, z + h * .78), -.36, -.24, DARK)
    elif shut:
        for k in (-1, 1): shutter(path, s + k * (w / 2 + .25 + shut / 2), z + .06, shut, h - rise - .1)
    top = z + h + .1; relief(path, Polygon([(s - .15, z + h - .12), (s + .15, z + h - .12), (s + .24, top + .32), (s - .24, top + .32)]), .05, .26, TRIM)
    if crown == 'cartouche': cartouche(path, s, top + .3, .27, .24)
    if crown == 'shell': shell(path, s, top + .12, .36, .2)
    if key:
        c = [path.pt(x, 0, zz) for x, zz in o.exterior.coords]; MARK[key] = dict(box=c, s=s, path=path, z=z)
def pilaster(path, s, z0, z1, w=.4):
    relief(path, rect(s - w / 2, z0, s + w / 2, z1), 0, .14, TRIM); relief(path, rect(s - w / 2 + .08, z0 + .4, s + w / 2 - .08, z1 - .65), .14, .17, STONE)
    for z, h, o in ((z0, .28, .08), (z1 - .5, .08, .05), (z1 - .16, .16, .11)): relief(path, rect(s - w / 2 - o, z, s + w / 2 + o, z + h), 0, .16 + o, TRIM)
    for k in (-1, 1): ball(path.pt(s + k * w * .42, .2, z1 - .28), .11, TRIM)
    for i in range(3): ball(path.pt(s, .19, z1 - .62 - .15 * i), .08 - .015 * i, TRIM, n=5)
CORNICE = [(0, -1.0), (.1, -1.0), (.12, -.86), (.2, -.8), (.22, -.62), (.3, -.55), (.34, -.4), (.62, -.36), (.66, -.3), (.66, -.12), (.74, -.08), (.8, .02), (.8, .07), (0, .12)]
def cornice(path, s0, s1, z, k=1.0, dent=True):
    sweep(path, s0, s1, [(a * k, z + b * k) for a, b in CORNICE], TRIM)
    if dent:
        n = int((s1 - s0) / .26)
        for i in range(n): x = s0 + (i + .5) * (s1 - s0) / n; sweep(path, x - .075, x + .075, [(.2 * k, z - .56 * k), (.5 * k, z - .56 * k), (.5 * k, z - .38 * k), (.2 * k, z - .38 * k)], TRIM, True, False)
BAL = [(.1, 0), (.1, .06), (.055, .1), (.1, .22), (.115, .32), (.08, .46), (.045, .56), (.055, .66), (.1, .7), (.1, .76)]
def balustrade(path, s0, s1, z, d=0, h=.76, posts=()):
    for a, b in ((0, .1), (h + .1, h + .24)): sweep(path, s0, s1, [(d - .16, z + a), (d + .16, z + a), (d + .16, z + b), (d - .16, z + b)], TRIM, True, False)
    n = int((s1 - s0) / .32)
    for i in range(n):
        s = s0 + (i + .5) * (s1 - s0) / n
        if all(abs(s - q) > .36 for q in posts): lathe(*path.at(s, d), [(r, z + .1 + t * h / .76) for r, t in BAL], TRIM, 12)
    for q in posts: relief(path, rect(q - .3, z, q + .3, z + h + .3), d - .2, d + .22, TRIM); relief(path, rect(q - .19, z + .22, q + .19, z + h - .02), d + .22, d + .26, STONE)
def wall(path, s0, s1, z0, z1): relief(path, rect(s0, z0, s1, z1).difference(unary_union(HOLES.get(path, [Polygon()]))), -.55, 0, STONE)
def rustic(path, s0, s1, z0, z1, h=.52):  # the ground floor: big blocks with deep joints
    hole = unary_union([o.buffer(.26) for o in HOLES.get(path, [])]) if HOLES.get(path) else Polygon(); z = z0; i = 0
    while z < z1 - .05:
        x = s0 - (.6 if i % 2 else 0)
        while x < s1: relief(path, rect(max(x, s0) + .02, z + .03, min(x + 1.2, s1) - .02, min(z + h, z1) - .03).difference(hole) if min(x + 1.2, s1) - max(x, s0) > .1 else Polygon(), 0, .1, STONE); x += 1.2
        z += h; i += 1
def words(path, text, z, size, d0, d1, m):
    from fontTools.ttLib import TTFont; from fontTools.varLib.instancer import instantiateVariableFont; from fontTools.pens.recordingPen import DecomposingRecordingPen
    f = instantiateVariableFont(TTFont(HERE + '/../../assets/fonts/zt-nature.woff2'), {'wght': 900}); gs, cm, em = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm; x, parts = 0, []
    for ch in text:
        g = cm[ord(ch)]; pen = DecomposingRecordingPen(gs); gs[g].draw(pen); rings, c = [], []
        for op, a in pen.value:
            if op == 'moveTo': c = [a[0]]
            elif op == 'lineTo': c.append(a[0])
            elif op == 'qCurveTo':
                q = [p for p in a]; p0 = c[-1]
                for i in range(len(q) - 1):
                    e = q[i + 1] if i == len(q) - 2 else ((q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); c += [((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * q[i][0] + t * t * e[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * q[i][1] + t * t * e[1]) for t in np.linspace(0, 1, 7)[1:]]; p0 = e
            elif op == 'curveTo': p0 = c[-1]; c += [tuple((1 - t) ** 3 * p0[k] + 3 * t * (1 - t) ** 2 * a[0][k] + 3 * t * t * (1 - t) * a[1][k] + t ** 3 * a[2][k] for k in (0, 1)) for t in np.linspace(0, 1, 9)[1:]]
            elif op in ('closePath', 'endPath') and len(c) > 2: rings.append(Polygon(c).buffer(0))
        shape = Polygon()
        for r in sorted(rings, key=lambda r: -r.area): shape = shape.symmetric_difference(r) if not shape.is_empty and shape.contains(r.representative_point()) else shape.union(r)
        parts.append(affinity.translate(shape, x)); x += gs[g].width - .045 * em
    k = size / em; relief(path, affinity.translate(affinity.scale(unary_union(parts), k, k, origin=(0, 0)), -x * k / 2, z), d0, d1, m, ds=.08)
    return x * k

def dome(x, y, z, r, front):
    ring = Path(arc(r, -1.45, 1.45, x, y, 90)); a = r * 1.45
    lathe(x, y, [(r, z), (r, z + 3.0)], STONE, 96); cornice(ring, -a, a, z + 3.4, .55, False); sweep(ring, -a, a, [(0, z), (.16, z), (.16, z + .3), (.08, z + .4), (0, z + .4)], TRIM)
    for t in (-1.02, 0, 1.02):  # round windows with a shell over them
        s = t * r; c = Point(s, z + 2.02); k = .62 if t == 0 else .52
        relief(ring, c.buffer(k + .34), 0, .3, TRIM); relief(ring, c.buffer(k + .2).difference(c.buffer(k)), .3, .42, TRIM); relief(ring, c.buffer(k), .3, .32, DARK); shell(ring, s, z + 2.02 + k + .3, .42, .3); garland(ring, s, z + 1.6, k * 2.9, .42, .36, 15, .08)
    for t in (-.52, .52, -1.4, 1.4): pilaster(ring, t * r, z + .6, z + 2.95, .34)
    q = r * .93; prof = [(q * math.cos(t) ** .82, z + 3.45 + 2.35 * math.sin(t)) for t in np.linspace(0, 1.12, 22)]; lathe(x, y, prof, STONE, 120)
    for i in range(12):
        t = 2 * math.pi * i / 12 + math.pi / 12; vs = []
        for rr, zz in prof: vs += [(x + (rr + .07) * math.cos(t + o / max(rr, .6)), y + (rr + .07) * math.sin(t + o / max(rr, .6)), zz + .03) for o in (-.075, .075)]
        add(TRIM, vs, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(len(prof) - 1)], True)
    r2, z2 = prof[-1]; up = Path(arc(r2 + .1, -1.5, 1.5, x, y, 60)); lathe(x, y, [(r2 + .25, z2 - .16), (r2 + .32, z2 - .05), (r2 + .32, z2 + .05), (r2 + .08, z2 + .12), (r2 * .92, z2 + .14), (r2 * .86, z2 + .75), (r2 * 1.02, z2 + .82), (r2 * 1.02, z2 + .92), (r2 * .6, z2 + 1.05), (r2 * .45, z2 + 1.3), (r2 * .58, z2 + 1.36), (r2 * .5, z2 + 1.46), (.2, z2 + 1.5)], TRIM, 64)
    for t in (-.85, 0, .85): shell(up, t * r2, z2 + .3, .36, .04)
    for i in range(7):  # the pinecone
        zz = z2 + 1.55 + i * .2; rr = .44 * math.sin(math.pi * (.3 + .62 * i / 6.4)) + .02
        for j in range(9): t = 2 * math.pi * (j + .5 * (i % 2)) / 9; ball((x + rr * math.cos(t), y + rr * math.sin(t), zz), .16 - .008 * i, TRIM, 1, 1, 1.3, 6)
    ball((x, y, z2 + 2.98), .13, TRIM, 1, 1, 1.9); MARK['crest'] = dict(box=[ring.pt(s, .33, zz) for s, zz in Point(0, z + 2.02).buffer(.62).exterior.coords], s=0, path=ring, z=z); return z2 + 3.25

# ───────── the building ─────────
if not PHONE:
    r = 3.3; tower = Path(arc(r, -1.42, 1.42)); a0 = math.radians(71); bend = math.radians(22); jx, jy = r * math.sin(a0), -r * math.cos(a0); L = 4.65; ln = lambda k: [(k * jx, jy), (k * (jx + L * math.cos(bend)), jy + L * math.sin(bend))]
    right, left = Path(ln(1)), Path(ln(-1)[::-1]); FH, G, WH = 5.35, 5.5, 3.9; floors = [('photographers', 'directors', 'cinema'), ('models', 'producers', 'content'), ('styling', 'designers', 'makeup')]; top = G + FH * 3; WIDE = 15.9
    for i, names in enumerate(floors):
        z = G + FH * (2 - i)
        for p, key, w, o in ((left, names[0], 3.3, .1), (tower, names[1], 3.4, 0), (right, names[2], 3.3, -.1)):
            window(p, o, w, z + .02, WH, key, shut=.42, crown='shell' if p is tower and i == 0 else 'cartouche')
            if p is tower and i == 0: balcony(p, 0, r * 2.62, z, .95, brackets=6, whole=True)
            else: balcony(p, o, w + .75, z, .85)
        for p, xs in ((tower, (-2.72, 2.72)), (left, (-L / 2 + .2,)), (right, (L / 2 - .2,))):
            for x in xs: pilaster(p, x, z + .1, z + FH - .75, .36)
    window(tower, 0, 5.1, .5, 4.1, 'graffiti', rise=1.5, shut=0, crown='shell'); [window(p, 0, 2.7, .5, 4.0, None, blind=True) for p in (left, right)]
    for p, a in ((tower, 4.55), (left, L / 2), (right, L / 2)):
        wall(p, -a, a, 0, top + .4); rustic(p, -a, a, .55, G - .75); sweep(p, -a, a, [(0, 0), (.3, 0), (.3, .4), (.2, .5), (0, .52)], TRIM); sweep(p, -a, a, [(0, G - .72), (.16, G - .7), (.2, G - .6), (.2, G - .5), (0, G - .44)], TRIM)
    # the tower's crown: the name of the page on the curve, a cornice, a balustrade, the dome
    a = 4.5; wall_z = top + .1; sweep(tower, -a, a, [(0, wall_z - .35), (.2, wall_z - .3), (.26, wall_z - .12), (.26, wall_z), (.12, wall_z + .06), (.12, wall_z + 2.15)], TRIM); cornice(tower, -a, a, wall_z + 3.0, 1.12); w = words(tower, 'Who we are', wall_z + .74, 1.12, .12, .2, SIGN)
    for x in (-3.35, 3.35): bracket(tower, x, wall_z + 2.15, h=1.9, d=.6, d0=.1)
    z = wall_z + 3.1; balustrade(tower, -a, a, z, .1, .8, (-3.4, -1.75, 0, 1.75, 3.4)); end = dome(0, .1, z, 2.75, tower)
    for p, k in ((left, -1), (right, 1)):  # the wings: a cornice and a curved pediment
        cornice(p, -L / 2, L / 2 + .0, top + .75, .95); zz = top + .85; hump = Polygon([(-1.75, zz), (1.75, zz)] + [(1.75 * math.cos(t), zz + .25 + 1.25 * math.sin(t)) for t in np.linspace(0, math.pi, 40)]); relief(p, hump, -.5, .12, STONE)
        for w1, d1 in ((.32, .42), (.16, .54)): relief(p, line([(1.8 * math.cos(t), zz + .3 + 1.3 * math.sin(t)) for t in np.linspace(-.02, math.pi + .02, 40)], w1), -.2, d1, TRIM)
        cartouche(p, 0, zz + .78, .42, .2); garland(p, 0, zz + .78, 2.2, .3, .2, 19, .08)
        for s0, s1 in ((-L / 2, -1.95), (1.95, L / 2)): relief(p, rect(s0, zz, s1, zz + 1.0), -.4, .1, STONE); sweep(p, s0, s1, [(-.4, zz + 1.0), (.2, zz + 1.0), (.26, zz + 1.1), (.26, zz + 1.2), (-.4, zz + 1.22)], TRIM, True, False)

else:
    r = 6.0; half = .765; tower = Path(arc(r, -half, half)); a = r * half; FH, G, WH = 5.35, 5.6, 4.0; floors = [('photographers', 'directors'), ('cinema', 'content'), ('producers',), ('styling', 'makeup'), ('models', 'designers')]; top = G + FH * len(floors); WIDE = 10.1
    for i, names in enumerate(floors):
        z = G + FH * (len(floors) - 1 - i)
        for j, key in enumerate(names):
            one = len(names) == 1; s, w = (0, 6.2) if one else ((-1, 1)[j] * 2.13, 3.35); window(tower, s, w, z + .02, WH, key, rise=1.0 if one else None, shut=.5 if one else 0, crown='shell' if one else 'cartouche')
            if i and not one: balcony(tower, s, 4.05, z, .8)
        if not i or len(names) == 1: balcony(tower, 0, 2 * a - .2, z, .95, brackets=5, whole=True)
        if len(names) == 2: pilaster(tower, 0, z + .1, z + FH - .75, .3)
        for x in (-a + .22, a - .22): pilaster(tower, x, z + .1, z + FH - .75, .34)
    window(tower, 0, 6.6, .5, 4.3, 'graffiti', rise=1.7, shut=0, crown='shell'); wall(tower, -a, a, 0, top + .4); rustic(tower, -a, a, .55, G - .75); sweep(tower, -a, a, [(0, 0), (.3, 0), (.3, .4), (.2, .5), (0, .52)], TRIM); sweep(tower, -a, a, [(0, G - .72), (.16, G - .7), (.2, G - .6), (.2, G - .5), (0, G - .44)], TRIM)
    wall_z = top + .1; sweep(tower, -a, a, [(0, wall_z - .35), (.2, wall_z - .3), (.26, wall_z - .12), (.26, wall_z), (.12, wall_z + .06), (.12, wall_z + 2.3)], TRIM); cornice(tower, -a, a, wall_z + 3.2, 1.1); words(tower, 'Who we are', wall_z + .62, 1.42, .12, .2, SIGN)
    for x in (-a + .35, a - .35): bracket(tower, x, wall_z + 2.3, h=2.0, d=.6, d0=.1)
    z = wall_z + 3.3; balustrade(tower, -a, a, z, .1, .8, (-a + .3, -2.2, 0, 2.2, a - .3)); end = dome(0, -r + 3.6, z, 2.75, tower)

# ───────── materials, light, camera ─────────
S = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
def material(name, col, rough=.8, metal=0, dirt=0, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Base Color'].default_value = (*col, 1)
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if dirt:
        N, K = nt.nodes.new, nt.links.new; co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, .28); K(co.outputs['Object'], mp.inputs[0])
        n1, n2, n3 = N('ShaderNodeTexNoise'), N('ShaderNodeTexNoise'), N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = .55; n1.inputs['Detail'].default_value = 7; n2.inputs['Scale'].default_value = 2.6; n2.inputs['Detail'].default_value = 9; n3.inputs['Scale'].default_value = 26; n3.inputs['Detail'].default_value = 4; K(co.outputs['Object'], n1.inputs[0]); K(mp.outputs[0], n2.inputs[0]); K(co.outputs['Object'], n3.inputs[0])
        ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 6; ao.inputs['Distance'].default_value = .5
        def ramp(src, lo, hi, a, b_): q = N('ShaderNodeMapRange'); q.inputs[1].default_value, q.inputs[2].default_value, q.inputs[3].default_value, q.inputs[4].default_value = lo, hi, a, b_; K(src, q.inputs[0]); return q.outputs[0]
        def mul(x, y): q = N('ShaderNodeMath'); q.operation = 'MULTIPLY'; K(x, q.inputs[0]); K(y, q.inputs[1]); return q.outputs[0]
        k = mul(mul(ramp(n1.outputs[0], .35, .68, 1 - .22 * dirt, 1.08), ramp(n2.outputs[0], .38, .62, 1 - .2 * dirt, 1.05)), ramp(ao.outputs['AO'], .15, .95, 1 - .55 * dirt, 1)); mx = N('ShaderNodeVectorMath'); mx.operation = 'SCALE'; mx.inputs[0].default_value = col; K(k, mx.inputs['Scale']); K(mx.outputs[0], b.inputs['Base Color'])
        bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = .04; K(n3.outputs[0], bp.inputs['Height']); K(bp.outputs[0], b.inputs['Normal'])
    return m
MATS = {STONE: material('stone', (.6, .535, .445), .9, dirt=1), TRIM: material('trim', (.72, .655, .56), .85, dirt=.85), IRON: material('iron', (.014, .014, .014), .45, .3), WOOD: material('wood', (.055, .053, .05), .6), DARK: material('dark', (.012, .012, .012), .4), SIGN: material('sign', (.01, .01, .01), .4) if DAY else material('sign', (1, .93, .82), emit=.85)}
for (m, smooth), (V, F) in BUCKET.items():
    me = bpy.data.meshes.new(m); me.from_pydata(V, [], F); me.materials.append(MATS[m]); o = bpy.data.objects.new(m, me); S.collection.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update(); me.set_sharp_from_angle(angle=math.radians(38))
def lamp(kind_, loc, to, power, col, size=1, sy=None):
    l = bpy.data.lights.new('l', kind_); l.energy = power; l.color = col; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    if kind_ == 'SUN': l.angle = math.radians(1.6)
    elif kind_ == 'AREA': l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy or size
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes['Background']
if DAY: bg.inputs[0].default_value = (.86, .93, 1, 1); bg.inputs[1].default_value = .5; lamp('SUN', (-10, -12, 17), (0, 0, 0), 4.1, (1, .92, .8))
else:
    bg.inputs[0].default_value = (.55, .62, .8, 1); bg.inputs[1].default_value = .1; lamp('SUN', (-9, -12, 16), (0, 0, 0), .3, (.75, .85, 1))
    for key, k in MARK.items():
        if key == 'crest': continue
        xs = [p for p in k['box']]; c = [sum(p[i] for p in xs) / len(xs) for i in range(3)]; w = max(p[0] for p in xs) - min(p[0] for p in xs); h = max(p[2] for p in xs) - min(p[2] for p in xs); n = k['path'].at(k['s'], -.5); f = k['path'].at(k['s'], 3); lamp('AREA', (n[0], n[1], c[2]), (f[0], f[1], c[2] - .6), 26, (1, .66, .36), w * .9, h * .8)
    for z in np.arange(G, top, FH):  # small lamps on the balconies, shining up the wall
        for p, ss in ((tower, (-2.6, 2.6)),) + (() if PHONE else ((left, (0,)), (right, (0,)))):
            for s in ss: q = p.at(s, 1.25); lamp('AREA', (q[0], q[1], z + .2), (*p.at(s, .1), z + 5), 16, (1, .7, .42), .4)
    q = tower.at(0, 2.2); lamp('AREA', (q[0], q[1], wall_z + 2.6), (0, 0, end - 2.4), 34, (1, .74, .48), 2.4)
v = lambda p: p[2] * CT - p[1] * ST; hi = end * CT + (.35 if not PHONE else 1.05); lo = v((0, tower.at(0, .3)[1], 0)) + .03; H = hi - lo
S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.max_bounces = 5; S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = PX, round(PX * H / WIDE), 100; S.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.sensor_fit = 'HORIZONTAL'; cam.ortho_scale = WIDE; cam.clip_end = 200; co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co
f, u = Vector((0, CT, ST)), Vector((0, -ST, CT)); co.location = u * ((lo + hi) / 2) - f * 60; co.rotation_euler = f.to_track_quat('-Z', 'Y').to_euler()
pc = lambda p: (round((p[0] / WIDE + .5) * 100, 3), round((hi - v(p)) / H * 100, 3)); info = dict(ratio=round(WIDE / H, 5), items={})
for key, k in MARK.items():
    b = np.array([pc(p) for p in k['box']]); x0, y0, x1, y1 = *b.min(0), *b.max(0); e = dict(x=round(x0, 2), y=round(y0, 2), w=round(x1 - x0, 2), h=round(y1 - y0, 2)); d = .95 if (key == floors[0][len(floors[0]) // 2] and not PHONE) or (PHONE and key in floors[0] + ('producers',)) else .85
    if key != 'crest': z = k['z'] - .31 if key != 'graffiti' else .2; p, q, m = (k['path'].pt(k['s'] + o, d if key != 'graffiti' else .3, z) for o in (-1, 1, 0)); g, h, m = pc(p), pc(q), pc(m); e.update(lx=m[0], ly=m[1], turn=round(math.degrees(math.atan2((h[1] - g[1]) * H, (h[0] - g[0]) * WIDE)), 2))
    info['items'][key] = e
json.dump(info, open(OUT.replace('.png', '.json'), 'w'), indent=1); S.render.filepath = os.path.abspath(OUT); print('faces', sum(len(F) for _, F in BUCKET.values()), 'size', S.render.resolution_x, S.render.resolution_y, flush=True); bpy.ops.render.render(write_still=True)
