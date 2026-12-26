// Who We Are: as you scroll, the jobs light up one by one, and its photo shows. With a mouse, the one you point at.
const roles = [...document.querySelectorAll('.who-role')];
const shots = [...document.querySelectorAll('.who-shot')];
const list = document.querySelector('.who-list');
let on = 0, hover = -1, queued = false;

function show(i) {
  if (i === on) return;
  for (const set of [roles, shots]) { set[on].classList.remove('is-on'); set[i].classList.add('is-on'); }
  on = i;
}
function update() {
  queued = false;
  if (hover >= 0) return show(hover);
  const box = list.getBoundingClientRect();
  if (box.bottom < 0 || box.top > window.innerHeight) return;
  const photo = document.querySelector('.who-photo').getBoundingClientRect();
  if (window.innerWidth > 767) {
    // go through all the jobs while the photo is fully in view: from when it has just come in,
    // to when it reaches the end of the list
    const pin = 100;
    const from = Math.max(window.innerHeight - photo.height - 60, pin + 40), to = pin + photo.height - box.height;
    const t = (from - box.top) / (from - to);
    return show(Math.min(roles.length - 1, Math.max(0, Math.floor(t * roles.length))));
  }
  // phones: the job crossing the middle of the space under the photo
  const line = (photo.bottom + window.innerHeight) / 2;
  let best = 0, d = Infinity;
  roles.forEach((r, i) => { const b = r.getBoundingClientRect(), n = Math.abs((b.top + b.bottom) / 2 - line); if (n < d) { d = n; best = i; } });
  show(best);
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
window.addEventListener('scroll', () => { hover = -1; queue(); }, { passive: true });
if (window.matchMedia('(hover: hover)').matches) {
  // a real mouse move, not the page sliding under a resting cursor
  roles.forEach((r, i) => r.addEventListener('mousemove', () => { hover = i; queue(); }, { passive: true }));
  list.addEventListener('mouseleave', () => { hover = -1; queue(); });
}
update();
