/**
 * Pigeons over the rooftops, the way they fly from Cairo's pigeon towers: a tight flock in wide circles, all of them
 * turning light and dark together as they bank. Come close with the cursor and they scatter, then find each other again.
 *
 * They fly behind the words of the main page, stop when it is out of sight, and stay home with reduced motion.
 */
import { isNight } from './theme.js?v=ea86097e';
import { clamp, reduced } from './scroll.js?v=ea86097e';

const CONFIG = {
  birds: [26, 13],       // laptops, phones
  lap: 21,               // seconds for one circle
  path: [0.36, 0.105],   // how wide and high the circle is (share of the screen)
  middle: [0.52, 0.47, 0.68], // …and where its middle is (the last one: how far down on phones, under the words)
  size: 12.5,            // half a wing span, px, on the near side
  spread: [122, 46],     // how far the flock is spread along and across its way
  scare: 150,            // px: closer than this and they are off
  day: ['#211f1d', '#b9b4aa'], night: ['#d9d4c8', '#6b675f'], // wings from above, and from below
};

const hero = document.querySelector('.cx-hero'), c = hero.querySelector('.cx-pigeons'), g = c.getContext('2d');
const mix = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = h(a), y = h(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
let W = 0, H = 0, flock = [], now = 0, last = 0, on = false;
const mouse = { x: -999, y: -999 };

function size() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = c.clientWidth; H = c.clientHeight; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = CONFIG.birds[W < 760 ? 1 : 0];
  if (flock.length !== n) flock = Array.from({ length: n }, (_, i) => {
    const a = i * 2.4, r = Math.sqrt((i + 0.5) / n);
    return { u: Math.cos(a) * r, v: Math.sin(a) * r, lag: (i * 0.618) % 1, beat: 8.5 + ((i * 0.37) % 1) * 2.5, big: 0.85 + ((i * 0.73) % 1) * 0.3, x: 0, y: 0, vx: 0, vy: 0, fear: 0, set: false };
  });
}
/** The middle of the flock at a moment: where, which way, and how near (0 = far side of the circle, 1 = near side). */
function lead(t) {
  const small = W < 760, a = (t / CONFIG.lap) * Math.PI * 2, [rx, wave] = CONFIG.path, [mx, laptop, phone] = CONFIG.middle, wide = small ? 0.42 : rx, my = small ? phone : laptop, ry = small ? 0.06 : wave;
  const x = W * mx + Math.cos(a) * W * wide, y = H * my + Math.sin(a) * H * ry + Math.sin(a * 2.3) * H * 0.018;
  return { x, y, near: (Math.sin(a) + 1) / 2 };
}
function bird(b, dt) {
  const t = now - b.lag * 0.35, p = lead(t), q = lead(t + 0.05), dir = Math.atan2(q.y - p.y, q.x - p.x), k = 0.5 + p.near * 0.55;
  const [along, across] = CONFIG.spread.map(v => (W < 760 ? v * 0.62 : v)), wob = Math.sin(now * 0.9 + b.lag * 6.3) * 0.18, u = (b.u + wob) * along * k, v = (b.v + Math.cos(now * 0.7 + b.lag * 9) * 0.2) * across * k;
  const tx = p.x + Math.cos(dir) * u - Math.sin(dir) * v, ty = p.y + Math.sin(dir) * u * 0.7 + Math.cos(dir) * v;
  if (!b.set) { b.x = tx; b.y = ty; b.set = true; }
  const dx = b.x - mouse.x, dy = b.y - mouse.y, d = Math.hypot(dx, dy) || 1;
  if (d < CONFIG.scare) { const push = (1 - d / CONFIG.scare) * 2600; b.vx += (dx / d) * push * dt; b.vy += ((dy / d) * push - 300) * dt; b.fear = 1; }
  b.fear = Math.max(0, b.fear - dt * 0.55);
  const pull = 9 * (1 - b.fear * 0.86), drag = Math.exp(-dt * (4.6 - b.fear * 2.9));
  b.vx = (b.vx + (tx - b.x) * pull * dt) * drag; b.vy = (b.vy + (ty - b.y) * pull * dt) * drag;
  // (the flock's own speed comes from the target moving; add it, so nobody trails behind)
  const fx = ((q.x - p.x) / 0.05) * (1 - b.fear), fy = ((q.y - p.y) / 0.05) * (1 - b.fear);
  b.x += (b.vx + fx) * dt; b.y += (b.vy + fy) * dt;
  const sx = b.vx + fx, sy = b.vy + fy, want = Math.atan2(sy, sx || 0.001);
  let turn = want - (b.dir ?? want); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  b.dir = (b.dir ?? want) + turn * Math.min(1, dt * 9);
  // wings: some beats, then a short glide; faster when scared
  const phase = now * b.beat * (1 + b.fear * 0.7) + b.lag * 20, glide = b.fear ? 0 : clamp(Math.sin(now * 0.8 + b.lag * 4) * 3 - 2, 0, 1);
  const flap = Math.sin(phase) * (1 - glide) + 0.25 * glide, s = CONFIG.size * k * b.big * (W < 760 ? 0.72 : 1);
  draw(b, s, flap, p.near);
}
function draw(b, s, flap, near) {
  const [top, under] = isNight() ? CONFIG.night : CONFIG.day;
  // the flash: they show their light undersides on one stretch of every circle, all together
  const bank = clamp((Math.sin((now / CONFIG.lap) * Math.PI * 4 + b.lag * 0.7) - 0.15) * 2.2, 0, 1);
  g.save();
  g.translate(b.x, b.y);
  const left = Math.cos(b.dir) < 0;
  g.scale(left ? -1 : 1, 1); g.rotate(left ? Math.PI - b.dir : b.dir);
  g.globalAlpha = 0.86 + near * 0.14;
  g.fillStyle = mix(top, under, bank * 0.9);
  // seen a little from the side: the far wing shows above the body and the near one below it, and both beat up and down
  const wing = side => {
    const y = -(flap * 0.92 + side * 0.44) * s, x = -(0.2 + (1 - Math.abs(flap)) * 0.16) * s;
    g.beginPath(); g.moveTo(s * 0.4, -side * s * 0.04);
    g.quadraticCurveTo(s * 0.34, y * 0.62, x, y * 1.12); // the front edge, out to the tip
    g.quadraticCurveTo(-s * 0.1, y * 0.5, -s * 0.34, 0); // and back in
    g.closePath(); g.fill();
  };
  wing(1);
  g.beginPath(); g.moveTo(s * 0.78, -s * 0.03); g.quadraticCurveTo(s * 0.5, -s * 0.24, s * 0.05, -s * 0.13); g.quadraticCurveTo(-s * 0.4, -s * 0.06, -s * 0.62, -s * 0.03);
  g.lineTo(-s * 1.0, -s * 0.13); g.lineTo(-s * 0.98, s * 0.13); g.lineTo(-s * 0.6, s * 0.05); g.quadraticCurveTo(0, s * 0.2, s * 0.5, s * 0.08); g.closePath(); g.fill(); // head, body, tail
  g.fillStyle = mix(top, under, Math.min(1, bank * 0.9 + 0.12));
  wing(-1);
  g.restore();
}
function frame(ms) {
  if (!on) return;
  const dt = clamp((ms - last) / 1000, 0.001, 0.05);
  last = ms; now += dt;
  g.clearRect(0, 0, W, H);
  for (const b of flock) bird(b, dt);
  requestAnimationFrame(frame);
}
let seen = false;
function run() {
  const want = seen && !document.hidden && !reduced.matches && !hero.classList.contains('is-past');
  if (want === on) return;
  on = want;
  if (on) { last = performance.now(); requestAnimationFrame(frame); } else g.clearRect(0, 0, W, H);
}
if (!reduced.matches) {
  size();
  now = CONFIG.lap * 0.56;
  new ResizeObserver(size).observe(c);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(hero);
  new MutationObserver(run).observe(hero, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', run);
  window.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
  window.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(() => { mouse.x = mouse.y = -999; }, 250); }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; });
}
