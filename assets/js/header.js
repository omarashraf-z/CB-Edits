// The header: Cairo's time, section links, the night switch. "Hit up the boys" goes to the last page; once you are there it opens the form (contact.js).
import { isNight, setNight } from './theme.js?v=8af423c1';
import { goTo, rooftops } from './curtain.js?v=8af423c1';
import { aboutDrift, onScroll } from './scroll.js?v=8af423c1';
import { atLast, closeLast, openLast } from './main-page.js?v=8af423c1';

const el = document.querySelector('.hd');
const time = el.querySelector('time');
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { time.textContent = fmt.format(new Date()); };
tick();
setInterval(tick, 15000);

const toggle = el.querySelector('.theme-toggle');
toggle.setAttribute('aria-checked', isNight());
toggle.addEventListener('click', () => { setNight(!isNight()); toggle.setAttribute('aria-checked', isNight()); });

// phones and tablets: the section links in a menu that opens under the header, with the city along the bottom
const menu = el.querySelector('.hd-menu'), nav = el.querySelector('.hd-nav');
const skyline = () => { nav.style.setProperty('--back', rooftops(2, 812)); nav.style.setProperty('--front', rooftops(4, 898)); };
function openMenu(on) {
  if (on === el.classList.contains('is-open')) return;
  if (on) skyline();
  el.classList.toggle('is-open', on);
  document.documentElement.classList.toggle('is-scroll-blocked', on);
  if (on) window.lenis?.stop(); else window.lenis?.start();
  menu.setAttribute('aria-expanded', on);
  menu.setAttribute('aria-label', on ? 'Close the menu' : 'Menu');
}
menu.addEventListener('click', () => openMenu(!el.classList.contains('is-open')));
el.addEventListener('click', e => { if (e.target.closest('a')) openMenu(false); }, true); // before the link itself runs
window.addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('is-open')) { openMenu(false); menu.focus(); } });
window.matchMedia('(min-width:961px)').addEventListener('change', () => openMenu(false));
document.addEventListener('themechange', () => { if (el.classList.contains('is-open')) skyline(); });

document.querySelectorAll('[data-goto]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const target = document.querySelector(a.getAttribute('href') || a.dataset.goto);
  if (!target) return;
  if (target.id === 'contact') { if (!atLast()) openLast(); else if (a.matches('.hd-cta')) target.querySelector('[data-hit]').click(); return; }
  // About: land on the card itself, past the flight in from the skyline
  const y = a.dataset.card !== undefined ? aboutStop() : target.id === 'city' ? 0 : target.getBoundingClientRect().top + window.scrollY + (target.id === 'work' ? 24 : 0); // Work: just past the edge of its roof
  if (atLast()) closeLast(y); else goTo(y);
}));
/** The scroll position where the first banner sits just under the header. The banners drift as you scroll, so look for the spot. */
function aboutStop() {
  const s = document.querySelector('.s-about'), top = s.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(s).paddingTop);
  let a = 0, b = top + s.offsetHeight;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (top - m + aboutDrift(m) > el.offsetHeight + 24) a = m; else b = m; }
  return a;
}

// underline the section you're in
const links = [...el.querySelectorAll('.hd-nav [data-goto]')];
const sections = links.map(a => document.querySelector(a.getAttribute('href')));
let current = -2;
function mark() {
  const mid = window.innerHeight * 0.5;
  let i = -1;
  sections.forEach((s, n) => { if (s?.id === 'contact' ? atLast() : s && s.getBoundingClientRect().top < mid) i = n; });
  if (i === current) return;
  current = i;
  links.forEach((a, n) => (n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}
onScroll(mark);
document.addEventListener('lastpage', mark);
mark();
