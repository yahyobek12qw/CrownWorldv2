export const vertex = `#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vP;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  vP = aPosition;
  mat3 m = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((m * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

/**
 * Butun xarita bitta to'rtburchakda chiziladi. Teksturalar katak o'lchamida:
 *  uTerrain: r = yer turi, g = qirg'oqqacha masofa, b = soya, uOwner: egasi, uPalette: davlat rangi va munosabati.
 */
export const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 vP;
out vec4 finalColor;
uniform sampler2D uTerrain;
uniform sampler2D uOwner;
uniform sampler2D uPalette;
uniform vec2 uSize;
uniform float uScale;
uniform float uTime;
uniform float uPlay;
uniform float uHover;
uniform vec4 uPick;
uniform vec3 uPickColor;

const vec3 LAND[9] = vec3[9](
  vec3(0.16,0.42,0.52), vec3(0.58,0.68,0.33), vec3(0.25,0.44,0.27), vec3(0.77,0.71,0.39), vec3(0.89,0.76,0.51),
  vec3(0.42,0.49,0.33), vec3(0.60,0.52,0.43), vec3(0.92,0.93,0.92), vec3(0.23,0.52,0.63));

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15;
  return float(n & 0xffffffu) / 16777215.0;
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
int own(ivec2 c) {
  if (c.x < 0 || c.y < 0 || c.x >= int(uSize.x) || c.y >= int(uSize.y)) return 0;
  return int(texelFetch(uOwner, c, 0).r * 255.0 + 0.5);
}
vec4 terr(ivec2 c) { return texelFetch(uTerrain, clamp(c, ivec2(0), ivec2(uSize) - 1), 0); }

vec3 clouds(vec2 p) {
  vec2 q = floor(p / 2.0) * 2.0;
  float n = vnoise(q * 0.035 + uTime * 0.012) * 0.6 + vnoise(q * 0.09 - uTime * 0.008) * 0.3 + vnoise(q * 0.23) * 0.1;
  float s = floor(n * 6.0) / 6.0;
  return mix(vec3(0.50, 0.55, 0.55), vec3(0.95, 0.93, 0.87), smoothstep(0.2, 0.75, s));
}

void main() {
  vec2 p = vP;
  float outside = max(max(-p.x, -p.y), max(p.x - uSize.x, p.y - uSize.y));
  float farMap = 1.0 - smoothstep(2.0, 4.2, uScale);
  // Xarita ramkasi: uzoqda qirrada siyoh chiziq va uning ichida punktir
  float rim = abs(outside) * uScale;
  float along = max(-p.x, p.x - uSize.x) > max(-p.y, p.y - uSize.y) ? p.y : p.x;
  bool frameInk = rim < 1.6 || (outside < 0.0 && rim > 5.0 && rim < 8.0 && fract(along * uScale / 26.0) < 0.62);
  if (frameInk && farMap > 0.05) { finalColor = vec4(mix(outside > 0.0 ? clouds(p) : vec3(0.45, 0.50, 0.48), vec3(0.20, 0.19, 0.16), 0.75 * farMap), 1.0); return; }
  if (outside > 0.0) { finalColor = vec4(clouds(p), 1.0); return; }

  ivec2 c = ivec2(floor(p));
  vec2 f = fract(p);
  vec4 t = terr(c);
  int id = int(t.r * 255.0 / 16.0 + 0.5);
  float coast = t.g * 255.0;
  float shade = t.b * 2.0 - 1.0;
  float h = hash(vec2(c));
  // Yaqinda har katak 8 x 8 mayda pikselga bo'linadi
  vec2 sub = floor(f * 8.0);
  float hs = hash(vec2(c) * 8.0 + sub);
  float near = smoothstep(5.0, 11.0, uScale);
  float far = 1.0 - smoothstep(2.0, 4.2, uScale);

  vec3 col;
  bool sea = id == 0;
  if (sea) {
    float deep = clamp(coast / 46.0 + (h - 0.5) * 0.05, 0.0, 1.0);
    float band = floor(deep * 9.0) / 9.0;
    col = mix(vec3(0.27, 0.58, 0.63), vec3(0.09, 0.21, 0.36), sqrt(mix(band, deep, 0.5)));
    col *= 1.0 + shade * 0.25;
    float wave = hash(vec2(floor(p.x + floor(p.y * 2.0) * 3.7), floor(p.y * 2.0)));
    float roll = fract(wave + uTime * 0.12);
    col += vec3(0.06) * step(0.965, wave) * step(roll, 0.5) * smoothstep(3.0, 6.0, uScale);
    if (coast < 1.0) col = mix(col, vec3(0.70, 0.86, 0.83), 0.28 + 0.14 * sin(uTime * 1.6 + float(c.x + c.y) * 0.5));
    // Uzoqda: pergament dengiz, qirg'oq bo'ylab chiziqlar
    vec3 paper = vec3(0.52, 0.58, 0.55) * (0.97 + 0.05 * vnoise(p * 0.05)) + shade * 0.03;
    float ink = coast < 9.0 && mod(coast, 3.0) < 1.0 ? 0.13 * (1.0 - coast / 9.0) : 0.0;
    col = mix(col, paper - ink, far * 0.88);
    finalColor = vec4(col, 1.0);
    return;
  }

  col = LAND[id];
  float tone = floor(h * 3.0) - 1.0;
  col *= 1.0 + tone * (id == 8 ? 0.02 : 0.035);
  if (id == 8) {
    float w = fract(hash(vec2(c.x + int(sub.y), c.y)) + uTime * 0.25 + sub.x / 8.0);
    col += 0.10 * near * step(0.9, w);
  } else {
    col *= 1.0 + near * (floor(hs * 4.0) / 4.0 - 0.4) * (id == 7 ? 0.05 : 0.11);
    if (id <= 3) col = mix(col, col * 0.78, near * step(0.95, hs));
    if (id == 4) col *= 1.0 + near * 0.06 * step(0.7, fract((f.y * 8.0 + sin(p.x * 1.3) * 1.5) / 4.0));
    if (id == 6) col = mix(col, vec3(0.78, 0.72, 0.62), 0.5 * clamp(shade * 1.6, 0.0, 1.0));
    if (coast < 1.0) col = mix(col, vec3(0.88, 0.79, 0.56), 0.35);
  }
  float relief = clamp(1.0 + shade * (id == 6 || id == 7 ? 0.95 : 0.7), 0.45, 1.5);

  // Pergament ko'rinish
  vec3 paper = vec3(0.87, 0.80, 0.63) * (0.95 + 0.08 * vnoise(p * 0.06));
  if (id == 2) paper *= 0.94;
  if (id == 6 || id == 7) paper *= 0.90;
  if (id == 8) paper = vec3(0.46, 0.58, 0.58);
  col = mix(col, paper, far * 0.86) * mix(relief, 1.0 + shade * 0.75, far);

  int o = own(c);
  if (o > 0) {
    vec4 pal = texelFetch(uPalette, ivec2(o, 0), 0);
    vec4 info = texelFetch(uPalette, ivec2(o, 1), 0);
    int rel = int(info.r * 255.0 + 0.5);
    float minor = info.g > 0.5 ? 1.0 : 0.0;
    bool hot = uHover > 0.5 && o == int(uHover + 0.5);
    float base = mix(mix(0.40, 0.18, near), 0.66, far) * mix(1.0, 0.42, minor);
    if (id == 8) base *= 0.45;

    // Chegara: katak qirrasigacha masofa, ekran pikselida
    float d = 9.0;
    int foe = o;
    int k;
    k = own(c + ivec2(-1, 0)); if (k != o) { if (f.x < d) { d = f.x; foe = k; } }
    k = own(c + ivec2(1, 0)); if (k != o) { if (1.0 - f.x < d) { d = 1.0 - f.x; foe = k; } }
    k = own(c + ivec2(0, -1)); if (k != o) { if (f.y < d) { d = f.y; foe = k; } }
    k = own(c + ivec2(0, 1)); if (k != o) { if (1.0 - f.y < d) { d = 1.0 - f.y; foe = k; } }
    float inner = 0.0;
    for (int i = 0; i < 4; i++) {
      ivec2 q = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1);
      if (own(c + q) != o) inner += 0.5;
      if (own(c + q * 2) != o) inner += 0.3;
      if (own(c + q * 4) != o) inner += 0.15;
    }
    inner = min(1.0, inner);
    col = mix(col, pal.rgb * (0.86 + 0.2 * relief), clamp(base + inner * mix(0.34, 0.12, near) * (1.0 - 0.5 * minor), 0.0, 0.9));

    if (hot) col = mix(col, pal.rgb * 0.75 + 0.36, 0.36);
    float px = d * uScale;
    int frel = int(texelFetch(uPalette, ivec2(foe, 1), 0).r * 255.0 + 0.5);
    bool war = rel == 2 && frel == 1 || rel == 1 && frel == 2;
    float width = mix(1.7, 2.6, near) * (minor > 0.5 ? 0.75 : 1.0) * (war || hot ? 1.5 : 1.0);
    if (px < width) {
      vec3 line = rel == 1 ? vec3(0.98, 0.86, 0.45) : pal.rgb * 0.32;
      if (war) line = mix(vec3(1.0, 0.45, 0.25), vec3(1.0, 0.98, 0.92), 0.5 + 0.5 * sin(uTime * 5.0 + float(c.x + c.y) * 0.3));
      if (hot) line = vec3(1.0, 0.98, 0.9);
      col = mix(col, line, rel == 1 || war || hot ? 0.95 : 0.8 - 0.35 * minor);
    }
  } else if (uPlay < 0.5) {
    col *= 1.04;
  }
  // Tanlash paytida: bosilsa qaysi kataklar bizniki bo'lishi
  if (uPick.w > 0.5) {
    vec2 q = vec2(c) - uPick.xy;
    if (dot(q, q) <= uPick.z * uPick.z + 1.0 && (o == 0 || uPick.w > 1.5)) col = mix(col, uPickColor, 0.55 + 0.15 * sin(uTime * 4.0));
  }
  if (coast < 1.0 && far > 0.0) col = mix(col, vec3(0.24, 0.2, 0.15), far * 0.55);
  finalColor = vec4(col, 1.0);
}`;
