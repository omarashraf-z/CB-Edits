/**
 * The city: the main page and the last page, over the same Cairo skyline (from City Boys 3).
 *
 * Main page: scrolling flies the camera in: the near rooftops rush past, the far city hazes out, and the
 * street of the About section (street.js) rises on both sides. The skyline stays pinned behind it as the sky.
 * Last page: the same flight backwards. The skyline waits behind the Gigs building, and as the building
 * slides away the camera pulls back out until the whole city is there again.
 */
import { DAY, NIGHT, skylineLayers } from './cairo-skyline.js';
import { isNight } from './theme.js';

const CONFIG = {
  zoom: [0.1, 0.24, 0.5, 1.1, 1.9], // extra size of each layer once you've flown in, far → near
  sink: [0, 0.01, 0.03, 0.1, 0.2],  // …and how far it drops (share of the screen)
  haze: 0.8,                        // how much the skyline melts into the sky behind About
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

// every layer is drawn once per palette and shared by both pages
const urls = {};
const layerUrls = (name, palette) => (urls[name] ||= skylineLayers(palette).map(svg => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))));

/** One skyline on the page; fly(p) puts the camera p of the way in. */
class City {
  constructor(el) {
    this.el = el;
    this.haze = el.querySelector('.cx-haze');
    this.stacks = {};
    this.p = 0;
    this.build('day', DAY);
    if (isNight()) this.build('night', NIGHT);
    const night = () => this.build('night', NIGHT);
    document.addEventListener('themechange', night);
    // the night city is drawn ahead of time, once the page is quiet, so the switch is instant
    (window.requestIdleCallback || (f => setTimeout(f, 1500)))(night);
  }

  build(name, palette) {
    if (this.stacks[name]) return;
    const box = this.el.querySelector(`.cx-stack--${name}`);
    this.stacks[name] = layerUrls(name, palette).map((src, i) => {
      const img = new Image();
      img.src = src;
      img.alt = '';
      img.draggable = false;
      img.style.setProperty('--i', i);
      box.append(img);
      return img;
    });
    this.fly(this.p, true);
  }

  fly(p, force) {
    if (p === this.p && !force) return;
    this.p = p;
    const e = reduced.matches ? 0 : Math.pow(p, 1.25);
    for (const k in this.stacks) this.stacks[k].forEach((img, i) => {
      img.style.transform = `translate3d(0,${(CONFIG.sink[i] * e * 100).toFixed(2)}%,0) scale(${(1 + CONFIG.zoom[i] * e).toFixed(4)})`;
    });
    this.haze.style.opacity = (CONFIG.haze * clamp((p - 0.25) / 0.75, 0, 1)).toFixed(3);
  }
}

const hero = document.querySelector('.cx-hero');
const first = new City(document.querySelector('.cx-stage .cx-sky'));
const end = document.querySelector('.ct');
const last = new City(end.querySelector('.cx-sky'));
const gigs = document.querySelector('#work');

function frame() {
  const p = clamp(window.scrollY / hero.offsetHeight, 0, 1.4);
  first.fly(p);
  hero.style.setProperty('--p', Math.min(p, 1).toFixed(3));
  // how much of the Gigs building still covers the last page: 1 = all of it, 0 = gone
  const q = clamp(gigs.getBoundingClientRect().bottom / window.innerHeight, 0, 1);
  end.style.visibility = q < 1 ? '' : 'hidden';
  if (q < 1) { last.fly(q * 0.9); end.style.setProperty('--in', clamp((0.36 - q) / 0.3, 0, 1).toFixed(3)); }
}
window.addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
window.addEventListener('resize', frame, { passive: true });
frame();
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-city-in')));
