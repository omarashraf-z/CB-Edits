"""The ten rooms of Who We Are, in Blender, with the same furniture kit as the Gigs room (room.py).
  python rooms.py <out folder> [height] [samples] [names,with,commas]"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(HERE + '/room.py').read()
exec(src[:src.index('# ───────────────────────── the room itself')])          # materials and shapes
for name in ('floor', 'cabinet', 'softbox'): exec(re.search(rf'^def {name}\(.*?(?=^\S)', src, re.S | re.M).group(0))  # a few pieces from further down
SPA = 12; H3 = 2.62; D = 2.6; IN = .88  # IN: pulls things in from the side walls
FLOOR = floor(); WALLS = {}
def shade(name, c): return mat('wall ' + name, c, .93, var=.1, vscale=1.8, bump=.14, bscale=9)
def place(x=0, y=0, z=0, rot=0):
    global frame
    frame = Matrix.Translation((ORIGIN, 0, 0)) @ Matrix.Translation((x * IN, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
def shell(w, wall, back=None):
    w = H3 * (200 if w < 3 else 320) / 240; place(); t = .1
    box(0, D / 2 - .1, -t, w + .4, D + .5, t, FLOOR, 0); box(0, D / 2 - .1, H3, w + .4, D + .5, t, mat('ceil', (.3, .28, .25), .95), 0)
    for s in (-1, 1): box(s * (w / 2 + t / 2), D / 2 - .1, 0, t, D + .5, H3, wall, 0); box(s * (w / 2 - .012), D / 2, 0, .024, D, .13, WAL, .004)
    box(0, D + t / 2, 0, w + .4, t, H3, back or wall, 0); box(0, D - .012, 0, w, .024, .13, WAL, .004)
    l = bpy.data.lights.new('front', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = w * .9, 1.2; l.energy = 17 * w; l.color = (1, .92, .82); o = bpy.data.objects.new('front', l); COL.objects.link(o); o.matrix_world = Matrix.Translation((ORIGIN, -.25, H3 - .25)) @ Matrix.Rotation(math.radians(48), 4, 'X'); o.visible_camera = False; o.visible_glossy = False
def sheet(prof, w, m):  # a strip of paper or cloth: profile in y, z pulled sideways
    bm = bmesh.new(); rows = [[bm.verts.new((s * w / 2, y, z)) for s in (-1, 1)] for y, z in prof]; [bm.faces.new((a[0], a[1], b[1], b[0])) for a, b in zip(rows, rows[1:])]; return from_bm(bm, m, True)
def stand(h, m=None, r=.3):
    for a in (90, 210, 330): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); tube([(0, 0, .42), (r * c, r * s, .012)], .01, m or BLK, smooth=False)
    cyl(0, 0, .2, .013, h - .2, m or BLK)
def tripod(h, m=None):
    for a in (30, 150, 270): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); tube([(.04 * c, .04 * s, h), (.2 * c, .2 * s, h * .5)], .018, m or OAK, smooth=False); tube([(.19 * c, .19 * s, h * .54), (.36 * c, .36 * s, .015)], .012, m or OAK, smooth=False); ball(.36 * c, .36 * s, .015, .018, RUB)
    cyl(0, 0, h - .02, .06, .05, BLK)
def photo_camera(z): box(0, 0, z, .17, .09, .115, PLB, .016); box(0, 0, z + .11, .07, .07, .05, PLB, .012); cyl(0, -.045, z + .055, .046, .12, PLB, rx=90); cyl(0, -.166, z + .055, .04, .004, LENS, rx=90); torus(0, -.12, z + .055, .046, .004, CHR, rx=90)
def cinema_camera(z):
    box(0, .02, z, .15, .32, .17, PLB, .012); box(0, .24, z + .02, .1, .12, .13, PLB, .01); cyl(0, -.14, z + .085, .052, .16, PLB, rx=90); cyl(0, -.2, z + .085, .06, .03, CHR, rx=90); cyl(0, -.3, z + .085, .056, .012, LENS, rx=90); box(0, -.36, z + .005, .2, .07, .16, PLB, .008); box(0, -.4, z + .16, .2, .1, .008, PLB, .002, rx=-18); cyl(-.015, .12, z + .27, .11, .035, PLB, ry=90); cyl(-.015, -.07, z + .27, .11, .035, PLB, ry=90); box(.12, .03, z + .15, .13, .02, .09, PLB, .006, rz=14); box(-.0805, .0, z + .05, .006, .06, .03, ORA, .002)
def directors_chair():
    for x in (-.28, .28):
        box(x, -.02, .0, .035, .46, .03, WAL, .006); box(x, -.02, .62, .05, .46, .028, WAL, .01); box(x, .18, .62, .03, .03, .38, WAZ, .005); box(x, -.02, .4, .03, .42, .03, WAL, .005)
        for y in (-.2, .17): box(x, y, .4, .03, .03, .23, WAZ, .005)
    for y in (-.19, .15): tube([(-.28, y, .03), (.28, y, .41)], .014, WAL, smooth=False); tube([(.28, y + .025, .03), (-.28, y + .025, .41)], .014, WAL, smooth=False)
    soft(0, -.02, .4, .54, .42, .035, ORA, 9); soft(0, .185, .76, .6, .022, .2, ORA, 9)
def screen(z, w=.66, h=.4, tex='edit.png'): box(0, .08, z, .22, .16, .012, BLK, .004); box(0, .1, z, .04, .02, .16, BLK, .004); box(0, .06, z + .1, w, .028, h, PLB, .008); plane(0, .0445, z + .1 + h / 2, w - .025, h - .03, mat('scr' + tex, emit=1.5, tex=tex)); lamp(0, -.1, z + .3, 1.6, .15, (1, .88, .76))
def desk_lamp(z, s=1): cyl(0, 0, z, .075, .018, BRA); tube([(0, 0, z + .01), (s * .02, .02, z + .21), (-s * .02, -.04, z + .33), (-s * .12, -.12, z + .35)], .006, BRA); lathe(-s * .13, -.13, z + .26, [(.085, 0), (.075, .04), (.03, .085), (.012, .1), (0, .1)], BRA); ball(-s * .13, -.13, z + .28, .026, GLO); lamp(-s * .13, -.13, z + .23, 7, .03)
def table(w, d=.62, h=.74): 
    box(0, 0, h - .04, w, d, .04, WAL, .012); box(0, 0, h - .13, w - .1, d - .08, .09, WAL, .008); [leg(x * (w / 2 - .07), y * (d / 2 - .06), h - .1, .034) for x in (-1, 1) for y in (-1, 1)]
def shelf(w, z, n=0, seed=1): box(0, D - .14, z, w, .24, .03, WAL, .005); n and books(-w / 2 + .05, -w / 2 + .05 + n, D - .15, z + .03, .28, seed, .18)
def ring_light(z, r=.2): torus(0, 0, z, r, .022, mat('ring', (1, .95, .88), emit=5, ecol=(1, .92, .82)), rx=90); torus(0, .012, z, r, .026, PLB, rx=90); lamp(0, -.12, z, 9, r, (1, .92, .82))
def framed(x, z, w, h, m, inner=None): box(x, D - .02, z, w, .03, h, EBO, .004); plane(x, D - .0375, z + h / 2, w - .04, h - .04, m); inner and inner(x, z)
def disc(x, y, z, r, m): cyl(x, y, z, r, .003, m, rx=90, seg=48)

def photographers():
    shell(2.5, shade('greige', (.33, .3, .265))); place(0, 0); prof = [(D - .22, 2.42)] + [(D - .22, 2.42 - i * .18) for i in range(1, 10)] + [(D - .22 - .62 * (1 - math.cos(t * math.pi / 16)), .02 + .62 * (1 - math.sin(t * math.pi / 16)) ** 1) for t in range(9)] + [(.75, .018)]
    sheet(prof, 1.45, mat('seamless', (.74, .71, .65), .9)); cyl(-.85, D - .2, 2.42, .035, 1.7, BLK, ry=90)
    for s in (-1, 1): place(s * .84, D - .2); stand(2.46, r=.2)
    place(.02, 1.45, 0, 12); box(0, 0, .02, .5, .34, .3, WAL, .008); box(0, 0, .32, .36, .28, .13, ORA, .01)
    place(-.86, .95, 0, 52); stand(1.75); softbox(1.75, .62, .62, .3); spot((0, -.5, 1.75), (0, -2, .8), 130, 85, .8, .3, (1, .92, .82))
    place(.72, .62, 0, 162); tripod(1.12); photo_camera(1.17)
def directors():
    shell(2.5, shade('taupe', (.27, .235, .2))); place(0, D - .06); box(0, 0, 1.3, 1.6, .05, .95, PLB, .01); plane(0, -.0265, 1.775, 1.55, .9, mat('scr edit', emit=1.1, tex='edit.png')); lamp(0, -.4, 1.7, 12, .4, (1, .88, .74))
    place(-.12, 1.25, 0, 18); directors_chair(); place(.68, .95, 0, -14); box(0, 0, 0, .4, .02, .3, PLB, .004, rx=-16); [box(0, -.012, .06 + i * .065, .34, .003, .005, PAP, 0, rx=-16) for i in range(3)]; box(0, .085, .298, .4, .022, .045, PLB, .003, rx=-16); [box(-.16 + i * .08, .072, .3, .034, .004, .042, PAP, 0, rx=-16, ry=20) for i in range(5)]
    place(-.92, 2.1, 0, 25); stand(1.9); lathe(0, -.02, 1.95, [(0, 0), (.09, 0), (.1, .02), (.1, .2), (.12, .26), (.11, .26), (.09, .2), (0, .19)], BLK, rx=108); spot((0, -.2, 1.9), (.7, -1.4, .5), 110, 50, .6, .05)
    place(.85, 1.95); octagon(0, 0, .2, .48); tea(0, 0, .482); stack(.02, .1, .48, 2, .16, .12, 3)
def cinema():
    shell(2.5, shade('stone', (.36, .33, .29))); place(0, D - .02); w, h = .95, 1.25; box(0, 0, .98, w + .2, .06, h + .2, STO, .02); m = mat('view', emit=1.5, tex='skyline-day.png'); o = plane(0, -.035, 1.08 + h / 2, w, h, m)
    for l, c in zip(o.data.uv_layers[0].data, [(.06, .3), (.36, .3), (.36, .92), (.06, .92)]): l.uv = c
    box(0, -.04, 1.08, .025, .02, h, BLK, .002); box(0, -.04, 1.08 + h * .52, w, .02, .025, BLK, .002); lamp(0, -.6, 1.8, 26, .5, (.95, .97, 1)); box(0, -.06, .93, w + .34, .16, .05, STO, .01)
    place(0, 0)
    for s in (-1, 1): tube([(s * .33, .15, .07), (s * .33, 2.35, .07)], .016, CHR, smooth=False)
    for i in range(6): box(0, .3 + i * .38, .02, .86, .07, .035, BLK, .004)
    box(0, 1.2, .1, .82, .8, .04, WAL, .008); [cyl(x * .33 - .02, 1.2 + y * .32, .1, .045, .04, RUB, ry=90) for x in (-1, 1) for y in (-1, 1)]; place(-.02, 1.2, .14, 24); tripod(1.0, BLK); place(-.02, 1.2, .14, -62); cinema_camera(1.05)
    place(.95, 2.0, 0, -30); stand(2.0); box(0, 0, 1.95, .22, .16, .22, BLK, .02); [box(s * .14, -.12, 1.95, .006, .16, .22, BLK, .002, rz=s * 24) for s in (-1, 1)]; plane(0, -.082, 2.06, .19, .19, GLO); lamp(0, -.3, 2.06, 9, .1)
def producers():
    shell(4.0, shade('olive', (.24, .235, .2))); place(-.55, D - .03); box(0, 0, 1.42, 1.5, .04, .95, WAL, .008); plane(0, -.022, 1.895, 1.42, .87, mat('cork', (.42, .29, .17), .95, var=.25, vscale=60)); rnd = random.Random(5)
    for r_ in range(4):
        x = -.62
        while x < .5: w = rnd.uniform(.13, .3); box(x + w / 2, -.028, 1.5 + r_ * .205, w, .006, .14, rnd.choice([PAP, PAP, LIN, ORA, LIG, CLO]), .001, ry=rnd.uniform(-1.5, 1.5)); x += w + .035
    place(1.25, 0); shelf(.95, 1.95, .6, 3); shelf(.95, 1.52, .8, 8); place(1.6, D - .15, 1.98); lathe(0, 0, 0, [(0, 0), (.05, 0), (.09, .06), (.07, .13), (.03, .17), (.045, .21), (0, .2)], CLA)
    place(-.1, 1.5); table(2.3, .75); place(.2, 1.45); screen(.74); place(-.85, 1.6); desk_lamp(.74, -1); place(.88, 1.4); stack(0, 0, .74, 5, .27, .2, 9); tea(-.22, -.05, .742); place(-.35, 1.32, 0, 8); box(0, 0, .74, .3, .21, .012, PAP, .001); place(.75, 1.62, .74, -12); box(0, 0, 0, .19, .2, .06, BLE, .015); soft(0, 0, .065, .24, .06, .05, BLE, 4)
    place(.05, .85, 0, 172); ahwa_chair(0, 0); place(-1.62, 2.05); palm(0, 0, 1.75, 12, .5, .22, .4, 5)
def models():
    shell(4.0, shade('warm', (.34, .3, .26))); place(0, 0); n = 260; bm = bmesh.new(); rows = [[bm.verts.new((-1.55 + 3.1 * i / n, D - .18 + .055 * math.sin(i * .42) + .02 * math.sin(i * 1.13), z)) for i in range(n + 1)] for z in (.03, 2.4)]; [bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i])) for i in range(n)]; from_bm(bm, LIN, True); cyl(-1.65, D - .18, 2.42, .022, 3.3, BRA, ry=90)
    place(0, 1.35); lathe(0, 0, 0, [(0, 0), (.85, 0), (.85, .1), (.83, .12), (0, .12)], WAL, 96); lathe(0, 0, .56, [(0, 0), (.19, 0), (.2, .02), (.19, .05), (0, .055)], WAL); [tube([(.13 * math.cos(a), .13 * math.sin(a), .57), (.2 * math.cos(a), .2 * math.sin(a), .12)], .013, WAZ, smooth=False) for a in (.8, 2.37, 3.94, 5.5)]; torus(0, 0, .3, .17, .008, WAL)
    n = 26; bm = bmesh.new(); g = [[None] * (n + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        for j in range(n + 1): u, v = (i / n - .5) * .2 + .07, (j / n) * .52; o_ = max(0, v - .2); g[i][j] = bm.verts.new((u * (1 + .2 * o_) + .02 + .012 * math.sin(j * .9 + i * .3), -.02 - min(v, .2) - .035 * math.sin(i * .75) * min(1, o_ * 4) - .015, .622 - o_ + .004 * math.sin(i)))
    for i in range(n):
        for j in range(n): bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    from_bm(bm, ORA, True); place(0, 0); spot((0, 1.0, 2.6), (0, 1.35, .3), 190, 46, .6, .05, (1, .9, .78)); cyl(0, 1.0, 2.45, .07, .2, BLK)
    place(-1.45, 1.55, 0, 24); box(0, .03, .05, .62, .035, 1.85, WAZ, .008); plane(0, .0105, .975, .54, 1.75, mat('mirror', (.9, .9, .9), .02, 1)); place(1.42, 1.5, 0, -28); stand(1.6); ring_light(1.8, .23)
def content():
    shell(2.5, shade('clay wall', (.4, .29, .22))); place(.45, 0); shelf(1.15, 2.0, .5, 14); shelf(1.15, 1.58, .3, 17); place(.85, D - .15, 1.61); lantern(0, 0, .04, .07, .2, 2); place(.3, D - .15, 2.03); 
    place(-.35, .95, 0, 6); stand(1.28); ring_light(1.52, .22); box(0, -.01, 1.42, .085, .012, .175, PLB, .008); plane(0, -.0175, 1.508, .075, .16, mat('scr phone', emit=1.6, tex='edit.png'))
    place(.62, 1.85); table(1.15, .6); box(0, 0, .74, .34, .24, .014, CHR, .005); box(0, .13, .75, .34, .012, .225, CHR, .004, rx=-14); plane(0, .15, .865, .32, .2, mat('scr edit', emit=1.1, tex='edit.png'), rx=-14); tea(.38, 0, .742); place(-1.0, 2.35); cyl(0, 0, .15, .022, 1.75, mat('tube', (1, .3, .06), emit=9, ecol=(1, .22, .03))); lamp(.12, -.15, 1.0, 16, .3, (1, .3, .08)); cyl(0, 0, 0, .08, .15, BLK)
    place(-.95, 1.5); bush(0, 0, 0, .55, 15, .3, .075, 4, .2, .34); place(.3, 1.15, 0, 160); soft(0, 0, 0, .52, .52, .34, LEA, 3.4)
def garment(x, m, L, w=.2, seed=0):
    keep = frame.copy(); globals()['frame'] = frame @ Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(math.radians(72 + seed * 5 % 14), 4, 'Z'); tube([(0, 0, 1.62), (0, 0, 1.665), (.018, 0, 1.68), (.012, 0, 1.7)], .0025, CHR); tube([(-w, 0, 1.53), (0, 0, 1.62), (w, 0, 1.53)], .006, WAL, smooth=False)
    n = 24; bm = bmesh.new(); ring = []
    for j in range(15):
        t = j / 14; z = 1.605 - t * L; hw = w * (.55 + .45 * min(1, t * 7)) * (1 + .12 * t); d = .05 * (.6 + .5 * t); ring.append([bm.verts.new((hw * math.cos(a) * (1 + .05 * math.sin(a * 5 + seed) * t), d * math.sin(a) + .018 * t * math.sin(a * 7 + seed), z - .06 * abs(math.cos(a)) ** 2 * (1 - min(1, t * 6)))) for a in [i * math.tau / n for i in range(n)]])
    for a, b in zip(ring, ring[1:]): [bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
    from_bm(bm, m, True)
    for s in (-1, 1): tube([(s * w * .8, 0, 1.52), (s * (w + .05), 0, 1.38), (s * (w + .06), 0, 1.2)], .042, m)
    globals()['frame'] = keep
def styling():
    shell(2.5, shade('sand', (.4, .355, .295))); place(-.1, 1.75)
    for s in (-1, 1): cyl(s * .82, 0, .06, .014, 1.62, BRA); tube([(s * .82, -.28, .05), (s * .82, .28, .05)], .016, BRA, smooth=False)
    tube([(-.86, 0, 1.68), (.86, 0, 1.68)], .014, BRA, smooth=False); [garment(-.68 + i * .19, m, L, seed=i) for i, (m, L) in enumerate([(LIN, .8), (LIG, .95), (ORA, .85), (PAP, .7), (CLO, 1.0), (LIN, .9), (LIG, .75), (BLE, .7)])]
    box(0, 0, .16, 1.62, .3, .02, WAL, .004); [soft(-.6 + i * .3 + s * .05, 0, .18, .085, .26, .09, m, 3.2) for i, m in enumerate([BLE, LEA, PAP, BLE, LEA]) for s in (-1, 1)]
    place(.98, 1.7, 0, -38); box(0, .03, .03, .5, .035, 1.8, WAZ, .008); plane(0, .0105, .93, .43, 1.7, mat('mirror', (.9, .9, .9), .02, 1)); place(-.85, .95); octagon(0, 0, .22, .46); stack(0, 0, .46, 3, .22, .17, 23); place(0, 0); spot((.2, .5, 2.55), (-.1, 1.8, 1.1), 110, 60, .8)
def makeup():
    shell(2.5, shade('rose', (.42, .3, .25))); place(0, D - .05); box(0, 0, 1.0, 1.3, .06, 1.15, WAL, .012); plane(0, -.032, 1.575, 1.02, .87, mat('mirror', (.9, .9, .9), .02, 1)); BU = mat('bulb', (1, .85, .65), emit=16, ecol=(1, .78, .52)); [ball(x, -.055, z, .032, BU) for x, z in [(s * .58, 1.12 + i * .23) for s in (-1, 1) for i in range(5)] + [(-.39 + i * .195, 2.08) for i in range(5)]]; lamp(0, -.4, 1.7, 40, .5, (1, .8, .56))
    place(0, 2.3); table(1.75, .5); place(0, 2.25); tray(-.5, 0, .742, .15, BRA); [lathe(x, y, .745, [(0, 0), (r, 0), (r, h * .7), (r * .4, h * .8), (r * .4, h), (0, h)], m, 24) for x, y, r, h, m in ((-.55, 0, .022, .15, GLA), (-.48, .04, .026, .11, BRA), (-.45, -.05, .018, .13, CER), (.5, .02, .03, .09, CER), (.58, -.04, .02, .16, BRA), (.42, -.06, .035, .05, LEA))]; lathe(.25, 0, .742, [(0, 0), (.035, 0), (.04, .09), (.036, .09), (0, .02)], CLA); [tube([(.25, 0, .76), (.25 + a, b, .96)], .004, WAL, smooth=False) for a, b in ((.03, .01), (-.03, .02), (.0, -.03), (.045, -.02))]; box(-.12, -.05, .742, .16, .1, .012, ORA, .003)
    place(0, 1.35); soft(0, 0, .42, .5, .5, .13, LIN, 3.6); cyl(0, 0, .02, .025, .42, BRA); cyl(0, 0, 0, .2, .022, BRA); place(.95, 1.35); bush(0, 0, 0, .5, 14, .28, .07, 8, .18, .34, CLD)
def designers():
    shell(4.0, shade('ivory', (.42, .39, .34))); place(0, 0); framed(-1.25, 1.35, .62, .85, PAP); disc(-1.25, D - .04, 1.86, .17, ORA); framed(-.62, 1.72, .42, .48, LIN); flat([(-.12, 0), (.12, 0), (0, .2)], 0, .003, EBO, 0, T(-.62, D - .038, 1.86, 90)); framed(-.62, 1.35, .42, .3, CLO); framed(-1.72, 1.55, .24, .5, LIG)
    place(1.35, 0); shelf(.9, 1.95, .7, 41); shelf(.9, 1.5, .4, 44); place(1.62, D - .15, 1.53); lathe(0, 0, 0, [(0, 0), (.06, 0), (.1, .07), (.08, .15), (.035, .2), (.05, .25), (0, .24)], CLD)
    place(.05, 1.6); table(2.5, .8); place(.25, 1.6, 0, -3); screen(.74, .95, .54); box(0, -.2, .74, .4, .13, .012, CHR, .004); box(.32, -.19, .74, .06, .1, .022, PLB, .012); place(-.95, 1.7); desk_lamp(.74, -1); place(-.45, 1.45, 0, 10); box(0, 0, .74, .42, .3, .006, PAP, .001); box(.02, .01, .747, .16, .12, .003, ORA, .001); place(1.05, 1.6); lathe(0, 0, .74, [(0, 0), (.04, 0), (.045, .1), (.04, .1), (0, .02)], CLA); [tube([(0, 0, .76), (a, b, .95)], .0035, m, smooth=False) for a, b, m in ((.03, .01, ORA), (-.03, .02, OAK), (.0, -.03, BLK))]
    place(.15, .85, 0, 184); ahwa_chair(0, 0); place(-1.65, 1.3); bush(0, 0, 0, .8, 20, .32, .08, 12, .24, .42)
def graffiti():
    m = shade('studio grey', (.3, .285, .262)); nt = m.node_tree; N, L = nt.nodes, nt.links
    # the CityBoys piece (graffiti.py), as paint on the plaster: it keeps the wall's bumps and picks up the light
    p = m.copy(); p.name = 'graffiti wall'; nt = p.node_tree; N, L = nt.nodes, nt.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); old = b.inputs['Base Color'].links[0].from_socket
    im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(TEX + 'graffiti.png'); im.extension = 'CLIP'; uvn = N.new('ShaderNodeUVMap'); L.new(uvn.outputs[0], im.inputs[0]); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(im.outputs['Alpha'], mx.inputs[0]); L.new(old, mx.inputs[6]); L.new(im.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    gl = N.new('ShaderNodeMix'); gl.data_type = 'RGBA'; gl.inputs[6].default_value = (0, 0, 0, 1); L.new(im.outputs['Alpha'], gl.inputs[0]); L.new(im.outputs[0], gl.inputs[7]); L.new(gl.outputs[2], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .16
    rg = N.new('ShaderNodeMapRange'); rg.inputs[3].default_value = .93; rg.inputs[4].default_value = .5; L.new(im.outputs['Alpha'], rg.inputs[0]); L.new(rg.outputs[0], b.inputs['Roughness'])
    shell(4.0, m); place(0, 0); W_ = H3 * 320 / 240; gw = 3.3; gh = gw * 1250 / 1800; z0 = .27; bm = bmesh.new(); vs = [bm.verts.new((x, D - .004, z)) for x, z in ((-W_ / 2, .13), (W_ / 2, .13), (W_ / 2, H3), (-W_ / 2, H3))]; f = bm.faces.new(vs); uv = bm.loops.layers.uv.new()
    for l in f.loops: l[uv].uv = ((l.vert.co.x + gw / 2 + .06) / gw, (l.vert.co.z - z0) / gh)
    from_bm(bm, p)
    place(1.62, 1.9, 0, -14)
    for s in (-1, 1): tube([(s * .2, .0, 1.95), (s * .27, -.32, 0)], .022, OAK, smooth=False); tube([(s * .2, .02, 1.95), (s * .27, .38, 0)], .018, OAK, smooth=False)
    for i in range(6): t = .12 + i * .15; box(0, -.32 * (1 - t), t * 1.95, .4 + .12 * (1 - t), .09, .022, OAK, .004)
    box(0, .01, 1.95, .46, .2, .03, OAK, .006); can = lambda x, y, mm: (place(x, y), cyl(0, 0, 0, .034, .17, mm), lathe(0, 0, .17, [(.034, 0), (.03, .015), (.012, .022), (.012, .035), (0, .036)], CHR), cyl(0, 0, .2, .009, .018, PAP))
    [can(x, y, mm) for x, y, mm in ((-1.3, 1.5, ORA), (-1.18, 1.42, PAP), (-1.05, 1.55, LIG), (-1.22, 1.62, CLO), (-.92, 1.44, ORA))]; place(-1.25, 1.05, 0, 0); o = cyl(0, 0, .035, .034, .17, ORA, rx=90); place(.35, 1.1, 0, 14); box(0, 0, 0, .46, .32, .2, WAL, .01); cyl(0, 0, .2, .1, .12, CHR); cyl(0, 0, .31, .09, .006, ORA); place(0, 0); spot((-1.0, .5, 2.55), (0, D, 1.5), 95, 65, .8); spot((1.0, .5, 2.55), (.2, D, 1.5), 60, 65, .8)

ROOMS = dict(photographers=2.5, directors=2.5, cinema=2.5, producers=4.0, models=4.0, content=2.5, styling=2.5, makeup=2.5, designers=4.0, graffiti=4.0)
if __name__ == '__main__':
    out = sys.argv[1]; H = int(sys.argv[2]) if len(sys.argv) > 2 else 576; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 40; want = sys.argv[4].split(',') if len(sys.argv) > 4 else list(ROOMS); os.makedirs(out, exist_ok=True)
    S.render.engine = 'CYCLES'; c = S.cycles; c.samples = spp; c.use_denoising = True; c.max_bounces = 7; c.diffuse_bounces = 4; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = float(os.environ.get('EXPOSURE', .45)); S.world = bpy.data.worlds.new('w'); S.world.color = (.2, .17, .14); S.world.use_nodes = True; [setattr(n.inputs[0], 'default_value', (.2, .17, .14, 1)) for n in S.world.node_tree.nodes if n.type == 'BACKGROUND']; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); COL.objects.link(co); S.camera = co; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 24; d = 3.4; cam.lens = 24 * d / (H3 - .1) * 1.17
    for i, n in enumerate(ROOMS):
        if n not in want: continue
        ORIGIN = i * SPA; globals()[n](); [setattr(o, 'visible_glossy', False) for o in S.objects if o.type == 'LIGHT']; co.matrix_world = Matrix.Translation((ORIGIN, -d, H3 / 2 - .1)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); S.render.resolution_x, S.render.resolution_y = round(H * (200 if ROOMS[n] < 3 else 320) / 240), H; S.render.filepath = f'{os.path.abspath(out)}/{n}.png'; bpy.ops.render.render(write_still=True); print('done', n, flush=True)
