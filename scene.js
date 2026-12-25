import * as T from './vendor/three.js';

const canvas = document.querySelector('#scene');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

/* The climb runs from START to TOP metres, more or less. */
const START = 3, TOP = 47;

/* ---------- noise ---------- */
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  const at = (i, j, k) => hash(X + i, Y + j, Z + k);
  return lerp(
    lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v),
    lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w) * 2 - 1;
}
let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

/* ---------- materials ---------- */
const steps = new T.DataTexture(new Uint8Array([118, 118, 178, 255, 255]), 5, 1, T.RedFormat);
steps.minFilter = steps.magFilter = T.NearestFilter; steps.needsUpdate = true;
const toon = (color, more) => new T.MeshToonMaterial({ color, gradientMap: steps, ...more });
const inkCache = {};
const ink = w => inkCache[w] ??= Object.assign(new T.MeshBasicMaterial({ color: '#2a2230', side: T.BackSide }), {
  onBeforeCompile: s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); },
  customProgramCacheKey: () => 'ink' + w });
function part(geo, color, { at, turn, size, line = .018, into } = {}) {
  const m = new T.Mesh(geo, color.isMaterial ? color : toon(color));
  if (at) m.position.set(...at); if (turn) m.rotation.set(...turn); if (size) m.scale.set(...size);
  m.castShadow = m.receiveShadow = true;
  if (line) m.add(new T.Mesh(geo, ink(line)));
  into?.add(m); return m;
}
const box = (w, h, d, r = .05) => new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const ball = (r, w = 20, h = 14) => new T.SphereGeometry(r, w, h);
const tube = (a, b, h, n = 18) => new T.CylinderGeometry(a, b, h, n);

/* ---------- stage ---------- */
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene();
scene.fog = new T.Fog('#ffd9ae', 26, 125);
const camera = new T.PerspectiveCamera(28, 1, .5, 400);
const sun = new T.DirectionalLight('#fff', 2.6), fill = new T.HemisphereLight('#fff', '#8a6a78', 1.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
scene.add(sun, sun.target, fill);

/* Sky from morning to night. Panels carry the text, so the colours can go where they like. */
const hours = [
  { t: 0,   top: '#6fb7bd', low: '#ffe0ae', sun: '#ffe3b8', glow: '#9fb3b0', power: 2.7, fill: 1.55 },
  { t: .38, top: '#5aa9cf', low: '#d9efe6', sun: '#fff3dc', glow: '#a9c4c4', power: 2.9, fill: 1.7 },
  { t: .7,  top: '#e08a6d', low: '#ffd08a', sun: '#ffc182', glow: '#b88a8c', power: 2.8, fill: 1.35 },
  { t: .85, top: '#5b4a80', low: '#ee8f7c', sun: '#ff9d7c', glow: '#80668f', power: 2.0, fill: 1.2 },
  { t: 1,   top: '#131c40', low: '#435a8c', sun: '#a9bdf0', glow: '#46578a', power: 1.5, fill: 1.0 },
].map(h => ({ ...h, top: new T.Color(h.top), low: new T.Color(h.low), sun: new T.Color(h.sun), glow: new T.Color(h.glow) }));
const skyMat = new T.ShaderMaterial({
  depthWrite: false, depthTest: false, fog: false,
  uniforms: { top: { value: new T.Color() }, low: { value: new T.Color() }, stars: { value: 0 }, time: { value: 0 }, ratio: { value: 1 }, orb: { value: new T.Color() }, orbAt: { value: V() } },
  vertexShader: 'varying vec2 p; void main(){ p = uv; gl_Position = vec4(position.xy * 2., 1., 1.); }',
  fragmentShader: `varying vec2 p; uniform vec3 top, low, orb, orbAt; uniform float stars, time, ratio;
    float h(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      float wave = sin(p.x * 7.) * .012 + sin(p.x * 17. + 2.) * .006;
      float b = clamp((p.y + wave - .3) / .7, 0., 1.);
      vec3 c = mix(low, top, floor(b * 7.) / 6. * .75 + b * .25);
      float d = length((p - orbAt.xy) * vec2(ratio, 1.));
      c = mix(c, mix(c, orb, .3), step(d, orbAt.z * 1.55)); c = mix(c, orb, step(d, orbAt.z));
      vec2 g = p * vec2(ratio, 1.) * 26., i = floor(g), o = vec2(h(i), h(i + 9.)) * .7 + .15;
      float s = step(.72, h(i + 3.)) * step(length(fract(g) - o), .035 + .03 * h(i + 5.));
      c = mix(c, vec3(1., .95, .85), s * stars * (.65 + .35 * sin(time * 1.5 + h(i) * 40.)) * smoothstep(.3, .55, p.y));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` });
const sky = new T.Mesh(new T.PlaneGeometry(1, 1), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

/* ---------- limestone ---------- */
const face = (y, z) => .5 * noise(y * .32, z * .35, 3) + .24 * noise(y * .95, z * .8, 9) + .09 * noise(y * 2.6, z * 2.4, 5) + .16 * Math.round(noise(y * .55, 0, 21) * 2);
function shell(across, up, point, paint) {
  const pos = [], col = [], c = new T.Color(), n = V(), e = V();
  const tri = (a, b, d) => {
    n.subVectors(b, a).cross(e.subVectors(d, a)).normalize();
    paint(c, (a.x + b.x + d.x) / 3, (a.y + b.y + d.y) / 3, (a.z + b.z + d.z) / 3, n);
    for (const v of [a, b, d]) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  };
  const grid = []; for (let j = 0; j <= up; j++) { grid.push([]); for (let i = 0; i <= across; i++) grid[j].push(point(i / across, j / up)); }
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) {
    const a = grid[j][i], b = grid[j][i + 1], d = grid[j + 1][i], f = grid[j + 1][i + 1];
    if ((i + j) % 2) { tri(a, b, f); tri(a, f, d); } else { tri(a, b, d); tri(b, f, d); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}
const bands = ['#ddcfba', '#d3c3ad', '#e4d8c4', '#cbbaa7', '#d9c8ae', '#d2c4b3'].map(c => new T.Color(c)), dark = new T.Color('#a08c86'), moss = new T.Color('#9fae74'), rust = new T.Color('#d3a27c');
const rock = new T.Mesh(shell(128, 330, (s, t) => {
  const y = t * (TOP + 14) - 14; const a = s * 23 - 9;
  if (a <= 0) return V(face(y, a), y, a);
  const x0 = face(y, 0), out = Math.min(1, a / 1.5);
  return V(x0 + a, y, out * (.75 * noise(a * .4, y * .38, 40) + .3 * noise(a * 1.2, y * 1.1, 50) + .15 * Math.round(noise(3, y * .55, 21) * 2)) - .25 * out);
}, (c, x, y, z, n) => {
  c.copy(bands[Math.floor((y + noise(x * .3, z * .3, 8) * .7) * .62 + 90) % 6]);
  const patch = noise(x * .7 + z * .7, y * .45, 70);
  c.lerp(rust, .55 * smooth((patch - .05) / .5)); if (noise(x * 3 + z * 3, y * 3.4, 30) > .6) c.lerp(dark, .6);
  if (n.y > .62 && patch < .25) c.lerp(moss, .7);
  c.offsetHSL(0, 0, (hash(x * 9 | 0, y * 9 | 0, 1) - .5) * .014);
}), toon('#fff', { vertexColors: true, side: T.DoubleSide }));
rock.castShadow = rock.receiveShadow = true; scene.add(rock);

/* grassy summit */
const grass = new T.Mesh(shell(30, 14, (s, t) => { const x = s * 15, z = 1 - t * 10; return V(x + face(TOP, z) - .15 * (s === 0), TOP + (s === 0 || t === 0 ? -.35 : .12 * noise(x, z, 2)), z); }, (c, x, y, z) => c.set(noise(x, z, 6) > .1 ? '#8fa862' : '#a5b56c')), toon('#fff', { vertexColors: true, side: T.DoubleSide }));
grass.receiveShadow = true; scene.add(grass);

/* plants that sway */
const plants = [];
function tuft(x, y, z, s = 1, color = '#7f9c55') {
  const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.userData.phase = rnd(0, 6);
  for (let i = 0; i < 6; i++) part(new T.ConeGeometry(.045, rnd(.35, .6), 5), i % 2 ? color : '#a3b565', { at: [rnd(-.14, .14), .2, rnd(-.1, .1)], turn: [rnd(-.5, .5), 0, rnd(-.6, .6)], line: .012, into: g });
  scene.add(g); plants.push(g);
}
function agave(x, y, z, s) {
  const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.userData.phase = rnd(0, 6);
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, l = new T.Group(); l.rotation.set(0, a, 0); part(new T.ConeGeometry(.075, .62, 5), i % 3 ? '#6fa08e' : '#8db8a0', { at: [.2, .22, 0], turn: [0, 0, -.72], line: .012, into: l }); g.add(l); }
  scene.add(g); plants.push(g);
}
for (let y = -4; y < TOP - 1; y += rnd(1.3, 2.4)) { const x = rnd(1, 6); tuft(face(y, 0) + x, y, .42, rnd(.6, 1)); if (rnd() > .55) tuft(face(y + .6, -1.4) - .05, y + .6, -1.4, .6); }
for (let i = 0; i < 9; i++) tuft(rnd(.6, 8), TOP + .05, rnd(-4, .5), rnd(.7, 1.2));

/* ---------- hill country ---------- */
const land = new T.Group(); scene.add(land);
const river = z => -9 + 9 * Math.sin(z * .055 + 1.2);
const height = (x, z) => {
  const far = clamp((-z - 14) / 80), bank = Math.abs(x - river(z));
  return (3 + 9 * far) * (.55 + .55 * noise(x * .05, z * .06, 1)) + 1.5 * noise(x * .16, z * .17, 4) + 3.2 - 7.4 * (1 - smooth((bank - 2.6) / 5));
};
const greens = ['#6f9a63', '#8bab66', '#5c8a68', '#a7b56a'].map(c => new T.Color(c)), bankCol = new T.Color('#e3cda0');
const hills = new T.Mesh(shell(170, 120, (s, t) => { const z = -10 - t * 95, x = (s - .5) * (90 + t * 110); return V(x, height(x, z), z); }, (c, x, y, z) => {
  c.copy(greens[Math.floor((noise(x * .07, z * .07, 12) * .5 + .5) * 3.99)]); if (y < .75 + noise(x * .3, z * .3, 2) * .2) c.copy(bankCol);
}), toon('#fff', { vertexColors: true, side: T.DoubleSide })); land.add(hills);
const water = new T.Mesh(new T.PlaneGeometry(240, 120), new T.MeshBasicMaterial({ color: '#58b0b8' })); water.rotation.x = -Math.PI / 2; water.position.set(0, .2, -65); land.add(water);

/* live oaks and cedars */
const dummy = new T.Object3D(), spots = [];
while (spots.length < 520) { const z = -13 - rnd() ** 1.4 * 78, x = rnd(-.5, .5) * (70 + -z * 1.1), y = height(x, z); if (y > 1.7) spots.push([x, y, z, rnd(.55, 1.25)]); }
const crowns = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), toon('#fff'), spots.length * 2), rims = new T.InstancedMesh(crowns.geometry, ink(.07), spots.length * 2);
const leaf = ['#3f7257', '#4f8359', '#6d9a55', '#356457'].map(c => new T.Color(c));
spots.forEach(([x, y, z, s], i) => [0, 1].forEach(k => {
  dummy.position.set(x + (k ? s * .75 : 0), y + s * (k ? .55 : .8), z + k * .2); dummy.scale.set(s * (k ? .75 : 1), s * (k ? .62 : .85), s * (k ? .75 : 1)); dummy.rotation.y = i; dummy.updateMatrix();
  crowns.setMatrixAt(i * 2 + k, dummy.matrix); rims.setMatrixAt(i * 2 + k, dummy.matrix); crowns.setColorAt(i * 2 + k, leaf[(i + k) % 4]);
})); crowns.frustumCulled = rims.frustumCulled = false; land.add(crowns, rims);

/* the 360 bridge */
{ const b = new T.Group(), z = -40, steel = toon('#a8583c'); b.position.set(river(z), 2.6, z); b.rotation.y = .32; land.add(b);
  for (const k of [-.7, .7]) part(new T.TorusGeometry(9, .27, 8, 40, Math.PI), steel, { at: [0, -.6, k], size: [1, .62, 1], line: .06, into: b });
  part(box(27, .4, 2, .1), steel, { at: [0, 1.2, 0], line: .06, into: b });
  for (let i = -7; i <= 7; i++) { const top = Math.sqrt(1 - (i * 1.1 / 9) ** 2) * 9 * .62 - .6; if (top > 1.4) for (const k of [-.7, .7]) part(tube(.06, .06, top - 1.2, 6), steel, { at: [i * 1.1, (top + 1.2) / 2, k], line: 0, into: b }); }
}

/* clouds, birds */
const clouds = [], white = toon('#fff', { fog: false, emissive: '#fff', emissiveIntensity: .12 });
for (let i = 0; i < 9; i++) {
  const g = new T.Group(), n = 4 + i % 3; g.position.set(-62 + i * 15, rnd(20, 36), rnd(-100, -80));
  for (let k = 0; k < n; k++) { const s = rnd(1.4, 2.8) * (1 - Math.abs(k - (n - 1) / 2) * .16); const m = new T.Mesh(ball(1, 18, 12), white); m.position.set((k - n / 2) * 2.3, s * .4, rnd(-.6, .6)); m.scale.set(s * 1.25, s * .8, s); g.add(m); }
  land.add(g); clouds.push(g);
}
const birds = Array.from({ length: 6 }, (_, i) => {
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color: '#39303f', side: T.DoubleSide, fog: false }), geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute([0, 0, .12, 0, 0, -.12, .75, .1, -.05], 3));
  const l = new T.Mesh(geo, m), r = new T.Mesh(geo, m); r.scale.x = -1; g.add(l, r); g.userData = { l, r, i }; land.add(g); return g;
});

/* ---------- Marc ---------- */
const skin = toon('#e9b48f'), shirt = toon('#9ea0b8'), shorts = toon('#5f6b47'), blue = toon('#2f7fc0'), black = toon('#2d2b35'), yellow = toon('#f3c623'), shell_ = toon('#c3c8d6'), orange = toon('#f07a35');
const marc = new T.Group(); scene.add(marc);
const segs = [];
const UP = V(0, 1, 0);
function bone(ra, rb, mat, line = .02) {
  const g = new T.Group(), c = part(tube(rb, ra, 1, 16), mat, { line: 0, into: g }), a = part(ball(ra), mat, { line, into: g }), b = part(ball(rb), mat, { line, into: g });
  const rim = new T.Mesh(tube(rb + line, ra + line, 1, 16), ink(.0001)); g.add(rim); marc.add(g);
  return (p, q) => { const d = q.clone().sub(p), l = d.length(); g.position.copy(p); g.quaternion.setFromUnitVectors(UP, d.normalize()); c.scale.y = rim.scale.y = l; c.position.y = rim.position.y = l / 2; b.position.y = l; };
}
function joint(a, target, l1, l2, pole) {
  const d = target.clone().sub(a); let len = d.length(); const max = (l1 + l2) * .995;
  const end = len > max ? a.clone().addScaledVector(d, max / len) : target; len = Math.min(len, max); d.normalize();
  const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return [a.clone().addScaledVector(d, x).addScaledVector(p, h), end];
}
const torso = new T.Group(); marc.add(torso);
part(ball(.27, 24, 18), shirt, { at: [0, .5, 0], size: [.8, 1.05, 1.08], into: torso });
part(tube(.21, .19, .42, 22), shirt, { at: [0, .24, 0], size: [.85, 1, 1.05], line: .018, into: torso });
part(ball(.215, 22, 16), shorts, { at: [0, -.03, 0], size: [.95, .8, 1.08], into: torso });
part(new T.TorusGeometry(.195, .035, 8, 28), black, { at: [0, .09, 0], turn: [Math.PI / 2, 0, 0], size: [.95, 1.08, 1.6], line: .012, into: torso });
part(tube(.085, .075, .2, 16), '#a79f94', { at: [-.24, -.08, .06], turn: [0, 0, -.12], line: .015, into: torso });
part(tube(.088, .088, .035, 16), '#e9e4da', { at: [-.228, .02, .06], turn: [0, 0, -.12], line: .008, into: torso });
for (const [i, c] of [orange, orange, yellow].entries()) part(new T.TorusGeometry(.045, .013, 6, 14), c, { at: [-.06 + i * .07, -.03 - i * .012, .25], size: [.7, 1.2, 1], line: .007, into: torso });
part(tube(.085, .095, .16, 16), skin, { at: [.02, .82, 0], line: .015, into: torso });

const head = new T.Group(); marc.add(head);
part(ball(.205, 28, 22), skin, { size: [.95, 1.08, .92], into: head });
part(ball(.12, 18, 12), skin, { at: [.08, -.125, 0], size: [1, .72, .95], line: .016, into: head });
part(ball(.036, 12, 10), skin, { at: [.212, -.012, 0], size: [1.1, .9, .8], line: .012, into: head });
for (const k of [-1, 1]) {
  part(ball(.05, 12, 10), skin, { at: [-.03, -.02, k * .185], size: [.8, 1.1, .5], line: .012, into: head });
  part(ball(.021, 10, 8), black, { at: [.178, .03, k * .078], size: [.6, 1.25, 1], line: 0, into: head });
  part(box(.02, .016, .07, .006), '#8a5a3a', { at: [.183, .085, k * .08], turn: [k * .16, 0, 0], line: 0, into: head });
  part(box(.013, .25, .012, .004), black, { at: [.03, -.08, k * .19], turn: [0, 0, .28], line: 0, into: head });
}
part(new T.TorusGeometry(.042, .009, 6, 14, 2.3), '#8a4a3a', { at: [.165, -.1, 0], turn: [Math.PI, Math.PI / 2, -.42], line: 0, into: head });
part(new T.SphereGeometry(.206, 24, 10, 0, 6.284, 1.45, .5), '#a8734a', { at: [-.022, .01, 0], size: [.95, 1.08, .95], line: 0, into: head });
const helmet = new T.Group(); helmet.rotation.z = -.06; head.add(helmet);
part(new T.SphereGeometry(.245, 28, 16, 0, 6.284, 0, 1.45), shell_, { at: [-.015, .035, 0], size: [1.07, 1.05, .98], line: .02, into: helmet });
part(new T.TorusGeometry(.238, .021, 8, 32), black, { at: [-.015, .055, 0], turn: [Math.PI / 2, 0, 0], size: [1.07, .98, 1.4], line: .01, into: helmet });
for (const k of [-1, 1]) for (const x of [-.12, .02]) part(box(.085, .05, .03, .012), black, { at: [x, .165, k * .19], turn: [k * -.62, 0, .3], line: 0, into: helmet });

const limb = {};
for (const s of ['L', 'R']) {
  const hand = new T.Group(), foot = new T.Group(), watch = new T.Group(); marc.add(hand, foot, watch);
  part(ball(.075), skin, { size: [1, .75, .9], line: .017, into: hand });
  for (let i = -1; i < 2; i++) part(ball(.03, 10, 8), skin, { at: [.055, .035, i * .042], size: [1.3, 1, .9], line: .01, into: hand });
  part(box(.32, .13, .15, .06), black, { at: [.05, .01, 0], line: .018, into: foot });
  part(box(.2, .085, .158, .04), yellow, { at: [.085, .042, 0], line: 0, into: foot });
  part(box(.1, .15, .13, .04), yellow, { at: [-.09, .05, 0], line: .015, into: foot });
  part(box(.34, .035, .155, .015), '#1f1d26', { at: [.055, -.055, 0], line: .01, into: foot });
  if (s === 'R') { ['#e5484d', '#f2a33a', '#46a758', '#3e8ed0', '#8b5cc7'].forEach((c, i) => part(new T.TorusGeometry(.066, .012, 6, 18), c, { at: [0, (i - 2) * .013, 0], turn: [Math.PI / 2, 0, 0], line: 0, into: watch })); part(box(.03, .075, .065, .012), black, { at: [0, 0, .075], turn: [0, Math.PI / 2, 0], line: .01, into: watch }); }
  limb[s] = { upper: bone(.09, .07, skin), fore: bone(.07, .055, skin), short: bone(.145, .135, shorts), thigh: bone(.115, .088, skin), shin: bone(.088, .058, skin), loop: part(new T.TorusGeometry(.148, .024, 8, 24), blue, { line: .012, into: marc }), hand, foot, watch };
}

/* ropes */
const ropeMat = toon('#e0c98f'), pins = Array.from({ length: TOP + 1 }, (_, y) => V(Math.min(face(y, .1), face(y + .5, .1), face(y - .5, .1)) - .1, y, .1)); pins.push(V(1, TOP + .15, .1));
const runs = pins.slice(1).map(() => part(tube(.022, .022, 1, 8), ropeMat, { line: .012, into: scene }));
const up = part(tube(.022, .022, 1, 8), ropeMat, { line: .012 }), down = part(tube(.022, .022, 1, 8), ropeMat, { line: .012 }); scene.add(up, down);
const stretch = (m, a, b) => { const d = b.clone().sub(a); m.position.copy(a).addScaledVector(d, .5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(UP, d.normalize()); };

runs.forEach((m, i) => stretch(m, pins[i], pins[i + 1])); stretch(down, V(-1.6, -14, -.7), V(-1.0, TOP + 6, -.7));

const STEP = 1.1;
function reach(d, phase) {
  const f = d / STEP + phase, k = Math.floor(f), t = smooth((f - k) * 2.6);
  return { y: (k - phase + t) * STEP, off: Math.sin(t * Math.PI) * .2 };
}
function pose(d, time) {
  const end = smooth((d - (TOP - 1.15)) / 1.15), idle = Math.sin(time * 1.7) * .012, sway = still ? 0 : Math.sin(d / STEP * Math.PI) * .06;
  const wall = lerp(face(d, 0), face(d + .8, 0), .5) , lean = clamp(wall, -1, 1);
  const top = V(1.35, TOP + 1.2, .1);
  const hip = V(lean - .66, d, sway).lerp(top, end); hip.y += Math.sin(end * Math.PI) * .35 + idle;
  const chest = hip.clone().add(V(.1, .62, -sway * .5).lerp(V(0, .63, 0), end));
  torso.position.copy(hip); torso.quaternion.setFromUnitVectors(UP, chest.clone().sub(hip).normalize());
  head.position.copy(chest).add(V(.05, .43, 0));
  const look = still ? 0 : Math.sin(time * .45) * .5 + Math.sin(time * .17) * .5;
  head.rotation.set(0, lerp(-.85 + look * .2, -1.25 + look * .15, end), lerp(.34 + look * .1, .06, end));
  for (const [s, z, ph, high] of [['L', -1, .5, .16], ['R', 1, 0, -.2]]) {
    const L = limb[s];
    const h = reach(d, ph), hy = h.y + 1.02 + high, sh = chest.clone().add(V(0, -.02, z * .27));
    let hand = V(face(hy, z * .42) - .07 - h.off, hy, z * .42);
    const cheer = s === 'R' ? V(1.62, TOP + 2.62 + idle * 2, .62 + (still ? 0 : Math.sin(time * 5) * .1)) : V(1.02, TOP + 1.18, -.42);
    hand.lerp(cheer, end);
    const [el, he] = joint(sh, hand, .47, .45, V(-.7, -.7, z * .55));
    L.upper(sh, el); L.fore(el, he); L.hand.position.copy(he); L.hand.quaternion.setFromUnitVectors(V(.3, 1, 0).normalize(), he.clone().sub(el).normalize());
    if (s === 'R') { L.watch.position.lerpVectors(el, he, .82); L.watch.quaternion.setFromUnitVectors(UP, he.clone().sub(el).normalize()); }
    const f = reach(d, ph + .5), fy = f.y - 1.08, hp = hip.clone().add(V(0, -.05, z * .13));
    const foot = V(face(fy, z * .36) - .15 - f.off, fy, z * .36).lerp(V(1.35 + z * .14, TOP + .17, .1 + z * .15), end);
    const [kn, an] = joint(hp, foot, .54, .52, V(.45, .75, z * .95).lerp(V(1, 0, z * .3), end));
    L.thigh(hp, kn); L.short(hp, hp.clone().lerp(kn, .55)); L.shin(kn, an);
    L.loop.position.lerpVectors(hp, kn, .24); L.loop.quaternion.setFromUnitVectors(V(0, 0, 1), kn.clone().sub(hp).normalize());
    L.foot.position.copy(an).y -= .04; L.foot.rotation.set(0, lerp(z * .12, -.7, end), lerp(.38, 0, end));
  }
  const knot = hip.clone().add(V(.18, .08, .05)), next = Math.min(TOP, Math.ceil(d + 1.6));
  runs.forEach((m, i) => m.visible = i >= next && end < .5); up.visible = down.visible = end < .5;
  stretch(up, knot, pins[next]);
}

/* ---------- things on ledges ---------- */
const steam = [];
const props = {
  phone(g) { part(box(.78, 1.45, .14, .1), '#2f3444', { at: [0, .8, 0], turn: [0, 0, .12], into: g }); part(box(.66, 1.2, .02, .04), '#8fd0c8', { at: [.005, .81, .075], turn: [0, 0, .12], line: 0, into: g }); for (let i = 0; i < 4; i++) part(box(.07, .1 + i * .1, .02, .01), '#fff6e0', { at: [-.18 + i * .12, .72 + i * .05, .095], turn: [0, 0, .12], line: 0, into: g }); part(tube(.035, .035, .5, 8), '#d5493a', { at: [-.42, 1.62, 0], turn: [0, 0, .2], into: g }); },
  parking(g) { part(tube(.045, .045, 2.0, 10), '#a5adb5', { at: [0, 1, 0], turn: [0, 0, -.1], into: g }); const s = new T.Group(); s.position.set(.14, 1.7, .05); s.rotation.z = -.1; g.add(s); part(box(.86, .86, .08, .08), '#2f7fc0', { into: s }); part(box(.12, .56, .03, .03), '#fff', { at: [-.13, 0, .05], line: 0, into: s }); part(new T.TorusGeometry(.13, .055, 8, 20), '#fff', { at: [.02, .13, .045], line: 0, into: s }); part(new T.ConeGeometry(.2, .55, 16), '#f07a35', { at: [.62, .33, .05], into: g }); part(tube(.12, .15, .1, 16), '#fff', { at: [.62, .33, .05], line: 0, into: g }); part(box(.5, .06, .5, .02), '#f07a35', { at: [.62, .04, .05], into: g }); },
  charger(g) { part(box(.62, 1.25, .34, .1), '#f3f5f4', { at: [0, .95, 0], into: g }); part(box(.42, .4, .03, .04), '#2f3444', { at: [0, 1.25, .17], line: 0, into: g }); part(box(.3, .06, .02, .01), '#7fd6a0', { at: [0, 1.2, .19], line: 0, into: g }); part(box(.4, .4, .3, .04), '#8b929c', { at: [0, .2, 0], into: g }); part(new T.TorusGeometry(.33, .04, 8, 28), '#2d2b35', { at: [.32, .72, .16], size: [.8, 1.15, 1], line: .015, into: g }); part(box(.14, .3, .14, .05), '#f07a35', { at: [.58, .98, .18], turn: [0, 0, -.35], into: g }); },
  washer(g) {
    part(box(1.15, 1.3, .95, .08), '#f5f6f4', { at: [0, .68, 0], into: g }); part(box(1.02, .2, .02, .02), '#d5dcdc', { at: [0, 1.17, .48], line: 0, into: g });
    part(new T.TorusGeometry(.34, .06, 10, 36), '#aab4b8', { at: [0, .6, .48], line: .015, into: g }); part(new T.CircleGeometry(.33, 32), new T.MeshBasicMaterial({ color: '#2d5a74' }), { at: [0, .6, .485], line: 0, into: g });
    const suds = new T.Group(); suds.position.set(0, .6, .5); g.add(suds); [['#f07a35', .12, .1], ['#f3c623', -.13, .02], ['#8fd0e8', .02, -.14]].forEach(([c, x, y]) => part(ball(.13, 12, 8), c, { at: [x, y, 0], size: [1.2, .8, .15], line: 0, into: suds })); g.userData.spin = suds;
    part(tube(.065, .065, .06, 16), '#d5493a', { at: [.36, 1.17, .5], turn: [Math.PI / 2, 0, 0], line: .01, into: g }); part(box(.3, .09, .02, .02), '#2f3444', { at: [-.28, 1.17, .5], line: 0, into: g });
  },
  servers(g) {
    part(box(1.0, 1.9, .8, .06), '#3b3f52', { at: [0, .97, 0], turn: [0, 0, -.05], into: g });
    for (let i = 0; i < 6; i++) { part(box(.84, .21, .04, .02), i === 3 ? '#e7694c' : '#59607a', { at: [.04 - i * .003 + (i === 3 ? .1 : 0), .3 + i * .27, .41], turn: [0, i === 3 ? .1 : 0, i === 3 ? -.2 : -.05], line: .01, into: g }); part(box(.3, .035, .02, .008), i % 2 ? '#f3c623' : '#8fd0c8', { at: [-.18, .3 + i * .27, .445], line: 0, into: g }); }
    for (let i = 0; i < 5; i++) { const p = part(ball(.15, 12, 9), '#efe6e2', { at: [.3, 2, 0], line: .015, into: g }); p.userData.i = i; p.castShadow = false; steam.push(p); }
  },
  mic(g) { part(tube(.4, .44, .09, 24), '#3b3f52', { at: [0, .05, 0], into: g }); part(tube(.035, .035, 1.35, 10), '#a5adb5', { at: [0, .7, 0], into: g }); const m = new T.Group(); m.position.set(-.06, 1.45, .04); m.rotation.z = .55; g.add(m); part(tube(.12, .075, .55, 18), '#3b3f52', { at: [0, -.12, 0], into: m }); part(ball(.2, 18, 14), '#d9d6d6', { at: [0, .24, 0], into: m }); part(tube(.155, .155, .07, 20), '#f3c623', { at: [0, .14, 0], line: .012, into: m }); part(box(.62, .85, .5, .05), '#7a4a3c', { at: [.78, .44, -.1], into: g }); part(tube(.2, .2, .03, 24), '#2d2b35', { at: [.78, .33, .15], turn: [Math.PI / 2, 0, 0], line: 0, into: g }); part(tube(.1, .1, .03, 24), '#2d2b35', { at: [.78, .68, .15], turn: [Math.PI / 2, 0, 0], line: 0, into: g }); },
};
const ledges = [];
for (const el of document.querySelectorAll('[data-prop]')) {
  const g = new T.Group(); props[el.dataset.prop](g); scene.add(g);
  part(shell(8, 3, (s, t) => { const a = -s * 6.283; const r = (t === 0 ? .25 : t === 1 ? 0 : 1) * (1 + .12 * noise(a, 3)); return V(Math.cos(a) * r * 1.35, t === 0 ? -.75 : t === 1 ? 0 : t < .5 ? -.32 : 0, Math.sin(a) * r * .85); }, (c, x, y, z, n) => c.set(n.y > .5 ? '#a9b57c' : '#d6c6b0')), toon('#fff', { vertexColors: true, side: T.DoubleSide }), { line: 0, into: g });
  ledges.push({ el, g });
}

/* summit camp */
const flame = new T.Group(); flame.position.set(2.75, TOP + .08, .35); scene.add(flame);
for (const a of [.4, -.4, 1.5]) part(tube(.05, .06, .75, 8), '#7a4a3c', { at: [0, .07, 0], turn: [0, a, Math.PI / 2], line: .014, into: flame });
const tongues = [['#f07a35', .24, .6], ['#ffd84a', .14, .36]].map(([c, r, h]) => part(new T.ConeGeometry(r, h, 9), new T.MeshBasicMaterial({ color: c }), { at: [0, h / 2 + .08, .62 - h], line: 0, into: flame }));
const glow = new T.PointLight('#ff9a4a', 0, 9, 1.4); glow.position.set(2.4, TOP + .9, 1.1); scene.add(glow);
agave(4.1, TOP, .1, 1.2); agave(-.0, TOP - .02, -1.9, .9);

/* ---------- layout, scroll, frame ---------- */
let W, H, wide, travel, target = 0, at = 0;
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
const depth = p => lerp(START, TOP, p);
function size() {
  W = innerWidth; H = canvas.clientHeight; wide = W > 860 && W / H > 1;
  renderer.setPixelRatio(Math.min(devicePixelRatio, W > 1600 ? 1.5 : 2)); renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix(); skyMat.uniforms.ratio.value = W / H;
  travel = document.documentElement.scrollHeight - innerHeight;
  for (const { el, g } of ledges) {
    const r = el.getBoundingClientRect(), p = clamp((r.top + scrollY + r.height / 2 - innerHeight / 2) / travel);
    const y = depth(p) - (wide ? 1.1 : .4); g.position.set(face(y, 0) + (wide ? clamp(2.6 * W / H - 2.15, 1.5, 2.35) : 1.6), y, .75); g.scale.setScalar(wide ? .92 : .75);
  }
  read(); dirty = true;
}
const read = () => { target = clamp(scrollY / travel); dirty = true; };
let dirty = true, last = 0;
const c1 = new T.Color();
function frame(ms) {
  requestAnimationFrame(frame);
  if (document.hidden || (still && !dirty)) return;
  const time = ms / 1000, dt = Math.min(.05, time - last); last = time; dirty = false;
  at = still || document.documentElement.dataset.jump ? target : lerp(at, target, 1 - Math.exp(-dt * 4.5));
  mouse.x = lerp(mouse.x, mouse.tx, dt * 3); mouse.y = lerp(mouse.y, mouse.ty, dt * 3);
  const d = depth(at);

  let i = 0; while (i < hours.length - 2 && at > hours[i + 1].t) i++;
  const a = hours[i], b = hours[i + 1], k = clamp((at - a.t) / (b.t - a.t));
  const u = skyMat.uniforms; u.top.value.lerpColors(a.top, b.top, k); u.low.value.lerpColors(a.low, b.low, k);
  scene.fog.color.copy(u.low.value); sun.color.lerpColors(a.sun, b.sun, k); fill.color.lerpColors(a.glow, b.glow, k).lerp(c1.set('#fff'), .45);
  sun.intensity = lerp(a.power, b.power, k); fill.intensity = lerp(a.fill, b.fill, k); u.stars.value = smooth((at - .84) / .13); u.time.value = time;
  const moon = at > .88; u.orb.value.set(moon ? '#fff1d2' : '#fff3cf');
  u.orbAt.value.set(wide ? .5 : .42, moon ? lerp(.3, .8, smooth((at - .88) / .12)) : lerp(.6, 1.15, smooth(at / .3)) - smooth((at - .42) / .42) * .95, wide ? .062 : .04);
  water.material.color.set('#4fa9b5').lerp(u.top.value, .35);
  white.color.set('#fff').lerp(u.low.value, .35 + .5 * smooth((at - .8) / .2)); white.emissiveIntensity = .12 * (1 - smooth((at - .7) / .3));

  const dist = wide ? 12.3 : 16, view = 2 * dist * Math.tan(camera.fov * Math.PI / 360), across = view * camera.aspect;
  const cx = wide ? -.45 - across * .13 : lerp(-across * .27, .1, smooth((at - .02) / .07)), cy = d + (wide ? .7 : 1.75) - smooth((at - .93) / .07) * (wide ? 0 : -.2);
  camera.position.set(cx - 2.3 + mouse.x * .5, cy + .5 - mouse.y * .25, dist); camera.lookAt(cx, cy, 0);
  land.position.y = cy - (wide ? 14.2 : 14.5) - at * 1.4; land.position.x = cx * .6;
  sun.target.position.set(0, d + .5, 0); sun.position.set(-7.5, d + 9.5, 9);

  pose(d, still ? 0 : time);
  if (!still) {
    for (const p of plants) p.rotation.z = Math.sin(time * 1.4 + p.userData.phase) * .07;
    clouds.forEach((c, n) => { c.position.x += dt * (.18 + n * .02); if (c.position.x > 75) c.position.x = -75; });
    for (const g of birds) { const { l, r, i: n } = g.userData, t = time * .05 + n * .03; g.position.set(-7 + Math.cos(t * 6.28) * 3 + n * .9, 19 + Math.sin(n * 2) * 1.2 + Math.sin(t * 6) * .8, -40 + Math.sin(t * 6.28) * 6); g.rotation.y = -t * 6.28; l.rotation.z = r.rotation.z = Math.sin(time * 6 + n) * .45; r.rotation.z *= -1; }
    for (const { g } of ledges) if (g.userData.spin) { g.userData.spin.rotation.z = -time * 2.4; g.rotation.z = Math.sin(time * 26) * .006; }
    tongues.forEach((f, n) => { f.scale.set(1 + Math.sin(time * 9 + n) * .1, 1 + Math.sin(time * 13 + n * 2) * .16, 1); f.rotation.z = Math.sin(time * 7 + n) * .08; });
  }
  for (const p of steam) { const t = ((still ? 0 : time * .28) + p.userData.i / 5) % 1; p.position.set(.25 + Math.sin(t * 5 + p.userData.i) * .14 + t * .3, 1.95 + t * 1.5, 0); p.scale.setScalar(.35 + Math.sin(t * Math.PI) * 1.0); }
  for (const g of birds) g.visible = at < .8;
  glow.intensity = smooth((at - .8) / .15) * (14 + (still ? 0 : Math.sin(time * 11) * 1.5));
  renderer.render(scene, camera);
}
addEventListener('scroll', read, { passive: true });
addEventListener('resize', size);
new ResizeObserver(size).observe(document.body);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.tx = e.clientX / W * 2 - 1; mouse.ty = e.clientY / H * 2 - 1; } });
size(); at = Math.max(0, target - .03);
requestAnimationFrame(t => { last = t / 1000; frame(t); document.documentElement.classList.add('live'); });
