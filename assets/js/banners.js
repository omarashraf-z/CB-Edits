/**
 * About: the cloth of the three banners across the street, and the ropes that hold them.
 * Each is drawn once to the size of its words (again when that changes); the wind is a CSS animation (city.css).
 */
const NS = 'http://www.w3.org/2000/svg';
const f = v => Math.round(v * 10) / 10;

/** How far a point of the top edge hangs down; u from 0 to 1. */
const hang = (u, sag) => 4 * sag * u * (1 - u);

function cloth(ban, i) {
  let svg = ban.querySelector('.ban-cloth');
  if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'ban-cloth'); svg.setAttribute('aria-hidden', 'true'); ban.prepend(svg); }
  const w = ban.offsetWidth, h = ban.offsetHeight, W = document.documentElement.clientWidth, left = (W - w) / 2;
  const sag = Math.min(15, w * 0.013), rip = Math.min(9, w * 0.009), big = w > 600;
  // the outline: hangs between the corners, pulled in a little at the sides, with a soft wave along the bottom
  const top = `M0 0Q${f(w / 2)} ${f(sag * 2)} ${w} 0`;
  const bottom = [];
  for (let k = 0; k <= 48; k++) { const u = 1 - k / 48; bottom.push([6 + (w - 12) * u, h + hang(u, sag) * 0.75 + Math.sin(u * 15 + i * 2.1) * rip * Math.sin(Math.PI * u)]); }
  const side = `Q${f(w - 9)} ${f(h / 2)} ${f(bottom[0][0])} ${f(bottom[0][1])}`;
  const out = `${top}${side}L${bottom.map(p => p.map(f).join(' ')).join('L')}Q9 ${f(h / 2)} 0 0Z`;
  // folds run down from the eyelets
  const n = big ? 6 : 4, eyes = Array.from({ length: n + 1 }, (_, k) => { const u = 0.012 + (0.976 * k) / n; return [u * w, hang(u, sag) + 9]; });
  const folds = eyes.slice(1, -1).map(([x, y], k) => {
    const d = (k % 2 ? 1 : -1) * w * 0.013, l = h * (0.55 + 0.4 * Math.abs(Math.sin(k * 2.7 + i)));
    return `M${f(x)} ${f(y)}Q${f(x + d)} ${f(y + l * 0.5)} ${f(x + d * 0.7)} ${f(y + l)}Q${f(x + d * 2.2)} ${f(y + l * 0.55)} ${f(x)} ${f(y)}Z`;
  }).join('');
  const corner = s => `M${s ? w : 0} 0L${f(s ? w - w * 0.05 : w * 0.05)} ${f(h * 0.82)}L${f(s ? w - w * 0.022 : w * 0.022)} ${f(h * 0.97)}Z`;
  // ropes run from the corners to the buildings on both sides, each to its own hook
  const reach = left * 1.5 + 90, up = [70, 46, 58][i % 3], dn = [54, 66, 40][i % 3];
  const rope = (x, y, dx, dy) => `M${f(x)} ${f(y)}Q${f(x + dx / 2)} ${f(y + dy / 2 + 9)} ${f(x + dx)} ${f(y + dy)}`;
  const e = bottom[0], b = bottom[48];
  const ropes = rope(4, 6, -reach, -up) + rope(w - 4, 6, reach, -up * 0.8) + rope(b[0] + 3, b[1] - 6, -reach, dn) + rope(e[0] - 3, e[1] - 6, reach, dn * 1.15);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = `<path class="r" d="${ropes}"/><path class="s" transform="translate(0 9)" d="${out}"/><path class="c" d="${out}"/><path class="f" d="${folds}${corner(0)}${corner(1)}"/>`
    + `<path class="h" d="M10 ${f(17)}Q${f(w / 2)} ${f(17 + sag * 2)} ${f(w - 10)} 17"/>`
    + eyes.map(([x, y]) => `<circle class="k" cx="${f(x)}" cy="${f(y)}" r="${big ? 4 : 3}"/>`).join('');
}

const banners = [...document.querySelectorAll('.ban')];
const draw = () => banners.forEach(cloth);
if (banners.length) {
  const seen = new ResizeObserver(draw);
  banners.forEach(b => seen.observe(b));
  document.fonts?.ready.then(draw);
  let wide = window.innerWidth; // (a phone's address bar sliding away is a resize too)
  window.addEventListener('resize', () => { if (window.innerWidth !== wide) { wide = window.innerWidth; draw(); } }, { passive: true });
}
