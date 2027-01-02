/**
 * The camera between the pages: it never cuts, it only moves through the city.
 *
 *   About and Who We Are come up from down the street: a little smaller, settling into place as they arrive.
 *   The last page: the skyline rises in front of wherever you are, and the sky covers it (main-page.js).
 *
 * The flight into the skyline is in main-page.js, the street in street.js, the campaigns in work.js.
 */
import { aboutDrift, clamp, onScroll, reduced, smooth, touch } from './scroll.js?v=4dfea838';

const CONFIG = {
  far: 0.84,       // size of a building when it first shows at the bottom of the screen
  settled: 0.36,   // it has arrived when its top is this far down the screen
  leave: 0.94,     // size of About by the time it has left at the top
};

const win = document.querySelector('.ab-win'), house = document.querySelector('.bd'), inner = document.querySelector('.ab-inner');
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

function frame() {
  if (!touch) {
    const vh = window.innerHeight;
    set(inner, 'transform', `translate3d(0,${aboutDrift(window.scrollY).toFixed(2)}px,0)`);
    if (!reduced.matches) { arrive(win, vh, true); arrive(house, vh, false); }
  }
}
onScroll(frame);
window.addEventListener('resize', frame, { passive: true });
frame();
