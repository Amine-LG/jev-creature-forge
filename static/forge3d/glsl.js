// Shader pieces shared by skin, shells, strands, eyes and ground.
export const FETCH = /* glsl */`
uniform highp sampler2D tPos, tNor, tDir, tMain, tTip, tRoot;
const int CW = 256;
ivec2 at(float id) { int i = int(id + .5); return ivec2(i % CW, i / CW); }
`;

// Where along a hair (t = 0 root .. 1 tip) sits relative to its root: it leaves the
// skin at an angle and lies down along the groom direction, heavier hair more so.
export const HAIR = /* glsl */`
uniform float uTime, uRaise, uWind;
float hairLift(float len) { return .22 + .28 * smoothstep(.006, .055, len) + uRaise; }
vec3 hairPoint(vec3 n, vec3 d, float len, float t, vec3 rnd) {
  float lift = clamp(hairLift(len) * (.8 + .4 * rnd.x), 0., .95), flat_ = sqrt(1. - lift * lift);
  vec3 side = cross(n, d);
  vec3 dd = normalize(d + side * (rnd.y - .5) * (.26 + 2.4 * smoothstep(.02, .09, len) * .22));
  float sag = smoothstep(.03, .10, len) * .34 * t * t; dd = normalize(dd + side * (rnd.z - .5) * .7 * t * smoothstep(.012, .05, len));
  float sway = uWind * len * t * t * (sin(uTime * 1.7 + rnd.z * 6.3) * .5 + sin(uTime * 3.1 + rnd.x * 9.) * .25);
  return len * (n * (lift * t - .42 * lift * t * t) + dd * (flat_ * t + .30 * lift * t * t)) + vec3(0., -sag * len, 0.) + side * sway;
}
vec3 hairTangent(vec3 n, vec3 d, float len, float t, vec3 rnd) {
  return normalize(hairPoint(n, d, len, min(t + .12, 1.05), rnd) - hairPoint(n, d, len, max(t - .06, 0.), rnd) + d * 1e-6);
}
`;

export const LIGHT = /* glsl */`
uniform vec3 sunDir, sunColor, sh[9];
uniform highp sampler2DShadow tShadow; uniform mat4 shadowMatrix; uniform float shadowSoft;
uniform sampler2D tEnv; uniform float envRotation; uniform vec3 envGain;
uniform vec4 highlight; uniform float highlightR;
vec3 spot(vec3 c, vec3 p) { if (highlight.w <= .001) return c; float k = 1. - smoothstep(.70, 1.35, distance(p, highlight.xyz) / highlightR); return c * mix(1. - .52 * highlight.w, 1. + .16 * highlight.w, k); }
vec3 ambient(vec3 n) {
  return max(vec3(0.), sh[0] + sh[1] * n.y + sh[2] * n.z + sh[3] * n.x + sh[4] * (n.x * n.y) + sh[5] * (n.y * n.z)
    + sh[6] * (3. * n.z * n.z - 1.) + sh[7] * (n.x * n.z) + sh[8] * (n.x * n.x - n.y * n.y));
}
vec3 env(vec3 d, float lod) {
  float u = atan(d.z, d.x) / 6.2831853 + .5 + envRotation, v = acos(clamp(-d.y, -1., 1.)) / 3.14159265;
  return textureLod(tEnv, vec2(u, v), lod).rgb * envGain;
}
uniform float water, clock;
// Light bent by moving water, projected along the sun.
float caustic(vec3 p) { vec2 q = (p.xz - sunDir.xz / max(sunDir.y, .2) * p.y) * 9.; float a = 0.; for (int i = 0; i < 3; i++) { float k = float(i); q += vec2(sin(q.y * 1.1 + clock * .7 + k * 2.), cos(q.x * 1.2 - clock * .6 + k)) * .8; a += abs(sin(q.x * .9 + k) + cos(q.y * .8 - k)) * .5; } return .45 + 2.2 * pow(max(0., 1.15 - a * .55), 5.); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sunVisible(vec3 p, float bias) {
  vec4 q = shadowMatrix * vec4(p, 1.); if (any(lessThan(q.xy, vec2(0.))) || any(greaterThan(q.xy, vec2(1.)))) return water > 0. ? mix(1., caustic(p), water * .8) : 1.;
  float a = hash12(gl_FragCoord.xy) * 6.283, s = 0.;
  for (int i = 0; i < SHADOW_TAPS; i++) { float r = sqrt((float(i) + .5) / float(SHADOW_TAPS)); s += texture(tShadow, vec3(q.xy + r * shadowSoft * vec2(cos(a), sin(a)), q.z - bias)); a += 2.39996; }
  s /= float(SHADOW_TAPS); return water > 0. ? s * mix(1., caustic(p), water * .8) : s;
}
vec3 hairLight(vec3 albedo, vec3 T, vec3 N, vec3 V, float ao, float vis, float shine) {
  vec3 L = sunDir, H = normalize(L + V);
  float tl = dot(T, L), sinTL = sqrt(max(0., 1. - tl * tl)), nl = dot(N, L);
  float wrap = clamp((nl + .35) / 1.35, 0., 1.);
  vec3 c = albedo * (sunColor * vis * wrap * mix(.55, 1., sinTL) + ambient(normalize(N + vec3(0., .12, 0.))) * ao);
  float th1 = dot(normalize(T - N * .10), H), th2 = dot(normalize(T + N * .14), H);
  float s1 = pow(sqrt(max(0., 1. - th1 * th1)), 90.), s2 = pow(sqrt(max(0., 1. - th2 * th2)), 16.);
  c += sunColor * vis * wrap * shine * (s1 * .10 + s2 * .16 * albedo * 3.);
  float fres = pow(1. - clamp(dot(N, V), 0., 1.), 4.);
  c += ambient(normalize(reflect(-V, N) + N)) * shine * ao * (.018 + .10 * fres) ;
  c += albedo * sunColor * vis * pow(clamp(dot(-V, L), 0., 1.), 5.) * .8;                 // light through the outer coat
  return c;
}
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
vec3 wetLight(vec3 albedo, vec3 N, vec3 V, float rough, float vis, float ao) {
  vec3 L = sunDir, H = normalize(L + V); float nv = clamp(dot(N, V), .02, 1.), nl = max(0., dot(N, L));
  float F = .04 + .96 * pow(1. - nv, 5.);
  vec3 c = albedo * (sunColor * vis * nl + ambient(N) * ao);
  c += sunColor * vis * nl * ggx(max(0., dot(N, H)), rough * rough) * F * .8;
  c += env(reflect(-V, N), 1.5 + rough * 6.) * F * ao;
  return c;
}
`;
