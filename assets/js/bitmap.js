/**
 * Phones: a drawing made of hundreds of shapes is painted into one picture, once. Moving a picture costs nothing;
 * the shapes would be painted again and again while you scroll.
 */

/** Paint SVG paths (in their CSS colours) into a canvas showing `box`, `scale` pixels per unit. */
export function paint(canvas, paths, box, scale, inside) {
  const w = Math.round(box.w * scale), h = Math.round(box.h * scale), ctx = canvas.getContext('2d'), looks = {};
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); }
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
  if (inside) ctx.clip(new Path2D(inside)); // cut to this shape
  for (const path of paths) {
    const d = path.getAttribute('d');
    if (!d) continue;
    let s = looks[path.getAttribute('class')];
    if (!s) {
      const c = getComputedStyle(path), a = parseFloat(c.opacity);
      s = looks[path.getAttribute('class')] = { fill: c.fill, rule: c.fillRule, stroke: c.stroke, width: parseFloat(c.strokeWidth), cap: c.strokeLinecap, fa: a * parseFloat(c.fillOpacity), sa: a * parseFloat(c.strokeOpacity) };
    }
    const p = new Path2D(d);
    if (s.fill !== 'none') { ctx.globalAlpha = s.fa; ctx.fillStyle = s.fill; ctx.fill(p, s.rule); }
    if (s.stroke !== 'none' && s.width) { ctx.globalAlpha = s.sa; ctx.strokeStyle = s.stroke; ctx.lineWidth = s.width; ctx.lineCap = s.cap; ctx.stroke(p); }
  }
  ctx.restore();
}

/** Paint it again (day to night and back), the old picture fading out over the new one. */
export function repaint(canvas, draw) {
  const old = canvas.cloneNode();
  canvas.after(old);
  old.getContext('2d').drawImage(canvas, 0, 0);
  draw();
  old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, easing: 'ease-in-out' }).onfinish = () => old.remove();
}

// Who We Are: the building
import { touch } from './scroll.js?v=ee54fb6e';
const faces = touch ? [...document.querySelectorAll('.bd-face')] : [];
for (const svg of faces) {
  const canvas = document.createElement('canvas'), { width: w, height: h } = svg.viewBox.baseVal, paths = [...svg.querySelectorAll('path:not([id])')];
  let done = 0;
  const draw = () => {
    const wide = svg.clientWidth;
    if (!wide) return;
    done = wide;
    paint(canvas, paths, { x: 0, y: 0, w, h }, Math.min((wide / w) * Math.min(window.devicePixelRatio || 1, 2.5), Math.sqrt(9e6 / (w * h)), 8000 / h));
  };
  const start = () => { if (!svg.clientWidth || Math.abs(svg.clientWidth - done) < 2) return; if (!canvas.parentNode) { canvas.className = svg.getAttribute('class'); svg.before(canvas); } draw(); svg.classList.add('is-painted'); }; // (Safari only shows what is drawn once the canvas is on the page)
  setTimeout(start, 250);
  window.addEventListener('resize', start, { passive: true });
  document.addEventListener('themechange', () => { if (done) repaint(canvas, draw); });
}
