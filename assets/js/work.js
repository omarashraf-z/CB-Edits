/**
 * The Work page: "Selected work" from City Boys 3, on the brick wall.
 *
 * The wall scrolls in under Who We Are and stays; from there scrolling moves along the strip of campaigns, and when you
 * stop it settles on one. Sideways works too: two fingers on a trackpad, or dragging the strip on a touch screen. The
 * arrows and the Tab key go from one to the next; a click opens it
 * (campaign.js). After the last one the city rises in front of the wall (camera.js, main-page.js).
 *
 * The campaigns are in campaigns.js, the look in work.css, the bricks in work-wall.js.
 */
import { openCampaign } from './campaign.js?v=dbd6dd2b';
import { CAMPAIGNS } from './campaigns.js?v=dbd6dd2b';
import { layBricks } from './work-wall.js?v=dbd6dd2b';
import { Glide, clamp, onScroll, outCubic, reduced, smooth, touch } from './scroll.js?v=dbd6dd2b';

const CONFIG = {
  step: 0.6,    // from one campaign to the next, in screens of scrolling
  rest: 0.25,   // the first and the last one stay this long, in screens
  settle: 180,  // ms after you stop scrolling
  nudge: 0.18,  // scrolled further than this share of a step: on to the next one, less: back
  ahead: 5,     // photos loaded before you reach them
  // a finger on the strip: how much further than the finger it goes, how far is enough for the next one (share of the
  // way), how fast a flick is (px per ms), how far it carries (ms), and how long it takes to arrive (seconds)
  drag: { gain: 1.15, enough: 0.12, flick: 0.18, carry: 240, arrive: 0.42 },
  follow: 0.24, // phones report their scrolling in steps; the strip follows softly (see main-page.js)
};
const N = CAMPAIGNS.length, two = n => String(n).padStart(2, '0');

const el = document.querySelector('#work'), $ = s => el.querySelector(s);
const stage = $('.wk-stage'), wall = $('.wk-wall'), gallery = $('.wk-gallery'), strip = $('.wk-strip');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** Open a campaign; when you close it, the strip stands at the one you were looking at. */
const open = i => openCampaign(i, last => { if (last !== Math.round(at())) go(last, true); });

// ── what is on the page ──
const cards = CAMPAIGNS.map((c, i) => {
  const li = make('li', 'wk-card'), b = make('button', 'wk-open'), frame = make('span', 'wk-photo'), img = make('img');
  b.type = 'button';
  b.setAttribute('aria-label', `${c.name}: see the campaign`);
  img.alt = ''; img.decoding = 'async'; img.style.objectPosition = c.focus;
  frame.append(img);
  b.append(frame);
  b.addEventListener('click', () => open(i));
  li.append(b, make('h3', 'wk-title', c.title));
  if (c.line) li.append(make('p', 'wk-line', c.line));
  strip.append(li);
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) go(i); });
  return { li, img, src: c.cover };
});
const infos = CAMPAIGNS.map((c, i) => {
  const d = make('div', 'wk-info'), b = make('button', 'btn btn-solid', 'See the campaign');
  b.type = 'button';
  b.insertAdjacentHTML('beforeend', '<svg class="arr" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 9.5L9.5 2.5M4 2.5h5.5V8" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>');
  b.addEventListener('click', () => open(i));
  if (c.blurb) d.append(make('p', '', c.blurb));
  if (c.tags.length) d.append(make('p', 'wk-did label', c.tags.map(t => t.replaceAll(' ', '\u00a0')).join(' / ')));
  d.append(b);
  $('.wk-infos').append(d);
  return d;
});
const roll = $('.wk-roll span'), track = $('.wk-track i'), arrows = [...el.querySelectorAll('[data-move]')];
roll.append(...CAMPAIGNS.map((_, i) => make('b', '', two(i + 1))));
$('.wk-of').textContent = `/${two(N)}`;
el.style.setProperty('--run', CONFIG.rest * 2 + (N - 1) * CONFIG.step);

// ── where you are ──
let size = { w: 1, gap: 0, small: 1, end: 0 }, unit = 1, wide = [], shown = -1, glide = new Glide(CONFIG.follow), chasing = 0;
const top = () => el.getBoundingClientRect().top + window.scrollY;
/** Which campaign the scroll position is at: 0 = the first, 1.5 = halfway from the second to the third. */
const at = () => clamp((-el.getBoundingClientRect().top / unit - CONFIG.rest) / CONFIG.step, 0, N - 1);
/** …and the scroll position of a campaign. */
const stop = i => top() + (CONFIG.rest + i * CONFIG.step) * unit;

function measure() {
  unit = stage.clientHeight;
  const css = getComputedStyle(el), g = getComputedStyle(gallery), w = parseFloat(getComputedStyle(cards[0].li).width);
  const gap = parseFloat(getComputedStyle(strip).columnGap) || 0, small = parseFloat(css.getPropertyValue('--small')) || 1;
  // the strip stops when the last photo reaches the right margin: the wall is never empty (phones show one at a time)
  const room = gallery.clientWidth - parseFloat(g.paddingLeft) - parseFloat(g.paddingRight);
  size = { w, gap, small, end: w > room * 0.6 ? Infinity : Math.max(0, (N - 1) * (w * small + gap) + w - room) };
  wide = [...roll.children].map(b => b.getBoundingClientRect().width);
  layBricks(wall);
  shown = -1;
  frame();
}

function show(p) {
  if (p === shown) return;
  shown = p;
  // the one in front is full size, the others are smaller and stand on the same line
  const { w, gap, small, end } = size;
  let x = -Math.min(p * (w * small + gap), end);
  cards.forEach(({ li }, i) => {
    const lit = smooth(clamp(1 - Math.abs(p - i), 0, 1)), s = small + (1 - small) * lit;
    li.style.transform = `translate3d(${x.toFixed(2)}px,0,0) scale(${s.toFixed(4)})`;
    li.style.setProperty('--lit', lit.toFixed(3));
    x += w * s + gap;
  });
  roll.style.transform = `translate3d(0,${(-p).toFixed(4)}em,0)`;
  const a = Math.floor(p), z = Math.min(N - 1, a + 1); // 11 is narrower than 02: the total stays right beside it
  roll.parentNode.style.width = `${(wide[a] + (wide[z] - wide[a]) * (p - a)).toFixed(2)}px`;
  track.style.transform = `scaleX(${((p + 1) / N).toFixed(4)})`;
  infos.forEach((d, i) => {
    const o = smooth(clamp((0.46 - Math.abs(p - i)) / 0.16, 0, 1));
    d.style.opacity = o.toFixed(3);
    d.style.visibility = o ? 'visible' : 'hidden';
    d.style.transform = `translate3d(0,${((1 - o) * (i < p ? -12 : 12)).toFixed(1)}px,0)`;
  });
  const i = Math.round(p);
  arrows.forEach(b => b.setAttribute('aria-disabled', i + +b.dataset.move < 0 || i + +b.dataset.move >= N));
}

/** The photos near you are fetched, once the page is close. */
function load(p) {
  const { top: t, bottom } = el.getBoundingClientRect();
  if (t > unit * 2 || bottom < -unit) return;
  cards.forEach((c, i) => { if (!c.on && Math.abs(i - p) <= CONFIG.ahead) { c.on = true; c.img.src = c.src; } });
}

function frame() {
  const p = reduced.matches ? Math.round(at()) : at();
  load(p);
  if (!touch || reduced.matches) show(p);
  else if (!chasing && p !== shown) { chasing = performance.now(); requestAnimationFrame(chase); }
}
/** Phones: softly after the finger; straight there behind the curtain of a menu link, or when it was off screen. */
function chase(now) {
  const p = at(), jump = shown < 0 || direct || document.querySelector('.curtain.is-on');
  show(jump ? glide.set(p) : glide.go(p, now - chasing));
  chasing = shown === p ? 0 : now;
  if (chasing) requestAnimationFrame(chase);
}

// ── from one to the next ──
let aim = null, settled = 0, timer = 0, finger = false, direct = false; // direct: the strip is right where the scroll is, no softness on top
function go(i, now, quick) {
  aim = settled = clamp(i, 0, N - 1);
  const y = stop(aim), { lenis } = window;
  if (Math.abs(y - window.scrollY) < 2) return;
  if (now && lenis) lenis.scrollTo(y, { immediate: true, force: true }); else if (!lenis || reduced.matches) window.scrollTo(0, y); else lenis.scrollTo(y, quick ? { duration: CONFIG.drag.arrive, easing: outCubic } : { duration: 0.9, easing: smooth });
}
const move = d => go((aim ?? Math.round(at())) + d);
arrows.forEach(b => b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') move(+b.dataset.move); }));

/** You stopped scrolling: settle on a campaign, on in the direction you were going. */
function settle() {
  aim = drift = null; direct = false;
  if (finger || document.querySelector('.is-scroll-blocked,dialog[open],.curtain.is-on')) return;
  const p = at(), d = p - settled;
  if (p <= 0 || p >= N - 1) { settled = p; return; } // on the way in or out nothing pulls at you
  go(d > CONFIG.nudge ? Math.ceil(p - CONFIG.nudge) : d < -CONFIG.nudge ? Math.floor(p + CONFIG.nudge) : settled);
}
/** Scroll by so many pixels of the strip; it stays between the first and the last campaign. */
const pitch = () => size.w * size.small + size.gap;
const along = px => (px / pitch()) * CONFIG.step * unit;
const within = y => clamp(y, stop(0), stop(N - 1));
/** On the wall, or as good as: then sideways is ours. */
const here = () => { const { top: t, bottom } = el.getBoundingClientRect(); return t < unit * 0.3 && bottom > unit * 1.6; };

// a trackpad (or shift and the wheel): the strip goes along with your fingers
let drift = null;
el.addEventListener('wheel', e => {
  if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !here()) return;
  e.preventDefault(); e.stopPropagation(); // no up and down at the same time, and no "back" to the page before
  if (aim !== null && Math.abs(e.deltaX) < 4) return; // the last bit of a flick: it is settling already
  aim = null;
  drift = within((drift ?? window.scrollY) + along(e.deltaX * (e.deltaMode ? 30 : 1)));
  const { lenis } = window;
  if (lenis && !reduced.matches) lenis.scrollTo(drift, { lerp: 0.28 }); else window.scrollTo(0, drift);
  soon();
}, { passive: false });

// a finger: the strip sticks to it, and a flick goes on to the next one
let drag = null;
const hop = y => { const { lenis } = window; if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); };
el.addEventListener('touchstart', e => { const { clientX: x, clientY: y } = e.touches[0]; drag = e.touches.length === 1 && here() ? { x, y, on: false, last: x, t: e.timeStamp, v: 0, heading: aim } : null; }, { passive: true });
el.addEventListener('touchmove', e => {
  if (!drag) return;
  const { clientX: x, clientY: y } = e.touches[0], dx = x - drag.x, dy = y - drag.y;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < 6) return;
    if (Math.abs(dx) < Math.abs(dy) * 0.7) { drag = null; return; } // up or down: the page's own scrolling. A slanted swipe still counts as sideways
    direct = true;
    Object.assign(drag, { on: true, x: drag.x + Math.sign(dx) * 4, last: x, t: e.timeStamp, from: within(window.scrollY), first: drag.heading ?? Math.round(at()) }); // (swiping again while it is still on its way: on from where it was going)
  }
  if (e.cancelable) e.preventDefault(); // (so letting go doesn't open the photo under your finger)
  const ms = Math.max(1, e.timeStamp - drag.t);
  drag.v = drag.v * 0.6 + ((drag.last - x) / ms) * 0.4; drag.last = x; drag.t = e.timeStamp;
  const y1 = within(drag.from + along((drag.x - x) * CONFIG.drag.gain));
  hop(y1);
  if (touch && !reduced.matches) show(glide.set(clamp((y1 - stop(0)) / (CONFIG.step * unit), 0, N - 1)));
}, { passive: false });
for (const n of ['touchend', 'touchcancel']) el.addEventListener(n, e => {
  const d = drag; drag = null;
  if (!d?.on) return;
  const { enough, flick, carry } = CONFIG.drag, v = e.timeStamp - d.t > 90 ? 0 : d.v; // held still before letting go: no flick
  const by = at() + (v * carry) / pitch() - d.first, way = Math.abs(v) > flick ? Math.sign(v) : Math.sign(by) * (Math.abs(by) > enough);
  go(d.first + (Math.abs(by) > 1.5 && Math.sign(by) === way ? Math.round(by) : way), false, true);
}, { passive: true });

const soon = () => { clearTimeout(timer); timer = setTimeout(settle, CONFIG.settle); };
window.addEventListener('touchstart', () => { finger = true; aim = null; }, { passive: true });
for (const e of ['touchend', 'touchcancel']) window.addEventListener(e, t => { finger = t.touches.length > 0; soon(); }, { passive: true });
window.addEventListener('wheel', () => { aim = drift = null; }, { passive: true });

onScroll(() => { frame(); soon(); });
new ResizeObserver(measure).observe(stage);
document.fonts?.ready.then(measure);
measure();
