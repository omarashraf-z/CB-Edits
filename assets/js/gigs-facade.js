/**
 * Gigs section: the building the camera flies into, a close-up of the main page's nearest buildings.
 *
 * A flat dark wall with a clean grid of small square windows, some of them lit, drawn on top of the
 * section's panel; and the big arched window in the middle, whose two panes swing open as the scroll zooms
 * in, onto the studio behind it (gigs-room.js). It redraws whenever work.js measures the panel (the
 * "maskupdate" event), and scales with it during the zoom.
 *
 * Colours: the .s__facade rules in assets/css/city.css.
 */
const CONFIG = {
  cols: 30, minCell: 34, // small windows across the screen, and the least room for each (px)
  window: 0.46,          // size of a window inside its cell
  lit: 0.36,             // share of lit windows
  seed: 23,
  open: { from: 0.08, to: 0.5, angle: 1.75 }, // the panes: when they open (share of the zoom in) and how far (radians)
  dusk: 0.3,             // how far the plain wall reaches down, per pixel of the section's top still below the screen's top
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
    this.g = document.createElementNS(NS, 'g');
    this.g.setAttribute('class', 's__facade');
    outer.after(this.g);
    const names = ['dark', 'lit1', 'lit2', 'lit3', 'shutter', 'slat', 'stone', 'stoneLo', 'glassFrame', 'paneGlass', 'paneShine', 'paneBars', 'pane', 'key', 'keyLo', 'bracket', 'under', 'slab', 'edge', 'iron', 'rail'];
    this.paths = {};
    for (const n of names) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', `s__facade__${n.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}`);
      this.g.appendChild(p);
      this.paths[n] = p;
    }
    // the panes are cut to the arch
    const clip = document.createElementNS(NS, 'clipPath');
    clip.id = 'gigs-arch';
    this.arch = clip.appendChild(document.createElementNS(NS, 'path'));
    this.g.prepend(clip);
    for (const n of ['paneGlass', 'paneShine', 'paneBars', 'pane']) this.paths[n].setAttribute('clip-path', 'url(#gigs-arch)');
    this.scene = section.querySelector('.js-scene');
    this.dusk = section.querySelector('.js-dusk');
    this.open = -1;
    this.duskLevel = -1;
    section.addEventListener('maskupdate', e => this.draw(e.detail));
    // swing the casements open with the zoom (work.js sets --state on the scene)
    this.tick = this.tick.bind(this);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.tick(); }).observe(section);
  }

  tick() {
    if (!this.visible) return;
    // coming from About, the building rises out of the dark: the facade's top edge stays the
    // building's own colour, fading to clear further down, and that dark band shrinks to
    // nothing as the section's top reaches the top of the screen
    if (this.dusk) {
      const top = this.el.getBoundingClientRect().top;
      const ramp = Math.round(Math.max(0, top) * CONFIG.dusk + window.innerHeight * 0.02);
      if (ramp !== this.duskLevel) { this.duskLevel = ramp; this.dusk.style.setProperty('--ramp', ramp + 'px'); }
    }
    const state = clamp(parseFloat(this.scene?.style.getPropertyValue('--state')) || 0, 0, 1);
    // --state follows the zoom with a steep ease-in; its 4th root is roughly how far in you are
    const t = smooth(clamp((Math.pow(state, 0.25) - CONFIG.open.from) / (CONFIG.open.to - CONFIG.open.from), 0, 1));
    if (Math.abs(t - this.open) > 0.001) { this.open = t; this.drawPanes(); }
    requestAnimationFrame(this.tick);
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
    const d = { dark: '', lit1: '', lit2: '', lit3: '' };
    // the grid is centred on the big window, so the squares line up on both sides of it
    const cell = Math.max(CONFIG.minCell, W / CONFIG.cols), win = cell * CONFIG.window;
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2, gap = cell * 0.55;
    const nx = Math.ceil(W / 2 / cell) + 1, ny = Math.ceil(H / 2 / cell) + 1;
    for (let j = -ny; j < ny; j++) {
      for (let i = -nx; i < nx; i++) {
        const x = cx + (i + 0.5) * cell - win / 2, y = cy + (j + 0.5) * cell - win / 2;
        if (y < 26) continue; // the roof's edge
        // room for the shutters, the keystone and the balcony
        if (x + win > o.x - o.w * 0.34 - gap && x < o.x + o.w * 1.34 + gap && y + win > o.y - o.h * 0.15 - gap && y < o.y + o.h * 1.2 + gap) continue;
        const floor = hash(j, 7, 3), lit = CONFIG.lit * (floor < 0.15 ? 1.7 : floor > 0.85 ? 0.4 : 1), tone = hash(i, j, 2);
        d[hash(i, j, 1) < lit ? (tone < 0.5 ? 'lit1' : tone < 0.8 ? 'lit2' : 'lit3') : 'dark'] += rect(x, y, win, win);
      }
    }
    Object.assign(d, this.window(o, m.rise, t));
    for (const k in d) this.paths[k].setAttribute('d', d[k]);
    this.arch.setAttribute('d', opening(o.x + t - 1, o.y + t - 1, o.w - t * 2 + 2, o.h - t + 1, m.rise));
    this.inner = { x: o.x + t, y: o.y + t, w: o.w - t * 2, h: o.h - t };
    // drawPanes only runs on change: show the panes in the new place now
    this.drawPanes();
  }
}

const section = document.querySelector('.s-work');
if (section) new GigsFacade(section);
