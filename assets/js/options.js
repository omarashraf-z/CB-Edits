// Temporary: ?who=building|type|grid|bands picks a design for Who We Are
document.documentElement.dataset.who = new URLSearchParams(location.search).get('who') || 'building';
const strips = [...document.querySelectorAll('.bn-t')], words = [...document.querySelectorAll('.tp li')];
const move = () => {
  strips.forEach((t, i) => { const y = t.parentNode.getBoundingClientRect().top / innerHeight; t.style.transform = `translate3d(${(i % 2 ? -34 + y * 26 : -4 - y * 26).toFixed(2)}vw,0,0)`; });
  words.forEach(w => w.classList.toggle('is-on', w.getBoundingClientRect().top < innerHeight * 0.72));
};
addEventListener('scroll', () => requestAnimationFrame(move), { passive: true }); move();
