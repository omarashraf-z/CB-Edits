/**
 * The Work page: "Selected work" from City Boys 3, on the brick wall.
 *
 * The wall scrolls in under Who We Are, and there the page stops. Sideways is for the campaigns: two fingers on a trackpad,
 * a finger on a touch screen, dragging with the mouse, the arrows, the arrow keys or the Tab key. Up and down is for the
 * page: the next scroll down goes on to the last page, wherever you are in the strip; the city rises in front of the wall
 * (camera.js, main-page.js). A click on a campaign opens it (campaign.js).
 *
 * The campaigns are in campaigns.js, the look in work.css, the bricks in work-wall.js.
 */
import { openCampaign } from './campaign.js?v=e8402858';
import { CAMPAIGNS } from './campaigns.js?v=e8402858';
import { layBricks } from './work-wall.js?v=e8402858';
import { clamp, onScroll, outCubic, reduced, smooth, touch } from './scroll.js?v=e8402858';

const CONFIG = {
  stop: 24,     // where the page stops: this far past the top of the wall, in pixels
  settle: 120,  // ms after the last push on a trackpad
  nudge: 0.18,  // pushed further than this share of the way: on to the next one, less: back
  ahead: 5,     // photos loaded before you reach them
  slide: 620,   // ms from one to the next with the arrows
  // dragging: how much further than the finger it goes, how far is enough for the next one (share of the way), how fast a
  // flick is (px per ms), how far it carries (ms), and how long it takes to arrive (ms)
  drag: { gain: 1.15, enough: 0.12, flick: 0.18, carry: 240, arrive: 420 },
  // one push on a trackpad goes on for a while by itself: that belongs to the scroll that brought you here. A pause this
  // long, or a stronger push, is a new one (ms)
  pause: 150, least: 320, wheel: 800,
  leave: 0.1,   // this share of the way to the last page (or back) is enough: the page finishes it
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
const roll = $('.wk-roll span'), track = $('.wk-track i'), arrows = [...el.querySelectorAll('[data-move]')];
roll.append(...CAMPAIGNS.map((_, i) => make('b', '', two(i + 1))));
$('.wk-of').textContent = `/${two(N)}`;

// ── where you are ──
let size = { w: 1, gap: 0, small: 1, end: 0 }, unit = 1, wide = [], shown = -1;
let pos = 0, aim = 0; // the campaign in front (1.5 = halfway from the second to the third), and the one it stands at or is on its way to
let base = 0; // where the section starts on the page; measured, not looked up in every frame
/** The spot where the page stops. */
const gate = () => base + CONFIG.stop;

function measure() {
  base = el.getBoundingClientRect().top + window.scrollY;
  unit = stage.clientHeight;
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
    // changes once, halfway, and fades by itself (work.css)
    const seen = !touch || near > -2.2, shade = touch ? +(lit > 0.5) : lit.toFixed(3);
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
    const o = smooth(clamp((0.46 - Math.abs(p - i)) / 0.16, 0, 1));
    if (o === d.shown) return;
    d.shown = o;
    d.style.opacity = o.toFixed(3);
    d.style.visibility = o ? 'visible' : 'hidden';
    d.style.transform = `translate3d(0,${((1 - o) * (i < p ? -12 : 12)).toFixed(1)}px,0)`;
  });
  if (!turned) return;
  show.i = i;
  el.classList.toggle('is-last', i === N - 1); // the sign: there is more below
  arrows.forEach(b => b.setAttribute('aria-disabled', i + +b.dataset.move < 0 || i + +b.dataset.move >= N));
}

/** The photos near you are fetched, once the page is close. */
function load(p) {
  if (cards.every(c => c.on) || base - window.scrollY > unit * 2 || base + el.offsetHeight - window.scrollY < -unit) return;
  cards.forEach((c, i) => { if (!c.on && Math.abs(i - p) <= CONFIG.ahead) { c.on = true; c.img.src = c.src; c.img.decode?.().catch(() => {}); } }); // (unpacked before it slides in)
}

/** Put the strip at p. */
function float(p) { pos = p; load(p); show(p); }
let run = 0; // counts the slides: a new one, or a finger, ends the one before
/** Slide on to campaign i, as fast as the finger let go of it, or a little slower for the arrows. */
function slide(i, ms) {
  const from = pos, t0 = performance.now(), mine = ++run;
  const step = now => {
    if (mine !== run) return;
    const t = clamp((now - t0) / ms, 0, 1);
    float(from + (i - from) * outCubic(t));
    if (t < 1) requestAnimationFrame(step); else run++;
  };
  requestAnimationFrame(step);
}
function go(i, now, ms = CONFIG.slide) {
  aim = clamp(i, 0, N - 1);
  if (now || reduced.matches) { run++; float(aim); } else if (pos !== aim) slide(aim, ms);
}
/** In front of the wall, or as good as: then sideways is ours. */
const here = () => { const { top, bottom } = el.getBoundingClientRect(); return top < unit * 0.3 && bottom > unit * 1.7; };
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
let want = null, side = -1e9, timer = 0, rolling = 0;
function roam() {
  if (want === null) { rolling = 0; return; }
  const d = want - pos;
  float(Math.abs(d) < 0.001 || reduced.matches ? want : pos + d * 0.4);
  rolling = requestAnimationFrame(roam);
}
function settle() {
  const p = want, d = p - aim;
  want = null;
  go(d > CONFIG.nudge ? Math.ceil(p - CONFIG.nudge) : d < -CONFIG.nudge ? Math.floor(p + CONFIG.nudge) : aim, false, CONFIG.drag.arrive);
}
el.addEventListener('wheel', e => {
  if (e.ctrlKey || !here() || blocked()) return;
  const flat = Math.abs(e.deltaX) > Math.abs(e.deltaY);
  if (!flat && e.timeStamp - side > CONFIG.pause) return; // up or down: the page's
  e.preventDefault(); e.stopPropagation(); // never both at the same time, and no "back" to the page before
  if (!flat) return;
  side = e.timeStamp;
  const dx = e.deltaX * (e.deltaMode ? 30 : 1);
  if (want === null && Math.abs(dx) < 4) return; // the last bit of a push: it has settled already
  run++;
  want = clamp((want ?? pos) + dx / pitch(), 0, N - 1);
  if (!rolling) rolling = requestAnimationFrame(roam);
  clearTimeout(timer); timer = setTimeout(settle, CONFIG.settle);
}, { passive: false });

// ── sideways: a finger, or the mouse. The strip sticks to it, and a flick goes on to the next one ──
let drag = null;
function grab(x, y, t) { drag = here() ? { x, y, on: false, last: x, t, v: 0, moving: pos !== aim } : null; if (drag) { run++; want = null; clearTimeout(timer); } }
/** @returns {boolean} the strip has it: nothing else should happen with this move */
function pull(x, y, t) {
  if (!drag) return false;
  const dx = x - drag.x, dy = y - drag.y;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < 6) return false;
    if (Math.abs(dx) < Math.abs(dy) * 0.7) { const d = drag; drag = null; if (d.moving) go(aim, false, 260); return false; } // up or down: the page's own scrolling. A slanted swipe still counts as sideways
    Object.assign(drag, { on: true, x: drag.x + Math.sign(dx) * 4, last: x, t, from: pos, first: aim }); // (swiping again while it is still on its way: on from where it was going)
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
  const { enough, flick, carry, arrive } = CONFIG.drag, v = t - d.t > 90 ? 0 : d.v; // held still before letting go: no flick
  const by = d.p + (v * carry) / pitch() - d.first, way = Math.abs(v) > flick ? Math.sign(v) : Math.sign(by) * (Math.abs(by) > enough);
  pos = d.p;
  go(d.first + (Math.abs(by) > 1.5 && Math.sign(by) === way ? Math.round(by) : way), false, arrive);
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

// ── up and down: the page stops in front of the wall, and the next scroll goes on ──
// This is for the wheel and the trackpad of a laptop; phones and tablets: see below.
let held = null;
window.addEventListener('wheel', e => {
  const { lenis } = window, dy = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode ? unit : 1), v = Math.abs(dy), now = e.timeStamp;
  if (touch || !lenis || e.ctrlKey || !dy || Math.abs(e.deltaX) > v || blocked()) return;
  const stay = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (held) {
    const on = now - held.t > CONFIG.pause || Math.sign(dy) !== held.way
      || (now - held.since > CONFIG.least && v > held.v * 1.7 + 14) // a stronger push
      || (now - held.since > CONFIG.wheel && v > held.top * 0.8);   // a mouse wheel that keeps turning
    held.t = now; held.v = held.v * 0.6 + v * 0.4;
    if (!on) { stay(); return; }
    held = null;
  }
  const from = lenis.targetScroll, to = from + dy, g = gate();
  if (!(from < g - 2 && to >= g) && !(from > g + 2 && to <= g)) return;
  stay();
  held = { t: now, since: now, v, top: v, way: Math.sign(dy) };
  if (reduced.matches) lenis.scrollTo(g, { immediate: true }); else lenis.scrollTo(g, { lerp: 0.1 });
}, { passive: false, capture: true });

/**
 * Once the page has come to rest. Between the wall and the last page you never get stuck: it finishes the way by itself.
 *
 * Phones and tablets scroll on their own, and nothing may pull at that. So on the way to the work the section is longer
 * (.is-soft in work.css): a strong flick runs out there, while you see the wall standing still. When it has, that length is
 * taken away again, which you can't see either, and the next swipe goes straight on to the last page. The same on the way up.
 */
let finger = false, stood = 0, idle = 0;
const soft = on => { if (touch && el.classList.contains('is-soft') !== on) el.classList.toggle('is-soft', on); };
const last = () => document.documentElement.scrollHeight - window.innerHeight;
/** Where the city starts to rise in front of the wall. */
const edge = () => base + el.offsetHeight - unit - window.innerHeight;
function stand() { const g = gate(); if (window.scrollY > g + 2) window.scrollTo(0, g); soft(false); stood = g; }
function rest() {
  const y = window.scrollY, g = gate(), end = last(), { lenis } = window;
  if (finger || blocked()) return;
  if (y < g - 2) { stood = y; soft(true); return; }
  if (y >= end - 2) { stood = Infinity; if (touch && !el.classList.contains('is-soft')) { soft(true); window.scrollTo(0, last()); } return; }
  const e = touch ? edge() : g;
  if (y <= e + 2) { if (touch) stand(); else stood = y; return; }
  const up = stood === Infinity, gone = (up ? end - y : y - e) / (end - e), to = (gone > CONFIG.leave) === up ? e : end;
  if (touch || !lenis || reduced.matches) window.scrollTo({ top: to, behavior: reduced.matches ? 'auto' : 'smooth' }); else lenis.scrollTo(to, { duration: 0.7, easing: outCubic });
}
const soon = () => { clearTimeout(idle); idle = setTimeout(rest, CONFIG.pause); };
if (touch) {
  soft(true);
  window.addEventListener('touchstart', () => { finger = true; const y = window.scrollY; if (!blocked() && y > gate() + 2 && y <= edge() + 2) stand(); }, { passive: true }); // it was still running out: you stand at the work
  for (const n of ['touchend', 'touchcancel']) window.addEventListener(n, e => { finger = e.touches.length > 0; soon(); }, { passive: true });
}

onScroll(() => { load(pos); soon(); });
new ResizeObserver(measure).observe(stage);
new ResizeObserver(() => { base = el.getBoundingClientRect().top + window.scrollY; }).observe(document.body);
document.fonts?.ready.then(measure);
measure();
