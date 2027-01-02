/**
 * The city: the main page and the last page, over the same Cairo skyline (from City Boys 3).
 *
 * Main page: scrolling flies the camera in: the near rooftops rush past, the far city hazes out, and the
 * street of the About section (street.js) rises on both sides. The skyline stays pinned behind it as the sky.
 * Last page: Contact takes you there. It comes and goes
 * behind the curtain (curtain.js), and stands alone: you leave it with a link in the header, or the browser's Back.
 */
import { Glide, clamp, onScroll, reduced, smooth, touch } from './scroll.js?v=28594497';
import { BIRDS, DAY, NIGHT, VIEW, skylineLayers, skySpecks } from './cairo-skyline.js?v=28594497';
import { behind } from './curtain.js?v=28594497';
import { isNight } from './theme.js?v=28594497';

const CONFIG = {
  // behind About and Who We Are you stand close to the city: its windows are about the size of the street's own
  zoom: [1.5, 1.8, 2.1, 2.4, 2.7],       // size of each layer there, far → near
  stand: [0.48, 0.65, 0.8, 0.99, 1.06],  // …the line it stands on (share of the screen)
  drift: [0, 0.008, 0.02, 0.035, 0.05],  // …and how far it comes up while you go down the street
  // phones tell a page only now and then how far it has scrolled (about ten times a second while the address bar
  // moves), so everything follows softly instead of jumping from one report to the next: this much per frame
  follow: 0.24,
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
  near: {},
  fit() {
    const W = root.clientWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key = `${W}x${H}@${dpr}`;
    // a phone's address bar sliding away only changes the height a little: keep the drawing
    if (this.size && this.W === W && this.dpr === dpr && Math.abs(H - this.H) < 140) return false;
    if (key === this.size) return false;
    Object.assign(this, { size: key, W, H, dpr, k: Math.max(W / VIEW[0], H / VIEW[1]), sets: {}, near: {} });
    return true;
  },
  /** Resolves when the layers for day or night are ready to draw. */
  get(name) {
    if (this.sets[name]) return this.sets[name].done;
    const { W, H, k, dpr } = this, set = this.sets[name] = { layers: [] };
    set.done = Promise.all(skylineLayers(NEW[name]).map(([body, top, base], i) => new Promise(res => {
      const h = Math.min(VIEW[1] - top, H / k), y = VIEW[1] - h, x = (VIEW[0] - W / k) / 2;
      const c = document.createElement('canvas');
      c.width = Math.round(W * dpr); c.height = Math.round(h * k * dpr);
      const img = new Image();
      img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); set.layers[i] = { c, h: h * k, foot: (VIEW[1] - base) * k }; res(); };
      img.onerror = res;
      img.src = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="${x} ${y} ${W / k} ${h}">${body}</svg>`], { type: 'image/svg+xml' }));
    }))).then(() => { set.ready = true; });
    return set.done;
  },
  /** The same layers drawn at the size they have behind About, so they're sharp there: only the part you see. */
  close(name) {
    if (this.near[name]) return this.near[name].done;
    let turn = Promise.resolve(); // phones: one at a time, and never while you scroll
    const { W, H, k } = this, set = this.near[name] = { layers: [] }, dpr = Math.min(this.dpr, Math.sqrt(4.2e6 / (W * H)));
    set.done = Promise.all(skylineLayers(NEW[name]).map(([body, top, base], i) => (turn = turn.then(touch ? quiet : null)) && new Promise(res => turn.then(() => {
      const s = k * CONFIG.zoom[i], w = (W * 1.08) / s, x = (VIEW[0] - w) / 2;
      const end = Math.min(VIEW[1], base + (H * (1.01 + CONFIG.drift[i] - CONFIG.stand[i])) / s), y = Math.max(top, base - (H * CONFIG.stand[i]) / s), h = end - y;
      const c = document.createElement('canvas');
      c.width = Math.round(w * s * dpr); c.height = Math.round(h * s * dpr);
      const img = new Image();
      img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); set.layers[i] = { c, w: w * k, h: h * k, up: (base - y) * k, born: performance.now() }; res(); };
      img.onerror = res;
      img.src = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="${x} ${y} ${w} ${h}">${body}</svg>`], { type: 'image/svg+xml' }));
    })))).then(() => { set.ready = set.layers.filter(Boolean).length === CONFIG.zoom.length; });
    return set.done;
  },
};
/** Resolves once the page has stood still for a moment. */
let moved = 0;
window.addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });
const quiet = () => new Promise(res => { const look = () => (performance.now() - moved > 180 ? res() : setTimeout(look, 90)); setTimeout(look, 30); });
const SPECKS = skySpecks();

/** One skyline on the page; fly(p) puts the camera p of the way in. */
class City {
  constructor(el, rise) {
    this.el = el;
    this.canvas = el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.p = 0;
    this.down = 0; // how far down the street you are: 0 = at the banners, 1 = at the brick wall
    this.night = isNight() ? 1 : 0;
    this.moon = this.night;
    this.rise = rise && !reduced.matches ? 0 : 1; // the buildings come up when the page opens
    this.up = this.air = 1; // how far the city has risen into place, and how much of the sky (moon, birds) shows
    this.on = false;
    this.sheets = new Map(); // phones: a drawing → its sheet on this page
    document.addEventListener('themechange', () => this.change());
  }

  /** The place nearest to (x, y) where a circle of radius r is on none of the words: that is for the moon. */
  free(x, y, r, W, H) {
    const box = this.el.getBoundingClientRect(), words = [];
    for (const e of document.querySelectorAll('.hd>*')) if (getComputedStyle(e).visibility !== 'hidden') words.push(e.getBoundingClientRect());
    for (const e of this.el.parentElement === stage ? hero.querySelectorAll('.cx-wm,.cx-side p,.cx-btns a') : this.el.parentElement.querySelectorAll('.ct-copy :is(.label,h2,p,.ct-btns>*,.ct-mail)')) {
      if (!e.matches('p,h2')) { words.push(e.getBoundingClientRect()); continue; }
      const lines = document.createRange(); lines.selectNodeContents(e); words.push(...lines.getClientRects()); // the words themselves, not the whole width
    }
    const clear = (a, b) => words.every(w => !w.width || !w.height || a + r < w.left - box.left || a - r > w.right - box.left || b + r < w.top - box.top || b - r > w.bottom - box.top);
    if (clear(x, y)) return [x, y];
    let best = [x, y], far = Infinity;
    for (let b = r; b < H * 0.5; b += 6) for (let a = r; a < W - r; a += 8) { const d = Math.hypot(a - x, b - y); if (d < far && clear(a, b)) { far = d; best = [a, b]; } }
    return best;
  }

  /** Get the close drawings for day or night, once. */
  sharpen() {
    const name = isNight() ? 'night' : 'day';
    if (!art.near[name]) art.close(name).then(() => this.draw());
  }

  /** On screen or not: off screen it holds no memory. */
  show(on) {
    if (touch) on = this.keep || (on && (this.keep = true)); // phones keep it: building it again in the middle of a scroll costs more
    if (on === this.on) return;
    this.on = on;
    this.sky = '';
    if (on) { this.size(); this.draw(); } else { this.canvas.width = this.canvas.height = 0; for (const src of [...this.sheets.keys()]) this.toss(src); }
  }

  size() {
    const w = Math.round(this.el.clientWidth * art.dpr), h = Math.round(this.el.clientHeight * art.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.spot = null; }
  }

  fly(p, down) {
    if (reduced.matches || touch) down = 0;
    if (touch) { if (p > 0.05) this.sharpen(); this.to = [p, 0]; if (!this.chasing && (p !== this.p || down !== this.down)) { this.chasing = performance.now(); requestAnimationFrame(t => this.chase(t)); } return; }
    if (p === this.p && down === this.down) return;
    this.p = p; this.down = down;
    if (p > 0.05) this.sharpen();
    this.draw();
  }

  /** Phones: scrolling comes in uneven steps, so the camera follows it softly. */
  chase(now) {
    const [p] = this.to, glide = this.glide ||= new Glide(CONFIG.follow, this.p);
    this.p = document.querySelector('.curtain.is-on,.is-at-last') ? glide.set(p) : glide.go(p, now - this.chasing); // behind the curtain: straight there
    this.draw();
    greet(this.p);
    this.chasing = this.p === p ? 0 : now;
    if (this.chasing) requestAnimationFrame(t => this.chase(t));
  }

  /** The way in from the work: the skyline rises from below the screen, the nearest buildings first. */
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
    const name = to ? 'night' : 'day';
    Promise.all([art.get(name), this.on && this.p > 0.05 ? art.close(name) : 0]).then(() => {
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

  /** Size of a layer, and the line it stands on. */
  where(i, h, foot, H, e, drop) {
    const up = (1 - outExpo(clamp((this.rise * 1900 - i * 90) / 1500, 0, 1))) * (0.12 + i * 0.07) * H
      + Math.pow(1 - clamp((this.up - (4 - i) * 0.06) / 0.76, 0, 1), 2.2) * h;
    const from = H + drop - foot;
    return { s: 1 + (CONFIG.zoom[i] - 1) * e, stands: from + (CONFIG.stand[i] * H - from) * e - CONFIG.drift[i] * this.down * H + up };
  }

  /** Phones: the layers are sheets that the graphics chip moves and scales; nothing is drawn again. */
  place(W, H, e, sharp, drop) {
    const used = new Set(), now = performance.now();
    const put = (src, w, h, x, y, s, alpha, z) => {
      used.add(src);
      let c = this.sheets.get(src);
      if (!c) {
        c = document.createElement('canvas'); c.className = 'cx-layer';
        c.width = src.width; c.height = src.height; c.style.width = `${w}px`; c.style.height = `${h}px`;
        this.el.append(c); this.sheets.set(src, c);
        c.getContext('2d').drawImage(src, 0, 0); // only now: Safari doesn't show what was drawn before the canvas was on the page
      }
      if (c.hid) { c.hid = false; c.style.visibility = ''; }
      c.style.zIndex = z; c.style.opacity = alpha; c.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${s.toFixed(5)})`;
    };
    // all the way in, behind About and Who We Are, nothing moves any more: one still picture instead of five see-through ones
    const name = isNight() ? 'night' : 'day', still = e === 1 && this.night === (isNight() ? 1 : 0) && this.flat(name, W, H, drop);
    if (still) put(still, W, H, 0, 0, 1, 1, 25);
    else [['day', this.night < 1 ? 1 : 0], ['night', this.night]].forEach(([name, alpha], n) => {
      const set = art.sets[name], near = art.near[name]?.layers;
      if (!alpha || !set?.ready) return;
      set.layers.forEach(({ c, h, foot }, i) => {
        const { s, stands } = this.where(i, h, foot, H, e, drop), q = sharp > 0 && near?.[i], z = n * 10 + i * 2 + 1;
        const seen = q ? sharp * clamp((now - q.born) / 250, 0, 1) : 0;
        if (seen < 1) put(c, W, h, (W - W * s) / 2, stands - (h - foot) * s, s, alpha, z);
        if (seen > 0) put(q.c, q.w, q.h, (W - q.w * s) / 2, stands - q.up * s, s, alpha * seen, z + 1);
        if (q && now - q.born < 250) requestAnimationFrame(() => this.draw());
      });
    });
    // not needed right now: out of sight; not needed any more (day after night has come): gone
    const live = new Set(['day', 'night'].flatMap(n => (n === (isNight() ? 'night' : 'day') ? [...(art.sets[n]?.layers || []), ...(art.near[n]?.layers || []), art.near[n]?.still].map(l => l?.c) : [])));
    for (const [src, c] of this.sheets) if (!used.has(src)) { if (!live.has(src)) this.toss(src); else if (!c.hid) { c.hid = true; c.style.visibility = 'hidden'; } }
  }
  /** The five close layers in one picture, as they stand at the end of the zoom. */
  flat(name, W, H, drop) {
    const near = art.near[name], set = art.sets[name];
    if (!near?.ready || !set?.ready || performance.now() - Math.max(...near.layers.map(q => q.born)) < 260) return null;
    if (!near.still) {
      const c = document.createElement('canvas'), dpr = near.layers[0].c.width / near.layers[0].w / CONFIG.zoom[0], g = c.getContext('2d');
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      g.scale(dpr, dpr);
      near.layers.forEach((q, i) => { const { s, stands } = this.where(i, set.layers[i].h, set.layers[i].foot, H, 1, drop); g.drawImage(q.c, (W - q.w * s) / 2, stands - q.up * s, q.w * s, q.h * s); });
      near.still = { c };
    }
    return near.still.c;
  }
  toss(src) { const c = this.sheets.get(src); this.sheets.delete(src); c.remove(); c.width = c.height = 0; }

  draw() {
    if (!this.on || !this.canvas.width) return;
    const { ctx, night } = this, { dpr, k } = art, W = this.canvas.width / dpr, H = this.canvas.height / dpr;
    const e = reduced.matches ? +(this.p > 0.6) : Math.pow(this.p, 1.25), sharp = smooth(clamp((e - 0.55) / 0.38, 0, 1));
    const drop = H < 560 && W > H ? (VIEW[1] * k - H) * 0.45 : 0; // a phone on its side: the city sits lower, under the words
    const X = x => (x - VIEW[0] / 2) * k + W / 2, Y = y => H + drop - (VIEW[1] - y) * k;
    if (touch) this.place(W, H, e, sharp, drop);
    const small = W < 600, moonlight = small ? 1 - smooth(clamp((e - 0.2) / 0.45, 0, 1)) : 1; // on phones the moon is gone before the buildings of About close in
    const sky = [W, H, night, this.air, this.moon, small ? moonlight.toFixed(2) : e.toFixed(3)].join();
    if (touch && sky === this.sky) return; // nothing new in the sky
    this.sky = sky;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = night > 0.5 ? '#d8d4cc' : '#666';
    for (const [x, y, w, h, o] of SPECKS) { ctx.globalAlpha = o * this.air; ctx.fillRect(X(x), Y(y), w * k, h * k); }
    if (this.moon > 0) {
      // on phones: in the corner above the logo
      const at = this.spot ||= this.free(small ? W - 38 : X(930), small ? 90 : Y(318), 27 * k + (small ? 5 : 15), W, H);
      const mx = at[0], my = (small ? at[1] : at[1] + (Math.min(at[1], 128) - at[1]) * e) + 560 * k * (1 - this.moon), // it rises above the closer buildings
        g = ctx.createRadialGradient(mx, my, 0, mx, my, 110 * k);
      g.addColorStop(0, 'rgba(236,232,223,.22)'); g.addColorStop(1, 'rgba(236,232,223,0)');
      ctx.globalAlpha = night * this.air * moonlight;
      const dot = (x, y, r, f) => { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
      dot(mx, my, 110 * k, g); dot(mx, my, 27 * k, '#ece8df'); dot(mx - 8 * k, my - 6 * k, 5 * k, '#d9d4c9'); dot(mx + 9 * k, my + 7 * k, 3.5 * k, '#d9d4c9');
    }
    if (!touch) for (const [name, alpha] of [['day', night < 1 ? 1 : 0], ['night', night]]) {
      const set = art.sets[name];
      if (!alpha || !set?.ready) continue;
      ctx.globalAlpha = alpha;
      const near = art.near[name]?.ready && sharp > 0 ? art.near[name].layers : null;
      set.layers.forEach(({ c, h, foot }, i) => {
        const { s, stands } = this.where(i, h, foot, H, e, drop);
        const top = stands - (h - foot) * s;
        if (top >= H) return;
        ctx.globalAlpha = alpha;
        if (!near || sharp < 1) ctx.drawImage(c, (W - W * s) / 2, top, W * s, h * s);
        if (near) { const q = near[i]; ctx.globalAlpha = alpha * sharp; ctx.drawImage(q.c, (W - q.w * s) / 2, stands - q.up * s, q.w * s, q.h * s); }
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
const work = document.querySelector('#work');
const about = document.querySelector('#about');
// phones: the sky that covers the wall is a sheet of its own, so fading it paints nothing
const copy = end.querySelector('.ct-copy'), strip = end.querySelector('.ct-strip'), fade = touch ? document.createElement('div') : null;
if (fade) { fade.className = 'ct-fade'; end.prepend(fade); }
end.style.visibility = 'hidden'; // until you go there

function frame() {
  const p = clamp(window.scrollY / hero.offsetHeight, 0, 1), vh = window.innerHeight;
  if (!touch) greet(p);
  // sections more than a screen away take no graphics memory
  const g = work.getBoundingClientRect(), b = about.getBoundingClientRect();
  // the city stays at the end of the street, behind the banners and Who We Are, until the brick wall covers it
  const street = window.scrollY + g.top - hero.offsetHeight;
  first.show(g.top > -vh * 0.4);
  if (!first.on && !touch) art.near = {};
  first.fly(p, clamp((window.scrollY - hero.offsetHeight) / street, 0, 1));
  if (!touch) work.classList.toggle('is-far', g.top > vh * 2.2); // (switching this in the middle of a scroll costs phones more than it saves)
  if (!touch) about.classList.toggle('is-far', b.top > vh * 2.2 || b.bottom < -vh * 1.2);
}

/** The words on the main page fade as you leave it. */
function greet(p) {
  if (greet.p === p) return;
  greet.p = p;
  hero.style.setProperty('--p', p.toFixed(3));
  hero.classList.toggle('is-past', p > 0.7);
}

/** The last page: 0 = you stand in front of the wall, 1 = you're there. */
function arrive(e) {
  last.climb(e);
  // the words on the wall (work.css). Phones: they go or come once and fade by themselves; in every frame it would cost too much
  const out = touch ? (e > 0.07 ? '1' : '0') : smooth(clamp(e / 0.22, 0, 1)).toFixed(3);
  if (out !== arrive.out) { arrive.out = out; work.style.setProperty('--out', out); }
  const [from, over] = touch ? [0.16, 0.64] : [0.3, 0.42]; // a longer, softer fade on phones
  const cover = smooth(clamp((e - from) / over, 0, 1)).toFixed(3), words = smooth(clamp((e - 0.66) / 0.3, 0, 1));
  if (fade) { fade.style.opacity = cover; copy.style.opacity = strip.style.opacity = words; copy.style.transform = `translate3d(0,${((1 - words) * 32).toFixed(1)}px,0)`; }
  else { end.style.setProperty('--cover', cover); end.style.setProperty('--in', words.toFixed(3)); }
  if (end.inert !== e < 0.8) end.inert = e < 0.8;
}

// ── to the last page and back, behind the curtain ──
let way = 0, open = false, want = false, going = false; // way: what arrive() was told last
export const atLast = () => open && want; // (not any more once you are leaving)
/** @param y where the page should stand when you come back; nothing: where you were */
function put(on, y) {
  const { lenis } = window;
  open = on; way = +on;
  root.classList.toggle('is-at-last', on); root.classList.toggle('is-scroll-blocked', on);
  if (on) { lenis?.stop(); last.show(true); } else if (y !== undefined) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); }
  arrive(way);
  if (on) { last.spot = null; last.sky = ''; last.draw(); } // (the words stand in their place now)
  end.style.visibility = on ? 'visible' : 'hidden';
  if (!on && !touch) last.show(false);
  for (const e of [hero, about, work]) e.inert = on;
  document.dispatchEvent(new CustomEvent('lastpage'));
}
async function travel(y) {
  if (going) return;
  going = true;
  while (want !== open) if (!await behind(() => put(want, y))) await new Promise(r => setTimeout(r, 120)); // (pressed again, or Back, while it was still moving)
  going = false;
}
export function openLast() {
  if (want) return;
  want = true;
  history.pushState({ last: true }, '', '#contact'); // a page of its own, so Back leaves it and not the site
  travel();
}
export function closeLast(y) {
  if (!want) return;
  want = false;
  history.replaceState(null, '', location.pathname + location.search);
  travel(y);
}
window.addEventListener('popstate', e => { want = !!e.state?.last; travel(); });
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
if (location.hash === '#contact') { want = true; history.replaceState({ last: true }, ''); put(true); }
art.get(isNight() ? 'night' : 'day').then(() => {
  first.open(); last.draw();
  if (touch) setTimeout(() => quiet().then(() => { last.show(true); arrive(way); first.sharpen(); }), 2200); // ready before you need it
});
