// The header: Cairo's time, section links, the night switch. ("Hit up the boys" opens the form: contact.js).
import { isNight, setNight } from './theme.js';
import { goTo } from './curtain.js';
import { aboutDrift, onScroll } from './scroll.js';

const el = document.querySelector('.hd');
const time = el.querySelector('time');
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { time.textContent = fmt.format(new Date()); };
tick();
setInterval(tick, 15000);

const toggle = el.querySelector('.theme-toggle');
toggle.setAttribute('aria-checked', isNight());
toggle.addEventListener('click', () => { setNight(!isNight()); toggle.setAttribute('aria-checked', isNight()); });

document.querySelectorAll('[data-goto]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const target = document.querySelector(a.getAttribute('href') || a.dataset.goto);
  if (!target) return;
  // About: land on the card itself, past the flight in from the skyline
  goTo(a.dataset.card !== undefined ? aboutStop() : target.id === 'contact' ? Infinity : target.id === 'city' ? 0 : target.getBoundingClientRect().top + window.scrollY);
}));
/** The scroll position where the first banner sits just under the header. The banners drift as you scroll, so look for the spot. */
function aboutStop() {
  const s = document.querySelector('.s-about'), top = s.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(s).paddingTop);
  let a = 0, b = top + s.offsetHeight;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (top - m + aboutDrift(m) > el.offsetHeight + 24) a = m; else b = m; }
  return a;
}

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
onScroll(mark);
mark();
