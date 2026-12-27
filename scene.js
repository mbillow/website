// Three painted scenes, each one full-screen shader: the canyon (night to day), the stage (house lights to spotlights) and the climb (night to day). Between them, three small rooms for the projects.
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
uniform sampler2D gold, dusk, night, map, clouds, wall; uniform float rise, spill;
float bird(vec2 p, float w, float beat){ float x = abs(p.x) / w; return (1. - smoothstep(.0, .1, abs(p.y / w - x * beat + x * x * .35) - .05 * (1. - x))) * step(x, 1.); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y + spill - gl_FragCoord.y); float tall = step(res.x, res.y), eye = 1. - intro;
  float night_ = smoothstep(.55, 1., day), aspect = 16. / 9.;
  // valley, shifted by its depth
  vec2 uv = cover(px, vec2(16., 9.), vec2(mix(.5, .72, tall), .5), 1.05 + eye * .05); uv.y = min(uv.y, 2. - uv.y); vec2 q = uv; vec3 m = vec3(0.);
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
  vec3 col = mix(sky, g, m.b); col += near * m.b * three(vec3(.10,.06,.0), vec3(.10,.03,.0), vec3(0.));
  if (night_ < 1.) for (int i = 0; i < 6; i++) { float k = float(i), slot = k > 2. ? k - 2. : -k, life = fract(t * .0105 + .32), w = .0052 + .0016 * hash(vec2(k, 2.)); vec2 at = vec2(-.75 + life * 1.6 + slot * .019, .135 + .03 * sin(life * 9.) - .009 * abs(slot) + .003 * sin(t * .7 + k)); float beat = .35 + .75 * sin(t * (5.4 + hash(vec2(k, 5.))) + k * 2.) * smoothstep(-.5, .5, sin(t * .5 + k * .6)); col = mix(col, three(vec3(.20,.24,.32), vec3(.20,.14,.24), vec3(0.)), bird(vec2(az, el) - at, w, beat) * (1. - night_) * .85); }
  // wall and climber
  float H = res.y * 1.16 * (1. + eye * .07), W = H * 2. / 3.; vec2 f = px - vec2(mix(-.02, -.13, tall) * W + max(0., res.x / res.y - 1.9) * res.y * .12, -.128 * H + rise * res.y * .035);
  f -= look * vec2(-.013, -.008) * res.y; f /= vec2(W, H); vec2 fq = vec2(f.x, f.y); if (fq.x < 0.) fq.x = -fq.x * .5; if (fq.y < 0.) fq.y = -fq.y * .5; fq.y = min(fq.y, 1.996 - fq.y);
  vec4 a = textureGrad(wall, vec2(min(fq.x, .998), min(fq.y, .998)), dFdx(f) * .7, dFdy(f) * .7); a.a *= step(f.x, .99);
  float lum = dot(a.rgb, vec3(.33)), side = smoothstep(.0, .34, f.x);
  vec3 w = a.rgb * mix(three(vec3(.80,.90,1.08), vec3(.66,.60,.86), vec3(.17,.25,.44)), three(vec3(1.13,.98,.80), vec3(1.10,.78,.66), vec3(.40,.53,.80)), smoothstep(.15, .75, lum)); w *= mix(.70, 1.04, side);
  float edge = clamp(a.a - texture(wall, vec2(clamp(f.x + .0045, 0., .998), min(fq.y, .998))).a, 0., 1.) * step(f.x, .97); w += edge * three(vec3(.34,.25,.13), vec3(.46,.20,.11), vec3(.22,.32,.50));
  col = mix(col, w, a.a);
  // night joins the blue section above; daylight settles into warm haze at the foot of the page
  vec3 haze = vec3(.925,.835,.620); float lit = 1. - smoothstep(.05, .45, day); col = mix(col, vec3(.078,.137,.247), night_ * smoothstep(.24, .0, px.y / res.y)); col = mix(col, haze, tall * lit * smoothstep(.40, .66, px.y / res.y + .03 * (textureLod(clouds, vec2(px.x / res.x * .3 + t * .004, .3), 3.).b - .5)));
  col = mix(col, haze, lit * smoothstep(.74, 1., px.y / res.y));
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
  float edge = 0.; for (int i = 0; i < 20; i++) edge += clamp(a.a - texture(man, clamp(f + vec2(.0175, -.011) * (float(i) + .5) / 20., 0., 1.)).a, 0., 1.) / 20.; edge *= edge;
  vec3 m = a.rgb * mix(vec3(.16,.22,.38), vec3(1.10,1.0,.92) * (1.02 + .05 * sin(t * .5)), up); m += edge * (a.rgb * 1.1 + .05) * mix(vec3(.2,.3,.5), vec3(1.,.80,.55), up) * .75; col = mix(col, m, a.a);
  col += lamps * haze * .07 * quiet;
  col = mix(col, base, smoothstep(.70, 1., p.y));
  col = mix(base, col, smoothstep(0., .10, p.y)); o = vec4(col + (hash(px + fract(t)) - .5) * .018, 1.);
}`;

const canyon = common + `
uniform float rise, lift, spill;
uniform sampler2D ridge, ridgeMap, domes, domesMap, left, leftMap, right, rightMap, far, clouds;
vec3 four(vec3 a, vec3 b, vec3 c, vec3 d){ return day < .34 ? mix(a, b, smoothstep(0., .34, day)) : day < .62 ? mix(b, c, smoothstep(.34, .62, day)) : mix(c, d, smoothstep(.62, 1., day)); }
float four(float a, float b, float c, float d){ return four(vec3(a), vec3(b), vec3(c), vec3(d)).x; }
float dusk, night, rising, power, low; vec3 key, amb, sunDir, fire; vec2 P, F;
// each map holds two pictures: surface direction + how much to undo the photo's own light, then nearness + masks
vec3 facing(sampler2D m, vec2 q){ return texture(m, vec2(q.x, clamp(q.y, .002, .998) * .5)).rgb; }
vec3 about(sampler2D m, vec2 q){ return texture(m, vec2(q.x, clamp(q.y, .002, .998) * .5 + .5)).rgb; }
vec4 at(sampler2D s, vec2 q, vec2 size){ vec4 c = textureGrad(s, clamp(q, .0005, .9995), vec2(.7 / (size.x * res.y), 0.), vec2(0., .7 / (size.y * res.y))); c.rgb = pow(c.rgb, vec3(2.2)); c.a *= step(0., q.x) * step(q.x, 1.) * step(0., q.y); return c; }
// the opposite wall's shadow: it climbs the rock as the sun drops
float sunAt(float lag){ float rough = texture(clouds, P * vec2(.55, .22) + .2).b + .5 * texture(clouds, P * vec2(1.9, .6)).b - .72, line = mix(1.62, -.30, smoothstep(.12, .56, day - lag)); return smoothstep(.05, -.05, P.y - line + (1.1 - P.x) * .42 + rough * .24) * power; }
vec3 rock(vec3 c, vec3 m, float sunny, float moonlit, float ao){
  vec3 n = vec3(m.xy * 2. - 1., 0.); n.z = sqrt(max(.05, 1. - dot(n.xy, n.xy))); vec3 bare = c * min(m.b * 3., 1.75);
  float relief = clamp(dot(n, sunDir) / sunDir.z, .12, 2.1);
  vec3 lit = bare * amb * (.62 - .55 * n.y) * ao; lit = mix(lit, c * key * relief, sunny);
  float moony = max(0., dot(n, normalize(vec3(-.50, -.62, .42)))); lit += bare * vec3(.30,.44,.78) * moony * moony * rising * moonlit;
  vec2 d = F - P; float r = length(d); lit += bare * fire * max(0., dot(n, normalize(vec3(d, .16))) * .85 + .15) * exp(-r * 3.4) / (.10 + r * 2.);
  return lit;
}
vec3 show(vec3 c){ c = c / (1. + c * .30) * 1.16; return pow(max(c, 0.), vec3(1. / 2.2)); }
float bird(vec2 p, float w, float beat){ float x = abs(p.x) / w; return (1. - smoothstep(.0, .1, abs(p.y / w - x * beat + x * x * .35) - .05 * (1. - x))) * step(x, 1.); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y + spill - gl_FragCoord.y); float ar = res.x / res.y, tall = 1. - smoothstep(.75, 1.05, ar), eye = 1. - intro; P = px / res.y; P.y += lift * tall;   // on a phone the painting slides up, so the words don't cover Marc first
  dusk = smoothstep(.34, .60, day); night = smoothstep(.62, .92, day); rising = smoothstep(.66, 1., day);
  low = smoothstep(.02, .42, day); power = 1. - smoothstep(.50, .62, day); key = mix(vec3(2.05,1.90,1.72), vec3(3.0,1.42,.66), low);
  amb = four(vec3(.74,.70,.74), vec3(.74,.60,.64), vec3(.62,.44,.60), vec3(.120,.170,.315)); sunDir = normalize(mix(vec3(-.30,-.55,.78), vec3(-.80,-.10,.60), low));
  // where everything stands, in screen heights
  float big = mix(.00094, .00083, tall), k = mix(.00080, .00071, tall), feet = .955, mx = mix(max(.685 * ar, ar - .76), .52 * ar, tall), top = feet - 975. * k;
  F = vec2(mx - 350. * k, top + 770. * k); float flick = .80 + .12 * sin(t * 9.) + .10 * sin(t * 14.7 + 1.) + .08 * sin(t * 23.); fire = vec3(1.,.40,.11) * smoothstep(.66, .86, day) * flick * .95;
  // sky
  float horizon = mix(.375, .43, tall); vec2 s = P + look * .002; float up = horizon - s.y, h = clamp(up / .44, 0., 1.), gap = mix(.555 * ar, .68 * ar, tall);
  vec3 zen = four(vec3(.20,.44,.72), vec3(.30,.42,.66), vec3(.17,.20,.45), vec3(.012,.026,.080)), mid = four(vec3(.46,.69,.86), vec3(.80,.72,.72), vec3(.74,.42,.55), vec3(.030,.062,.160)), foot = four(vec3(.80,.89,.92), vec3(1.,.82,.60), vec3(1.,.58,.46), vec3(.085,.150,.300));
  vec3 col = mix(mix(foot, mid, smoothstep(0., .5, h)), zen, smoothstep(.28, 1., h));
  float across = (s.x - gap) * .78 - (s.y - .2) * .62, cloudy = texture(clouds, vec2(s.x * .7 + s.y, across * 1.5 + .2)).b, way = exp(-pow((across - .02 + (cloudy - .5) * .10) / .09, 2.));
  if (night > 0.) { col += night * way * (vec3(.10,.12,.19) * smoothstep(.30, .70, cloudy) + vec3(.07,.05,.06) * smoothstep(.55, .8, cloudy)) * smoothstep(.05, .5, h) * 1.2;
    for (int i = 0; i < 2; i++) { vec2 g = s * (i == 0 ? 62. : 130.) + float(i) * 13., id = floor(g); float r = hash(id), cut = i == 0 ? .86 : mix(.88, .58, way); vec2 off = vec2(hash(id + 3.), hash(id + 7.)) * .7 + .15; col += night * step(cut, r) * smoothstep(i == 0 ? .10 : .15, 0., length(fract(g) - off)) * .8 * mix(vec3(1.,.88,.74), vec3(.80,.90,1.), hash(id + 5.)) * (i == 0 ? .95 : .55) * smoothstep(-.02, .25, h); }
  }
  // wisps like the ones over the escarpment that day
  vec2 cu = vec2(s.x * .34 + s.y * .30 + t * .0016, s.y * 1.25 - s.x * .28 + .12); vec3 c = texture(clouds, cu).rgb; float cd = smoothstep(.36, 1., c.r) * smoothstep(.0, .10, up) * four(.80, .85, .85, .26);
  col = mix(col, mix(four(vec3(.76,.85,.92), vec3(.78,.62,.62), vec3(.44,.31,.50), vec3(.05,.08,.17)), four(vec3(1.), vec3(1.,.86,.68), vec3(1.,.56,.50), vec3(.13,.19,.33)), c.g), cd);
  // moonrise, from behind the escarpment
  vec2 md = P - vec2(gap + mix(.10, .02, tall) * rising, mix(.36, mix(.10, .15, tall), rising)); float mr = .027, dm = length(md); vec3 moon = mix(vec3(1.,.72,.46), vec3(.97,.96,.90), smoothstep(.2, .9, rising)); float seas = smoothstep(.40, .66, textureLod(clouds, md * 4.6 + vec2(.33, .61), 2.).b);
  col += night * moon * (exp(-dm * 13.) * .22 + exp(-dm * dm * 260.) * .16); col = mix(col, moon * (1. - .20 * seas) * (1. - .12 * dm / mr), smoothstep(mr, mr - 1.5 / res.y, dm) * smoothstep(.62, .72, day));
  if (night < 1.) for (int i = 0; i < 3; i++) { float n = float(i), a = t * (.13 + .018 * n) + n * 2.1; vec2 b = vec2(gap - .02 + .035 * n + .10 * cos(a), .13 + .022 * n + .028 * sin(a)); col = mix(col, vec3(.13,.12,.17), bird(vec2(P.x, -P.y) - vec2(b.x, -b.y), .0092 + .0014 * n, .26 + .10 * sin(t * 1.3 + n * 3.) + .5 * smoothstep(.86, 1., sin(t * .37 + n * 2.)) * sin(t * 9.)) * (1. - night) * .85); }
  // the escarpment across the valley
  vec2 fs = vec2(1.20, .400) * (1. + day * .02), fq = (P + look * .003 - vec2(gap - fs.x * .56, horizon - fs.y * .66)) / fs; vec4 f = at(far, fq, fs); f.a *= smoothstep(1., .80, fq.x);
  float blue = smoothstep(.02, .16, f.b - f.r), grain = pow(clamp(dot(f.rgb, vec3(.3,.5,.2)) / .32, .3, 1.8), 2.2), glow = smoothstep(four(1.1, 1.05, -.1, -.4), four(.8, .55, -.5, -.8), fq.y * 1.25 - .1);
  vec3 cliff = four(vec3(.095,.18,.35), vec3(.33,.22,.31), vec3(.13,.10,.25), vec3(.008,.017,.050)); cliff = mix(cliff, vec3(.92,.36,.20), glow * low * (1. - dusk) * .62) * mix(1., grain, .8), f.rgb = mix(f.rgb * (key * power * .42 + amb * .5), cliff, blue); f.rgb = mix(f.rgb, pow(foot, vec3(2.2)), four(.12, .22, .26, .10) * smoothstep(.30, .68, fq.y)); col = mix(col, show(f.rgb), f.a);
  // the wall on the right
  float rs = .60 * max(1., ar / 1.75) * (1. + day * .03) * mix(1., .80, tall); vec2 rz = vec2(rs), rq = (P + look * .006 - vec2(mix(mx + .15, .70 * ar, tall) + day * .012 + eye * .03, -.03 - day * .02)) / rz; vec4 a = at(right, rq, rz); vec3 m = facing(rightMap, rq);
  a.rgb = rock(a.rgb, m, sunAt(.035) * smoothstep(-.35, .15, m.x * 2. - 1. - .1 + .5) , 1.25, 1.) ; a.rgb = mix(a.rgb, pow(mid, vec3(2.2)), .07); col = mix(col, show(a.rgb), a.a);
  // the domes behind him, bushes moving in the wind
  float z = 1. + day * .022 + eye * .02; vec2 ds = vec2(2000., 1344.) * k * z, dq = (P + look * .007 - vec2(mx, feet)) / ds + vec2(1014. * k, 975. * k) / (vec2(2000., 1344.) * k); float flip = step(dq.x, 0.); dq.x = mix(dq.x, .004 - dq.x * .55, flip); vec2 q0 = dq; dq += look * vec2(.006, .004) * about(domesMap, q0).r;
  vec3 e = about(domesMap, dq); dq.x = max(dq.x, .001); dq += e.g * vec2(sin(t * 1.3 + P.x * 26. + P.y * 11.), .5 * sin(t * 1.7 + P.x * 19.)) * .0011; a = at(domes, dq, ds); m = facing(domesMap, dq); m.x = mix(m.x, 1. - m.x, flip);   // on very wide screens the domes mirror past their edge, mostly behind the overhang
 
  a.rgb = rock(a.rgb, m, sunAt(0.) * mix(.30, 1., e.b), .75, mix(.72, 1., e.r)); a.rgb = mix(a.rgb, pow(mid, vec3(2.2)), (1. - e.r) * .10); col = mix(col, show(a.rgb), a.a);
  // campfire down in the gully
  float lamp = smoothstep(.66, .86, day); if (lamp > 0.) { vec2 d = P - F; col += lamp * vec3(1.,.46,.16) * flick * (exp(-dot(d, d) * 260.) * .34 + exp(-length(d) * 9.) * .16);
    float y = -d.y / .034, w = (.0105 * (1. - y * .82) + .0022) * smoothstep(-.18, .1, y), sway = (texture(clouds, vec2(P.x * 3., P.y * 5. + t * .5)).b - .5) * .022 * clamp(y, 0., 1.2); float body = smoothstep(1., .35, abs(d.x + sway) / max(w, .0005)) * step(-.18, y) * smoothstep(1.15, .5, y + .35 * sin(t * 7. + d.x * 300.)); col = mix(col, mix(vec3(1.,.42,.10), vec3(1.,.88,.55), body * smoothstep(.8, .0, y)), body * lamp);
  }
  col = mix(col, foot * .8, texture(clouds, vec2(P.x * .4 + t * .003, P.y * .9)).b * smoothstep(.36, .52, P.y) * smoothstep(.95, .6, P.y) * dusk * .20);
  // the overhang on the left, always in shade, warmed by light bouncing off the far side
  float ls = mix(.445 * ar * (1. + .42 * clamp(ar - 2.25, 0., 1.4)), .53, tall) * (1. + day * .05); vec2 lz = vec2(ls, ls * 800. / 420.), lq = (P + look * .013 - vec2(mix(-.02, .62 * ar - .55, tall) - day * .02 - eye * .03, mix(-.10, -.07, tall) * ls - day * .02)) / lz; a = at(left, lq, lz); a.a *= smoothstep(1., .93, lq.y); m = facing(leftMap, lq);
  float bounce = power * mix(.55, .9, low) * (.35 + .9 * smoothstep(.35, 1., lq.x)) * max(0., .6 + (m.x * 2. - 1.)); vec3 shade = a.rgb; a.rgb = rock(a.rgb, m, 0., .22, .62) + shade * vec3(1.0,.52,.30) * bounce * .85; col = mix(col, show(a.rgb), a.a);
  // Marc and his boulder
  z = 1. + day * .045 + eye * .05; vec2 rds = vec2(1700., 1082.) * big * z; vec2 q = (P + look * .012 - vec2(mx, feet)) / rds + vec2(864., 713.) / vec2(1700., 1082.); a = at(ridge, q, rds); m = facing(ridgeMap, q); e = about(ridgeMap, q);
  float edge = 0.; for (int i = 1; i < 7; i++) edge += clamp(a.a - texture(ridge, clamp(q + vec2(-.0011, -.0026) * float(i), 0., 1.)).a * step(0., q.y - .0026 * float(i)), 0., 1.) / 6.;
  vec3 own = a.rgb; m.xy = mix(m.xy, vec2(.5), e.g * .55); a.rgb = rock(a.rgb, m, sunAt(-.02) * mix(mix(.35, 1., e.b), 1., e.g), 1.5, 1.); a.rgb += own * night * vec3(.10,.13,.20) * (1. - e.g); a.rgb = mix(a.rgb, own * m.b * 3. * vec3(1.02,1.0,1.10) + own * vec3(.34,.35,.42), max(night, .6 * dusk * (1. - power)) * e.g * .85); a.rgb += (own * 1.5 + .015) * edge * (vec3(.62,.80,1.15) * rising * 1.7 + vec3(.95,.50,.40) * dusk * (1. - night) * .5); col = mix(col, show(a.rgb), a.a);
  // keep the words readable, then settle into the blue of the next section
  vec2 p = px / res; vec3 navy = vec3(.078,.137,.247); col *= 1. - mix(.30 * smoothstep(.46, .12, p.x), .34 * smoothstep(.46, .20, p.y), tall) * (1. - night);
  col = mix(col, mix(vec3(.030,.052,.112), navy, .3), night * mix(smoothstep(.50, .12, p.x) * .30, smoothstep(.46, .10, p.y) * .35, tall)); col = mix(col, navy, max(smoothstep(.0, .02, rise) * smoothstep(.90 - rise * .7, 1., p.y), smoothstep(.45, 1., rise)));
  col = mix(col, vec3(.078,.102,.180), tall * smoothstep(.07, .0, p.y) * smoothstep(.93, .985, day));   // on a phone, the top of the page starts from the colour of the status bar
  o = vec4(col + (hash(px + fract(t)) - .5) * .014, 1.);
}`;

const load = src => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
const ease = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
// The project rooms: a rendered still, one thing in it that moves, and edges that melt into the page.
const room = (focus, samplers, motion) => common + `
uniform sampler2D room, ${samplers};
// one frame of a sheet, so many across and down
vec3 cel(sampler2D s, vec2 p, float n, vec2 grid){ n = floor(mod(n, grid.x * grid.y)); return texture(s, (vec2(mod(n, grid.x), floor(n / grid.x)) + clamp(p, .008, .992)) / grid).rgb; }
vec3 live(vec2 f, vec3 c){ ${motion} }
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), p = px / res; float tall = day;
  vec2 f = cover(px, vec2(4., 3.), vec2(${focus}, .5), 1.03) + look * vec2(.005, .004); vec3 col = live(f, texture(room, f).rgb);
  float side = mix(smoothstep(0., .42, p.x), 1., tall), ends = smoothstep(0., .20, p.y) * smoothstep(1., .90, p.y);
  o = vec4(mix(vec3(.078,.137,.247), col, side * ends) + (hash(px + fract(t)) - .5) * .012, 1.);
}`;
const laundry = room('.5', 'drum', `
  vec2 q = (f - vec2(0.5128, 0.6410)) / vec2(0.17521, 0.23362) + .5; float in_ = smoothstep(.478, .462, length(q - .5));
  return mix(c, cel(drum, q, t * 28., vec2(12., 8.)), in_);`);
const garage = room('.42', 'wire', `
  // beads of light run down the cable to the car; the map holds how far along the cable each point is
  vec2 w = texture(wire, f).rg, g = textureLod(wire, f, 3.).rg, h = textureLod(wire, f, 5.).rg; vec3 green = vec3(.22, 1., .55);
  float a = fract(w.r / max(w.g, .01) * 9. - t * .8), b = fract(g.r / max(g.g, .01) * 9. - t * .8), e = fract(h.r / max(h.g, .01) * 9. - t * .8);
  c += green * w.g * (.10 + 1.1 * exp(-pow((a - .5) * 7., 2.))) + green * g.g * .55 * exp(-pow((b - .5) * 5., 2.)) + green * h.g * .30 * (.4 + exp(-pow((e - .5) * 4., 2.)));
  vec2 r = (f - vec2(0.2822, 0.3541)) * vec2(4., 3.), k = (f - vec2(0.5411, 0.5593)) * vec2(4., 3.); float beat = .5 + .5 * sin(t * 2.2);
  return c + green * (exp(-dot(r, r) * 90.) * .16 * beat + exp(-dot(k, k) * 60.) * .22 * (.5 + .5 * sin(t * .8 * 6.283)));`);
const kitchen = room('.72', 'feed', `
  // a dose drops, sits a while, then quietly goes (somebody ate it)
  vec2 q = (f - vec2(0.6321, 0.7547)) / vec2(0.20755, 0.27673) + .5; float s = mod(t - 37.5, 10.), n = min(s * 24., 46.), in_ = smoothstep(0., .04, q.x) * smoothstep(1., .96, q.x) * smoothstep(.225, .245, q.y) * smoothstep(1., .96, q.y);
  vec3 bowl = mix(cel(feed, q, n, vec2(8., 6.)), cel(feed, q, 0., vec2(8., 6.)), smoothstep(6.5, 9., s)); vec2 l = (f - vec2(0.6317, 0.6631)) * vec2(4., 3.);
  return mix(c, bowl, in_) + vec3(.6,.85,1.) * exp(-dot(l, l) * 900.) * .5 * step(s, 2.2) * (.5 + .5 * sin(s * 14.));`);

const pointer = { x: 0, y: 0 };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });

// whatever goes wrong, a scene that can't run shows its still picture
const standIn = host => { host.classList.remove('live'); host.classList.add('still'); };
if (self.WebGL2RenderingContext) document.documentElement.classList.add('gl');
const scene = (host, ...rest) => { new IntersectionObserver((e, seen) => { if (e.some(x => x.isIntersecting)) { seen.disconnect(); start(host, ...rest).catch(e => { console.error(e); standIn(host); }); } }, { rootMargin: '200% 0px' }).observe(host); };
async function start(host, frag, files, progress) {
  const canvas = host.querySelector('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return standIn(host);
  let dead = false; canvas.addEventListener('webglcontextlost', () => { dead = true; standIn(host); });
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('scene did not link'); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(program, n), at = { res: u('res'), look: u('look'), t: u('t'), day: u('day'), intro: u('intro'), rise: u('rise'), lift: u('lift'), spill: u('spill') };
  const images = await Promise.all(Object.values(files).map(f => load(`assets/${f}.webp`)));
  Object.keys(files).forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[i]); const loop = name === 'clouds', data = /map$/i.test(name); if (!data) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, data ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, loop ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.uniform1i(u(name), i);
  });
  let on = false, id = 0, born = 0, last = 0, trim = 1, slow = 0, day = null; const look = { x: 0, y: 0 };
  const draw = (now, ahead) => {
    id = 0; if (dead || gl.isContextLost()) return; if (ahead !== true && (!on || document.hidden)) return; const calm = still.matches; born ||= now; const dt = Math.min(100, now - last); last = now;
    const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = devicePixelRatio || 1, sharp = Math.min(dpr, 2, Math.max(1, Math.sqrt(8e6 / (cw * ch))));
    // soften a little only if the device is truly struggling (under 20 frames a second), never below one pixel per CSS pixel
    if (!calm && now - born > 3000 && trim > .6) { slow = dt > 50 ? slow + 1 : 0; if (slow > 40) { trim *= .8; slow = 0; } }
    const scale = Math.max(Math.min(1, dpr), sharp * trim);
    const w = Math.round(cw * scale), h = Math.round(ch * scale); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const p = progress(host); day = day === null || calm ? p.day : day + (p.day - day) * Math.min(1, dt * .006); const k = Math.min(1, dt * .0035); look.x += (pointer.x - look.x) * k; look.y += (pointer.y - look.y) * k;
    const drift = now * .00025; const spill = Math.round((parseFloat(getComputedStyle(host).getPropertyValue('--spill')) || 0) * scale); gl.uniform1f(at.spill, spill); gl.uniform2f(at.res, w, h - spill); gl.uniform2f(at.look, calm ? 0 : look.x + .22 * Math.sin(drift), calm ? 0 : look.y * .8 + .18 * Math.sin(drift * 1.3));
    gl.uniform1f(at.t, calm ? 40 : (now / 1000 + 36) % 3600); gl.uniform1f(at.day, day); gl.uniform1f(at.rise, p.rise || 0); gl.uniform1f(at.lift, p.lift || 0); gl.uniform1f(at.intro, calm ? 1 : 1 - (1 - Math.min(1, (now - born) / 3200)) ** 3);
    gl.drawArrays(gl.TRIANGLES, 0, 3); host.classList.add('live'); if (!calm) wake();
  };
  const wake = () => { if (!id) id = requestAnimationFrame(draw); };
  draw(performance.now(), true); born = 0;   // the first frame is ready before anyone scrolls to it
  new IntersectionObserver(es => { on = es.at(-1).isIntersecting; wake(); }).observe(canvas);
  for (const e of ['scroll', 'resize']) addEventListener(e, wake, { passive: true }); document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake);
}

// Safari cuts sticky pictures off at its bars, so on phones the browser moves these two in step with the scroll instead (style.css, .ride)
if (CSS.supports('animation-timeline: scroll(root)')) {
  const lead = 70, views = ['.canyon', '.climb'].map(s => document.querySelector(s + ' .view')), measure = () => { for (const v of views) {
    const host = v.parentElement, from = host.getBoundingClientRect().top + scrollY + v.offsetTop + lead, far = Math.max(0, host.offsetHeight - v.offsetTop - (host.matches('.climb') ? 0 : v.offsetHeight));   // the climb is the last thing on the page, so it never lets go
    v.style.setProperty('--far', far + 'px'); v.style.animationRange = `${from}px ${from + far}px`;
  } };
  document.documentElement.classList.add('ride'); measure(); new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure);
}

const phone = matchMedia('(max-width: 860px), (max-aspect-ratio: 1)');
// the route in the corner: which section you are in, how far along, and whether there is more below
const route = document.querySelector('.route'), stops = [...route.querySelectorAll('li a')], next = route.querySelector('.next'), parts = stops.map(a => document.querySelector(a.hash)), words = [...document.querySelectorAll('section :is(h2, h3, p, blockquote, small)')]; let here = 0, rest = 0;
const track = e => {
  const y = scrollY, tall = innerHeight, end = document.documentElement.scrollHeight - tall, starts = parts.map((p, i) => i ? p.getBoundingClientRect().top + y - tall / 2 : 0);
  here = Math.max(0, starts.findLastIndex(s => y >= s)); const far = here < stops.length - 1 ? (y - starts[here]) / (starts[here + 1] - starts[here]) : 0;
  route.style.setProperty('--at', Math.max(0, here + far) / (stops.length - 1));
  stops.forEach((a, i) => { a.classList.toggle('past', i < here); if (i === here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  next.href = stops[Math.min(here + 1, stops.length - 1)].hash;
  route.classList.toggle('open', y < tall * .12); route.classList.toggle('end', y > end - 40); route.classList.toggle('day', parts.at(-1).getBoundingClientRect().top < tall * (phone.matches ? .46 : .7));   // dark once the last scene is light behind it
  const name = stops[here].firstElementChild.getBoundingClientRect(), room = 20;   // the name steps aside for words
  route.classList.toggle('busy', words.some(w => { const r = w.getBoundingClientRect(); return r.right > name.left - room && r.left < name.right && r.bottom > name.top - room && r.top < name.bottom + room; }));
  if (e?.type === 'scroll') { route.classList.add('moving'); clearTimeout(rest); rest = setTimeout(() => route.classList.remove('moving'), 1400); }
};
track(); addEventListener('scroll', track, { passive: true }); addEventListener('resize', track); new ResizeObserver(track).observe(document.body);
// glide to a neighbour, jump to anything further
route.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a || still.matches || Math.abs(stops.findIndex(s => s.hash === a.hash) - here) > 1) return;
  const s = document.documentElement.style; s.scrollBehavior = 'smooth'; setTimeout(() => { s.scrollBehavior = ''; }, 1000);
});
const pinned = host => -host.getBoundingClientRect().top / innerHeight;
scene(document.querySelector('.canyon'), canyon, { ridge: 'ridge', ridgeMap: 'ridge-map', domes: 'domes', domesMap: 'domes-map', left: 'wall-left', leftMap: 'wall-left-map', right: 'wall-right', rightMap: 'wall-right-map', far: 'far', clouds: 'clouds' }, host => { const v = pinned(host); host.style.setProperty('--gone', ease(.22, .62, v)); return { day: 1 - Math.min(1, Math.max(0, (v - .02) / .74)), lift: .23 * Math.min(1, Math.max(0, v - .35)) ** 1.5, rise: ease(1.07, .20, host.getBoundingClientRect().bottom / innerHeight) }; });
scene(document.querySelector('#talk'), stage, { man: 'speaker', clouds: 'clouds' }, host => ({ day: ease(-.55, .05, pinned(host)) }));
const stacked = host => ({ day: +(host.querySelector('.view').offsetWidth > innerWidth * .8) });
scene(document.querySelector('#localthings'), laundry, { room: 'laundry', drum: 'laundry-drum' }, stacked);
scene(document.querySelector('#chargepoint'), garage, { room: 'garage', wire: 'garage-wire' }, stacked);
scene(document.querySelector('#feedernet'), kitchen, { room: 'kitchen', feed: 'kitchen-feed' }, stacked);
scene(document.querySelector('.climb'), climb, { gold: 'land-gold', dusk: 'land-dusk', night: 'land-night', map: 'land-map', clouds: 'clouds', wall: 'climb' }, () => { const v = 1.15 - document.querySelector('#hello').getBoundingClientRect().top / innerHeight; document.documentElement.style.background = v > .4 ? '#ecd59e' : ''; return { day: 1 - (phone.matches ? ease(.05, .95, v) : ease(-.1, .62, v)), rise: Math.min(2, Math.max(0, v)) }; });
