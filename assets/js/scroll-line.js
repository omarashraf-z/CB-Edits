/**
 * The line on the right: it fills as you scroll, with a dot for every page.
 * Click a dot to go there, or drag along the line. The dots are evenly spaced, although Gigs is by far the
 * longest page, so between two dots the line runs at that page's own pace. On phones it only shows the way.
 */
import { aboutStop } from './header.js';
import { goTo } from './curtain.js';
import { clamp, onScroll } from './scroll.js';

const top = (q, off = 0) => document.querySelector(q).getBoundingClientRect().top + window.scrollY - off;
const end = () => document.documentElement.scrollHeight - window.innerHeight;
const PAGES = [
  ['Home', () => 0],
  ['About', aboutStop],
  ['Who we are', () => { const b = document.querySelector('.bd'); return top('.ab-inner') + b.offsetTop + b.offsetHeight * 0.35 - window.innerHeight * 0.4; }], // with its sign in view
  ['Gigs', () => top('#work')],
  ['Contact', end],
];

const el = document.querySelector('.line'), rail = el.querySelector('.line-rail');
const dots = PAGES.map(([name], i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'line-dot';
  b.style.top = `${(i / (PAGES.length - 1)) * 100}%`;
  b.innerHTML = `<span class="label">${name}</span>`;
  b.addEventListener('click', () => { measure(); goTo(stops[i]); });
  rail.append(b);
  return b;
});

let stops = [];
function measure() {
  stops = PAGES.map(([, at]) => clamp(at(), 0, end()));
  for (let i = 1; i < stops.length; i++) stops[i] = Math.max(stops[i], stops[i - 1] + 1);
  draw();
}

let now = -1;
function draw() {
  const y = window.scrollY, n = stops.length - 1;
  let i = 0;
  while (i < n - 1 && y >= stops[i + 1]) i++;
  const p = clamp((i + clamp((y - stops[i]) / (stops[i + 1] - stops[i]), 0, 1)) / n, 0, 1);
  rail.style.setProperty('--p', p.toFixed(4));
  const at = Math.floor(p * n + 0.12); // a dot lights up just before the line reaches it
  if (at === now) return;
  now = at;
  dots.forEach((d, k) => { d.classList.toggle('is-past', k <= at); if (k === at) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
}

// drag along the line
rail.addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('.line-dot')) return;
  e.preventDefault();
  measure();
  rail.setPointerCapture(e.pointerId);
  el.classList.add('is-dragging');
  const move = ev => {
    const r = rail.getBoundingClientRect(), t = clamp((ev.clientY - r.top) / r.height, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(t));
    const y = stops[i] + (stops[i + 1] - stops[i]) * (t - i);
    if (window.lenis) window.lenis.scrollTo(y, { lerp: 0.16, force: true }); else window.scrollTo(0, y);
  };
  const stop = () => { el.classList.remove('is-dragging'); rail.removeEventListener('pointermove', move); };
  rail.addEventListener('pointermove', move);
  rail.addEventListener('pointerup', stop, { once: true });
  rail.addEventListener('pointercancel', stop, { once: true });
  move(e);
});

onScroll(draw);
new ResizeObserver(measure).observe(document.body);
window.addEventListener('resize', measure, { passive: true });
window.addEventListener('load', measure, { once: true });
measure();
