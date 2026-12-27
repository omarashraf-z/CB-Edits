/**
 * Gigs section: the building the camera flies into, a real Cairo wall.
 *
 * Brick between concrete beams and columns, the neighbours' windows (some of them lit), their AC units and a couple
 * of cables, drawn on top of the section's panel; and the big arched window in the middle, whose two panes swing open
 * as the scroll zooms in, onto the studio behind it (gigs-room.js). It redraws whenever work.js measures the panel
 * (the "maskupdate" event), and scales with it during the zoom.
 *
 * Colours: the .s__facade rules in assets/css/city.css.
 */
import { g as gsap } from './gsap.js?v=59e4b0e9';
import { paint, repaint } from './bitmap.js?v=59e4b0e9';
import { exitLength, steadyHeight, touch } from './scroll.js?v=59e4b0e9';

const CONFIG = {
  // in units of the big window: 360 = its width
  brick: [46, 18, 1.9],                       // width, height, joint
  column: [372, 415, 26],                     // from the middle to the first column, from there to the next, width
  floor: 290,                                 // height of a storey; the big window takes two
  beam: 34,
  pane: { w: 112, h: 138, y: 84 },            // a neighbour's window, and how far below its beam it starts
  lit: 0.45,                                  // share of neighbours at home
  seed: 23,
  open: { from: 0.1, to: 0.58, angle: 1.75 }, // the panes: when they open (share of the zoom in) and how far (radians)
};

// drawn from back to front: the wall; the big window's frame; its two panes, which move; and what stands in front of
// them. Each on its own sheet, so opening the window doesn't redraw all the bricks
const SHEETS = {
  wall: ['ground', 'brick1', 'brick2', 'brick3', 'beam', 'beamLo', 'cable', 'wallFrame', 'wallGlass', 'wallLit', 'curtain', 'wallBar', 'acLo', 'ac', 'acFan', 'acLine'],
  frame: ['shutter', 'slat', 'stone', 'stoneLo', 'glassFrame'],
  panes: ['paneGlass', 'paneShine', 'paneBars', 'pane'],
  front: ['key', 'keyLo', 'bracket', 'under', 'slab', 'edge', 'iron', 'rail'],
};
const NS = 'http://www.w3.org/2000/svg';
const r1 = v => Math.round(v * 10) / 10;

/** A stable random number for a window, so the pattern never jumps. */
function hash(a, b, salt) {
  let h = Math.imul(a + 131, 374761393) ^ Math.imul(b + 977, 668265263) ^ Math.imul(salt + CONFIG.seed, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const rect = (x, y, w, h) => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;
const poly = pts => 'M' + pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L') + 'Z';
/** A window with an arched top: its left top corner, size, and how high the arch rises. */
const opening = (x, y, w, h, rise) => `M${r1(x)} ${r1(y + h)}V${r1(y + rise)}A${r1(w / 2)} ${r1(rise)} 0 0 1 ${r1(x + w)} ${r1(y + rise)}V${r1(y + h)}Z`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);

class GigsFacade {
  constructor(section) {
    this.el = section;
    this.svg = section.querySelector('.js-mask-svg');
    if (!this.svg) return;
    // on top of the panel's outer layer (the wall); the inner layer, which moves a little
    // with the scroll, shows inside the opening as the window's deep frame
    const outer = this.svg.querySelector('.js-mask-path-outer');
    const make = (tag, cls, into) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); into?.append(e); return e; };
    this.g = make('g', 's__facade');
    outer.after(this.g);
    this.sheets = Object.fromEntries(['frame', 'panes', 'front'].map(n => [n, make('svg', 's__facade s__sheet', this.svg.parentNode)]));
    // the panes are cut to the arch
    const clip = make('clipPath', '', this.sheets.panes);
    clip.id = 'gigs-arch';
    this.arch = make('path', '', clip);
    const moving = make('g', '', this.sheets.panes);
    moving.setAttribute('clip-path', 'url(#gigs-arch)');
    this.paths = {};
    for (const [sheet, names] of Object.entries(SHEETS))
      for (const n of names) this.paths[n] = make('path', `s__facade__${n.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}`, sheet === 'wall' ? this.g : sheet === 'panes' ? moving : this.sheets[sheet]);
    // phones: the wall, the frame and the balcony are painted into pictures, so flying in only moves pictures
    if (touch) {
      this.svg.parentNode.classList.add('is-painted');
      const sheet = after => { const c = document.createElement('canvas'); c.className = 's__picture'; after.before(c); return c; };
      this.pictures = { wall: sheet(this.svg), frame: sheet(this.sheets.frame), panes: sheet(this.sheets.panes), front: sheet(this.sheets.front) };
      document.addEventListener('themechange', () => { for (const n in this.pictures) if (this.boxes) repaint(this.pictures[n], () => this.picture(n)); });
    }
    // the window itself, balcony and all, and the note painted beside it: a click flies you in to the gigs
    this.hit = make('path', 's__hit', this.sheets.front);
    this.hit.addEventListener('click', () => this.enter());
    this.note = make('svg', 's__sheet s__note', this.svg.parentNode);
    for (const [k, v] of Object.entries({ role: 'link', tabindex: '0', 'aria-label': 'See campaigns' })) this.note.setAttribute(k, v);
    this.note.addEventListener('click', () => this.enter());
    this.note.addEventListener('keydown', e => { if (e.key === 'Enter') this.enter(); });
    if (touch) { // what you press: a plain box over the window, and the painted note
      this.press = document.createElement('div'); this.press.className = 's__press';
      this.press.addEventListener('click', () => this.enter());
      const note = document.createElement('canvas'); note.className = 's__picture s__note';
      for (const n of ['role', 'tabindex', 'aria-label']) note.setAttribute(n, this.note.getAttribute(n));
      note.addEventListener('click', () => this.enter());
      this.svg.parentNode.append(this.press, note);
      this.pictures.note = note;
      document.fonts?.load("50px 'Gochi Hand'").then(() => { if (this.boxes) this.picture('note'); }, () => {});
    }
    this.scene = section.querySelector('.js-scene');
    this.open = -1;
    section.addEventListener('maskupdate', e => this.draw(e.detail));
    // swing the casements open with the zoom (work.js sets --state on the scene)
    this.tick = this.tick.bind(this);
    new IntersectionObserver(([e]) => { if (e.isIntersecting) gsap.ticker.add(this.tick); else gsap.ticker.remove(this.tick); }).observe(section);
  }

  /** The painted note: the same words and arrow as the drawn one. */
  scribble(c, { x, y, w, h }, scale, wide) {
    const g = c.getContext('2d'), css = getComputedStyle(this.el), u = (w / (wide ? 214 : 224)) * scale;
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    g.scale(u, u);
    g.fillStyle = g.strokeStyle = css.getPropertyValue('--orange').trim() || '#ff5411';
    const turn = (deg, cx, cy, fn) => { g.save(); g.translate(cx, cy); g.rotate((deg * Math.PI) / 180); g.translate(-cx, -cy); fn(); g.restore(); };
    const font = css.getPropertyValue('--hand').trim() || "'Gochi Hand',cursive";
    g.font = `400 ${wide ? 50 : 37}px ${font}`;
    if (wide) turn(-5, 100, 90, () => { g.fillText('see', 4, 50); g.fillText('campaigns', 4, 93); }); else turn(-3, 100, 40, () => g.fillText('see campaigns', 5, 42));
    g.lineWidth = 4.6; g.lineCap = g.lineJoin = 'round';
    g.stroke(new Path2D(wide ? 'M44 112C48 144 82 158 128 147M107 133L129 147L113 167' : 'M32 58C32 80 52 96 88 98M71 84L89 98L73 112'));
  }

  picture(name) {
    const { box, z } = this.boxes[name], c = this.pictures[name], dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.style.cssText = `left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px`;
    const scale = Math.min(z * dpr, 3800 / Math.max(box.w, box.h));
    if (name === 'note') { this.scribble(c, box, scale, this.wide); return; }
    if (name === 'panes') { this.glass = { c, box, scale }; this.drawPanes(); return; }
    paint(c, [...(name === 'wall' ? [this.svg.querySelector('.js-mask-path-outer')] : []), ...SHEETS[name].map(n => this.paths[n])], box, scale);
  }

  tick() {
    const state = clamp(parseFloat(this.scene?.style.getPropertyValue('--state')) || 0, 0, 1);
    // --state follows the zoom with a steep ease-in; its 4th root is roughly how far in you are
    const t = smooth(clamp((Math.pow(state, 0.25) - CONFIG.open.from) / (CONFIG.open.to - CONFIG.open.from), 0, 1));
    // once you're on your way in, clicks are for the gigs
    const away = state > 0.6;
    if (away !== this.away) { this.away = away; this.el.classList.toggle('is-inside', away); }
    const gone = state > 0.999;
    if (gone !== this.gone) { this.gone = gone; this.el.classList.toggle('is-through', gone); }
    if (Math.abs(t - this.open) > 0.001) { this.open = t; this.drawPanes(); }
  }

  /** Fly in to the first gig, or back in to the last one when you've just come out. */
  enter() {
    const vh = steadyHeight(), r = this.el.getBoundingClientRect(), from = r.top + window.scrollY - vh * 0.25, len = r.height - exitLength() - vh * 0.75;
    const y = from + len * ((window.scrollY - from) / len < 0.5 ? 0.252 : 0.668); // where gigs 1 and 10 face you (gigs-room.js)
    if (window.lenis) window.lenis.scrollTo(y, { duration: 2.8, easing: smooth }); else window.scrollTo(0, y);
  }

  /** The two casements, hinged at the sides of the opening, swinging inwards. */
  drawPanes() {
    const o = this.inner;
    if (!o) return;
    const angle = this.open * CONFIG.open.angle;
    const d = { pane: '', paneGlass: '', paneShine: '', paneBars: '' };
    const hw = o.w / 2;
    const stile = Math.max(3, Math.min(9, hw * 0.07));
    for (const side of [-1, 1]) {
      const hx = side < 0 ? o.x : o.x + o.w;     // hinge edge
      const w = hw * Math.cos(angle);             // the free edge comes towards the middle…
      const k = 1 - 0.22 * Math.sin(angle);       // …and shrinks as it moves away from you
      if (w < 0.5) continue;
      // a point on the pane: u from the hinge (0) to the free edge (1), v from top (0) to bottom (1)
      const at = (u, v) => {
        const x = hx - side * w * u;
        const inset = (o.h * (1 - k) / 2) * u;
        const y0 = o.y + inset, y1 = o.y + o.h - inset;
        return [x, y0 + (y1 - y0) * v];
      };
      const su = stile / Math.max(w, 1), sv = stile / o.h;
      const outer = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
      const glass = [at(su, sv), at(1 - su, sv), at(1 - su, 1 - sv), at(su, 1 - sv)];
      d.pane += poly(outer) + poly(glass.slice().reverse());
      d.paneGlass += poly(glass);
      d.paneShine += poly([at(0.15, 0.85), at(0.55, 0.1), at(0.72, 0.1), at(0.32, 0.85)]);
      for (const v of [0.5]) { // one bar: four squares of glass
        const a = at(su, v), b = at(1 - su, v);
        d.paneBars += `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`;
      }
    }
    for (const n in d) this.paths[n].setAttribute('d', d[n]);
    if (this.glass) paint(this.glass.c, SHEETS.panes.map(n => this.paths[n]), this.glass.box, this.glass.scale, this.arch.getAttribute('d'));
  }

  /** The wall itself; o = the big window's opening. */
  wall(W, H, o, rise) {
    const d = {}, add = (k, v) => { d[k] = (d[k] || '') + v; }, u = o.w / 360, cx = o.x + o.w / 2, C = CONFIG;
    const roof = 17; // the edge on top (city.css)
    const disc = (x, y, r) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0Z`;

    // bricks, laid from the middle outwards; they stop at the opening (the stone frame hides the cut)
    const [bw, bh, joint] = C.brick.map(v => v * u), half = o.w / 2;
    for (let j = 0, y = roof; y < H; j++, y += bh) {
      const low = Math.min(y + bh, o.y + rise) - o.y; // the opening's half width at the bottom of this course
      const cut = y >= o.y + o.h || low <= 0 ? 0 : low >= rise ? half : half * Math.sqrt(1 - Math.pow(1 - low / rise, 2));
      const n = Math.ceil(W / 2 / bw) + 1;
      for (let i = -n; i < n; i++) {
        let a = i * bw + (j % 2 ? bw / 2 : 0), b = a + bw - joint;
        if (cut && b > -cut && a < cut) { if (a < -cut) b = -cut; else if (b > cut) a = cut; else continue; }
        const tone = hash(i, j, 1);
        add(tone < 0.4 ? 'brick1' : tone < 0.72 ? 'brick2' : 'brick3', rect(cx + a, y, b - a, bh - joint));
      }
    }

    // the concrete frame: columns, and a beam for every floor. The big window is two floors high
    const [c0, bay, cw] = C.column.map(v => v * u), fh = C.floor * u, bt = C.beam * u, y0 = o.y - 150 * u;
    const beam = (x0, x1, y) => { add('beam', rect(x0, y, x1 - x0, bt)); add('beamLo', rect(x0, y + bt, x1 - x0, 4 * u)); };
    const floors = []; // the top of every beam you can see, from the one above the window
    for (let f = -Math.ceil(y0 / fh); y0 + f * fh < H; f++) floors.push([f, y0 + f * fh]);
    const sides = [];
    for (let c = c0; c < W / 2; c += bay) sides.push(c);
    for (const [f, y] of floors) {
      if (y < roof + 8) continue;
      if (f !== 1) beam(0, W, y);
      else if (c0 < W / 2) { beam(0, cx - c0, y); beam(cx + c0, W, y); }
    }
    for (const c of sides) for (const s of [-1, 1]) { const x = cx + s * c + (s < 0 ? -cw : 0); add('beam', rect(x, roof, cw, H - roof)); add('beamLo', rect(x + cw, roof, 3 * u, H - roof)); }

    // the neighbours
    const P = C.pane, pw = P.w * u, ph = P.h * u;
    const pane = (mid, y, id, f) => {
      const x = mid - pw / 2, e = 9 * u;
      add('wallFrame', rect(x - e, y - e, pw + e * 2, ph + e * 2) + rect(x - e * 1.8, y + ph + e, pw + e * 3.6, e));
      const home = hash(id, f, 11) < C.lit;
      add(home ? 'wallLit' : 'wallGlass', rect(x, y, pw, ph));
      if (home) add('curtain', `M${r1(x)} ${r1(y)}h${r1(pw * 0.32)}q${r1(-pw * 0.03)} ${r1(ph * 0.6)} ${r1(-pw * 0.16)} ${r1(ph)}h${r1(-pw * 0.16)}ZM${r1(x + pw)} ${r1(y)}h${r1(-pw * 0.32)}q${r1(pw * 0.03)} ${r1(ph * 0.6)} ${r1(pw * 0.16)} ${r1(ph)}h${r1(pw * 0.16)}Z`);
      add('wallBar', rect(x + pw / 2 - 2.5 * u, y, 5 * u, ph) + rect(x, y + ph * 0.44, pw, 4 * u));
    };
    const ac = (x, y, drop) => {
      const w = 104 * u, h = 66 * u, fx = x + 37 * u, fy = y + 35 * u;
      add('acLo', rect(x + 8 * u, y + h, 5 * u, 15 * u) + rect(x + w - 13 * u, y + h, 5 * u, 15 * u) + rect(x - 4 * u, y + h, w + 8 * u, 5 * u));
      add('ac', rect(x, y, w, h));
      add('acFan', disc(fx, fy, 24 * u) + [0, 1, 2, 3].map(i => rect(x + 72 * u, y + (17 + i * 10) * u, 22 * u, 3 * u)).join(''));
      add('acLine', disc(fx, fy, 17 * u) + disc(fx, fy, 10 * u) + disc(fx, fy, 3 * u));
      add('cable', `M${r1(x + w - 4 * u)} ${r1(y + h)}V${r1(drop)}`);
    };
    for (const [f, y] of floors) {
      const top = y + P.y * u;
      if (top < roof + 20 * u) continue;
      sides.forEach((c, n) => [-1, 1].forEach(s => {
        const id = s * (n + 1), m = cx + s * (c + bay / 2 + 40 * u);
        pane(m, top, id, f);
        if ((f * 3 + id * 4 + 60) % 5 < 2) ac(s < 0 ? cx - c - cw - 124 * u : cx + c + cw + 20 * u, top + (f % 2 ? 58 : 10) * u, y + fh);
      }));
      if (f < 0 || f > 1) { // above and below the big window
        pane(cx - 168 * u, top, 20, f); pane(cx + 168 * u, top, 21, f);
        ac(cx - 52 * u, top + 34 * u, y + fh);
      }
    }
    // cables, from the houses across the street to the beam above the window (phones have no room for them)
    if (sides.length) add('cable', `M0 ${r1(y0 + 62 * u)}Q${r1(cx * 0.62)} ${r1(y0 + 88 * u)} ${r1(cx - o.w * 0.52)} ${r1(y0 + bt)}M${r1(W)} ${r1(y0 + 66 * u)}Q${r1(cx * 1.4)} ${r1(y0 + 136 * u)} ${r1(cx + o.w * 0.56)} ${r1(y0 + bt)}`);
    return d;
  }

  /**
   * The big window, a sister of the ones in Who We Are (tools/building.py): an arched stone frame with a keystone
   * and carved leaves, open shutters, and a balcony with the same iron hoops and rings.
   */
  window(o, rise, t) {
    const { x, y, w, h } = o, cx = x + w / 2, b = y + h, d = {};
    const ring = (out, inn) => opening(x - out, y - out, w + out * 2, h + out, rise + out * 0.4) + opening(x - inn, y - inn, w + inn * 2, h + inn, rise + inn * 0.4);
    d.stone = ring(w * 0.075, 0);
    d.stoneLo = ring(w * 0.032, w * 0.018);
    d.glassFrame = opening(x, y, w, h, rise) + opening(x + t, y + t, w - t * 2, h - t, rise);
    // shutters, folded back on the wall
    const sw = w * 0.2, sy = y + rise * 0.86, sh = b - sy;
    d.shutter = d.slat = '';
    for (const sx of [x - w * 0.09 - sw, x + w * 1.09]) {
      d.shutter += rect(sx, sy, sw, sh);
      for (let v = sy + w * 0.05; v < b - w * 0.06; v += w * 0.042) d.slat += `M${r1(sx + sw * 0.16)} ${r1(v)}h${r1(sw * 0.68)}`;
    }
    // keystone, with a cartouche and a leaf on both sides
    const k = w * 0.045, ky = y - w * 0.105;
    d.key = poly([[cx - k * 1.45, ky], [cx + k * 1.45, ky], [cx + k, y + w * 0.035], [cx - k, y + w * 0.035]]);
    const oval = (r, s) => `M${r1(cx - r)} ${r1(ky)}a${r1(r)} ${r1(r * s)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r * s)} 0 1 0 ${r1(-r * 2)} 0Z`;
    d.key += oval(w * 0.05, 1.2);
    d.keyLo = oval(w * 0.03, 1.25);
    for (const s of [-1, 1]) d.key += `M${r1(cx + s * w * 0.045)} ${r1(ky - w * 0.012)}q${r1(s * w * 0.07)} ${r1(-w * 0.035)} ${r1(s * w * 0.12)} ${r1(w * 0.028)}q${r1(s * w * 0.03)} ${r1(w * 0.025)} ${r1(s * w * 0.055)} ${r1(-w * 0.004)}q${r1(-s * w * 0.012)} ${r1(w * 0.05)} ${r1(-s * w * 0.06)} ${r1(w * 0.03)}q${r1(-s * w * 0.05)} ${r1(-w * 0.05)} ${r1(-s * w * 0.115)} ${r1(-w * 0.012)}Z`;
    // the balcony: seen from below like the ones next door, so its edge is a shallow arc
    const bw = w * 0.66, sag = w * 0.032, th = w * 0.062;
    const at = u => b - sag * (1 - u * u); // u from -1 to 1
    const band = (y0, y1, half) => `M${r1(cx - half)} ${r1(b + y0)}Q${r1(cx)} ${r1(b + y0 - sag * 2)} ${r1(cx + half)} ${r1(b + y0)}V${r1(b + y1)}Q${r1(cx)} ${r1(b + y1 - sag * 2)} ${r1(cx - half)} ${r1(b + y1)}Z`;
    d.slab = band(0, th, bw);
    d.edge = band(-th * 0.22, th * 0.1, bw * 1.015);
    d.under = band(th, th * 1.35, bw * 0.96);
    d.bracket = '';
    for (const s of [-1, 1]) { const px = cx + s * w * 0.45, pw = w * 0.032, py = b + th * 0.7; d.bracket += poly([[px - pw, py], [px + pw, py], [px + pw, py + w * 0.07], [px + pw * 0.5, py + w * 0.125], [px - pw * 0.5, py + w * 0.125], [px - pw, py + w * 0.07]]); }
    // the railing: hoops with a ring in each, between bars
    const rh = w * 0.2, n = 11, half = bw * 0.97, p = (half * 2) / n;
    d.iron = '';
    for (let i = 0; i <= n; i++) { const u = -1 + (2 * i) / n, px = cx + u * half; d.iron += `M${r1(px)} ${r1(at(u))}v${r1(-rh)}`; }
    for (let i = 0; i < n; i++) {
      const u = -1 + (2 * i + 1) / n, px = cx + u * half, py = at(u), a = p / 2, c = w * 0.013;
      d.iron += `M${r1(px - a)} ${r1(py)}A${r1(a)} ${r1(rh * 0.76)} 0 0 1 ${r1(px + a)} ${r1(py)}M${r1(px)} ${r1(py)}v${r1(-rh * 0.34 + c)}M${r1(px)} ${r1(py - rh * 0.34 - c)}V${r1(py - rh * 0.8)}M${r1(px - c)} ${r1(py - rh * 0.34)}a${r1(c)} ${r1(c)} 0 1 0 ${r1(c * 2)} 0a${r1(c)} ${r1(c)} 0 1 0 ${r1(-c * 2)} 0`;
    }
    d.rail = [[1.03, 0.97], [0.82, 0.79], [0.04, 0]].map(([p0, p1]) => band(-rh * p0, -rh * p1, half * 1.005)).join('');
    return d;
  }

  /** @param m {width, height, outer: {x, y, w, h}, rise, inset} from work.js */
  draw(m) {
    const { width: W, height: H, outer: o, inset: t } = m;
    if (!W || !H) return;
    const under = parseFloat(getComputedStyle(this.el).getPropertyValue('--under')) || 0; // iPhones: the part behind the address bar
    const d = this.wall(W, H + under, o, m.rise);
    d.ground = under ? rect(0, H - 1, W, under + 1) : '';
    Object.assign(d, this.window(o, m.rise, t));
    for (const k in d) this.paths[k].setAttribute('d', d[k]);
    this.arch.setAttribute('d', opening(o.x + t - 1, o.y + t - 1, o.w - t * 2 + 2, o.h - t + 1, m.rise));
    // z: drawn that much larger and shown smaller, so it stays sharp when you fly up to it
    const place = (svg, z, x, y, w, h) => { svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); svg.style.cssText = `left:${x}px;top:${y}px;width:${w * z}px;height:${h * z}px;transform:scale(${1 / z})`; };
    place(this.sheets.frame, 2, Math.floor(o.x - o.w * 0.34), Math.floor(o.y - o.w * 0.1), Math.ceil(o.w * 1.68), Math.ceil(o.h + o.w * 0.12));
    place(this.sheets.panes, 1, Math.floor(o.x), Math.floor(o.y), Math.ceil(o.w) + 1, Math.ceil(o.h) + 1);
    place(this.sheets.front, 2.5, Math.floor(o.x - o.w * 0.24), Math.floor(o.y - o.w * 0.22), Math.ceil(o.w * 1.48), Math.ceil(o.h + o.w * 0.44));
    this.hit.setAttribute('d', opening(o.x - o.w * 0.08, o.y - o.w * 0.08, o.w * 1.16, o.h + o.w * 0.08, m.rise) + rect(o.x - o.w * 0.18, o.y + o.h - o.w * 0.22, o.w * 1.36, o.w * 0.32));
    if (touch) {
      const box = (x, y, w, h) => ({ x: Math.floor(x), y: Math.floor(y), w: Math.ceil(w), h: Math.ceil(h) });
      this.boxes = { wall: { z: 1, box: box(0, 0, W, H + under) }, frame: { z: 1.6, box: box(o.x - o.w * 0.34, o.y - o.w * 0.1, o.w * 1.68, o.h + o.w * 0.12) }, front: { z: 1.6, box: box(o.x - o.w * 0.24, o.y - o.w * 0.22, o.w * 1.48, o.h + o.w * 0.44) } };
      const u = o.w / 360, mid = o.x + o.w / 2, wide = this.wide = W / 2 / u > 400;
      this.boxes.panes = { z: 1.6, box: box(o.x, o.y, o.w + 1, o.h + 1) };
      this.boxes.note = { z: 2, box: wide ? box(mid - 353 * u, o.y - 70 * u, 186 * u, 150 * u) : box(mid - 236 * u, o.y - 106 * u, 224 * u, 118 * u) };
      this.press.style.cssText = `left:${o.x - o.w * 0.12}px;top:${o.y - o.w * 0.06}px;width:${o.w * 1.24}px;height:${o.h + o.w * 0.18}px`;
      this.inner = { x: o.x + t, y: o.y + t, w: o.w - t * 2, h: o.h - t };
      for (const n in this.pictures) this.picture(n);
    }
    // beside the arch; where there's no room for it (phones), on one line above
    const u = o.w / 360, mid = o.x + o.w / 2, wide = W / 2 / u > 400;
    if (wide) place(this.note, 2.5, mid - 353 * u, o.y - 70 * u, 186 * u, 150 * u); else place(this.note, 2.5, mid - 236 * u, o.y - 106 * u, 224 * u, 118 * u);
    this.note.setAttribute('viewBox', wide ? '0 0 214 172' : '0 0 224 118');
    this.note.innerHTML = wide
      ? '<rect width="214" height="172" fill="none" pointer-events="all"/><g transform="rotate(-5 100 90)"><text x="4" y="50">see</text><text x="4" y="93">campaigns</text></g><path d="M44 112C48 144 82 158 128 147M107 133L129 147L113 167"/>'
      : '<rect width="224" height="118" fill="none" pointer-events="all"/><text x="5" y="42" transform="rotate(-3 100 40)" style="font-size:37px">see campaigns</text><path d="M32 58C32 80 52 96 88 98M71 84L89 98L73 112"/>';
    this.inner = { x: o.x + t, y: o.y + t, w: o.w - t * 2, h: o.h - t };
    // drawPanes only runs on change: show the panes in the new place now
    this.drawPanes();
  }
}

const section = document.querySelector('.s-work');
if (section) new GigsFacade(section);
