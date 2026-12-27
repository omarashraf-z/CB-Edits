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
import { isNight } from './theme.js';
import { exitLength } from './scroll.js';

const CONFIG = {
  radius: 4.6,
  slots: 12,                                    // slices of the wall
  printSlots: [1, 2, 3, 4, 5, 7, 8, 9, 10, 11], // which slices hold the gigs, in order
  eye: 1.5, start: 4.25, pitch: -0.04,          // the camera, the same as in the renders
  walk: { steps: 14, tan: [0.845, 0.655] },     // WALK_N and WALK_TAN in room.py
  room: { lat: [-42, 42] },
  slices: { n: 8, width: 1568, pad: 16, lat: [-37, 33] }, // SLICE_W + 32 and SLICE_LAT in room.py
  maxDepth: 12.75,         // the largest distance in the depth pictures (red = coarse, green = fine)
  print: { height: 1.5, maxWidth: 1.44, y: 2.13, focusY: 1.7, forward: 0.95, forwardMobile: 1.35 },
  turnFrom: 0.21,          // share of the section's scroll before the camera starts turning…
  turnTo: 0.71,            // …and when it has turned a full circle
  dwell: 0.72,             // 0 = turn evenly, towards 1 = pause longer at each slice
  smooth: 0.12,            // camera smoothing per frame (60 fps)
  maxPixels: 5.2e6,        // the most pixels to draw per frame
  images: 'assets/images/room/',
};
const TAU = Math.PI * 2, SLOT = TAU / CONFIG.slots, RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pad2 = n => String(n).padStart(2, '0');
const SP = Math.sin(CONFIG.pitch), CP = Math.cos(CONFIG.pitch);

// ── shaders ──
const SCREEN_VS = `#version 300 es
in vec2 uv; out vec2 p; void main() { p = uv * 2. - 1.; gl_Position = vec4(p, 0., 1.); }`;
const SHADE = `
uniform float shade; uniform vec2 screen;
vec3 finish(vec3 c) { vec2 q = gl_FragCoord.xy / screen - .5; q.x *= screen.x / screen.y; float r = length(q) / length(vec2(screen.x / screen.y, 1.) * .5); return c * (1. - shade * smoothstep(.45, 1.05, r)); }`;
// turning: a picture of the room (or a slice of it) from the middle
const TURN_FS = `#version 300 es
precision highp float;
uniform sampler2D map; uniform vec3 right, up, fwd; uniform vec2 lens; uniform vec4 part; // from and to: around, and up
uniform float alpha; in vec2 p; out vec4 color;${SHADE}
void main() {
  vec3 r = normalize(fwd + right * p.x / lens.x + up * p.y / lens.y);
  float lon = atan(r.x, -r.z), mid = (part.x + part.y) * .5; lon = mid + mod(lon - mid + 3.14159265, 6.2831853) - 3.14159265;
  vec2 uv = vec2((lon - part.x) / (part.y - part.x), 1. - (asin(r.y) - part.z) / (part.w - part.z));
  if (part.y - part.x < 6. && (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.)) discard;
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= round(dx.x); dy.x -= round(dy.x); // no seam behind you
  color = vec4(finish(textureGrad(map, uv, dx * .75, dy * .75).rgb), 1.) * alpha;
}`;
// walking: every pixel looks for the spot it can see in the two pictures you are standing between
const WALK_FS = `#version 300 es
precision highp float;
uniform sampler2D mapA, mapB, depthA, depthB; uniform vec3 eye, right, up, fwd; uniform vec2 lens, wide; uniform vec3 at; // z of A, z of B, how much B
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
  vec3 ray = normalize(fwd + right * p.x / lens.x + up * p.y / lens.y);
  vec4 a = find(depthA, at.x, ray), b = find(depthB, at.y, ray);
  float okA = 1. - smoothstep(.015, .06, a.z), okB = 1. - smoothstep(.015, .06, b.z);
  float nearA = okA * smoothstep(.03, .1, 1. - a.w / b.w), nearB = okB * smoothstep(.03, .1, 1. - b.w / a.w);
  float wa = ((1. - at.z) * okA + .002) * (1. - nearB) + nearA, wb = (at.z * okB + .002) * (1. - nearA) + nearB;
  color = vec4(finish((texture(mapA, a.xy).rgb * wa + texture(mapB, b.xy).rgb * wb) / (wa + wb)), 1.) * alpha;
}`;
const QUAD_VS = `#version 300 es
in vec2 uv; uniform vec3 a, b, c; uniform mat4 view; uniform vec4 lens; out vec2 v;
void main() { v = uv; vec4 q = view * vec4(a + b * uv.x + c * uv.y, 1.); gl_Position = vec4(q.xy * lens.xy, q.z * lens.z + lens.w, q.z); }`;
// a framed photo: soft shadow on the wall, black frame, white mount, photo; its edges are smoothed here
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
    this.cap.innerHTML = '<span class="label"></span><strong></strong><span class="label">View project \u2197</span>';
    canvas.after(this.cap);

    const works = [...section.querySelectorAll('.js-work')];
    this.prints = CONFIG.printSlots.map((k, i) => {
      const a = k * SLOT, pr = { angle: a, work: works[i], focus: 0, w: 1.08, h: CONFIG.print.height, ready: 0 };
      try { const d = JSON.parse(works[i].dataset.project); pr.src = d.src; pr.caption = d.caption; } catch (e) { /* no project data */ }
      pr.normal = [-Math.sin(a), 0, Math.cos(a)];
      pr.right = [Math.cos(a), 0, Math.sin(a)];
      pr.wall = [Math.sin(a) * (CONFIG.radius - 0.12), CONFIG.print.y, -Math.cos(a) * (CONFIG.radius - 0.12)];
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
    // start fetching the room a couple of screens before it is reached
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { this.load(); o.disconnect(); } }, { rootMargin: '250% 0px' }).observe(section);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.dirty = true; this.play(); }).observe(section);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.loading = false; this.load(); });
    section.addEventListener('click', e => this.onClick(e));
    section.addEventListener('pointermove', e => { this.el.style.cursor = this.hitTest(e) ? 'pointer' : ''; }, { passive: true });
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

  /** A picture that waits in memory until its texture is asked for. */
  picture(src) {
    const pic = { img: new Image(), loaded: false };
    pic.img.decoding = 'async';
    pic.done = new Promise(res => {
      pic.img.onload = () => { const ok = () => { pic.loaded = true; this.dirty = true; res(pic); }; (pic.img.decode ? pic.img.decode() : Promise.resolve()).then(ok, ok); };
      pic.img.onerror = () => res(null);
    });
    pic.img.src = src;
    return pic;
  }

  /** @param how {mip, round, depth}: shrinks smoothly / goes all the way round / holds distances, not colours */
  upload(pic, how = {}) {
    if (pic.tex || !pic.loaded || this.lost) return pic.tex;
    const { gl } = this, { img } = pic;
    pic.tex = gl.createTexture(); pic.w = img.naturalWidth; pic.h = img.naturalHeight; pic.born = performance.now();
    gl.bindTexture(gl.TEXTURE_2D, pic.tex);
    if (how.depth) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, pic.w, pic.h, 0, gl.RED, gl.FLOAT, pic.data ||= this.distances(img));
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    if (how.mip) gl.generateMipmap(gl.TEXTURE_2D);
    const aniso = how.mip && gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, how.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, how.round ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return pic.tex;
  }
  drop(pic) { if (pic?.tex) { this.gl.deleteTexture(pic.tex); pic.tex = null; } }

  /** The depth pictures back to metres. */
  distances(img) {
    const c = document.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, w, h).data, d = new Float32Array(w * h);
    for (let i = 0; i < d.length; i++) d[i] = ((px[i * 4] + px[i * 4 + 1] / 255) / 255) * CONFIG.maxDepth;
    return d;
  }

  load() {
    if (this.loading) return;
    this.loading = true;
    this.depths = Array.from({ length: CONFIG.walk.steps }, (_, i) => this.picture(`${CONFIG.images}w${pad2(i)}.webp`));
    // worked out in quiet moments, so the walk never waits for them
    const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
    this.depths.forEach(pic => pic.done.then(ok => ok && idle(() => { pic.data ||= this.distances(pic.img); })));
    this.loadSet(isNight() ? 'night' : 'day');
    for (const pr of this.prints) {
      if (!pr.src) continue;
      pr.map = this.picture(pr.src);
      pr.map.done.then(pic => {
        if (!pic) return;
        const aspect = pic.img.naturalWidth / pic.img.naturalHeight;
        pr.h = CONFIG.print.height; pr.w = pr.h * aspect;
        if (pr.w > CONFIG.print.maxWidth) { pr.w = CONFIG.print.maxWidth; pr.h = pr.w / aspect; }
        pr.shown = performance.now();
      });
    }
  }

  /** The pictures for day or night: a small one of the whole room first, the walk in, then the better one. */
  loadSet(name) {
    if (this.sets[name]) return this.sets[name].first;
    const url = `${CONFIG.images}${name}-`, set = this.sets[name] = { slices: {} };
    set.room = this.picture(`${url}room-2k.webp`);
    set.walk = Array.from({ length: CONFIG.walk.steps }, (_, i) => this.picture(`${url}w${pad2(i)}.webp`));
    set.first = set.room.done;
    set.first.then(() => { const big = this.picture(`${url}room-4k.webp`); big.done.then(ok => { if (ok) { this.drop(set.room); set.room = big; this.dirty = true; } }); });
    return set.first;
  }

  /** Day to night and back: get the other set, then cross-fade with the rest of the page. */
  change() {
    if (!this.loading) { this.night = isNight() ? 1 : 0; return; }
    const to = isNight() ? 1 : 0;
    this.loadSet(to ? 'night' : 'day').then(() => {
      const from = this.night, t0 = performance.now(), ms = this.reduced.matches ? 1 : 900;
      const step = now => {
        if ((isNight() ? 1 : 0) !== to) return;
        const t = clamp((now - t0) / ms, 0, 1);
        this.night = lerp(from, to, smooth(t)); this.dirty = true;
        if (t < 1) { requestAnimationFrame(step); return; }
        const old = this.sets[to ? 'day' : 'night']; // its textures aren't needed any more
        if (old) [old.room, ...old.walk, ...Object.values(old.slices)].forEach(p => this.drop(p));
      };
      requestAnimationFrame(step);
    });
  }

  resize() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (!W || !H) return;
    this.W = W; this.H = H; this.mobile = W <= 767;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(CONFIG.maxPixels / (W * H)));
    this.canvas.width = Math.round(W * this.dpr); this.canvas.height = Math.round(H * this.dpr);
    this.f = Math.max(W * 0.6, H * 0.78); // focal length: ~80 degrees wide on desktop
    this.dirty = true;
    this.draw();
  }

  play() { if (!this.raf && this.visible) this.raf = requestAnimationFrame(this.frame); }
  frame() {
    this.raf = 0;
    if (!this.visible) return;
    this.update();
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** The camera from the section's scroll: walk in with the zoom, then turn, pausing at every gig. */
  update() {
    // the section's place on screen, measured every frame: the page above it and the section's own
    // height (set by work.js) can change after load. Same range as work.js's scroll timeline.
    const vh = window.innerHeight, r = this.el.getBoundingClientRect();
    const p = clamp((vh * 0.25 - r.top) / Math.max(1, r.height - exitLength() - vh * 0.75), 0, 1);
    this.state = clamp(parseFloat(this.scene?.style.getPropertyValue('--state')) || 0, 0, 1);
    const u = clamp((p - CONFIG.turnFrom) / (CONFIG.turnTo - CONFIG.turnFrom), 0, 1);
    const s = u * CONFIG.slots, k = Math.floor(s), fr = s - k;
    const yaw = (k + fr - (CONFIG.dwell * Math.sin(TAU * fr)) / TAU) * SLOT;
    const z = lerp(CONFIG.start, 0, smooth(this.state));
    const kk = this.reduced.matches || !this.cam.set ? 1 : CONFIG.smooth;
    let dz = (z - this.cam.z) * kk, dy = (yaw - this.cam.yaw) * kk;
    if (Math.abs(z - this.cam.z) < 0.002) dz = z - this.cam.z; // arrive, rather than creep for ever
    if (Math.abs(yaw - this.cam.yaw) < 0.0002) dy = yaw - this.cam.yaw;
    this.cam.set = true;
    if (dz || dy || this.lastState !== this.state) this.dirty = true;
    this.lastState = this.state;
    this.cam.z += dz; this.cam.yaw += dy;
  }

  /** World point to camera space: [right, up, forward]. */
  toView(p) { const m = this.view; return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
  proj(v) { return [this.W / 2 + (this.f * v[0]) / v[2], this.H / 2 - (this.f * v[1]) / v[2]]; }

  bind(unit, tex, loc) { const { gl } = this; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit); }

  draw() {
    const { gl, W, H } = this, now = performance.now();
    if (!W || this.lost || !this.loading || !(this.dirty || this.fading)) return;
    this.dirty = false;
    this.fading = this.prints.some(pr => pr.shown && pr.ready < 1);
    const { yaw } = this.cam, cz = Math.abs(wrap(yaw)) < 0.03 ? this.cam.z : 0; // turning only happens in the middle of the room
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const R = [cy, 0, sy], U = [-sy * SP, CP, cy * SP], F = [sy * CP, SP, -cy * CP], e = [0, CONFIG.eye, cz];
    this.view = new Float32Array([R[0], U[0], F[0], 0, R[1], U[1], F[1], 0, R[2], U[2], F[2], 0, -dot(R, e), -dot(U, e), -dot(F, e), 1]);
    const near = 0.05, far = 30;
    this.cameraNow = { R, U, F, e, yaw, cz, lens: [(2 * this.f) / W, (2 * this.f) / H, (far + near) / (far - near), (-2 * far * near) / (far - near)] };
    this.shade = lerp(0.3, 0.52, this.night);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const bg = lerp(0.72, 0.13, this.night);
    gl.clearColor(bg, bg * 0.96, bg * 0.9, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.night < 1) this.drawRoom(this.sets.day, 1, now);
    if (this.night > 0) this.drawRoom(this.sets.night, this.night, now);
    this.drawPrints(now);
  }

  common(u, alpha) {
    const { gl, cameraNow: c } = this;
    gl.uniform3fv(u.right, c.R); gl.uniform3fv(u.up, c.U); gl.uniform3fv(u.fwd, c.F); gl.uniform2f(u.lens, c.lens[0], c.lens[1]);
    gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.shade, this.shade); gl.uniform2f(u.screen, this.canvas.width, this.canvas.height);
  }

  drawRoom(set, alpha, now) {
    if (!set) return;
    const { gl } = this, { cz } = this.cameraNow, n = CONFIG.walk.steps - 1;
    // walking in: the two steps you are between (or, while they load, the closest there are)
    let walked = false;
    if (cz > 0) {
      const at = clamp((1 - cz / CONFIG.start) * n, 0, n), i = Math.min(n - 1, Math.floor(at));
      const ok = k => k >= 0 && k <= n && set.walk[k].loaded && this.depths[k]?.loaded;
      let a = i, b = i + 1;
      while (a >= 0 && !ok(a)) a--;
      while (b <= n && !ok(b)) b++;
      if (a < 0) a = b; if (b > n) b = a;
      if (ok(a) && ok(b)) {
        walked = true;
        const { p, u } = this.walkProg, z = k => CONFIG.start * (1 - k / n), wide = CONFIG.walk.tan;
        const pics = [this.upload(set.walk[a]), this.upload(set.walk[b]), this.upload(this.depths[a], { depth: true }), this.upload(this.depths[b], { depth: true })];
        gl.useProgram(p); this.common(u, alpha);
        ['mapA', 'mapB', 'depthA', 'depthB'].forEach((name, k) => this.bind(k, pics[k], u[name]));
        gl.uniform3f(u.eye, 0, CONFIG.eye, cz); gl.uniform2f(u.wide, wide[0], wide[1]);
        gl.uniform3f(u.at, z(a), z(b), a === b ? 0 : smooth(clamp((at - a) / (b - a), 0, 1)));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      // keep the steps around you, and have the next one ready before you get there
      set.walk.forEach((pic, k) => { if (Math.abs(k - at) > 3.2) { this.drop(pic); this.drop(this.depths[k]); } });
      const next = [i + 2, i - 1].find(k => ok(k) && !set.walk[k].tex);
      if (next !== undefined) { this.upload(set.walk[next]); this.upload(this.depths[next], { depth: true }); }
    }
    // in the middle: the whole room, sharper where you look; it fades in over the last steps
    const inMiddle = walked ? 1 - smooth(clamp(cz / 0.12, 0, 1)) : 1;
    if (inMiddle <= 0) return;
    const { p, u } = this.turnProg;
    const part = (pic, how, lon, lat, a) => {
      const tex = this.upload(pic, how);
      if (!tex) return;
      gl.useProgram(p); this.common(u, a); this.bind(0, tex, u.map);
      gl.uniform4f(u.part, lon[0] * RAD, lon[1] * RAD, lat[0] * RAD, lat[1] * RAD);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    part(set.room, { mip: true, round: true }, [-180, 180], CONFIG.room.lat, alpha * inMiddle);
    if (this.f * this.dpr < 720) return; // small screens can't show more than that
    const S = CONFIG.slices, name = set === this.sets.day ? 'day' : 'night', half = Math.atan(W2(this) / this.f) / RAD, step = 360 / S.n, over = (S.pad / (S.width - 2 * S.pad)) * step;
    let started = false;
    for (let k = 0; k < S.n; k++) {
      const mid = -180 + (k + 0.5) * step, off = Math.abs(wrap(mid * RAD - this.cameraNow.yaw)) / RAD - step / 2, pic = set.slices[k];
      if (off < half + 34) { if (!pic) set.slices[k] = this.picture(`${CONFIG.images}${name}-s${k}.webp`); } else if (off > half + 70) this.drop(pic);
      if (!pic?.loaded || off > half) { if (pic?.loaded && !pic.tex && off < half + 20 && !started) { this.upload(pic, { mip: true }); started = true; } continue; }
      if (!pic.tex && started) { this.dirty = true; continue; } // one new slice per frame, so nothing catches
      if (!pic.tex) started = true;
      this.upload(pic, { mip: true });
      const t = clamp((now - pic.born) / 260, 0, 1);
      if (t < 1) this.dirty = true;
      part(pic, { mip: true }, [mid - step / 2 - over, mid + step / 2 + over], S.lat, alpha * inMiddle * t);
    }
  }

  drawPrints(now) {
    const { gl, W, cameraNow: c } = this;
    // the gigs: the one in the middle of your view lights up and comes towards you
    const inside = smooth(clamp((this.state - 0.55) / 0.45, 0, 1));
    const fwd = (this.mobile ? CONFIG.print.forwardMobile : CONFIG.print.forward) * inside;
    const list = [];
    for (const pr of this.prints) {
      pr.focus = smooth(clamp(1 - Math.abs(wrap(c.yaw - pr.angle)) / (SLOT * 0.75), 0, 1)) * inside;
      if (pr.shown) pr.ready = this.reduced.matches ? 1 : clamp((now - pr.shown) / 500, 0, 1);
      pr.center = pr.wall.map((v, i) => v + pr.normal[i] * pr.focus * fwd);
      pr.center[1] += (CONFIG.print.focusY - CONFIG.print.y) * pr.focus; // and down a little, to eye level
      const v = this.toView(pr.center);
      pr.depth = v[2];
      const onScreen = v[2] > 0.4 && Math.abs(v[0]) / v[2] < W / 2 / this.f + 1.1 / v[2];
      if (onScreen) list.push(pr); else if (v[2] < -1) this.drop(pr.map);
    }
    list.sort((a, b) => b.depth - a.depth);
    const { p, u } = this.printProg;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.view, false, this.view); gl.uniform4fv(u.lens, c.lens);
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
      if (pr.map?.loaded) this.upload(pr.map, { mip: true });
      this.bind(0, pr.map?.tex || null, u.map);
      quad(pr, pr.wall, 0.62 - 0.25 * pr.focus);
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

  /** Number, name and a hint under the gig in front of you. */
  caption(pr, b) {
    const { cap } = this, a = pr ? clamp((pr.focus - 0.5) / 0.25, 0, 1) * clamp((this.state - 0.85) / 0.15, 0, 1) : 0;
    if (a !== this.capAlpha) { cap.style.opacity = a; cap.style.visibility = a ? '' : 'hidden'; this.capAlpha = a; }
    if (!a) return;
    if (this.capOf !== pr) { this.capOf = pr; cap.children[0].textContent = `${pad2(this.prints.indexOf(pr) + 1)} / ${pad2(this.prints.length)}`; cap.children[1].textContent = pr.caption || ''; }
    cap.style.transform = `translate(-50%,0) translate(${((b[2][0] + b[3][0]) / 2).toFixed(1)}px,${(Math.max(b[2][1], b[3][1]) + 16).toFixed(1)}px)`;
  }

  hitTest(e) {
    if (!this.hit) return null;
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const x = ((e.clientX - r.left) / r.width) * this.W, y = ((e.clientY - r.top) / r.height) * this.H, q = this.hit.quad;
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

const W2 = room => room.W / 2;

const section = document.querySelector('.s-work');
const canvas = section?.querySelector('.js-room');
if (canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (gl) window.gigsRoom = new GigsRoom(section, canvas, gl);
  else import('./gigs-room-drawn.js');
}
