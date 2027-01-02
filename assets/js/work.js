/**
 * The Work page: "Selected work" from City Boys 3, on the brick wall.
 *
 * The wall comes up under Who We Are, and there the page ends. Sideways goes through the campaigns: two fingers on a
 * trackpad, a finger on a touch screen, dragging with the mouse, the arrows, the arrow keys or the Tab key. A mouse wheel can't
 * go sideways, so at the end of the page the strip glides along with it, as if the page went on; when you stop it settles on a campaign. A click on a campaign opens it (campaign.js). The last page comes with Contact
 * (main-page.js).
 *
 * The campaigns are in campaigns.js, the look in work.css, the bricks in work-wall.js.
 */
import { expect, openCampaign } from './campaign.js?v=916c3585';
import { CAMPAIGNS } from './shown.js?v=916c3585';
import { layBricks } from './work-wall.js?v=916c3585';
import { fitting } from './photo.js?v=916c3585';
import { clamp, onScroll, outCubic, reduced, smooth, touch } from './scroll.js?v=916c3585';

const CONFIG = {
  settle: 120,  // ms after the last push on a trackpad
  nudge: 0.18,  // pushed further than this share of the way: on to the next one, less: back
  ahead: 5,     // photos loaded before you reach them
  slide: 620,   // ms from one to the next with the arrows
  // dragging: how much further than the finger it goes, how far is enough for the next one (share of the way), how fast a
  // flick is (px per ms), how far it carries (ms), and how briskly it arrives (1/ms)
  drag: { gain: 1.15, enough: 0.12, flick: 0.18, carry: 240, pull: 0.0112 },
  arrive: 420,  // ms to the nearest one after a push on a trackpad
  // a mouse wheel: how many screens of scrolling from one to the next, how long the first one stays (screens), how softly
  // the strip follows (share of the way per frame, like the page itself), and how it settles once it stands (ms)
  wheel: { step: 0.6, rest: 0.25, follow: 0.1, settle: 180, slide: 900 },
  pause: 150,   // ms: this long after a push sideways, up and down is the page's again
};
const N = CAMPAIGNS.length, two = n => String(n).padStart(2, '0');

const el = document.querySelector('#work'), $ = s => el.querySelector(s);
const stage = $('.wk-stage'), wall = $('.wk-wall'), gallery = $('.wk-gallery'), strip = $('.wk-strip');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** Open a campaign; when you close it, the strip stands at the one you were looking at. */
const open = i => openCampaign(i, last => { if (last !== aim) go(last, true); });

// ── what is on the page ──
const cards = CAMPAIGNS.map((c, i) => {
  const li = make('li', 'wk-card'), b = make('button', 'wk-open'), frame = make('span', 'wk-photo'), img = make('img');
  b.type = 'button';
  b.setAttribute('aria-label', `${c.name}: see the campaign`);
  img.alt = ''; img.draggable = false; img.decoding = 'async'; img.style.objectPosition = c.focus;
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
if (!N) { // no campaigns yet: the wall, the title and a line of text
  el.classList.add('is-empty');
  $('.wk-infos').append(make('p', 'wk-soon', 'New work coming soon.'));
}
const roll = $('.wk-roll span'), track = $('.wk-track i'), arrows = [...el.querySelectorAll('[data-move]')];
roll.append(...CAMPAIGNS.map((_, i) => make('b', '', two(i + 1))));
$('.wk-of').textContent = `/${two(N)}`;

// ── where you are ──
let size = { w: 1, gap: 0, small: 1, end: 0 }, unit = 1, wide = [], shown = -1;
let pos = 0, aim = 0; // the campaign in front (1.5 = halfway from the second to the third), and the one it stands at or is on its way to
let base = 0; // where the section starts on the page; measured, not looked up in every frame

function measure() {
  base = el.getBoundingClientRect().top + window.scrollY;
  unit = stage.clientHeight;
  if (!N) { layBricks(wall); return; }
  const css = getComputedStyle(el), g = getComputedStyle(gallery), w = parseFloat(getComputedStyle(cards[0].li).width);
  const gap = parseFloat(getComputedStyle(strip).columnGap) || 0, small = parseFloat(css.getPropertyValue('--small')) || 1;
  // the strip stops when the last photo reaches the right margin: the wall is never empty (phones show one at a time)
  const room = gallery.clientWidth - parseFloat(g.paddingLeft) - parseFloat(g.paddingRight);
  size = { w, gap, small, end: w > room * 0.6 ? Infinity : Math.max(0, (N - 1) * (w * small + gap) + w - room) };
  wide = [...roll.children].map(b => b.getBoundingClientRect().width);
  layBricks(wall);
  shown = show.i = -1;
  infos.forEach(d => { d.shown = -1; });
  float(pos);
}

function show(p) {
  if (p === shown) return;
  shown = p;
  // the one in front is full size, the others are smaller and stand on the same line
  const { w, gap, small, end } = size;
  let x = -Math.min(p * (w * small + gap), end);
  cards.forEach((c, i) => {
    const { li } = c, near = 1 - Math.abs(p - i), lit = smooth(clamp(near, 0, 1)), s = small + (1 - small) * lit;
    // phones: only what you can see, and only moved and scaled: that is work for the graphics chip alone. The shade
    // changes once, halfway, and fades by itself (work.css). Hanging up a photo costs a phone a frame: that is for when the
    // strip stands still (rest), in motion only what you would miss
    const seen = !touch || near > -0.8 || (moving ? !!c.seen : near > -2.2), shade = touch ? +(lit > 0.5) : lit.toFixed(3);
    if (seen !== c.seen) { c.seen = seen; li.style.visibility = seen ? '' : 'hidden'; }
    if (seen) li.style.transform = `translate3d(${x.toFixed(2)}px,0,0) scale(${s.toFixed(4)})`;
    if (shade !== c.shade) { c.shade = shade; li.style.setProperty('--lit', shade); }
    x += w * s + gap;
  });
  roll.style.transform = `translate3d(0,${(-p).toFixed(4)}em,0)`;
  const i = Math.round(p), turned = i !== show.i, a = touch ? i : Math.floor(p), z = Math.min(N - 1, a + 1); // 11 is narrower than 02: the total stays right beside it
  if (!touch || turned) roll.parentNode.style.width = `${(wide[a] + (wide[z] - wide[a]) * (touch ? 0 : p - a)).toFixed(2)}px`;
  if (!touch) track.style.transform = `scaleX(${((p + 1) / N).toFixed(4)})`;
  infos.forEach((d, i) => {
    const o = touch ? +(i === Math.round(p)) : smooth(clamp((0.46 - Math.abs(p - i)) / 0.16, 0, 1)); // (phones: the button looks the same for all of them, so it just stays)
    if (o === d.shown) return;
    d.shown = o;
    d.style.opacity = o.toFixed(3);
    d.style.visibility = o ? 'visible' : 'hidden';
    if (!touch) d.style.transform = `translate3d(0,${((1 - o) * (i < p ? -12 : 12)).toFixed(1)}px,0)`;
  });
  if (!turned) return;
  show.i = i;
  arrows.forEach(b => b.setAttribute('aria-disabled', i + +b.dataset.move < 0 || i + +b.dataset.move >= N));
}

/** The photos near you are fetched, once the page is close. */
function load(p) {
  if (cards.every(c => c.on) || base - window.scrollY > unit * 2 || base + el.offsetHeight - window.scrollY < -unit) return;
  cards.forEach((c, i) => { if (!c.on && Math.abs(i - p) <= CONFIG.ahead) { c.on = true; const b = c.img.parentNode; c.img.src = fitting(c.src, b.clientWidth, b.clientHeight); c.img.decode?.().catch(() => {}); } }); // (unpacked before it slides in)
}

/** Put the strip at p. */
function float(p) { pos = p; if (Math.round(p) !== near) { near = Math.round(p); load(p); } show(p); }
let near = -1, moving = false, resting = 0;
/** The strip is on its way, or stands still. */
function stir() { moving = true; clearTimeout(resting); }
function rest() {
  clearTimeout(resting);
  resting = setTimeout(() => { moving = false; shown = -1; show(pos); if (here() && !blocked()) expect(aim); }, 140);
}
let run = 0; // counts the slides: a new one, or a finger, ends the one before
/** Slide on to campaign i. */
function slide(i, ms, ease = outCubic) {
  const from = pos, t0 = performance.now(), mine = ++run;
  stir();
  const step = now => {
    if (mine !== run) return;
    const t = clamp((now - t0) / ms, 0, 1);
    float(from + (i - from) * ease(t));
    if (t < 1) requestAnimationFrame(step); else { run++; rest(); }
  };
  requestAnimationFrame(step);
}
/**
 * A finger let go: on to campaign i at the speed it had (v, campaigns per ms) and softly to a stop there, like a spring that
 * never swings back. It goes on from what is on the screen, and its very first frame already moves: no stop in between, no jump.
 */
function glide(i, v) {
  const from = pos - i, mine = ++run, pull = clamp(Math.abs(v / (from || 1)), CONFIG.drag.pull, 0.022);
  const speed = v * from < 0 ? Math.sign(v) * Math.min(Math.abs(v), pull * Math.abs(from)) : 0, more = speed + pull * from;
  let last = null;
  stir();
  const step = now => {
    if (mine !== run) return;
    last ??= now - 16.7;
    const t = now - last, left = (from + more * t) * Math.exp(-pull * t);
    if (t > 60 && Math.abs(left) < 0.0012) { run++; float(i); rest(); return; }
    float(i + left);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function go(i, now, ms = CONFIG.slide, ease) {
  if (!N) return;
  want = null; clearTimeout(timer);
  aim = clamp(i, 0, N - 1);
  if (now || reduced.matches) { run++; float(aim); rest(); } else if (pos !== aim) slide(aim, ms, ease);
}
/** In front of the wall, or as good as: then sideways is ours. */
const here = () => { return N > 0 && el.getBoundingClientRect().top < unit * 0.3; };
const blocked = () => document.querySelector('.is-scroll-blocked,dialog[open],.curtain.is-on');
/** One campaign further, in pixels of the strip. */
const pitch = () => size.w * size.small + size.gap;

// ── sideways: the arrows and the arrow keys ──
arrows.forEach(b => b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') go(aim + +b.dataset.move); }));
window.addEventListener('keydown', e => {
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!d || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,textarea,select') || blocked() || !here()) return;
  e.preventDefault(); go(aim + d);
});

// ── sideways: a trackpad (or shift and the wheel). The strip goes along with your fingers ──
let want = null, side = -1e9, timer = 0, rolling = 0, then = 0, soft = false; // want: where the strip is going; soft: a wheel leads it
function roam(now) {
  if (want === null) { rolling = 0; return; }
  const d = want - pos, k = soft ? 1 - Math.pow(1 - CONFIG.wheel.follow, clamp(now - then, 4, 50) / 16.7) : 0.4;
  then = now;
  if (d) {
    const near = Math.abs(d) < 0.005;
    float(Math.abs(d) < 0.001 || reduced.matches ? want : pos + d * k);
    if (soft && !near !== !(Math.abs(want - pos) < 0.005)) later(CONFIG.wheel.settle); // as good as there
  }
  rolling = requestAnimationFrame(roam);
}
function lead(to, wheel) {
  run++; want = to; soft = wheel;
  if (!rolling) { then = performance.now(); rolling = requestAnimationFrame(roam); }
}
const later = ms => { clearTimeout(timer); timer = setTimeout(settle, ms); };
function settle() {
  if (want === null) return;
  const p = want, d = p - aim, i = d > CONFIG.nudge ? Math.ceil(p - CONFIG.nudge) : d < -CONFIG.nudge ? Math.floor(p + CONFIG.nudge) : aim;
  want = null;
  if (soft) go(i, false, CONFIG.wheel.slide, smooth); else go(i, false, CONFIG.arrive);
}
/**
 * A mouse wheel, or a trackpad? A wheel comes in whole notches (120, or Mac's own odd 4.0002…), a trackpad begins with a
 * few pixels. What a movement begins as, it stays.
 */
const NOTCH = 4.000244140625;
let kind = false, heard = -1e9;
function isWheel(e) {
  if (e.timeStamp - heard > 180) kind = !e.deltaX && (e.deltaMode === 1 || (!!e.wheelDeltaY && e.wheelDeltaY % 120 === 0) || (e.deltaY % 1 !== 0 && Math.abs(e.deltaY / NOTCH - Math.round(e.deltaY / NOTCH)) < 1e-6));
  heard = e.timeStamp;
  return kind;
}
let still = 0; // how much of the first one's stay you have scrolled, in pixels
/** @returns {boolean} the wheel was for the campaigns, not for the page */
function turn(e) {
  const end = document.documentElement.scrollHeight - window.innerHeight, { step, rest } = CONFIG.wheel;
  if (!e.deltaY || e.shiftKey || (window.lenis?.targetScroll ?? window.scrollY) < end - 2) { still = 0; return false; }
  const one = step * unit, stay = rest * unit, p = want ?? pos;
  let at = (p > 0 ? stay + p * one : still) + e.deltaY * (e.deltaMode ? 33 : 1);
  if (at < 0) { still = 0; if (p > 0) lead(0, true); return false; } // all the way back: on up the page
  at = Math.min(at, stay + (N - 1) * one);
  still = Math.min(at, stay);
  clearTimeout(timer);
  if (at > stay || p > 0) lead(Math.max(0, at - stay) / one, true);
  return true;
}
el.addEventListener('wheel', e => {
  const wheel = isWheel(e);
  if (e.ctrlKey || !here() || blocked()) return;
  if (wheel && turn(e)) { e.preventDefault(); e.stopPropagation(); return; }
  const flat = Math.abs(e.deltaX) > Math.abs(e.deltaY);
  if (!flat && e.timeStamp - side > CONFIG.pause) return; // up or down: the page's
  e.preventDefault(); e.stopPropagation(); // never both at the same time, and no "back" to the page before
  if (!flat) return;
  side = e.timeStamp;
  const dx = e.deltaX * (e.deltaMode ? 30 : 1);
  if (want === null && Math.abs(dx) < 4) return; // the last bit of a push: it has settled already
  lead(clamp((want ?? pos) + dx / pitch(), 0, N - 1), false);
  later(CONFIG.settle);
}, { passive: false });

// ── sideways: a finger, or the mouse. The strip sticks to it, and a flick goes on to the next one ──
let drag = null, seenHere = false;
function grab(x, y, t) { drag = here() ? { x, y, on: false, last: x, t, v: 0, moving: pos !== aim } : null; if (drag) { run++; want = null; clearTimeout(timer); } }
/** @returns {boolean} the strip has it: nothing else should happen with this move */
function pull(x, y, t) {
  if (!drag) return false;
  const dx = x - drag.x, dy = y - drag.y;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < 6) return false;
    if (Math.abs(dx) < Math.abs(dy) * 0.7) { const d = drag; drag = null; if (d.moving) go(aim, false, 260); return false; } // up or down: the page's own scrolling. A slanted swipe still counts as sideways
    Object.assign(drag, { on: true, x: drag.x + Math.sign(dx) * 4, last: x, t, from: pos, first: aim }); stir(); // (swiping again while it is still on its way: on from where it was going)
  }
  drag.v = drag.v * 0.6 + ((drag.last - x) / Math.max(1, t - drag.t)) * 0.4; drag.last = x; drag.t = t;
  drag.p = clamp(drag.from + ((drag.x - x) * CONFIG.drag.gain) / pitch(), 0, N - 1);
  if (!drag.wait) { const d = drag; d.wait = true; requestAnimationFrame(() => { d.wait = false; if (drag === d) float(d.p); }); } // once per frame, however often the finger reports
  return true;
}
function drop(t) {
  const d = drag; drag = null;
  if (!d) return;
  if (!d.on) { if (d.moving) go(aim, false, 260); return; }
  const { gain, enough, flick, carry } = CONFIG.drag, v = t - d.t > 90 ? 0 : d.v; // held still before letting go: no flick
  const by = d.p + (v * carry) / pitch() - d.first, way = Math.abs(v) > flick ? Math.sign(v) : Math.sign(by) * (Math.abs(by) > enough);
  const to = clamp(d.first + (Math.abs(by) > 1.5 && Math.sign(by) === way ? Math.round(by) : way), 0, N - 1);
  if (reduced.matches) { go(to); return; }
  aim = to; glide(to, (v * gain) / pitch());
}
el.addEventListener('touchstart', e => { if (e.touches.length === 1) grab(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp); else drop(e.timeStamp); }, { passive: true });
el.addEventListener('touchmove', e => { if (pull(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp) && e.cancelable) e.preventDefault(); }, { passive: false }); // (so letting go doesn't open the photo under your finger)
for (const n of ['touchend', 'touchcancel']) el.addEventListener(n, e => drop(e.timeStamp), { passive: true });
gallery.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button) return;
  grab(e.clientX, e.clientY, e.timeStamp);
  if (!drag) return;
  const move = m => { if (pull(m.clientX, m.clientY, m.timeStamp)) gallery.classList.add('is-held'); };
  const up = u => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    gallery.classList.remove('is-held');
    if (drag?.on) { // letting go is not a click on the photo under the mouse
      const no = c => { c.preventDefault(); c.stopPropagation(); };
      window.addEventListener('click', no, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', no, true), 60);
    }
    drop(u.timeStamp);
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
});

onScroll(() => { load(pos); if (!moving && near === aim && !seenHere && here()) { seenHere = true; rest(); } });
new ResizeObserver(measure).observe(stage);
new ResizeObserver(() => layBricks(wall)).observe(wall);
// the wall is at the bottom of the screen
new IntersectionObserver(([e]) => document.documentElement.classList.toggle('is-on-wall', e.isIntersecting), { rootMargin: '-98% 0px 0px 0px' }).observe(el);
new ResizeObserver(() => { base = el.getBoundingClientRect().top + window.scrollY; }).observe(document.body);
document.fonts?.ready.then(measure);
measure();
