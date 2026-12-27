/**
 * Scrolling, for everything that moves with it.
 *
 * onScroll(fn) runs fn in the very frame the page moves. (The browser's own scroll event comes one frame
 * later, which made drawings tremble against the page.)
 */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = t => t * t * (3 - 2 * t);
export const outCubic = t => 1 - Math.pow(1 - t, 3);
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Phones and tablets scroll on their own, ahead of any script: something a script moves against the page arrives a
 * frame late, and shakes. So there the page's words and buildings simply scroll; only what is behind them moves.
 */
export const touch = window.matchMedia('(pointer:coarse)').matches;

/**
 * Something that follows a target softly: it picks up speed and slows down, whatever steps the target takes.
 * go(to, ms) moves it on by one frame and returns where it is.
 */
export class Glide {
  constructor(pace, at = 0) { this.pace = pace; this.set(at); }
  set(at) { this.at = this.lead = at; return at; }
  go(to, ms, tiny = 0.0004) {
    const k = 1 - Math.pow(1 - this.pace, clamp(ms, 4, 34) / 16.7); // after a hiccup it glides on instead of jumping
    this.lead += (to - this.lead) * k; this.at += (this.lead - this.at) * k;
    if (Math.abs(to - this.at) < tiny && Math.abs(to - this.lead) < tiny) this.set(to);
    return this.at;
  }
}

const list = [];
let last = NaN, queued = false;
const run = () => { queued = false; const y = window.scrollY; if (y !== last) { last = y; for (const fn of list) fn(y); } };
window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(run); } }, { passive: true });
const join = () => {
  if (touch) return true; // the phone's own scroll event is all there is
  if (!window.lenis) return false; window.lenis.on('scroll', run); return true; };
if (!join()) window.addEventListener('load', join, { once: true });

export function onScroll(fn) { list.push(fn); }

/** The screen's height for anything that moves with the scroll: a phone's address bar sliding away doesn't change it. */
let size = [0, 0];
export function steadyHeight() {
  const w = window.innerWidth, h = window.innerHeight;
  if (w !== size[0] || Math.abs(h - size[1]) >= 140 || window.matchMedia('(pointer:fine)').matches) size = [w, h];
  return size[1];
}

/** How long the camera pulls back from the Gigs building, in pixels (.s-work is this much taller in city.css). */
export const exitLength = () => document.querySelector('.s-work .s__mask-outer')?.clientHeight || window.innerHeight;

/**
 * How far the banners and the Who We Are building are shifted down at scroll position y: they drift a little against
 * the scroll, and from the moment the Gigs roof shows, the building stands on it and moves with it exactly.
 */
const sky = document.querySelector('.cx-sky');
export function aboutDrift(y) {
  if (touch) return 0; // they stand still on the page (city.css)
  const s = document.querySelector('.s-about'), css = getComputedStyle(s), vh = sky?.clientHeight || window.innerHeight; // the sky is as tall as the screen without its address bar
  const up = parseFloat(css.paddingTop), on = parseFloat(css.paddingBottom) + 3, range = window.innerWidth > 767 ? 400 : 200;
  const top = s.getBoundingClientRect().top + window.scrollY, left = 1 - clamp((y + vh - top) / s.offsetHeight, 0, 1); // 1 = About shows up, 0 = the roof does
  const d = on - (range + on) * ((left * left * 1.15) / (left + 0.15)), min = -0.95 * up; // slows down before it lands
  return left ? Math.min(on, (d + min + Math.hypot(d - min, 80)) / 2) : on;
}
