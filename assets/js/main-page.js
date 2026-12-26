/**
 * The main page: the Cairo skyline from City Boys 3 with the studio wordmark over it.
 * Scrolling flies the camera in: the near rooftops rush past, the far city hazes out, and the street
 * of the About section (street.js) rises on both sides. The skyline stays pinned behind it as the sky.
 */
import { DAY, NIGHT, skylineLayers } from './cairo-skyline.js';
import { isNight } from './theme.js';

const CONFIG = {
  zoom: [0.1, 0.24, 0.5, 1.1, 1.9], // extra size of each layer once you've flown in, far → near
  sink: [0, 0.01, 0.03, 0.1, 0.2],  // …and how far it drops (share of the screen)
  haze: 0.8,                        // how much the skyline melts into the sky behind About
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const sky = document.querySelector('.cx-sky');
const hero = document.querySelector('.cx-hero');
const haze = sky.querySelector('.cx-haze');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

const stacks = {};
function buildStack(name, palette) {
  if (stacks[name]) return;
  const box = sky.querySelector(`.cx-stack--${name}`);
  stacks[name] = skylineLayers(palette).map((svg, i) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.alt = '';
    img.draggable = false;
    img.style.setProperty('--i', i);
    box.append(img);
    return img;
  });
}
buildStack('day', DAY);
if (isNight()) buildStack('night', NIGHT);
document.addEventListener('themechange', () => { buildStack('night', NIGHT); last = -1; frame(); });
// the night city is drawn ahead of time, once the page is quiet, so the switch is instant
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { buildStack('night', NIGHT); last = -1; frame(); });

let last = -1;
function frame() {
  const p = clamp(window.scrollY / hero.offsetHeight, 0, 1.4);
  if (p === last) return;
  last = p;
  const e = reduced.matches ? 0 : Math.pow(Math.min(p, 1.4), 1.25);
  for (const k in stacks) stacks[k].forEach((img, i) => {
    img.style.transform = `translate3d(0,${(CONFIG.sink[i] * e * 100).toFixed(2)}%,0) scale(${(1 + CONFIG.zoom[i] * e).toFixed(4)})`;
  });
  haze.style.opacity = (CONFIG.haze * clamp((p - 0.25) / 0.75, 0, 1)).toFixed(3);
  hero.style.setProperty('--p', Math.min(p, 1).toFixed(3));
}
window.addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
window.addEventListener('resize', () => { last = -1; frame(); }, { passive: true });
frame();
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-city-in')));
