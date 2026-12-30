/**
 * Gigs section: the round studio behind the window, a real 3D room made in Blender (tools/room/room.py).
 *
 * The scroll works as it always did: you come in through the facade's window to the middle of the room,
 * turn a full circle past ten framed gigs, and walk back out.
 *   Walking in: 14 pictures taken along the way, each with how far away everything in it is. Between two of
 *   them, every pixel is found in both and blended, so near things really move past far ones.
 *   Turning: one picture of the whole room from the middle, plus sharp slices of the part you're looking at.
 *   The gigs are live on top: real photos in frames. The one in front of you comes forward, lights up,
 *   shows its name and opens its project when clicked.
 *
 * Files in assets/images/room/, for day and night (it follows the switch in the header):
 *   day-room-2k.webp, -4k.webp   the whole room         day-s0..7.webp    its sharp slices, 45 degrees each
 *   day-w00..13.webp             the walk in            w00..13.webp      distances for the walk (day and night)
 * On a device without WebGL 2 the old drawn room (gigs-room-drawn.js) takes over.
 *
 * Units are metres; the middle of the room is x = 0, z = 0 and "north" (ahead as you enter) is -z.
 */
import { isNight } from './theme.js?v=78b18c1b';
import { Glide, exitLength, steadyHeight, touch } from './scroll.js?v=78b18c1b';
import { g as gsap } from './gsap.js?v=78b18c1b';

const CONFIG = {
  radius: 4.6,
  slots: 12,                                    // slices of the wall
  printSlots: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], // which slices hold the gigs, in order
  hung: { slot: 6, out: 0.4, height: 1.22, up: 3.6 }, // this one hangs on two wires in front of the big window: how far from the glass (metres), its size, and where the wires end
  eye: 1.5, start: 4.25, pitch: -0.04,          // the camera, the same as in the renders
  walk: { steps: 14, tan: [0.845, 0.655] },     // WALK_N and WALK_TAN in room.py
  room: { lat: [-42, 42] },
  still: 140,              // phones: walking is drawn with fewer pixels; this long (ms) after it stops, once more with all of them
  walkPixels: 1.2,         // phones: pixels per point while walking
  slices: { n: 8, width: 1568, pad: 16, lat: [-37, 33] }, // SLICE_W + 32 and SLICE_LAT in room.py
  maxDepth: 12.75,         // the largest distance in the depth pictures (red = coarse, green = fine)
  print: { height: 1.5, maxWidth: 1.24, y: 2.13, focusY: 1.7, forward: 0.95, forwardMobile: 1.35 },
  turnFrom: 0.21,          // share of the section's scroll before the camera starts turning…
  turnTo: 0.71,            // …and when it has turned a full circle
  dwell: touch ? 0.5 : 0.72,             // 0 = turn evenly, towards 1 = pause longer at each slice
  smooth: touch ? 0.2 : 0.12,            // camera smoothing per frame (60 fps)
  maxPixels: 5.2e6,        // the most pixels to draw per frame
  slow: 22,                // a frame longer than this (ms) counts as slow: after a few, movement is drawn a bit smaller
  images: 'assets/images/room/',
};
const TAU = Math.PI * 2, SLOT = TAU / CONFIG.slots, RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pad2 = n => String(n).padStart(2, '0');
const NARROW = window.matchMedia('(max-width:767px)'); // phones: every name has its own paper label (city.css)
const SP = Math.sin(CONFIG.pitch), CP = Math.cos(CONFIG.pitch);

// phones: one piece of work at a time, with room for the scrolling in between
let moved = -1e4, line = Promise.resolve();
window.addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });
const scrolling = () => performance.now() - moved < 160;
const breather = () => (line = line.then(() => new Promise(res => setTimeout(res, scrolling() ? 110 : 16))));

// …and the unpacking itself happens beside the page (unpack.js), where the phone can do that
const helper = (() => {
  if (!touch || !window.Worker || !window.OffscreenCanvas) return null;
  try {
    const worker = new Worker(new URL('./unpack.js?v=78b18c1b', import.meta.url)), waiting = new Map();
    let n = 0;
    const finish = (id, data) => { waiting.get(id)?.(data); waiting.delete(id); };
    worker.onmessage = ({ data }) => finish(data.id, data.ready ? data : null);
    worker.onerror = () => { for (const id of [...waiting.keys()]) finish(id, null); };
    return { ask: (src, depth, width) => new Promise(res => { waiting.set(++n, res); worker.postMessage({ id: n, src: new URL(src, document.baseURI).href, depth, width }); }) };
  } catch (e) { return null; }
})();

// ── shaders ──
const SCREEN_VS = `#version 300 es
in vec2 uv; out vec2 p; void main() { p = uv * 2. - 1.; gl_Position = vec4(p, 0., 1.); }`;
const SHADE = `
uniform float shade; uniform vec2 screen;
vec3 finish(vec3 c) { vec2 q = gl_FragCoord.xy / screen - .5; q.x *= screen.x / screen.y; float r = length(q) / length(vec2(screen.x / screen.y, 1.) * .5); return c * (1. - shade * smoothstep(.45, 1.05, r)); }`;
// turning: a picture of the room (or a slice of it) from the middle
const TURN_FS = `#version 300 es
precision highp float;
uniform sampler2D map; uniform vec3 right, up, fwd; uniform vec2 lens; uniform float mid; uniform vec4 part; // from and to: around, and up
uniform float alpha; in vec2 p; out vec4 color;${SHADE}
void main() {
  vec3 r = normalize(fwd + right * p.x / lens.x + up * (p.y - mid) / lens.y);
  float lon = atan(r.x, -r.z), mid = (part.x + part.y) * .5; lon = mid + mod(lon - mid + 3.14159265, 6.2831853) - 3.14159265;
  vec2 uv = vec2((lon - part.x) / (part.y - part.x), 1. - (asin(r.y) - part.z) / (part.w - part.z));
  if (part.y - part.x < 6. && (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.)) discard;
  // the picture that goes all the way round has an edge behind you: say how much to shrink it there, rather than have it guessed
  if (part.y - part.x > 6.) { color = vec4(finish(textureLod(map, uv, max(0., log2(float(textureSize(map, 0).x) * 2. / (6.2831853 * lens.x * screen.x)) - .4)).rgb), 1.) * alpha; return; }
  color = vec4(finish(textureGrad(map, uv, dFdx(uv) * .75, dFdy(uv) * .75).rgb), 1.) * alpha;
}`;
// walking: every pixel looks for the spot it can see in the two pictures you are standing between
const WALK_FS = `#version 300 es
precision highp float;
uniform sampler2D mapA, mapB, depthA, depthB; uniform vec3 eye, right, up, fwd; uniform vec2 lens, wide; uniform float mid; uniform vec3 at; // z of A, z of B, how much B
uniform float alpha; in vec2 p; out vec4 color;${SHADE}
vec2 place(vec3 q) { float z = dot(q, fwd); return vec2(q.x, -dot(q, up)) / (z * wide) * .5 + .5; }
vec4 find(sampler2D depth, float z, vec3 ray) { // place in the picture, how far off the match is, distance
  vec3 o = vec3(0., 0., z - eye.z); vec2 uv = place(ray); float t = textureLod(depth, uv, 0.).r, off = 0.;
  for (int i = 0; i < 7; i++) {
    vec3 q = ray * t - o; uv = place(q); float d = textureLod(depth, uv, 0.).r; off = d - length(q);
    t = max(.2, mix(t, dot(o + normalize(q) * d, ray), i < 4 ? 1. : .5));
  }
  return vec4(uv, abs(off) / t, t);
}
void main() {
  vec3 ray = normalize(fwd + right * p.x / lens.x + up * (p.y - mid) / lens.y);
  vec4 a = find(depthA, at.x, ray), b = find(depthB, at.y, ray);
  float okA = 1. - smoothstep(.015, .06, a.z), okB = 1. - smoothstep(.015, .06, b.z);
  float nearA = okA * smoothstep(.03, .1, 1. - a.w / b.w), nearB = okB * smoothstep(.03, .1, 1. - b.w / a.w);
  float wa = ((1. - at.z) * okA + .002) * (1. - nearB) + nearA, wb = (at.z * okB + .002) * (1. - nearA) + nearB;
  color = vec4(finish((texture(mapA, a.xy).rgb * wa + texture(mapB, b.xy).rgb * wb) / (wa + wb)), 1.) * alpha;
}`;
const QUAD_VS = `#version 300 es
in vec2 uv; uniform vec3 a, b, c; uniform mat4 view; uniform vec4 lens; uniform float mid; out vec2 v;
void main() { v = uv; vec4 q = view * vec4(a + b * uv.x + c * uv.y, 1.); gl_Position = vec4(q.x * lens.x, q.y * lens.y + mid * q.z, q.z * lens.z + lens.w, q.z); }`;
// a framed photo: soft shadow on the wall, black frame, white mount, photo; its edges are smoothed here
const WIRE_FS = `#version 300 es
precision highp float; uniform float alpha; in vec2 v; out vec4 color;
void main() { float a = alpha * smoothstep(0., .4, v.x) * smoothstep(1., .6, v.x); color = vec4(vec3(.05) * a, a); }`;
const PRINT_FS = `#version 300 es
precision highp float; uniform sampler2D map; uniform vec2 size; uniform float lit, ready, shadow, frame, mount, base; in vec2 v; out vec4 color;${SHADE}
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
void main() {
  vec2 p = (v - .5) * (size + .7), inner = size - 2. * (frame + mount), t = p / inner + .5;
  vec3 photo = texture(map, vec2(t.x, 1. - t.y), -.6).rgb; // looked up for every pixel, so its size on screen is always known
  float o = box(p, size * .5), px = fwidth(o);
  if (shadow > 0.) { float d = box(p + vec2(0., .05 + lit * .06), size * .5 - .02); color = vec4(0., 0., 0., shadow * (1. - smoothstep(-.02, .1 + lit * .22, d))); return; }
  float i = -o, m = smoothstep(-px, px, i - frame), f = smoothstep(-px, px, i - frame - mount);
  vec3 wood = (vec3(.035, .032, .03) + .05 * smoothstep(.75, 1., 1. - abs(i / frame - .18) * 5.)) * (.7 + .6 * lit);
  vec3 card = vec3(.86, .83, .78) * mix(.62, 1., smoothstep(0., .012, i - frame)) * mix(base, 1., lit);
  vec3 col = mix(vec3(.2), photo, ready) * mix(.7, 1., smoothstep(0., .008, i - frame - mount)) * mix(base, 1., lit);
  col = mix(wood, mix(card, col, f), m) + vec3(1., .9, .75) * .05 * lit * smoothstep(.2, 1., v.y);
  color = vec4(finish(col), 1.) * clamp(.5 - o / px, 0., 1.);
}`;

class GigsRoom {
  constructor(section, canvas, gl) {
    Object.assign(this, { el: section, canvas, gl });
    this.scene = section.querySelector('.js-scene');
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    // the name under the gig in front of you is ordinary text over the room
    this.cap = document.createElement('div');
    this.cap.className = 'gig-cap';
    this.cap.innerHTML = '<span class="label"></span><strong></strong><span class="label">View project \u2197\uFE0E</span>';
    canvas.after(this.cap);

    const works = [...section.querySelectorAll('.js-work')];
    this.prints = CONFIG.printSlots.map((k, i) => {
      const a = k * SLOT, pr = { angle: a, work: works[i], focus: 0, w: 1.08, h: CONFIG.print.height, ready: 0 };
      try { const d = JSON.parse(works[i].dataset.project); pr.src = d.src; pr.caption = d.caption; } catch (e) { /* no project data */ }
      pr.normal = [-Math.sin(a), 0, Math.cos(a)];
      pr.right = [Math.cos(a), 0, Math.sin(a)];
      pr.hung = k === CONFIG.hung.slot;
      const r = CONFIG.radius - 0.12 - (pr.hung ? CONFIG.hung.out : 0);
      pr.wall = [Math.sin(a) * r, CONFIG.print.y, -Math.cos(a) * r];
      if (pr.hung) pr.less = CONFIG.hung.out; // it has less far to come towards you
      return pr;
    }).filter(pr => pr.work);

    this.cam = { z: CONFIG.start, yaw: 0, set: false };
    this.state = 0;
    this.hit = null;
    this.night = isNight() ? 1 : 0; // 0 = day … 1 = night, in between while it fades
    this.frame = this.frame.bind(this);
    this.setup();
    this.resize();
    document.addEventListener('themechange', () => this.change());
    new ResizeObserver(() => this.resize()).observe(canvas);
    // phones: start as soon as you touch the page, so there is time to unpack one picture at a time
    if (touch) { const go = () => this.load(); window.addEventListener('touchstart', go, { passive: true, once: true }); window.addEventListener('load', () => setTimeout(go, window.scrollY > window.innerHeight ? 0 : 1200), { once: true }); }
    // start fetching the room a couple of screens before it is reached
    new IntersectionObserver(([e]) => { this.near = e.isIntersecting; if (this.near) { if (!touch) this.load(); this.pump(); } else this.dropAll(); }, { rootMargin: touch ? '3000% 0px' : '250% 0px' }).observe(section);
    // the window's opening on the page (work.js), to draw only what shows through it
    this.mask = section.querySelector('.js-mask');
    section.addEventListener('maskupdate', e => { this.hole = e.detail; this.dirty = true; });
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.dirty = true; this.play(); }).observe(section);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.low = null; this.setup(); this.loading = false; if (this.near) this.load(); });
    section.addEventListener('click', e => this.onClick(e));
    this.sideways(section);
    section.addEventListener('pointermove', e => { this.el.style.cursor = this.hitTest(e) ? 'pointer' : this.state > 0.95 ? (this.hand ? 'grabbing' : 'grab') : ''; }, { passive: true });
  }

  // ── WebGL ──
  setup() {
    const { gl } = this;
    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
      gl.bindAttribLocation(p, 0, 'uv');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    this.turnProg = program(SCREEN_VS, TURN_FS);
    this.walkProg = program(SCREEN_VS, WALK_FS);
    this.printProg = program(QUAD_VS, PRINT_FS);
    this.wireProg = program(QUAD_VS, WIRE_FS);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    this.sets = {};
    this.depths = [];
  }

  /**
   * A picture for the graphics card. It is unpacked away from the page's own work, and handed over by warm(), one per
   * frame and before it is needed: doing that in the middle of the walk is what made it stutter.
   * @param how {mip, round, depth}: shrinks smoothly / goes all the way round / holds distances, not colours
   */
  picture(src, how = {}) {
    const pic = { src, how };
    pic.done = this.need(pic);
    return pic;
  }

  /** Unpack a picture (again, if its texture was dropped). */
  need(pic) {
    if (pic.tex || pic.ready) return Promise.resolve(pic);
    return pic.busy ||= (async () => {
      if (helper) {
        const done = await helper.ask(pic.src, pic.how.depth ? CONFIG.maxDepth : 0, this.light && pic.how.light);
        if (done) { pic.w = done.w; pic.h = done.h; pic.ready = done.ready; pic.busy = null; this.pump(); return pic; }
      }
      if (touch) await breather();
      try {
        let img;
        try {
          const blob = await (await fetch(pic.src)).blob(), opt = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
          img = await createImageBitmap(blob, opt);
          const w = this.light && pic.how.light;
          if (w && img.width > w) { const small = await createImageBitmap(img, { ...opt, resizeWidth: w, resizeHeight: Math.round((img.height * w) / img.width), resizeQuality: 'high' }); img.close(); img = small; }
        } catch (e) { img = new Image(); img.src = pic.src; await img.decode(); }
        pic.w = img.naturalWidth || img.width; pic.h = img.naturalHeight || img.height;
        if (pic.how.depth) { await new Promise(res => (window.requestIdleCallback ? requestIdleCallback(res, { timeout: 400 }) : setTimeout(res, 40))); pic.ready = this.distances(img, pic.w, pic.h); img.close?.(); } else pic.ready = img;
        this.pump();
        return pic;
      } catch (e) { return null; } finally { pic.busy = null; }
    })();
  }

  upload(pic) {
    if (!pic || pic.tex || !pic.ready || this.lost) return pic?.tex;
    const { gl } = this, { how, w, h } = pic;
    pic.tex = gl.createTexture(); pic.born = performance.now();
    gl.bindTexture(gl.TEXTURE_2D, pic.tex);
    if (how.depth) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, pic.ready);
    else if (pic.ready instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pic.ready);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic.ready);
    if (how.mip) gl.generateMipmap(gl.TEXTURE_2D);
    const aniso = how.mip && gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, how.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, how.round ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    pic.ready.close?.(); pic.ready = null;
    this.dirty = true;
    return pic.tex;
  }
  drop(pic) { if (pic?.tex) { this.gl.deleteTexture(pic.tex); pic.tex = null; } }
  dropSet(set) { if (set) [set.room, set.big, ...set.walk, ...Object.values(set.slices)].forEach(p => this.drop(p)); }
  /** Far from the section nothing stays on the graphics card. */
  dropAll() { if (this.loading) { Object.values(this.sets).forEach(set => this.dropSet(set)); this.depths.forEach(p => this.drop(p)); this.prints.forEach(pr => this.drop(pr.map)); } }

  /** Where you are on the walk in, counted in steps. */
  at() { return clamp((1 - this.cam.z / CONFIG.start) * (CONFIG.walk.steps - 1), 0, CONFIG.walk.steps - 1); }

  /** What should be on the graphics card now, the most urgent first. */
  wanted() {
    const at = this.at(), list = [];
    for (const [name, on] of [['day', this.night < 1 || !isNight()], ['night', this.night > 0 || isNight()]]) {
      const set = on && this.sets[name];
      if (!set) continue;
      list.push(set.big?.ready || set.big?.tex ? set.big : set.room);
      const steps = set.walk.map((pic, k) => [Math.abs(k - at), pic, this.depths[k]]).sort((a, b) => a[0] - b[0]);
      for (const [, pic, depth] of steps) list.push(pic, depth);
      list.push(...this.slicesNear(set, name));
    }
    for (const pr of this.prints) if (pr.map) list.push(pr.map);
    return list;
  }

  /** The sharp slices around where you look; the ones behind you are dropped. */
  slicesNear(set, name) {
    if (this.f * this.dpr < 720) return []; // small screens can't show more than the whole picture has
    const S = CONFIG.slices, half = Math.atan(this.W / 2 / this.f) / RAD, step = 360 / S.n, near = [];
    for (let k = 0; k < S.n; k++) {
      const mid = -180 + (k + 0.5) * step, off = Math.abs(wrap(mid * RAD - this.cam.yaw)) / RAD - step / 2;
      // phones have smaller ones, all of them ready before you come in, so nothing has to be handed over while you turn
      if (touch || off < half + 40) near.push([off, set.slices[k] ||= this.picture(`${CONFIG.images}${touch ? 'sm/' : ''}${name}-s${k}.webp`, { mip: true })]);
      else if (off > half + 75) this.drop(set.slices[k]);
    }
    return near.sort((a, b) => a[0] - b[0]).map(n => n[1]);
  }

  /** Hand one picture over. Returns whether there may be more. */
  warm() {
    if (!this.loading || !this.near || this.lost) return false;
    const now = performance.now();
    if (touch && this.visible && now - (this.warmed || 0) < (this.settled ? 700 : scrolling() ? 90 : 0)) return true;
    this.warmed = now;
    let next = null;
    this.settled = false;
    for (const pic of this.wanted()) { if (pic.tex) continue; if (pic.ready) { next = pic; break; } this.need(pic); }
    if (!next) { this.settled = this.wanted().every(pic => pic.tex); return false; }
    this.upload(next);
    for (const set of Object.values(this.sets)) if (set.big?.tex && set.room !== set.big) { this.drop(set.room); set.room = set.big; }
    return true;
  }
  /** While the room isn't on screen yet, warm up in the pauses. */
  pump() {
    if (this.pumping || this.visible) return;
    this.pumping = setTimeout(() => { this.pumping = 0; if (!this.visible && this.warm()) this.pump(); }, touch && scrolling() ? 110 : 24);
  }

  /** The depth pictures back to metres, as 16-bit numbers. */
  distances(img, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const px = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer), d = new Uint16Array(w * h), num = new Float32Array(1), bits = new Uint32Array(num.buffer);
    for (let i = 0; i < d.length; i++) {
      num[0] = (((px[i] & 255) + ((px[i] >> 8) & 255) / 255) / 255) * CONFIG.maxDepth;
      d[i] = num[0] > 0.001 ? (bits[0] - 0x38000000) >> 13 : 0;
    }
    return d;
  }

  load() {
    if (this.loading) return;
    this.loading = true;
    // phones and small computers get smaller pictures for the walk and the prints
    this.light = window.innerWidth <= 767 || (navigator.deviceMemory || 8) <= 4;
    this.loadSet(isNight() ? 'night' : 'day');
    for (const pr of this.prints) {
      if (!pr.src) continue;
      pr.map = this.picture(pr.src, { mip: true, light: touch ? 640 : 900 });
      pr.map.done.then(pic => {
        if (!pic) return;
        const aspect = pic.w / pic.h;
        pr.h = pr.hung ? CONFIG.hung.height : CONFIG.print.height; pr.w = pr.h * aspect;
        if (pr.w > CONFIG.print.maxWidth) { pr.w = CONFIG.print.maxWidth; pr.h = pr.w / aspect; }
        this.dirty = true;
      });
    }
  }

  /** The pictures for day or night: a small one of the whole room first, the walk in, then the better one. */
  loadSet(name) {
    if (this.sets[name]) return this.sets[name];
    const url = `${CONFIG.images}${name}-`, set = this.sets[name] = { slices: {} }, whole = { mip: true, round: true };
    set.room = this.picture(`${url}room-2k.webp`, whole);
    // step by step from the window, each with its distances: the first two are enough to see the room from outside
    const from = `${CONFIG.images}${this.light ? 'sm/' : ''}`;
    set.walk = [];
    for (let i = 0; i < CONFIG.walk.steps; i++) {
      set.walk[i] = this.picture(`${from}${name}-w${pad2(i)}.webp`);
      this.depths[i] ||= this.picture(`${from}w${pad2(i)}.webp`, { depth: true });
    }
    set.room.done.then(() => { set.big = this.picture(`${url}room-4k.webp`, whole); });
    return set;
  }

  /** Day to night and back: get the other set, then cross-fade with the rest of the page. */
  change() {
    if (!this.loading) { this.night = isNight() ? 1 : 0; return; }
    const to = isNight() ? 1 : 0, set = this.loadSet(to ? 'night' : 'day'), i = Math.floor(this.at());
    // what you're looking at right now has to be there before it fades in
    const now = [set.big || set.room, ...(this.cam.z > 0 ? [set.walk[i], set.walk[Math.min(i + 1, set.walk.length - 1)]] : [])];
    Promise.all(now.map(pic => this.need(pic))).then(() => {
      now.forEach(pic => this.upload(pic));
      const from = this.night, t0 = performance.now(), ms = this.reduced.matches ? 1 : 900;
      const step = time => {
        if ((isNight() ? 1 : 0) !== to) return;
        const t = clamp((time - t0) / ms, 0, 1);
        this.night = lerp(from, to, smooth(t)); this.dirty = true;
        if (t < 1) requestAnimationFrame(step);
        else this.dropSet(this.sets[to ? 'day' : 'night']); // its textures aren't needed any more
      };
      requestAnimationFrame(step);
    });
  }

  resize() {
    // iPhones: the canvas goes on below the screen, behind the address bar (deep); the view stays centred on the screen (H)
    const W = this.canvas.clientWidth, H = this.canvas.parentNode.clientHeight, deep = this.canvas.clientHeight;
    if (!W || !H) return;
    this.W = W; this.H = H; this.deep = deep; this.mobile = W <= 767;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(CONFIG.maxPixels / (W * H)));
    this.sharpness(1);
    this.f = Math.max(W * 0.6, H * 0.78); // focal length: ~80 degrees wide on desktop
    this.placeArrows();
    this.dirty = true;
    this.draw();
  }

  /** The size it is drawn at: 1 = every pixel. */
  sharpness(q) {
    const w = Math.round(this.W * this.dpr * q), h = Math.round(this.deep * this.dpr * q);
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w; this.canvas.height = h; this.dirty = true;
  }

  // it runs on GSAP's clock, right after the scroll has moved the window (work.js), so the two never drift apart
  play() {
    if (this.playing === !!this.visible) return;
    this.playing = !!this.visible;
    if (this.playing) { this.time = 0; gsap.ticker.add(this.frame); } else { gsap.ticker.remove(this.frame); this.pump(); }
  }
  frame() {
    const now = performance.now(), dt = this.time ? now - this.time : 16.7;
    this.time = now;
    this.update(Math.min(dt, 100));
    this.warm();
    // when the computer can't keep up, movement is drawn with fewer pixels; standing still it is always sharp
    const moving = this.dirty;
    if (touch) {
      this.still = moving ? 0 : (this.still || 0) + dt;
      if (this.rough && this.still > CONFIG.still) this.fine = this.dirty = true;
    } else if (moving) {
      this.still = 0;
      this.lag = clamp((this.lag || 0) + (dt > CONFIG.slow ? 1 : -0.5), 0, 8);
      if (this.lag === 8 && (this.quality ||= 1) > 0.5) { this.quality = Math.max(0.5, this.quality * 0.8); this.lag = 0; }
      if (this.quality < 1) this.sharpness(this.quality);
    } else if (this.quality < 1 && (this.still += dt) > 220) this.sharpness(1);
    this.draw();
  }

  /** The camera from the section's scroll: walk in with the zoom, then turn, pausing at every gig. */
  update(dt) {
    if (this.state < 0.9 && this.slide) this.slide = null; // on your way out
    // the section's place on screen, measured every frame: the page above it and the section's own
    // height (set by work.js) can change after load. Same range as work.js's scroll timeline.
    const vh = steadyHeight(), r = this.el.getBoundingClientRect();
    const p = clamp((vh * 0.25 - r.top) / Math.max(1, r.height - exitLength() - vh * 0.75), 0, 1);
    this.state = clamp(parseFloat(this.scene?.style.getPropertyValue('--state')) || 0, 0, 1);
    const u = clamp((p - CONFIG.turnFrom) / (CONFIG.turnTo - CONFIG.turnFrom), 0, 1);
    const s = u * CONFIG.slots, k = Math.floor(s), fr = s - k;
    const yaw = (k + fr - (CONFIG.dwell * Math.sin(TAU * fr)) / TAU) * SLOT;
    const z = lerp(CONFIG.start, 0, smooth(this.state));
    // the walk follows the window exactly (work.js already smooths both); the turn has a little weight of its own
    const kk = this.reduced.matches || !this.cam.set ? 1 : 1 - Math.pow(1 - CONFIG.smooth, dt / 16.7);
    const dz = z - this.cam.z;
    let dy = (yaw - this.cam.yaw) * kk;
    if (touch) { this.turn ||= new Glide(CONFIG.smooth, yaw); dy = (this.reduced.matches || !this.cam.set ? this.turn.set(yaw) : this.turn.go(yaw, dt, 0.0002)) - this.cam.yaw; }
    else if (Math.abs(yaw - this.cam.yaw) < 0.0002) dy = yaw - this.cam.yaw;
    // phones: scrolled up or down and stopped between two gigs: on to the nearest one
    if (touch && !this.slide && !this.finger && this.state === 1 && performance.now() - moved > 260 && Math.abs(yaw - this.cam.yaw) < 0.004 && !window.lenis?.isScrolling && s > 0.3 && s < CONFIG.slots - 0.3) {
      if (Math.abs(this.cam.yaw / SLOT - Math.round(this.cam.yaw / SLOT)) > 0.012) { this.grab(); this.release(this.rest ?? this.cam.yaw); } else this.rest = this.cam.yaw;
    }
    const mine = this.slideOn(dt); // you're moving the room sideways yourself
    if (mine !== null) { dy = mine - this.cam.yaw; this.turn?.set(mine); }
    // which arrows can be pressed: also while you're on your way to the next gig and they have faded, so you can keep tapping
    const on = (this.slide?.to ?? this.cam.yaw) / SLOT, gigs = CONFIG.printSlots, inside = this.state > 0.85 && on > gigs[0] - 0.5 && on < gigs[gigs.length - 1] + 0.5;
    const beside = !inside ? 0 : (on > gigs[0] + 0.5 ? 1 : 0) + (on < gigs[gigs.length - 1] - 0.5 ? 2 : 0);
    this.pair?.forEach((b, i) => {
      const can = !!(beside & (i + 1)), there = can || b.shown > 0; // still fading out with the name: there, but not to press
      if (b.can !== can) { b.can = can; b.style.pointerEvents = can ? 'auto' : 'none'; }
      if (b.there !== there) { b.there = there; b.style.visibility = there ? 'visible' : 'hidden'; }
    });
    this.cam.set = true;
    if (dz || dy || this.lastState !== this.state) this.dirty = true;
    this.lastState = this.state;
    this.cam.z += dz; this.cam.yaw += dy;
    // the part of the screen you see through the window
    let hole = '';
    if (this.state < 1 && this.hole) {
      const m = this.mask.getBoundingClientRect(), c = this.canvas.getBoundingClientRect(), k = m.width / this.hole.width, o = this.hole.outer;
      const x0 = clamp(m.left - c.left + o.x * k - 3, 0, this.W), y0 = clamp(m.top - c.top + o.y * k - 3, 0, this.deep);
      const x1 = clamp(m.left - c.left + (o.x + o.w) * k + 3, 0, this.W), y1 = clamp(m.top - c.top + (o.y + o.h) * k + 3, 0, this.deep);
      this.seen = [x0, y0, x1, y1]; hole = this.seen.map(Math.round).join();
    } else this.seen = null;
    if (hole !== this.lastHole) { this.lastHole = hole; this.dirty = true; }
  }

  /** World point to camera space: [right, up, forward]. */
  toView(p) { const m = this.view; return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
  proj(v) { return [this.W / 2 + (this.f * v[0]) / v[2], this.H / 2 - (this.f * v[1]) / v[2]]; }

  bind(unit, tex, loc) { const { gl } = this; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit); }

  draw() {
    const { gl, W, deep: H } = this, now = performance.now();
    if (!W || this.lost || !this.loading || !(this.dirty || this.fading)) return;
    this.dirty = false;
    this.fading = this.prints.some(pr => pr.map?.tex && pr.ready < 1);
    const { yaw } = this.cam, cz = Math.abs(wrap(yaw)) < 0.03 ? this.cam.z : 0; // turning only happens in the middle of the room
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const R = [cy, 0, sy], U = [-sy * SP, CP, cy * SP], F = [sy * CP, SP, -cy * CP], e = [0, CONFIG.eye, cz];
    this.view = new Float32Array([R[0], U[0], F[0], 0, R[1], U[1], F[1], 0, R[2], U[2], F[2], 0, -dot(R, e), -dot(U, e), -dot(F, e), 1]);
    const near = 0.05, far = 30;
    this.cameraNow = { R, U, F, e, yaw, cz, mid: 1 - this.H / H, lens: [(2 * this.f) / W, (2 * this.f) / H, (far + near) / (far - near), (-2 * far * near) / (far - near)] };
    this.shade = lerp(0.3, 0.52, this.night);

    // phones: the walk is worked out for fewer pixels while it moves, and stretched
    const rough = touch && cz > 0 && !this.fine;
    this.rough = rough; this.fine = false;
    this.target = rough ? this.small() : this.canvas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rough ? this.target.fb : null);
    gl.viewport(0, 0, this.target.width, this.target.height);
    const bg = lerp(0.72, 0.13, this.night);
    gl.clearColor(bg, bg * 0.96, bg * 0.9, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.clip()) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); return; }
    if (this.night < 1) this.drawRoom(this.sets.day, 1, now);
    if (this.night > 0) this.drawRoom(this.sets.night, this.night, now);
    if (rough) {
      const { fb, width: w, height: h } = this.target, { width: cw, height: ch } = this.canvas;
      this.target = this.canvas;
      this.clip(); // only the part that shows is stretched
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, cw, ch, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cw, ch);
    }
    this.drawPrints(now);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Draw only inside this part of the screen (and only what shows through the window). Returns whether there is anything. */
  clip(x0 = 0, y0 = 0, x1 = this.W, y1 = this.deep) {
    const { gl, seen } = this, k = this.target.width / this.W;
    if (seen) { x0 = Math.max(x0, seen[0]); y0 = Math.max(y0, seen[1]); x1 = Math.min(x1, seen[2]); y1 = Math.min(y1, seen[3]); }
    if (x1 <= x0 || y1 <= y0) return false;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor(x0 * k), Math.floor((this.deep - y1) * k), Math.ceil((x1 - x0) * k) + 1, Math.ceil((y1 - y0) * k) + 1);
    return true;
  }

  /** The smaller picture the walk is drawn into. */
  small() {
    const { gl } = this, width = Math.round(this.W * CONFIG.walkPixels), height = Math.round(this.deep * CONFIG.walkPixels);
    if (this.low?.width === width && this.low.height === height) return this.low;
    if (this.low) { gl.deleteFramebuffer(this.low.fb); gl.deleteTexture(this.low.tex); }
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return (this.low = { fb, tex, width, height });
  }

  common(u, alpha) {
    const { gl, cameraNow: c } = this;
    gl.uniform3fv(u.right, c.R); gl.uniform3fv(u.up, c.U); gl.uniform3fv(u.fwd, c.F); gl.uniform2f(u.lens, c.lens[0], c.lens[1]); gl.uniform1f(u.mid, c.mid);
    gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.shade, this.shade); gl.uniform2f(u.screen, this.target.width, this.target.height);
  }

  drawRoom(set, alpha, now) {
    if (!set) return;
    const { gl } = this, { cz } = this.cameraNow, n = CONFIG.walk.steps - 1;
    // walking in: the two steps you are between (or, while they load, the closest there are)
    let walked = false;
    if (cz > 0) {
      const at = this.at(), i = Math.min(n - 1, Math.floor(at)), ok = k => k >= 0 && k <= n && set.walk[k].tex && this.depths[k]?.tex;
      let a = i, b = i + 1;
      while (a >= 0 && !ok(a)) a--;
      while (b <= n && !ok(b)) b++;
      if (a < 0) a = b; if (b > n) b = a;
      if (ok(a) && ok(b)) {
        walked = true;
        const { p, u } = this.walkProg, z = k => CONFIG.start * (1 - k / n), wide = CONFIG.walk.tan;
        const pics = [set.walk[a].tex, set.walk[b].tex, this.depths[a].tex, this.depths[b].tex];
        gl.useProgram(p); this.common(u, alpha);
        ['mapA', 'mapB', 'depthA', 'depthB'].forEach((name, k) => this.bind(k, pics[k], u[name]));
        gl.uniform3f(u.eye, 0, CONFIG.eye, cz); gl.uniform2f(u.wide, wide[0], wide[1]);
        gl.uniform3f(u.at, z(a), z(b), a === b ? 0 : smooth(clamp((at - a) / (b - a), 0, 1)));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    // in the middle: the whole room, sharper where you look; it fades in over the last steps
    const inMiddle = walked ? 1 - smooth(clamp(cz / 0.12, 0, 1)) : 1;
    if (inMiddle <= 0) return;
    const { p, u } = this.turnProg;
    const part = (pic, lon, lat, a) => {
      const tex = pic.tex;
      if (!tex) return;
      gl.useProgram(p); this.common(u, a); this.bind(0, tex, u.map);
      gl.uniform4f(u.part, lon[0] * RAD, lon[1] * RAD, lat[0] * RAD, lat[1] * RAD);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (touch && inMiddle === 1 && this.f * this.dpr >= 720 && this.drawSlices(set, part, alpha, now)) return;
    part(set.room, [-180, 180], CONFIG.room.lat, alpha * inMiddle);
    if (this.f * this.dpr < 720) return;
    const S = CONFIG.slices, half = Math.atan(this.W / 2 / this.f) / RAD, step = 360 / S.n, over = (S.pad / (S.width - 2 * S.pad)) * step;
    for (let k = 0; k < S.n; k++) {
      const pic = set.slices[k], mid = -180 + (k + 0.5) * step;
      if (!pic?.tex || Math.abs(wrap(mid * RAD - this.cameraNow.yaw)) / RAD - step / 2 > half) continue;
      const t = clamp((now - pic.born) / 260, 0, 1);
      if (t < 1) this.dirty = true;
      part(pic, [mid - step / 2 - over, mid + step / 2 + over], S.lat, alpha * inMiddle * t);
    }
  }

  /** Phones, once all the sharp slices are there: each only where it shows, so every pixel is worked out once. */
  drawSlices(set, part, alpha, now) {
    const S = CONFIG.slices, { W, f, deep } = this, step = 360 / S.n, over = (S.pad / (S.width - 2 * S.pad)) * step, half = Math.atan(W / 2 / f) / RAD, list = [];
    for (let k = 0; k < S.n; k++) {
      const mid = -180 + (k + 0.5) * step, off = wrap(mid * RAD - this.cameraNow.yaw) / RAD, pic = set.slices[k];
      if (Math.abs(off) - step / 2 - over > half + 1) continue;
      if (!pic?.tex || now - pic.born < 260) return false;
      list.push([pic, mid, off]);
    }
    const x = deg => W / 2 + f * Math.tan(clamp(deg, -80, 80) * RAD);
    // below the slices: the floor right in front of you
    const floor = this.H / 2 + f * Math.tan((-S.lat[0] - 4) * RAD);
    if (this.clip(0, floor, W, deep)) part(set.room, [-180, 180], CONFIG.room.lat, alpha);
    for (const [pic, mid, off] of list) if (this.clip(x(off - step / 2 - over) - 16, 0, x(off + step / 2 + over) + 16, deep)) part(pic, [mid - step / 2 - over, mid + step / 2 + over], S.lat, alpha);
    this.clip();
    return true;
  }

  drawPrints(now) {
    const { gl, W, cameraNow: c } = this;
    // the gigs: the one in the middle of your view lights up and comes towards you
    const inside = smooth(clamp((this.state - 0.55) / 0.45, 0, 1));
    const fwd = (this.mobile ? CONFIG.print.forwardMobile : CONFIG.print.forward) * inside;
    const list = [];
    for (const pr of this.prints) {
      pr.focus = smooth(clamp(1 - Math.abs(wrap(c.yaw - pr.angle)) / (SLOT * 0.75), 0, 1)) * inside;
      pr.ready = !pr.map?.tex ? 0 : this.reduced.matches ? 1 : clamp((now - pr.map.born) / 500, 0, 1);
      pr.center = pr.wall.map((v, i) => v + pr.normal[i] * pr.focus * (fwd - (pr.less || 0)));
      pr.center[1] += (CONFIG.print.focusY - CONFIG.print.y) * pr.focus; // and down a little, to eye level
      const v = this.toView(pr.center);
      pr.depth = v[2];
      const onScreen = v[2] > 0.4 && Math.abs(v[0]) / v[2] < W / 2 / this.f + 1.1 / v[2];
      if (onScreen) list.push(pr);
    }
    list.sort((a, b) => b.depth - a.depth);
    const { p, u } = this.printProg;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.view, false, this.view); gl.uniform4fv(u.lens, c.lens); gl.uniform1f(u.mid, c.mid);
    gl.uniform1f(u.shade, this.shade); gl.uniform2f(u.screen, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.base, lerp(0.82, 0.5, this.night)); gl.uniform1f(u.frame, 0.028); gl.uniform1f(u.mount, 0.045);
    const quad = (pr, at, shadow) => {
      const border = 0.028 + 0.045, w = pr.w + border * 2, h = pr.h + border * 2, bw = w + 0.7, bh = h + 0.7;
      pr.ow = w; pr.oh = h;
      gl.uniform3f(u.a, at[0] - (pr.right[0] * bw) / 2, at[1] - bh / 2, at[2] - (pr.right[2] * bw) / 2);
      gl.uniform3f(u.b, pr.right[0] * bw, 0, pr.right[2] * bw); gl.uniform3f(u.c, 0, bh, 0);
      gl.uniform2f(u.size, w, h); gl.uniform1f(u.lit, pr.focus); gl.uniform1f(u.shadow, shadow); gl.uniform1f(u.ready, pr.map?.tex ? pr.ready : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    let best = null;
    for (const pr of list) {
      this.bind(0, pr.map?.tex || null, u.map);
      if (pr.hung) this.wires(pr); else quad(pr, pr.wall, 0.62 - 0.25 * pr.focus);
      quad(pr, pr.center, 0);
      if (pr.focus > 0.55 && (!best || pr.focus > best.focus)) best = pr;
    }
    this.hit = null;
    let poly = null;
    if (best) {
      const corner = (a, b) => this.proj(this.toView([best.center[0] + (best.right[0] * a * best.ow) / 2, best.center[1] + (b * best.oh) / 2, best.center[2] + (best.right[2] * a * best.ow) / 2]));
      poly = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
      if (this.state > 0.9) this.hit = { quad: poly, print: best };
    }
    this.caption(best, poly);
  }

  /** The two wires the frame at the window hangs on. */
  wires(pr) {
    if (!pr.map?.tex) return;
    const { gl, cameraNow: c } = this, { p, u } = this.wireProg, w = pr.w + 0.146, top = pr.center[1] + (pr.h + 0.146) / 2 - 0.01, thick = 0.014;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.view, false, this.view); gl.uniform4fv(u.lens, c.lens); gl.uniform1f(u.mid, c.mid); gl.uniform1f(u.alpha, 0.85 * pr.ready);
    for (const side of [-1, 1]) {
      const x = side * w * 0.36 - thick / 2;
      gl.uniform3f(u.a, pr.center[0] + pr.right[0] * x, top, pr.center[2] + pr.right[2] * x);
      gl.uniform3f(u.b, pr.right[0] * thick, 0, pr.right[2] * thick); gl.uniform3f(u.c, 0, CONFIG.hung.up - top, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(this.printProg.p);
  }

  /** Number, name and a hint under the gig in front of you. */
  caption(pr, b) {
    const { cap } = this, a = pr ? clamp((pr.focus - 0.5) / 0.25, 0, 1) * clamp((this.state - 0.85) / 0.15, 0, 1) : 0;
    // its arrows come and go with it: only onwards at the first gig, only back at the last one
    const n = pr ? this.prints.indexOf(pr) : -1, shown = [n > 0 ? a : 0, n >= 0 && n < this.prints.length - 1 ? a : 0];
    this.pair?.forEach((b, i) => { if (b.shown !== shown[i]) { b.shown = shown[i]; b.style.opacity = shown[i]; } });
    if (a !== this.capAlpha) { cap.style.opacity = a; cap.style.visibility = a ? '' : 'hidden'; this.capAlpha = a; }
    if (!a) return;
    if (this.capOf !== pr) { this.capOf = pr; cap.children[0].textContent = `${pad2(this.prints.indexOf(pr) + 1)} / ${pad2(this.prints.length)}`; cap.children[1].textContent = pr.caption || ''; }
    const foot = Math.max(b[2][1], b[3][1]), low = pr.hung && !NARROW.matches ? (foot - Math.min(b[0][1], b[1][1])) * 0.45 : 16; // white on the bright window can't be read: this name sits on the dark seat below it
    cap.style.transform = `translate(-50%,0) translate(${((b[2][0] + b[3][0]) / 2).toFixed(1)}px,${(foot + low).toFixed(1)}px)`;
  }

  // ── sideways: the room follows your finger (or mouse, or trackpad), glides on, and stops in front of a gig ──
  /** The section's scroll, as in update(). */
  span() {
    const vh = steadyHeight(), r = this.el.getBoundingClientRect();
    return { from: r.top + window.scrollY - vh * 0.25, len: Math.max(1, r.height - exitLength() - vh * 0.75) };
  }
  /** The place in the section's scroll, in slices, where you look this way: the other way round from yawAt(). */
  slotAt(yaw) {
    const t = clamp(yaw / SLOT, 0, CONFIG.slots), k = Math.min(CONFIG.slots - 1, Math.floor(t));
    let a = 0, b = 1;
    for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (m - (CONFIG.dwell * Math.sin(TAU * m)) / TAU < t - k) a = m; else b = m; }
    return k + (a + b) / 2;
  }

  /** Take hold of the room where it is now. */
  grab() { this.slide = { yaw: this.cam.yaw, v: 0, to: null, live: true, y: window.scrollY }; return this.slide; }
  /** Let go: glide on with the speed it has, to the gig you'd end up at. */
  release(start) {
    const m = this.slide, last = CONFIG.slots;
    let k = Math.round((m.yaw + m.v * 0.26) / SLOT);
    const at = Math.round(start / SLOT);
    const way = (m.yaw - start) / SLOT;
    if (k === at && Math.abs(m.v) > 0.45) k += Math.sign(m.v); // a flick always takes you to the next one
    else if (k === at && Math.abs(way) > 0.2) k += Math.sign(way); // and so does a short push
    if (!CONFIG.printSlots.includes(k) && k > 0 && k < last) k += (Math.sign(m.v) || Math.sign(m.yaw - start) || 1); // only where there is a gig
    m.to = clamp(k, 0, last) * SLOT;
  }
  /** To the next gig, or the one before; nothing before the first or after the last. */
  step(way) {
    if (this.state < 0.95) return;
    const at = (this.slide?.to ?? this.cam.yaw) / SLOT, gigs = CONFIG.printSlots;
    const k = way > 0 ? gigs.find(n => n > at + 0.3) : gigs.findLast(n => n < at - 0.3);
    if (k === undefined) return;
    const v = this.slide?.live ? this.slide.v : 0;
    Object.assign(this.grab(), { to: k * SLOT, v });
  }

  /** One frame of it. Returns the way you look, or null when the page's own scroll decides. */
  slideOn(dt) {
    const m = this.slide;
    if (!m) return null;
    if (!m.live) { if (Math.abs(window.scrollY - m.y) < 3) return m.yaw; this.slide = null; this.turn?.set(this.cam.yaw); return null; } // you're scrolling again
    if (!this.hand && (Math.abs(window.scrollY - m.y) > 50 || (touch && window.lenis?.isScrolling))) { this.slide = null; return null; } // something else moved the page (the menu): let it
    if (m.to !== null) { // a soft spring
      const w = 8.5, h = Math.min(dt, 50) / 1000 / 4;
      for (let i = 0; i < 4; i++) { m.v += (-2 * w * m.v - w * w * (m.yaw - m.to)) * h; m.yaw += m.v * h; }
      if (Math.abs(m.yaw - m.to) < 0.0005 && Math.abs(m.v) < 0.004) { m.yaw = m.to; m.v = 0; m.live = false; this.rest = m.yaw; }
    }
    // the page goes along, so scrolling up or down carries on from here
    const { from, len } = this.span(), y = from + len * (CONFIG.turnFrom + ((CONFIG.turnTo - CONFIG.turnFrom) * this.slotAt(m.yaw)) / CONFIG.slots);
    if (window.lenis) window.lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
    m.y = window.scrollY;
    return m.yaw;
  }

  /** The two arrows beside the gig you're looking at. */
  arrows() {
    this.pair = [-1, 1].map(way => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = `gig-go gig-go--${way < 0 ? 'back' : 'next'}`;
      b.setAttribute('aria-label', way < 0 ? 'Previous gig' : 'Next gig');
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3L17 12L8 21"/></svg>';
      b.addEventListener('click', e => { e.stopPropagation(); this.step(way); });
      this.cap.after(b);
      return b;
    });
  }
  /** Beside the widest frame, at the height of its middle. */
  placeArrows() {
    if (!this.pair) return;
    const away = CONFIG.radius - 0.12 - (this.mobile ? CONFIG.print.forwardMobile : CONFIG.print.forward), size = this.mobile ? 46 : 56;
    const half = (this.f * (CONFIG.print.maxWidth + 0.146)) / 2 / away, x = Math.min(half + (this.mobile ? 8 : 34) + size / 2, this.W / 2 - size / 2 - 8);
    const y = this.H / 2 - this.f * ((CONFIG.print.focusY - CONFIG.eye) / away - CONFIG.pitch);
    this.pair.forEach((b, i) => { Object.assign(b.style, { width: `${size}px`, height: `${size}px`, left: `${(this.W / 2 + (i ? x : -x) - size / 2).toFixed(1)}px`, top: `${(y - size / 2).toFixed(1)}px` }); });
  }

  sideways(section) {
    this.arrows();
    let x0 = 0, y0 = 0, start = 0, on = false, down = false, track = [];
    const far = CONFIG.slots * SLOT;
    // on an arrow it can still become a swipe; if it stays a tap, the room keeps gliding
    let arrow = false;
    const begin = (x, y, e) => { arrow = !!e.target.closest?.('.gig-go'); down = this.state > 0.95; on = false; x0 = x; y0 = y; if (down && !arrow && this.slide?.live) this.slide.live = this.slide.to === null; };
    /** @returns whether it's a sideways move */
    const move = (x, y, t) => {
      if (!down) return false;
      if (!on) {
        const dx = Math.abs(x - x0), dy = Math.abs(y - y0);
        if (dx < 7 && dy < 7) return false;
        if (dy > dx) { down = false; return false; }
        on = this.hand = true; x0 = x; start = this.cam.yaw; track = []; this.grab();
      }
      let yaw = start - (x - x0) / this.f; // the wall moves as far as your finger
      if (yaw < 0) yaw *= 0.25; else if (yaw > far) yaw = far + (yaw - far) * 0.25;
      this.slide.yaw = yaw;
      track.push([t, yaw]);
      while (track.length > 2 && t - track[0][0] > 90) track.shift();
      return true;
    };
    const end = (t, cancelled) => {
      this.hand = false;
      if (on) {
        const [a, b] = [track[0], track[track.length - 1]];
        this.slide.v = b && b[0] > a[0] && t - b[0] < 110 ? clamp((b[1] - a[1]) / ((b[0] - a[0]) / 1000), -9, 9) : 0;
        this.release(start);
      } else if (!cancelled && !arrow && down && this.slide && !this.slide.live && Math.abs(this.slide.yaw / SLOT - Math.round(this.slide.yaw / SLOT)) > 0.01) { this.grab(); this.release(this.cam.yaw); } // touched while it was gliding
      const was = on;
      on = down = false;
      return was;
    };
    if (touch) {
      const at = e => e.touches[0];
      section.addEventListener('touchstart', () => { this.finger = true; }, { passive: true });
      for (const n of ['touchend', 'touchcancel']) window.addEventListener(n, () => { this.finger = false; }, { passive: true });
      section.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(at(e).clientX, at(e).clientY, e); else end(e.timeStamp); }, { passive: true });
      section.addEventListener('touchmove', e => { if (e.touches.length === 1) move(at(e).clientX, at(e).clientY, e.timeStamp); }, { passive: true });
      section.addEventListener('touchend', e => end(e.timeStamp), { passive: true });
      section.addEventListener('touchcancel', e => end(e.timeStamp, true), { passive: true }); // the phone took over: you're scrolling up or down
    } else {
      let idle = 0, dragged = false;
      section.addEventListener('pointerdown', e => { if (e.button === 0) { dragged = false; begin(e.clientX, e.clientY, e); } });
      window.addEventListener('pointermove', e => { if (down && move(e.clientX, e.clientY, e.timeStamp)) { dragged = true; this.el.style.cursor = 'grabbing'; } }, { passive: true });
      window.addEventListener('pointerup', e => { if (down) end(e.timeStamp); });
      section.addEventListener('click', e => { if (dragged) { dragged = false; e.stopPropagation(); e.preventDefault(); } }, true); // the end of a drag isn't a click
      section.addEventListener('dragstart', e => e.preventDefault());
      // sideways on a trackpad
      section.addEventListener('wheel', e => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) { if (this.slide?.live && !on) this.slide.live = false; return; }
        if (this.state < 0.95) return;
        e.preventDefault(); e.stopPropagation(); // not the browser's "back", not the page
        if (!this.slide?.live || this.slide.to !== null) { this.grab(); start = this.cam.yaw; }
        this.slide.yaw = clamp(this.slide.yaw + e.deltaX / this.f, 0, far);
        clearTimeout(idle);
        idle = setTimeout(() => { if (this.slide?.live && this.slide.to === null && !on) this.release(this.slide.yaw); }, 130);
      }, { passive: false });
    }
    window.addEventListener('keydown', e => {
      if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || !this.visible || document.querySelector('project-detail')?.dataset.state === 'open' || document.querySelector('dialog[open]')) return;
      this.step(e.key === 'ArrowRight' ? 1 : -1);
    });
  }

  hitTest(e) {
    if (!this.hit) return null;
    if (this.mobile) { const c = this.cap.getBoundingClientRect(); if (e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom) return this.hit.print; } // its label too
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const x = ((e.clientX - r.left) / r.width) * this.W, y = ((e.clientY - r.top) / r.height) * this.deep, q = this.hit.quad;
    let inside = false;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      if ((q[i][1] > y) !== (q[j][1] > y) && x < ((q[j][0] - q[i][0]) * (y - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) inside = !inside;
    }
    return inside ? this.hit.print : null;
  }

  /** Clicking the lit gig opens its project, through the same button the old cards used. */
  onClick(e) {
    const pr = this.hitTest(e);
    if (!pr) return;
    e.preventDefault();
    pr.work.querySelector('.js-project-button')?.click();
  }
}

const section = document.querySelector('.s-work');
const canvas = section?.querySelector('.js-room');
if (canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (gl) window.gigsRoom = new GigsRoom(section, canvas, gl);
  else import('./gigs-room-drawn.js?v=78b18c1b');
}
