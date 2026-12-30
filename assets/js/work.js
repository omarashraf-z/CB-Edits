/**
 * The Work page: "Selected work" from City Boys 3, on the brick wall.
 *
 * The wall scrolls in under Who We Are and stays; from there scrolling moves along the strip of campaigns, and when you
 * stop it settles on one. The arrows, a sideways swipe and the Tab key go from one to the next; a click opens it
 * (campaign.js). After the last one the city rises in front of the wall (camera.js, main-page.js).
 *
 * The campaigns are in campaigns.js, the look in work.css, the bricks in work-wall.js.
 */
import { openCampaign } from './campaign.js?v=ea86097e';
import { CAMPAIGNS } from './campaigns.js?v=ea86097e';
import { layBricks } from './work-wall.js?v=ea86097e';
import { onSwipe } from './swipe.js?v=ea86097e';
import { Glide, clamp, onScroll, reduced, smooth, touch } from './scroll.js?v=ea86097e';

const CONFIG = {
  step: 0.6,    // from one campaign to the next, in screens of scrolling
  rest: 0.25,   // the first and the last one stay this long, in screens
  settle: 180,  // ms after you stop scrolling
  nudge: 0.18,  // scrolled further than this share of a step: on to the next one, less: back
  ahead: 5,     // photos loaded before you reach them
  follow: 0.24, // phones report their scrolling in steps; the strip follows softly (see main-page.js)
};
const N = CAMPAIGNS.length, two = n => String(n).padStart(2, '0');

const el = document.querySelector('#work'), $ = s => el.querySelector(s);
const stage = $('.wk-stage'), wall = $('.wk-wall'), gallery = $('.wk-gallery'), strip = $('.wk-strip');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** Open a campaign; when you close it, the strip stands at the one you were looking at. */
const open = i => openCampaign(i, last => { if (last !== Math.round(at())) go(last, true); });

/** A cover that moves: a few seconds of the film play over the photo while you point at it (phones: while it is in front). */
function mover(li, frame, src) {
  let v = null, on = false;
  const play = want => {
    if (want === on || reduced.matches) return;
    on = want;
    if (on && !v) { v = make('video', 'wk-film'); v.muted = v.loop = v.playsInline = true; v.src = src; v.addEventListener('playing', () => { if (on) li.classList.add('is-moving'); }); frame.append(v); }
    if (on) v.play().catch(() => { on = false; }); else { li.classList.remove('is-moving'); setTimeout(() => { if (!on) { v.pause(); v.currentTime = 0; } }, 450); }
  };
  if (!touch) { frame.addEventListener('pointerenter', () => play(true)); frame.addEventListener('pointerleave', () => play(false)); }
  return { play };
}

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
  return { li, img, src: c.cover, film: c.film?.cover && mover(li, frame, c.film.cover) };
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
  if (touch) cards.forEach((c, k) => c.film?.play(Math.abs(p - k) < 0.12 && !el.classList.contains('is-out-of-view')));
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
  const p = at(), jump = shown < 0 || document.querySelector('.curtain.is-on');
  show(jump ? glide.set(p) : glide.go(p, now - chasing));
  chasing = shown === p ? 0 : now;
  if (chasing) requestAnimationFrame(chase);
}

// ── from one to the next ──
let aim = null, settled = 0, timer = 0, finger = false;
function go(i, now) {
  aim = settled = clamp(i, 0, N - 1);
  const y = stop(aim), { lenis } = window;
  if (Math.abs(y - window.scrollY) < 2) return;
  if (now && lenis) lenis.scrollTo(y, { immediate: true, force: true }); else if (!lenis || reduced.matches) window.scrollTo(0, y); else lenis.scrollTo(y, { duration: 0.9, easing: smooth });
}
const move = d => go((aim ?? Math.round(at())) + d);
arrows.forEach(b => b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') move(+b.dataset.move); }));
onSwipe(gallery, move);

/** You stopped scrolling: settle on a campaign, on in the direction you were going. */
function settle() {
  aim = null;
  if (finger || document.querySelector('.is-scroll-blocked,dialog[open],.curtain.is-on')) return;
  const p = at(), d = p - settled;
  if (p <= 0 || p >= N - 1) { settled = p; return; } // on the way in or out nothing pulls at you
  go(d > CONFIG.nudge ? Math.ceil(p - CONFIG.nudge) : d < -CONFIG.nudge ? Math.floor(p + CONFIG.nudge) : settled);
}
const soon = () => { clearTimeout(timer); timer = setTimeout(settle, CONFIG.settle); };
window.addEventListener('touchstart', () => { finger = true; aim = null; }, { passive: true });
for (const e of ['touchend', 'touchcancel']) window.addEventListener(e, t => { finger = t.touches.length > 0; soon(); }, { passive: true });
window.addEventListener('wheel', () => { aim = null; }, { passive: true });

onScroll(() => { frame(); soon(); });
new ResizeObserver(measure).observe(stage);
document.fonts?.ready.then(measure);
measure();
