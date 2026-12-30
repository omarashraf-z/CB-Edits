// Sideways swipes on phones: fn(1) for the next one, fn(-1) for the one before. Up and down stays scrolling.
export function onSwipe(el, fn) {
  let x = 0, y = 0, t = 0;
  el.addEventListener('touchstart', e => { t = e.touches.length === 1 ? e.timeStamp : 0; x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (!t || e.timeStamp - t > 900) return;
    const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.5) fn(dx < 0 ? 1 : -1);
  }, { passive: true });
}

// the photos of an opened campaign
const box = document.querySelector('.js-lightbox');
if (box) onSwipe(box, way => {
  const b = box.querySelector(way > 0 ? '.js-lightbox-next' : '.js-lightbox-prev');
  if (b.style.display !== 'none') b.click();
});
