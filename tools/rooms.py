"""Draws the nine rooms of the Who We Are building in the flat style of the city: modern studios, dark with light tools by
day, lit yellow with black tools at night, one orange thing in each.   python tools/rooms.py  ->  assets/images/who/*.svg
Letters are colours: a = the tool, s = its second shade, m = middle, d = far back, c = the room itself, p = wall panel, o = orange."""
import math, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = ROOT + '/assets/images/who/'; F = 354
DAY = dict(c='#1c1b1a', p='#262422', f='#33302d', a='#f2eee6', s='#c9c4bb', m='#8b857d', d='#45423e', o='#ff5411')
NIGHT = dict(c='#efd48f', p='#e8ca7e', f='#cfae5e', a='#14120f', s='#403725', m='#8f733a', d='#cfb06a', o='#ff5411')
R = lambda c, x, y, w, h, r=0: f'<rect class="{c}" x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"/>'
C = lambda c, x, y, r: f'<circle class="{c}" cx="{x}" cy="{y}" r="{r}"/>'
O = lambda c, x, y, a, b: f'<ellipse class="{c}" cx="{x}" cy="{y}" rx="{a}" ry="{b}"/>'
D = lambda c, d: f'<path class="{c}" d="{d}"/>'
Q = lambda c, w, d: f'<path class="{c}l" stroke-width="{w}" d="{d}"/>'
G = lambda s, x=0, y=0, k=1, a=0: f'<g transform="translate({x} {y})' + (f' scale({k})' if k != 1 else '') + (f' rotate({a})' if a else '') + f'">{s}</g>'
def tripod(x, y, w=52): return R('a', x - 21, y, 42, 11, 3) + R('s', x - 12, y + 11, 24, 13, 3) + Q('s', 4, f'M{x - 14} {y + 6}L{x - 58} {y + 34}') + Q('s', 8, f'M{x} {y + 22}V{F - 8}') + Q('a', 8, f'M{x - 6} {y + 22}L{x - w} {F}M{x + 6} {y + 22}L{x + w} {F}') + Q('a', 4, f'M{x - w * .5} {(y + F) / 2 + 12}L{x} {(y + F) / 2 + 30}L{x + w * .5} {(y + F) / 2 + 12}')
stand = lambda c, x, y, w=24: Q(c, 5, f'M{x} {y}V{F}M{x - w} {F}L{x} {F - 30}L{x + w} {F}')
def desk(x, w, y=262): return R('a', x, y, w, 10, 5) + Q('a', 6, f'M{x + 26} {y + 10}L{x + 14} {F}M{x + 26} {y + 10}L{x + 42} {F}M{x + w - 26} {y + 10}L{x + w - 14} {F}M{x + w - 26} {y + 10}L{x + w - 42} {F}')
def plant(x, c, k=1): return G(D(c, 'M-22 -58h44l-6 58h-32z') + ''.join(Q(c, 4, f'M0 -56Q{a * .2} {-80 - h * .4} {a} {-70 - h}') + G(D(c, 'M0 24C-27 10 -25 -20 0 -32C25 -20 27 10 0 24z') + Q('c', 2.5, 'M0 20V-16M0 6L12 -4M0 6L-12 -4'), a, -70 - h, 1, r) for a, h, r in ((-36, 52, -38), (2, 104, 0), (38, 68, 38))), x, F, k)

def creatives():
    wall = ''.join(R('o' if (i, j) in ((1, 0), (3, 2)) else 'md'[(i + j) % 2], 42 + i * 31, 62 + j * 31, 25, 25, 3) for i in range(4) for j in range(3))
    lamp = O('m', 288, F - 2, 24, 5) + Q('m', 6, f'M288 {F - 4}V150Q288 74 232 74Q210 74 210 98') + D('o', 'M172 134a38 38 0 0 1 76 0z') + O('a', 210, 135, 24, 4)
    sofa = Q('s', 6, f'M56 306L50 {F}M264 306L270 {F}') + R('s', 40, 206, 240, 84, 14) + R('a', 54, 196, 104, 76, 13) + R('a', 162, 196, 104, 76, 13) + R('s', 28, 230, 32, 78, 12) + R('s', 260, 230, 32, 78, 12) + R('a', 52, 260, 216, 30, 9) + R('s', 52, 288, 216, 20, 5) + G(R('o', -20, -20, 40, 40, 7), 92, 240, 1, -9) + G(R('m', -18, -18, 36, 36, 7), 236, 242, 1, 8)
    return wall + lamp + sofa
def producers():  # wider: on phones this room is as wide as the building
    rows = [('m', 74, 70), ('o', 104, 62), ('s', 134, 86), ('m', 88, 54), ('o', 176, 60)]
    scr = R('a', 50, 48, 220, 122, 9) + R('c', 57, 55, 206, 108, 4) + ''.join(R('d', 68, 70 + i * 18, 184, 2) for i in range(5)) + ''.join(R(c, x, 66 + i * 18, w, 10, 5) for i, (c, x, w) in enumerate(rows)) + R('a', 166, 60, 2.5, 98) + C('a', 167, 61, 4.5)
    lap = R('a', 92, 206, 92, 54, 5) + R('c', 98, 212, 80, 42, 2) + R('m', 106, 220, 40, 5, 2) + R('m', 106, 230, 56, 5, 2) + R('o', 106, 240, 26, 5, 2) + R('s', 82, 257, 112, 6, 3)
    top = R('o', 210, 240, 18, 22, 4) + Q('o', 4, 'M228 246q9 0 9 6t-9 6') + Q('s', 5, 'M276 262V204L240 188') + R('a', 222, 180, 34, 9, 4) + R('s', 264, 257, 26, 6, 3) + R('s', 40, 252, 34, 10, 2) + R('m', 44, 243, 28, 9, 2)
    side = plant(-68, 'm', 1) + stand('m', 377, 170, 26) + G(R('m', -46, -34, 92, 68, 8) + R('d', -38, -26, 76, 52, 4), 377, 140, 1, 8)
    return G(side + scr + desk(20, 280) + R('s', 216, 272, 56, 22, 3) + lap + top, 126, -20, 1.09)
def directors():
    mon = stand('m', 86, 160, 30) + R('s', 24, 82, 124, 82, 8) + R('c', 31, 89, 110, 68, 4) + Q('m', 3, 'M42 110V100H56M116 100H130V110M130 136V146H116M56 146H42V136') + Q('m', 2.5, 'M80 123H92M86 117V129') + C('o', 122, 108, 0) + C('o', 48, 0, 0) + R('o', 102, 104, 20, 8, 4)
    ch = Q('s', 7, f'M176 262L262 {F}M264 262L178 {F}') + Q('a', 7, f'M178 134V262M262 134V262') + R('o', 168, 134, 104, 44, 6) + R('a', 160, 200, 34, 9, 4) + R('a', 246, 200, 34, 9, 4) + R('a', 166, 250, 108, 17, 6) + Q('a', 5, f'M170 {F}H190M250 {F}H270')
    return mon + ch
def photographers():
    soft = stand('m', 72, 150, 26) + G(D('m', 'M-24 -56L24 -56L56 -24L56 24L24 56L-24 56L-56 24L-56 -24z') + D('d', 'M-20 -47L20 -47L47 -20L47 20L20 47L-20 47L-47 20L-47 -20z') + C('m', 0, 0, 13), 76, 112, 1, -8)
    cam = tripod(212, 246) + R('s', 262, 160, 28, 86, 10) + R('a', 142, 164, 138, 82, 11) + D('a', 'M182 166L190 146H234L242 166z') + R('s', 196, 139, 32, 7, 2) + R('s', 154, 156, 26, 9, 3) + R('o', 268, 154, 14, 7, 3) + C('c', 212, 205, 37) + C('s', 212, 205, 32) + C('c', 212, 205, 25) + C('o', 212, 205, 13) + C('c', 212, 205, 5) + R('c', 152, 176, 16, 5, 2) + C('m', 256, 180, 5)
    return soft + cam
def cinema():  # a digital cinema camera: box body, battery, top handle and monitor, lens, matte box, rods
    led = stand('m', 58, 140, 24) + G(R('m', -36, -30, 72, 60, 6) + ''.join(R('d', -30 + i * 21, -24 + j * 17, 17, 13, 2) for i in range(3) for j in range(3)), 60, 108, 1, -7)
    cam = (tripod(176, 226, 50) + R('s', 112, 146, 20, 58, 5) + R('m', 116, 154, 4, 42, 2) + R('a', 134, 136, 88, 78, 7) + Q('a', 8, 'M146 138V116H206V138') + R('a', 138, 108, 76, 12, 6)
        + Q('s', 5, 'M204 110V94') + R('s', 172, 48, 74, 48, 6) + R('c', 178, 54, 62, 36, 3) + Q('m', 2.5, 'M186 66V61H194M224 61H232V66M232 78V83H224M194 83H186V78') + C('o', 209, 72, 4.5)
        + R('c', 144, 148, 38, 22, 3) + R('o', 149, 153, 16, 4, 2) + R('m', 149, 161, 26, 4, 2) + C('m', 194, 154, 4) + C('m', 206, 154, 4) + ''.join(R('m', 146 + i * 9, 180, 4, 24, 2) for i in range(5)) + C('c', 204, 190, 10) + C('o', 204, 190, 5)
        + R('s', 122, 214, 104, 8, 3) + Q('s', 4, 'M222 218H288') + R('s', 222, 150, 14, 50, 3) + R('a', 236, 146, 28, 58, 4) + R('m', 243, 146, 4, 58) + R('m', 253, 146, 4, 58) + D('a', 'M264 144L290 128V222L264 206z') + R('o', 288, 126, 7, 98, 3) + D('s', 'M264 140L298 108L302 113L270 146z') + C('s', 242, 214, 9) + C('c', 242, 214, 3))
    return led + G(cam, 9, 26, .93)
def content():
    tube = R('d', 26, 58, 20, F - 58, 10) + R('o', 32, 66, 8, F - 82, 4)
    tab = Q('m', 6, f'M100 292V{F}M74 {F}H126') + R('m', 62, 284, 78, 9, 4) + R('m', 86, 278, 28, 7, 3) + Q('m', 5, 'M100 280V262M78 226V236Q78 262 100 262Q122 262 122 236V226') + R('a', 84, 186, 32, 58, 16) + Q('c', 3, 'M84 208H116M84 218H116M84 228H116')
    ring = stand('s', 220, 214, 34) + f'<circle class="sl" cx="220" cy="136" r="72" stroke-width="26"/><circle class="al" cx="220" cy="136" r="72" stroke-width="14"/>' + R('a', 193, 84, 54, 104, 11) + R('c', 198, 90, 44, 92, 7) + D('o', 'M211 120V152L236 136z') + R('m', 206, 168, 28, 4, 2) + R('s', 206, 188, 28, 12, 3)
    return tube + tab + G(ring, -8, 0)
def styling():
    tee = lambda x, c, l=206: D(c, f'M{x - 9} 112L{x - 23} 120L{x - 31} 146L{x - 20} 151V{l}Q{x} {l + 5} {x + 20} {l}V151L{x + 31} 146L{x + 23} 120L{x + 9} 112Q{x} 122 {x - 9} 112z')
    hang = ''.join(Q('m', 3, f'M{x} 96q6 2 0 8L{x - 16} 114M{x} 104L{x + 16} 114') for x in (60, 104, 148, 190))
    trous = D('m', 'M174 112H206L208 268H193L190 146L187 268H172z'); coat = D('a', 'M52 112L38 122L32 268Q60 276 88 268L82 122L68 112L60 128z') + Q('c', 2.5, 'M60 128V270M60 128L50 146M60 128L70 146') + R('c', 42, 206, 11, 3) + R('c', 68, 206, 11, 3)
    rail = Q('a', 7, f'M24 {F}V96H222V{F}') + Q('s', 6, f'M24 330H222') + R('m', 44, 316, 34, 14, 5) + R('o', 84, 316, 34, 14, 5) + R('s', 150, 304, 44, 26, 3)
    mir = D('s', f'M236 {F}V122a33 33 0 0 1 66 0V{F}z') + D('p', f'M243 {F - 8}V122a26 26 0 0 1 52 0V{F - 8}z') + D('d', 'M243 214L295 150V178L243 242z') + D('d', 'M243 256L295 192V200L243 264z')
    return mir + hang + trous + tee(148, 's', 220) + coat + tee(104, 'o') + rail
def art():
    wall = R('m', 30, 58, 58, 78, 3) + R('c', 35, 63, 48, 68, 2) + D('m', 'M35 131V112L52 90L64 106L70 99L83 116V131z') + R('d', 98, 58, 42, 36, 3) + R('d', 98, 100, 42, 36, 3) + C('m', 119, 76, 10) + ''.join(R(c, 152 + i * 19, 58, 14, 14, 3) for i, c in enumerate('asmo'))
    disp = R('s', 158, 236, 24, 22) + R('s', 136, 256, 68, 7, 3) + R('a', 96, 146, 148, 94, 8) + R('c', 103, 153, 134, 76, 3) + C('o', 150, 190, 24) + D('s', 'M160 222L188 172L216 222z') + R('m', 110, 160, 7, 7, 2) + R('m', 110, 172, 7, 7, 2) + R('m', 110, 184, 7, 7, 2)
    top = Q('s', 5, 'M280 262V178L246 122') + G(R('a', -20, -6, 40, 12, 6), 244, 122, 1, 24) + R('s', 268, 257, 26, 6, 3) + ''.join(G(R(c, -5, -42, 11, 42, 2), 54, 262, 1, a) for c, a in (('m', -42), ('s', -21), ('o', 0), ('a', 21)))
    return wall + desk(20, 280) + R('s', 48, 272, 58, 22, 3) + disp + top
def grooming():
    mir = R('d', 86, 40, 148, 186, 74) + R('a', 94, 48, 132, 170, 66) + R('c', 104, 58, 112, 150, 56) + D('p', 'M106 150L190 72Q206 88 212 104L118 190Q107 172 106 150z') + R('m', 54, 96, 9, 76, 4) + R('m', 257, 96, 9, 76, 4) + R('m', 48, 124, 21, 14, 3) + R('m', 251, 124, 21, 14, 3)
    kit = R('s', 60, 232, 18, 30, 4) + R('m', 64, 220, 10, 12, 2) + R('o', 86, 240, 26, 22, 5) + R('a', 88, 232, 22, 8, 3) + R('s', 120, 226, 14, 36, 3) + Q('m', 3, 'M127 226V218H138') + O('s', 176, 258, 22, 5) + Q('a', 3, 'M168 256L160 222M176 255V214M184 256L192 222') + D('a', 'M212 214h40q12 0 12 11t-12 11h-12l6 26h-15l-6 -26h-13q-10 0 -10 -11t10 -11z') + R('s', 258, 217, 10, 16, 2) + C('o', 224, 225, 5)
    return mir + desk(20, 280) + R('s', 48, 272, 58, 22, 3) + R('s', 214, 272, 58, 22, 3) + kit

ROOMS = dict(creatives=creatives, producers=producers, directors=directors, photographers=photographers, cinema=cinema, content=content, styling=styling, art=art, grooming=grooming)
for key, draw in ROOMS.items():
    W, H = (600, 424) if key == 'producers' else (320, 410)
    for night, col in ((0, DAY), (1, NIGHT)):
        s = draw(); fl = F + (7 if key == 'producers' else 0) - 6; use = col
        css = ''.join(f'.{k}{{fill:{v}}}' for k, v in use.items() if f'class="{k}"' in s) + ''.join(f'.{k}l{{fill:none;stroke:{v};stroke-linecap:round;stroke-linejoin:round}}' for k, v in use.items() if f'class="{k}l"' in s)
        open(f'{OUT}{key}{"-night" if night else ""}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W * 2}" height="{H * 2}" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice"><style>{css}</style><path fill="{col["c"]}" d="M0 0h{W}v{H}H0z"/><path fill="{col["f"]}" d="M0 {fl}h{W}v{H - fl}H0z"/>{s}</svg>')
print('rooms', sum(os.path.getsize(OUT + f) for f in os.listdir(OUT) if f.endswith('.svg')) // 1024, 'KB for all eighteen')
