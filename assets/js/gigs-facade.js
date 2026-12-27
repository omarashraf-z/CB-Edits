/**
 * Gigs section: the building the camera flies into, a close-up of the main page's nearest buildings.
 *
 * A flat dark wall with a clean grid of small square windows, some of them lit, drawn on top of the
 * section's panel; and the big window in the middle, whose two panes swing open as the scroll zooms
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
    const names = ['dark', 'lit1', 'lit2', 'lit3', 'mainSill', 'mainFrame', 'paneGlass', 'paneShine', 'paneBars', 'pane'];
    this.paths = {};
    for (const n of names) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', `s__facade__${n.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}`);
      this.g.appendChild(p);
      this.paths[n] = p;
    }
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

  /** @param m {width, height, outer: {x, y, w, h}, inset} from work.js */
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
        if (x + win > o.x - gap && x < o.x + o.w + gap && y + win > o.y - gap && y < o.y + o.h + gap) continue;
        const floor = hash(j, 7, 3), lit = CONFIG.lit * (floor < 0.15 ? 1.7 : floor > 0.85 ? 0.4 : 1), tone = hash(i, j, 2);
        d[hash(i, j, 1) < lit ? (tone < 0.5 ? 'lit1' : tone < 0.8 ? 'lit2' : 'lit3') : 'dark'] += rect(x, y, win, win);
      }
    }
    // the big window: a clean frame and a sill, like the windows of About
    d.mainFrame = rect(o.x, o.y, o.w, o.h) + rect(o.x + t, o.y + t, o.w - t * 2, o.h - t * 2);
    d.mainSill = rect(o.x - t * 1.1, o.y + o.h, o.w + t * 2.2, Math.max(5, t * 0.75));
    for (const k in d) this.paths[k].setAttribute('d', d[k]);
    this.inner = { x: o.x + t, y: o.y + t, w: o.w - t * 2, h: o.h - t * 2 };
    // drawPanes only runs on change: show the panes in the new place now
    this.drawPanes();
  }
}

const section = document.querySelector('.s-work');
if (section) new GigsFacade(section);
