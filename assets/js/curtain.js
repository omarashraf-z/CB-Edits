/**
 * Menu links. A page close by: a smooth scroll. Further away: a skyline rises over the screen, the page
 * changes behind it, and it rises on out of the way, instead of racing through everything in between. The last page always
 * comes and goes like that (main-page.js).
 */
import { DAY, NIGHT, VIEW, skylineLayers } from './cairo-skyline.js?v=e04b85d2';
import { isNight } from './theme.js?v=e04b85d2';
import { reduced } from './scroll.js?v=e04b85d2';
import { S as ScrollTrigger } from './scroll-trigger.js?v=e04b85d2';

const CONFIG = {
  near: 1.4,                             // screens: up to here it scrolls
  up: 620, away: 720, hold: 120, lag: 90, // milliseconds
  ease: 'cubic-bezier(.7,0,.2,1)', easeAway: 'cubic-bezier(.6,0,.15,1)',
  layers: [[2, 812], [4, 898]],          // which of the skyline's layers rise (a grey one, then the near one) and where they stand
  cell: 21, win: 6, lit: 0.2,            // the windows below the rooftops
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const frames = n => new Promise(r => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });

let el, parts, busy = false;
function build() {
  el = document.createElement('div');
  el.className = 'curtain';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = CONFIG.layers.map(() => '<div class="curtain-row"><i></i></div>').join('');
  const mark = document.querySelector('.hd-cb').cloneNode(true);
  mark.setAttribute('class', 'curtain-mark');
  el.lastElementChild.append(mark);
  document.querySelector('.hd').after(el); // under the header, which stays put
  parts = [...el.children];
}
/** A tile of wall with a few lit windows, the same every time. */
function windows(color, seed) {
  const { cell, win, lit } = CONFIG, n = 24;
  let d = '', v = 7 + seed;
  for (let i = 0; i < n * n; i++) { v = (v * 16807) % 2147483647; if (v / 2147483647 < lit) d += `M${(i % n) * cell} ${Math.floor(i / n) * cell}h${win}v${win}h-${win}z`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n * cell}" height="${n * cell}"><path fill="${color}" d="${d}"/></svg>`;
}
/** One of the skyline's layers as a picture, standing on `foot`. */
export function rooftops(n, foot) {
  const [body, top] = skylineLayers(isNight() ? NIGHT : DAY)[n];
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} ${VIEW[0]} ${foot - top}" preserveAspectRatio="xMidYMax slice">${body}</svg>`)}")`;
}
function paint() {
  const night = isNight(), P = night ? NIGHT : DAY;
  CONFIG.layers.forEach(([n, foot], i) => {
    parts[i].style.setProperty('--wall', P.layers[n][0]);
    parts[i].firstChild.style.backgroundImage = rooftops(n, foot);
    parts[i].style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(windows(P.layers[n][1], i))}")`;
  });
}

export async function goTo(y) {
  const max = document.documentElement.scrollHeight - window.innerHeight, { lenis } = window;
  y = Math.min(Math.max(0, y), max);
  if (busy) return;
  const jump = () => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); };
  if (!reduced.matches && lenis && Math.abs(y - window.scrollY) < CONFIG.near * window.innerHeight) {
    lenis.scrollTo(y, { duration: 1.3, easing: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) });
    return;
  }
  await behind(jump);
}

/** Bring the skyline up over the screen, let change() happen behind it, and take it away. @returns {boolean} false: it is busy */
export async function behind(change) {
  const { lenis } = window;
  if (busy) return false;
  if (reduced.matches) { change(); return true; }
  busy = true;
  if (!el) build();
  paint();
  el.classList.add('is-on');
  lenis?.stop();
  const move = (a, b, ms, easing) => Promise.all(parts.map((p, i) => p.animate([{ transform: `translateY(${a})` }, { transform: `translateY(${b})` }], { duration: ms, delay: i * CONFIG.lag, easing, fill: 'both' }).finished));
  try {
    await frames(2);
    await move('0', '-200%', CONFIG.up, CONFIG.ease);
    change();
    // behind the curtain everything goes straight to its place
    await frames(2);
    ScrollTrigger.update();
    ScrollTrigger.getAll().forEach(t => t.getTween?.()?.progress(1));
    await wait(CONFIG.hold);
    await move('-200%', '-400%', CONFIG.away, CONFIG.easeAway);
  } finally {
    parts.forEach(p => p.getAnimations().forEach(a => a.cancel()));
    el.classList.remove('is-on');
    if (!document.documentElement.classList.contains('is-at-last')) lenis?.start();
    busy = false;
  }
  return true;
}
