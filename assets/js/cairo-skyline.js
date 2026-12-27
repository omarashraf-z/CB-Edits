// The Cairo skyline of the main page, the last page and the menu's curtain, drawn in code: five layers of buildings
// from far (pale, tall, thin) to near (dark, wide, low). A mix of what really stands in Cairo: Downtown corner houses
// with a dome, Art Deco and Belle Epoque blocks, 1950s modern, unfinished brick houses with pigeon towers, towers by
// the Nile, Maspero, the Mogamma, the Baron's palace, Cairo Tower and the Pyramids; one mosque and one church.
// The same seed always draws the same city.

/** A small, well-mixed random generator: the same seed gives the same city every time. */
export function rng(seed) {
  let a = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0
  a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const n = (v) => Math.round(v * 10) / 10


// share of lit windows per layer. The same by day and night: the windows are part of the random recipe, so other
// numbers here would build a different city
const LIT = [0.04, 0.1, 0.14, 0.32, 0.38];
export const DAY = {
  speck: '#666', bird: '#555', tower: '#dcdad6', pyramids: '#d6d4d0',
  layers: [['#dcdad6', '#f2f1ee'], ['#c5c2bd', '#ecebe7'], ['#a5a29d', '#e6e4e0'], ['#2b2a29', '#f1efe9'], ['#1c1b1a', '#f1efe9']],
  lit: LIT,
}
export const NIGHT = {
  speck: '#d8d4cc', bird: 'none', tower: '#1d1d1c', pyramids: '#1b1b1a',
  layers: [['#1b1b1a', '#57534d'], ['#222120', '#7c776f'], ['#2a2928', '#b3ab9d'], ['#141413', '#f0e2c2'], ['#0b0b0a', '#f5e9cc']],
  lit: LIT,
}

function windows(r, x, top, w, base, color, p) {
  let s = ''
  for (let y = top + 9; y < base - 6; y += 6)
    for (let wx = x + 5; wx < x + w - 6; wx += 6)
      if (r() < p) s += `<rect x="${n(wx)}" y="${n(y)}" width="3" height="3" fill="${color}" opacity="${n(0.5 + r() * 0.5)}"/>`
  return s
}
function rooftop(r, x, top, w, fill) {
  let s = ''
  if (r() > 0.45) { // water tank on legs
    const tx = x + 5 + r() * (w - 22)
    s += `<rect x="${n(tx)}" y="${n(top - 13)}" width="13" height="9" rx="1.5" fill="${fill}"/><rect x="${n(tx + 1.5)}" y="${n(top - 5)}" width="1.6" height="5" fill="${fill}"/><rect x="${n(tx + 9.9)}" y="${n(top - 5)}" width="1.6" height="5" fill="${fill}"/>`
  }
  if (r() > 0.55) { const dx = x + 6 + r() * (w - 12); s += `<ellipse cx="${n(dx)}" cy="${n(top - 4)}" rx="4.5" ry="3.2" transform="rotate(-30 ${n(dx)} ${n(top - 4)})" fill="${fill}"/>` }
  if (r() > 0.6) { const ax = x + 4 + r() * (w - 8), ah = 12 + r() * 16; s += `<rect x="${n(ax)}" y="${n(top - ah)}" width="1.3" height="${n(ah)}" fill="${fill}"/><rect x="${n(ax - 4)}" y="${n(top - ah * 0.7)}" width="9.3" height="1.2" fill="${fill}"/>` }
  if (r() > 0.75) s += `<rect x="${n(x + w * 0.6)}" y="${n(top - 8)}" width="${n(w * 0.22)}" height="8" fill="${fill}"/>` // stair head
  return s
}
function minaret(x, base, h, fill, pencil) {
  let s = `<rect x="${n(x - 3)}" y="${n(base - h)}" width="6" height="${n(h)}" fill="${fill}"/>`
  s += `<rect x="${n(x - 5)}" y="${n(base - h * 0.62)}" width="10" height="2.5" fill="${fill}"/><rect x="${n(x - 4.5)}" y="${n(base - h * 0.86)}" width="9" height="2.2" fill="${fill}"/>`
  s += pencil
    ? `<path d="M${n(x - 3)} ${n(base - h)} L${n(x)} ${n(base - h - 20)} L${n(x + 3)} ${n(base - h)} Z" fill="${fill}"/>`
    : `<circle cx="${n(x)}" cy="${n(base - h - 5)}" r="5" fill="${fill}"/><rect x="${n(x - 0.6)}" y="${n(base - h - 18)}" width="1.2" height="9" fill="${fill}"/>`
  return s
}
function mosque(r, x, base, w, fill, win, p) {
  const h = 40 + r() * 26, top = base - h, dr = w * (0.2 + r() * 0.08)
  let s = `<rect x="${n(x)}" y="${n(top)}" width="${n(w)}" height="${n(h + 2)}" fill="${fill}"/>`
  s += `<rect x="${n(x + w / 2 - dr)}" y="${n(top - 8)}" width="${n(dr * 2)}" height="9" fill="${fill}"/>`
  s += `<path d="M${n(x + w / 2 - dr)} ${n(top - 8)} A${n(dr)} ${n(dr * 1.05)} 0 0 1 ${n(x + w / 2 + dr)} ${n(top - 8)} Z" fill="${fill}"/>`
  s += `<rect x="${n(x + w / 2 - 0.6)}" y="${n(top - 8 - dr * 1.05 - 10)}" width="1.2" height="10" fill="${fill}"/>`
  const pencil = r() > 0.5
  s += minaret(x + 6, base, h + 60 + r() * 50, fill, pencil)
  if (r() > 0.5) s += minaret(x + w - 6, base, h + 60 + r() * 40, fill, pencil)
  return s + windows(r, x, top, w, base, win, p * 0.5)
}
function cairoTower(x, base, h, fill) {
  const deck = base - h
  return `<path d="M${n(x - 3)} ${n(deck + 14)} L${n(x + 3)} ${n(deck + 14)} L${n(x + 7)} ${base} L${n(x - 7)} ${base} Z" fill="${fill}"/>
    <path d="M${n(x - 12)} ${n(deck)} h24 l-4 12 h-16 Z" fill="${fill}"/><rect x="${n(x - 9)}" y="${n(deck - 7)}" width="18" height="7" fill="${fill}"/>
    <rect x="${n(x - 0.8)}" y="${n(deck - 40)}" width="1.6" height="33" fill="${fill}"/>`
}


// ── Cairo's own buildings. Each stands on `base`, starts at x, and returns its drawing; details are thin lines of the
// window colour, so they work by day and by night ──
const R = (x, y, w, h, f, o) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}"${o ? ` opacity="${o}"` : ''}/>`;
const P = (d, f, o) => `<path d="${d}" fill="${f}"${o ? ` opacity="${o}"` : ''}/>`;
const M = (...p) => 'M' + p.map(([a, b]) => `${n(a)} ${n(b)}`).join('L') + 'Z';
const kinds = {
  // a plain mid-rise block with whatever is on its roof
  block(r, x, w, h, o) { const t = o.base - h; return R(x, t, w - 2, h + 2, o.fill) + R(x - 1, t, w, 2.5, o.fill) + rooftop(r, x, t, w - 2, o.fill) + windows(r, x, t, w - 2, o.base, o.win, o.lit); },
  // Art Deco: steps up to the middle, fins, a flagpole (Immobilia, Yacoubian)
  deco(r, x, w, h, o) {
    const t = o.base - h, a = w * 0.17, st = h * 0.13 + 7; let s = R(x, t + st * 2, w - 2, h - st * 2 + 2, o.fill) + R(x + a, t + st, w - 2 - a * 2, h, o.fill) + R(x + a * 2, t, w - 2 - a * 4, h, o.fill);
    s += R(x + w / 2 - 1.5, t - 20, 1.6, 20, o.fill); for (let k = -1; k <= 1; k++) s += R(x + w / 2 - 1.6 + k * w * 0.1, t + 4, 1.4, st * 2.2, o.win, 0.35);
    return s + windows(r, x, t + st * 2 + 2, w - 2, o.base, o.win, o.lit);
  },
  // Downtown: a round corner with a dome, cornices, a curved gable (like Who We Are)
  dome(r, x, w, h, o) {
    const t = o.base - h, left = r() > 0.5, tw = Math.max(20, w * 0.32), tx = left ? x : x + w - 2 - tw, c = tx + tw / 2, up = 13, gx = left ? x + tw + (w - tw) / 2 : x + (w - tw) / 2 - 1, gr = (w - tw) * 0.24;
    let s = R(x, t, w - 2, h + 2, o.fill) + R(x - 2, t, w + 2, 3, o.fill) + R(tx, t - up, tw, up + 2, o.fill) + R(tx - 2, t - up, tw + 4, 2.6, o.fill);
    s += P(`M${n(c - tw * 0.42)} ${n(t - up)}C${n(c - tw * 0.44)} ${n(t - up - tw * 0.72)} ${n(c + tw * 0.44)} ${n(t - up - tw * 0.72)} ${n(c + tw * 0.42)} ${n(t - up)}Z`, o.fill) + R(c - 2.4, t - up - tw * 0.62, 4.8, 6, o.fill) + R(c - 0.7, t - up - tw * 0.62 - 9, 1.4, 10, o.fill);
    s += P(`M${n(gx - gr)} ${n(t + 1)}a${n(gr)} ${n(gr * 0.72)} 0 0 1 ${n(gr * 2)} 0Z`, o.fill) + R(x + 1, t + 12, w - 4, 1.1, o.win, 0.3) + R(x + 1, o.base - 30, w - 4, 1.1, o.win, 0.3) + `<circle cx="${n(c)}" cy="${n(t - 4)}" r="2.2" fill="${o.win}" opacity=".7"/>`;
    return s + windows(r, x, t + 8, w - 2, o.base, o.win, o.lit);
  },
  // Belle Epoque: a mansard roof with little windows
  mansard(r, x, w, h, o) {
    const t = o.base - h, mh = 17; let s = R(x, t, w - 2, h + 2, o.fill) + R(x - 2, t - 1, w + 2, 3, o.fill) + P(M([x + 2, t], [x + 8, t - mh], [x + w - 10, t - mh], [x + w - 4, t]), o.fill) + R(x + 7, t - mh - 2, w - 16, 2.4, o.fill);
    const k = Math.floor((w - 18) / 14); for (let i = 0; i < k; i++) s += R(x + 11 + i * ((w - 22) / Math.max(1, k - 1 || 1)) - 1.8, t - 11, 3.6, 6, o.win, 0.75);
    s += R(x + w * 0.2, t - mh - 9, 4.5, 9, o.fill) + R(x + w * 0.74, t - mh - 9, 4.5, 9, o.fill) + R(x + 1, t + 11, w - 4, 1.1, o.win, 0.3);
    return s + windows(r, x, t + 6, w - 2, o.base, o.win, o.lit);
  },
  // the 1950s: long balconies on every floor, a thin roof on posts (Sayed Karim)
  modern(r, x, w, h, o) {
    const t = o.base - h; let s = R(x, t, w - 2, h + 2, o.fill); for (let y = t + 7; y < o.base - 4; y += 11) s += R(x - 1.5, y, w + 1, 2.2, o.fill) + R(x + 1, y + 2.4, w - 4, 1, o.win, 0.28);
    if (h > 58) s += R(x + 5, t - 11, w - 14, 2.4, o.fill) + R(x + 9, t - 10, 1.6, 10, o.fill) + R(x + w * 0.5, t - 10, 1.6, 10, o.fill) + R(x + w - 14, t - 10, 1.6, 10, o.fill);
    for (let y = t + 13; y < o.base - 8; y += 11) for (let wx = x + 6; wx < x + w - 9; wx += 7.5) if (r() < o.lit * 1.15) s += R(wx, y, 4.6, 3, o.win, n(0.5 + r() * 0.5));
    return s;
  },
  // streamlined corner block, ribbon windows
  round(r, x, w, h, o) {
    const t = o.base - h, q = Math.min(20, w * 0.3); let s = P(`M${n(x)} ${o.base + 2}V${n(t)}H${n(x + w - 2 - q)}A${n(q)} ${n(q)} 0 0 1 ${n(x + w - 2)} ${n(t + q)}V${o.base + 2}Z`, o.fill) + R(x - 1, t - 3, w - q, 4, o.fill) + R(x + 6, t - 15, 12, 13, o.fill);
    for (let y = t + 11; y < o.base - 6; y += 10) for (let wx = x + 5; wx < x + w - 10; wx += 9) if (r() < o.lit * 1.1) s += R(wx, y, 7, 2.6, o.win, n(0.45 + r() * 0.5));
    return s;
  },
  // red-brick houses that are never finished: bare columns and steel on the roof, sometimes a pigeon tower
  brick(r, x, w, h, o) {
    const t = o.base - h; let s = R(x, t, w - 2, h + 2, o.fill) + R(x - 1.5, t + h * 0.24, w + 1, 1.8, o.fill); const k = 3 + Math.floor(w / 26);
    for (let i = 0; i < k; i++) { const cx = x + 2 + (i * (w - 9)) / (k - 1); s += R(cx, t - 8, 3.4, 9, o.fill) + R(cx + 0.4, t - 14, 0.7, 7, o.fill) + R(cx + 2.2, t - 13, 0.7, 6, o.fill); }
    for (let y = t + 12; y < o.base - 5; y += 12) s += R(x + 1, y, w - 4, 0.8, o.win, 0.2);
    if (r() > 0.45) s += kinds.pigeon(x + w * (0.3 + r() * 0.3), t, o);
    return s + windows(r, x, t + 3, w - 2, o.base, o.win, o.lit * 0.75);
  },
  pigeon(x, t, o) { let s = ''; for (const d of [-6, 6]) s += P(M([x + d * 1.25 - 0.8, t], [x + d * 1.25 + 0.8, t], [x + d * 0.8 + 0.7, t - 26], [x + d * 0.8 - 0.7, t - 26]), o.fill); s += R(x - 7, t - 14, 14, 1.2, o.fill) + R(x - 8, t - 44, 16, 19, o.fill) + R(x - 10, t - 46, 20, 2.4, o.fill) + R(x - 9.5, t - 26, 19, 2, o.fill); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) s += R(x - 5.6 + i * 4.4, t - 40 + j * 6.4, 2.2, 2.8, o.win, 0.6); return s; },
  // a church with its bell tower (Downtown and Heliopolis have several)
  church(r, x, w, h, o) { const t = o.base - h, tw = 17; let s = R(x + tw, t + 16, w - tw - 2, h, o.fill) + P(M([x + tw, t + 17], [x + tw + (w - tw) / 2, t - 4], [x + w - 2, t + 17]), o.fill) + R(x, t - 24, tw, h + 26, o.fill) + P(M([x - 2, t - 24], [x + tw / 2, t - 50], [x + tw + 2, t - 24]), o.fill) + R(x - 1.5, t - 5, tw + 3, 2, o.fill) + P(`M${n(x + 5)} ${n(t - 8)}v-6a3.5 4 0 0 1 7 0v6z`, o.win, 0.75) + `<circle cx="${n(x + tw + (w - tw) / 2)}" cy="${n(t + 24)}" r="4.5" fill="${o.win}" opacity=".6"/>`; return s + windows(r, x + tw, t + 32, w - tw - 2, o.base, o.win, o.lit * 0.5); },
  // a tall hotel slab with a slanted top (Ramses Hilton)
  hotel(r, x, w, h, o) { const t = o.base - h; return P(M([x, o.base + 2], [x, t + 16], [x + w * 0.62, t], [x + w - 2, t + 7], [x + w - 2, o.base + 2]), o.fill) + R(x + w * 0.3, t - 12, 1.5, 24, o.fill) + windows(r, x, t + 18, w - 2, o.base, o.win, o.lit * 1.4); },
  // glass towers in pairs by the Nile (Nile City), with pointed crowns
  twins(r, x, w, h, o) { let s = ''; const tw = w * 0.4; for (const [dx, k] of [[0, 1], [w * 0.52, 0.985]]) { const hh = h * k, t = o.base - hh, X = x + dx; s += R(X, t, tw, hh + 2, o.fill) + P(M([X, t + 0.5], [X + tw * 0.2, t - 13], [X + tw * 0.8, t - 13], [X + tw, t + 0.5]), o.fill) + R(X + tw / 2 - 0.8, t - 28, 1.6, 16, o.fill); for (const f of [0.25, 0.5, 0.75]) s += R(X + tw * f - 0.6, t + 4, 1.2, hh, o.win, 0.2); s += windows(r, X, t + 2, tw, o.base, o.win, o.lit); } return s + R(x - 4, o.base - h * 0.26, w + 2, h * 0.26, o.fill); },
  // round tower with a crown (the National Bank towers)
  drum(r, x, w, h, o) { const t = o.base - h; let s = R(x + 1, t, w - 4, h + 2, o.fill) + P(`M${n(x + 1)} ${n(t + 1)}a${n(w / 2 - 2)} 9 0 0 1 ${n(w - 4)} 0Z`, o.fill) + R(x - 2, t + 9, w + 2, 2.4, o.fill) + R(x + w / 2 - 1.6, t - 24, 1.6, 18, o.fill); for (let i = 1; i < 5; i++) s += R(x + (i * (w - 3)) / 5, t + 13, 1, h, o.win, 0.2); return s + windows(r, x, t + 12, w - 2, o.base, o.win, o.lit); },
  // the Radio and Television building: a wide round base, a slab, a lattice mast
  maspero(r, x, w, h, o) { const bh = h * 0.42, t = o.base - h, sx = x + w * 0.36, sw = w * 0.27; let s = P(`M${n(x)} ${o.base + 2}V${n(o.base - bh + 9)}Q${n(x + w / 2)} ${n(o.base - bh - 9)} ${n(x + w)} ${n(o.base - bh + 9)}V${o.base + 2}Z`, o.fill) + R(sx, t, sw, h, o.fill) + R(sx - 2, t, sw + 4, 3, o.fill); const mx = sx + sw / 2; s += P(M([mx - 5, t], [mx - 0.8, t - 58], [mx + 0.8, t - 58], [mx + 5, t]), o.fill) + R(mx - 5, t - 20, 10, 1.4, o.fill) + R(mx - 3.6, t - 36, 7.2, 1.3, o.fill); for (let y = o.base - bh + 15; y < o.base; y += 9) s += R(x + 2, y, w - 4, 1, o.win, 0.25); return s + windows(r, sx, t + 5, sw, o.base - bh, o.win, o.lit * 1.6); },
  // the Mogamma: one heavy, stepped block with a hundred windows
  mogamma(r, x, w, h, o) { const t = o.base - h; return R(x, t + 13, w - 2, h, o.fill) + R(x + w * 0.2, t, w * 0.6, h, o.fill) + R(x + w * 0.4, t - 9, w * 0.2, 12, o.fill) + R(x - 2, t + 13, w + 2, 3, o.fill) + R(x + w * 0.2 - 2, t, w * 0.6 + 4, 3, o.fill) + windows(r, x, t + 16, w - 2, o.base, o.win, o.lit * 1.7); },
  // the Baron's palace in Heliopolis: a carved tower on a low house
  baron(r, x, w, h, o) { const t = o.base - h, c = x + w * 0.68, hh = h * 0.5; let s = R(x, o.base - hh, w - 2, hh + 2, o.fill) + R(x - 2, o.base - hh, w + 2, 3, o.fill); for (let i = 0; i < 6; i++) { const k = 15 - i * 1.9, y = o.base - hh - i * (h - hh) / 6; s += P(`M${n(c - k)} ${n(y + 1)}Q${n(c - k - 1.5)} ${n(y - (h - hh) / 12)} ${n(c - k + 2)} ${n(y - (h - hh) / 6)}H${n(c + k - 2)}Q${n(c + k + 1.5)} ${n(y - (h - hh) / 12)} ${n(c + k)} ${n(y + 1)}Z`, o.fill) + R(c - k - 1.5, y - 1.5, k * 2 + 3, 1.8, o.fill); } s += R(c - 0.8, t - 12, 1.6, 14, o.fill) + R(c - 3, t - 4, 6, 6, o.fill); for (let i = 0; i < 3; i++) s += P(`M${n(x + 7 + i * 10)} ${n(o.base - hh + 24)}v-9a3 3.6 0 0 1 6 0v9z`, o.win, 0.55); return s; },
  mosque(r, x, w, h, o) { return mosque(r, x, o.base, w, o.fill, o.win, o.lit); },
};
const pyramids = (x, base, f) => P(M([x, base], [x + 190, base - 246], [x + 380, base]), f, 0.75) + P(M([x + 200, base], [x + 372, base - 222], [x + 544, base]), f, 0.75);
const TALL = new Set(['hotel', 'drum', 'twins']);
const SIZE = { block: [1, 1], deco: [1.05, 1.18], dome: [1.15, 0.92], mansard: [1.1, 0.8], modern: [1.25, 0.95], round: [1.05, 0.9], brick: [0.85, 1.05], church: [1.1, 0.72], mosque: [1.4, 1], baron: [1.2, 1] };
/** One layer: a mix of Cairo's kinds of buildings (o.mix: kind -> how often), with landmarks at fixed places. */
function cairoRow(seed, o) {
  const r = rng(seed), names = Object.keys(o.mix), sum = names.reduce((a, k) => a + o.mix[k], 0);
  let x = -20 - r() * 60, out = R(-20, o.base - o.strip, 1500, 902 - o.base + o.strip, o.fill), prev = '', prev2 = '';
  const marks = [...(o.marks || [])].sort((a, b) => a[1] - b[1]);
  while (x < 1460) {
    if (marks.length && x > marks[0][1] - 26) { const [k, , w, h] = marks.shift(); out += kinds[k](r, x, w, h, o); x += w + 1; prev2 = prev; prev = k; continue; }
    let k = 'block'; for (let t = 0; t < 6; t++) { let q = r() * sum; k = names.find(m => (q -= o.mix[m]) < 0) || 'block'; if (k !== prev && (k === 'block' || k !== prev2)) break; }
    const [kw, kh] = SIZE[k] || [1, 1]; let w = (o.wMin + r() * (o.wMax - o.wMin)) * kw, h = (o.hMin + r() * (o.hMax - o.hMin)) * kh;
    if (TALL.has(k)) { w = k === 'twins' ? 66 : 32 + r() * 14; h = o.hMax * (1.1 + r() * 0.4); }
    if (k === 'church' || k === 'baron') w = Math.max(w, 56); if (k === 'mosque') w = 84 + r() * 34;
    if (marks.length && x + w > marks[0][1] + 8 && marks[0][1] - x > 16) w = Math.max(24, marks[0][1] - x);
    out += kinds[k](r, x, w, h, o); x += w; prev2 = prev; prev = k;
  }
  return out;
}
/**
 * Three birds (x, y, size). Drawn apart from the skyline image and placed on the screen
 * (src/city/skyline.css → .sky-birds), so they sit at the same spot, in the open sky between the
 * wordmark and the text, on every screen; they hide on phones and at night.
 */
export const BIRDS = [[8, 16, 1], [32, 4, 0.8], [52, 22, 0.9]]
export const BIRDS_BOX = '0 -2 60 32'
export const birdPath = ([x, y, k]) => `M${x - 6 * k} ${y + 2 * k} q${6 * k} -6 ${6 * k} 0 q0 -6 ${6 * k} 0`

/** The drawing space: 1440 x 900, filling the screen and anchored to its bottom. */
export const VIEW = [1440, 900]

const row = (P, i, seed, o) => cairoRow(seed, { ...o, fill: P.layers[i][0], win: P.layers[i][1], lit: P.lit[i] })
/**
 * What stands in each layer, far to near. mix: kind -> how often it comes up; marks: landmarks at fixed places
 * (kind, x, width, height); strip (below): a solid foot down to the bottom, so no sky shows under
 * low buildings, nor when the layers move apart on the way in.
 */
const CITY = [
  { mix: { block: 4, deco: 2, modern: 1 }, marks: [['hotel', 330, 44, 200], ['drum', 470, 40, 236], ['twins', 610, 72, 284], ['drum', 760, 38, 208], ['maspero', 860, 124, 186]] },
  { mix: { block: 3, brick: 2, modern: 3, hotel: 1, round: 2, deco: 2 }, marks: [['baron', 380, 78, 150], ['drum', 1080, 40, 236]] },
  { mix: { block: 2, brick: 4, modern: 3, dome: 2, deco: 2, round: 1 }, marks: [['mogamma', 700, 160, 100], ['church', 1180, 66, 98]] },
  { mix: { block: 2, brick: 4, dome: 3, modern: 2, mansard: 2, round: 2, deco: 1 }, marks: [['mosque', 980, 92, 60]] },
  { mix: { block: 2, brick: 4, dome: 2, modern: 2, mansard: 1, round: 1 } },
];
/** The five layers, far to near: each one's drawing, the top edge of what's in it (nothing is above), and the line it stands on. */
export function skylineLayers(Q, seed = 60) {
  return [
    [pyramids(900, 700, Q.pyramids) + cairoTower(260, 700, 330, Q.tower)
      + row(Q, 0, seed * 101 + 17, { base: 700, strip: 2, hMin: 70, hMax: 165, wMin: 28, wMax: 60, ...CITY[0] }), 300, 700],
    [row(Q, 1, seed * 211 + 53, { base: 760, strip: 63, hMin: 60, hMax: 175, wMin: 38, wMax: 80, ...CITY[1] }), 400, 760],
    [row(Q, 2, seed * 307 + 89, { base: 820, strip: 63, hMin: 55, hMax: 150, wMin: 48, wMax: 100, ...CITY[2] }), 520, 820],
    [row(Q, 3, seed * 401 + 131, { base: 870, strip: 53, hMin: 45, hMax: 140, wMin: 56, wMax: 112, ...CITY[3] }), 600, 870],
    [row(Q, 4, seed * 503 + 173, { base: 900, strip: 33, hMin: 40, hMax: 88, wMin: 62, wMax: 128, ...CITY[4] }), 690, 900],
  ];
}
/** The dust in the sky: [x, y, width, height, opacity]. */
export function skySpecks(seed = 60) {
  const r = rng(seed);
  return Array.from({ length: 30 }, () => [r() * 1440, 90 + r() * 300, 1 + r() * 1.6, 1 + r() * 1.6, 0.3 + r() * 0.4]);
}
