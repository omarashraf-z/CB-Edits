/**
 * A campaign's photo carries its shape in its name, and then it also has a lighter copy beside it:
 *   …-1333x2000.webp   and   …-1333x2000-s.webp (its shortest side is LIGHT pixels)
 * So its place on the page is there before the photo is, and a phone doesn't have to carry more than it can show. The
 * admin page makes both. A photo with any other name works too: it only comes a little later.
 */
export const LIGHT = 900;
/** @returns {[number, number] | null} width and height */
export const shape = src => { const m = /-(\d+)x(\d+)\.\w+$/.exec(src); return m && [+m[1], +m[2]]; };
export const light = src => (shape(src) ? src.replace(/(\.\w+)$/, '-s$1') : src);
/** The file for a photo that fills a box of w × h (CSS pixels): the lighter one if that is sharp enough there. */
export function fitting(src, w, h) {
  const s = shape(src);
  if (!s) return src;
  const need = Math.max(w / s[0], h / s[1]) * Math.min(3, window.devicePixelRatio || 1); // the share of its own size it is shown at
  return Math.min(1, LIGHT / Math.min(...s)) >= need * 0.8 ? light(src) : src;
}
