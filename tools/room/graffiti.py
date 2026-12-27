"""Paints the CityBoys graffiti (tex/graffiti.png, see-through) for the graffiti room: every letter is a stroke of a
fat chisel nib, then outline, block shadow, fade, shines, drips and the small tags around it."""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from shapely.geometry import Polygon, MultiPoint, Point, LineString
from shapely.ops import unary_union
from shapely import affinity
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex/graffiti.png')
W, H, SS = 1800, 1250, 2
rnd = random.Random(11); np.random.seed(11)

def curve(pts, n=14):
    P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        for i in range(n): t = i / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]
def nib(x, y, w, h, a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return [(x + c * u * w / 2 - s * v * h / 2, y + s * u * w / 2 + c * v * h / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
def stroke(pts, w=30, h=21, a=-28, grow=None, straight=False):
    """drag the nib along the path; grow = size along the way"""
    c = [np.array(p, float) for p in pts] if straight else curve(pts); g = grow or [1, 1]; q = [nib(*p, *(k * float(np.interp(i / (len(c) - 1), np.linspace(0, 1, len(g)), g)) for k in (w, h)), a) for i, p in enumerate(c)]
    return unary_union([MultiPoint(u + v).convex_hull for u, v in zip(q, q[1:])])
def round_(g, r=2.4): return g.buffer(-r).buffer(2 * r).buffer(-r)

L = {
 'C': [stroke([(84, 24), (66, 6), (36, 6), (13, 32), (8, 64), (26, 92), (58, 94), (92, 74)], 33, 23, -30, [1.12, .95, 1, 1.1, 1.15, 1.05, .95, .7])],
 'i': [stroke([(8, 34), (5, 62), (8, 97)], 34, 22, -20, [1.05, .98, 1.12])],
 't': [stroke([(-34, 26), (0, 14), (46, 8)], 26, 24, -52, [1.15, .95, 1.2]), stroke([(12, 4), (6, 50), (10, 100)], 33, 22, -18, [.9, 1, 1.18])],
 'y': [stroke([(-2, 12), (4, 40), (26, 54), (44, 46)], 31, 21, -24, [1.12, 1, .95, .8]), stroke([(62, 0), (52, 46), (34, 92), (2, 118), (-42, 122)], 32, 22, -26, [1.18, 1, 1, .95, .55])],
 'B': [stroke([(8, 2), (4, 50), (6, 100)], 33, 23, -16, [1.1, 1, 1.12]), stroke([(-6, 12), (34, 0), (60, 16), (46, 40), (14, 50)], 29, 22, -28, [1.05, 1, 1.05, 1, .8]), stroke([(16, 50), (56, 50), (72, 74), (50, 98), (-8, 100)], 31, 23, -28, [.8, 1, 1.12, 1.05, 1])],
 'o': [stroke([(38, 10), (12, 28), (8, 66), (32, 92), (60, 76), (66, 38), (40, 10), (22, 16)], 31, 22, -28, [1, 1.05, 1.12, 1.05, 1, 1.05, 1, .9])],
 's': [stroke([(80, 22), (56, 2), (24, 10), (20, 36), (50, 50), (72, 68), (58, 96), (20, 100), (-16, 84)], 31, 22, -28, [1.15, .95, 1, 1.02, 1.1, 1.05, 1, .95, .7])],
}
halo = lambda x, y, rx, ry, a: affinity.rotate(affinity.scale(Point(x, y).buffer(1, 48), rx, ry), a, origin=(x, y))
def put(name, x, y, s, rot=0, sk=0):
    g = round_(unary_union(L[name])); g = affinity.skew(g, sk, 0, origin=(0, 100)); g = affinity.rotate(g, rot, origin=(35, 50)); return affinity.translate(affinity.scale(g, s, s, origin=(0, 0)), x, y)
City = [put('C', 210, 90, 4.6, -7), put('i', 716, 150, 3.8, 3), put('t', 950, 74, 4.35, -5), put('y', 1215, 84, 4.1, 5)]
Boys = [put('B', 330, 610, 4.55, -5), put('o', 705, 640, 3.95, 4), put('y', 1070, 610, 3.95, -4), put('s', 1405, 590, 4.2, 5)]
dot = halo(748, 70, 104, 50, -16).difference(halo(752, 68, 50, 15, -16))
swash = round_(stroke([(1130, 1120), (900, 1150), (620, 1130), (430, 1168)], 92, 44, -30, [.35, 1, .9, .3]), 6)
swash = unary_union([swash, round_(Polygon([(470, 1098), (300, 1180), (490, 1236), (456, 1168)]), 6)])

# fit the whole piece on the wall
fit = lambda g: affinity.translate(affinity.scale(g, .8, .8, origin=(900, 620)), 6, 28)
City, Boys, dot, swash = [fit(g) for g in City], [fit(g) for g in Boys], fit(dot), fit(swash)

def px(g, col=255, mode='L'):
    im = Image.new(mode, (W * SS, H * SS), 0); d = ImageDraw.Draw(im)
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.is_empty or p.geom_type != 'Polygon': continue
        d.polygon([(x * SS, y * SS) for x, y in p.exterior.coords], fill=col); [d.polygon([(x * SS, y * SS) for x, y in r.coords], fill=0) for r in p.interiors]
    return im
canvas = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
def paint(mask, col, alpha=1.0, soft=0, streak=.0):
    global canvas
    m = mask.filter(ImageFilter.GaussianBlur(soft * SS)) if soft else mask
    a = np.asarray(m, np.float32) / 255 * alpha
    c = np.zeros((*a.shape, 3), np.float32) + np.array(col, np.float32) if not isinstance(col, np.ndarray) else col.astype(np.float32)
    if streak: n = np.asarray(Image.fromarray((np.random.rand(H // 5, W // 34) * 255).astype(np.uint8)).resize(a.shape[::-1], Image.BICUBIC), np.float32) / 255 - .5; c = c * (1 + n[..., None] * streak)
    canvas.alpha_composite(Image.fromarray(np.dstack([c.clip(0, 255), a[..., None] * 255]).astype(np.uint8), 'RGBA'))
def fade(top, bottom, y0, y1):  # two cans, one into the other, with a sprayed edge
    y = np.arange(H * SS, dtype=np.float32)[:, None] / SS + (np.asarray(Image.fromarray((np.random.rand(26, 40) * 255).astype(np.uint8)).resize((W * SS, H * SS), Image.BICUBIC), np.float32) / 255 - .5) * 90
    t = np.clip((y - y0) / (y1 - y0), 0, 1); t = (t * t * (3 - 2 * t))[..., None]; return np.array(top, np.float32) * (1 - t) + np.array(bottom, np.float32) * t
def line(pts, w, col, alpha=.9, haze=.35, closed=False, straight=False):  # a thin tag, sprayed
    c = [np.array(p, float) for p in pts] if straight else curve(pts, 18); g = unary_union([LineString([tuple(a), tuple(b)]).buffer(w / 2 * (1 - .35 * abs(2 * i / len(c) - 1) ** 3)) for i, (a, b) in enumerate(zip(c, c[1:]))]); m = px(g); paint(m, col, haze, w * .9); paint(m, col, alpha, .9)

INK, BURNT, ORANGE, GOLD, CREAM = (10, 10, 10), (114, 34, 12), (255, 84, 17), (255, 189, 16), (242, 238, 230)
TEAL, PINK = (138, 133, 126), (255, 84, 17)  # Smoke and Street Orange: only the brand's colours
# 1 ── older tags on the wall behind
line([(150, 238), (112, 214), (72, 244), (64, 300), (98, 336), (150, 312)], 13, PINK, .8); line([(182, 334), (180, 214)], 13, PINK, .8, straight=True); line([(180, 216), (228, 226), (222, 264), (184, 272)], 13, PINK, .8); line([(184, 272), (240, 284), (232, 328), (180, 334)], 13, PINK, .8)
line([(1560, 170), (1600, 90), (1640, 165), (1690, 80), (1715, 170), (1770, 95), (1772, 220), (1570, 225), (1560, 170)], 12, CREAM, .85, straight=True)
line([(60, 720), (130, 640), (215, 700)], 12, TEAL, .8); line([(80, 800), (150, 700), (190, 800), (230, 690), (260, 800)], 12, TEAL, .8); line([(60, 850), (180, 835), (290, 850)], 8, TEAL, .8)
[line([(1660 + 34 * math.cos(a), 1050 + 34 * math.sin(a)), (1660 + 80 * math.cos(a), 1050 + 80 * math.sin(a))], 12, GOLD, .85, straight=True) for a in [k * math.tau / 8 for k in range(8)]]
line([(1470, 1190), (1570, 1160), (1690, 1178), (1770, 1150)], 9, CREAM, .75); line([(60, 1080), (110, 1010), (160, 1080), (60, 1035), (165, 1035), (60, 1080)], 10, CREAM, .8, straight=True)
# 2 ── the piece
def word(letters, extra, top, bottom, y0, y1, depth):
    allg = unary_union(letters + extra); body = allg.buffer(21, join_style=2, mitre_limit=2.2)
    shadow = unary_union([affinity.translate(body, -depth * k / 14, depth * .82 * k / 14) for k in range(15)])
    paint(px(shadow), BURNT, .22, 24); paint(px(shadow), BURNT, 1, .8, .22); paint(px(body), INK, 1, .7, .3)
    for g in extra + letters:
        paint(px(g.buffer(14, join_style=2, mitre_limit=2)), INK, 1, .7); m = px(g); paint(m, fade(top, bottom, y0, y1), 1, .7, .08)
        # a darker sprayed belly, and shines where the light would hit
        low = ImageChops.multiply(m, ImageChops.invert(px(affinity.translate(g, 9, -17)))); paint(ImageChops.multiply(m, low.filter(ImageFilter.GaussianBlur(9 * SS))), tuple(int(v * .72) for v in bottom), .75)
        x0, y0_, x1, y1_ = g.bounds; edge = g.buffer(-13); inner = edge.difference(affinity.translate(g.buffer(-13), 6.5, 8.5)); lit = inner.intersection(affinity.translate(affinity.scale(Polygon([(0, 0), (1, 0), (1, 1), (0, 1)]), x1 - x0, (y1_ - y0_) * .42, origin=(0, 0)), x0, y0_)).buffer(1.6)
        paint(px(lit), CREAM, .95, .6)
        big = max(edge.geoms, key=lambda q: q.area) if hasattr(edge, 'geoms') else edge
        if g not in extra: cx, cy = x0 + (x1 - x0) * .3, y0_ + (y1_ - y0_) * .73; s = halo(cx, cy, 13, 21, 18); paint(px(s.intersection(g.buffer(-8))), CREAM, .9, .6)
word(City, [dot], (255, 206, 40), (255, 112, 20), 210, 520, 50)
word(Boys, [swash], (255, 122, 40), (232, 48, 14), 660, 1010, 50)
# 3 ── drips and spray dust
allp = unary_union(City + Boys + [swash]).buffer(24)
inner = unary_union(City + Boys + [swash])
for x, l, col, src in [(392, 92, INK, allp), (470, 60, INK, allp), (618, 118, INK, allp), (900, 74, INK, allp), (1105, 96, INK, allp), (1290, 58, INK, allp), (1400, 128, INK, allp)]:
    hit = LineString([(x, 0), (x, H)]).intersection(src)
    if hit.is_empty: continue
    y = hit.bounds[3] - 12; g = unary_union([LineString([(x, y), (x + rnd.uniform(-1, 2), y + l)]).buffer(3.6), Point(x + 1, y + l).buffer(6)]); paint(px(g), col, .95, .7)
for g, dx, l in ((City[0], .55, 60), (City[2], .6, 48), (Boys[0], .35, 70), (Boys[3], .5, 66)):  # wet paint inside the letters
    x = g.bounds[0] + (g.bounds[2] - g.bounds[0]) * dx; ys = LineString([(x, 0), (x, H)]).intersection(g).bounds; y = ys[1] + (ys[3] - ys[1]) * .55; paint(ImageChops.multiply(px(unary_union([LineString([(x, y), (x, y + l)]).buffer(2.6), Point(x, y + l).buffer(4.4)])), px(g)), (190, 34, 12), .55, 1)
d = Image.new('L', (W * SS, H * SS), 0); dd = ImageDraw.Draw(d); bx = allp.bounds
for _ in range(700): a = rnd.random() * math.tau; r = rnd.gauss(0, 1); x, y = W / 2 + math.cos(a) * (560 + abs(r) * 190), H / 2 + math.sin(a) * (400 + abs(r) * 130); s = rnd.random() ** 4 * 3.4 + .6; dd.ellipse([(x - s) * SS, (y - s) * SS, (x + s) * SS, (y + s) * SS], fill=rnd.randint(90, 220))
paint(d, (240, 96, 30), .8)
canvas.resize((W, H), Image.LANCZOS).save(OUT)
bg = Image.new('RGBA', (W, H), (122, 116, 108, 255)); bg.alpha_composite(Image.open(OUT)); bg.convert('RGB').save('/tmp/claude-0/s/615932905878/scratchpad/graf.png')
