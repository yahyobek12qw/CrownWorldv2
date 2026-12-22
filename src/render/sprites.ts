import { Texture } from 'pixi.js';
import type { PolkType } from '../config';

/** Barcha rasm shu yerda, kod bilan piksel-piksel chiziladi. Umumiy palitra: */
export const INK = {
  line: '#1c1712', bark: '#7c4a35', bark2: '#5b3527', roof1: '#7d3526', roof2: '#a04a33', roof3: '#c4674a', wall: '#dccfae', wall2: '#b3a383',
  stone0: '#5f5a50', stone1: '#857e70', stone2: '#aaa392', stone3: '#d3ccba', yard: '#8f8868', yard2: '#a59d7a', path: '#c3b083',
  soil1: '#7f5f3c', soil2: '#96733f', crop1: '#8d9446', crop2: '#a5a853', wheat1: '#b79a55', wheat2: '#cdb26b',
  gold: '#f0b93f', gold2: '#a8701f', skin: '#d8a67c', steel: '#c4cbd0', steel2: '#7f8990', wood: '#7a5535', wood2: '#573a25', sail: '#efe8d4', sail2: '#c6bca2',
};
type RGB = readonly [number, number, number];
const GREEN: RGB[] = [[45, 74, 52], [62, 97, 66], [80, 120, 78], [101, 146, 92], [122, 172, 108]];
const TEAL: RGB[] = [[40, 72, 66], [54, 92, 82], [70, 113, 98], [86, 135, 113], [106, 158, 130]];
const OLIVE: RGB[] = [[52, 68, 42], [68, 88, 50], [86, 108, 60], [106, 130, 72], [128, 153, 86]];

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
function dim(c: number, k: number): string {
  const q = (sh: number) => Math.min(255, (((c >> sh) & 255) * k) | 0);
  return `rgb(${q(16)},${q(8)},${q(0)})`;
}
/** Har shahar va daraxt o'ziga xos, lekin doim bir xil chiqadigan tasodif */
export function dice(seed: number): () => number {
  let s = Math.imul(seed ^ 0x9e3779b1, 0x85ebca6b) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Pen {
  readonly c: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  constructor(readonly w: number, readonly h: number) {
    this.c = document.createElement('canvas');
    this.c.width = w;
    this.c.height = h;
    this.g = this.c.getContext('2d', { willReadFrequently: true })!;
  }
  r(col: string, x: number, y: number, w = 1, h = 1): this { this.g.fillStyle = col; this.g.fillRect(Math.round(x), Math.round(y), w, h); return this; }
  /** To'ldirilgan ellips, tekislashsiz */
  e(col: string, cx: number, cy: number, rx: number, ry: number): this {
    for (let y = Math.ceil(-ry); y <= ry; y++) {
      const k = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + 0.3);
      this.r(col, Math.round(cx) - k, Math.round(cy) + y, 2 * k + 1, 1);
    }
    return this;
  }
  /** Burilgan to'rtburchak ichidagi har piksel uchun: u, v = 0..1 */
  quad(cx: number, cy: number, w: number, h: number, a: number, f: (u: number, v: number) => string | null): this {
    const c = Math.cos(a), s = Math.sin(a), R = Math.ceil(Math.hypot(w, h) / 2);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = (x * c + y * s) / w + 0.5, v = (-x * s + y * c) / h + 0.5;
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      const col = f(u, v);
      if (col) this.r(col, cx + x, cy + y);
    }
    return this;
  }
  line(col: string, x0: number, y0: number, x1: number, y1: number, w: number): this {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let i = 0; i <= n; i++) this.r(col, x0 + ((x1 - x0) * i) / n - w / 2, y0 + ((y1 - y0) * i) / n - w / 2, w, w);
    return this;
  }
  /** Shakl atrofiga 1 piksel kontur */
  outline(col = INK.line): this {
    const { w, h, g } = this, d = g.getImageData(0, 0, w, h).data;
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.r(col, x, y);
    return this;
  }
  /** Ostiga o'ng pastga tushgan yumshoq soya qo'yadi */
  shade(dx: number, dy: number, a = 0.28): Pen {
    const p = new Pen(this.w, this.h), q = new Pen(this.w, this.h);
    q.g.drawImage(this.c, dx, dy);
    q.g.globalCompositeOperation = 'source-in';
    q.r(`rgba(24,30,22,${a})`, 0, 0, this.w, this.h);
    p.g.drawImage(q.c, 0, 0);
    p.g.drawImage(this.c, 0, 0);
    return p;
  }
  tex(smooth = false): Texture {
    const t = Texture.from(this.c);
    t.source.scaleMode = smooth ? 'linear' : 'nearest';
    return t;
  }
}

/** Daraxt toji: sharsimon do'mboqlar, yorug'lik chap yuqoridan, besh xil yashil */
function tree(seed: number, blobs: number, spread: number, tone: RGB[], tall = 3): Pen {
  const rnd = dice(seed), R = blobs > 1 ? 5.2 : 4.6;
  const W = Math.ceil(2 * (spread + R) + 8), H = Math.ceil(1.75 * spread + 2 * R + tall + 7);
  const p = new Pen(W, H), cx = W / 2 - 1, cy = H - tall - 4 - R * 0.8 - spread * 0.75;
  const list = Array.from({ length: blobs }, (_, i) => {
    const a = i * 2.4 + rnd(), d = blobs > 1 ? spread * Math.sqrt((i + 0.4) / blobs) : 0;
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.78, r: R * (0.75 + rnd() * 0.5), k: rnd() * 0.5 - 0.25 };
  }).sort((a, b) => a.y - b.y);
  // Tana
  for (const b of list) if (blobs < 3 || b.y > cy + spread * 0.35) p.r(INK.bark, b.x - 1, b.y + b.r - 1, 2, tall + 1).r(INK.bark2, b.x, b.y + b.r - 1, 1, tall + 1);
  for (const b of list) for (let y = Math.floor(-b.r); y <= b.r; y++) for (let x = Math.floor(-b.r); x <= b.r; x++) {
    const d = Math.hypot(x, y) / b.r;
    if (d > 1 || (d > 0.82 && rnd() > 0.72)) continue;
    const X = Math.round(b.x + x), Y = Math.round(b.y + y);
    // Butun tojning balandligi ham hisobga olinadi: o'rtasi yorug', cheti qorong'i
    const whole = blobs > 2 ? -((X - cx) + (Y - cy) * 1.2) / (spread + R) * 0.9 : 0;
    const v = 2.1 - ((x + y * 1.15) / b.r) * 1.35 + whole + b.k + (rnd() - 0.5) * 0.7 - (d > 0.86 ? 0.7 : 0);
    const q = tone[Math.max(0, Math.min(4, Math.round(v)))];
    p.r(`rgb(${q[0]},${q[1]},${q[2]})`, X, Y);
  }
  return p.shade(2, 1, 0.3);
}
function rock(seed: number, snow: boolean): Pen {
  const p = new Pen(22, 16), rnd = dice(seed);
  for (let k = 0; k < 3; k++) {
    const cx = 5 + k * 5 + rnd() * 2, top = 3 + rnd() * 5, r = 3 + rnd() * 2;
    for (let y = 0; y + top < 13; y++) {
      const q = Math.round(Math.min(r, 1 + y * 0.7));
      p.r(INK.stone1, cx - q, top + y, 2 * q).r(INK.stone2, cx - q, top + y, q).r(INK.stone0, cx + q - 1, top + y);
      if (y < (snow ? 5 : 1)) p.r(snow ? '#eceadf' : INK.stone3, cx - q, top + y, q + 1);
    }
  }
  return p.shade(2, 1, 0.26);
}

function house(p: Pen, cx: number, cy: number, w: number, h: number, a: number): void {
  // Devor pastki qirrada ko'rinadi, tomi ikki nishabli
  p.quad(cx + 1.5, cy + 2.5, w, h + 2, a, () => 'rgba(30,32,22,.3)');
  p.quad(cx, cy + 2, w, h, a, () => INK.wall).quad(cx + w * 0.3, cy + 2, w * 0.4, h, a, () => INK.wall2);
  p.quad(cx, cy, w, h, a, (u, v) => (v < 0.12 ? INK.roof1 : v < 0.5 ? INK.roof2 : v < 0.9 ? (u < 0.12 ? INK.roof2 : INK.roof3) : INK.roof1));
}
function castle(p: Pen, x: number, y: number, s: number, big: boolean): void {
  p.r('rgba(30,32,22,.3)', x + 3, y + 3, s, s);
  p.r(INK.yard, x, y, s, s);
  for (let i = 0; i < s * 2; i++) p.r(INK.yard2, x + 2 + ((i * 7) % (s - 4)), y + 2 + ((i * 11) % (s - 4)));
  p.r(INK.path, x + (s >> 1) - 1, y + (s >> 1), 3, s >> 1);
  const wall = (X: number, Y: number, W: number, H: number) => {
    p.r(INK.stone2, X, Y, W, H).r(INK.stone1, X, Y + H - 1, W, 1).r(INK.stone1, X + W - 1, Y, 1, H);
    for (let i = 0; i < Math.max(W, H); i += 2) p.r(INK.stone3, X + (W > H ? i : 0), Y + (W > H ? 0 : i));
  };
  wall(x, y, s, 3); wall(x, y, 3, s); wall(x + s - 3, y, 3, s); wall(x, y + s - 3, s, 3);
  p.r(INK.wood2, x + (s >> 1) - 1, y + s - 3, 3, 3);
  // Ichki saroy
  house(p, x + s / 2, y + s * 0.34, s * 0.62, s * 0.24, 0);
  if (big) house(p, x + s * 0.24, y + s * 0.62, s * 0.18, s * 0.3, 0);
  for (const [X, Y] of [[x - 2, y - 2], [x + s - 4, y - 2], [x - 2, y + s - 4], [x + s - 4, y + s - 4]]) {
    p.r(INK.stone0, X, Y, 6, 7).r(INK.stone3, X, Y, 6, 5).r(INK.stone1, X + 1, Y + 1, 4, 3).r(INK.stone2, X + 2, Y + 2, 2, 1).r(INK.stone2, X, Y + 5, 6, 1);
  }
}

export const TOWN = 176; // shahar rasmi 11 x 11 katak, har katak 16 piksel
/** Shahar atrofi: ekinzor, so'qmoq, uylar va qal'a. ok: shu nuqtaga (katakda) qurish mumkinmi */
function town(seed: number, level: number, walls: boolean, keep: boolean, ruined: boolean, ok: (dx: number, dy: number) => boolean): Pen {
  const p = new Pen(TOWN, TOWN), rnd = dice(seed), M = TOWN / 2;
  const free = (x: number, y: number, r: number) => [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]].every(([a, b]) => ok(Math.floor((x + a - M) / 16 + 0.5), Math.floor((y + b - M) / 16 + 0.5)));
  const base = rnd() * 6.3;
  if (!ruined) for (let i = 0; i < 3 + level; i++) {
    const a = base + i * 2.1 + rnd() * 0.5, d = 44 + rnd() * 26, x = M + Math.cos(a) * d, y = M + Math.sin(a) * d * 0.8;
    if (!free(x, y, 13)) continue;
    p.line(INK.path + '99', M, M, x, y, 2);
    const [c1, c2] = [[INK.soil1, INK.soil2], [INK.crop1, INK.crop2], [INK.wheat1, INK.wheat2]][Math.floor(rnd() * 3)], rows = 4 + Math.floor(rnd() * 3), long = 17 + rnd() * 9;
    p.g.globalAlpha = 0.8;
    p.quad(x, y, long, 13 + rnd() * 5, a + 1.57 * Math.round(rnd() * 2) + rnd() * 0.3, (u) => (Math.floor(u * rows * 2) % 2 ? c1 : c2));
    p.g.globalAlpha = 1;
  }
  const spots: { x: number; y: number; a: number }[] = [];
  const want = ruined ? 5 : [5, 11, 19, 28][level - 1];
  for (let k = 0; k < 400 && spots.length < want; k++) {
    const d = (keep ? 25 : 5) + rnd() * (14 + level * 5 + k * 0.05), a = rnd() * 6.3, x = M + Math.cos(a) * d, y = M + Math.sin(a) * d * 0.85;
    if (!free(x, y, 4) || spots.some((q) => Math.abs(q.x - x) < 8.5 && Math.abs(q.y - y) < 8)) continue;
    spots.push({ x, y, a: rnd() > 0.6 ? (rnd() - 0.5) * 0.8 : 0 });
  }
  for (const s of spots) if (rnd() > 0.5) p.line(INK.path + 'aa', M, M, s.x, s.y + 5, 2);
  spots.sort((a, b) => a.y - b.y);
  const s = 24 + level * 3;
  for (const q of spots) if (q.y < M || !keep) build(q);
  if (keep) {
    if (ruined) for (let i = 0; i < 40; i++) p.r([INK.stone1, INK.stone2, INK.stone0][i % 3], M - 13 + rnd() * 24, M - 13 + rnd() * 24, 2 + (i % 3), 2);
    else castle(p, Math.round(M - s / 2), Math.round(M - s / 2), s, level > 1);
  }
  for (const q of spots) if (q.y >= M && keep) build(q);
  if (walls && !ruined) {
    // Shahar devori: uylarni o'rab turadi
    const R = 27 + level * 5, n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, x = M + Math.cos(a) * R, y = M + Math.sin(a) * R * 0.85, X = M + Math.cos(b) * R, Y = M + Math.sin(b) * R * 0.85;
      if (i !== 2) p.line(INK.stone0, x, y + 2, X, Y + 2, 2).line(INK.stone2, x, y, X, Y, 2);
      p.r(INK.stone0, x - 3, y - 3, 6, 7).r(INK.stone3, x - 3, y - 3, 6, 5).r(INK.stone1, x - 2, y - 2, 4, 3);
    }
  }
  function build(q: { x: number; y: number; a: number }): void {
    if (ruined) { p.r(INK.wall2, q.x - 3, q.y - 2, 6, 5).r(INK.stone0, q.x - 2, q.y - 1, 4, 3).r(INK.wood2, q.x - 1, q.y, 3, 1); return; }
    const w = 6 + rnd() * 4;
    house(p, q.x, q.y, w, 5, q.a);
  }
  return p;
}

/** Karvon: ot va yukli arava, tepadan qiyalab qaralgan */
function cart(color: number, step: number): Pen {
  const p = new Pen(22, 13), a = css(color), b = dim(color, 0.7);
  p.r(INK.wood2, 2, 3, 9, 7).r(INK.wood, 2, 3, 9, 5).r(a, 3, 2, 7, 5).r(b, 3, 6, 7, 1).r(INK.sail2, 5, 3, 2, 2);
  p.r(INK.line, 3, 9, 2, 2).r(INK.line, 8, 9, 2, 2);
  p.r('#6b4128', 13, 4, 6, 4).r('#8a5a38', 13, 4, 6, 2).r('#6b4128', 18, 2, 3, 3).r(INK.wood2, 13 + step, 8, 1, 3).r(INK.wood2, 17 - step, 8, 1, 3).r(INK.wood2, 11, 5, 2, 1);
  return p.outline().shade(1, 1, 0.3);
}
/** Askar. kind: 0 nayzachi, 1 kamonchi, 2 otliq */
function soldier(color: number, kind: number, step: number): Pen {
  const p = new Pen(18, 18), a = css(color), b = dim(color, 0.7), c = dim(color, 1.25);
  if (kind === 2) {
    p.r('#5f3d28', 3, 9, 10, 4).r('#83583a', 3, 9, 9, 2).r('#5f3d28', 12, 6, 3, 5).r('#83583a', 13, 6, 3, 2);
    p.r(INK.wood2, 4 + step, 13, 1, 3).r(INK.wood2, 11 - step, 13, 1, 3).r(INK.wood2, 7 - step, 13, 1, 3);
    p.r(a, 6, 5, 5, 6).r(c, 6, 5, 2, 4).r(b, 6, 9, 5, 2).r(INK.skin, 7, 3, 3, 2).r(INK.steel, 6, 1, 5, 2).r(INK.steel2, 10, 1, 1, 2).r(INK.wood, 13, 0, 1, 9);
  } else {
    p.r(INK.wood2, 6 - step, 14, 2, 2).r(INK.wood2, 9 + step, 14, 2, 2);
    p.r(a, 5, 7, 7, 7).r(c, 5, 7, 2, 6).r(b, 5, 12, 7, 2);
    p.r(INK.skin, 7, 5, 3, 2).r(INK.steel, 6, 2, 5, 3).r(INK.steel2, 10, 2, 1, 3).r('#eef2f4', 7, 2);
    if (kind === 0) p.r(INK.wood, 14, 1, 1, 14).r(INK.steel, 14, 0, 1, 3).r(b, 3, 8, 3, 5).r(c, 3, 8, 2, 4);
    else p.r(INK.wood, 13, 5, 1, 8).r(INK.wood, 12, 4).r(INK.wood, 12, 13).r(INK.wood2, 3, 6, 2, 5);
  }
  return p.outline().shade(1, 1, 0.32);
}
/** Polk askari: har turi shakli bilan ajraladi, davlat rangi faqat kiyimida */
function trooper(color: number, t: PolkType, step: number): Pen {
  const p = new Pen(22, 20), a = css(color), b = dim(color, 0.68), c = dim(color, 1.28);
  const legs = (x: number) => p.r(INK.wood2, x - step, 16, 2, 2).r(INK.wood2, x + 3 + step, 16, 2, 2);
  const body = (x: number, coat = a, lit = c, low = b) => p.r(coat, x, 9, 7, 7).r(lit, x, 9, 2, 6).r(low, x, 14, 7, 2);
  const horse = (dark: string, lit: string) => {
    p.r(dark, 3, 11, 13, 4).r(lit, 3, 11, 12, 2).r(dark, 14, 7, 3, 6).r(lit, 15, 7, 4, 2).r(INK.wood2, 2, 11, 1, 4);
    p.r(INK.wood2, 4 + step, 15, 1, 3).r(INK.wood2, 13 - step, 15, 1, 3).r(INK.wood2, 8 - step, 15, 1, 3);
  };
  const head = (x: number, y: number, hat = INK.steel, low = INK.steel2) => p.r(INK.skin, x + 1, y + 3, 3, 2).r(hat, x, y, 5, 3).r(low, x + 4, y, 1, 3);
  switch (t) {
    case 'spear':
      legs(6); body(5); head(6, 4);
      p.r(INK.wood, 15, 0, 1, 17).r(INK.steel, 14, 0, 3, 2).r(INK.steel, 15, 0, 1, 4).r(b, 2, 9, 4, 7).r(c, 2, 9, 3, 6).r('#f0dca8', 3, 11, 1, 2); break;
    case 'sword':
      legs(7); body(6); head(7, 4, '#d6dde1');
      p.r('#eef2f4', 15, 2, 2, 9).r(INK.gold2, 14, 11, 4, 1).r(INK.wood2, 15, 12, 2, 2).r(INK.wood, 2, 9, 5, 6).r('#9b7145', 3, 10, 3, 4).r(INK.steel, 4, 11, 1, 2); break;
    case 'bow':
      legs(7); body(6, a, c, b); p.r(b, 7, 4, 5, 3).r(a, 7, 4, 3, 2).r(INK.skin, 8, 7, 3, 2);
      p.r(INK.wood, 16, 5, 1, 10).r(INK.wood, 15, 3, 1, 2).r(INK.wood, 15, 15, 1, 2).r('#e8e0c8', 14, 4, 1, 12).r('#c9a86a', 11, 9, 6, 1).r(INK.wood2, 3, 7, 2, 7).r('#f0ead8', 3, 5, 2, 2); break;
    case 'light':
      horse('#7a5233', '#a5754a'); p.r(a, 7, 6, 5, 6).r(c, 7, 6, 2, 5).r(b, 7, 11, 5, 1).r(INK.skin, 8, 4, 3, 2).r(b, 7, 2, 5, 2).r(INK.wood, 13, 1, 1, 10).r(INK.steel, 13, 0, 1, 2); break;
    case 'hbow':
      horse('#4c3c30', '#6e5846'); p.r(a, 7, 6, 5, 6).r(c, 7, 6, 2, 5).r(b, 7, 11, 5, 1).r(INK.skin, 8, 4, 3, 2).r('#8a6a44', 7, 1, 5, 3).r('#6b4f30', 7, 3, 5, 1);
      p.r(INK.wood, 17, 1, 1, 7).r(INK.wood, 16, 0, 1, 1).r(INK.wood, 16, 8, 1, 1).r('#e8e0c8', 15, 1, 1, 7).r('#c9a86a', 12, 4, 6, 1); break;
    case 'heavy':
      horse(INK.steel2, INK.steel); p.r(a, 4, 13, 10, 2).r(b, 4, 14, 10, 1).r(INK.steel, 7, 6, 5, 6).r('#eef2f4', 7, 6, 2, 5).r(a, 9, 7, 3, 4).r(INK.steel, 7, 2, 5, 4).r(INK.line, 9, 4, 3, 1).r(a, 8, 0, 2, 2).r(INK.wood, 12, 6, 9, 1).r(INK.steel, 20, 6, 2, 1); break;
    case 'guard':
      legs(6); body(5, INK.gold, '#ffe08a', INK.gold2); head(6, 4, INK.gold, INK.gold2);
      p.r(a, 8, 1, 2, 3).r(a, 2, 8, 5, 8).r(c, 2, 8, 2, 7).r(INK.gold, 4, 11, 1, 2).r(INK.wood, 15, 1, 1, 16).r(INK.steel, 13, 1, 3, 4).r('#eef2f4', 13, 1, 1, 4); break;
    case 'siege':
      p.r(INK.wood2, 2, 14, 17, 2).r(INK.wood, 2, 13, 17, 1).r(INK.wood2, 5, 6, 2, 8).r(INK.wood, 11, 6, 2, 8).r(INK.wood, 5, 6, 8, 1);
      p.line('#9b7145', 3, 12 - step, 17, 2 + step, 2).r(INK.stone1, 16, 0 + step, 4, 4).r(INK.stone3, 16, 0 + step, 2, 2).r(a, 7, 9, 3, 4);
      p.r(INK.line, 3, 15, 3, 3).r('#8a6a44', 4, 16, 1, 1).r(INK.line, 14, 15, 3, 3).r('#8a6a44', 15, 16, 1, 1); break;
  }
  return p.outline().shade(1, 1, 0.32);
}
/** Sarkarda yuzi: yosh, soqol, qalpoq va kiyim raqamdan kelib chiqadi */
function portrait(face: number, color: number): Pen {
  const p = new Pen(20, 20), rnd = dice(face + 77), a = css(color), b = dim(color, 0.66), c = dim(color, 1.3);
  const skin = [['#e0b088', '#b98560'], ['#cf9a70', '#a3714c'], ['#b67f58', '#8c5c3c'], ['#ecc3a0', '#c4946e']][Math.floor(rnd() * 4)], hair = ['#2a1d15', '#4a3020', '#6d6a66', '#1d1a1a', '#7a4a26'][Math.floor(rnd() * 5)];
  const hat = Math.floor(rnd() * 5), beard = Math.floor(rnd() * 4);
  p.r('#3a3026', 0, 0, 20, 20).r('#46392c', 0, 0, 20, 9);
  p.r(b, 2, 15, 16, 5).r(a, 3, 15, 14, 5).r(c, 3, 15, 4, 1).r(INK.gold, 9, 16, 2, 4).r(skin[1], 8, 13, 4, 3);
  p.r(skin[0], 6, 6, 8, 8).r(skin[1], 13, 6, 1, 8).r(skin[1], 9, 10, 1, 2).r('#1a1411', 7, 9, 2, 1).r('#1a1411', 11, 9, 2, 1).r(hair, 7, 8, 2, 1).r(hair, 11, 8, 2, 1).r(skin[1], 8, 12, 4, 1);
  if (beard === 1) p.r(hair, 6, 12, 8, 3).r(skin[1], 8, 12, 4, 1).r(hair, 7, 15, 6, 1);
  else if (beard === 2) p.r(hair, 8, 11, 4, 1).r(hair, 8, 13, 4, 2);
  else if (beard === 3) p.r(hair, 5, 6, 1, 8).r(hair, 14, 6, 1, 8).r(hair, 4, 9, 1, 6).r(hair, 15, 9, 1, 6);
  if (hat === 0) p.r('#efe8d4', 4, 2, 12, 5).r('#cfc5a8', 4, 5, 12, 2).r('#fbf7ea', 6, 1, 7, 2).r(a, 9, 3, 2, 2);
  else if (hat === 1) p.r(INK.steel, 5, 2, 10, 5).r('#eef2f4', 6, 2, 3, 3).r(INK.steel2, 5, 6, 10, 1).r(INK.steel, 9, 0, 2, 2).r(INK.steel2, 5, 7, 1, 4).r(INK.steel2, 14, 7, 1, 4);
  else if (hat === 2) p.r('#6b4a2e', 4, 3, 12, 4).r('#8d6540', 4, 3, 12, 2).r(a, 7, 1, 6, 2);
  else if (hat === 3) p.r(INK.gold, 5, 4, 10, 3).r('#ffe08a', 5, 4, 10, 1).r(INK.gold, 5, 2, 2, 2).r(INK.gold, 9, 1, 2, 3).r(INK.gold, 13, 2, 2, 2).r('#b83a2c', 9, 5, 2, 1).r(hair, 5, 7, 1, 3).r(hair, 14, 7, 1, 3);
  else p.r(a, 5, 2, 10, 5).r(c, 6, 2, 3, 3).r(b, 5, 6, 10, 1).r('#efe8d4', 14, 0, 2, 5);
  return p;
}
/** Panellar uchun rasm: bir marta chizilib, saqlab qo'yiladi */
const urls = new Map<string, string>();
const url = (key: string, make: () => Pen): string => { let u = urls.get(key); if (!u) urls.set(key, (u = make().c.toDataURL())); return u; };
export const polkUrl = (t: PolkType, color: number): string => url(`p${t}${color}`, () => trooper(color, t, 0));
export const faceUrl = (face: number, color: number): string => url(`f${face}/${color}`, () => portrait(face, color));

/** Armiya bayrog'i: tepasida nayza uchi, matosida davlat rangi. foe: qora hoshiyali */
function banner(color: number): Pen {
  const p = new Pen(26, 30), a = css(color), b = dim(color, 0.7), c = dim(color, 1.3);
  p.r(INK.wood, 3, 3, 2, 26).r(INK.steel, 2, 1, 4, 2).r(INK.steel, 3, 0, 2, 1);
  p.r(a, 5, 4, 18, 13).r(c, 5, 4, 18, 2).r(b, 5, 15, 18, 2).r(a, 5, 17, 5, 3).r(a, 12, 17, 4, 3).r(a, 18, 17, 5, 3).r(b, 5, 19, 5, 1).r(b, 12, 19, 4, 1).r(b, 18, 19, 5, 1);
  // Kesishgan qilichlar
  for (let i = 0; i < 7; i++) p.r('#fff8e4', 10 + i, 7 + i, 2, 1).r('#e2d9bf', 17 - i, 7 + i, 2, 1);
  p.r(INK.gold, 10, 13, 3, 1).r(INK.gold, 16, 13, 3, 1);
  return p.outline('#120e0b');
}
/** Qurshov halqasi: o'rtasidagi kishan */
function chain(): Pen {
  const p = new Pen(19, 19);
  p.e('#1b1410', 9, 9, 8, 8).e('#e0a23a', 9, 9, 7, 7).e('#1b1410', 9, 9, 5, 5).r('#1b1410', 8, 0, 2, 4).r('#1b1410', 8, 15, 2, 4).r('#1b1410', 0, 8, 4, 2).r('#1b1410', 15, 8, 4, 2);
  return p.r('#fff3d6', 8, 6, 2, 4).r('#fff3d6', 8, 11, 2, 2);
}
/** Uzoqdan ko'rinadigan askar: 9 x 9 piksel */
function mini(color: number, kind: number): Pen {
  const p = new Pen(10, 10), a = css(color), b = dim(color, 0.66);
  if (kind === 2) p.r('#6d4830', 1, 5, 6, 2).r('#6d4830', 6, 4, 2, 2).r(a, 3, 2, 3, 4).r(INK.steel, 3, 1, 3, 1);
  else p.r(a, 2, 3, 5, 4).r(b, 2, 6, 5, 1).r(INK.steel, 3, 1, 3, 2).r(kind ? b : INK.steel2, 7, 2, 1, 4);
  return p.outline('#1d1814');
}
function boat(color: number): Pen {
  const p = new Pen(26, 26), a = css(color);
  p.r(INK.wood2, 5, 19, 16, 3).r(INK.wood, 3, 17, 20, 3).r('#9a7046', 3, 17, 20, 1).r(INK.wood, 2, 15, 3, 3).r(INK.wood, 21, 14, 3, 4);
  p.r(INK.wood2, 13, 2, 1, 15).r(INK.sail, 7, 4, 13, 10).r(INK.sail2, 7, 12, 13, 2).r('#fbf7ea', 8, 5, 5, 4).r(a, 12, 4, 4, 10).r(a, 14, 1, 5, 2);
  return p.outline();
}
/** Nishon: qora doira, qizil halqa va hujum yo'nalishini ko'rsatadigan mil */
function target(): Pen {
  const p = new Pen(44, 44), g = p.g, disc = (c: string, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(22, 22, r, 0, 7); g.fill(); };
  disc('rgba(12,8,7,.95)', 20);
  disc('#c93a30', 17.5);
  disc('#170f0d', 13.5);
  const wing = (c: string, x: number, y: number) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(18.4, 18.4); g.lineTo(25.6, 25.6); g.closePath(); g.fill(); };
  wing('#f3ead4', 31, 13);
  wing('#8d3027', 13, 31);
  return p;
}
/** Jang tugagan joy: qizil xoch */
function cross(): Pen {
  const p = new Pen(28, 28), g = p.g;
  g.lineCap = 'round';
  for (const [c, w] of [['rgba(20,8,6,.85)', 7], ['#d8372b', 3.6]] as [string, number][]) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(6, 6); g.lineTo(22, 22); g.moveTo(22, 6); g.lineTo(6, 22); g.stroke();
  }
  return p;
}
function coin(): Pen {
  const p = new Pen(12, 12);
  return p.e('#8f5a14', 6, 6, 5, 5).e('#f0b23a', 6, 6, 4, 4).r('#ffe08a', 4, 3, 3, 1).r('#ffe08a', 3, 4, 1, 3).r('#b5741d', 6, 5, 1, 3);
}
/** Taslim bo'lmoqchi bo'lgan davlatning oq bayrog'i */
function white(): Pen {
  const p = new Pen(24, 28);
  p.r('#16110d', 3, 1, 2, 26).r('#16110d', 5, 1, 15, 13).r('#fbf7ea', 5, 2, 14, 11).r('#d9d2bf', 5, 11, 14, 2).r('#d9d2bf', 11, 2, 1, 11);
  return p;
}
/** Bo'ysungan davlat shahri yonidagi kulba */
function hut(): Pen {
  const p = new Pen(12, 12);
  p.r('#c98a3a', 5, 2, 2, 1).r('#c98a3a', 4, 3, 4, 1).r('#c98a3a', 3, 4, 6, 1).r('#a86c28', 2, 5, 8, 1).r('#e6c886', 3, 6, 6, 4).r('#5b3a1c', 5, 7, 2, 3);
  return p.outline();
}
function alarm(): Pen {
  const p = new Pen(15, 15);
  p.e('#7d1f18', 7, 7, 5.6, 5.6).e('#c8412f', 7, 7, 4.6, 4.6).r('#fff3d6', 6, 3, 2, 5).r('#fff3d6', 6, 10, 2, 2);
  return p.outline();
}
/** Qo'riqchi: qalqon ustida minora */
function post(): Pen {
  const p = new Pen(22, 24);
  p.r('#2f7d3f', 3, 2, 16, 11).r('#2f7d3f', 4, 13, 14, 3).r('#2f7d3f', 6, 16, 10, 2).r('#2f7d3f', 8, 18, 6, 2).r('#4fa65f', 3, 2, 3, 11).r('#1f5a2c', 16, 2, 3, 11);
  p.r('#f6eed8', 7, 7, 8, 8).r('#f6eed8', 6, 5, 2, 3).r('#f6eed8', 10, 5, 2, 3).r('#f6eed8', 14, 5, 2, 3).r('#5b4a36', 10, 11, 2, 4);
  return p.outline('#120e0b');
}
function crown(): Pen {
  const p = new Pen(22, 17);
  p.r(INK.gold, 3, 9, 16, 5).r(INK.gold2, 3, 13, 16, 1).r(INK.gold, 3, 4, 2, 6).r(INK.gold, 17, 4, 2, 6).r(INK.gold, 9, 3, 4, 7).r(INK.gold, 6, 7, 2, 3).r(INK.gold, 14, 7, 2, 3);
  p.r('#ffe08a', 3, 9, 16, 1).r('#ffe08a', 9, 3, 1, 6).r('#ffe08a', 3, 4, 1, 5).r(INK.gold, 2, 3, 3, 2).r(INK.gold, 17, 3, 3, 2).r(INK.gold, 10, 1, 2, 2).r('#b83a2c', 10, 11, 2, 2).r('#3f7fb0', 6, 11).r('#3f7fb0', 15, 11);
  return p.outline('#3a2508');
}
function pier(): Pen {
  const p = new Pen(24, 20);
  p.r(INK.wood2, 2, 9, 20, 5).r('#94704a', 2, 8, 20, 4);
  for (let x = 3; x < 22; x += 3) p.r(INK.wood, x, 8, 1, 4);
  p.r(INK.wood2, 4, 13, 2, 4).r(INK.wood2, 11, 13, 2, 4).r(INK.wood2, 18, 13, 2, 4).r(INK.wood, 14, 4, 4, 4).r('#94704a', 14, 4, 4, 1).r(INK.sail2, 6, 5, 3, 3);
  return p.outline().shade(1, 1);
}
function bridge(): Pen {
  const p = new Pen(28, 14);
  p.r(INK.stone1, 1, 3, 26, 8).r(INK.stone3, 1, 3, 26, 1).r(INK.stone2, 1, 4, 26, 5).r(INK.stone3, 1, 9, 26, 1).r(INK.stone0, 1, 10, 26, 1);
  for (let x = 3; x < 27; x += 4) p.r(INK.stone1, x, 5, 1, 4);
  return p.outline().shade(1, 1);
}
function flag(): Pen {
  const p = new Pen(16, 18);
  for (let x = 0; x < 11; x++) p.r('#ffffff', 3 + x, 1 + Math.round(Math.sin(x * 0.55)) + 1, 1, 6).r('#d2d2d2', 3 + x, 7 + Math.round(Math.sin(x * 0.55)) + 1, 1, 1);
  return p;
}
function pole(): Pen { return new Pen(16, 18).r('#15100c', 2, 0, 1, 18); }

/** Uzoqdan shahar belgisi: doira yoki poytaxt uchun yulduz. Qavatlar: davlat rangidagi gardish, och yuz, ichki nuqta, bo'sh halqa */
type Layer = 'rim' | 'face' | 'core' | 'hollow';
function mark(star: boolean, layer: Layer, small: boolean): Pen {
  const S = 44, p = new Pen(S, S), g = p.g;
  const shape = (r: number, back = false) => {
    if (star) for (let i = 0; i < 10; i++) { const k = back ? 10 - i : i, a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.46 : r; if (i) g.lineTo(S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q); else g.moveTo(S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q); }
    else g.arc(S / 2, S / 2, r, back ? 7 : 0, back ? 0 : 7, back);
    g.closePath();
  };
  const R = star ? 19 : small ? 12 : 16, fill = (c: string, ...r: number[]) => { g.fillStyle = c; g.beginPath(); r.forEach((q, i) => shape(q, i > 0)); g.fill('evenodd'); };
  if (layer === 'rim') fill('#ffffff', R + 3);
  else if (layer === 'face') fill('#ffffff', R - (star ? 2.5 : 1));
  else if (layer === 'core') fill('#ffffff', star ? R - 6 : R - 5);
  else fill('#fffbee', R, R - (star ? 6 : 4.5));
  return p;
}
/** Belgi atrofidagi mitti uylar */
function hamlet(seed: number): Pen {
  const p = new Pen(40, 40), rnd = dice(seed);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.3, d = 9 + rnd() * 9;
    p.r(i % 3 ? 'rgba(112,52,38,.85)' : 'rgba(200,180,140,.8)', 20 + Math.cos(a) * d, 20 + Math.sin(a) * d * 0.85, 1 + (i % 2), 1);
  }
  return p;
}
function smoke(): Pen { const p = new Pen(12, 12); p.e('#fff3d6', 6, 6, 4, 4).e('#f2c14e', 6, 6, 2.6, 2.6).e('#d9622b', 6, 6, 1.4, 1.4); return p; }
export function swordsArt(p = new Pen(15, 15)): Pen {
  for (let i = 0; i < 9; i++) p.r('#f4f1e6', 2 + i, 1 + i, 2, 1).r('#cfcabb', 11 - i, 1 + i, 2, 1);
  p.r('#b0a48a', 8, 11, 4, 1).r('#b0a48a', 3, 11, 4, 1).r('#8a5b3a', 11, 12, 2, 2).r('#8a5b3a', 2, 12, 2, 2);
  return p.outline();
}

const marks = (star: boolean, small: boolean) => ({ rim: mark(star, 'rim', small).tex(true), face: mark(star, 'face', small).tex(true), core: mark(star, 'core', small).tex(true), hollow: mark(star, 'hollow', small).tex(true) });

export class Art {
  small = [1, 2, 3, 4].map((s) => tree(s, s > 2 ? 2 : 1, s > 2 ? 2.5 : 0, GREEN).tex());
  teal = [11, 12].map((s) => tree(s, 1, 0, TEAL).tex());
  grove = [21, 22, 23, 24].map((s) => tree(s, 11 + (s % 3) * 5, 11 + (s % 3) * 2.5, s === 24 ? TEAL : GREEN).tex());
  lone = [31, 32, 33].map((s) => tree(s, 1 + (s % 2), s % 2 ? 4 : 0, OLIVE, s % 2 ? 7 : 3).tex());
  rocks = [rock(1, false).tex(), rock(2, false).tex(), rock(3, true).tex()];
  target = target().tex(true);
  cross = cross().tex(true);
  white = white().tex();
  hut = hut().tex();
  coin = coin().tex();
  alarm = alarm().tex();
  post = post().tex();
  crown = crown().tex();
  chain = chain().tex();
  pier = pier().tex();
  bridge = bridge().tex();
  flag = flag().tex();
  pole = pole().tex();
  marks = [false, true].map((star) => marks(star, false));
  dots = marks(false, true);
  hamlets = [1, 2, 3].map((s) => hamlet(s).tex());
  spark = smoke().tex();
  swords = swordsArt().tex();
  private men = new Map<string, Texture[]>();
  private keep(key: string, make: () => Texture[]): Texture[] {
    let t = this.men.get(key);
    if (!t) this.men.set(key, (t = make()));
    return t;
  }
  soldier(color: number, kind: number): Texture[] { return this.keep(`${color}/${kind}`, () => [soldier(color, kind, 0).tex(), soldier(color, kind, 1).tex()]); }
  trooper(color: number, t: PolkType): Texture[] { return this.keep(`t${color}/${t}`, () => [trooper(color, t, 0).tex(), trooper(color, t, 1).tex()]); }
  banner(color: number): Texture { return this.keep(`f${color}`, () => [banner(color).tex()])[0]; }
  mini(color: number, kind: number): Texture { return this.keep(`m${color}/${kind}`, () => [mini(color, kind).tex()])[0]; }
  cart(color: number): Texture[] { return this.keep(`c${color}`, () => [cart(color, 0).tex(), cart(color, 1).tex()]); }
  boat(color: number): Texture { return this.keep(`b${color}`, () => [boat(color).tex()])[0]; }
  town(seed: number, level: number, walls: boolean, keep: boolean, ruined: boolean, ok: (dx: number, dy: number) => boolean): Texture { return town(seed, level, walls, keep, ruined, ok).tex(); }
}
