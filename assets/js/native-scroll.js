/**
 * Phones and tablets: the page scrolls the way the phone does it. (The smooth-scroll helper of the laptop version has
 * to look at every touch first, and the phone waits for it.) Same few functions, so the rest of the site can use either.
 */
import { smooth } from './scroll.js?v=8330d981';

export class NativeScroll {
  isScrolling = false;
  constructor() {
    const mine = () => { this.isScrolling = false; this.free(false); }; // a finger always wins
    window.addEventListener('touchstart', mine, { passive: true });
    window.addEventListener('wheel', mine, { passive: true });
  }
  on() {}
  /** While the page moves by itself, the stop in front of the work (work.css) doesn't pull at it. */
  free(on) { document.documentElement.style.scrollSnapType = on ? 'none' : ''; }
  raf() {}
  start() {}
  stop() { this.isScrolling = false; } // what is open on top blocks the page itself (.is-scroll-blocked)
  scrollTo(to, { immediate, duration = 1, easing = smooth, onComplete } = {}) {
    const max = document.documentElement.scrollHeight - window.innerHeight, y = Math.min(max, Math.max(0, to)), from = window.scrollY;
    if (immediate || Math.abs(y - from) < 1) { this.isScrolling = false; window.scrollTo(0, y); onComplete?.(); return; }
    const t0 = performance.now(), run = this.run = {};
    this.isScrolling = true; this.free(true);
    const step = now => {
      if (!this.isScrolling || this.run !== run) return;
      const t = Math.min(1, Math.max(0, (now - t0) / 1000 / duration));
      window.scrollTo(0, from + (y - from) * easing(t));
      if (t < 1) requestAnimationFrame(step); else { this.isScrolling = false; this.free(false); onComplete?.(); }
    };
    requestAnimationFrame(step);
  }
}
