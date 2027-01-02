/**
 * A campaign, opened (from City Boys 3, but full screen): its name and credits on the left; its films, if there are any, and all its photos on the right.
 * Click a photo to see it on its own. The look is in assets/css/campaign.css, the campaigns in campaigns.js.
 */
import { CAMPAIGNS } from './shown.js?v=916c3585';
import { makeReel } from './film.js?v=916c3585';
import { fitting, light, shape } from './photo.js?v=916c3585';
import { onSwipe } from './swipe.js?v=916c3585';
import { reduced } from './scroll.js?v=916c3585';

const STRETCH = 1.2; // a photo on its own is never enlarged further past its own pixels: it would go soft
const N = CAMPAIGNS.length, two = n => String(n).padStart(2, '0');
const phone = window.matchMedia('(max-width:599px)'); // phones: at most two photos beside each other
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const button = (cls, text, label, fn) => { const b = make('button', cls, text); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };

// ── the page ──
const el = make('dialog', 'cg'), inner = make('div', 'cg-inner'), side = make('div', 'cg-side'), photos = make('div', 'cg-photos');
el.setAttribute('aria-labelledby', 'cg-title');
el.setAttribute('data-lenis-prevent', '');
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>'; // drawn, so it is exactly in the middle
const closer = button('cg-close', '', 'Close', shut);
closer.innerHTML = CROSS;
inner.append(closer, side, photos);
const viewer = make('div', 'cg-viewer'), big = make('img'), count = make('p', 'cg-count label');
viewer.hidden = true;
viewer.setAttribute('role', 'group');
const back = button('cg-view-close', '', 'Back to all the photos', () => view(null));
back.innerHTML = CROSS;
viewer.append(big, count, back, button('cg-prev', '←', 'Previous photo', () => step(-1)), button('cg-next', '→', 'Next photo', () => step(1)));
el.append(inner, viewer);
document.body.append(el);

let now = -1, at = null, tiles = [], film = null, leave = null, opener = null;

/** "Stylist @amrhesham": the words, with each @handle as a link to its Instagram. */
function credit(line) {
  const li = make('li');
  for (const part of line.split(/(@[A-Za-z0-9._]+)/).filter(Boolean)) {
    if (!part.startsWith('@')) { li.append(part); continue; }
    const a = make('a', '', part);
    a.href = `https://www.instagram.com/${part.slice(1).replace(/\.$/, '')}/`; a.target = '_blank'; a.rel = 'noopener';
    li.append(a);
  }
  return li;
}

function words(i) {
  const c = CAMPAIGNS[i], next = (i + 1) % N, h = make('h2', '', c.title), top = make('p', 'cg-top label', 'The work'), body = make('div', 'cg-words');
  h.id = 'cg-title';
  top.append(make('span', '', `${two(i + 1)}/${two(N)}`));
  body.append(top, h);
  if (c.line) body.append(make('p', 'cg-line', c.line));
  if (c.blurb) body.append(make('p', 'cg-blurb', c.blurb));
  if (c.tags.length) { const ul = make('ul', 'cg-tags'); ul.append(...c.tags.map(t => make('li', '', t))); body.append(ul); }
  const parts = [body]; // on phones the film and the photos come between these two (campaign.css)
  if (c.credits.length) { const who = make('div', 'cg-who'), ul = make('ul', 'cg-credits'); ul.append(...c.credits.map(credit)); who.append(make('h3', 'label', 'Credits'), ul); parts.push(who); }
  const on = button('cg-on', '', `Next campaign: ${CAMPAIGNS[next].name}`, () => { show(next); closer.focus({ preventScroll: true }); });
  on.append(make('span', 'label', 'Next campaign'), make('strong', '', CAMPAIGNS[next].title), make('i', '', '→'));
  side.replaceChildren(...parts, on);
  fit();
}
/** A name is as big as its column allows: if its longest word doesn't fit, the name gets smaller. A word never breaks. */
function fit() {
  const h = side.querySelector('h2');
  if (!h?.clientWidth) return;
  h.style.fontSize = ''; h.style.overflowWrap = 'normal';
  const css = getComputedStyle(h), room = h.clientWidth - parseFloat(css.paddingRight), word = document.createRange();
  word.selectNodeContents(h);
  const need = word.getBoundingClientRect().width;
  if (need > room) h.style.fontSize = `${(parseFloat(css.fontSize) * Math.max(0.4, (room / need) * 0.985)).toFixed(2)}px`;
  h.style.overflowWrap = '';
}
new ResizeObserver(() => { if (el.open) fit(); }).observe(side);
document.fonts?.ready.then(() => { if (el.open) fit(); });

/**
 * Every photo whole, in rows that fill the width: a wide one has a row to itself, upright ones share one by two (or by
 * three, so none is left alone).
 */
function rows(list, narrow) {
  const out = [];
  let run = [];
  const flush = () => {
    while (run.length) {
      if (run.length === 1 && out.length && !narrow && out.at(-1).length === 1) { out.at(-1).push(run.pop()); break; }
      out.push(run.splice(0, run.length === 3 && !narrow ? 3 : 2));
    }
  };
  for (const t of list) {
    if (t.ratio <= 1) { run.push(t); continue; }
    if (run.length === 1 && !narrow) { out.push([run.pop(), t]); continue; }
    flush(); out.push([t]);
  }
  flush();
  return out;
}
function lay() {
  photos.querySelectorAll('.cg-row').forEach(r => r.remove()); // (the film stays where it is: moving it would stop it)
  photos.append(...rows(tiles, phone.matches).map(r => { const d = make('div', 'cg-row'); d.append(...r.map(t => { t.b.style.flex = `${t.ratio * 10} 1 0`; t.b.style.aspectRatio = t.ratio; return t.b; })); return d; }));
}

function show(i) {
  const c = CAMPAIGNS[i], files = [c.cover, ...c.photos];
  now = i;
  view(null);
  words(i);
  const mine = tiles = files.map((src, k) => {
    const b = button('cg-photo', '', `Photo ${k + 1} of ${files.length}: see it on its own`, () => view(k)), img = make('img');
    img.alt = `${c.name}, photo ${k + 1}`;
    b.append(img);
    const size = shape(src), t = { b, img, src, size, ratio: size ? size[0] / size[1] : 2 / 3 };
    img.decoding = 'async';
    img.fetchPriority = k < 3 ? 'high' : 'low';
    t.ready = new Promise(done => { img.onload = () => { t.size = size || [img.naturalWidth, img.naturalHeight]; t.ratio = t.size[0] / t.size[1]; b.classList.add('is-here'); done(); }; img.onerror = done; });
    t.fetch = () => { // (once it has its place: how big that is decides which file)
      if (!k) b.style.backgroundImage = `url("${light(src)}")`; // the cover hung on the wall just now: this one is there at once
      img.src = fitting(src, b.clientWidth, b.clientHeight);
      if (img.complete && img.naturalWidth) b.classList.add('is-here', 'is-now');
    };
    return t;
  });
  film?.stop();
  const films = (c.films || []).filter(f => f.src); // (one without a file is still being made)
  film = films.length ? makeReel(films, c.name) : null;
  // the films are there at once, upright ones beside each other
  photos.replaceChildren(...(film ? rows(film.films.map((f, k) => { const [w, h] = films[k].ratio.split('/').map(Number); return { b: f.el, ratio: w / h }; }), false).map(r => { const d = make('div', 'cg-films'); d.append(...r.map(t => { t.b.style.flex = `${t.ratio * 10} 1 0`; return t.b; })); return d; }) : []));
  film?.start();
  const all = Promise.all(mine.map(t => t.ready)), place = () => { if (tiles === mine) lay(); };
  place();
  for (const t of mine) t.fetch();
  if (mine.some(t => !t.size)) all.then(place); // a photo that doesn't tell its shape: in its right place once it is here
  for (const e of [inner, side, photos]) e.scrollTop = 0;
  if (!reduced.matches) for (const [e, y] of [[side.firstChild, 18], [phone.matches ? photos.firstChild : photos, 34]]) e?.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)' });
}
phone.addEventListener('change', () => { if (el.open) lay(); });
/** You stand at campaign i on a phone: its first photos are fetched already, so they are there when you open it. */
const fetched = new Set();
export function expect(i) {
  if (!phone.matches || navigator.connection?.saveData) return;
  for (const src of CAMPAIGNS[i].photos.slice(0, 2)) if (shape(src) && !fetched.has(src)) { fetched.add(src); const img = new Image(); img.fetchPriority = 'low'; img.src = light(src); }
}

/** Open campaign i; done(i) is called when it closes, with the campaign you were at by then. */
export function openCampaign(i, done) {
  leave = done; opener = document.activeElement;
  document.documentElement.classList.add('is-scroll-blocked');
  window.lenis?.stop();
  el.showModal();
  show(i);
  if (!reduced.matches) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
let going = false;
async function shut() {
  if (going || !el.open) return;
  going = true;
  leave?.(now);
  if (!reduced.matches) await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in' }).finished.catch(() => {});
  el.close();
  going = false;
}
el.addEventListener('close', () => {
  film?.stop(); film = null;
  view(null); tiles = []; photos.replaceChildren();
  document.documentElement.classList.remove('is-scroll-blocked');
  window.lenis?.start();
  opener?.focus?.({ preventScroll: true });
});

// ── one photo on its own ──
function view(k) {
  const from = at;
  if (k !== null) film?.hold(); else if (from !== null) film?.resume();
  at = k; viewer.hidden = k === null; inner.inert = k !== null;
  if (k === null) { if (from !== null) tiles[from]?.b.focus({ preventScroll: true }); big.removeAttribute('src'); return; }
  const t = tiles[k], s = STRETCH / (window.devicePixelRatio || 1), small = t.img.getAttribute('src');
  big.src = small; big.alt = t.img.alt; // the one you were looking at; the big one takes its place once it is here
  if (small !== t.src) { const whole = new Image(); whole.src = t.src; whole.decode().then(() => { if (tiles[at] === t) big.src = t.src; }, () => {}); }
  big.style.setProperty('--w', t.size ? `${Math.round(t.size[0] * s)}px` : '100%');
  big.style.setProperty('--h', t.size ? `${Math.round(t.size[1] * s)}px` : '100%');
  big.classList.toggle('is-sized', !!t.size); // as big as it will be, before it is there
  if (t.size) big.style.setProperty('--r', t.size[0] / t.size[1]);
  count.textContent = `${k + 1} / ${tiles.length}`;
  if (from === null) back.focus({ preventScroll: true });
}
const step = d => view((at + d + tiles.length) % tiles.length);
viewer.addEventListener('click', e => { if (e.target === viewer) view(null); });
onSwipe(viewer, step);
el.addEventListener('keydown', e => {
  if (film?.full()) return; // Esc leaves the film's full screen first
  if (e.key === 'Escape') { e.preventDefault(); if (at !== null) view(null); else shut(); }
  if (at !== null && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
});
el.addEventListener('cancel', e => { e.preventDefault(); if (film?.full()) return; if (at !== null) view(null); else shut(); }); // a phone's back gesture
