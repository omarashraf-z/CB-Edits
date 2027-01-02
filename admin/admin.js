/**
 * The admin page: add, change, order and delete the campaigns of the Work page. It keeps your changes on this device
 * until you press Publish; then they go to GitHub (github.js) as one new version of the site.
 */
import { LIGHT, light } from '../assets/js/photo.js?v=28594497';
import * as github from './github.js?v=28594497';

// never inside somebody else's page, where they could trick you into pressing a button here
if (window.top !== window.self) { document.body.replaceChildren(); throw new Error('The admin page only opens on its own.'); }

const SITE = new URL('../', location.href), STORE = 'cityboys-admin-key', WHO = 'cityboys-admin-name';
const ROLES = ['photography', 'film', 'video', 'production', 'creative production', 'direction', 'art direction', 'styling', 'casting', 'makeup', 'hair & makeup', 'editing'];
const LONGEST = 2000, QUALITY = 0.84, FILM_MAX = 900; // px, share, MB
const app = document.querySelector('#app'), bar = document.querySelector('#bar'), busy = document.querySelector('#busy'), out = document.querySelector('#out'), me = document.querySelector('#me');
const GRIP = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="currentColor"><circle cx="7" cy="4" r="1.7"/><circle cx="13" cy="4" r="1.7"/><circle cx="7" cy="10" r="1.7"/><circle cx="13" cy="10" r="1.7"/><circle cx="7" cy="16" r="1.7"/><circle cx="13" cy="16" r="1.7"/></svg>';

/** make('p.hint', {onclick}, 'text', child…): all text goes in as text, never as code. */
function make(what, props = {}, ...inside) {
  const [tag, ...cls] = what.split('.'), e = document.createElement(tag);
  if (cls.length) e.className = cls.join(' ');
  if (tag === 'button') e.type = 'button';
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on') || k in e) e[k] = v; else e.setAttribute(k, v);
  e.append(...inside.flat().filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
const short = () => Math.random().toString(36).slice(2, 7);
const size = b => (b > 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

let base = null; // the site as it was when this page read it: {sha, text, list}
let list = [];   // the campaigns as you have them here
let half = null; // while a campaign is open: has anything in it changed that is not saved yet?
const at = src => (/^(https?|blob):/.test(src) ? src : new URL(src, SITE).href);
/** A picture; one that was published a moment ago may not be on the site yet, but it is on GitHub. */
const picture = (src, props = {}) => { const i = make('img', { alt: '', loading: 'lazy', ...props, src: at(src) }); if (!/^(https?|blob):/.test(src)) i.onerror = () => { i.onerror = null; i.src = `https://raw.githubusercontent.com/${github.REPO}/${github.BRANCH}/${src}`; }; return i; };

// ── a campaign here and in the file ──
const open = c => ({ ...c, tags: [...c.tags], credits: [...c.credits], photos: undefined, cover: undefined, images: [c.cover, ...c.photos].filter(Boolean).map(src => ({ src })), films: (c.films || []).map(f => ({ ...f })) });
const close = (w, paths = new Map()) => {
  const [cover, ...photos] = w.images.map(i => paths.get(i) ?? i.src), was = base.list.find(c => c.id === w.id);
  const name = was && was.title === w.title && was.line === w.line ? was.name : [w.title, w.line].filter(Boolean).join(' ');
  return { id: w.id, title: w.title, line: w.line, name, blurb: w.blurb, tags: w.tags, cover: cover ?? '', focus: w.focus, photos, ...(w.films.length ? { films: w.films.map(({ id, src, small, poster, ratio }) => (src ? { id, src, small, poster, ratio } : { id })) } : {}), credits: w.credits };
};
const news = () => {
  const now = list.map(w => close(w)), ids = now.map(c => c.id), was = base.list.map(c => c.id), out = [];
  for (const w of list) { const b = base.list.find(c => c.id === w.id); if (!b) out.push(`Add ${w.title}`); else if (!same(b, close(w))) out.push(`Change ${w.title}`); }
  for (const c of base.list) if (!ids.includes(c.id)) out.push(`Delete ${c.title}`);
  if (!same(ids.filter(i => was.includes(i)), was.filter(i => ids.includes(i)))) out.push('New order');
  return out;
};

// ── moving things around: with the grip, or the arrow keys on it ──
function sortable(box, done) {
  const finish = () => done([...box.children].map(e => +e.dataset.i));
  // While you drag, nothing really moves: the one you hold follows you and the others make room. The new order counts when you let go.
  box.addEventListener('pointerdown', e => {
    const grip = e.target.closest('.grip'), item = grip?.closest('[data-i]');
    if (!item || e.button || box.classList.contains('is-sorting')) return;
    e.preventDefault(); grip.setPointerCapture(e.pointerId);
    const all = [...box.children], from = all.indexOf(item);
    const spots = all.map(x => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; }), me = spots[from];
    const rows = spots.every(s => Math.abs(s.x - me.x) < 2); // a list, or photos beside each other
    const start = { x: e.clientX, y: e.clientY + scrollY }, lowest = document.documentElement.scrollHeight - innerHeight;
    const keep = (v, a, b) => Math.min(b, Math.max(a, v)), left = Math.min(...spots.map(s => s.x)), top = Math.min(...spots.map(s => s.y)), right = Math.max(...spots.map(s => s.x + s.w)), bottom = Math.max(...spots.map(s => s.y + s.h));
    let to = from, x = e.clientX, y = e.clientY, frame = 0;
    box.classList.add('is-sorting'); item.classList.add('is-dragged');
    const draw = () => {
      const dx = rows ? 0 : keep(x - start.x, left - me.x, right - me.x - me.w), dy = keep(y + scrollY - start.y, top - me.y, bottom - me.y - me.h); // never out of the list
      const cx = me.x + me.w / 2 + dx, cy = me.y + me.h / 2 + dy;
      if (rows) to = spots.filter((s, i) => i !== from && s.y + s.h / 2 < cy + (i < from ? -me.h / 2 : me.h / 2)).length; // its edge passed the middle of that one
      else to = spots.reduce((best, s, i) => { const d = Math.hypot(s.x + s.w / 2 - cx, s.y + s.h / 2 - cy); return d < best.d ? { d, i } : best; }, { d: Infinity }).i;
      item.style.transform = `translate(${dx}px,${dy}px)`;
      all.forEach((o, i) => {
        if (o === item) return;
        const step = i > from && i <= to ? -1 : i < from && i >= to ? 1 : 0, s = spots[i], n = spots[i + step];
        o.style.transform = !step ? '' : rows ? `translateY(${step * me.h}px)` : `translate(${n.x - s.x}px,${n.y - s.y}px)`;
      });
    };
    const tick = () => { // near the top or the bottom of the screen the page moves along
      const up = Math.max(0, 90 - y), down = Math.max(0, y - (innerHeight - 120));
      if (up || down) scrollTo({ top: keep(scrollY + Math.min(16, (up + down) / 5) * (up ? -1 : 1), 0, lowest), behavior: 'instant' });
      draw(); frame = requestAnimationFrame(tick);
    };
    const move = m => { x = m.clientX; y = m.clientY; };
    const end = ev => {
      cancelAnimationFrame(frame);
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.removeEventListener(k, end);
      grip.removeEventListener('pointermove', move);
      if (ev.type === 'pointerup') { move(ev); draw(); } else to = from;
      box.classList.remove('is-sorting'); item.classList.remove('is-dragged'); all.forEach(o => { o.style.transform = ''; });
      if (to === from) return;
      const order = all.filter(o => o !== item); order.splice(to, 0, item); box.replaceChildren(...order); finish();
    };
    grip.addEventListener('pointermove', move);
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(k, end);
    tick();
  });
  box.addEventListener('keydown', e => {
    const item = e.target.closest('.grip')?.closest('[data-i]'), back = ['ArrowUp', 'ArrowLeft'].includes(e.key), on = ['ArrowDown', 'ArrowRight'].includes(e.key);
    if (!item || !(back || on)) return;
    e.preventDefault();
    const to = back ? item.previousElementSibling : item.nextElementSibling;
    if (!to) return;
    if (back) to.before(item); else to.after(item);
    const spot = [...box.children].indexOf(item);
    finish(); (box.isConnected ? box : app.querySelector('.list,.photos')).children[spot]?.querySelector('.grip').focus();
  });
}
const grip = name => { const b = make('button.grip', { 'aria-label': `Move ${name}: drag, or use the arrow keys` }); b.innerHTML = GRIP; return b; };

// ── logging in: the key opens the door, the name says who made a change ──
let who = '';
const saved = k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch { return ''; } };
function forget(...keys) { try { for (const k of keys) { localStorage.removeItem(k); sessionStorage.removeItem(k); } } catch { /* nothing kept */ } }
const tidy = s => s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30).trim();
function login(problem) {
  out.hidden = true; bar.hidden = true; me.textContent = ''; document.body.classList.add('is-out');
  const name = make('input', { type: 'text', autocomplete: 'given-name', maxLength: 30, value: saved(WHO) });
  const key = make('input', { type: 'password', autocomplete: 'off', spellcheck: false }), keep = make('input', { type: 'checkbox' }), go = make('button.btn.main', {}, 'Log in');
  const error = make('p.error', { role: 'alert', hidden: !problem }, problem || '');
  const enter = async () => {
    const k = key.value.trim(), n = tidy(name.value), miss = t => { error.textContent = t; error.hidden = false; };
    if (!n) { miss('Fill in your username.'); name.focus(); return; }
    if (!k) { miss('Paste your passkey.'); key.focus(); return; }
    go.disabled = true; go.textContent = 'Checking…'; error.hidden = true;
    try {
      github.useKey(k); await github.check();
      try { const box = keep.checked ? localStorage : sessionStorage; box.setItem(STORE, k); box.setItem(WHO, n); } catch { /* private mode: only for now */ }
      who = n;
      await start();
    } catch (e) { error.textContent = e.message; error.hidden = false; go.disabled = false; go.textContent = 'Log in'; }
  };
  go.onclick = enter; name.onkeydown = key.onkeydown = e => { if (e.key === 'Enter') enter(); };
  app.replaceChildren(make('div.login', {}, make('h1.logo', {}, make('a', { href: '../', 'aria-label': 'City Boys: to the website' })), error, make('label.field', {}, make('span.label', {}, 'Username'), name), make('label.field', {}, make('span.label', {}, 'Passkey'), key),
    make('label.check', {}, keep, 'Keep me logged in on this device (only on your own)'), make('div', {}, go)));
  (name.value ? key : name).focus();
}
out.onclick = () => { if ((half?.() || news().length) && !confirm('Your changes are not published yet. Log out anyway?')) return; forget(STORE, WHO); who = ''; github.useKey(''); base = null; half = null; login(); };

async function start() {
  base = await github.read();
  list = base.list.map(open);
  out.hidden = false; me.textContent = who; document.body.classList.remove('is-out');
  home();
}

// ── the list ──
function footer() {
  const n = news();
  bar.hidden = !n.length;
  bar.replaceChildren(make('span', {}, n.length === 1 ? '1 change is not published yet' : `${n.length} changes are not published yet`),
    make('button.btn', { onclick: () => { if (confirm('Forget all changes since the last time you published?')) { list = base.list.map(open); home(); } } }, 'Undo all'),
    make('button.btn.main', { onclick: publish }, 'Publish'));
}
function home() {
  half = null;
  const box = make('ul.list', {}, list.map((w, i) => {
    const bits = [w.line, w.images.length && `${w.images.length} photo${w.images.length === 1 ? '' : 's'}`, w.films.length && (w.films.length === 1 ? '1 film' : `${w.films.length} films`), !w.credits.length && 'no credits yet'].filter(Boolean).join(' · '), b = base.list.find(c => c.id === w.id);
    return make('li.row', { 'data-i': i }, grip(w.title), w.images.length ? picture(w.images[0].src) : make('span.nopic', { 'aria-hidden': 'true' }, '+'), make('button.open', { onclick: () => edit(i) }, make('strong', {}, w.title), make('small', {}, bits, !w.images.length && make('span.hid', {}, `${bits ? ' · ' : ''}hidden until you add a photo`), (!b || !same(b, close(w))) && make('span.new', {}, b ? ' · changed' : ' · new'))));
  }));
  sortable(box, order => { list = order.map(i => list[i]); home.y = scrollY; home(); }); // (stay where you are on the page)
  app.replaceChildren(make('div.head', {}, make('h1', {}, 'Campaigns'), make('button.btn.main', { onclick: () => edit(-1) }, 'Add a campaign')), box, make('p.hint', { style: 'margin-top:16px' }, list.length ? 'This is the order on the website. Drag the dots to change it. A campaign without a photo is only here: visitors don\'t see it.' : 'No campaigns yet. Until you add one, the Work page says "New work coming soon."'));
  footer();
  scrollTo(0, home.y || 0); home.y = 0;
}

// ── photos: made lighter here, on your own device ──
async function lighten(file) {
  const url = URL.createObjectURL(file), img = new Image();
  img.src = url;
  try { await img.decode(); } catch { URL.revokeObjectURL(url); throw new Error(`"${file.name}" can't be opened as a photo here. Save it as JPG and try again.`); }
  const c = document.createElement('canvas'), save = type => new Promise(r => c.toBlob(r, type, QUALITY));
  const draw = async (k, type) => {
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    let blob = await save(type);
    if (blob?.type !== type) blob = await save('image/jpeg'); // Safari can't write WebP
    if (!blob) throw new Error(`"${file.name}" is too big for this device.`);
    return blob;
  };
  const k = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight));
  try {
    const blob = await draw(k, 'image/webp'), size = `${c.width}x${c.height}`;
    const small = await draw(Math.min(k, LIGHT / Math.min(img.naturalWidth, img.naturalHeight)), blob.type); // for phones
    return { src: URL.createObjectURL(blob), blob, small, size };
  } finally { URL.revokeObjectURL(url); c.width = c.height = 0; }
}

// ── one campaign ──
function edit(i) {
  home.y = scrollY; bar.hidden = true;
  const fresh = i < 0, w = fresh ? { id: '', title: '', line: '', blurb: '', tags: [], credits: [], focus: '50% 50%', images: [], films: [] } : { ...list[i], tags: [...list[i].tags], credits: [...list[i].credits], images: [...list[i].images], films: list[i].films.map(f => ({ ...f })) };
  const error = make('p.error', { role: 'alert', hidden: true }), say = t => { error.textContent = t; error.hidden = !t; if (t) error.scrollIntoView({ block: 'center' }); };
  const text = (k, props = {}) => make('input', { type: 'text', value: w[k], oninput: e => { w[k] = e.target.value; }, ...props });
  const field = (name, hint, ...inside) => make('div.field', {}, make('span.label', {}, name), hint && make('span.hint', {}, hint), ...inside);
  const labelled = (name, hint, input) => make('label.field', {}, make('span.label', {}, name), hint && make('span.hint', {}, hint), input);

  // what we did
  const chips = make('div.chips'), other = make('input', { type: 'text', placeholder: 'Something else', 'aria-label': 'Something else you did' });
  const drawChips = () => chips.replaceChildren(...[...new Set([...ROLES, ...base.list.flatMap(c => c.tags), ...w.tags])].map(t => make('button.chip', { 'aria-pressed': w.tags.includes(t), onclick: () => { w.tags = w.tags.includes(t) ? w.tags.filter(x => x !== t) : [...w.tags, t]; drawChips(); } }, t)));
  const more = () => { const t = other.value.trim().toLowerCase(); if (t && !w.tags.includes(t)) w.tags.push(t); other.value = ''; drawChips(); };
  other.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); more(); } };
  drawChips();

  // photos
  const grid = make('div'), focus = make('div'), status = make('p.hint', { role: 'status' });
  function drawPhotos() {
    const ul = make('ul.photos', {}, w.images.map((p, n) => make('li.photo', { 'data-i': n }, picture(p.src), make('span.cover.label', {}, 'Cover'),
      make('div.tools', {}, grip(`photo ${n + 1}`), make('button.link.js-cover', { onclick: () => { w.images.unshift(...w.images.splice(n, 1)); w.focus = '50% 50%'; drawPhotos(); } }, 'Make cover'), make('button.link', { 'aria-label': `Remove photo ${n + 1}`, onclick: () => { w.images.splice(n, 1); if (!n) w.focus = '50% 50%'; drawPhotos(); } }, 'Remove')))));
    sortable(ul, order => { const first = w.images[0]; w.images = order.map(k => w.images[k]); if (w.images[0] !== first) w.focus = '50% 50%'; drawPhotos(); });
    grid.replaceChildren(ul);
    drawFocus();
  }
  function drawFocus() {
    if (!w.images.length) { focus.replaceChildren(); return; }
    const whole = picture(w.images[0].src, { draggable: false }), dot = make('span.dot'), wall = picture(w.images[0].src);
    const show = () => { const [x, y] = w.focus.split(' '); dot.style.left = x; dot.style.top = y; wall.style.objectPosition = w.focus; };
    const pick = e => { const r = whole.getBoundingClientRect(), pc = (v, a, b) => `${Math.round(Math.min(1, Math.max(0, (v - a) / b)) * 100)}%`; w.focus = `${pc(e.clientX, r.left, r.width)} ${pc(e.clientY, r.top, r.height)}`; show(); };
    const press = make('button.whole', { 'aria-label': 'The most important spot of the cover: tap it, or use the arrow keys', onpointerdown: e => { press.setPointerCapture(e.pointerId); pick(e); }, onpointermove: e => { if (e.buttons) pick(e); },
      onkeydown: e => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (!d) return; e.preventDefault(); w.focus = w.focus.split(' ').map((v, n) => `${Math.min(100, Math.max(0, parseFloat(v) + d[n]))}%`).join(' '); show(); } }, whole, dot);
    show();
    focus.replaceChildren(field('What the cover shows', 'Tap the most important spot. On the right you see it as it hangs on the wall.', make('div.focus', {}, press, make('div.wall', {}, wall))));
  }
  let loading = 0;
  async function take(files) {
    const all = [...files]; let n = 0;
    loading++;
    for (const f of all) {
      status.textContent = `Preparing photo ${++n} of ${all.length}…`;
      try { w.images.push(await lighten(f)); drawPhotos(); } catch (e) { say(e.message); }
    }
    loading--; status.textContent = '';
  }
  const drop = (label, hint, accept, multiple, fn) => {
    const input = make('input', { type: 'file', accept, multiple, onchange: () => { fn(input.files); input.value = ''; } });
    return make('label.drop', { ondragover: e => { e.preventDefault(); e.currentTarget.classList.add('is-over'); }, ondragleave: e => e.currentTarget.classList.remove('is-over'), ondrop: e => { e.preventDefault(); e.currentTarget.classList.remove('is-over'); fn(e.dataTransfer.files); } }, input, make('strong', {}, label), make('span.hint', {}, hint));
  };
  drawPhotos();

  // the films
  const film = make('div');
  function drawFilms() {
    const ul = make('ul.films', {}, w.films.map((f, n) => {
      const out = make('button.link', { 'aria-label': `Remove film ${n + 1}`, onclick: () => { w.films.splice(n, 1); drawFilms(); } }, 'Remove');
      if (!f.file) return make('li.film', { 'data-i': n }, grip(`film ${n + 1}`), f.src ? picture(f.poster) : make('span.nopic', { 'aria-hidden': 'true' }, '…'),
        make('div.field', {}, make('strong', {}, `Film ${n + 1}`), !f.src && make('span.hint', {}, 'Still being prepared. If it is not here after an hour, remove it and add it again.'), out));
      const v = make('video', { src: f.url, muted: true, playsInline: true, controls: true, preload: 'metadata' });
      return make('li.film', { 'data-i': n }, grip(`film ${n + 1}`), v, make('div.field', {}, make('strong', {}, f.file.name), make('span.hint', {}, `${size(f.file.size)}. It is made lighter for the web after you publish.`),
        make('label.field', {}, make('span.hint', {}, 'Leave out the first … seconds'), make('input.js-start', { type: 'number', min: 0, step: 0.1, value: f.start, oninput: e => { f.start = Math.max(0, +e.target.value || 0); v.currentTime = f.start; } })), out));
    }));
    sortable(ul, order => { w.films = order.map(k => w.films[k]); drawFilms(); });
    film.replaceChildren(ul, drop(w.films.length ? 'Add more films' : 'Add films', `Choose one or several. MP4 or MOV, up to ${FILM_MAX} MB each`, 'video/*', true, files => {
      say('');
      for (const f of files) {
        if (!f.type.startsWith('video/')) say(`"${f.name}" is not a video.`);
        else if (f.size > FILM_MAX * 1e6) say(`"${f.name}" is ${size(f.size)}. Up to ${FILM_MAX} MB works: export it a little smaller.`);
        else w.films.push({ id: short() + short().slice(0, 2), file: f, start: 0, url: URL.createObjectURL(f), sent: [] });
      }
      drawFilms();
    }));
  }
  drawFilms();

  const credits = make('textarea', { rows: 8, value: w.credits.join('\n'), placeholder: 'Photographer @name\nStylist @name\nModels @name @name' });
  const state = () => JSON.stringify([w.title, w.line, w.blurb, w.tags, w.focus, w.images.map(p => p.src), w.films.map(f => [f.id, f.start]), credits.value]), before = state();
  half = () => loading > 0 || state() !== before;
  const done = () => {
    w.title = w.title.trim(); w.line = w.line.trim(); w.blurb = w.blurb.trim(); w.credits = credits.value.split('\n').map(l => l.trim()).filter(Boolean);
    if (loading) { say('One moment: the photos are still being prepared.'); return; }
    if (!w.title) { say('Give the campaign a name.'); return; }
    if (fresh) {
      const s = slug(`${w.title} ${w.line}`) || 'campaign', taken = new Set([...list, ...base.list].map(c => c.id));
      w.id = s; while (taken.has(w.id)) w.id = `${s}-${short()}`;
      list.unshift(w); home.y = 0;
    } else list[i] = w;
    home();
  };
  app.replaceChildren(make('div.head', {}, make('h1', {}, fresh ? 'New campaign' : w.title), make('button.link', { onclick: () => { if (!half() || confirm('Forget what you changed in this campaign?')) home(); } }, 'Back without saving')), make('div.form', {}, error,
    make('div.two', {}, labelled('Name', 'For example: Hermanos', text('title')), labelled('Small line under it', 'For example: Launch campaign', text('line'))),
    labelled('Short description', 'One sentence. You can leave it empty.', text('blurb')),
    field('What you did', '', chips, make('div.add', {}, other, make('button.btn', { onclick: more }, 'Add'))),
    field('Photos', 'The first one is the cover. Drag the dots to change the order. Without a photo the campaign stays hidden.', grid, drop('Add photos', 'Choose one or many. They are made lighter by themselves.', 'image/jpeg,image/png,image/webp,image/heic,image/heif', true, take), status), focus,
    field('Films', 'They play on top of the photos, one at a time. Drag the dots to change the order.', film),
    labelled('Credits', 'One per line. Every @name becomes a link to their Instagram.', credits),
    make('div.actions', {}, make('button.btn.main', { onclick: done }, 'Save'), !fresh && make('button.btn.bad', { onclick: () => { if (confirm(`Delete ${w.title}? It leaves the website when you publish.`)) { list.splice(i, 1); home(); } } }, 'Delete this campaign'))));
  scrollTo(0, 0);
}

// ── publishing ──
const used = l => new Set(l.flatMap(c => [...[c.cover, ...c.photos].flatMap(p => [p, light(p)]), ...(c.films || []).flatMap(f => [f.src, f.small, f.poster])].filter(Boolean)));
/** Someone else (or the film helper) may have published meanwhile. New films are taken over; anything else stops us. */
function catchUp(now) {
  const bare = l => l.map(({ films = [], ...c }) => ({ ...c, films: films.map(f => f.id) }));
  if (!same(bare(now.list), bare(base.list))) throw new github.Problem('The campaigns were changed somewhere else since you opened this page. Copy what you wrote, load the page again and redo your change.');
  for (const w of list) for (const f of w.films) if (!f.src && !f.file) Object.assign(f, now.list.find(c => c.id === w.id)?.films?.find(x => x.id === f.id));
  base = now;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
let working = false;
async function publish() {
  const what = news(), films = list.flatMap(w => w.films.filter(f => f.file).map(f => ({ campaign: w.id, title: w.title, film: f.id, f }))), steps = make('ul'), title = make('h2', {}, 'Publishing…'), foot = make('div');
  const step = t => { const li = make('li.on', {}, make('span', {}, t)); steps.append(li); return { ok: s => { li.className = 'ok'; if (s) li.firstChild.textContent = s; }, say: s => { li.firstChild.textContent = s; }, no: s => { li.className = 'no'; if (s) li.firstChild.textContent = s; } }; };
  busy.replaceChildren(title, steps, foot); busy.oncancel = e => { if (working) e.preventDefault(); }; busy.showModal();
  working = true;
  let now;
  try {
    const pics = list.flatMap(w => w.images.filter(p => p.blob).map(p => [w, p])), paths = new Map(), add = [];
    if (pics.length) {
      const s = step(`Photos: 0 of ${pics.length}`);
      let n = 0;
      try {
        for (const [w, p] of pics) { const path = `assets/images/campaigns/${w.id}-${short()}${short()}-${p.size}.${p.blob.type === 'image/webp' ? 'webp' : 'jpg'}`; p.sha ||= await github.upload(p.blob); p.smallSha ||= await github.upload(p.small); paths.set(p, path); add.push({ path, sha: p.sha }, { path: light(path), sha: p.smallSha }); s.say(`Photos: ${++n} of ${pics.length}`); }
      } catch (e) { s.no(); throw e; }
      s.ok();
    }
    for (const [n, { title: t, f }] of films.entries()) { // first all the heavy work: if it stops, nothing has changed yet
      const which = films.length > 1 ? `Film ${n + 1} of ${films.length} (${t})` : `The film of ${t}`;
      now = step(`${which}: 0%`);
      await github.sendFile(f.file, f.sent, p => now.say(`${which}: ${Math.round(p * 100)}%`));
      now.ok(`${which} is sent`);
    }
    now = step('Saving the campaigns');
    let sha, text;
    for (let turn = 0; ; turn++) {
      catchUp(await github.read());
      const next = list.map(w => close(w, paths)), old = used(base.list), stays = used(next);
      text = github.write(base.text, next);
      sha = await github.commit(base.sha, `${who}: ${what.join(', ')}`, [...add, { path: github.LIST, content: text }], [...old].filter(p => !stays.has(p) && /^assets\/(images|video)\//.test(p)));
      try { await github.publish(sha); base = { sha, text, list: next }; break; } catch (e) { if (turn > 2 || e.status !== 422) throw e; } // somebody was a second faster: once more, on top of theirs
    }
    const jobs = films.map(({ campaign, title, film, f }) => ({ campaign, title, film, start: f.start, sent: f.sent }));
    list = base.list.map(open);
    now.ok('The campaigns are saved');
    let branch;
    if (jobs.length) {
      now = step(jobs.length > 1 ? 'Starting the work on the films' : 'Starting the work on the film');
      for (let turn = 0; !branch; turn++) try { branch = await github.startFilms(who, jobs); } catch (e) { if (turn > 2) throw e; await wait(2500); }
      now.ok();
    }
    now = null; working = false; home();
    title.textContent = 'Published';
    foot.replaceChildren(make('p.hint', { style: 'margin-top:18px' }, jobs.length ? `GitHub puts it on the website and prepares the film${jobs.length > 1 ? 's' : ''}. That takes some minutes, about two for every minute of film; you can close this page.` : 'GitHub puts it on the website. That usually takes a minute or two; you can close this page.'), make('button.btn', { onclick: () => busy.close() }, 'Close'));
    const live = step('Putting it on the website');
    if (branch) filmsReady(jobs, branch, step);
    onSite(text).then(ok => (ok ? live.ok('It is on the website') : live.say('GitHub is slow today: it will be on the website a little later')));
  } catch (e) {
    working = false; now?.no(); title.textContent = 'That did not work';
    foot.replaceChildren(make('p.error', { style: 'margin-top:18px', role: 'alert' }, e.message), make('p.hint', { style: 'margin-top:10px' }, base && !news().length ? 'The campaigns are saved, but not everything after that.' : 'Nothing on the website has changed. Your changes are still here.'), make('button.btn', { onclick: () => { busy.close(); home(); } }, 'Close'));
  }
}
/** Browsers keep the list for ten minutes; this one should show you the new one right away. */
async function refresh() {
  const page = await (await fetch(SITE, { cache: 'reload' })).text(), v = /work\.js\?v=(\w+)/.exec(page)?.[1];
  await fetch(new URL(`${github.LIST}${v ? `?v=${v}` : ''}`, SITE), { cache: 'reload' });
}
async function onSite(text) {
  for (let i = 0; i < 60; i++) { await wait(6000); try { const t = await (await fetch(`${new URL(github.LIST, SITE)}?${Date.now()}`, { cache: 'no-store' })).text(); if (t === text || base.text !== text) { await refresh(); return true; } } catch { /* offline for a moment */ } }
  return false;
}
async function filmsReady(jobs, branch, step) {
  const open_ = new Map(jobs.map((j, n) => [j, step(`Preparing ${jobs.length > 1 ? `film ${n + 1}` : 'the film'} of ${j.title}`)]));
  for (let i = 0; i < 400 && open_.size; i++) {
    await wait(12000);
    try {
      const there = await github.branchExists(branch), now = await github.read(); // (in this order: what is finished when the branch goes is in the list)
      for (const [j, s] of open_) {
        if (now.list.find(c => c.id === j.campaign)?.films?.find(f => f.id === j.film)?.src) { s.ok(`A film of ${j.title} is ready`); open_.delete(j); } else if (!there) { s.no(`A film of ${j.title} could not be prepared. Remove it, and try it again as an MP4.`); open_.delete(j); }
      }
      if (!news().length && now.sha !== base.sha) { base = now; list = now.list.map(open); if (app.querySelector('.list')) { home.y = scrollY; home(); } }
    } catch { /* try again in a moment */ }
  }
  for (const s of open_.values()) s.say('This takes longer than usual. Look again later.');
}

window.addEventListener('beforeunload', e => { if (working || half?.() || (base && news().length)) e.preventDefault(); });
try { if (localStorage.getItem('cityboys-theme') === 'night') document.documentElement.dataset.theme = 'night'; } catch { /* day */ }
const k = saved(STORE);
who = tidy(saved(WHO));
if (k && who) { github.useKey(k); start().catch(e => { if (e.status === 401) forget(STORE); login(e.message); }); } else login();
