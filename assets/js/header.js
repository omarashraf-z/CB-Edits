// The header: Cairo's time, section links, the night switch and "Hit up the boys" (opens the contact form).
import { E as emitter } from './emitter.js';
import { isNight, setNight } from './theme.js';

const el = document.querySelector('.hd');
const time = el.querySelector('time');
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { time.textContent = fmt.format(new Date()); };
tick();
setInterval(tick, 15000);

const toggle = el.querySelector('.theme-toggle');
toggle.setAttribute('aria-checked', isNight());
toggle.addEventListener('click', () => { setNight(!isNight()); toggle.setAttribute('aria-checked', isNight()); });

const ease = s => (s < 0.5 ? 16 * s ** 5 : 1 + 16 * (s - 1) ** 5);
document.querySelectorAll('[data-goto]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const target = document.querySelector(a.getAttribute('href') || a.dataset.goto);
  if (!target) return;
  // About: land on the card itself, past the flight in from the skyline
  const y = a.dataset.card !== undefined ? aboutStop() : target.getBoundingClientRect().top + window.scrollY;
  if (window.lenis) window.lenis.scrollTo(y, { duration: 1.6, easing: ease });
  else window.scrollTo(0, y);
}));
/** The scroll position where the About window sits just under the header. Its card drifts as you scroll
 *  (the same move as in about.js), so look for the spot instead of measuring it from here. */
function aboutStop() {
  const s = document.querySelector('.s-about');
  const top = s.getBoundingClientRect().top + window.scrollY, h = s.offsetHeight, vh = window.innerHeight;
  const pad = parseFloat(getComputedStyle(s).paddingTop), range = window.innerWidth > 767 ? 400 : 200, min = -0.95 * pad;
  const cardTop = y => {
    const r = range * (2 * (y + vh - top) / (h + vh) - 1);
    return top + pad - y + (r + min + Math.hypot(r - min, 80)) / 2;
  };
  let a = 0, b = top + h;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (cardTop(m) > el.offsetHeight + 24) a = m; else b = m; }
  return a;
}
el.querySelector('.hd-cta').addEventListener('click', e => { e.preventDefault(); emitter.emit('contact:open'); });

// underline the section you're in
const links = [...el.querySelectorAll('.hd-nav a')];
const sections = links.map(a => document.querySelector(a.getAttribute('href')));
let current = -2;
function mark() {
  const mid = window.innerHeight * 0.5;
  let i = -1;
  sections.forEach((s, n) => { if (s && s.getBoundingClientRect().top < mid) i = n; });
  if (i === current) return;
  current = i;
  links.forEach((a, n) => (n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}
window.addEventListener('scroll', mark, { passive: true });
mark();
