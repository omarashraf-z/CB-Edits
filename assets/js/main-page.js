/**
 * The city: the main page and the last page, over the same Cairo skyline (from City Boys 3).
 *
 * Main page: scrolling flies the camera in: the near rooftops rush past, the far city hazes out, and the
 * street of the About section (street.js) rises on both sides. The skyline stays pinned behind it as the sky.
 * Last page: the same flight backwards. The skyline waits behind the Gigs building, and as the building
 * slides away the camera pulls back out until the whole city is there again.
 */
import { clamp, exitLength, onScroll, reduced, smooth } from './scroll.js';
import { BIRDS, DAY, NIGHT, VIEW, skylineLayers, skySpecks } from './cairo-skyline.js';
import { isNight } from './theme.js';

const CONFIG = {
  zoom: [0.05, 0.09, 0.15, 0.24, 0.36], // extra size of each layer once you've flown in, far → near
  sink: [0, 0.005, 0.015, 0.035, 0.07], // …and how far it drops (share of the screen)
  drift: [0, 0.008, 0.02, 0.04, 0.065], // how far it comes up again while you go down the street
};

const root = document.documentElement;
const outExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const NEW = { day: DAY, night: NIGHT };

/**
 * The drawings, made once at the screen's size and shared by both pages: each layer only as tall as its
 * buildings. (They used to be full-screen images stacked in the page, which needed so much graphics memory
 * that browsers dropped parts of them.)
 */
const art = {
  size: '',
  sets: {},
  fit() {
    const W = root.clientWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key = `${W}x${H}@${dpr}`;
    // a phone's address bar sliding away only changes the height a little: keep the drawing
    if (this.size && this.W === W && this.dpr === dpr && Math.abs(H - this.H) < 140) return false;
    if (key === this.size) return false;
    Object.assign(this, { size: key, W, H, dpr, k: Math.max(W / VIEW[0], H / VIEW[1]), sets: {} });
    return true;
  },
  /** Resolves when the layers for day or night are ready to draw. */
  get(name) {
    if (this.sets[name]) return this.sets[name].done;
    const { W, H, k, dpr } = this, set = this.sets[name] = { layers: [] };
    set.done = Promise.all(skylineLayers(NEW[name]).map(([body, top], i) => new Promise(res => {
      const h = Math.min(VIEW[1] - top, H / k), y = VIEW[1] - h, x = (VIEW[0] - W / k) / 2;
      const c = document.createElement('canvas');
      c.width = Math.round(W * dpr); c.height = Math.round(h * k * dpr);
      const img = new Image();
      img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); set.layers[i] = { c, h: h * k }; res(); };
      img.onerror = res;
      img.src = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="${x} ${y} ${W / k} ${h}">${body}</svg>`], { type: 'image/svg+xml' }));
    }))).then(() => { set.ready = true; });
    return set.done;
  },
};
const SPECKS = skySpecks();

/** One skyline on the page; fly(p) puts the camera p of the way in. */
class City {
  constructor(el, rise) {
    this.el = el;
    this.canvas = el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.p = 0;
    this.down = 0; // how far down the street you are: 0 = at the banners, 1 = at the Gigs building
    this.night = isNight() ? 1 : 0;
    this.moon = this.night;
    this.rise = rise && !reduced.matches ? 0 : 1; // the buildings come up when the page opens
    this.up = this.air = 1; // how far the city has risen into place, and how much of the sky (moon, birds) shows
    this.on = false;
    document.addEventListener('themechange', () => this.change());
  }

  /** On screen or not: off screen it holds no memory. */
  show(on) {
    if (on === this.on) return;
    this.on = on;
    if (on) { this.size(); this.draw(); } else { this.canvas.width = this.canvas.height = 0; }
  }

  size() {
    const w = Math.round(this.el.clientWidth * art.dpr), h = Math.round(this.el.clientHeight * art.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  fly(p, down) {
    if (reduced.matches) down = 0;
    if (p === this.p && down === this.down) return;
    this.p = p; this.down = down;
    this.draw();
  }

  /** The way in from Gigs: the skyline rises from below the screen, the nearest buildings first. */
  climb(e) {
    const up = clamp(e / 0.86, 0, 1), air = smooth(clamp((e - 0.5) / 0.4, 0, 1));
    if (up === this.up && air === this.air) return;
    this.up = up; this.air = air;
    this.draw();
  }

  open() {
    const t0 = performance.now(), step = now => { this.rise = Math.min(1, (now - t0) / 1900); this.draw(); if (this.rise < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  change() {
    const to = isNight() ? 1 : 0;
    art.get(to ? 'night' : 'day').then(() => {
      const from = this.night, m0 = this.moon, t0 = performance.now(), quick = reduced.matches || !this.on;
      const step = now => {
        if ((isNight() ? 1 : 0) !== to) return;
        const t = quick ? 1 : (now - t0) / 1200;
        this.night = from + (to - from) * smooth(Math.min(1, t));
        this.moon = to ? m0 + (1 - m0) * outExpo(clamp((t - 0.25) / 1.6, 0, 1)) : m0 * (1 - smooth(Math.min(1, t)));
        this.draw();
        if (t < (to ? 1.9 : 1)) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  draw() {
    if (!this.on || !this.canvas.width) return;
    const { ctx, night } = this, { dpr, k } = art, W = this.canvas.width / dpr, H = this.canvas.height / dpr;
    const e = reduced.matches ? 0 : Math.pow(this.p, 1.25), ox = W / 2, oy = H * 0.72;
    const drop = H < 560 && W > H ? (VIEW[1] * k - H) * 0.45 : 0; // a phone on its side: the city sits lower, under the words
    const X = x => (x - VIEW[0] / 2) * k + W / 2, Y = y => H + drop - (VIEW[1] - y) * k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = night > 0.5 ? '#d8d4cc' : '#666';
    for (const [x, y, w, h, o] of SPECKS) { ctx.globalAlpha = o * this.air; ctx.fillRect(X(x), Y(y), w * k, h * k); }
    if (this.moon > 0) {
      const small = W < 600; // on phones: in the corner beside the logo, where it doesn't sit behind the words
      const mx = small ? W - 46 : drop ? W * 0.55 : X(930), my = (small ? 106 : Y(318)) + 560 * k * (1 - this.moon), g = ctx.createRadialGradient(mx, my, 0, mx, my, 110 * k);
      g.addColorStop(0, 'rgba(236,232,223,.22)'); g.addColorStop(1, 'rgba(236,232,223,0)');
      ctx.globalAlpha = night * this.air;
      const dot = (x, y, r, f) => { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
      dot(mx, my, 110 * k, g); dot(mx, my, 27 * k, '#ece8df'); dot(mx - 8 * k, my - 6 * k, 5 * k, '#d9d4c9'); dot(mx + 9 * k, my + 7 * k, 3.5 * k, '#d9d4c9');
    }
    for (const [name, alpha] of [['day', night < 1 ? 1 : 0], ['night', night]]) {
      const set = art.sets[name];
      if (!alpha || !set?.ready) continue;
      ctx.globalAlpha = alpha;
      set.layers.forEach(({ c, h }, i) => {
        const s = 1 + CONFIG.zoom[i] * e, up = (1 - outExpo(clamp((this.rise * 1900 - i * 90) / 1500, 0, 1))) * (0.12 + i * 0.07) * H
          + Math.pow(1 - clamp((this.up - (4 - i) * 0.06) / 0.76, 0, 1), 2.2) * h;
        const top = oy + (H + drop - h - oy) * s + (CONFIG.sink[i] * e - CONFIG.drift[i] * this.down) * H + up;
        if (top < H) ctx.drawImage(c, ox - (W / 2) * s, top, W * s, h * s);
      });
    }
    // birds, by day, in the open sky (phones have no room for them)
    if (night < 1 && W > 760 && W / H > 0.9) {
      const u = Math.min(W / 1440, H / 900), b = Math.max(u, 0.73);
      ctx.globalAlpha = (1 - night) * this.air; ctx.strokeStyle = '#555'; ctx.lineWidth = 1.2 * b;
      ctx.save(); ctx.translate(W / 2 + 120 * u, 60 + 178 * u); ctx.scale(b, b); ctx.lineWidth = 1.2;
      for (const [x, y, z] of BIRDS) { ctx.beginPath(); ctx.moveTo(x - 6 * z, y + 2 * z); ctx.quadraticCurveTo(x, y + 2 * z - 6, x, y + 2 * z); ctx.quadraticCurveTo(x, y + 2 * z - 6, x + 6 * z, y + 2 * z); ctx.stroke(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

const hero = document.querySelector('.cx-hero');
const stage = document.querySelector('.cx-stage');
const first = new City(stage.querySelector('.cx-sky'), true);
const end = document.querySelector('.ct');
const last = new City(end.querySelector('.cx-sky'));
const gigs = document.querySelector('#work');
const about = document.querySelector('#about');

function frame() {
  const p = clamp(window.scrollY / hero.offsetHeight, 0, 1), vh = window.innerHeight;
  hero.style.setProperty('--p', p.toFixed(3));
  hero.classList.toggle('is-past', p > 0.7);
  // sections more than a screen away take no graphics memory
  const g = gigs.getBoundingClientRect(), b = about.getBoundingClientRect();
  // the city stays at the end of the street, behind the banners and Who We Are, until Gigs covers it
  const street = window.scrollY + g.top - hero.offsetHeight;
  first.show(g.top > -vh * 0.4);
  first.fly(p, clamp((window.scrollY - hero.offsetHeight) / street, 0, 1));
  gigs.classList.toggle('is-far', g.top > vh * 2.2);
  about.classList.toggle('is-far', b.top > vh * 2.2 || b.bottom < -vh * 1.2);
  // the last page: its skyline rises in front of the Gigs building and the sky covers the wall
  const left = (g.bottom - vh) / exitLength(), e = clamp(1 - left, 0, 1);
  end.style.visibility = left < 1 ? '' : 'hidden';
  last.show(left < 1.7);
  if (left < 1.7) { last.climb(e); end.style.setProperty('--cover', smooth(clamp((e - 0.3) / 0.42, 0, 1)).toFixed(3)); end.style.setProperty('--in', smooth(clamp((e - 0.66) / 0.3, 0, 1)).toFixed(3)); end.inert = e < 0.8; }
}
onScroll(frame);

function fit() {
  const changed = art.fit();
  for (const c of [first, last]) if (c.on) c.size();
  if (changed) art.get(isNight() ? 'night' : 'day').then(() => { first.draw(); last.draw(); });
  first.draw(); last.draw();
  frame();
}
window.addEventListener('resize', fit, { passive: true });
art.fit();
frame();
art.get(isNight() ? 'night' : 'day').then(() => { first.open(); last.draw(); });
