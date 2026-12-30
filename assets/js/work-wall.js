/**
 * The brick wall behind the Work page: plain brick, no windows, with its flat roof on top (work.css).
 * Drawn once for the screen's size; the colours for day and night are in work.css.
 */
const CONFIG = {
  brick: [46, 18, 1.9], // width, height, joint; in units of the wall
  unit: [0.4, 0.56],    // one unit: 1/360 of this share of the screen's height or width, whichever is smaller
  roof: 17,             // px: the edge on top
  seed: 23,
};
const TONES = ['wk-b1', 'wk-b2', 'wk-b3'];

/** A stable random number for a brick, so the pattern never jumps. */
function hash(a, b) {
  let h = Math.imul(a + 131, 374761393) ^ Math.imul(b + 977, 668265263) ^ Math.imul(1 + CONFIG.seed, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const r1 = v => Math.round(v * 10) / 10;

/** Lay the bricks, from the middle outwards. */
export function layBricks(svg) {
  const W = svg.clientWidth, H = svg.clientHeight, screen = svg.parentElement.clientHeight;
  if (!W || !H || svg.dataset.size === `${W}x${H}`) return;
  svg.dataset.size = `${W}x${H}`;
  const u = Math.min(CONFIG.unit[0] * screen, CONFIG.unit[1] * W) / 360, [bw, bh, joint] = CONFIG.brick.map(v => v * u);
  const n = Math.ceil(W / 2 / bw) + 1, d = ['', '', ''];
  for (let j = 0, y = CONFIG.roof; y < H; j++, y += bh)
    for (let i = -n; i < n; i++) {
      const x = W / 2 + i * bw + (j % 2 ? bw / 2 : 0), tone = hash(i, j);
      d[tone < 0.4 ? 0 : tone < 0.72 ? 1 : 2] += `M${r1(x)} ${r1(y)}h${r1(bw - joint)}v${r1(bh - joint)}h${r1(joint - bw)}Z`;
    }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = TONES.map((c, i) => `<path class="${c}" d="${d[i]}"/>`).join('');
}
