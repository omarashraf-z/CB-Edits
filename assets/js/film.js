/**
 * The film on top of an opened campaign's photos: it plays by itself once you see it, without sound, with its own controls: play and pause,
 * sound with a volume line, full screen, and a line to jump along. The look is in assets/css/campaign.css.
 */
import { reduced } from './scroll.js?v=49a2de00';

const ICONS = {
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
  pause: '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/>',
  muted: '<path d="M4 9.2v5.6h3.6L13 19.5v-15L7.6 9.2z" fill="currentColor"/><path d="M16.2 9.3l5.4 5.4M21.6 9.3l-5.4 5.4"/>',
  sound: '<path d="M4 9.2v5.6h3.6L13 19.5v-15L7.6 9.2z" fill="currentColor"/><path d="M16.3 8.8a4.5 4.5 0 0 1 0 6.4M18.8 6.2a8.200 8.200 0 0 1 0 11.6"/>',
  low: '<path d="M4 9.2v5.6h3.6L13 19.5v-15L7.6 9.2z" fill="currentColor"/><path d="M16.3 8.8a4.5 4.5 0 0 1 0 6.4"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  small: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">${ICONS[n]}</svg>`;
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mouse = window.matchMedia('(hover:hover)').matches;
const IDLE = 2400; // ms until the controls step back

/** One film. `reel` decides whose turn it is (makeReel, below). */
function makeFilm({ src, small, poster, ratio }, label, reel) {
  const el = document.createElement('div');
  el.className = 'cg-film is-quiet';
  el.style.aspectRatio = ratio;
  el.innerHTML = `<video playsinline muted preload="none"></video>
    <button type="button" class="cg-film-big" tabindex="-1" aria-hidden="true">${icon('play')}</button>
    <div class="cg-film-bar"><button type="button" class="js-play"></button><input type="range" min="0" max="1000" value="0" step="1" aria-label="Where you are in the film"><span class="label"></span><span class="cg-vol"><span class="cg-vol-line"><input type="range" min="0" max="100" value="0" step="1" aria-label="Volume" aria-orientation="vertical"></span><button type="button" class="js-sound"></button></span><button type="button" class="js-full"></button></div>`;
  const $ = s => el.querySelector(s), video = $('video'), play = $('.js-play'), sound = $('.js-sound'), full = $('.js-full'), line = $('.cg-film-bar>input'), volume = $('.cg-vol input'), time = $('.label');
  video.setAttribute('aria-label', label);
  video.poster = poster;
  video.muted = true; // (the attribute alone doesn't count for a video made by a script)
  let held = false, wanted = false, idle = 0, off = false, view = 0, dragging = false, turning = false;

  const set = (b, i, label) => { if (b.dataset.i === i) return; b.dataset.i = i; b.innerHTML = icon(i); b.setAttribute('aria-label', label); b.title = label; };
  const isFull = () => (document.fullscreenElement || document.webkitFullscreenElement) === el;
  function draw() {
    set(play, video.paused ? 'play' : 'pause', video.paused ? 'Play' : 'Pause');
    const loud = video.muted ? 0 : video.volume;
    if (!turning) volume.value = loud * 100;
    volume.style.setProperty('--at', `${volume.value}%`);
    set(sound, !loud ? 'muted' : loud < 0.5 ? 'low' : 'sound', !loud ? 'Turn the sound on' : 'Turn the sound off');
    set(full, isFull() ? 'small' : 'full', isFull() ? 'Leave full screen' : 'Full screen');
    el.classList.toggle('is-paused', video.paused);
  }
  function tick() {
    const d = video.duration || 0;
    if (!dragging) line.value = d ? (video.currentTime / d) * 1000 : 0;
    line.style.setProperty('--at', `${line.value / 10}%`);
    line.setAttribute('aria-valuetext', d ? `${clock(video.currentTime)} of ${clock(d)}` : '');
    time.textContent = d ? `${clock(video.currentTime)} / ${clock(d)}` : '';
  }
  const go = () => { wanted = true; if (held || off) return; reel.turn(me); if (!video.src) video.src = pick(); video.play().catch(() => { if (video.paused) wanted = false; draw(); }); };
  const halt = () => { reel.quiet(); video.pause(); };
  const toggle = () => (video.paused ? go() : halt());
  /** Small screens and slow lines get the lighter file. */
  const pick = () => (small && (Math.min(window.screen.width, window.screen.height) < 700 || navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType || '')) ? small : src);

  /** The controls show while you move over the film; they go when you sit back or leave it. */
  function wake() { el.classList.remove('is-quiet'); clearTimeout(idle); idle = setTimeout(() => { if (!dragging && !turning && !video.paused && !el.querySelector('.cg-film-bar :focus-visible,.cg-vol:hover')) el.classList.add('is-quiet'); }, IDLE); }
  el.addEventListener('pointermove', wake);
  el.addEventListener('focusin', wake);
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !dragging && !turning) { clearTimeout(idle); el.classList.add('is-quiet'); } });

  // a click on the picture plays and pauses; on a phone the first tap only brings the controls
  let quietBefore = false;
  el.addEventListener('pointerdown', () => { quietBefore = el.classList.contains('is-quiet') && !video.paused; wake(); }, true);
  let touched = false;
  video.addEventListener('pointerup', e => { touched = e.pointerType !== 'mouse'; });
  video.addEventListener('click', () => { if (!(touched && quietBefore)) toggle(); });
  $('.cg-film-big').addEventListener('click', toggle);
  play.addEventListener('click', toggle);
  sound.addEventListener('click', () => { const on = video.muted || !video.volume; if (on && !video.volume) video.volume = 1; video.muted = !on; if (on && video.paused) go(); });
  volume.addEventListener('pointerdown', () => { turning = true; });
  volume.addEventListener('input', () => { video.volume = volume.value / 100; video.muted = !video.volume; draw(); wake(); });
  for (const e of ['pointerup', 'pointercancel', 'change']) volume.addEventListener(e, () => { turning = false; wake(); if (!el.matches(':hover')) el.classList.add('is-quiet'); });
  full.addEventListener('click', () => {
    if (isFull()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const ask = el.requestFullscreen || el.webkitRequestFullscreen;
    if (ask) Promise.resolve(ask.call(el)).catch(() => {}); else video.webkitEnterFullscreen?.(); // iPhones only do the video itself
  });
  line.addEventListener('pointerdown', () => { dragging = true; });
  line.addEventListener('input', () => { if (video.duration) video.currentTime = (line.value / 1000) * video.duration; tick(); wake(); });
  for (const e of ['pointerup', 'pointercancel', 'change']) line.addEventListener(e, () => { dragging = false; });
  el.addEventListener('keydown', e => {
    if (e.target === line) { if (e.key.startsWith('Arrow') && video.duration) { e.preventDefault(); video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 3 : -3))); } return; }
  });

  for (const e of ['play', 'pause', 'volumechange']) video.addEventListener(e, () => { video.loop = video.muted && reel.alone(); draw(); }); // without sound it goes round, or on to the next one; with sound it plays once
  video.addEventListener('ended', () => { if (video.muted) reel.next(me); else wanted = false; });
  for (const e of ['timeupdate', 'loadedmetadata', 'seeked']) video.addEventListener(e, tick);
  const changed = () => { draw(); wake(); };
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  // how much of it you see, in pixels; out of sight it waits
  const seen = new IntersectionObserver(es => { const e = es.at(-1); view = e.isIntersecting && e.intersectionRatio >= 0.12 ? e.intersectionRect.width * e.intersectionRect.height : 0; if (!off) reel.look(); }, { threshold: [0, 0.12, 0.3, 0.5, 0.7, 0.9, 1] });
  draw(); tick();

  const me = {
    el, full: isFull, go: () => { go(); if (!mouse) wake(); },
    wants: () => wanted, want(on) { wanted = on; }, view: () => view,
    plays: () => !video.paused, loud: () => !video.paused && !video.muted && video.volume > 0, wait() { video.pause(); }, rewind() { video.currentTime = 0; },
    start() { wanted = !reduced.matches; seen.observe(el); if (!mouse) wake(); }, // it begins when you see it: on phones it is below the words
    hold(on) { held = on; if (on) video.pause(); },
    stop() {
      off = true; wanted = false; clearTimeout(idle); seen.disconnect();
      document.removeEventListener('fullscreenchange', changed); document.removeEventListener('webkitfullscreenchange', changed);
      video.pause(); video.removeAttribute('src'); video.load();
    },
  };
  return me;
}

/**
 * All films of a campaign. One plays at a time: the one you see most of, or the one you chose. Without sound, the next one
 * in sight follows when it ends; the one you are listening to goes on even when you scroll away from it.
 * @returns {{films, start, hold, resume, stop, full}} hold and resume: while something else is in front of them
 */
export function makeReel(list, name) {
  let now = null, held = false, due = 0;
  const reel = {
    alone: () => films.length < 2,
    turn(f) { now = f; for (const o of films) if (o !== f && o.plays()) o.wait(); },
    quiet() { for (const o of films) o.want(false); }, // you pressed pause: nothing else starts by itself
    next(f) { const sight = films.filter(o => o.view() && o.wants()), n = sight[(sight.indexOf(f) + 1) % sight.length]; if (n) { n.rewind(); n.go(); } },
    look() { clearTimeout(due); due = setTimeout(reel.choose, 0); }, // (all of them report first)
    choose() {
      if (held || films.some(o => o.full() || o.loud())) return;
      const best = films.reduce((a, o) => (o.wants() && o.view() > (a ? a.view() * 1.01 : 0) ? o : a), null);
      const keep = now?.wants() && now.view() && best && best.view() < now.view() * 2 ? now : best;
      for (const o of films) if (o !== keep && o.plays()) o.wait();
      if (keep && !keep.plays()) keep.go();
    },
  };
  const films = list.map((f, i) => makeFilm(f, `${name}: ${list.length > 1 ? `film ${i + 1} of ${list.length}` : 'the film'}`, reel));
  return {
    films, full: () => films.some(f => f.full()),
    start() { for (const f of films) f.start(); },
    hold() { held = true; for (const f of films) f.hold(true); },
    resume() { held = false; for (const f of films) f.hold(false); reel.look(); },
    stop() { clearTimeout(due); for (const f of films) f.stop(); },
  };
}
