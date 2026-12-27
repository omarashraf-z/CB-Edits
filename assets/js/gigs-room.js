/**
 * Gigs section: the round studio behind the window, a real 3D room made in Blender (tools/room/room.py).
 *
 * The scroll works as it always did: you come in through the facade's window to the middle of the room,
 * turn a full circle past ten framed gigs, and walk back out. What changed is the room: instead of being
 * drawn line by line, it is one 360-degree render with its real depth, so things nearer to you
 * move more as you walk in. The gigs are live on top: sharp photos in frames; the
 * one in front of you comes forward, lights up, shows its name and opens its project when clicked.
 *
 * Files, in assets/images/room/, for day and night (it follows the switch in the header):
 *   day-room-*.webp, night-room-*.webp   the render from the middle of the room
 *   *-front.webp, *-mid.webp             from the window, and from halfway (walking in)
 *   room|mid|front-depth.png             how far away everything is (the same day and night)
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
  eye: 1.5,                // camera height (the same as in the render)
  start: 4.25,             // camera distance from the middle at the window (the same as in the render)
  mid: 2.1,                // where the halfway render was made
  pitch: -0.04,            // look slightly down
  lat: 42, frontLon: 62,   // how much the renders cover, in degrees (LAT and FRONT_LON in room.py)
  maxDepth: 12.75,         // the largest distance in the depth pictures (red = coarse, green = fine)
  print: { height: 1.5, maxWidth: 1.44, y: 2.13, focusY: 1.7, forward: 0.95, forwardMobile: 1.35 },
  turnFrom: 0.21,          // share of the section's scroll before the camera starts turning…
  turnTo: 0.71,            // …and when it has turned a full circle
  dwell: 0.72,             // 0 = turn evenly, towards 1 = pause longer at each slice
  smooth: 0.12,            // camera smoothing per frame (60 fps)
  maxDpr: 2,
  images: 'assets/images/room/',
};
const TAU = Math.PI * 2, SLOT = TAU / CONFIG.slots, RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ── shaders ──
const ROOM_VS = `#version 300 es
in vec2 uv; out vec2 p; void main() { p = uv * 2. - 1.; gl_Position = vec4(p, 0., 1.); }`;
// Every pixel looks for the spot in the room it can see, in the two renders you are standing between:
// guess a distance, look up how far the room really is in that direction, correct, repeat.
const ROOM_FS = `#version 300 es
precision highp float;
uniform sampler2D mapA, mapB, depthA, depthB; uniform vec3 eye, right, up, fwd; uniform vec2 lens;
uniform vec3 keyA, keyB; // z of the render, half its width and height in radians
uniform float mixB;      // 0 = all A, 1 = all B
uniform float alpha;     // for the cross-fade between day and night
in vec2 p; out vec4 color;
vec2 place(vec3 q, vec3 k) { return vec2(atan(q.x, -q.z) / k.y, -asin(clamp(q.y / length(q), -1., 1.)) / k.z) * .5 + .5; }
vec3 pick(sampler2D m, vec2 uv) { // the seam behind you would show without this
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= round(dx.x); dy.x -= round(dy.x); return textureGrad(m, uv, dx, dy).rgb;
}
// returns the place in the render, how far off the match is, and how far away it lies
vec4 find(sampler2D depth, vec3 k, vec3 ray, float t) {
  vec3 o = vec3(0., eye.y, k.x) - eye; vec2 uv; float off = 0.;
  for (int i = 0; i < 18; i++) {
    vec3 q = ray * t - o; uv = place(q, k);
    float d = textureLod(depth, uv, 0.).r; off = d - length(q);
    float n = dot(o + normalize(q) * d, ray); t = max(.2, mix(t, n, i < 4 ? 1. : i < 11 ? .55 : .3));
  }
  return vec4(uv, abs(off) / t, t);
}
void main() {
  vec3 ray = normalize(fwd + right * p.x / lens.x + up * p.y / lens.y);
  if (eye.z < .004) { color = vec4(pick(mapA, place(ray, keyA)), 1.) * alpha; return; }
  vec4 a = find(depthA, keyA, ray, 1.4), a2 = find(depthA, keyA, ray, 6.); if (a.z > .02) a = a2;
  vec4 b = find(depthB, keyB, ray, 1.4), b2 = find(depthB, keyB, ray, 6.); if (b.z > .02) b = b2;
  vec2 e = abs(b.xy - .5); float inside = step(max(e.x, e.y), .499);
  float wa = (1. - mixB) * (1. - smoothstep(.012, .05, a.z)) + .0004 / (.002 + a.z);
  float wb = (mixB * (1. - smoothstep(.012, .05, b.z)) + .0004 / (.002 + b.z)) * inside;
  // where the two disagree, the nearer thing is the one you'd see
  float okA = 1. - smoothstep(.012, .05, a.z), okB = (1. - smoothstep(.012, .05, b.z)) * inside;
  wb *= 1. - okA * smoothstep(.04, .12, 1. - a.w / b.w); wa *= 1. - okB * smoothstep(.04, .12, 1. - b.w / a.w);
  wa += okA * smoothstep(.04, .12, 1. - a.w / b.w); wb += okB * smoothstep(.04, .12, 1. - b.w / a.w);
  color = vec4((pick(mapA, a.xy) * wa + pick(mapB, b.xy) * wb) / (wa + wb), 1.) * alpha;
}`;
const QUAD_VS = `
attribute vec2 uv; uniform vec3 a, b, c; uniform mat4 view; uniform vec4 lens; varying vec2 v;
void main() { v = uv; vec4 q = view * vec4(a + b * uv.x + c * uv.y, 1.); gl_Position = vec4(q.xy * lens.xy, q.z * lens.z + lens.w, q.z); }`;
// one shader for a framed photo: soft shadow on the wall, black frame, white mount, photo
const PRINT_FS = `
precision highp float; uniform sampler2D map; uniform vec2 size; uniform float lit, ready, shadow, frame, mount, base; varying vec2 v;
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
void main() {
  vec2 p = (v - .5) * (size + .7);
  if (shadow > 0.) { float d = box(p + vec2(0., .05 + lit * .06), size * .5 - .02); gl_FragColor = vec4(0., 0., 0., shadow * (1. - smoothstep(-.02, .1 + lit * .22, d))); return; }
  float o = box(p, size * .5); if (o > 0.) discard;
  float i = -o; vec3 col;
  if (i < frame) { float e = i / frame; col = vec3(.035, .032, .03) + .05 * smoothstep(.75, 1., 1. - abs(e - .18) * 5.); col *= .7 + .6 * lit; }
  else if (i < frame + mount) { float s = smoothstep(0., .012, i - frame); col = vec3(.86, .83, .78) * mix(.62, 1., s) * mix(base, 1., lit); }
  else {
    vec2 inner = size - 2. * (frame + mount); vec2 t = p / inner + .5; float s = smoothstep(0., .008, i - frame - mount);
    col = mix(vec3(.2), texture2D(map, vec2(t.x, 1. - t.y)).rgb, ready) * mix(.7, 1., s) * mix(base, 1., lit);
  }
  col += vec3(1., .9, .75) * .05 * lit * smoothstep(.2, 1., v.y);
  gl_FragColor = vec4(col, 1.);
}`;

class GigsRoom {
  constructor(section, canvas, gl) {
    Object.assign(this, { el: section, canvas, gl });
    this.scene = section.querySelector('.js-scene');
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    // names and hints are ordinary 2D text over the room
    this.text = document.createElement('canvas');
    this.text.className = 's__room';
    canvas.after(this.text);
    this.ctx = this.text.getContext('2d');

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
    this.frame = this.frame.bind(this);
    this.night = isNight() ? 1 : 0; // 0 = day … 1 = night, in between while it fades
    this.setup();
    this.resize();
    document.addEventListener('themechange', () => this.change());
    new ResizeObserver(() => this.resize()).observe(canvas);
    // start fetching the room a couple of screens before it is reached
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { this.load(); o.disconnect(); } }, { rootMargin: '250% 0px' }).observe(section);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.play(); }).observe(section);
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
    this.roomProg = program(ROOM_VS, ROOM_FS);
    this.printProg = program(QUAD_VS, PRINT_FS);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // the renders, from the middle of the room to the window
    this.keys = [{ z: 0, lon: 180 }, { z: CONFIG.mid, lon: CONFIG.frontLon }, { z: CONFIG.start, lon: CONFIG.frontLon }];
    this.sets = {}; // the pictures for day and night, in the same order
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  }

  /** @param how {mip, depth}: shrinks smoothly / holds distances instead of colours */
  texture(src, how = {}) {
    const { gl } = this;
    const t = { tex: gl.createTexture(), ready: false };
    t.done = new Promise(res => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const up = () => {
          if (this.lost) return res();
          const data = how.depth && this.distances(img);
          gl.bindTexture(gl.TEXTURE_2D, t.tex);
          if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, img.naturalWidth, img.naturalHeight, 0, gl.RED, gl.FLOAT, data);
          else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
          const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
          if (how.mip) { gl.generateMipmap(gl.TEXTURE_2D); if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, how.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, how.round ? gl.REPEAT : gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          t.ready = true; t.w = img.naturalWidth; t.h = img.naturalHeight; this.dirty = true;
          res(t);
        };
        // decode off the main thread first, so the scroll doesn't catch while a big picture arrives
        (img.decode ? img.decode() : Promise.resolve()).then(up, up);
      };
      img.onerror = () => res();
      img.src = src;
    });
    return t;
  }

  /** The depth pictures back to metres: red = coarse steps, green = fine ones. */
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
    ['room', 'mid', 'front'].forEach((name, i) => { this.keys[i].depth = this.texture(`${CONFIG.images}${name}-depth.png`, { depth: true, round: !i }); });
    this.loadSet(isNight() ? 'night' : 'day');
    for (const pr of this.prints) {
      if (!pr.src) continue;
      pr.map = this.texture(pr.src, { mip: true });
      pr.map.done.then(t => {
        if (!t) return;
        const aspect = t.w / t.h;
        pr.h = CONFIG.print.height; pr.w = pr.h * aspect;
        if (pr.w > CONFIG.print.maxWidth) { pr.w = CONFIG.print.maxWidth; pr.h = pr.w / aspect; }
        pr.shown = performance.now();
      });
    }
  }

  /** The pictures for day or night: a quick small one of the room first, then the sharp one. */
  loadSet(name) {
    if (this.sets[name]) return this.sets[name].first;
    const { gl } = this, url = `${CONFIG.images}${name}-`, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const set = this.sets[name] = ['room-2k', 'mid', 'front'].map((f, i) => this.texture(`${url}${f}.webp`, { mip: true, round: !i }));
    set.first = Promise.all(set.map(t => t.done));
    const size = max >= 8192 && window.innerWidth * (window.devicePixelRatio || 1) > 1100 ? '8k' : max >= 4096 ? '4k' : null;
    if (size) set.first.then(() => { const t = this.texture(`${url}room-${size}.webp`, { mip: true, round: true }); t.done.then(() => { if (t.ready) { gl.deleteTexture(set[0].tex); set[0] = t; this.dirty = true; } }); });
    return set.first;
  }

  /** Day to night and back: get the other set, then cross-fade with the rest of the page. */
  change() {
    if (!this.loading) { this.night = isNight() ? 1 : 0; return; }
    const to = isNight() ? 1 : 0;
    this.loadSet(to ? 'night' : 'day').then(() => {
      if ((isNight() ? 1 : 0) !== to) return;
      const from = this.night, t0 = performance.now(), ms = this.reduced.matches ? 1 : 900;
      const step = now => {
        const t = clamp((now - t0) / ms, 0, 1);
        if ((isNight() ? 1 : 0) !== to) return;
        this.night = lerp(from, to, smooth(t)); this.dirty = true;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  resize() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (!W || !H) return;
    this.W = W; this.H = H; this.mobile = W <= 767;
    this.dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
    for (const c of [this.canvas, this.text]) { c.width = Math.round(W * this.dpr); c.height = Math.round(H * this.dpr); }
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
    const dz = (z - this.cam.z) * kk, dy = (yaw - this.cam.yaw) * kk;
    this.cam.set = true;
    if (Math.abs(dz) > 1e-5 || Math.abs(dy) > 1e-6 || this.lastState !== this.state) this.dirty = true;
    this.lastState = this.state;
    this.cam.z += dz; this.cam.yaw += dy;
  }

  /** World point to camera space: [right, up, forward]. */
  toView(p) { const m = this.view; return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
  proj(v) { return [this.W / 2 + (this.f * v[0]) / v[2], this.H / 2 - (this.f * v[1]) / v[2]]; }

  draw() {
    const { gl, W, H, dpr } = this;
    const fading = this.prints.some(pr => pr.shown && pr.ready < 1);
    if (!W || this.lost || !this.loading || !(this.dirty || fading)) return;
    this.dirty = false;
    const { yaw } = this.cam, cz = Math.abs(wrap(yaw)) < 0.03 ? this.cam.z : 0; // turning only happens in the middle of the room
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(CONFIG.pitch), cp = Math.cos(CONFIG.pitch);
    const R = [cy, 0, sy], U = [-sy * sp, cp, cy * sp], F = [sy * cp, sp, -cy * cp], e = [0, CONFIG.eye, cz];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    this.view = new Float32Array([R[0], U[0], F[0], 0, R[1], U[1], F[1], 0, R[2], U[2], F[2], 0, -dot(R, e), -dot(U, e), -dot(F, e), 1]);
    const near = 0.05, far = 30;
    const lens = [(2 * this.f) / W, (2 * this.f) / H, (far + near) / (far - near), (-2 * far * near) / (far - near)];

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.05, 0.045, 0.04, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(loc, unit); };

    // the room, from the two renders you are standing between
    const K1 = this.keys[1], walking = cz > 0.004 && Math.abs(wrap(yaw)) < 0.03, i = cz < K1.z ? 0 : 1, A = this.keys[i], B = this.keys[i + 1];
    const room = (set, alpha) => {
      const a = set?.[i], b = set?.[i + 1];
      if (alpha <= 0 || !a?.ready || (walking && !(b.ready && A.depth?.ready && B.depth?.ready))) return;
      const { p, u } = this.roomProg, key = k => [k.z, k.lon * RAD, CONFIG.lat * RAD];
      gl.useProgram(p);
      bind(0, a, u.mapA); bind(1, b.ready ? b : a, u.mapB);
      if (A.depth?.ready) bind(2, A.depth, u.depthA);
      if (B.depth?.ready) bind(3, B.depth, u.depthB);
      gl.uniform3fv(u.eye, e); gl.uniform3fv(u.right, R); gl.uniform3fv(u.up, U); gl.uniform3fv(u.fwd, F); gl.uniform2f(u.lens, lens[0], lens[1]);
      gl.uniform3fv(u.keyA, key(A)); gl.uniform3fv(u.keyB, key(B)); gl.uniform1f(u.alpha, alpha);
      gl.uniform1f(u.mixB, smooth(clamp(((cz - A.z) / (B.z - A.z) - 0.25) / 0.5, 0, 1)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (this.night < 1) room(this.sets.day, 1);
    room(this.sets.night, this.night);

    // the gigs: the one in the middle of your view lights up and comes towards you
    const inside = smooth(clamp((this.state - 0.55) / 0.45, 0, 1));
    const fwd = (this.mobile ? CONFIG.print.forwardMobile : CONFIG.print.forward) * inside;
    const list = [];
    for (const pr of this.prints) {
      pr.focus = smooth(clamp(1 - Math.abs(wrap(yaw - pr.angle)) / (SLOT * 0.75), 0, 1)) * inside;
      if (pr.shown) pr.ready = this.reduced.matches ? 1 : clamp((performance.now() - pr.shown) / 500, 0, 1);
      const o = pr.focus * fwd;
      pr.center = pr.wall.map((v, i) => v + pr.normal[i] * o);
      pr.center[1] += (CONFIG.print.focusY - CONFIG.print.y) * pr.focus; // and down a little, to eye level
      pr.depth = this.toView(pr.center)[2];
      if (pr.depth > 0.4) list.push(pr);
    }
    list.sort((a, b) => b.depth - a.depth);
    const q = this.printProg.u;
    gl.useProgram(this.printProg.p);
    gl.uniformMatrix4fv(q.view, false, this.view); gl.uniform4fv(q.lens, lens);
    const quad = (pr, c, shadow) => {
      const border = 0.028 + 0.045, w = pr.w + border * 2, h = pr.h + border * 2, bw = w + 0.7, bh = h + 0.7;
      pr.ow = w; pr.oh = h;
      gl.uniform3f(q.a, c[0] - (pr.right[0] * bw) / 2, c[1] - bh / 2, c[2] - (pr.right[2] * bw) / 2);
      gl.uniform3f(q.b, pr.right[0] * bw, 0, pr.right[2] * bw); gl.uniform3f(q.c, 0, bh, 0);
      gl.uniform2f(q.size, w, h); gl.uniform1f(q.lit, pr.focus); gl.uniform1f(q.shadow, shadow); gl.uniform1f(q.ready, pr.map?.ready ? pr.ready : 0);
      gl.uniform1f(q.base, lerp(0.82, 0.5, this.night)); gl.uniform1f(q.frame, 0.028); gl.uniform1f(q.mount, 0.045);
      if (pr.map) bind(0, pr.map, q.map);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    let best = null;
    for (const pr of list) {
      quad(pr, pr.wall, 0.62 - 0.25 * pr.focus);
      quad(pr, pr.center, 0);
      if (pr.focus > 0.55 && (!best || pr.focus > best.focus)) best = pr;
    }

    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${lerp(0.26, 0.5, this.night).toFixed(2)})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    this.hit = null;
    if (best) {
      const corner = (a, b) => this.proj(this.toView([best.center[0] + best.right[0] * a * best.ow / 2, best.center[1] + b * best.oh / 2, best.center[2] + best.right[2] * a * best.ow / 2]));
      const poly = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
      if (this.state > 0.9) this.hit = { quad: poly, print: best };
      this.drawCaption(best, poly);
    }
  }

  /** Number, name and a hint under the gig in front of you. */
  drawCaption(pr, b) {
    const { ctx, W } = this;
    const a = clamp((pr.focus - 0.5) / 0.25, 0, 1) * clamp((this.state - 0.85) / 0.15, 0, 1);
    if (a <= 0) return;
    const x = (b[2][0] + b[3][0]) / 2, y = Math.max(b[2][1], b[3][1]) + 18;
    const i = this.prints.indexOf(pr), size = clamp(W * 0.023, 22, 36), pad = n => String(n).padStart(2, '0');
    const mono = '700 11px "Space Mono", ui-monospace, monospace';
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 14;
    ctx.letterSpacing = '1.3px';
    ctx.font = mono; ctx.fillStyle = 'rgba(242,238,230,.75)';
    ctx.fillText(`${pad(i + 1)} / ${pad(this.prints.length)}`, x, y);
    ctx.fillText('VIEW PROJECT \u2197', x, y + 28 + size);
    ctx.letterSpacing = `${-size * 0.05}px`;
    ctx.font = `900 ${size}px "ZT Nature", "Helvetica Neue", Arial, sans-serif`; ctx.fillStyle = '#f2eee6';
    ctx.fillText(pr.caption || '', x, y + 19);
    ctx.restore();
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

const section = document.querySelector('.s-work');
const canvas = section?.querySelector('.js-room');
if (canvas) {
  const opts = { alpha: false, antialias: true, powerPreference: 'high-performance' };
  const test = document.createElement('canvas').getContext('webgl2');
  const ok = !!test;
  test?.getExtension('WEBGL_lose_context')?.loseContext();
  if (ok) {
    const gl = canvas.getContext('webgl2', opts);
    window.gigsRoom = new GigsRoom(section, canvas, gl);
  } else import('./gigs-room-drawn.js');
}
