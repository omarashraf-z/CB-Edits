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

const list = [];
let last = NaN, queued = false;
const run = () => { queued = false; const y = window.scrollY; if (y !== last) { last = y; for (const fn of list) fn(y); } };
window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(run); } }, { passive: true });
const join = () => { if (!window.lenis) return false; window.lenis.on('scroll', run); return true; };
if (!join()) window.addEventListener('load', join, { once: true });

export function onScroll(fn) { list.push(fn); }

/** How long the camera pulls back from the Gigs building, in pixels (.s-work is this much taller in city.css). */
export const exitLength = () => document.querySelector('.s-work .s__mask-outer')?.clientHeight || window.innerHeight;
