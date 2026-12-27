/**
 * The camera between the pages: it never cuts, it only moves through the city.
 *
 *   About and Who We Are come up from down the street: a little smaller, settling into place as they arrive.
 *   After Gigs the camera pulls back from the building until it is one small building in the skyline.
 *
 * The flight into the skyline is in main-page.js, the street in street.js, the way into the room in work.js.
 */
import { clamp, exitLength, onScroll, reduced, smooth } from './scroll.js';

const CONFIG = {
  far: 0.84,       // size of a building when it first shows at the bottom of the screen
  settled: 0.36,   // it has arrived when its top is this far down the screen
  leave: 0.94,     // size of About by the time it has left at the top
  city: { size: 0.17, width: 0.44 },       // the Gigs building seen from afar, and how much of its wall is left
  cityPhone: { size: 0.21, width: 0.8 },
};

const root = document.documentElement;
const win = document.querySelector('.ab-win'), house = document.querySelector('.bd'), inner = document.querySelector('.ab-inner');
const gigs = document.querySelector('#work'), wall = gigs.querySelector('.s__mask-outer'), room = gigs.querySelector('.s__inner'), scene = gigs.querySelector('.js-scene');
const set = (el, name, value) => { if (el[name] !== value) { el[name] = value; el.style[name] = value; } };

/** Where something sits on screen without its own scaling. */
const topOf = el => inner.getBoundingClientRect().top + el.offsetTop;

function arrive(el, vh, leaves) {
  const top = topOf(el), bottom = top + el.offsetHeight;
  let s = 1, from = '50% 0';
  if (top > vh * CONFIG.settled) s = CONFIG.far + (1 - CONFIG.far) * smooth(clamp((vh - top) / (vh * (1 - CONFIG.settled)), 0, 1));
  else if (leaves && bottom < vh * 0.7) { s = 1 - (1 - CONFIG.leave) * smooth(clamp((vh * 0.7 - bottom) / (vh * 0.7), 0, 1)); from = '50% 100%'; }
  set(el, 'transformOrigin', from);
  set(el, 'transform', s === 1 ? 'none' : `scale(${s.toFixed(4)})`);
}

/** How far the camera has pulled back from the Gigs building: 0 = in front of it, 1 = back over the city. */
export function pulledBack() {
  const len = exitLength(), left = gigs.getBoundingClientRect().bottom - window.innerHeight;
  const e = clamp(1 - left / len, 0, 1), inside = parseFloat(scene.style.getPropertyValue('--state')) || 0;
  return e * (1 - smooth(clamp(inside * 4, 0, 1))); // never before you're back out of the window
}

function pull() {
  const e = pulledBack();
  gigs.classList.toggle('is-leaving', e > 0 && e < 1);
  gigs.classList.toggle('is-gone', e >= 1);
  if (e === pull.last) return;
  pull.last = e;
  if (e <= 0 || e >= 1) { for (const el of [wall, room]) { set(el, 'transform', ''); set(el, 'opacity', ''); } return; }
  const to = root.clientWidth < 768 ? CONFIG.cityPhone : CONFIG.city;
  const t = smooth(clamp(e / 0.8, 0, 1)), s = Math.pow(to.size, t); // steady, like a camera moving away
  const cut = ((1 - to.width) / 2) * smooth(clamp(e / 0.5, 0, 1)) * 100;
  gigs.style.setProperty('--cut', cut.toFixed(2) + '%');
  for (const el of [wall, room]) {
    set(el, 'transformOrigin', `50% ${wall.clientHeight}px`);
    set(el, 'transform', `scale(${s.toFixed(4)})`);
    set(el, 'opacity', String(+(1 - smooth(clamp((e - 0.74) / 0.22, 0, 1))).toFixed(3)));
  }
}

function frame() {
  const vh = window.innerHeight;
  if (!reduced.matches) { arrive(win, vh, true); arrive(house, vh, false); }
  pull();
}
onScroll(frame);
window.addEventListener('resize', frame, { passive: true });
// the way out of the room is a little behind the scroll, so keep looking while it settles
new IntersectionObserver(([e]) => { frame.on = e.isIntersecting; const tick = () => { if (frame.on) { pull(); requestAnimationFrame(tick); } }; tick(); }).observe(gigs.nextElementSibling?.parentElement.querySelector('#contact') || gigs);
frame();
