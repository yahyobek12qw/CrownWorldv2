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
 * Butun xarita bitta to'rtburchakda chiziladi. Teksturalar:
 *  uTerrain: r = yer turi, g = qirg'oqqacha masofa (katakda)
 *  uRelief: r = soya, g = dengiz chuqurligi (silliq o'qiladi)
 *  uOwner: egasi, uPalette: davlat rangi va munosabati.
 * uUnit: ekran kattaligi, 1 = 1280 x 720 oyna.
 */
export const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 vP;
out vec4 finalColor;
uniform sampler2D uTerrain;
uniform sampler2D uRelief;
uniform sampler2D uOwner;
uniform sampler2D uPalette;
uniform vec2 uSize;
uniform float uScale;
uniform float uUnit;
uniform float uTime;
uniform float uPlay;
uniform float uHover;
uniform vec4 uPick;
uniform float uFlash;
uniform float uRelate;

// dengiz, o'tloq, o'rmon, dasht, cho'l, botqoq, tog', qor, daryo
const vec3 LAND[9] = vec3[9](
  vec3(0.529, 0.588, 0.741), vec3(0.765, 0.812, 0.596), vec3(0.373, 0.561, 0.408), vec3(0.925, 0.827, 0.627), vec3(0.941, 0.788, 0.624),
  vec3(0.663, 0.678, 0.525), vec3(0.863, 0.702, 0.706), vec3(0.953, 0.894, 0.902), vec3(0.435, 0.525, 0.733));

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
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
int own(ivec2 c) {
  return int(texelFetch(uOwner, clamp(c, ivec2(1), ivec2(uSize) - 2), 0).r * 255.0 + 0.5);
}
int kind(ivec2 c) {
  return int(texelFetch(uTerrain, clamp(c, ivec2(1), ivec2(uSize) - 2), 0).r * 255.0 / 16.0 + 0.5);
}

/** Xarita tashqarisidagi oppoq bulutlar: a = qoplanish */
vec4 clouds(vec2 p, float edge) {
  vec2 q = p * 0.013 + vec2(uTime * 0.0035, 0.0);
  float n = fbm(q) + smoothstep(24.0, 110.0, edge) * 0.21 - 0.07;
  float up = fbm(q - vec2(0.05, 0.06)) + smoothstep(24.0, 110.0, edge) * 0.21 - 0.07;
  float a = smoothstep(0.515, 0.55, n);
  float lit = clamp((n - up) * 5.0 + 0.5, 0.0, 1.0);
  return vec4(mix(vec3(0.925, 0.839, 0.800), vec3(0.976, 0.925, 0.886), smoothstep(0.1, 0.75, lit + (n - 0.55) * 1.6)), a);
}

vec3 water(vec2 p, vec2 rel, float coast, float farMap, float near) {
  float d = rel.y;
  vec3 col = mix(vec3(0.624, 0.686, 0.816), vec3(0.490, 0.561, 0.745), smoothstep(0.0, 0.30, d));
  col = mix(col, vec3(0.329, 0.408, 0.643), smoothstep(0.10, 0.88, d));
  col *= 1.0 + (rel.x - 0.5) * 0.55;
  col *= 1.0 + near * (hash(floor(p)) - 0.5) * 0.022;
  // Uzoqda: qadimiy xarita qog'ozi
  vec3 paper = vec3(0.596, 0.655, 0.796) * (0.93 + 0.13 * fbm(p * 0.02)) + (rel.x - 0.5) * 0.03;
  float line = step(hash(vec2(floor(p.x / 7.0 + hash(vec2(floor(p.y / 1.6), 3.0)) * 9.0), floor(p.y / 1.6))), 0.42) * step(fract(p.y / 1.6), 0.45);
  paper *= 1.0 - 0.34 * line * smoothstep(9.0, 1.0, coast) * step(coast, 8.0);
  return mix(col, paper, farMap);
}

void main() {
  vec2 p = vP;
  float Z = uScale / uUnit;
  float outside = max(max(-p.x, -p.y), max(p.x - uSize.x, p.y - uSize.y));
  float farMap = 1.0 - smoothstep(1.9, 3.1, Z);
  float near = smoothstep(7.0, 15.0, Z);
  float px = 1.0 / uScale * uUnit; // bir "ekran nuqtasi" necha katak
  vec2 uv = p / uSize;

  // Chetdan tashqarida dunyo davom etadi: xarita aksi, ustida xira parda va bulutlar
  bool out0 = outside > 0.0;
  vec2 P = p;
  if (out0) {
    P = mix(p, -p, vec2(lessThan(p, vec2(0.0))));
    P = mix(P, 2.0 * uSize - P, vec2(greaterThan(P, uSize)));
    P = clamp(P, vec2(0.5), uSize - 0.5);
    uv = P / uSize;
  }

  ivec2 c = clamp(ivec2(floor(P)), ivec2(1), ivec2(uSize) - 2);
  vec2 f = fract(P);
  vec4 t = texelFetch(uTerrain, c, 0);
  int id = int(t.r * 255.0 / 16.0 + 0.5);
  float coast = t.g * 255.0;
  // Yaqinda soya ham katak-katak
  vec2 rel = texture(uRelief, mix(uv, (vec2(c) + 0.5) / uSize, step(6.0, Z) * step(0.5, t.r * 255.0 / 16.0))).rg;
  float shade = rel.x * 2.0 - 1.0;
  float h = hash(vec2(c));
  vec3 col;

  if (id == 0) {
    col = water(P, rel, coast, farMap, near);
    // Qirg'oq ostidagi ingichka chiziq
    if (coast < 1.0 && farMap < 1.0) {
      float d = 9.0;
      if (kind(c + ivec2(0, -1)) > 0) d = min(d, f.y);
      if (kind(c + ivec2(-1, 0)) > 0) d = min(d, f.x);
      if (kind(c + ivec2(1, 0)) > 0) d = min(d, 1.0 - f.x);
      if (kind(c + ivec2(0, 1)) > 0) d = min(d, 1.0 - f.y);
      col = mix(col, vec3(0.290, 0.247, 0.471), (1.0 - farMap) * 0.55 * step(d, max(0.07, 0.9 * px)));
    }
  } else {
    col = LAND[id];
    float broad = vnoise(vec2(c) * 0.23) - 0.5;
    col *= 1.0 + (h - 0.5) * 0.05 + broad * 0.10;
    col.r *= 1.0 + broad * 0.05;
    // Tog': yorug' yonbag'ri och, soyasi yashil
    if (id == 6) col = mix(vec3(0.612, 0.498, 0.651), vec3(0.949, 0.812, 0.788), smoothstep(-0.30, 0.34, shade + broad * 0.3));
    if (id == 7) col = mix(vec3(0.753, 0.663, 0.776), vec3(0.992, 0.945, 0.941), smoothstep(-0.38, 0.20, shade + broad * 0.3));
    if (id == 8) col = LAND[8] * (1.0 + near * 0.12);
    // O'rtacha masofada o'rmon do'ngchalari
    float mid = smoothstep(2.6, 4.0, Z) * (1.0 - smoothstep(8.0, 11.0, Z));
    if (id == 2 && mid > 0.0) {
      vec2 g = p * 0.62 + (vnoise(p * 0.3) - 0.5) * 1.6, q = fract(g) - 0.5 - (vec2(hash(floor(g)), hash(floor(g) + 91.0)) - 0.5) * 0.4;
      float r = length(q);
      if (hash(floor(g) + 17.0) > 0.62 && r < 0.36) col *= 1.0 + mid * 0.17 * clamp(-(q.x + q.y) * 3.0 - 0.15, -1.0, 0.8);
    }
    // Yaqinda siyrak o'tlar
    if (near > 0.0 && id != 8 && id != 7) {
      vec2 s = floor(f * 16.0), at = floor(vec2(hash(vec2(c) + 7.0), hash(vec2(c) + 23.0)) * 13.0);
      if (h > 0.86 && s.y - at.y == 0.0 && s.x - at.x >= 0.0 && s.x - at.x < 2.0) col = mix(col, vec3(0.27, 0.30, 0.17), 0.6 * near);
      if (h > 0.93 && s.y - at.y == -1.0 && s.x - at.x == 1.0) col = mix(col, vec3(0.27, 0.30, 0.17), 0.6 * near);
    }
    float light = 1.0 + shade * mix(mix(0.50, 0.40, farMap * uPlay), 0.24, near);
    if (id == 8) light = 1.0 + shade * 0.1;

    vec3 paper = vec3(0.941, 0.851, 0.682) * (0.94 + 0.11 * fbm(p * 0.03));
    if (id == 2) paper *= vec3(0.82, 0.93, 0.80);
    if (id == 8) paper = vec3(0.435, 0.525, 0.733);
    paper *= mix(1.0, 0.97, uPlay);
    col = mix(col, paper, farMap * 0.93);
    if (uPlay < 0.5) col *= mix(0.88, 1.0, farMap);

    int o = out0 ? 0 : own(c);
    bool lit = false;
    if (o > 0) {
      vec4 pal = texelFetch(uPalette, ivec2(o, 0), 0);
      vec4 info = texelFetch(uPalette, ivec2(o, 1), 0);
      bool minor = info.g > 0.5;
      bool hot = uHover > 0.5 && o == int(uHover + 0.5);
      float lum = dot(pal.rgb, vec3(0.3, 0.59, 0.11));
      float pale = smoothstep(0.55, 0.8, lum); // och rang yerni oqartiradi, to'q rang bo'yaydi
      float k = mix(0.58, 0.40, pale);
      k = mix(k, mix(0.30, 0.10, pale), near);
      k = mix(k, mix(0.60, 0.14, pale), farMap);
      if (minor) k *= mix(0.88, 0.7, farMap);
      if (id == 8) k *= 0.25;
      if (id == 2) k *= mix(1.0, 0.82, pale);
      // Munosabat ko'rinishi: o'z yerimiz, dushman va ittifoqchi yorqin, qolganlar bir tekis och
      int bond = int(info.r * 255.0 + 0.5);
      if (uRelate > 0.5) k = bond > 0 ? mix(max(k, 0.66), max(k, 0.42), near) : mix(0.46, 0.30, near);
      float inner = 0.0;
      for (int i = 0; i < 4; i++) {
        ivec2 q = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1);
        if (own(c + q) != o) inner += 0.5;
        if (own(c + q * 2) != o) inner += 0.25;
        if (own(c + q * 4) != o) inner += 0.16;
        if (own(c + q * 6) != o) inner += 0.12 * farMap;
        if (own(c + q * 9) != o) inner += 0.07 * farMap;
      }
      inner = min(1.0, inner) * (1.0 - near);
      vec3 tint = pal.rgb * mix(1.0, 0.90 + 0.2 * dot(col, vec3(0.34)), 0.5);
      col = mix(col, tint, clamp(k, 0.0, 0.95));
      if (hot) col = mix(col, mix(pal.rgb, vec3(dot(pal.rgb, vec3(0.33))) + 0.12, 0.25) + 0.05, mix(0.62, 0.25, max(near, pale)));
      col *= light * mix(1.0, 0.965, (1.0 - near) * pale);
      col = mix(col, tint * mix(mix(0.55, 0.42, farMap), mix(0.80, 0.66, farMap), pale), inner * mix(0.26, 0.58, farMap) * (minor ? 0.5 : 1.0));

      // Chegara: katak qirrasigacha masofa
      float d = 9.0;
      int foe = o, e;
      e = own(c + ivec2(-1, 0)); if (e != o && f.x < d) { d = f.x; foe = e; }
      e = own(c + ivec2(1, 0)); if (e != o && 1.0 - f.x < d) { d = 1.0 - f.x; foe = e; }
      e = own(c + ivec2(0, -1)); if (e != o && f.y < d) { d = f.y; foe = e; }
      e = own(c + ivec2(0, 1)); if (e != o && 1.0 - f.y < d) { d = 1.0 - f.y; foe = e; }
      float sp = d / px;
      int rl = int(info.r * 255.0 + 0.5), fr = int(texelFetch(uPalette, ivec2(foe, 1), 0).r * 255.0 + 0.5);
      bool war = rl == 2 && fr == 1 || rl == 1 && fr == 2;
      bool mine = rl == 1;
      float width = hot ? 2.0 : mine ? 2.6 : minor ? 0.8 : mix(1.25, 1.8, near);
      if (sp < width) {
        vec3 line = mix(pal.rgb * 0.42, vec3(0.549, 0.353, 0.180), pale);
        if (minor) line = vec3(0.663, 0.502, 0.353);
        if (mine) line = sp < 1.3 ? vec3(0.99, 0.97, 0.86) : pal.rgb * 0.35;
        if (hot) line = vec3(0.97, 0.96, 0.90);
        col = mix(col, line, hot ? 0.92 : minor ? 0.55 : 0.9);
        if (war) col = mix(col, vec3(0.80, 0.22, 0.14), 0.35 + 0.25 * sin(uTime * 4.0));
      }
      if (mine) col = mix(col, vec3(1.0, 0.98, 0.85), uFlash);
    } else col *= light;

    if (farMap > 0.0) {
      if (coast < 1.0) col = mix(col, vec3(0.290, 0.247, 0.471), farMap * 0.62);
    }
  }

  // Boshlash joyi: och doira va pog'onali oq-qora kontur
  if (uPick.w > 0.5) {
    vec2 q = vec2(c) - uPick.xy;
    float R = uPick.z * uPick.z + 1.0;
    bool in0 = dot(q, q) <= R;
    if (in0) col = mix(col, vec3(0.93, 0.92, 0.82), 0.42);
    float d = 9.0;
    for (int i = 0; i < 4; i++) {
      vec2 s = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1);
      bool in1 = dot(q + s, q + s) <= R;
      if (in1 != in0) d = min(d, i == 0 ? 1.0 - f.x : i == 1 ? f.x : i == 2 ? 1.0 - f.y : f.y);
    }
    if (d / px < 1.6) col = in0 ? vec3(0.98) : vec3(0.05);
  }

  float along = max(-p.x, p.x - uSize.x) > max(-p.y, p.y - uSize.y) ? p.y : p.x;
  if (out0) {
    float grey = dot(col, vec3(0.33));
    vec3 veil = mix(vec3(0.902, 0.827, 0.816), vec3(0.941, 0.863, 0.796), farMap);
    if (id == 0) col = mix(col, vec3(grey), 0.12) * mix(0.92, 0.95, farMap);
    else col = mix(mix(col, vec3(grey), 0.30), veil, mix(0.40, 0.45, farMap));
    // Bo'lak-bo'lak masshtab chizig'i
    float edge = max(0.0, outside), band = smoothstep(1.2, 3.4, 4.0 - Z);
    if (edge > 3.0 * px && edge < 7.0 * px) col = mix(col, fract(along / 60.0) < 0.5 ? vec3(0.122, 0.212, 0.565) : vec3(0.839, 0.647, 0.255), 0.9 * clamp(band + 0.0, 0.0, 1.0));
    vec4 shadow = clouds(p - vec2(7.0, 9.0), outside), cl = clouds(p, outside);
    col *= 1.0 - 0.30 * shadow.a;
    finalColor = vec4(mix(col, cl.rgb, cl.a), 1.0);
    return;
  }

  // Ramka ichidagi punktir
  float rim = -outside / px;
  if (rim > 1.0 && rim < 2.4 && fract(along / px / 9.0) < 0.6) col = mix(col, vec3(0.114, 0.137, 0.314), 0.6);
  finalColor = vec4(col, 1.0);
}`;
