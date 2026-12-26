// Three painted scenes, each one full-screen shader: the canyon (first light), the stage (house lights to spotlights) and the climb (gold, dusk, night).
const still = matchMedia('(prefers-reduced-motion: reduce)');
const vert = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const common = `#version 300 es
precision highp float;
uniform vec2 res, look; uniform float t, day, intro; out vec4 o;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 three(vec3 a, vec3 b, vec3 c){ return day < .5 ? mix(a, b, smoothstep(0., .5, day)) : mix(b, c, smoothstep(.5, 1., day)); }
float three(float a, float b, float c){ return three(vec3(a), vec3(b), vec3(c)).x; }
// position in an image of the given shape that covers the screen, 0..1 from its top left
vec2 cover(vec2 px, vec2 img, vec2 focus, float zoom){ float s = max(res.x / img.x, res.y / img.y) * zoom; vec2 size = img * s, spare = size - res; return (px + spare * focus) / size; }
`;

const climb = common + `
uniform sampler2D gold, dusk, night, map, clouds, wall; uniform float rise;
float bird(vec2 p, float w, float beat){ float x = abs(p.x) / w; return (1. - smoothstep(.0, .1, abs(p.y / w - x * beat + x * x * .35) - .05 * (1. - x))) * step(x, 1.); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y); float tall = step(res.x, res.y), eye = 1. - intro;
  float night_ = smoothstep(.55, 1., day), aspect = 16. / 9.;
  // valley, shifted by its depth
  vec2 uv = cover(px, vec2(16., 9.), vec2(mix(.5, .72, tall), .5), 1.05 + eye * .05), q = uv; vec3 m = vec3(0.);
  for (int i = 0; i < 4; i++) { m = texture(map, q).rgb; q = uv + (look * vec2(.016, .010) + vec2(0., rise * .035)) * (m.r + .12); }
  m = texture(map, q).rgb;
  // sky
  vec2 s = uv + look * .002; float el = (.40 - s.y) / .92 / aspect, az = (s.x - .5) / .92, h = clamp(el / .24, 0., 1.);
  float right = (cover(vec2(res.x, 0.), vec2(16., 9.), vec2(mix(.5, .72, tall), .5), 1.05).x - .5) / .92; vec2 sun = vec2(min(.46, right - .055), mix(.048, -.045, smoothstep(0., .62, day))); float sd = distance(vec2(az, el), sun), near = exp(-pow(sd / .26, 2.));
  vec3 sky = mix(mix(three(vec3(1.,.86,.66), vec3(.97,.60,.44), vec3(.17,.27,.45)), three(vec3(.78,.84,.80), vec3(.71,.50,.60), vec3(.09,.17,.33)), smoothstep(0., .5, h)), three(vec3(.49,.68,.76), vec3(.32,.33,.55), vec3(.035,.075,.18)), smoothstep(.3, 1., h));
  sky += near * three(vec3(.12,.05,-.03), vec3(.30,.12,.0), vec3(0.));
  vec2 sg = s * vec2(aspect, 1.) * 95.; vec2 id = floor(sg); float r = hash(id); vec2 off = vec2(hash(id + 3.), hash(id + 7.)) * .7 + .15;
  sky += night_ * smoothstep(.0, .5, h + .25) * step(.86, r) * smoothstep(.11 * r * r, .0, length(fract(sg) - off)) * (.55 + .45 * sin(t * (1. + r * 2.) + r * 90.)) * vec3(.9,.95,1.) * (.4 + 5. * (r - .86));
  float ft = fract(t / 17.); vec2 sp = vec2(-.02 + ft * 5.5, .40 - ft * 1.7), dv = normalize(vec2(5.5, -1.7)), rel = vec2(az, el) - sp; float al = dot(rel, dv), ac = abs(rel.x * dv.y - rel.y * dv.x);
  sky += night_ * step(ft, .1) * smoothstep(-.14, 0., al) * step(al, 0.) * smoothstep(.0016, 0., ac) * .8;
  float dist = 1. / (max(el, 0.) + .13); vec2 cp = vec2(az * dist * .15 + t * .0016 + .1, dist * .10 + t * .0004); vec3 c = texture(clouds, cp).rgb;
  float cd = smoothstep(.25, .95, c.r) * smoothstep(.01, .09, el) * .82; vec3 cc = mix(three(vec3(.60,.64,.74), vec3(.42,.34,.50), vec3(.08,.13,.25)), three(vec3(1.,.93,.82), vec3(1.,.66,.52), vec3(.20,.28,.44)), c.g);
  sky = mix(sky, cc, cd); sky = mix(sky, three(vec3(1.,.98,.88), vec3(1.,.80,.55), vec3(1.)), smoothstep(.0205, .019, sd) * (1. - night_));
  // land
  vec2 gx = dFdx(uv) * .7, gy = dFdy(uv) * .7; vec3 g = mix(textureGrad(gold, q, gx, gy).rgb, textureGrad(dusk, q, gx, gy).rgb, smoothstep(.05, .5, day)); g = mix(g, textureGrad(night, q, gx, gy).rgb, smoothstep(.5, .95, day));
  float z = 560. / max(m.r, .07); vec2 ground = vec2(az * z, z) / 5200.; float shade = textureLod(clouds, ground + vec2(t * .0045, t * .0012), 3.).r * exp(-z / 6500.);
  g *= 1. - .34 * shade * (1. - night_ * .5);
  float rip = texture(clouds, vec2(q.x * 7. + t * .010, q.y * 34. - t * .035)).b, rip2 = texture(clouds, vec2(q.x * 5. - t * .013, q.y * 27.)).b;
  g += m.g * (smoothstep(.54, .70, (rip + rip2) * .5) * three(vec3(.42,.34,.20), vec3(.40,.20,.12), vec3(.10,.15,.24)) * (.35 + near * 1.4 + night_ * .4));
  float fog = textureLod(clouds, vec2(q.x * .55 + t * .0022, q.y * 1.3), 4.).b * smoothstep(.62, .48, q.y) * smoothstep(.40, .47, q.y); g = mix(g, three(vec3(1.,.87,.68), vec3(.93,.62,.55), vec3(.21,.31,.50)), fog * .5);
  vec2 fire = (q - vec2(.565, .845)) * vec2(aspect, 1.); float flick = .8 + .12 * sin(t * 11.) + .08 * sin(t * 23. + 1.); 
  g += night_ * flick * (vec3(1.,.55,.18) * exp(-dot(fire, fire) / .00016) * .5 + vec3(1.,.82,.5) * exp(-dot(fire, fire) / .0000045));
  vec3 col = mix(sky, g, m.b); col += near * m.b * three(vec3(.10,.06,.0), vec3(.10,.03,.0), vec3(0.));
  if (night_ < 1.) for (int i = 0; i < 6; i++) { float k = float(i), slot = k > 2. ? k - 2. : -k, life = fract(t * .0105 + .32), w = .0052 + .0016 * hash(vec2(k, 2.)); vec2 at = vec2(-.75 + life * 1.6 + slot * .019, .135 + .03 * sin(life * 9.) - .009 * abs(slot) + .003 * sin(t * .7 + k)); float beat = .35 + .75 * sin(t * (5.4 + hash(vec2(k, 5.))) + k * 2.) * smoothstep(-.5, .5, sin(t * .5 + k * .6)); col = mix(col, three(vec3(.20,.24,.32), vec3(.20,.14,.24), vec3(0.)), bird(vec2(az, el) - at, w, beat) * (1. - night_) * .85); }
  // wall and climber
  float H = res.y * 1.16 * (1. + eye * .07), W = H * 2. / 3.; vec2 f = px - vec2(mix(-.02, -.13, tall) * W + max(0., res.x / res.y - 1.9) * res.y * .12, -.128 * H + rise * res.y * .035);
  f -= look * vec2(-.013, -.008) * res.y; f /= vec2(W, H); vec2 fq = vec2(f.x, f.y); if (fq.x < 0.) fq.x = -fq.x * .5; if (fq.y < 0.) fq.y = -fq.y * .5;
  vec4 a = textureGrad(wall, vec2(min(fq.x, .998), min(fq.y, .998)), dFdx(f) * .7, dFdy(f) * .7); a.a *= step(f.x, .99);
  float lum = dot(a.rgb, vec3(.33)), side = smoothstep(.0, .34, f.x);
  vec3 w = a.rgb * mix(three(vec3(.80,.90,1.08), vec3(.66,.60,.86), vec3(.13,.20,.38)), three(vec3(1.13,.98,.80), vec3(1.10,.78,.66), vec3(.26,.38,.62)), smoothstep(.15, .75, lum)); w *= mix(.70, 1.04, side);
  float edge = clamp(a.a - texture(wall, vec2(clamp(f.x + .0045, 0., .998), min(fq.y, .998))).a, 0., 1.) * step(f.x, .97); w += edge * three(vec3(.34,.25,.13), vec3(.46,.20,.11), vec3(.08,.13,.22)) * (1. - .3 * night_);
  vec2 lamp = (f - vec2(.462, .335)) * vec2(1., 1.5), aim = normalize(vec2(-.60, -.80)); float ld = length(lamp), cone = smoothstep(.72, .97, dot(lamp / max(ld, .001), aim)) * exp(-ld * 3.2) * smoothstep(.0, .05, ld) + exp(-ld * ld * 150.) * .35;
  w += a.rgb * vec3(1.25,1.08,.80) * cone * night_ * 1.25; col = mix(col, w, a.a); col += night_ * vec3(1.,.93,.75) * exp(-ld * ld * 16000.) * .9;
  // chalk off the top hand
  for (int i = 0; i < 9; i++) { float k = float(i), l = fract(t / 6.5 + k * .012), n = hash(vec2(k, 9.)); vec2 at = vec2(.335 + (n - .35) * .13 * l + .02 * sin(l * 5. + k), .20 + l * l * .16 + (hash(vec2(k, 4.)) - .6) * .05 * l); float d = distance(f * vec2(1., 1.5), at * vec2(1., 1.5)); col = mix(col, three(vec3(1.,.96,.9), vec3(1.,.8,.72), vec3(.55,.66,.85)), exp(-d * d / (.00001 + l * .00035)) * smoothstep(.75, .1, l) * .30); }
  // fireflies
  if (night_ > 0.) for (int i = 0; i < 12; i++) { float k = float(i); vec2 at = vec2(.40 + .6 * hash(vec2(k, 1.)), .72 + .25 * hash(vec2(k, 2.))) + .02 * vec2(sin(t * .31 + k * 4.), cos(t * .43 + k * 2.)); vec2 d = (px / res - at) * vec2(res.x / res.y, 1.); col += night_ * vec3(.95,.86,.42) * exp(-dot(d, d) / .000012) * pow(max(0., sin(t * .9 + k * 2.3)), 3.); }
  vec3 mist = vec3(.078,.137,.247); col = mix(col, mist, tall * night_ * smoothstep(.40, .66, px.y / res.y + .03 * (textureLod(clouds, vec2(px.x / res.x * .3 + t * .004, .3), 3.).b - .5)));
  col = mix(col, vec3(.078,.137,.247), night_ * smoothstep(.80, 1., px.y / res.y));
  o = vec4(col + (hash(px + fract(t)) - .5) * .018, 1.);
}`;

const stage = common + `
uniform sampler2D man, clouds;
float beam(vec2 p, vec2 from, float lean, float wide){ vec2 d = p - from; float along = d.y, x = d.x - along * lean, w = .012 + along * wide; return exp(-x * x / (w * w)) * smoothstep(0., .05, along) * exp(-along * .75); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y); float tall = step(res.x, res.y), ar = res.x / res.y; vec2 p = px / res.y; float up = smoothstep(.1, .9, day);
  vec3 base = vec3(.078,.137,.247), col = base * mix(1., .62, smoothstep(.0, .35, p.y) * up);
  // haze and lights hanging behind
  float haze = textureLod(clouds, vec2(p.x * .30 + t * .006, .28 + p.y * .30) + look * .004, 3.5).b * .6 + textureLod(clouds, vec2(p.x * .55 - t * .009, .24 + p.y * .42), 3.).b * .4; haze = smoothstep(.34, .66, haze);
  vec2 far = p + look * .010; float light = 0.; vec3 lamps = vec3(0.);
  for (int i = 0; i < 6; i++) { float k = float(i); vec2 at = vec2((k + .5) / 6. * ar, -.03 + .012 * sin(k * 2.)); float lean = .34 * sin(t * (.11 + .013 * k) + k * 1.9), on = smoothstep(k * .09, k * .09 + .4, day);
    float b = beam(far, at, lean, .085) * on; light += b; lamps += mix(vec3(1.,.80,.52), vec3(.52,.74,1.), mod(k, 2.)) * b; }
  float quiet = mix(mix(1., .50, smoothstep(.40, .60, px.x / res.x)), mix(1., .35, smoothstep(.40, .55, px.y / res.y)), tall);
  col += lamps * (.10 + .34 * haze) * quiet;
  // speaker, cropped by the left edge like the photograph he comes from
  float H = mix(min(.96, ar * .62), .47, tall), W = H * 1040. / 1440.; vec2 f = (p - look * vec2(-.006, -.003) - vec2(mix(0., .5 * ar - .50 * W, tall) - .014 * (1. - tall), mix(1.004 - H, .035, tall))) / vec2(W, H);
  float in_ = step(0., f.y) * step(f.x, 1.) * step(f.y, 1.) * step(0., f.x); vec4 a = texture(man, clamp(f, 0., 1.)) * vec4(1., 1., 1., in_); a.a *= mix(1., smoothstep(0., .10, f.x) * smoothstep(1., .72, f.y), tall);
  col += vec3(1.,.82,.58) * exp(-dot((f - vec2(.52, .35)) * vec2(1., .9), (f - vec2(.52, .35)) * vec2(1., .9)) * 5.) * .16 * up * (.6 + .6 * haze);
  float edge = 0.; for (int i = 1; i < 6; i++) edge += clamp(a.a - texture(man, clamp(f + vec2(.0035, -.0022) * float(i), 0., 1.)).a, 0., 1.) / 5.;
  vec3 m = a.rgb * mix(vec3(.16,.22,.38), vec3(1.10,1.0,.92) * (1.02 + .05 * sin(t * .5)), up); m += edge * (a.rgb * 1.1 + .05) * mix(vec3(.2,.3,.5), vec3(1.,.80,.55), up) * .75; col = mix(col, m, a.a);
  col += lamps * haze * .07 * quiet;
  for (int i = 0; i < 18; i++) { float k = float(i), l = fract(t * (.012 + .012 * hash(vec2(k, 3.))) + hash(vec2(k, 1.))); vec2 at = vec2(hash(vec2(k, 2.)) * ar + .05 * sin(t * .3 + k), 1. - l); vec2 d = p - at + look * .014; col += vec3(1.,.88,.68) * exp(-dot(d, d) / (.0000022 + .000006 * hash(vec2(k, 6.)))) * sin(l * 3.14) * (.12 + light * .8) * up; }
  col = mix(col, vec3(.035,.058,.112), smoothstep(.70, 1., p.y) * .88);
  col = mix(base, col, smoothstep(0., .10, p.y)); o = vec4(col + (hash(px + fract(t)) - .5) * .018, 1.);
}`;

const canyon = common + `
uniform sampler2D paint, map;
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y); float tall = step(res.x, res.y);
  vec2 uv = cover(px, vec2(2000., 1344.), vec2(mix(.04, .507, tall), mix(.42, .0, tall)), mix(1.22, 1.07, tall) + (1. - intro) * .05), q = uv; vec3 m;
  for (int i = 0; i < 4; i++) { m = texture(map, q).rgb; q = uv + look * vec2(.017, .011) * (m.r - .45) + vec2(0., day * .045 * (m.r - .45)); }
  q += m.g * vec2(sin(t * 1.3 + q.x * 60. + q.y * 25.) + .5 * sin(t * 2.7 + q.y * 90.), .4 * sin(t * 1.7 + q.x * 80.)) * .0011;
  m = texture(map, q).rgb; vec3 c = textureGrad(paint, q, dFdx(uv) * .7, dFdy(uv) * .7).rgb;
  // first light sweeps in as the page opens; scrolling sends it back up the rock, through red dusk, to moonlight
  float sweep = q.x * .75 + (1. - q.y) * .35 + m.b * .22, night = smoothstep(.45, 1., day), line = mix(mix(1.35, -.28, intro), 1.62, smoothstep(.12, .86, day)), lit = smoothstep(0., .34, sweep - line);
  float gust = .5 + .5 * sin(q.x * 5. - t * .11 + sin(q.y * 4. + t * .07) * 1.4);
  vec3 shade = c * mix(mix(vec3(.30,.40,.66), vec3(.42,.36,.62), smoothstep(.1, .5, day)), vec3(.15,.23,.46), night) + vec3(.012,.022,.05);
  shade += c * m.b * vec3(.16,.26,.46) * night * (.8 + .2 * gust);
  vec3 sunlit = c * mix(vec3(.90,.88,.96), vec3(1.16,1.02,.86), m.b) * mix(1., mix(.80, 1.06, gust), .7), red = c * mix(vec3(.86,.62,.70), vec3(1.42,.74,.44), m.b);
  vec3 col = mix(shade, mix(sunlit, red, smoothstep(.10, .55, day)), lit);
  for (int i = 0; i < 16; i++) { float k = float(i), l = fract(t * (.018 + .012 * hash(vec2(k, 3.))) + hash(vec2(k, 1.))); vec2 at = vec2(hash(vec2(k, 2.)) + .10 * l + .012 * sin(t * .5 + k), 1. - l * .9); vec2 d = (px / res - at) * vec2(res.x / res.y, 1.) + look * .02; col += lit * vec3(1.,.80,.50) * exp(-dot(d, d) / (.000004 + .000012 * hash(vec2(k, 6.)))) * sin(l * 3.14) * .42; }
  if (night > 0.) for (int i = 0; i < 14; i++) { float k = float(i); vec2 at = vec2(.34 + .64 * hash(vec2(k, 1.)), .30 + .62 * hash(vec2(k, 2.))) + .022 * vec2(sin(t * .31 + k * 4.), cos(t * .43 + k * 2.)); vec2 d = (px / res - at) * vec2(res.x / res.y, 1.); float g = dot(d, d); col += night * vec3(.98,.84,.40) * (exp(-g / .000007) + .10 * exp(-g / .0005)) * pow(max(0., sin(t * .8 + k * 2.3)), 3.); }
  float x = px.x / res.x, y = px.y / res.y; float dark = mix(smoothstep(.58, .12, x) * .80, max(smoothstep(.44, .72, y) * .93, smoothstep(.14, .02, y) * .6), tall); col = mix(col, vec3(.075,.085,.13), dark); col = mix(col, vec3(.078,.137,.247), night * smoothstep(.62, 1., y));
  o = vec4(col + (hash(px + fract(t)) - .5) * .018, 1.);
}`;

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const ease = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });

const scene = (host, ...rest) => { if (self.WebGL2RenderingContext) host.classList.add('soon'); new IntersectionObserver((e, seen) => { if (e.some(x => x.isIntersecting)) { seen.disconnect(); start(host, ...rest); } }, { rootMargin: '200% 0px' }).observe(host); };
async function start(host, frag, files, progress) {
  const canvas = host.querySelector('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return host.classList.remove('soon');
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return; gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(program, n), at = { res: u('res'), look: u('look'), t: u('t'), day: u('day'), intro: u('intro'), rise: u('rise') };
  const images = await Promise.all(Object.values(files).map(f => load(`assets/${f}.webp`)));
  Object.keys(files).forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[i]); const loop = name === 'clouds', data = name === 'map'; if (!data) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, data ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, loop ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.uniform1i(u(name), i);
  });
  let on = false, id = 0, born = 0, last = 0, trim = 1, slow = 0, day = null; const look = { x: 0, y: 0 };
  const draw = now => {
    id = 0; if (!on || document.hidden) return; const calm = still.matches; born ||= now; const dt = Math.min(100, now - last); last = now;
    const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = devicePixelRatio || 1, sharp = Math.min(dpr, 2, Math.max(1, Math.sqrt(8e6 / (cw * ch))));
    // soften a little only if the device is truly struggling (under 20 frames a second), never below one pixel per CSS pixel
    if (!calm && now - born > 3000 && trim > .6) { slow = dt > 50 ? slow + 1 : 0; if (slow > 40) { trim *= .8; slow = 0; } }
    const scale = Math.max(Math.min(1, dpr), sharp * trim);
    const w = Math.round(cw * scale), h = Math.round(ch * scale); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const p = progress(host); day = day === null || calm ? p.day : day + (p.day - day) * Math.min(1, dt * .006); const k = Math.min(1, dt * .0035); look.x += (pointer.x - look.x) * k; look.y += (pointer.y - look.y) * k;
    const drift = now * .00025; gl.uniform2f(at.res, w, h); gl.uniform2f(at.look, calm ? 0 : look.x + .22 * Math.sin(drift), calm ? 0 : look.y * .8 + .18 * Math.sin(drift * 1.3));
    gl.uniform1f(at.t, calm ? 40 : (now / 1000 + 36) % 3600); gl.uniform1f(at.day, day); gl.uniform1f(at.rise, p.rise || 0); gl.uniform1f(at.intro, calm ? 1 : 1 - (1 - Math.min(1, (now - born) / 3200)) ** 3);
    gl.drawArrays(gl.TRIANGLES, 0, 3); host.classList.add('live'); if (!calm) wake();
  };
  const wake = () => { if (!id) id = requestAnimationFrame(draw); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(canvas);
  for (const e of ['scroll', 'resize']) addEventListener(e, wake, { passive: true }); document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake);
  canvas.addEventListener('webglcontextlost', () => { host.classList.remove('live', 'soon'); on = false; });
}

const pinned = host => -host.getBoundingClientRect().top / innerHeight;
scene(document.querySelector('.canyon'), canyon, { paint: 'canyon', map: 'canyon-map' }, host => { const v = pinned(host); host.style.setProperty('--gone', ease(.22, .62, v)); return { day: ease(.04, 1.5, v) }; });
scene(document.querySelector('#talk'), stage, { man: 'speaker', clouds: 'clouds' }, host => ({ day: ease(-.55, .05, pinned(host)) }));
scene(document.querySelector('.climb'), climb, { gold: 'land-gold', dusk: 'land-dusk', night: 'land-night', map: 'land-map', clouds: 'clouds', wall: 'climb' }, host => { const v = pinned(host); return { day: ease(.05, 1.05, v), rise: Math.min(2, Math.max(0, v)) }; });
