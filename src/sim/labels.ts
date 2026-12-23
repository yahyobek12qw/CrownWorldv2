import type { Sim } from './sim';

export interface Label { n: number; x: number; y: number; angle: number; len: number; thick: number; bow: number }

const K = 4; // hisob 4 marta kichraytirilgan to'rda
const DIRS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 12;
  return { a, dx: Math.cos(a), dy: Math.sin(a) };
});

/** Har davlat nomi uchun eng keng joyni topadi: yozuv doim o'z yerida, bo'yi bo'ylab turadi. */
export function placeLabels(sim: Sim): Label[] {
  const W = Math.floor(sim.w / K), H = Math.floor(sim.h / K), o = sim.s.owner;
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = o[(y * K + 2) * sim.w + x * K + 2];
  // Chegaragacha masofa: ikki o'tishli taxminiy hisob
  const d = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!g[i]) continue;
    let v = 1e9;
    if (x === 0 || y === 0 || g[i - 1] !== g[i] || g[i - W] !== g[i]) v = 1;
    else {
      v = Math.min(d[i - 1], d[i - W]) + 1;
      v = Math.min(v, (g[i - W - 1] === g[i] ? d[i - W - 1] : 0) + 1.4);
      if (x < W - 1) v = Math.min(v, (g[i - W + 1] === g[i] ? d[i - W + 1] : 0) + 1.4);
    }
    d[i] = v;
  }
  // Davlat yerining bir-biriga ulanmagan bo'laklari
  const part = new Int32Array(W * H).fill(-1), size: number[] = [], who: number[] = [], q = new Int32Array(W * H);
  for (let s = 0; s < g.length; s++) if (g[s] && part[s] < 0) {
    const id = size.length;
    let t = 0;
    part[s] = id;
    q[t++] = s;
    for (let k = 0; k < t; k++) {
      const c = q[k], x = c % W;
      for (const m of [x > 0 ? c - 1 : c, x < W - 1 ? c + 1 : c, c >= W ? c - W : c, c < g.length - W ? c + W : c]) if (part[m] < 0 && g[m] === g[s]) { part[m] = id; q[t++] = m; }
    }
    size.push(t);
    who.push(g[s]);
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x;
    if (!g[i]) continue;
    if (x === W - 1 || y === H - 1 || g[i + 1] !== g[i] || g[i + W] !== g[i]) d[i] = 1;
    else {
      d[i] = Math.min(d[i], d[i + 1] + 1, d[i + W] + 1, (g[i + W + 1] === g[i] ? d[i + W + 1] : 0) + 1.4);
      if (x > 0) d[i] = Math.min(d[i], (g[i + W - 1] === g[i] ? d[i + W - 1] : 0) + 1.4);
    }
  }
  // Yozuv shahar rasmini to'smasin: shahar yonidagi joy faqat boshqa iloj bo'lmasa olinadi
  const spot = new Int32Array(size.length).fill(-1), score = new Float32Array(size.length).fill(-1);
  const busy = new Uint8Array(W * H);
  for (const c of [...sim.s.cities, ...sim.s.sites]) {
    const cx = ((c.cell % sim.w) / K) | 0, cy = (c.cell / sim.w / K) | 0;
    for (let y = Math.max(0, cy - 3); y <= Math.min(H - 1, cy + 3); y++) for (let x = Math.max(0, cx - 3); x <= Math.min(W - 1, cx + 3); x++) busy[y * W + x] = 1;
  }
  for (let i = 0; i < g.length; i++) if (g[i]) {
    const v = busy[i] ? d[i] * 0.55 : d[i];
    if (v > score[part[i]]) { score[part[i]] = v; spot[part[i]] = i; }
  }
  const out: Label[] = [];
  // Eng katta bo'lak doim yoziladi, qolganlari yetarlicha keng bo'lsa, ko'pi bilan uchtagacha
  const parts = new Map<number, number[]>();
  for (const p of [...size.keys()].sort((a, b) => size[b] - size[a])) {
    const l = parts.get(who[p]) ?? [];
    if (!l.length) parts.set(who[p], l);
    if (!l.length || (l.length < 3 && size[p] > 45 && size[p] > size[l[0]] * 0.12)) l.push(p);
  }
  for (const n of sim.s.nations) for (const p of n.alive ? parts.get(n.id) ?? [] : []) {
    const i = spot[p];
    const cx = i % W, cy = (i / W) | 0;
    const ray = (dx: number, dy: number) => {
      let k = 0;
      for (; k < 90; k++) {
        const x = Math.round(cx + dx * k), y = Math.round(cy + dy * k);
        if (x < 0 || y < 0 || x >= W || y >= H || part[y * W + x] !== p) break;
      }
      return k;
    };
    let len = 0, ang = 0, mx = cx, my = cy;
    for (const q of DIRS) {
      const a = ray(q.dx, q.dy), b = ray(-q.dx, -q.dy);
      const flat = 1 - 0.3 * Math.abs(q.dy); // yotiq yozuv o'qishga qulay
      if ((a + b) * flat > len) {
        len = (a + b) * flat;
        ang = q.a > Math.PI / 2 ? q.a - Math.PI : q.a;
        mx = cx + (q.dx * (a - b)) / 2;
        my = cy + (q.dy * (a - b)) / 2;
      }
    }
    // Yerning egilishi: uchlardagi o'rta nuqta markazdagidan qancha chetda
    const dx = Math.cos(ang), dy = Math.sin(ang), half = len * 0.36;
    const mid = (t: number) => {
      const x = mx + dx * t, y = my + dy * t;
      const side = (k: number) => {
        let j = 0;
        for (; j < 40; j++) {
          const X = Math.round(x - dy * j * k), Y = Math.round(y + dx * j * k);
          if (X < 0 || Y < 0 || X >= W || Y >= H || part[Y * W + X] !== p) break;
        }
        return j;
      };
      const a = side(1), b = side(-1);
      return a + b ? (a - b) / 2 : 0;
    };
    const m0 = mid(0), bow = Math.max(-len * 0.16, Math.min(len * 0.16, ((mid(-half) + mid(half)) / 2 - m0) * 0.8));
    out.push({ n: n.id, bow: bow * K, x: mx * K + 2, y: my * K + 2, angle: ang, len: len * K, thick: d[i] * 2 * K });
  }
  return out;
}
