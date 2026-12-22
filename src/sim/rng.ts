/** mulberry32: holati bitta son, shuning uchun saqlash va takrorlash oson. */
export class Rng {
  constructor(public s: number) {
    this.s = s >>> 0;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  pick<X>(a: readonly X[]): X {
    return a[this.int(a.length)];
  }
}

/** Matn yoki son urug'ni 32 bitli songa aylantiradi. */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Gradient shovqin. Faqat + va * ishlatadi, shuning uchun har brauzerda natija bir xil. */
export class Noise {
  private p = new Uint8Array(512);
  constructor(rng: Rng) {
    const a = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = rng.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    for (let i = 0; i < 512; i++) this.p[i] = a[i & 255];
  }
  at(x: number, y: number): number {
    const p = this.p;
    const xf = Math.floor(x);
    const yf = Math.floor(y);
    const X = xf & 255;
    const Y = yf & 255;
    x -= xf;
    y -= yf;
    const u = x * x * x * (x * (x * 6 - 15) + 10);
    const v = y * y * y * (y * (y * 6 - 15) + 10);
    const A = p[X] + Y;
    const B = p[X + 1] + Y;
    const a = grad(p[A], x, y);
    const b = grad(p[B], x - 1, y);
    const c = grad(p[A + 1], x, y - 1);
    const d = grad(p[B + 1], x - 1, y - 1);
    const l = a + (b - a) * u;
    return (l + (c + (d - c) * u - l) * v) * 1.4;
  }
  fbm(x: number, y: number, oct: number): number {
    let s = 0;
    let a = 0.5;
    for (let i = 0; i < oct; i++) {
      s += a * this.at(x, y);
      x = x * 2.03 + 17.1;
      y = y * 2.03 + 9.7;
      a *= 0.5;
    }
    return s;
  }
}
function grad(h: number, x: number, y: number): number {
  switch (h & 7) {
    case 0: return x + y;
    case 1: return x - y;
    case 2: return -x + y;
    case 3: return -x - y;
    case 4: return x * 1.4;
    case 5: return -x * 1.4;
    case 6: return y * 1.4;
    default: return -y * 1.4;
  }
}
