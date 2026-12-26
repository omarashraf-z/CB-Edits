// Day / night. Day is the default; the visitor's choice is remembered on their device.
// The theme lives on <html data-theme="day|night">; colours switch in assets/css/city.css.
const KEY = 'cityboys-theme';
const root = document.documentElement;
export const isNight = () => root.dataset.theme === 'night';
export function setNight(on) {
  root.dataset.theme = on ? 'night' : 'day';
  try { localStorage.setItem(KEY, root.dataset.theme); } catch { /* private mode: just don't remember */ }
  document.dispatchEvent(new CustomEvent('themechange', { detail: { night: on } }));
}
