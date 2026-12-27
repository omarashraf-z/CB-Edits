"""
The Gigs room, modelled in Blender (python: pip install bpy). Same round room, same order as the site's
scroll: 12 slices of 30 degrees, slice 0 ahead (sofa + neon), slice 6 behind (window), prints on the others.
Every slice is built in its own frame: x to the right, +y toward the wall (the wall is at y = R), z up.

  python room.py view  <yaw degrees> out.png [width] [samples]   a normal picture, from the centre
  python room.py pano  out.png [width] [samples]                 the 360 strip used on the site
  python room.py front out.png [width] [samples]                 the strip seen from the window (walking in); FROM=2.1 for halfway
  python room.py depth out.npy <width> [front]                   distance to everything, for the 3D effect
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__)); TEX = HERE + '/tex/'
R, HT, EYE, SLOT, START = 4.6, 3.4, 1.5, math.tau / 12, 4.25
LAT = 42; FRONT_LON = 62
WALK_N, WALK_W, WALK_TAN = 14, 1680, (.845, .655)  # the walk in: steps, picture width, how wide it looks (tangents)
SLICE_W, SLICE_LAT = 1536, (-37, 33)                # the room from the middle: 8 slices of 45 degrees
DAY = bool(os.environ.get('DAY'))        # DAY=1: morning sun through the windows instead of lamps
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; COL = S.collection
frame = Matrix()                       # current slice
def at(k, x=0, y=0, z=0, rot=0):       # slice k, then a spot and a turn inside it
    global frame
    frame = Matrix.Rotation(-k * SLOT, 4, 'Z') @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')

# ───────────────────────── materials ─────────────────────────
MATS = {}
def mat(name, color=(.5, .5, .5), rough=.5, metal=0, emit=0, ecol=None, tex=None, var=0, vscale=6, stretch=(1, 1, 1), bump=0, bscale=60, coat=0, sheen=0, alpha=None, trans=0, sss=0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12; b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Transmission Weight'].default_value = trans
    if emit: b.inputs['Emission Color'].default_value = (*(ecol or color), 1); b.inputs['Emission Strength'].default_value = emit
    co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(co.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = stretch
    if var:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = vscale; n.inputs['Detail'].default_value = 8; n.inputs['Distortion'].default_value = .6; L.new(mp.outputs[0], n.inputs['Vector'])
        r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .68
        r.color_ramp.elements[0].color = (*[c * (1 - var) for c in color], 1); r.color_ramp.elements[1].color = (*[min(1, c * (1 + var)) for c in color], 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    if bump:
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = bscale; n2.inputs['Detail'].default_value = 4; L.new(mp.outputs[0], n2.inputs['Vector']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .01; L.new(n2.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    if tex:
        im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(TEX + tex)
        if emit: L.new(im.outputs[0], b.inputs['Emission Color']); b.inputs['Base Color'].default_value = (.01, .01, .01, 1)
        else: L.new(im.outputs[0], b.inputs['Base Color'])
    if alpha:
        im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(TEX + alpha); im.image.colorspace_settings.name = 'Non-Color'; L.new(im.outputs[0], b.inputs['Alpha'])
    MATS[name] = m; return m
WAL = mat('walnut', (.115, .06, .034), .36, var=.3, vscale=7, stretch=(1, 14, 14), bump=.06, bscale=30, coat=.15)
WAZ = mat('walnut upright', (.115, .06, .034), .36, var=.3, vscale=7, stretch=(14, 14, 1), bump=.06, bscale=30, coat=.15)
OAK = mat('oak', (.24, .135, .066), .45, var=.3, vscale=5, stretch=(1, 9, 9), bump=.05, bscale=30)
EBO = mat('ebony', (.018, .014, .012), .35, var=.3, stretch=(1, 8, 8), coat=.2)
BRA = mat('brass', (.72, .46, .17), .24, 1, var=.18, vscale=9, bump=.03, bscale=22)
COP = mat('copper', (.66, .27, .13), .25, 1, var=.2, vscale=9, bump=.04, bscale=26)
BLK = mat('black steel', (.016, .015, .015), .42, .6)
PLB = mat('black plastic', (.014, .014, .015), .38)
RUB = mat('rubber', (.01, .01, .01), .75)
CHR = mat('steel', (.6, .6, .6), .22, 1)
GLA = mat('glass', (.95, .97, .97), .03, trans=1)
TEA = mat('tea', (.42, .07, .012), .05, trans=.75)
LENS = mat('lens', (.02, .025, .05), .04, coat=1)
CLA = mat('clay', (.38, .155, .078), .85, var=.22, vscale=7, bump=.12, bscale=34)
CLD = mat('dark clay', (.085, .066, .055), .8, var=.25, vscale=7, bump=.12, bscale=34)
LIN = mat('linen', (.56, .5, .415), .95, sheen=.35, var=.07, vscale=40, bump=.35, bscale=420)
LIG = mat('charcoal linen', (.05, .046, .043), .95, sheen=.3, bump=.35, bscale=420)
ORA = mat('orange linen', (.82, .13, .018), .9, sheen=.3, bump=.35, bscale=420)
CLO = mat('rust linen', (.3, .07, .025), .92, sheen=.3, bump=.35, bscale=420)
LEA = mat('orange leather', (.62, .115, .02), .42, var=.15, vscale=8, bump=.18, bscale=130)
BLE = mat('black leather', (.022, .019, .018), .42, bump=.2, bscale=140)
PAP = mat('paper', (.72, .68, .6), .85); MAR = mat('marble', (.74, .72, .68), .16, var=.12, vscale=3, coat=.3)
CER = mat('ceramic', (.75, .71, .64), .25, coat=.4); SOI = mat('soil', (.03, .02, .014), 1, bump=.8, bscale=60)
LF1 = mat('leaf', (.055, .105, .034), .48, var=.3, vscale=5); LF2 = mat('leaf light', (.11, .165, .055), .5, var=.3, vscale=5); STM = mat('stem', (.16, .1, .055), .8)
PLA = mat('plaster', (.43, .4, .36) if DAY else (.215, .196, .175), .93, var=.13, vscale=1.6, bump=.16, bscale=9); CEI = mat('ceiling', (.3, .28, .255) if DAY else (.085, .077, .069), .95)
STO = mat('stone', (.6, .55, .47), .8, var=.07, vscale=4, bump=.1, bscale=40)
NEO = mat('neon', (1, .8, .56), emit=4.6, ecol=(1, .74, .47)); GLO = mat('lamp glow', (1, .6, .27), emit=13, ecol=(1, .55, .22)); SHA = mat('linen shade', (1, .72, .42), emit=1.9, ecol=(1, .6, .3)); SOF = mat('softbox', (1, .9, .78), emit=.8, ecol=(1, .9, .78)); COV = mat('cove', (1, .6, .3), emit=5.5, ecol=(1, .56, .26))
CAN = mat('cane', (.5, .32, .15), .6, alpha='cane.png')

# ───────────────────────── geometry ─────────────────────────
def obj(me, m, smooth=False, loc=None):
    o = bpy.data.objects.new(me.name, me); COL.objects.link(o); o.matrix_world = frame @ (loc or Matrix())
    if m: me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def from_bm(bm, m, smooth=False, loc=None):
    me = bpy.data.meshes.new('m'); bm.normal_update(); bm.to_mesh(me); bm.free(); return obj(me, m, smooth, loc)
def T(x, y, z, rx=0, ry=0, rz=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X')
def box(x, y, z, w, d, h, m, bev=.006, rx=0, ry=0, rz=0):
    """a box standing on z, centred on x, y"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((w, d, h, 1)))
    b = min(bev, w * .45, d * .45, h * .45)
    if b > .0005: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=2, affect='EDGES', profile=.7)
    return from_bm(bm, m, False, T(x, y, z, rx, ry, rz) @ Matrix.Translation((0, 0, h / 2)))
def lathe(x, y, z, prof, m, seg=40, rx=0, ry=0, rz=0, s=1):
    """turn a profile [(radius, height)] on a lathe"""
    bm = bmesh.new(); rows = [[bm.verts.new((max(r, .0002) * s * math.cos(a * math.tau / seg), max(r, .0002) * s * math.sin(a * math.tau / seg), h * s)) for a in range(seg)] for r, h in prof]
    for a, b in zip(rows, rows[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); o = from_bm(bm, m, True, T(x, y, z, rx, ry, rz)); autosm(o); return o
def autosm(o, ang=38):
    me = o.data; lim = math.radians(ang); bm = bmesh.new(); bm.from_mesh(me)
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
    bm.to_mesh(me); bm.free()
def cyl(x, y, z, r, h, m, r2=None, seg=40, rx=0, ry=0, rz=0):
    r2 = r if r2 is None else r2; b = min(.004, h * .2, r * .3); return lathe(x, y, z, [(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)], m, seg, rx, ry, rz)
def ball(x, y, z, r, m, sz=1): return lathe(x, y, z - r * sz, [(r * math.sin(t * math.pi / 14), r * sz * (1 - math.cos(t * math.pi / 14))) for t in range(15)], m, 28)
def torus(x, y, z, R0, r, m, rx=0, ry=0, rz=0, seg=64):
    bm = bmesh.new(); rows = [[bm.verts.new(((R0 + r * math.cos(b * math.tau / 10)) * math.cos(a * math.tau / seg), (R0 + r * math.cos(b * math.tau / 10)) * math.sin(a * math.tau / seg), r * math.sin(b * math.tau / 10))) for b in range(10)] for a in range(seg)]
    for i in range(seg):
        for j in range(10): bm.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % 10], rows[i][(j + 1) % 10]))
    return from_bm(bm, m, True, T(x, y, z, rx, ry, rz))
def tube(pts, r, m, cyclic=False, smooth=True, res=4):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True; sp = c.splines.new('NURBS' if smooth and len(pts) > 2 else 'POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_cyclic_u = cyclic; sp.use_endpoint_u = True; sp.order_u = 3; o = bpy.data.objects.new('t', c); COL.objects.link(o); o.matrix_world = frame.copy(); c.materials.append(m); return o
def soft(x, y, z, w, d, h, m, k=5, rx=0, ry=0, rz=0, pinch=0, wob=.006, seed=0):
    """a cushion: a rounded box with a little sag; pinch > 0 makes a throw pillow"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=13, use_grid_fill=True)
    for v in bm.verts:
        p = v.co.copy()
        if pinch: q = (1 - abs(p.x) ** 3.2 * .94) * (1 - abs(p.z) ** 3.2 * .94); p.y = p.y * (.08 + .92 * q ** .6); c = 1 - pinch * (p.x ** 2) * (1 - p.z ** 2) ; e = 1 - pinch * (p.z ** 2) * (1 - p.x ** 2); p.x *= e; p.z *= c
        else: n = (abs(p.x) ** k + abs(p.y) ** k + abs(p.z) ** k) ** (1 / k); p = p / n
        q = Vector((p.x * w / 2, p.y * d / 2, p.z * h / 2)); f = noise.noise(q * 7 + Vector((seed * 3.1, 0, 0))); v.co = q + q.normalized() * f * wob * 1.6
    return from_bm(bm, m, True, T(x, y, z, rx, ry, rz) @ Matrix.Translation((0, 0, h / 2)))
def plane(x, y, z, w, h, m, rx=0, ry=0, rz=0):
    """an upright picture facing the room (-y)"""
    bm = bmesh.new(); vs = [bm.verts.new((a * w / 2, 0, b * h / 2)) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]; f = bm.faces.new(vs); uv = bm.loops.layers.uv.new()
    for l, c in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]): l[uv].uv = c
    return from_bm(bm, m, False, T(x, y, z, rx, ry, rz))
def flat(pts, z, h, m, bev=.004, loc=None):
    """an outline in x, y pulled up by h"""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((*p, 0)) for p in pts]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, h)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6], offset=bev, segments=2, affect='EDGES')
    return from_bm(bm, m, False, (loc or Matrix()) @ Matrix.Translation((0, 0, z)))
def lamp(x, y, z, power, r=.06, col=(1, .66, .38)):
    l = bpy.data.lights.new('l', 'POINT'); l.energy = power; l.shadow_soft_size = r; l.color = col; o = bpy.data.objects.new('l', l); COL.objects.link(o); o.matrix_world = frame @ Matrix.Translation((x, y, z)); return o
def spot(p, to, power, size=50, blend=.7, r=.04, col=(1, .8, .6)):
    l = bpy.data.lights.new('s', 'SPOT'); l.energy = power; l.spot_size = math.radians(size); l.spot_blend = blend; l.shadow_soft_size = r; l.color = col; o = bpy.data.objects.new('s', l); COL.objects.link(o)
    d = (Vector(to) - Vector(p)).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); o.matrix_world = frame @ Matrix.Translation(p) @ d; return o

# ── Egyptian woodwork: turned spindles and the mashrabiya grid made from them ──
TURN = [(0, 0), (.5, 0), (.5, .05), (.34, .08), (.34, .12), (.62, .2), (.8, .3), (.62, .4), (.34, .48), (.34, .52), (.62, .6), (.8, .7), (.62, .8), (.34, .88), (.34, .92), (.5, .95), (.5, 1), (0, 1)]
CACHE = {}
def spindle(x, y, z, r, h, m=None, rx=0, ry=0):
    m = m or WAZ; key = (round(r, 4), round(h, 3), m.name)
    if key not in CACHE: o = lathe(x, y, z, [(a * r, b * h) for a, b in TURN], m, 14, rx, ry); CACHE[key] = o.data; return o
    o = bpy.data.objects.new('sp', CACHE[key]); COL.objects.link(o); o.matrix_world = frame @ T(x, y, z, rx, ry); return o
def leg(x, y, h, r=.028, m=None): return lathe(x, y, 0, [(0, 0), (r * .55, 0), (r * .7, h * .06), (r * .5, h * .14), (r * .8, h * .42), (r * 1.15, h * .6), (r * .7, h * .68), (r * 1.2, h * .76), (r * 1.2, h), (0, h)], m or WAZ, 24)
MASH = {}
def mash_mesh(w, h, cell, m):
    key = (round(w, 3), round(h, 3), cell, m.name)
    if key in MASH: return MASH[key]
    nx, nz = max(2, round(w / cell)), max(2, round(h / cell)); bm = bmesh.new(); cx, cz = w / nx, h / nz
    def turned(p, ax, L):
        prof = [(.0045, 0), (.0045, .2), (.009, .3), (.0045, .4), (.0045, .6), (.009, .7), (.0045, .8), (.0045, 1)]; rows = []
        for r, t in prof: rows.append([bm.verts.new((p[0] + t * L, r * math.cos(a), p[1] + r * math.sin(a)) if ax else (p[0] + r * math.cos(a), r * math.sin(a), p[1] + t * L)) for a in [i * math.tau / 6 for i in range(6)]])
        for a, b in zip(rows, rows[1:]):
            for i in range(6): bm.faces.new((a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i]))
    for i in range(nx + 1):
        for j in range(nz + 1):
            x, z = -w / 2 + i * cx, j * cz
            if i < nx: turned((x, z), 1, cx)
            if j < nz: turned((x, z), 0, cz)
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.0135, matrix=Matrix.Translation((x, 0, z)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('mash'); bm.to_mesh(me); bm.free(); me.materials.append(m); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); MASH[key] = me; return me
def mash(x, y, z, w, h, m=None, cell=.055, frame_w=.035, rz=0, d=.035):
    """a mashrabiya panel in a frame, standing on z"""
    m = m or WAL; f = frame_w; loc = T(x, y, z, 0, 0, rz); o = bpy.data.objects.new('mash', mash_mesh(w - 2 * f, h - 2 * f, cell, m)); COL.objects.link(o); o.matrix_world = frame @ loc @ Matrix.Translation((0, 0, f))
    global_frame = frame.copy(); globals()['frame'] = frame @ loc
    for a in (-1, 1): box(a * (w - f) / 2, 0, 0, f, d, h, WAZ, .004)
    for b in (0, h - f): box(0, 0, b, w - 2 * f, d, f, m, .004)
    globals()['frame'] = global_frame
random.seed(7)

# ── plants ──
def leaf(base, dir_, L, W, m, droop=.5, fold=.25):
    d = Vector(dir_).normalized(); side = d.cross(Vector((0, 0, 1))); side = side.normalized() if side.length > .01 else Vector((1, 0, 0)); up = side.cross(d); bm = LEAF[m.name]; rows = []
    for i in range(8):
        t = i / 7; w = W * math.sin(math.pi * min(1, t * .93 + .05)) ** .8 * (1 - t * .25); c = Vector(base) + d * L * t - Vector((0, 0, 1)) * droop * L * t * t
        rows.append([bm.verts.new(c - side * w + up * fold * w), bm.verts.new(c), bm.verts.new(c + side * w + up * fold * w)])
    for a, b in zip(rows, rows[1:]):
        for i in (0, 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
LEAF = {}
def leaves_begin(): LEAF.clear(); LEAF[LF1.name] = bmesh.new(); LEAF[LF2.name] = bmesh.new()
def leaves_end():
    for n, bm in LEAF.items():
        if bm.verts: from_bm(bm, MATS[n], True)
        else: bm.free()
def pot(x, y, r, h, m=None): lathe(x, y, 0, [(0, 0), (r * .62, 0), (r * .7, h * .04), (r * .95, h * .5), (r, h * .72), (r * .86, h * .9), (r * .98, h * .94), (r * .98, h), (r * .84, h), (r * .8, h * .9), (0, h * .9)], m or CLA); cyl(x, y, h * .86, r * .82, h * .05, SOI)
def palm(x, y, h=1.7, n=13, L=.85, r=.24, ph=.42, seed=1):
    rnd = random.Random(seed); pot(x, y, r, ph); leaves_begin()
    for i in range(n):
        a = i * 2.4 + rnd.uniform(-.2, .2); lift = rnd.uniform(.35, 1.25); l = L * rnd.uniform(.75, 1.1); top = h * rnd.uniform(.62, .95) - ph; p0 = Vector((x, y, ph * .9)); d = Vector((math.cos(a), math.sin(a), 0)); pts = []
        if d.y > 0: d.y *= .45
        for k in range(13): t = k / 12; pts.append(p0 + Vector((0, 0, 1)) * (top * math.sin(min(1, t * 1.25) * math.pi / 2) - .42 * l * max(0, t - .5) ** 1.5 * 3) + d * l * t ** 1.6 * lift)
        tube(pts, .0045, STM, res=2)
        for k in range(4, 13):
            t = (pts[k] - pts[k - 1]).normalized(); s = t.cross(Vector((0, 0, 1))).normalized(); w = .3 * math.sin(math.pi * ((k - 3) / 10.5)) + .06
            for sg in (-1, 1):
                for o in (0, .5): leaf(pts[k - 1].lerp(pts[k], o), s * sg + t * .85 + Vector((0, 0, .12)), w, .013, LF1 if (i + k) % 3 else LF2, .35)
    leaves_end()
def bush(x, y, z, h, n, L, W, seed=1, r=.2, ph=.3, potm=None, upright=False):
    rnd = random.Random(seed); 
    if ph: 
        global frame
        keep = frame.copy(); frame = frame @ Matrix.Translation((0, 0, z)); pot(x, y, r, ph, potm); frame = keep
    leaves_begin()
    for i in range(n):
        a = i * 2.4; e = (i + .5) / n
        if upright: leaf((x + math.cos(a) * r * .4 * e, y + math.sin(a) * r * .4 * e, z + ph * .9), (math.cos(a) * .16, math.sin(a) * .16, 1), h * rnd.uniform(.6, 1), W, LF1 if i % 2 else LF2, .02, .5)
        else:
            hh = z + ph + h * (.25 + .75 * e); rr = L * .25 * (1 - e * .5); b = Vector((x + math.cos(a) * rr, y + math.sin(a) * rr * .8, hh)); tube([(x, y, z + ph * .9), (x + math.cos(a) * rr * .4, y + math.sin(a) * rr * .4, z + ph + h * .4 * e), b], .004, STM, res=1); leaf(b, (math.cos(a), math.sin(a) * .8, .55), L * rnd.uniform(.7, 1.05), W, LF1 if i % 3 else LF2, .55)
    leaves_end()

# ── pieces used more than once ──
def lantern(x, y, z, r, h, power=9, hang=None):
    """a pierced brass lantern: ribs and rings around a glowing glass"""
    prof = [(math.sin(t * math.pi) ** .62 * r if 0 < t < 1 else r * .2, t * h) for t in [i / 16 for i in range(17)]]
    for i in range(18):
        a = i * math.tau / 18; tube([(x + p * math.cos(a + .35 * q / h), y + p * math.sin(a + .35 * q / h), z + q) for p, q in prof], .0035, BRA, res=1); tube([(x + p * math.cos(a - .35 * q / h), y + p * math.sin(a - .35 * q / h), z + q) for p, q in prof], .0035, BRA, res=1)
    for p, q in prof[2:-1:3]: torus(x, y, z + q, p, .005, BRA, seg=40)
    if any('depth' in v for v in sys.argv): lathe(x, y, z, prof, BRA)  # solid for the distance pictures: the holes would shimmer while walking in
    lathe(x, y, z + h - .01, [(r * .34, 0), (r * .36, .015), (r * .2, .05), (r * .1, .09), (r * .12, .1), (0, .12)], BRA); lathe(x, y, z - .035, [(0, 0), (r * .12, .01), (r * .3, .03), (r * .3, .045), (0, .05)], BRA)
    lathe(x, y, z + h * .2, [(p * .5, q * .6) for p, q in prof], GLO, 20); lamp(x, y, z + h * .5, power, r * .5)
    if hang: tube([(x, y, z + h + .1), (x, y, hang)], .004, BRA, res=1); cyl(x, y, hang - .02, .05, .02, BRA)
def tea(x, y, z, full=True): lathe(x, y, z, [(0, .003), (.02, .003), (.017, .025), (.024, .062), (.0225, .062), (.0155, .026), (.016, .008), (0, .008)], GLA, 24); full and lathe(x, y, z + .0085, [(0, 0), (.0152, 0), (.0147, .017), (.0195, .042), (0, .042)], TEA, 24); lathe(x, y, z - .002, [(0, 0), (.03, 0), (.042, .006), (.04, .008), (.028, .003), (0, .003)], CER, 28)
def tray(x, y, z, r, m=None): return lathe(x, y, z, [(0, 0), (r * .92, 0), (r * .97, .008), (r, .024), (r * .985, .026), (r * .95, .012), (r * .9, .006), (0, .006)], m or BRA, 64)
def teapot(x, y, z, s=1, rz=0):
    global frame
    keep = frame.copy(); frame = frame @ T(x, y, z, 0, 0, rz); lathe(0, 0, 0, [(0, 0), (.05, 0), (.075, .02), (.082, .055), (.06, .1), (.03, .125), (.032, .13), (.02, .15), (.008, .165), (.014, .178), (0, .19)], BRA, s=s); tube([(.07 * s, 0, .045 * s), (.12 * s, 0, .06 * s), (.13 * s, 0, .11 * s), (.165 * s, 0, .135 * s)], .009 * s, BRA); tube([(-.055 * s, 0, .105 * s), (-.12 * s, 0, .115 * s), (-.125 * s, 0, .05 * s), (-.075 * s, 0, .035 * s)], .006 * s, BRA); frame = keep
def kanaka(x, y, z, s=1, rz=0):  # the little coffee pot
    a = math.radians(rz); lathe(x, y, z, [(0, 0), (.036, 0), (.04, .012), (.027, .055), (.034, .075), (.032, .075), (.025, .055), (0, .05)], COP, s=s); tube([(x + .03 * s * math.cos(a), y + .03 * s * math.sin(a), z + .062 * s), (x + .1 * s * math.cos(a), y + .1 * s * math.sin(a), z + .08 * s), (x + .18 * s * math.cos(a), y + .18 * s * math.sin(a), z + .095 * s)], .0055 * s, COP)
COVERS = [LIG, LIG, CLO, PAP, EBO, EBO, LIN, LIN, PAP, BLE, ORA, mat('book green', (.045, .06, .05), .7), mat('book sand', (.42, .33, .21), .8), PLB]
def books(x0, x1, y, z, maxh=.3, seed=0, depth=.2):
    rnd = random.Random(seed); x = x0
    while x < x1 - .05:
        t = rnd.uniform(.018, .045); h = maxh * rnd.uniform(.68, .97); d = depth * rnd.uniform(.75, 1)
        if rnd.random() < .07: x += .05; continue
        lean = 0 if rnd.random() < .9 else -7; m = rnd.choice(COVERS); box(x + t / 2, y + (depth - d) / 2, z, t, d, h, m, .002, ry=lean); box(x + t / 2, y + (depth - d) / 2 + .003, z + .004, t * .78, d - .008, h + .0005, PAP, 0, ry=lean); x += t + .002 + (.02 if lean else 0)
def stack(x, y, z, n, w=.24, d=.17, seed=0):
    rnd = random.Random(seed)
    for i in range(n): h = rnd.uniform(.016, .034); m = rnd.choice(COVERS); r = rnd.uniform(-9, 9); s = 1 - i * .05; box(x, y, z, w * s, d * s, h, m, .002, rz=r); box(x + .003, y - .002, z + .003, w * s - .004, d * s, h - .006, PAP, 0, rz=r); z += h
    return z
def ahwa_chair(x, y, rz=0):
    """the bentwood chair of every Cairo coffee house"""
    global frame
    keep = frame.copy(); frame = frame @ T(x, y, 0, 0, 0, rz)
    ring = lambda r, z, n=24, sx=1, sy=1: [(r * sx * math.cos(i * math.tau / n), r * sy * math.sin(i * math.tau / n), z) for i in range(n)]
    tube(ring(.2, .45), .016, WAL, True); tube(ring(.165, .24), .009, WAL, True); lathe(0, 0, .45, [(0, 0), (.19, 0), (.19, .006), (0, .006)], CAN_SEAT, 40)
    for a in (-50, -130): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); tube([(.185 * c, .185 * s, .44), (.2 * c, .2 * s, .22), (.235 * c, .235 * s, 0)], .015, WAL)
    tube([(.17, .23, 0), (.165, .19, .2), (.17, .17, .45), (.185, .21, .68), (.15, .25, .86), (0, .27, .93), (-.15, .25, .86), (-.185, .21, .68), (-.17, .17, .45), (-.165, .19, .2), (-.17, .23, 0)], .0155, WAL)
    tube([(.1, .175, .46), (.115, .205, .64), (.085, .235, .77), (0, .25, .82), (-.085, .235, .77), (-.115, .205, .64), (-.1, .175, .46)], .011, WAL); frame = keep
CAN_SEAT = mat('cane seat', (.44, .28, .13), .6, bump=.6, bscale=150)
def octagon(x, y, r, h, m=None):
    """the eight-sided side table, with arches cut in its sides, plain wood"""
    m = m or WAL; pts = [(r * math.cos(math.pi / 8 + i * math.pi / 4), r * math.sin(math.pi / 8 + i * math.pi / 4)) for i in range(8)]; flat([(x + a * 1.08, y + b * 1.08) for a, b in pts], h - .025, .025, m, .005); flat([(x + a * .98, y + b * .98) for a, b in pts], h - .055, .03, m, 0)
    for i in range(8):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % 8]; mx, my = x + (ax + bx) / 2 * .95, y + (ay + by) / 2 * .95; W = math.hypot(ax - bx, ay - by) * .95; H = h - .055; q = W * .3; prof = [(-W / 2, 0), (-q, 0), (-q, H * .5)] + [(-q * math.cos(t * math.pi / 10), H * .5 + H * .26 * math.sin(t * math.pi / 10) ** .8) for t in range(1, 10)] + [(q, H * .5), (q, 0), (W / 2, 0), (W / 2, H), (-W / 2, H)]
        flat(prof, -.007, .014, m, 0, T(mx, my, 0, 0, 0, math.degrees(math.atan2(by - ay, bx - ax))) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
def arch(w, h, rise, n=22): return [(-w / 2, 0)] + [(-w / 2 * math.cos(t * math.pi / n), h - rise + rise * math.sin(t * math.pi / n) ** .75) for t in range(n + 1)] + [(w / 2, 0)]

# ───────────────────────── the room itself ─────────────────────────
at(0)
WINDOWS = {3.5: (.62, 1.62, 1.12), 6: (1.44, 2.62, .48), 8.5: (.62, 1.62, 1.12)}  # slice: width, height, sill height (arched like the building)
def in_window(a, z):
    for k, (w, h, z0) in WINDOWS.items():
        d = (a - k * SLOT + math.pi) % math.tau - math.pi; x = math.sin(d) * R
        if abs(d) < .5 and abs(x) < w / 2:
            rise = w * .28 if k == 6 else w * .34; top = z0 + h - rise + rise * max(0, 1 - (2 * x / w) ** 2) ** .5
            if z0 < z < top: return True
    return False
def shell():
    NA, NZ = 1440, 136; bm = bmesh.new(); vs = {}
    def v(i, j):
        i %= NA
        if (i, j) not in vs: a = i * math.tau / NA; vs[i, j] = bm.verts.new((math.sin(a) * R, math.cos(a) * R, j * HT / NZ))
        return vs[i, j]
    for i in range(NA):
        for j in range(NZ):
            if not in_window((i + .5) * math.tau / NA, (j + .5) * HT / NZ): bm.faces.new((v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j)))
    from_bm(bm, PLA, True)
shell()
# floor: long dark oak boards, waxed; plain round wool rug
def floor():
    m = bpy.data.materials.new('floor'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); co = N.new('ShaderNodeTexCoord'); br = N.new('ShaderNodeTexBrick'); mp = N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
    L.new(co.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], br.inputs['Vector']); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = 1.7; br.inputs['Row Height'].default_value = .16; br.inputs['Mortar Size'].default_value = .0022; br.inputs['Color1'].default_value = (.15, .087, .05, 1); br.inputs['Color2'].default_value = (.092, .053, .031, 1); br.inputs['Mortar'].default_value = (.008, .005, .004, 1); br.offset = .37
    n = N.new('ShaderNodeTexNoise'); mp2 = N.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (22, 1.4, 1); L.new(co.outputs['Object'], mp2.inputs[0]); L.new(mp2.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 9
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .75; L.new(br.outputs[0], mx.inputs[6]); r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[0].color = (.42, .4, .38, 1); r.color_ramp.elements[1].position = .7; r.color_ramp.elements[1].color = (1.25, 1.2, 1.15, 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .27; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .004; L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
lathe(0, 0, -.02, [(0, 0), (R + .3, 0), (R + .3, .02), (0, .02)], floor(), 96)
lathe(0, 0, 0, [(0, 0), (2.2, 0), (2.22, .012), (2.2, .02), (0, .02)], mat('rug', (.29, .255, .215), 1, sheen=.5, var=.12, vscale=30, bump=.9, bscale=170), 128); torus(0, 0, .016, 2.1, .014, CLO, seg=128)
# ceiling: a raised round centre with warm light hidden in the edge, dark beams like an old Cairo ceiling
lathe(0, 0, HT, [(3.75, 0), (R + .1, 0)], CEI, 128); lathe(0, 0, HT, [(3.75, 0), (3.75, .26), (0, .26)], CEI, 128); torus(0, 0, HT + .07, 3.88, .018, COV, seg=128); lathe(0, 0, HT - .03, [(3.72, 0), (3.78, 0), (3.78, .05), (3.72, .05)], WAL, 128)
for i in range(-6, 7):
    x = i * .56; L2 = 2 * math.sqrt(max(.1, 3.74 ** 2 - x * x)); box(x, 0, HT + .1, .11, L2, .16, WAL, .008)
lathe(0, 0, 0, [(R - .13, HT - .17), (R - .1, HT - .17), (R - .1, HT - .13), (R, HT - .1), (R, HT - .1)], WAL, 128); torus(0, 0, HT - .11, R - .06, .012, COV, seg=128)
# wainscot: walnut panels with a mashrabiya band, all the way round
for k in range(36):
    a = k * 10; s = a / 30
    if abs((a - 180 + 180) % 360 - 180) < 14: continue
    at(s); y = R - .035; W = 2 * (R - .035) * math.tan(math.radians(5))
    box(0, y, 0, W, .03, .14, WAL, .004); box(0, y + .012, .14, W, .012, .8, WAZ, 0); box(0, y, .92, W, .05, .035, WAL, .006); box(0, y, .66, W, .03, .025, WAL, .003); box(0, y, .14, W, .026, .02, WAL, .003); box(-W / 2, y, .14, .045, .03, .78, WAZ, .004); box(0, y + .001, .2, W - .16, .018, .42, WAZ, .007)
    o = bpy.data.objects.new('band', mash_mesh(W - .05, .23, .058, WAL)); COL.objects.link(o); o.matrix_world = frame @ T(.02, y - .003, .688)
# windows: the arch, keystone and stone frame of the Who We Are building, and the main page's skyline outside
def skyline():
    m = bpy.data.materials.new('sky'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; N.clear(); im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(TEX + ('skyline-day.png' if DAY else 'skyline.png')); g = N.new('ShaderNodeGamma'); g.inputs[1].default_value = 1.1 if DAY else 1.25; e = N.new('ShaderNodeEmission'); e.inputs[1].default_value = 1.05 if DAY else 5.5; o = N.new('ShaderNodeOutputMaterial'); L.new(im.outputs[0], g.inputs[0]); L.new(g.outputs[0], e.inputs[0]); L.new(e.outputs[0], o.inputs[0])
    for k, w, h, z, dx in [(6, 9.6, 6.0, 2.55, -1.65), (3.5, 6.4, 4.0, 2.4, 2.02), (8.5, 6.4, 4.0, 2.45, -2.1)]:  # the moon, Cairo Tower, the Citadel
        at(k); y = R + 2.6; o2 = plane(dx, y, z, w, h, m); o2.visible_shadow = not DAY
skyline()
for k, (w, h, z0) in WINDOWS.items():
    at(k); rise = w * .28 if k == 6 else w * .34; inner, outer = arch(w, h, rise), arch(w + .24, h + .12, rise + .04); y = R - .02; n = len(inner)
    bm = bmesh.new()
    def ringv(p, yy): return [bm.verts.new((a, yy, z0 + b)) for a, b in p]
    A, B, C, D = ringv(outer, y - .07), ringv(inner, y - .07), ringv(inner, y + .34), ringv(outer, y + .1)
    for P, Q in ((D, A), (A, B), (B, C)):
        for i in range(n - 1): bm.faces.new((P[i], P[i + 1], Q[i + 1], Q[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); from_bm(bm, STO)
    flat([(-.09, 0), (.09, 0), (.13, .27), (-.13, .27)], 0, .1, STO, .008, T(0, y - .04, z0 + h - .07) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    box(0, y - .02, z0 - .07, w + .42, .34, .07, STO, .012); gy = y + .16
    tube([(a * .985, gy, z0 + b * .992) for a, b in inner], .017, BLK, smooth=False)
    if k == 6:
        for x in (-w / 6, w / 6): box(x, gy, z0, .024, .03, h - .03, BLK, .003)
        for z in (.62, 1.24, 1.86): box(0, gy, z0 + z, w, .03, .02, BLK, .003)
        for sg in (-1, 1): mash(sg * (w / 2 + .3), y - .16, z0, .42, 1.95, cell=.052, rz=sg * -32)
        bush(-.42, y - .04, z0, .16, 9, .13, .035, 5, .075, .12, CLD); lathe(.4, y - .04, z0, [(0, 0), (.05, 0), (.085, .07), (.07, .15), (.03, .19), (.028, .25), (.045, .29), (.038, .29), (0, .27)], CLA); kanaka(.1, y - .05, z0, 1.2, 200)
    else:
        box(0, gy, z0, .02, .03, h - .02, BLK, .003); box(0, gy, z0 + h * .5, w, .03, .02, BLK, .003)

# ───────────────────────── slice by slice ─────────────────────────
B = R - .28  # back edge of furniture against the wall
# 0 ── the kanaba: a long wooden sofa, turned arms, mashrabiya back, plain linen
at(0, 0, B); w = 2.9
for x in (-w / 2, w / 2):
    for y in (-.02, -.94): leg(x * .985, y, .36, .036); lathe(x * .985, y, .36, [(.03, 0), (.036, .04), (.024, .1), (.036, .2), (.024, .3), (.034, .34), (.034, .38), (0, .38)], WAZ)
    for i in range(7): spindle(x * .985, -.14 - i * .115, .4, .017, .3)
    box(x * .985, -.48, .7, .075, 1.06, .045, WAL, .018)
box(0, -.48, .3, w, .98, .07, WAL, .01); box(0, -.96, .22, w - .06, .03, .1, WAL, .008); mash(0, .0, .38, w - .08, .66, cell=.06); box(0, 0, 1.03, w + .04, .07, .05, WAL, .018)
for i, x in enumerate((-.92, 0, .92)): soft(x, -.47, .36, .95, .9, .17, LIN, 7, seed=i); soft(x, -.15, .5, .9, .22, .46, LIN, 4.2, rx=-11, seed=i + 5)
for x, m, s, r in ((-1.18, ORA, .44, 14), (-.84, LIG, .4, -9), (1.2, CLO, .44, -12), (.86, LIN, .38, 8)): soft(x, -.36, .52, s, .17, s, m, rx=-20, rz=r, pinch=.1, seed=x)
# brass tray table with tea, clay jug
at(0, 0, 2.32)
for i in range(6): a = i * math.pi / 3; b = a + math.pi * .62; tube([(.34 * math.cos(a), .34 * math.sin(a), 0), (.34 * math.cos(b), .34 * math.sin(b), .4)], .013, WAL, smooth=False)
torus(0, 0, .2, .2, .009, WAL); tray(0, 0, .4, .56); teapot(-.12, .08, .407, 1.25, 25)
for x, y in ((.12, -.14), (.24, .06), (-.02, -.26), (-.3, -.1)): tea(x, y, .41)
lathe(.2, .28, .406, [(0, 0), (.045, 0), (.07, .05), (.055, .11), (.025, .14), (.035, .17), (.03, .17), (0, .15)], CLA); box(-.3, .2, .406, .2, .14, .02, LIG, .002, rz=20)
at(0, -1.2, 2.5); lantern(0, 0, 2.5, .15, .36, 7, HT + .24); at(0, 1.2, 2.5); lantern(0, 0, 2.62, .15, .36, 7, HT + .24); at(0, 0, 1.95); lantern(0, 0, 2.75, .11, .27, 4, HT + .24)
# the LED sign: the CITY/Boys logo exactly as in the brand book, standing off the wall on pins
def sign(w=2.25, z=2.2):
    import json
    from fontTools.svgLib.path import parse_path
    from fontTools.pens.recordingPen import RecordingPen
    d = json.load(open(TEX + 'wordmark.json')); W, H = [float(v) for v in d['viewBox'].split()[2:]]; k = w / W; pen = RecordingPen(); [parse_path(p['d'], pen) for p in d['paths']]; loops, cur = [], []
    for op, ar in pen.value:
        if op == 'moveTo': cur = [ar[0]]
        elif op == 'lineTo': cur.append(ar[0])
        elif op == 'curveTo': p0, (p1, p2, p3) = cur[-1], ar; cur += [tuple((1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * p1[i] + 3 * (1 - t) * t * t * p2[i] + t ** 3 * p3[i] for i in (0, 1)) for t in [n / 8 for n in range(1, 9)]]
        elif op == 'qCurveTo': p0, (p1, p2) = cur[-1], ar[-2:]; cur += [tuple((1 - t) ** 2 * p0[i] + 2 * (1 - t) * t * p1[i] + t * t * p2[i] for i in (0, 1)) for t in [n / 8 for n in range(1, 9)]]
        elif op in ('closePath', 'endPath') and len(cur) > 2: loops.append(cur); cur = []
    c = bpy.data.curves.new('sign', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = .011; c.materials.append(NEO)
    for l in loops:
        if math.dist(l[0], l[-1]) < .01: l = l[:-1]
        sp = c.splines.new('POLY'); sp.points.add(len(l) - 1); sp.use_cyclic_u = True
        for p, q in zip(sp.points, l): p.co = ((q[0] - W / 2) * k, (H / 2 - q[1]) * k, 0, 1)
    o = bpy.data.objects.new('sign', c); COL.objects.link(o); o.matrix_world = frame @ T(0, 0, z, 90)
    for x in (-.93, -.3, .2, .86): cyl(x, .01, z + .12, .005, .24, CHR, rx=-90)
at(0, 0, R - .27); sign(); lamp(0, -.4, 2.2, 16, .6, (1, .76, .52))
# 0.5 lantern on the floor stand · 11.5 palm
def floor_lantern(k):
    at(k, 0, B - .02); lathe(0, 0, 0, [(0, 0), (.17, 0), (.17, .02), (.06, .05), (.02, .08), (.014, .3), (.024, .34), (.014, .38), (.014, .9), (.024, .94), (.014, .98), (.014, 1.18), (.05, 1.22), (0, 1.23)], BRA); lantern(0, 0, 1.27, .17, .42, 12)
floor_lantern(.5); at(11.5, 0, B - .1); palm(0, 0, 2.05, 15, .85, .27, .46, 3)

# 1 ── low carved cabinet: turntable, brass radio horn, records
def cabinet(w, h, d=.44, doors=4, legh=.14):
    y = -d / 2
    for x in (-w / 2 + .05, w / 2 - .05):
        for yy in (-.05, -d + .05): leg(x, yy, legh, .026)
    box(0, y, legh, w, d, h - legh, WAL, .01); box(0, y - .01, h, w + .06, d + .05, .03, WAL, .01); box(0, -d - .005, legh, w, .012, .03, WAL, .003); dw = (w - .06) / doors
    for i in range(doors): x = -w / 2 + .03 + dw * (i + .5); mash(x, -d - .012, legh + .05, dw - .02, h - legh - .08, cell=.05, frame_w=.04, d=.024); ball(x + (dw / 2 - .035) * (1 if i % 2 == 0 else -1), -d - .034, legh + (h - legh) / 2, .011, BRA)
at(1, 0, B); cabinet(1.95, .72); z = .75
box(-.55, -.23, z, .47, .36, .075, WAL, .01); cyl(-.6, -.23, z + .075, .15, .012, CHR); cyl(-.6, -.23, z + .087, .148, .004, mat('vinyl', (.008, .008, .008), .22, coat=.6), seg=64); cyl(-.6, -.23, z + .0912, .05, .0012, ORA); cyl(-.38, -.12, z + .075, .02, .035, CHR); tube([(-.38, -.12, z + .115), (-.39, -.24, z + .115), (-.46, -.3, z + .1)], .0045, CHR); cyl(-.37, -.36, z + .075, .012, .01, CHR)
box(.1, -.22, z, .34, .22, .23, WAL, .03)  # old radio
plane(.045, -.3325, z + .125, .2, .15, mat('grille cloth', (.3, .24, .16), .95, bump=.7, bscale=500)); cyl(.215, -.33, z + .15, .028, .016, BRA, rx=90); cyl(.215, -.33, z + .075, .018, .016, BRA, rx=90)
bush(.72, -.2, z, .2, 14, .17, .045, 8, .09, .14, CLD); stack(.42, -.22, z, 3, .22, .16, 4)
for i, m in enumerate((ORA, PAP, LIG, CLO)): box(-.72 + i * .035, -.53 - i * .022, 0, .31, .006, .31, m, .001, rx=-14 + i)
# 1.5 ── clay water jars
at(1.5, 0, B - .05); J = [(0, 0), (.4, 0), (.75, .16), (1, .42), (.96, .62), (.6, .8), (.36, .86), (.34, .93), (.46, 1), (.4, 1), (.3, .92), (0, .85)]
lathe(-.1, .05, 0, [(a * .23, b * .78) for a, b in J], CLA, 56); lathe(.27, -.04, 0, [(a * .17, b * .5) for a, b in J], CLD, 56); lathe(.05, -.26, 0, [(a * .12, b * .32) for a, b in J], CLA, 48)
# 2 ── the desk
at(2, 0, B); box(0, -.34, .73, 1.7, .68, .04, WAL, .012); box(0, -.34, .62, 1.6, .6, .11, WAL, .008)
for x in (-.77, .77):
    for y in (-.06, -.62): leg(x, y, .64, .036)
for x in (-.5, 0, .5): box(x, -.645, .635, .44, .012, .08, WAL, .006); ball(x, -.662, .675, .011, BRA)
box(.02, -.2, .77, .22, .16, .012, BLK, .004); box(.02, -.15, .78, .04, .02, .14, BLK, .004); box(.02, -.19, .88, .66, .028, .4, PLB, .008); plane(.02, -.2055, 1.08, .635, .37, mat('edit', emit=1.5, tex='edit.png')); lamp(.02, -.32, 1.05, 1.5, .15, (1, .85, .7))
box(.02, -.44, .77, .38, .12, .012, CHR, .004); box(.32, -.43, .77, .06, .1, .022, PLB, .012); tea(.5, -.36, .772); stack(-.58, -.24, .77, 4, .25, .18, 9)
cyl(.68, -.2, .77, .075, .018, BRA); tube([(.68, -.2, .78), (.7, -.18, .98), (.66, -.24, 1.1), (.56, -.32, 1.12)], .006, BRA); lathe(.55, -.33, 1.03, [(.085, 0), (.075, .04), (.03, .085), (.012, .1), (0, .1)], BRA); ball(.55, -.33, 1.05, .026, GLO); lamp(.55, -.33, 1.0, 5, .03)
ahwa_chair(-.08, -.98, 186)
# 2.5 ── softbox
at(2.5, -.1, B - .15)
for a in (90, 210, 330): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); tube([(0, 0, .5), (.36 * c, .36 * s, .015)], .011, BLK, smooth=False); tube([(0, 0, .25), (.18 * c, .18 * s, .26)], .006, BLK, smooth=False)
cyl(0, 0, .22, .015, 1.62, BLK); box(0, -.02, 1.8, .1, .2, .12, PLB, .01)
def softbox(z, w=.56, h=.56, d=.28):
    bm = bmesh.new(); a = [bm.verts.new((x * .07, -.12, y * .07)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; b = [bm.verts.new((x * w / 2, -.12 - d, y * h / 2)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i])) for i in range(4)]; from_bm(bm, PLB, False, T(0, 0, z, -10)); plane(0, -.12 - d + .01, z, w - .02, h - .02, SOF, rx=-10)
    keep = tube([(x * w / 2, -.12 - d, y * h / 2) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], .008, PLB, smooth=False); keep.matrix_world = frame @ T(0, 0, z, -10)
softbox(1.86)
# 3 ── low bookshelf
at(3, 0, B); w, d = 1.9, .36
for x in (-w / 2, 0, w / 2): box(x, -d / 2, 0, .035, d, .93, WAZ, .005)
for z in (.05, .47, .91): box(0, -d / 2, z, w + .04, d, .03, WAL, .006)
box(0, -.01, .05, w, .015, .88, WAL, 0); books(-.91, -.2, -d / 2, .08, .35, 1, .24); books(.05, .52, -d / 2, .08, .35, 2, .24); books(-.6, -.05, -d / 2, .5, .35, 3, .24); books(.3, .92, -d / 2, .5, .35, 4, .24); lathe(-.78, -.18, .5, [(a * .13, b * .26) for a, b in J], CLA); kanaka(.14, -.2, .5, 1.5, 200); stack(.72, -.18, .08, 5, .26, .2, 5)
box(-.42, -.18, .94, .17, .075, .1, BLE, .012); box(-.42, -.18, 1.035, .16, .07, .018, CHR, .008); cyl(-.42, -.215, .985, .034, .055, CHR, rx=90); cyl(-.42, -.268, .985, .029, .006, LENS, rx=90); cyl(-.48, -.18, 1.05, .012, .014, CHR)
tray(.45, -.18, .94, .15, COP); lathe(.45, -.18, .945, [(0, 0), (.05, 0), (.06, .02), (.04, .09), (.02, .11), (.026, .14), (0, .15)], COP); stack(-.05, -.18, .94, 3, .24, .17, 11)
# 3.5 ── under the small window: plant
at(3.5, 0, B - .12); bush(0, 0, 0, .5, 16, .34, .085, 2, .22, .36)
# 4 ── the dikka (wooden bench), bag, skateboard
at(4, -.25, B); w = 1.45
for x in (-w / 2 + .04, w / 2 - .04):
    for y in (-.04, -.42): leg(x, y, .42, .032)
box(0, -.23, .42, w, .46, .04, WAL, .014); box(0, -.02, .82, w, .045, .06, WAL, .016)
for i in range(13): spindle(-w / 2 + .06 + i * (w - .12) / 12, -.02, .46, .018, .36)
soft(0, -.24, .455, w - .1, .4, .07, CLO, 8); soft(.45, -.13, .53, .38, .14, .38, LIN, rx=-18, rz=-8, pinch=.1, seed=2); z = stack(-.45, -.24, .525, 5, .28, .21, 12)
box(.06, -.24, .53, .3, .18, .2, BLE, .03); tube([(-.05, -.24, .72), (0, -.24, .82), (.12, -.24, .82), (.17, -.24, .72)], .009, BLE); box(.06, -.335, .56, .2, .02, .1, BLE, .01)
at(4, .88, B + .1); pts = [(.1 * math.cos(t * math.pi / 10), .3 + .1 * math.sin(t * math.pi / 10)) for t in range(11)] + [(-.1 * math.cos(t * math.pi / 10), -.3 - .1 * math.sin(t * math.pi / 10)) for t in range(11)]
M = T(0, -.12, .42, 74); flat(pts, 0, .012, OAK, .003, M); flat([(a * .97, b * .985) for a, b in pts], .0122, .001, ORA, 0, M)
for yy in (-.24, .24):
    for x in (-.075, .075): o = cyl(0, 0, 0, .026, .03, PAP, ry=90); o.matrix_world = frame @ M @ T(x - .015, yy, .05, 0, 90)
    o = box(0, 0, 0, .14, .03, .03, CHR); o.matrix_world = frame @ M @ T(0, yy, .035)
# 4.5 ── cinema camera on its tripod, looking into the room
at(4.5, 0, B - .32)
for a in (30, 150, 270): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); tube([(.04 * c, .04 * s, 1.18), (.22 * c, .22 * s, .62)], .02, OAK, smooth=False); tube([(.21 * c, .21 * s, .66), (.44 * c, .44 * s, .015)], .014, OAK, smooth=False); ball(.44 * c, .44 * s, .015, .02, RUB); ball(.21 * c, .21 * s, .64, .028, BRA)
cyl(0, 0, 1.16, .07, .05, BLK); lathe(0, 0, 1.2, [(0, 0), (.06, 0), (.06, .04), (.035, .06), (0, .06)], BLK); tube([(0, .03, 1.24), (.02, .2, 1.16), (.03, .42, 1.08)], .009, BLK, smooth=False)
box(0, .02, 1.26, .15, .32, .17, PLB, .012); box(.079, .02, 1.3, .006, .22, .09, CHR, .003); box(0, .24, 1.28, .1, .12, .13, PLB, .01); cyl(0, -.14, 1.345, .052, .16, PLB, rx=90); cyl(0, -.2, 1.345, .06, .03, CHR, rx=90); cyl(0, -.3, 1.345, .056, .012, LENS, rx=90); box(0, -.36, 1.265, .2, .07, .16, PLB, .008); box(0, -.4, 1.42, .2, .1, .008, PLB, .002, rx=-18); cyl(0, .12, 1.43, .1, .03, PLB, ry=90); cyl(0, -.06, 1.53, .1, .03, PLB, ry=90); tube([(0, -.12, 1.43), (0, -.12, 1.5), (0, .16, 1.5), (0, .16, 1.43)], .01, PLB, smooth=False); box(-.13, .0, 1.42, .12, .02, .08, PLB, .006, rz=-14); cyl(.0, -.401, 1.345, .064, .002, LENS, rx=90)
# 5 ── the ahwa corner: marble table, two bentwood chairs, tea and a closed tawla box
at(5, 0, B - .52); lathe(0, 0, 0, [(0, 0), (.2, 0), (.2, .02), (.1, .05), (.03, .1), (.024, .3), (.045, .36), (.024, .42), (.024, .66), (.1, .7), (0, .7)], BLK); cyl(0, 0, .7, .32, .028, MAR, seg=64); torus(0, 0, .714, .322, .008, BRA); box(-.06, .08, .729, .36, .2, .045, WAL, .006, rz=9); box(-.06, -.02, .745, .03, .008, .014, BRA, .002, rz=9); tea(.16, -.1, .731); tea(-.12, -.16, .731); lathe(.2, .1, .728, [(0, 0), (.03, 0), (.034, .03), (.03, .04), (0, .04)], BRA)
ahwa_chair(-.62, .02, 72); ahwa_chair(.62, .04, -76)
at(5.5, 0, B - .12); palm(0, 0, 2.1, 15, .6, .28, .5, 9)
# 6 ── under the big window: low majlis seat
at(6, 0, B - .02); box(0, -.24, 0, 2.1, .5, .12, WAL, .01); soft(-.52, -.24, .1, 1.04, .5, .22, LIG, 8); soft(.52, -.24, .1, 1.04, .5, .22, LIG, 8, seed=2)
for x, m, r in ((-.82, ORA, 10), (.78, LIN, -8)): soft(x, -.12, .3, .4, .15, .4, m, rx=-24, rz=r, pinch=.1, seed=x * 2)
floor_lantern(6.55)
# 7 ── console with the old television
at(7, 0, B); cabinet(1.5, .58, .44, 3)
box(-.08, -.22, .61, .62, .38, .46, WAL, .035); box(-.13, -.405, .65, .46, .03, .38, PLB, .03); soft(-.13, -.41, .665, .41, .03, .345, mat('tv', emit=1.5, tex='tv.png'), 7, wob=0) if False else plane(-.13, -.4215, .84, .4, .31, mat('tv', emit=1.3, tex='tv.png')); lamp(-.13, -.6, .84, 1.6, .15, (1, .9, .8))
for z in (.95, .87): cyl(.155, -.41, z, .022, .02, BRA, rx=90)
for i in range(6): box(.155, -.413, .68 + i * .022, .08, .008, .009, PLB, .001)
for a, b in ((-.24, .3), (.14, .32)): tube([(-.08, -.18, 1.07), (-.08 + a, -.16, 1.07 + b * .32)], .003, CHR, smooth=False); ball(-.08 + a, -.16, 1.07 + b * .32, .007, CHR)
stack(.48, -.22, .61, 5, .24, .19, 21); lathe(-.6, -.22, .61, [(a * .1, b * .24) for a, b in J], COP)
# 7.5 ── tall bookcase
at(7.5, 0, B + .04); w, d, h = .94, .34, 2.35
for x in (-w / 2, w / 2): box(x, -d / 2, 0, .04, d, h, WAZ, .006)
box(0, -.012, 0, w, .016, h, WAZ, 0); box(0, -d / 2 - .01, h, w + .1, d + .06, .05, WAL, .014); mash(0, -d + .01, .04, w - .05, .5, cell=.05, d=.024)
for i, z in enumerate((.55, .99, 1.43, 1.87)): box(0, -d / 2, z, w, d, .028, WAL, .004)
books(-.42, .12, -d / 2, .58, .33, 31, .23); lathe(.28, -.17, .58, [(a * .12, b * .3) for a, b in J], CLD); books(-.2, .43, -d / 2, 1.02, .34, 32, .23); lantern(-.32, -.18, 1.06, .07, .2, 1.6); books(-.42, .43, -d / 2, 1.46, .34, 33, .23); books(-.42, -.05, -d / 2, 1.9, .34, 34, .23); tray(.2, -.08, 2.09, .17, BRA).matrix_world = frame @ T(.2, -.06, 2.08, 78)
# 8 ── sideboard with the clapperboard and film reels
at(8, 0, B); cabinet(1.85, .66); z = .69
M = T(-.45, -.2, z, -14)
def on(o, x, y, zz, *r): o.matrix_world = frame @ M @ T(x, y, zz, *r) @ Matrix.Translation((0, 0, 0)); return o
b = box(-.45, -.2, z, .36, .016, .27, PLB, .004, rx=-14)
for i in range(3): on(plane(0, 0, 0, .3, .004, PAP), 0, -.0095, .07 + i * .062)
for i in range(6): on(plane(0, 0, 0, .031, .036, PAP), -.15 + i * .06, -.0125, .292, 0, 0, 0)
b = box(-.45, -.2, z, .36, .02, .04, PLB, .003); b.matrix_world = frame @ M @ T(0, 0, .272) @ Matrix.Translation((0, 0, .02))
def reel(x, y, z, r, m):
    global frame
    keep = frame.copy(); frame = frame @ T(x, y, z + r, 90 - 8)
    for dz in (-.02, .02):
        bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=False, radius=r, segments=72); outer = bm.edges[:]; holes = []
        for i in range(5): a = i * math.tau / 5; q = bmesh.ops.create_circle(bm, cap_ends=False, radius=r * .235, segments=28, matrix=Matrix.Translation((math.cos(a) * r * .58, math.sin(a) * r * .58, 0)))
        bmesh.ops.triangle_fill(bm, use_beauty=True, edges=bm.edges[:]); o = from_bm(bm, m, False, T(0, 0, dz)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .003
    cyl(0, 0, -.02, r * .27, .04, m); cyl(0, 0, -.017, r * .82, .034, mat('film', (.02, .013, .01), .3), seg=64); torus(0, 0, .02, r, .004, m); torus(0, 0, -.02, r, .004, m); frame = keep
reel(.2, -.16, z, .19, CHR); reel(.58, -.2, z, .145, BRA); tea(-.05, -.32, z + .002); stack(-.78, -.22, z, 4, .2, .16, 41)
# 8.5 ── under the other small window: jar and plant
at(8.5, .1, B - .1); lathe(0, 0, 0, [(a * .22, b * .62) for a, b in J], CLA, 56); bush(-.32, -.05, 0, .62, 11, .3, .03, 6, .15, .26, CLD, True)
# 9 ── the oud on its stand, a tabla, a small amp
at(9, -.32, B - .28)
def oud():
    global frame
    keep = frame.copy(); frame = frame @ T(0, 0, .13, -13); bm = bmesh.new(); n = 30; prof = [(.0, 0), (.09, .012), (.145, .05), (.178, .11), (.187, .17), (.178, .24), (.15, .32), (.11, .4), (.066, .47), (.026, .52)]
    face = [(x, z) for x, z in prof] + [(-x, z) for x, z in prof[::-1][:-1]]
    flat(face, 0, .006, mat('spruce', (.5, .3, .13), .35, var=.14, vscale=9, stretch=(14, 1, 1), coat=.4), .001, Matrix.Rotation(math.pi / 2, 4, 'X')); rows = []
    for x, z in prof: rows.append([bm.verts.new((x * math.cos(t * math.pi / 18), .001 + x * .92 * math.sin(t * math.pi / 18), z)) for t in range(19)])
    for a, b in zip(rows, rows[1:]):
        for i in range(18):
            try: f = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])); f.material_index = i % 2
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0004); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); o = from_bm(bm, WAZ); o.data.materials.append(OAK)
    for x, z, r in ((0, .3, .052), (-.065, .19, .022), (.065, .19, .022)): cyl(x, -.0062, z, r, .0012, EBO, rx=90); torus(x, -.0075, z, r + .004, .0025, EBO, rx=90)
    box(0, -.012, .075, .13, .012, .014, EBO, .003); box(0, -.004, .5, .044, .02, .24, EBO, .005); o = box(0, .03, .735, .036, .02, .2, WAZ, .004, rx=-68)
    for i in range(5): cyl(-.034, .055 + i * .03, .748 + i * .012, .0035, .068, EBO, ry=90)
    for i in range(6): tube([(-.014 + i * .0056, -.018, .082), (-.011 + i * .0044, -.0155, .74)], .0006, CHR, smooth=False)
    frame = keep
    for x in (-.13, .13): tube([(x, -.16, .012), (x, -.1, .11), (x * .9, .02, .13), (x, .2, .012)], .009, WAL, smooth=False)
    tube([(-.13, -.02, .125), (.13, -.02, .125)], .008, WAL, smooth=False); tube([(0, .02, .13), (0, .17, .5)], .008, WAL, smooth=False)
oud()
at(9, .16, B - .25); lathe(0, 0, 0, [(0, 0), (.09, 0), (.095, .015), (.062, .1), (.05, .18), (.06, .22), (.118, .3), (.13, .36), (.13, .42), (.124, .425), (0, .425)], COP, 48); torus(0, 0, .418, .126, .009, CHR); cyl(0, 0, .422, .116, .004, CER)
at(9, .66, B - .16); box(0, 0, 0, .52, .27, .5, BLE, .02); plane(0, -.137, .215, .45, .34, mat('amp cloth', (.075, .06, .046), .95, bump=.7, bscale=500)); box(0, -.13, .4, .45, .018, .06, BRA, .004); [cyl(-.17 + i * .068, -.138, .43, .013, .016, PLB, rx=90) for i in range(6)]; tube([(-.1, 0, .5), (-.08, 0, .53), (.08, 0, .53), (.1, 0, .5)], .011, BLE); lathe(.02, .0, .5, [(a * .07, b * .2) for a, b in J], CLA)
# 9.5 ── leather pouf
at(9.5, 0, B - .28); soft(0, 0, .0, .66, .66, .4, LEA, 3.4, seed=4); torus(0, 0, .2, .325, .006, CLO); cyl(0, 0, .392, .035, .012, LEA)
# 10 ── the director's chair and an eight-sided table with film cans
at(10, -.38, B - .42)
for x in (-.28, .28):
    box(x, -.02, .0, .035, .46, .03, WAL, .006); box(x, -.02, .62, .05, .46, .028, WAL, .01); box(x, .18, .62, .03, .03, .38, WAZ, .005)
    for y in (-.2, .17): box(x, y, .4, .03, .03, .23, WAZ, .005)
    box(x, -.02, .4, .03, .42, .03, WAL, .005)
for y in (-.19, .15): tube([(-.28, y, .03), (.28, y, .41)], .014, WAL, smooth=False); tube([(.28, y + .025, .03), (-.28, y + .025, .41)], .014, WAL, smooth=False)
soft(0, -.02, .4, .54, .42, .035, ORA, 9); soft(0, .185, .76, .6, .022, .2, ORA, 9)
at(10, .52, B - .33); octagon(0, 0, .25, .5)
for i, m in enumerate((CHR, COP, CHR)): lathe(.02 * (i % 2), 0, .5 + i * .036, [(0, 0), (.145, 0), (.148, .004), (.148, .018), (.152, .019), (.152, .03), (.148, .034), (0, .034)], m, 56)
tea(.0, .0, .61)
# 10.5 plant
at(10.5, 0, B - .1); bush(0, 0, 0, .75, 20, .34, .085, 12, .24, .42, CLD)
# 11 ── the tableya: low round table, coffee set, floor cushions
at(11, 0, B - .42); cyl(0, 0, .3, .5, .035, WAL, seg=72); [leg(.33 * math.cos(a), .33 * math.sin(a), .3, .034) for a in (math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4)]
tray(-.05, -.02, .336, .27, COP); kanaka(-.1, .06, .345, 1.35, 150); kanaka(.04, .1, .345, 1.05, 60)
for x, y in ((-.14, -.1), (0, -.13), (.1, -.02)): lathe(x, y, .343, [(0, 0), (.018, 0), (.03, .03), (.032, .045), (.029, .045), (.026, .03), (0, .008)], CER, 28); lathe(x, y, .341, [(0, 0), (.03, 0), (.05, .008), (.048, .01), (.03, .004), (0, .004)], CER, 28)
stack(.33, .1, .335, 3, .2, .15, 51)
for x, m, r in ((-.74, LIG, 12), (.76, CLO, -14)): soft(x, .02, 0, .52, .52, .17, m, 5, rz=r, seed=x); soft(x, .2, .15, .44, .16, .42, LIN if x < 0 else ORA, rx=-16, rz=r * .5, pinch=.1, seed=x * 3)

# ── the gallery lights: a track and a warm pool of light where every photo hangs ──
at(0); torus(0, 0, HT - .035, 3.35, .014, BLK, seg=160)
for k in range(12):
    at(k); a = 3.35; p = Vector((0, a, HT - .16)); tgt = Vector((0, R, 1.95)); q = (tgt - p).to_track_quat('Z', 'Y').to_matrix().to_4x4(); cyl(0, a, HT - .1, .01, .08, BLK)
    keep = frame.copy(); frame = frame @ Matrix.Translation(p) @ q; lathe(0, 0, -.07, [(0, 0), (.036, 0), (.04, .01), (.044, .15), (.04, .15), (.034, .06), (0, .05)], BLK, 28); cyl(0, 0, -.015, .03, .003, GLO); frame = keep
    if k not in (0, 6): spot((0, a, HT - .13), (0, R, 1.8), 120, 62, .9)
    if k == 0: spot((-.7, 2.6, HT + .05), (-.7, B - .5, .5), 120, 75, .9); spot((.7, 2.6, HT + .05), (.7, B - .5, .5), 120, 75, .9)
at(0); lamp(0, 0, HT + .12, 58, .9, (1, .84, .68))
for k in range(12): at(k + .5); lamp(0, 1.9, HT + .1, 14, .5, (1, .78, .56))
if DAY:  # the lamps go down, the sun comes in through the big window and lands on the rug
    for o in S.objects:
        if o.type == 'LIGHT': o.data.energy *= .16 if o.data.type == 'POINT' else .3
    for name, k in (('lamp glow', .3), ('cove', .3), ('neon', .8), ('softbox', 1.2)):
        for n in MATS[name].node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value *= k
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 15; l.angle = math.radians(.8); l.color = (1, .85, .66); o = bpy.data.objects.new('sun', l); COL.objects.link(o); o.matrix_world = Vector((.42, 1, -.62)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    for k, (w, h, z0) in WINDOWS.items():  # the sky, as a soft light in each window
        at(k); l = bpy.data.lights.new('sky', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = w * .95, h * .92; l.energy = 330 if k == 6 else 130; l.color = (.9, .95, 1); o = bpy.data.objects.new('sky', l); COL.objects.link(o); o.matrix_world = frame @ T(0, R + .38, z0 + h * .48) @ Matrix.Rotation(-math.pi / 2, 4, 'X'); o.visible_camera = False; o.visible_glossy = False
    at(0); lamp(0, 0, HT + .12, 210, 1.2, (1, .96, .9))
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True
for n in S.world.node_tree.nodes:
    if n.type == 'BACKGROUND': n.inputs[0].default_value = (.5, .55, .6, 1) if DAY else (.012, .013, .018, 1); n.inputs[1].default_value = 1

def as_distance():
    dm = bpy.data.materials.new('distance'); dm.use_nodes = True; nt = dm.node_tree; nt.nodes.clear(); cd, em, mo = nt.nodes.new('ShaderNodeCameraData'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(cd.outputs['View Distance'], em.inputs[1]); nt.links.new(em.outputs[0], mo.inputs[0])
    S.view_layers[0].material_override = dm; S.world.node_tree.nodes.clear(); S.cycles.pixel_filter_type = 'BOX'; S.cycles.filter_width = .01; S.view_settings.view_transform = 'Raw'; S.view_settings.look = 'None'; S.view_settings.exposure = 0; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'
    S.cycles.samples = 1

# ───────────────────────── pictures ─────────────────────────
if __name__ == '__main__':
    mode, *a = sys.argv[1:]; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; c = S.cycles; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); COL.objects.link(co); S.camera = co; cam.clip_start = .02
    c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 6; c.sample_clamp_indirect = 4; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.caustics_reflective = False; c.caustics_refractive = False; c.blur_glossy = .5
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = float(os.environ.get('EXPOSURE', 1.05)); S.render.image_settings.file_format = 'PNG'; S.render.use_persistent_data = True
    front = mode == 'front' or 'front' in a; a = [v for v in a if v != 'front']; yaw = 0; pos = (0, -float(os.environ.get('FROM', START)) if front else 0, EYE)
    if mode == 'views':
        out, W, spp = a[0], int(a[1]), int(a[2]); H = round(W * .5625); cam.lens_unit = 'FOV'; cam.angle = math.radians(80); S.render.resolution_x, S.render.resolution_y, c.samples, c.use_denoising = W, H, spp, True
        for y in a[3].split(','):
            yaw = float(y); co.matrix_world = Matrix.Translation(pos) @ Matrix.Rotation(-math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.pi / 2 - .04, 4, 'X'); S.render.filepath = f'{os.path.abspath(out)}-{y}.png'; bpy.ops.render.render(write_still=True)
        sys.exit()
    if mode in ('walk', 'walkdepth', 'slices'):  # what the site uses: every step of the walk in, then the room from the middle in sharp slices
        out = os.path.abspath(a[0]); os.makedirs(out, exist_ok=True); spp = int(a[1]) if len(a) > 1 else 16; only = [int(v) for v in a[2].split(',')] if len(a) > 2 else None; c.samples = spp; c.use_denoising = mode != 'walkdepth'; S.render.resolution_percentage = 100
        if mode == 'slices':
            cam.type = 'PANO'; t = cam if hasattr(cam, 'panorama_type') else cam.cycles; t.panorama_type = 'EQUIRECTANGULAR'; k = SLICE_W / 45; pad = 16 / k  # 16 pixels of overlap on each side
            t.latitude_min, t.latitude_max = math.radians(SLICE_LAT[0]), math.radians(SLICE_LAT[1]); S.render.resolution_x, S.render.resolution_y = SLICE_W + 32, round((SLICE_LAT[1] - SLICE_LAT[0]) * k); co.matrix_world = Matrix.Translation((0, 0, EYE)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
            for n in only or [4, 3, 5, 2, 6, 1, 7, 0]:
                if os.path.exists(f'{out}/{n}.png'): continue
                t.longitude_min, t.longitude_max = math.radians(-180 + n * 45 - pad), math.radians(-135 + n * 45 + pad); S.render.filepath = f'{out}/{n}.png'; bpy.ops.render.render(write_still=True); print('slice', n, flush=True)
        else:
            cam.lens_unit = 'FOV'; cam.sensor_fit = 'HORIZONTAL'; cam.angle = 2 * math.atan(WALK_TAN[0]); S.render.resolution_x, S.render.resolution_y = (WALK_W, round(WALK_W * WALK_TAN[1] / WALK_TAN[0])) if mode == 'walk' else (1120, round(1120 * WALK_TAN[1] / WALK_TAN[0]))
            if mode == 'walkdepth': as_distance()
            for n in only or range(WALK_N):
                f = f'{out}/{n:02d}' + ('.exr' if mode == 'walkdepth' else '.png')
                if os.path.exists(f): continue
                co.matrix_world = Matrix.Translation((0, -START * (1 - n / (WALK_N - 1)), EYE)) @ Matrix.Rotation(math.pi / 2 - .04, 4, 'X'); S.render.filepath = f; bpy.ops.render.render(write_still=True); print('step', n, flush=True)
        sys.exit()
    if mode == 'view':
        yaw, out, W, spp = float(a[0]), a[1], int(a[2]) if len(a) > 2 else 960, int(a[3]) if len(a) > 3 else 32; cam.lens_unit = 'FOV'; cam.angle = math.radians(80); H = round(W * .5625); co.matrix_world = Matrix.Translation(pos) @ Matrix.Rotation(-math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.pi / 2 - .04, 4, 'X')
    else:
        out, W, spp = a[0], int(a[1]) if len(a) > 1 else 2048, int(a[2]) if len(a) > 2 else 32; lon = FRONT_LON if front else 180; H = round(W * LAT / lon); cam.type = 'PANO'
        t = cam if hasattr(cam, 'panorama_type') else cam.cycles; t.panorama_type = 'EQUIRECTANGULAR'; t.latitude_min, t.latitude_max, t.longitude_min, t.longitude_max = -math.radians(LAT), math.radians(LAT), -math.radians(lon), math.radians(lon); co.matrix_world = Matrix.Translation(pos) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    if mode == 'depth':  # paint everything with its distance from the camera, and save the raw numbers
        as_distance(); spp = 1; out = a[0].replace('.npy', '.exr')
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, 100; c.samples = spp; c.use_denoising = mode != 'depth'
    try: c.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: print('no denoiser', e)
    S.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
    if mode == 'depth':
        import numpy as np
        im = bpy.data.images.load(S.render.filepath); im.colorspace_settings.name = 'Non-Color'; px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px); d = px.reshape(H, W, 4)[::-1, :, 0].copy(); d[d < .01] = 12; np.save(a[0], np.minimum(d, 12)); print('depth', d.min(), d.max(), d.mean())
