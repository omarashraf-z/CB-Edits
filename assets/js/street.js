/**
 * The street on both sides of About and Who We Are: the same buildings as the main page's skyline
 * (flat greys, small square lit windows, water tanks, dishes, antennas, minarets), but now you're between them.
 *
 * It's a real street in perspective: two rows of buildings run from the edges of the screen to the
 * edges of the card, and scrolling lowers the camera down the street, so near buildings move faster
 * than far ones. Near is dark, far is pale, as in the skyline; toward the bottom the street
 * takes the colour of the Gigs building, so one runs into the other.
 */
import { DAY, NIGHT } from './cairo-skyline.js';
import { isNight } from './theme.js';
import { onScroll } from './scroll.js';

const CONFIG = {
  speed: 0.86,        // how fast the camera goes down, against the scroll
  rise: 1.15,         // how far below the buildings start before they rise (screens)
  focal: 950,         // bigger = longer street
  meetFrom: 1.05,      // the street starts taking the Gigs building's colour this many screens before the end…
  meetTo: 0.4,       // …and has it fully this many screens before it
  meet: { day: ['#d8d5cf', '#8f8b84'], night: ['#141414', '#f2eee6'] }, // its wall and windows (--gw in city.css)
  cell: 21, win: 9,   // window spacing and size on the nearest building
  // each building, near → far: where it starts along the street (0 = screen edge, 1 = card edge),
  // its roof (screens below the camera at the start; smaller = taller), its tone (index in the
  // skyline's palette, 4 = nearest) and what stands on the roof
  left: [
    { at: 0, roof: 0.5, tone: 4, top: ['tank', 'dish'] },
    { at: 0.27, roof: 0.2, tone: 3, top: ['antenna', 'tank'] },
    { at: 0.5, roof: 0.42, tone: 2, top: ['minaret', 'dish'] },
    { at: 0.68, roof: -0.02, tone: 1, top: ['tank', 'antenna'] },
    { at: 0.85, roof: 0.3, tone: 0, top: ['antenna'] },
  ],
  right: [
    { at: 0, roof: 0.36, tone: 4, top: ['antenna', 'tank'] },
    { at: 0.3, roof: 0.58, tone: 3, top: ['dish', 'minaret'] },
    { at: 0.52, roof: 0.1, tone: 2, top: ['tank', 'dish'] },
    { at: 0.7, roof: 0.36, tone: 1, top: ['minaret'] },
    { at: 0.86, roof: 0.02, tone: 0, top: ['tank'] },
  ],
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = c => `rgb(${c.map(Math.round).join(',')})`;
const palette = P => P.layers.map(([wall, win], i) => ({ wall: hex(wall), win: hex(win), lit: P.lit[i] }));
const PAL = { day: palette(DAY), night: palette(NIGHT) };
const MEET = { day: CONFIG.meet.day.map(hex), night: CONFIG.meet.night.map(hex) };

/** A stable random number for a window, so the pattern never jumps. */
function hash(a, b, c) {
  let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 1009, 668265263) ^ Math.imul(c + 7, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

class Street {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stage = canvas.closest('.cx-stage');
    this.about = this.stage.querySelector('.s-about');
    this.card = this.about.querySelector('.js-inner');
    this.night = isNight() ? 1 : 0;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.measure = this.measure.bind(this);
    this.draw = this.draw.bind(this);
    const queue = () => { if (!this.queued) { this.queued = true; requestAnimationFrame(this.draw); } };
    this.queue = queue;
    onScroll(this.draw);
    window.addEventListener('resize', this.measure, { passive: true });
    window.addEventListener('load', this.measure, { once: true });
    document.fonts?.ready.then(this.measure);
    document.addEventListener('themechange', () => this.fade());
    this.measure();
  }

  measure() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = this.canvas.clientWidth;
    this.H = this.canvas.clientHeight;
    this.blank = undefined;
    this.dpr = dpr;
    const y = window.scrollY;
    this.start = this.about.getBoundingClientRect().top + y - this.H; // About's top reaches the bottom of the screen
    this.end = this.stage.getBoundingClientRect().bottom + y - this.H; // the street's last frame
    this.cardW = this.card.offsetWidth;
    this.queue();
  }

  /** Cross-fades the street between day and night with the rest of the page. */
  fade() {
    const from = this.night, to = isNight() ? 1 : 0, t0 = performance.now(), ms = this.reduced.matches ? 1 : 1200;
    const step = now => {
      const t = clamp((now - t0) / ms, 0, 1);
      this.night = from + (to - from) * smooth(t);
      this.queue();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  draw() {
    this.queued = false;
    const { ctx, W, H, dpr } = this;
    const u = clamp(window.scrollY, 0, this.end) - this.start;
    if (u <= 0 || window.scrollY > this.end + H) {
      if (!this.blank) { this.canvas.width = this.canvas.height = 0; this.blank = true; } // off screen it holds no memory
      return;
    }
    if (this.blank !== false) { this.blank = false; this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const cam = u * CONFIG.speed;
    const up = Math.pow(1 - clamp(u / (H * 0.95), 0, 1), 2) * CONFIG.rise * H; // the buildings rise into place
    const left = this.end - this.start - u; // scroll left before the street ends
    const met = smooth(clamp((CONFIG.meetFrom * H - left) / ((CONFIG.meetFrom - CONFIG.meetTo) * H), 0, 1));
    const [wall, glass] = [0, 1].map(i => mix(MEET.day[i], MEET.night[i], this.night));
    const tone = i => {
      const d = PAL.day[i], n = PAL.night[i];
      return {
        wall: css(mix(mix(d.wall, n.wall, this.night), wall, met)),
        win: css(mix(mix(d.win, n.win, this.night), glass, met)),
        lit: d.lit + (n.lit - d.lit) * this.night,
      };
    };

    const half = W / 2;
    const kFar = this.cardW / W;                    // size of things at the card, against the screen's edge
    const zFar = 1 / kFar;
    const v = { cam, up, half, kFar, zFar, H, W };

    // the building across the end of the street: seen above and below the cards
    this.front(tone(1), 90, v, half - (this.cardW / 2) - 2, half + this.cardW / 2 + 2, 0.62 * H + up * 1.6, kFar);

    const compact = W < 768;
    [CONFIG.left, CONFIG.right].forEach((row, side) => {
      const list = compact ? [row[0], row[1], row[3]].map((b, i) => ({ ...b, at: [0, 0.42, 0.74][i] })) : row;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        const next = list[i + 1]?.at ?? 1;
        this.building(tone(b.tone), side, i, b, this.depth(b.at, v), this.depth(next, v), v);
      }
    });
  }

  /** Where along the street (in depth) a point sits that is `t` of the way from screen edge to card. */
  depth(t, v) {
    return 1 / (1 - t * (1 - v.kFar));
  }

  y(world, k, v) {
    return v.H / 2 + (world + v.up - v.cam) * k;
  }

  building(c, side, id, b, z0, z1, v) {
    const { ctx } = this;
    const { half, H } = v;
    const dir = side ? 1 : -1;
    const X = z => half + (dir * half) / z;
    const k0 = 1 / z0, k1 = 1 / z1;
    const roof = b.roof * H + v.up * (4 - b.tone) * 0.45; // far ones come up last, once the near rooftops are gone
    const seed = side * 40 + id;

    // the face looking at us: only what a lower building in front lets through
    const y0 = this.y(roof, k0, v);
    if (y0 < H + 60) this.front(c, seed + 20, v, side ? X(z0) : -40, side ? v.W + 40 : X(z0), roof, k0);

    // the face along the street
    const y1 = this.y(roof, k1, v);
    if (Math.min(y0, y1) > H + 40) return;
    ctx.fillStyle = c.wall;
    ctx.beginPath();
    ctx.moveTo(X(z0), y0);
    ctx.lineTo(X(z1), y1);
    ctx.lineTo(X(z1), H + 2);
    ctx.lineTo(X(z0), H + 2);
    ctx.fill();
    // the edge of the roof, a touch wider than the wall
    const lip = 7;
    ctx.beginPath();
    ctx.moveTo(X(z0) - dir * 3 * k0, y0 - lip * k0 * 0.4);
    ctx.lineTo(X(z1) - dir * 3 * k1, y1 - lip * k1 * 0.4);
    ctx.lineTo(X(z1) - dir * 3 * k1, y1 + lip * k1);
    ctx.lineTo(X(z0) - dir * 3 * k0, y0 + lip * k0);
    ctx.fill();

    // on the roof
    b.top.forEach((kind, n) => {
      const z = z0 + (z1 - z0) * (b.top.length === 1 ? 0.5 : 0.22 + 0.56 * n);
      const k = 1 / z;
      const y = this.y(roof, k, v);
      if (y > -260 && y < H + 20) this.roofItem(kind, X(z), y + 2, k * 2.6);
    });

    // windows: squares on the wall, squeezed by the perspective like everything else
    const len = (z1 - z0) * CONFIG.focal;
    const cols = Math.max(1, Math.round(len / CONFIG.cell));
    const step = (z1 - z0) / cols, wz = (step * CONFIG.win) / CONFIG.cell;
    const { cell, win } = CONFIG;
    ctx.fillStyle = c.win;
    ctx.beginPath();
    for (let col = 0; col < cols; col++) {
      const za = z0 + col * step + (step - wz) / 2, zb = za + wz;
      const xa = X(za), xb = X(zb), ka = 1 / za, kb = 1 / zb;
      const oy = roof + cell * 0.9;
      const r0 = Math.max(0, Math.floor(((-H / 2) / kb + v.cam - v.up - oy) / cell) - 1);
      const r1 = Math.ceil(((H / 2) / kb + v.cam - v.up - oy) / cell) + 1;
      for (let r = r0; r < r1; r++) {
        if (hash(seed, r, col) > c.lit) continue;
        const wy = oy + r * cell;
        ctx.moveTo(xa, this.y(wy, ka, v));
        ctx.lineTo(xb, this.y(wy, kb, v));
        ctx.lineTo(xb, this.y(wy + win, kb, v));
        ctx.lineTo(xa, this.y(wy + win, ka, v));
      }
    }
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** A wall facing the camera, like the buildings in the skyline. */
  front(c, seed, v, x0, x1, roof, k) {
    const { ctx } = this;
    const { H } = v;
    const top = this.y(roof, k, v);
    if (top > H) return;
    ctx.fillStyle = c.wall;
    ctx.fillRect(x0, top, x1 - x0, H - top + 2);
    ctx.fillRect(x0 - 3 * k, top - 3 * k, x1 - x0 + 6 * k, 9 * k);
    const cell = CONFIG.cell * k, win = CONFIG.win * k;
    const oy = top + cell * 0.9;
    const cols = Math.floor((x1 - x0 - cell * 0.4) / cell);
    const ox = x0 + (x1 - x0 - cols * cell) / 2 + (cell - win) / 2;
    ctx.fillStyle = c.win;
    ctx.beginPath();
    for (let r = Math.max(0, Math.floor(-oy / cell) - 1); oy + r * cell < H; r++)
      for (let col = 0; col < cols; col++)
        if (hash(seed, r, col) < c.lit) ctx.rect(ox + col * cell, oy + r * cell, win, win);
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** The skyline's rooftop pieces, standing at (x, y) at size s. */
  roofItem(kind, x, y, s) {
    const { ctx } = this;
    const r = (dx, dy, w, h) => ctx.rect(x + dx * s, y + dy * s, w * s, h * s);
    ctx.beginPath();
    if (kind === 'tank') { r(-6.5, -13, 13, 9); r(-5, -5, 1.6, 5); r(3.4, -5, 1.6, 5); }
    if (kind === 'dish') { ctx.ellipse(x, y - 6 * s, 4.5 * s, 3.2 * s, -0.5, 0, 7); r(-0.6, -5, 1.2, 5); }
    if (kind === 'antenna') { r(-0.65, -26, 1.3, 26); r(-4.6, -19, 9.3, 1.2); r(-3, -23, 6, 1.1); }
    if (kind === 'minaret') {
      const h = 58;
      r(-3, -h, 6, h); r(-5, -h * 0.62, 10, 2.5); r(-4.5, -h * 0.86, 9, 2.2);
      ctx.moveTo(x - 3 * s, y - h * s); ctx.lineTo(x, y - (h + 20) * s); ctx.lineTo(x + 3 * s, y - h * s);
    }
    ctx.fill();
  }
}

const canvas = document.querySelector('.cx-street');
if (canvas) window.cityStreet = new Street(canvas);
