/**
 * The street on both sides of About and Who We Are: the same buildings as the main page's skyline
 * (flat greys, small square lit windows, water tanks, dishes, antennas, minarets), but now you're between them.
 *
 * It's a real street in perspective: a row of dark buildings on each side, and scrolling lowers the camera
 * down the street, so near buildings move faster than far ones. Between them you see the city (main-page.js).
 * It ends behind the roof of the brick building (the Work page).
 */
import { DAY, NIGHT } from './cairo-skyline.js?v=727e595d';
import { isNight } from './theme.js?v=727e595d';
import { onScroll, touch } from './scroll.js?v=727e595d';

const CONFIG = {
  speed: 0.86,        // how fast the camera goes down, against the scroll
  rise: 1.15,         // how far below the buildings start before they rise (screens)
  focal: 950,         // bigger = longer street
  ends: 0.5,          // where the rows stop (0 = screen edge, 1 = card edge); past them you see the city. Phones: at the card
  cell: 21, win: 9,   // window spacing and size on the nearest building
  // each building, near → far: where it starts along the street (0 = screen edge, 1 = card edge),
  // its roof (screens below the camera at the start; smaller = taller), its tone (index in the
  // skyline's palette, 4 = nearest) and what stands on the roof
  left: [
    { at: 0, roof: 0.5, tone: 4, top: ['tank', 'dish'] },
    { at: 0.27, roof: 0.2, tone: 3, top: ['antenna', 'tank'] },
  ],
  right: [
    { at: 0, roof: 0.36, tone: 4, top: ['antenna', 'tank'] },
    { at: 0.3, roof: 0.58, tone: 3, top: ['dish', 'minaret'] },
  ],
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = c => `rgb(${c.map(Math.round).join(',')})`;
const palette = P => P.layers.map(([wall, win], i) => ({ wall: hex(wall), win: hex(win), lit: P.lit[i] }));
const PAL = { day: palette(DAY), night: palette(NIGHT) };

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
    this.sheets = [canvas];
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
    this.W = document.documentElement.clientWidth;
    this.H = this.stage.querySelector('.cx-sky').clientHeight;
    this.deep = this.canvas.clientHeight; // on iPhones a bit more, for the part behind the address bar
    this.wide = this.canvas.clientWidth;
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
    const { W, H, dpr, wide, deep } = this;
    const u = clamp(window.scrollY, 0, this.end) - this.start;
    if (u <= 0 || window.scrollY > this.end + H) {
      if (!this.blank) { for (const c of this.sheets) c.width = c.height = 0; this.blank = true; } // off screen it holds no memory
      return;
    }
    if (this.blank !== false) { this.blank = false; for (const c of this.sheets) { c.width = Math.round(wide * dpr); c.height = Math.round(deep * dpr); } }

    const cam = u * CONFIG.speed;
    const up = Math.pow(1 - clamp(u / (H * 0.95), 0, 1), 2) * CONFIG.rise * H; // the buildings rise into place
    const tone = i => {
      const d = PAL.day[i], n = PAL.night[i];
      return {
        wall: css(mix(d.wall, n.wall, this.night)),
        roof: css(mix(mix(d.wall, n.wall, this.night), mix([255, 252, 246], [120, 112, 102], this.night), 0.16)),
        win: css(mix(d.win, n.win, this.night)),
        lit: d.lit + (n.lit - d.lit) * this.night,
      };
    };

    const half = W / 2;
    const kFar = this.cardW / W;                    // size of things at the card, against the screen's edge
    const zFar = 1 / kFar;
    const v = { cam, up, half, kFar, zFar, H, W, deep };

    this.sheets.forEach((c, i) => {
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, i ? (wide - W) * dpr : 0, 0);
      g.clearRect(0, 0, W, deep);
    });
    [CONFIG.left, CONFIG.right].forEach((row, side) => {
      this.ctx = this.sheets[side % this.sheets.length].getContext('2d');
      for (let i = row.length - 1; i >= 0; i--) {
        const b = row[i];
        const next = row[i + 1]?.at ?? (W < 768 ? 1 : CONFIG.ends);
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
    const { half, H, deep } = v;
    const dir = side ? 1 : -1;
    const X = z => half + (dir * half) / z;
    const k0 = 1 / z0, k1 = 1 / z1;
    const roof = b.roof * H + v.up * (4 - b.tone) * 0.45; // far ones come up last, once the near rooftops are gone
    const seed = side * 40 + id;

    // the face looking at us: only what a lower building in front lets through
    const y0 = this.y(roof, k0, v);
    const y1 = this.y(roof, k1, v);
    // from above you look down on its flat roof
    if (y1 < y0 - 1 && y1 < deep + 40) {
      const out = side ? v.W + 40 : -40;
      ctx.fillStyle = c.roof;
      ctx.beginPath();
      ctx.moveTo(out, y0 + 1); ctx.lineTo(X(z0), y0 + 1); ctx.lineTo(X(z1), y1); ctx.lineTo(out, y1);
      ctx.fill();
    }
    if (y0 < deep + 60) this.front(c, seed + 20, v, side ? X(z0) : -40, side ? v.W + 40 : X(z0), roof, k0);

    // the face along the street
    if (Math.min(y0, y1) > deep + 40) return;
    ctx.fillStyle = c.wall;
    ctx.beginPath();
    ctx.moveTo(X(z0), y0);
    ctx.lineTo(X(z1), y1);
    ctx.lineTo(X(z1), deep + 2);
    ctx.lineTo(X(z0), deep + 2);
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
      if (y > -260 && y < deep + 20) this.roofItem(kind, X(z), y + 2, k * 2.6);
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
      const r1 = Math.ceil(((deep - H / 2) / kb + v.cam - v.up - oy) / cell) + 1;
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
    const { deep } = v;
    const top = this.y(roof, k, v);
    if (top > deep) return;
    ctx.fillStyle = c.wall;
    ctx.fillRect(x0, top, x1 - x0, deep - top + 2);
    ctx.fillRect(x0 - 3 * k, top - 3 * k, x1 - x0 + 6 * k, 9 * k);
    const cell = CONFIG.cell * k, win = CONFIG.win * k;
    const oy = top + cell * 0.9;
    const cols = Math.floor((x1 - x0 - cell * 0.4) / cell);
    const ox = x0 + (x1 - x0 - cols * cell) / 2 + (cell - win) / 2;
    ctx.fillStyle = c.win;
    ctx.beginPath();
    for (let r = Math.max(0, Math.floor(-oy / cell) - 1); oy + r * cell < deep; r++)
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

/**
 * Phones: the walls beside the banners are only a finger wide, so they are painted once, as tall as the street,
 * and scroll with the page. Nothing is drawn while you scroll.
 */
function still(canvas) {
  const about = canvas.closest('.cx-stage').querySelector('.s-about'), card = about.querySelector('.js-inner');
  canvas.remove();
  const sides = ['left', 'right'].map(side => { const c = document.createElement('canvas'); c.className = `street-still is-${side}`; c.setAttribute('aria-hidden', 'true'); about.prepend(c); return c; });
  const roofs = [[96, 168], [150, 104]], tops = [['tank', 'antenna'], ['antenna', 'tank']];
  let size = '';
  const draw = () => {
    const w = Math.ceil((document.documentElement.clientWidth - card.offsetWidth) / 2) + 4, h = about.offsetHeight, dpr = Math.min(window.devicePixelRatio || 1, 2, 8000 / h);
    size = `${w}x${h}`;
    const P = isNight() ? PAL.night : PAL.day;
    sides.forEach((c, side) => {
      c.style.width = `${w}px`; c.style.height = `${h}px`;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const ctx = c.getContext('2d');
      if (side) ctx.setTransform(-dpr, 0, 0, dpr, w * dpr, 0); else ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // the right side is mirrored
      const near = Math.round(w * 0.46), cell = CONFIG.cell, win = CONFIG.win;
      [[3, near - 1, w, roofs[side][1]], [4, -2, near, roofs[side][0]]].forEach(([tone, x0, x1, roof], n) => {
        const t = P[tone], slope = (x1 - x0) * 0.3;
        ctx.globalAlpha = 1; ctx.fillStyle = css(t.wall);
        ctx.beginPath(); ctx.moveTo(x0, roof - slope); ctx.lineTo(x1, roof); ctx.lineTo(x1, h); ctx.lineTo(x0, h); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x0, roof - slope - 3); ctx.lineTo(x1 + 1.5, roof - 3); ctx.lineTo(x1 + 1.5, roof + 4); ctx.lineTo(x0, roof - slope + 4); ctx.fill();
        Street.prototype.roofItem.call({ ctx }, tops[side][1 - n], (x0 + x1) / 2 + 1, roof - slope / 2, n ? 1.5 : 1.25);
        // the windows, seen from the side
        const cols = Math.max(1, Math.round((x1 - x0) / 7)), step = (x1 - x0) / cols;
        ctx.fillStyle = css(t.win); ctx.globalAlpha = 0.88; ctx.beginPath();
        for (let k = 0; k < cols; k++) for (let r = 0; roof + 20 + r * cell < h; r++) {
          if (hash(side * 40 + n, r, k) > t.lit) continue;
          ctx.rect(x0 + step * (k + 0.5) - step * 0.2, roof + 20 + r * cell - (slope * (cols - k - 0.5)) / cols, step * 0.4, win);
        }
        ctx.fill();
      });
    });
  };
  draw();
  new ResizeObserver(() => { const w = Math.ceil((document.documentElement.clientWidth - card.offsetWidth) / 2) + 4; if (`${w}x${about.offsetHeight}` !== size) draw(); }).observe(about);
  document.addEventListener('themechange', () => {
    const old = sides.map(c => { const o = c.cloneNode(); c.after(o); o.getContext('2d').drawImage(c, 0, 0); return o; });
    draw();
    old.forEach(o => { o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, easing: 'ease-in-out' }).onfinish = () => o.remove(); });
  });
}

const canvas = document.querySelector('.cx-street');
if (canvas && touch) still(canvas);
else if (canvas) window.cityStreet = new Street(canvas);
