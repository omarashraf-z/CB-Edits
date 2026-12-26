/**
 * The last section ("Let's Work"): the City Boys studio at street level.
 *
 * Coming down from the Gigs building you reach its ground floor: a shopfront with the
 * studio's sign, a striped awning, a display window with a neon "Let's Work" over a lit
 * studio, and a glass door. Clicking the door (or the email plate) swings it open and
 * opens the contact form (contact-form.js listens for "contact:open").
 *
 * This script draws the building's upper floors above the shop (the same small square windows as the
 * Gigs building, gigs-facade.js), turns the neon on when the section comes into view, and opens the door. Everything else is markup in index.html and the .sf rules in style.css.
 */

import { E as emitter } from './emitter.js';

const CONFIG = {
  cols: 30, minCell: 34, window: 0.46, // the small windows above the shop (the same as in gigs-facade.js)
  lit: 0.34,         // share of lit windows
  seed: 41,
  doorDelay: 450,    // ms between the door swinging open and the contact form opening
};

const NS = 'http://www.w3.org/2000/svg';
const r1 = v => Math.round(v * 10) / 10;
const rect = (x, y, w, h) => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

/** A stable random number for a window, so the pattern never jumps. */
function hash(a, b, salt) {
  let h = Math.imul(a + 131, 374761393) ^ Math.imul(b + 977, 668265263) ^ Math.imul(salt + CONFIG.seed, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

class Storefront {
  constructor(el) {
    this.el = el;
    this.svg = el.querySelector('.js-sf-floors');
    this.door = el.querySelector('.js-sf-door');
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const names = ['dark', 'lit1', 'lit2', 'lit3'];
    this.paths = {};
    for (const n of names) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', `s__facade__${n.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}`);
      this.svg.appendChild(p);
      this.paths[n] = p;
    }

    new ResizeObserver(() => this.drawFloors()).observe(this.svg);
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) this.el.classList.add('is-on');
    }, { threshold: 0.35 }).observe(el);

    this.door.addEventListener('click', e => this.open(e));
    el.querySelector('.js-sf-contact')?.addEventListener('click', e => this.open(e));
  }

  /** The building's small square windows above the shop, the same grid as the Gigs building. */
  drawFloors() {
    const W = this.svg.clientWidth, H = this.svg.clientHeight;
    if (!W || !H) return;
    const d = { dark: '', lit1: '', lit2: '', lit3: '' };
    const cell = Math.max(CONFIG.minCell, W / CONFIG.cols), win = cell * CONFIG.window, nx = Math.ceil(W / 2 / cell) + 1;
    for (let j = 0; j * cell < H; j++) {
      for (let i = -nx; i < nx; i++) {
        const tone = hash(i, j, 2);
        d[hash(i, j, 1) < CONFIG.lit ? (tone < 0.5 ? 'lit1' : tone < 0.8 ? 'lit2' : 'lit3') : 'dark'] += rect(W / 2 + (i + 0.5) * cell - win / 2, H - (j + 0.75) * cell - win / 2, win, win);
      }
    }
    for (const k in d) this.paths[k].setAttribute('d', d[k]);
  }

  /** Swing the door open, then open the contact form; close the door again behind it. */
  open(e) {
    e.preventDefault();
    if (this.opening) return;
    this.opening = true;
    this.el.classList.add('is-open');
    const delay = this.reduced.matches ? 0 : CONFIG.doorDelay;
    setTimeout(() => emitter.emit('contact:open'), delay);
    setTimeout(() => { this.el.classList.remove('is-open'); this.opening = false; }, delay + 1400);
  }
}

const el = document.querySelector('.js-storefront');
if (el) new Storefront(el);
