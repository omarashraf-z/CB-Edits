/**
 * Phones and tablets: the page scrolls the way the phone does it. (The smooth-scroll helper of the laptop version has
 * to look at every touch first, and the phone waits for it.) Same few functions, so the rest of the site can use either.
 */
import { smooth } from './scroll.js?v=f9bf70ce';

export class NativeScroll {
  isScrolling = false;
  constructor() {
    const mine = () => { this.isScrolling = false; }; // a finger always wins
    window.addEventListener('touchstart', mine, { passive: true });
    window.addEventListener('wheel', mine, { passive: true });
  }
  on() {}
  raf() {}
  start() {}
  stop() { this.isScrolling = false; } // what is open on top blocks the page itself (.is-scroll-blocked)
  scrollTo(to, { immediate, duration = 1, easing = smooth, onComplete } = {}) {
    const max = document.documentElement.scrollHeight - window.innerHeight, y = Math.min(max, Math.max(0, to)), from = window.scrollY;
    if (immediate || Math.abs(y - from) < 1) { this.isScrolling = false; window.scrollTo(0, y); onComplete?.(); return; }
    const t0 = performance.now(), run = this.run = {};
    this.isScrolling = true;
    const step = now => {
      if (!this.isScrolling || this.run !== run) return;
      const t = Math.min(1, Math.max(0, (now - t0) / 1000 / duration));
      window.scrollTo(0, from + (y - from) * easing(t));
      if (t < 1) requestAnimationFrame(step); else { this.isScrolling = false; onComplete?.(); }
    };
    requestAnimationFrame(step);
  }
}
