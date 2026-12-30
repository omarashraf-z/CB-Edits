"""Draws the Who We Are building: a Downtown Cairo corner house (round tower with a dome, curved iron balconies, carved
brackets and garlands, wings that bend away), in the same flat colours as the rest of the city.
  python tools/building.py      writes the drawing into index.html and the places of the windows into assets/css/building.css
Everything is drawn flat (s along the wall, z up, d out towards the street) and wrapped around the building's plan.
WHO WE ARE is carved into a stone panel on the tower (Cinzel, tools/fonts). The jobs are written on the balconies: each name follows the curve of its own balcony and is as big as fits.
Colours are the classes b-..., set in assets/css/city.css. Needs numpy, shapely and fonttools (with brotli)."""
import math, os, re
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box as rect
from shapely import affinity, transform
from shapely.ops import unary_union
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../'; TILT = math.radians(14); ST, CT = math.sin(TILT), math.cos(TILT); U = 100

JOBS = {'creatives': 'Creatives', 'producers': 'Best producers in the city', 'directors': 'Directors', 'photographers': 'Photographers', 'cinema': 'Cinematographers', 'content': 'Content creators',
        'styling': 'Styling team', 'art': 'Art directors', 'grooming': 'Grooming team'}
class Type:
    """Measures words in the site's own font. The spacing is .b-name's in city.css."""
    def __init__(self, spacing=-.03, weight=800, file=ROOT + 'assets/fonts/zt-nature.woff2'):
        f = TTFont(file)
        if 'fvar' in f: f = instantiateVariableFont(f, {a.axisTag: (weight if a.axisTag == 'wght' else a.defaultValue) for a in f['fvar'].axes})
        self.f, self.sp, self.em = f, spacing, f['head'].unitsPerEm; self.cap = (getattr(f['OS/2'], 'sCapHeight', 0) or 700) / self.em
    def outline(self, t, size, spacing=-.02):
        """The word as shapes, `size` metres high, its middle at 0 and its foot at 0."""
        gs, m, x, all_ = self.f.getGlyphSet(), self.f.getBestCmap(), 0, []
        for c in t:
            pen = Flat(gs); gs[m[ord(c)]].draw(pen); area = lambda q: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])); big = max(pen.out, key=lambda q: abs(area(q)), default=None)
            if big: solid = unary_union([Polygon(q).buffer(0) for q in pen.out if area(q) * area(big) > 0]); holes = unary_union([Polygon(q).buffer(0) for q in pen.out if area(q) * area(big) < 0]); all_.append(affinity.translate(solid.difference(holes), x))
            x += gs[m[ord(c)]].width + spacing * self.em
        g = unary_union(all_); a, _, b, _ = g.bounds; k = size / self.em; return affinity.scale(affinity.translate(g, -(a + b) / 2), k, k, origin=(0, 0))
    def width(self, t): m, h = self.f.getBestCmap(), self.f['hmtx']; return sum(h[m[ord(c)]][0] for c in t) / self.em + self.sp * (len(t) - 1)

class Flat(BasePen):
    """Turns a letter's curves into short straight lines."""
    def __init__(self, gs): super().__init__(gs); self.out = []
    def _moveTo(self, p): self.out.append([p])
    def _lineTo(self, p): self.out[-1].append(p)
    def _curveToOne(self, a, b, c): p = self._getCurrentPoint(); self.out[-1] += [tuple((1 - u) ** 3 * p[i] + 3 * (1 - u) ** 2 * u * a[i] + 3 * (1 - u) * u * u * b[i] + u ** 3 * c[i] for i in (0, 1)) for u in np.linspace(0, 1, 11)[1:]]

class Path:
    def __init__(self, pts):
        self.p = np.array(pts, float); seg = np.diff(self.p, axis=0); L = np.hypot(*seg.T); self.s = np.concatenate([[0], np.cumsum(L)]); self.len = self.s[-1]; self.s -= self.len / 2
        n = np.stack([seg[:, 1], -seg[:, 0]], 1) / L[:, None]; self.n = np.vstack([n[:1], (n[1:] + n[:-1]) / 2, n[-1:]]); self.n /= np.hypot(*self.n.T)[:, None]; self.curved = len(pts) > 2
    def at(self, s, d=0): return [float(np.interp(s, self.s, self.p[:, k]) + d * np.interp(s, self.s, self.n[:, k])) for k in (0, 1)]
def arc(r, a0, a1, cx=0, cy=0, n=80): return [(cx + r * math.sin(a), cy - r * math.cos(a)) for a in np.linspace(a0, a1, n)]

class House:
    def __init__(self, phone):
        self.phone, self.out, self.mark, self.names = phone, [], {}, {}
        self.build()
    # ── drawing ──
    def pr(self, path, s, d, z): x, y = path.at(s, d); return x, z * CT - y * ST
    def put(self, cls, rings, closed=True): self.out.append((cls, rings, closed))
    def shape(self, path, g, d, cls):
        for q in ([g] if g.geom_type == 'Polygon' else getattr(g, 'geoms', [])):
            if q.is_empty or q.geom_type != 'Polygon': continue
            self.put(cls, [[self.pr(path, x, d, z) for x, z in (LineString(r.coords).segmentize(.22) if path.curved else r).coords][:-1] for r in (q.exterior, *q.interiors)])
    def letters(self, path, g, z, cls):
        """Letters on the wall, following its curve."""
        ring = lambda r: [self.pr(path, x, 0, y + z) for x, y in LineString(r.coords).segmentize(.05).coords[:-1]]
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'Polygon' and q.area > 1e-5: self.put(cls, [list(LineString(ring(r)).simplify(.002).coords) for r in (q.exterior, *q.interiors)], 'fine')
    def sign(self, tower, a, wz, ph):
        """WHO WE ARE, carved into a framed stone panel. WE is on the centre line and the words beside it are equally wide and equally far away."""
        half, z0, z1, wide, rad = (3.12, wz + .38, wz + 1.44, 4.75, 3.3) if not ph else (3.95, wz + .4, wz + 1.6, 6.3, 6.0)
        for k, d, cls in ((.16, .06, 'b-lt'), (.11, .06, 'b-lo'), (.05, .03, 'b-hi'), (0, 0, 'b-st2')): self.shape(tower, rect(-half - k, z0 - k, half + k, z1 + k), d, cls)
        self.band(tower, -half, half, (0, z1 - .06), (0, z1), 'b-lo')
        size = lambda g: g.bounds[2] - g.bounds[0]; wider = lambda g, k: affinity.scale(g, k, 1, origin=(0, 0)); who, we = wider(SIGN.outline('WHO', 1, .1), .93), SIGN.outline('WE', 1, .1)
        are = min((wider(SIGN.outline('ARE', 1, .1 + i * .004), 1.09) for i in range(60)), key=lambda g: abs(size(g) - size(who)))  # as a carver would: the W a little narrower, A R E a little wider
        off = size(we) / 2 + .42 + size(who) / 2; word = unary_union([affinity.translate(who, -off), we, affinity.translate(are, off)]); k = wide / size(word); word = affinity.scale(word, k, k, origin=(0, 0))
        word = transform(word.segmentize(.04), lambda p: np.stack([rad * np.arcsin(p[:, 0] / rad), p[:, 1]], 1)); z = (z0 + z1) / 2 - SIGN.cap * k / 2 - .02  # evenly wide to the eye, though the wall turns away
        for g, dz, cls in ((word, -.032, 'b-lt'), (word, 0, 'b-cut'), (word.difference(affinity.translate(word, 0, -.034)), 0, 'b-deep')): self.letters(tower, g, z + dz, cls)
    def band(self, path, s0, s1, a, b, cls):
        """A strip along the wall between the edges a and b, each (out, up)."""
        ss = np.linspace(s0, s1, max(2, int((s1 - s0) / .22)) if path.curved else 2); self.put(cls, [[self.pr(path, s, *a) for s in ss] + [self.pr(path, s, *b) for s in ss[::-1]]])
    def strokes(self, path, lines, d, cls): self.put(cls, [[self.pr(path, x, d, z) for x, z in l] for l in lines], False)
    def dots(self, path, pts, d, cls): self.put(cls, [[self.pr(path, s, d, z), r] for s, z, r in pts], 'dots')
    # ── pieces ──
    @staticmethod
    def opening(s, w, z, h, rise): return Polygon([(s - w / 2, z), (s + w / 2, z)] + [(s + w / 2 * math.cos(t), z + h - rise + rise * math.sin(t)) for t in np.linspace(0, math.pi, 22)])
    def bracket(self, path, s, z, h=.9, w=.3, d=.5):
        self.shape(path, Polygon([(s - w / 2, z), (s + w / 2, z), (s + w / 2, z - h * .45), (s + w * .3, z - h), (s - w * .3, z - h), (s - w / 2, z - h * .45)]), d, 'b-lo'); self.shape(path, Polygon([(s - w / 2, z), (s + w * .2, z), (s + w * .2, z - h * .45), (s + w * .08, z - h), (s - w * .3, z - h), (s - w / 2, z - h * .45)]), d, 'b-hi'); self.shape(path, rect(s - w * .66, z - .1, s + w * .66, z), d, 'b-hi'); self.dots(path, [(s, z - h - .02, .11)], d, 'b-hi')
    def garland(self, path, s, z, w, drop, d=.1):
        top = [(s - w / 2 + w * t, z - drop * (1 - (2 * t - 1) ** 2)) for t in np.linspace(0, 1, 13)]; self.shape(path, Polygon(top + [(x, y - .19 * math.sin(math.pi * i / 12) - .03) for i, (x, y) in reversed(list(enumerate(top)))]), d, 'b-hi')
        self.dots(path, [(x, y - .1 * math.sin(math.pi * i / 12), .035) for i, (x, y) in enumerate(top) if 1 < i < 11], d, 'b-sh'); self.dots(path, [(s + k * w / 2, z - .02 - .15 * i, .1 - .025 * i) for k in (-1, 1) for i in range(3)], d, 'b-hi')
    def shell(self, path, s, z, r, d=.1):
        for i in range(7):
            a = math.pi * (i + .5) / 7; b = .24; self.shape(path, Polygon([(s, z), (s + r * math.cos(a - b), z + r * math.sin(a - b)), (s + r * 1.1 * math.cos(a), z + r * 1.1 * math.sin(a)), (s + r * math.cos(a + b), z + r * math.sin(a + b))]), d, 'b-hi' if i % 2 == 0 else 'b-lo')
        self.dots(path, [(s, z + .03, r * .26)], d, 'b-hi')
    def cartouche(self, path, s, z, r=.3, d=.12):
        e = lambda k: Polygon([(s + r * k * .8 * math.cos(t), z + r * k * 1.1 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)])
        self.shape(path, unary_union([LineString([(s + k * r * .5, z - r * .1), (s + k * r * 1.5, z + r * .1), (s + k * r * 2.3, z - r * .45), (s + k * r * 2.7, z - r * .3)]).buffer(r * .17) for k in (-1, 1)]), d, 'b-hi'); self.shape(path, e(1), d, 'b-hi'); self.shape(path, e(.66), d, 'b-lo'); self.dots(path, [(s, z, r * .22)], d, 'b-hi')
    def iron(self, path, z, h):
        L = path.len * .99; n = max(3, round(L / .7)); p = L / n; thin, bars = [], []
        for i in range(n + 1): x = -L / 2 + i * p; bars.append([(x, z), (x, z + h)])
        for i in range(n):
            x = -L / 2 + (i + .5) * p
            thin.append([(x + p / 2 * math.cos(t), z + h * .78 * math.sin(t)) for t in np.linspace(0, math.pi, 13)])  # a hoop, a ring in it, a bar above and below
            thin.append([(x + .1 * math.cos(t), z + h * .4 + .1 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)])
            thin += [[(x, z), (x, z + h * .4 - .1)], [(x, z + h * .4 + .1), (x, z + h * .8)]]
        self.strokes(path, thin, 0, 'b-irt'); self.strokes(path, bars, 0, 'b-ir'); e = path.len / 2
        for a, b in ((0, .06), (h * .8, h * .84), (h - .02, h + .08)): self.band(path, -e, e, (0, z + a), (0, z + b), 'b-irf')
    def balcony(self, path, s, w, z, d=.85, brackets=2, whole=False, h=.86, names=()):
        n = max(brackets, 2); m = .6 if whole else .42; xs = [x for x in np.linspace(s - w / 2 + m, s + w / 2 - m, n)]
        self.band(path, s - w / 2 + .1, s + w / 2 - .1, (0, z - .5), (0, z - .98), 'b-sd')
        for x in xs: self.bracket(path, x, z - .6, d=d * .55)
        e = Path([path.at(x, d) for x in np.linspace(s - w / 2, s + w / 2, 60)]) if whole else Path([path.at(s + w / 2 * math.copysign(abs(math.sin(t)) ** .5, math.sin(t)), d * abs(math.cos(t)) ** .45) for t in np.linspace(-math.pi / 2, math.pi / 2, 50)])
        for key, x, room in names: self.names[key] = (e, x * e.len / w, room * e.len / w, z - .3)  # written in the middle of its front, .49 high
        a = e.len / 2; self.band(e, -a, a, (-.28, z - .72), (-.02, z - .6), 'b-sh'); self.band(e, -a, a, (0, z - .6), (0, z), 'b-hi'); self.band(e, -a, a, (.03, z - .62), (.03, z - .54), 'b-lo'); self.band(e, -a, a, (.06, z - .05), (.06, z + .03), 'b-lt')
        self.iron(Path([e.at(x, -.08) for x in np.linspace(-a, a, 70)]), z + .04, h)
    def frame(self, path, s, w, z, h, key, rise, crown, shut, door=False):
        o = self.opening(s, w, z, h, rise)
        if key: self.mark[key] = ([self.pr(path, x, 0, y) for x, y in o.exterior.coords], path, s, z)
        self.shape(path, self.opening(s, w + .56, z, h + .28, rise * 1.1).difference(o), .06, 'b-hi'); self.shape(path, self.opening(s, w + .2, z, h + .1, rise * 1.03).difference(o), .06, 'b-lo'); self.shape(path, o.difference(self.opening(s, w - .2, z - .2, h + .1, rise * .97)), 0, 'b-gl')
        if door:
            self.shape(path, o, 0, 'b-gl')
            for k in (-1, 1):
                for a, b in ((.03, .3), (.33, .7)): self.shape(path, rect(s + k * w / 4 - w * .19, z + a * h, s + k * w / 4 + w * .19, z + b * h), 0, 'b-wd')
            self.strokes(path, [[(s + i * w * .03, z + h * .76), (s + i * w * .15, z + h * (.985 - .02 * i * i))] for i in range(-2, 3)], 0, 'b-bar')
        for k in (-1, 1) if shut else ():
            x = s + k * (w / 2 + .28 + shut / 2); hh = h - rise - .05; self.shape(path, rect(x - shut / 2, z + .05, x + shut / 2, z + hh), .05, 'b-wd'); self.strokes(path, [[(x - shut * .32, zz), (x + shut * .32, zz)] for zz in np.arange(z + .2, z + hh - .1, .17)], .05, 'b-slat')
        t = z + h + .12; self.shape(path, Polygon([(s - .16, t - .28), (s + .16, t - .28), (s + .25, t + .26), (s - .25, t + .26)]), .1, 'b-lt')
        if crown == 'shell': self.shell(path, s, t + .16, .42)
        else: self.cartouche(path, s, t + .3)
    def wall(self, path, a, z0, z1, holes, cls): self.shape(path, rect(-a, z0, a, z1).difference(unary_union(holes)), 0, cls)
    def pilaster(self, path, s, z0, z1, w=.36):
        self.shape(path, rect(s - w / 2, z0, s + w / 2, z1), .1, 'b-hi'); self.shape(path, rect(s - w * .2, z0 + .5, s + w * .2, z1 - .85), .1, 'b-st'); self.shape(path, rect(s - w * .72, z0, s + w * .72, z0 + .26), .1, 'b-lt'); self.shape(path, rect(s - w * .75, z1 - .2, s + w * .75, z1), .1, 'b-lt'); self.dots(path, [(s + k * w * .42, z1 - .32, .11) for k in (-1, 1)], .1, 'b-hi'); self.dots(path, [(s, z1 - .5 - .15 * i, .07 - .015 * i) for i in range(3)], .1, 'b-lo')
    def cornice(self, path, a, z, k=1.0, teeth=True, a0=None):
        b = -a if a0 is None else a0; self.band(path, b, a, (0, z - 1.25 * k), (0, z - .95 * k), 'b-sd'); self.band(path, b, a, (.12, z - 1.0 * k), (.12, z - .82 * k), 'b-hi'); self.band(path, b, a, (.12, z - .82 * k), (.7 * k, z - .3 * k), 'b-sh')
        if teeth:
            n = int((a - b) / .34)
            for i in range(n): x = b + (i + .5) * (a - b) / n; self.shape(path, rect(x - .09, z - .62 * k, x + .09, z - .4 * k), .4 * k, 'b-hi')
        self.band(path, b, a, (.7 * k, z - .3 * k), (.7 * k, z - .06 * k), 'b-hi'); self.band(path, b, a, (.8 * k, z - .06 * k), (.8 * k, z + .08 * k), 'b-lt')
    def balustrade(self, path, a, z, posts, h=.95):
        self.band(path, -a, a, (0, z), (0, z + h), 'b-sh'); n = int(2 * a / .36)
        for i in range(n):
            s = -a + (i + .5) * 2 * a / n; self.shape(path, Polygon([(s + k * w, z + y * h) for k, ys in ((1, 1), (-1, -1)) for w, y in ((.06, .12), (.1, .32), (.045, .62), (.09, .82))[::ys]]), 0, 'b-hi')
        self.band(path, -a, a, (0, z), (0, z + .13), 'b-hi'); self.band(path, -a, a, (.08, z + h - .15), (.08, z + h + .05), 'b-lt')
        for q in posts: self.shape(path, rect(q - .28, z, q + .28, z + h + .08), .1, 'b-hi'); self.shape(path, rect(q - .16, z + .22, q + .16, z + h - .18), .1, 'b-st')
    def discs(self, x, y, prof, cls, clip=None):
        g = [Polygon([(x + r * math.cos(t), z * CT - y * ST + r * ST * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 48, endpoint=False)]) for r, z in prof]; g = unary_union([unary_union([a, b]).convex_hull for a, b in zip(g, g[1:])])
        if clip: g = g.intersection(clip(g))
        self.put(cls, [list(q.exterior.coords)[:-1] for q in ([g] if g.geom_type == 'Polygon' else g.geoms)]); return g
    def dome(self, x, y, z, r):
        ring = Path(arc(r, -1.5, 1.5, x, y)); a = r * 1.5; side = lambda g: rect(x + (g.bounds[2] - x) * .5, -99, 99, 99)
        q = r * .93; prof = [(q * math.cos(t) ** .82, z + 3.5 + 2.35 * math.sin(t)) for t in np.linspace(0, 1.12, 14)]; r2, z2 = prof[-1]; up = Path(arc(r2, -1.5, 1.5, x, y)); D = self.discs
        # seen from below, the lower parts stand in front of the higher ones: so from the top down. First the pinecone
        base = (z2 + 1.5) * CT - y * ST; half = [(x + .5 * math.sin(math.pi * (.2 + .8 * t)) ** .8 * (1 - .25 * t), base + 1.6 * t) for t in np.linspace(0, 1, 14)]; cone = Polygon(half + [(2 * x - a_, b_) for a_, b_ in half[::-1]]); self.put('b-hi', [list(cone.exterior.coords)[:-1]]); self.top = base + 1.62
        net = unary_union([LineString([(x - k * .6, base - .3 + i * .27), (x + k * .6, base + .2 + i * .27)]) for i in range(7) for k in (-1, 1)]).intersection(cone.buffer(-.03)); self.put('b-slat2', [list(l.coords) for l in net.geoms], False)
        D(x, y, [(r2 * .6, z2 + 1.34), (r2 * .54, z2 + 1.46)], 'b-hi'); D(x, y, [(r2 * .8, z2 + .98), (r2 * .45, z2 + 1.3)], 'b-lo'); D(x, y, [(r2 * 1.04, z2 + .82), (r2 * 1.04, z2 + .94)], 'b-lt')
        D(x, y, [(r2 * .92, z2), (r2 * .86, z2 + .8)], 'b-st'); D(x, y, [(r2 * .92, z2), (r2 * .86, z2 + .8)], 'b-sd', side)
        for t in (-.95, .95, 0): self.shell(up, t * r2, z2 + .3, .34, 0)
        D(x, y, [(r2 + .3, z2 - .12), (r2 + .32, z2 + .06)], 'b-hi'); self.discs(x, y, prof, 'b-st'); self.discs(x, y, prof, 'b-sd', side)
        for t in (-1.31, -.79, -.26, .26, .79, 1.31):
            f = lambda o: [(x + rr * math.sin(t + o / max(rr, .8)), zz * CT - (y - rr * math.cos(t + o / max(rr, .8))) * ST) for rr, zz in prof]; self.put('b-hi', [f(-.08) + f(.08)[::-1]])
        self.discs(x, y, [(r, z), (r, z + 3.1)], 'b-st'); self.discs(x, y, [(r, z), (r, z + 3.1)], 'b-sd', side); self.cornice(ring, a, z + 3.45, .6, False)
        for t in (-.52, .52, -1.36, 1.36): self.pilaster(ring, t * r, z + .5, z + 2.75, .34)
        for t in (-1, 1, 0):
            s, k = t * 1.0 * r, .64 if t == 0 else .5; c = Point(s, z + 1.85); self.garland(ring, s, z + 1.5, k * 3, .5, .1); self.shape(ring, c.buffer(k + .3), .1, 'b-hi'); self.shape(ring, c.buffer(k + .08), .1, 'b-lo'); self.shape(ring, c.buffer(k), .1, 'b-gl'); self.shell(ring, s, z + 1.85 + k + .2, .34, .12)
            if t == 0: self.mark['crest'] = ([self.pr(ring, s_, .1, z_) for s_, z_ in c.buffer(k).exterior.coords], ring, 0, z)
    def ground(self, path, a, G, hole, cls):
        rows = []; z = 1.0; i = 0
        while z < G - .75:
            rows.append([(-a, z), (a, z)]); x = -a + (.5 if i % 2 else 1.1)
            while x < a: rows.append([(x, z), (x, min(z + .55, G - .75))]); x += 1.2
            z += .55; i += 1
        g = unary_union([LineString(l) for l in rows]).intersection(rect(-a, 0, a, G)).difference(hole.buffer(.3)); self.strokes(path, [list(l.segmentize(.3).coords if path.curved else l.coords) for l in g.geoms], 0, 'b-joint'); self.band(path, -a, a, (0, G - .74), (0, G - .5), 'b-hi')
    # ── the building ──
    def build(self):
        ph = self.phone; op = self.opening
        if not ph:
            r = 3.3; tower = Path(arc(r, -1.36, 1.36)); a0, bend, L = math.radians(71), math.radians(22), 4.65; jx, jy = r * math.sin(a0), -r * math.cos(a0); ln = lambda k: [(k * jx, jy), (k * (jx + L * math.cos(bend)), jy + L * math.sin(bend))]
            wings = ((Path(ln(-1)[::-1]), 0, .1), (Path(ln(1)), 2, -.1)); FH, G, WH, a = 5.35, 4.5, 3.9, r * 1.36; floors = [('creatives', 'producers', 'directors'), ('photographers', 'cinema', 'content'), ('styling', 'art', 'grooming')]; self.w = 15.9
        else:
            r = 6.0; a = r * .765; tower = Path(arc(r, -.765, .765)); wings = (); FH, G, WH = 5.35, 4.6, 4.0; floors = [('producers',), ('creatives', 'directors'), ('photographers', 'cinema'), ('content', 'styling'), ('art', 'grooming')]; self.w = 10.1
        top = G + FH * len(floors); zs = [G + FH * (len(floors) - 1 - i) for i in range(len(floors))]; wz = top + .1
        for p, col, o in wings:  # the wings bend away on both sides
            h = L / 2; door = op(0, 2.7, .5, 3.0, .5); self.wall(p, h, 0, top + .3, [op(o, 3.3, z + .02, WH, .53) for z in zs] + [door], 'b-st2'); self.ground(p, h, G, door, 'b-st2'); self.band(p, -h, h, (.2, 0), (.2, .5), 'b-hi'); self.frame(p, 0, 2.7, .5, 3.0, None, .5, 'cartouche', 0, True)
            zz = top + .8; hump = lambda k, e=0: Polygon([(-1.75 * k, zz - e), (1.75 * k, zz - e)] + [(1.75 * k * math.cos(t), zz + .3 + 1.3 * k * math.sin(t)) for t in np.linspace(0, math.pi, 26)])
            for s0, s1 in ((-h, -1.7), (1.7, h)): self.shape(p, rect(s0, zz - .2, s1, zz + 1.0), 0, 'b-st2'); self.band(p, s0, s1, (.12, zz + .92), (.12, zz + 1.12), 'b-lt')
            self.shape(p, hump(1.1), .05, 'b-lt'); self.shape(p, hump(1), .05, 'b-lo'); self.shape(p, hump(.9), 0, 'b-st2'); self.garland(p, 0, zz + .85, 2.2, .35, 0); self.cartouche(p, 0, zz + .85, .4, 0); self.cornice(p, h, top + .75, .95)
            for i, z in enumerate(zs):
                self.pilaster(p, (h - .24) * (1 if col else -1), z + .1, z + FH - .85); self.frame(p, o, 3.3, z + .02, WH, floors[i][col], .53, 'cartouche', .42)
            for i, z in reversed(list(enumerate(zs))): self.balcony(p, o, 4.0, z, names=[(floors[i][col], 0, 3.6) if i else (floors[i][col], .12 if col else -.12, 2.8)])  # the big balcony in the middle covers a corner of the top ones
        gw = 3.2; arch = op(0, gw, .5, 3.1, .6)  # the tower and its front door
        def cells(names): return [(0, 3.4 if not ph else 6.2, names[1] if not ph else names[0], .54 if not ph else 1.0)] if not ph or len(names) == 1 else [((-1, 1)[j] * 2.13, 3.35, k, .54) for j, k in enumerate(names)]
        holes = [op(s, w, z + .02, WH, rise) for names, z in zip(floors, zs) for s, w, _, rise in cells(names)] + [arch]
        self.wall(tower, a, 0, wz + 3.0, holes, 'b-st'); self.shape(tower, rect(a * .56, 0, a, wz + 3.0).difference(unary_union([h.buffer(.3) for h in holes])), 0, 'b-sd'); self.ground(tower, a, G, arch, 'b-st'); self.band(tower, -a, a, (.25, 0), (.25, .5), 'b-hi'); self.frame(tower, 0, gw, .5, 3.1, None, .6, 'cartouche', 0, True)
        for i, (names, z) in enumerate(zip(floors, zs)):
            for x in ((-2.86, 2.86) if not ph else (-a + .22, a - .22) + ((0,) if len(names) == 2 else ())): self.pilaster(tower, x, z + .1, z + FH - .85, .34 if x else .28)
            for s, w, k, rise in cells(names): self.frame(tower, s, w, z + .02, WH, k, rise, 'shell' if (i == 0 and not ph) or w > 5 else 'cartouche', .42 if not ph or w > 5 else 0)
        for i, (names, z) in reversed(list(enumerate(zip(floors, zs)))):
            if (i == 0) or (ph and len(names) == 1): self.balcony(tower, 0, 2 * a - (.35 if not ph else .1), z, .95, 6 if not ph else 5, True, names=[(k, s, 3.6 if len(names) == 2 else 6) for s, _, k, _ in cells(names)])
            else:
                for s, w, k, _ in cells(names): self.balcony(tower, s, w + .72, z, names=[(k, 0, w - (.1 if not ph else -.2))])
        fr = 2.3; self.band(tower, -a, a, (.15, wz - .3), (.15, wz), 'b-lt'); self.band(tower, -a, a, (0, wz - .55), (0, wz - .3), 'b-sd'); self.sign(tower, a, wz, ph)
        for x in ((-3.5, 3.5) if not ph else (-a + .3, a - .3)): self.bracket(tower, x, wz + fr - .1, 1.9, .4, .1)
        z = wz + 3.2; crown = len(self.out); self.cornice(tower, a, z, 1.1); self.balustrade(tower, a, z + .1, (-3.4, -1.75, 0, 1.75, 3.4) if not ph else (-a + .3, -2.2, 0, 2.2, a - .3))
        house, self.out = self.out, []; self.dome(0, .1 if not ph else -r + 3.6, z + .1, 2.75); self.out = house[:crown] + self.out + house[crown:]  # the dome stands behind the tower's cornice
        self.hi, self.lo = self.top + .12, self.pr(tower, 0, .25, 0)[1] + .02; self.h = self.hi - self.lo
    # ── files ──
    def xy(self, p): return f'{(p[0] + self.w / 2) * U:.1f} {(self.hi - p[1]) * U:.1f}'
    def trace(self, pts, closed):
        g = LineString(list(pts) + ([pts[0]] if closed else [])).simplify(.006); q = [(round((x + self.w / 2) * U), round((self.hi - y) * U)) for x, y in g.coords]; d = f'M{q[0][0]} {q[0][1]}'; op = ''
        for (a, b), (e, f) in zip(q, q[1:-1] if closed else q[1:]):
            if (a, b) != (e, f): d += ('l' if op != 'l' else '' if e < a else ' ') + f'{e - a}' + ('' if f < b else ' ') + f'{f - b}'; op = 'l'
        return d + ('z' if closed else '')
    def svg(self, name):
        o = []; last = None; buf = ''
        for cls, rings, kind in self.out:
            if kind == 'dots': d = ''.join(f'M{round((p[0] + self.w / 2 - r) * U)} {round((self.hi - p[1]) * U)}a{round(r * U)} {round(r * U)} 0 1 0 {2 * round(r * U)} 0a{round(r * U)} {round(r * U)} 0 1 0 -{2 * round(r * U)} 0' for p, r in rings)
            elif kind == 'fine': d = ''.join(f'M{"L".join(self.xy(p) for p in r)}z' for r in rings)
            else: d = ''.join(self.trace(r, kind) for r in rings)
            if cls == last and cls in ('b-irt', 'b-ir', 'b-slat', 'b-joint'): buf += d; continue
            if last: o.append(f'<path class="{last}" d="{buf}"/>')
            last, buf = cls, d
        o.append(f'<path class="{last}" d="{buf}"/>'); W, H = self.w * U, self.h * U
        for key, (e, x, room, z) in self.names.items():
            t = JOBS[key]; pts = np.array([self.pr(e, s, 0, z) for s in np.linspace(x - room / 2, x + room / 2, 40)]); long = np.hypot(*np.diff(pts, axis=0).T).sum() * U
            fit = min(35.5, long * .83 / TYPE.width(t)); base = pts - [0, TYPE.cap * fit / 2 / U]  # the middle of the capitals on the middle of the balcony
            o.append(f'<path id="{name}-{key}" fill="none" d="M{"L".join(self.xy(p) for p in base)}"/><text class="b-name" font-size="{fit:.1f}"><textPath href="#{name}-{key}" startOffset="50%" text-anchor="middle">{t}</textPath></text>'); print(name, key, round(fit, 1))
        return f'<svg class="bd-face bd-face--{name}" viewBox="0 0 {W:.0f} {H:.0f}" aria-hidden="true">{"".join(o)}</svg>'
    def css(self):
        out = [f'.bd{{--ratio:{self.w / self.h:.5f}}}']; X = lambda p: ((p[0] / self.w + .5) * 100, (self.hi - p[1]) / self.h * 100)
        for key, (pts, path, s, z) in self.mark.items():
            b = np.array([X(p) for p in pts]); (x0, y0), (x1, y1) = b.min(0), b.max(0)
            if key == 'crest': out.append(f'.bd-crest{{left:{(x0 + x1) / 2:.2f}%;top:{(y0 + y1) / 2:.2f}%;width:{(x1 - x0) * .78:.2f}%}}'); continue
            x, y, w, h = x0 - .4, y0 - .2, x1 - x0 + .8, y1 - y0 + .4; out.append(f'.bw--{key}{{left:{x:.2f}%;top:{y:.2f}%;width:{w:.2f}%;height:{h:.2f}%}}')
        return out

if __name__ == '__main__':
    TYPE, SIGN = Type(), Type(weight=900, file=ROOT + 'tools/fonts/cinzel.ttf')
    big, small = House(False), House(True)
    open(ROOT + 'assets/css/building.css', 'w').write('/* Made by tools/building.py: where the windows of the Who We Are building are. Its colours are in city.css. */\n' + '\n'.join(big.css()) + '\n@media (max-width:767px){\n' + '\n'.join('  ' + l for l in small.css()) + '\n}\n')
    f = ROOT + 'index.html'; h = open(f).read(); a, b = '<!--building-->', '<!--/building-->'; art = big.svg('wide') + small.svg('tall')
    i, j = h.index(a), h.index(b); open(f, 'w').write(h[:i] + a + art + h[j:]); print('drawing', len(art) // 1024, 'KB')
