import { T } from '../config';
import { newHeap, pop, push } from './heap';
import { hashSeed, Noise, Rng } from './rng';
import { coastDistance, filled, type World } from './worldgen';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Xarita uchun yorug'lik va dengiz tubi. O'yin hisobiga ta'sir qilmaydi, faqat ko'rinish.
 * Suv oqimi yuzani o'yadi: tog'da jarliklar, dengiz tubida shoxlangan daralar hosil bo'ladi.
 * Natijada har katakka 2 bayt: soya (128 = tekis) va dengiz chuqurligi.
 */
export function makeRelief(world: World): Uint8Array {
  const { w, h } = world, terrain = filled(world.terrain, w, h), height = filled(world.height, w, h);
  const W = w, H = h, n = W * H;
  const rng = new Rng(hashSeed(`${world.seed}|relief`));
  const nA = new Noise(rng), nB = new Noise(rng);
  const dist = coastDistance(terrain, w, h);
  const land = new Uint8Array(n);
  const rock = new Float32Array(n); // tog'lik darajasi, 0..1
  const deep = new Float32Array(n); // dengiz chuqurligi, 0..1
  const e = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, c = i;
    const fine = nA.fbm(x * 0.0225, y * 0.0225, 5);
    if (terrain[c]) {
      land[i] = 1;
      const t = terrain[c];
      rock[i] = t === T.MOUNTAIN || t === T.SNOW ? 1 : smooth(118, 170, height[c]) * 0.7;
      e[i] = height[c] / 255 + fine * 0.05;
    } else {
      const shelf = 1 + 12 * Math.max(0, nB.fbm(x * 0.0055, y * 0.0055, 2) + 0.35);
      const d = dist[c] + fine * 16;
      deep[i] = smooth(shelf, shelf + 40, d);
      e[i] = 0.3 - dist[c] * 0.0004 - deep[i] * 0.35 + fine * 0.05;
    }
  }
  blur(rock, W, H, 26);
  blur(e, W, H, 5);
  for (let i = 0; i < n; i++) if (land[i]) {
    const x = i % W, y = (i / W) | 0;
    const ridge = 1 - Math.abs(nB.fbm(x * 0.042 + 40, y * 0.042, 5)) * 2.6;
    e[i] += rock[i] * (0.17 * ridge + 0.06 * nA.fbm(x * 0.1, y * 0.1, 3)) + (1 - rock[i]) * 0.02 * nA.fbm(x * 0.06 + 9, y * 0.06, 4);
  }

  // Oqim yo'nalishi: chetdan boshlab eng past nuqtadan yuqoriga
  const down = new Int32Array(n).fill(-1), seen = new Uint8Array(n), order = new Int32Array(n), heap = newHeap();
  for (let i = 0; i < n; i++) {
    const x = i % W, y = (i / W) | 0;
    if (x && y && x < W - 1 && y < H - 1) continue;
    seen[i] = 1;
    push(heap, e[i], i);
  }
  let m = 0;
  while (heap.k.length) {
    const lv = heap.k[0], c = pop(heap), x = c % W;
    order[m++] = c;
    for (let dy = -W; dy <= W; dy += W) for (let dx = -1; dx <= 1; dx++) {
      const q = c + dy + dx;
      if (q < 0 || q >= n || seen[q] || x + dx < 0 || x + dx >= W) continue;
      seen[q] = 1;
      down[q] = c;
      push(heap, Math.max(lv + 1e-5, e[q]), q);
    }
  }
  const flow = new Float32Array(n).fill(1), cut = new Float32Array(n);
  for (let k = m - 1; k >= 0; k--) {
    const c = order[k];
    if (down[c] >= 0) flow[down[c]] += flow[c];
    const slope = land[c] ? rock[c] : 4 * deep[c] * (1 - deep[c]);
    cut[c] = Math.min(1, Math.log2(flow[c]) / (land[c] ? 8 : 10)) * slope;
  }
  blur(cut, W, H, 1);
  for (let i = 0; i < n; i++) {
    e[i] -= cut[i] * (land[i] ? 0.15 : 0.16);
    if (!land[i]) deep[i] = Math.min(1, deep[i] + cut[i] * 0.9);
  }

  blur(e, W, H, 1);
  blur(deep, W, H, 1);
  const out = new Uint8Array(n * 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, sea = !land[i];
    const at = (ok: boolean, j: number) => (ok && land[j] === land[i] ? e[j] : e[i]);
    // Yorug'lik chap yuqoridan tushadi
    const s = (at(x < W - 1, i + 1) - at(x > 0, i - 1) + (at(y < H - 1, i + W) - at(y > 0, i - W))) * (sea ? 7 : 9);
    out[i * 2] = Math.round(128 + 127 * (s / (1 + Math.abs(s) * 0.7)));
    out[i * 2 + 1] = Math.round(deep[i] * 255);
  }
  return out;
}

/** Ikki yo'nalishda takroriy o'rtacha: r marta 3 nuqtali silliqlash */
function blur(a: Float32Array, W: number, H: number, r: number): void {
  const t = new Float32Array(a.length);
  for (let k = 0; k < r; k++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      t[i] = (a[i] * 2 + a[x > 0 ? i - 1 : i] + a[x < W - 1 ? i + 1 : i]) / 4;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      a[i] = (t[i] * 2 + t[y > 0 ? i - W : i] + t[y < H - 1 ? i + W : i]) / 4;
    }
  }
}
