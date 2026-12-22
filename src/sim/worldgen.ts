import { FERTILITY, SIZES, T, WORLD_TYPES, type Counts, type SizeId, type WorldType } from '../config';
import { newHeap, pop, push } from './heap';
import { hashSeed, Noise, Rng } from './rng';

export interface World {
  w: number;
  h: number;
  seed: string;
  size: SizeId;
  type: WorldType;
  terrain: Uint8Array;
  /** 0..255: soya va balandlik uchun */
  height: Uint8Array;
  /** 0 = ko'l yoki quruqlik, 1 = kema yuradigan dengiz */
  sea: Uint8Array;
  land: number;
  realmStarts: number[];
  minorStarts: number[];
}

const LAND_SHARE: Record<WorldType, number> = {
  continent: 0.56, twin: 0.5, archipelago: 0.38, innersea: 0.56, ring: 0.58, valley: 0.62,
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Bir xil seed + tur + hajm har doim aynan bir xil dunyo beradi. */
export function generateWorld(seed: string, size: SizeId, type: WorldType | 'random', counts: Partial<Counts> = {}): World {
  const base = hashSeed(`${seed}|${size}`);
  const kind = type === 'random' ? WORLD_TYPES[new Rng(base ^ 0x51ed).int(WORLD_TYPES.length)] : type;
  const want = { ...SIZES[size], ...counts };
  let last: World | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const rng = new Rng((base + Math.imul(attempt, 0x9e3779b1)) >>> 0);
    const world = build(rng, seed, size, kind);
    const ok = placeStarts(world, rng, want);
    if (ok) return world;
    if (!last || world.realmStarts.length > last.realmStarts.length) last = world;
  }
  return last!;
}

function build(rng: Rng, seed: string, size: SizeId, type: WorldType): World {
  const { w, h } = SIZES[size];
  const n = w * h;
  const nA = new Noise(rng);
  const nB = new Noise(rng);
  const nC = new Noise(rng);
  const f = 1 / 150; // xarita kattalashsa, relyef cho'zilmaydi, balki ko'payadi

  // Plitalar: to'qnashgan chegaralar tog' tizmasiga aylanadi
  const plates = Array.from({ length: 9 + rng.int(6) }, () => ({
    x: rng.next() * w, y: rng.next() * h, vx: rng.range(-1, 1), vy: rng.range(-1, 1),
  }));
  const blobs = Array.from({ length: type === 'archipelago' ? 12 : 2 }, (_, i) =>
    type === 'archipelago'
      ? { x: rng.range(-0.85, 0.85), y: rng.range(-0.8, 0.8), r: rng.range(0.2, 0.42) }
      : { x: (i ? 1 : -1) * rng.range(0.46, 0.56), y: rng.range(-0.25, 0.25), r: rng.range(0.55, 0.68) },
  );
  const tilt = rng.range(-0.35, 0.35);
  // Quruqlik xaritaning bir yoki ikki chetidan tashqariga davom etadi: orol emas, katta dunyoning bo'lagi
  const spill = type !== 'archipelago' && type !== 'twin';
  const openX = spill && rng.next() < 0.75 ? (rng.next() < 0.5 ? -1 : 1) : 0;
  const openY = spill && (!openX || rng.next() < 0.5) ? (rng.next() < 0.5 ? -1 : 1) : 0;

  const elev = new Float32Array(n);
  const mount = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const wx = x + 34 * nB.fbm(x * f * 1.4, y * f * 1.4, 3);
      const wy = y + 34 * nC.fbm(x * f * 1.4 + 50, y * f * 1.4, 3);
      let p1 = 0, d1 = 1e9;
      for (let k = 0; k < plates.length; k++) {
        const dx = plates[k].x - wx, dy = plates[k].y - wy;
        const d = dx * dx + dy * dy;
        if (d < d1) { d1 = d; p1 = k; }
      }
      const a = plates[p1];
      const near = Math.sqrt(d1);
      let m = 0;
      for (let k = 0; k < plates.length; k++) {
        if (k === p1) continue;
        const b = plates[k];
        const dx = b.x - wx, dy = b.y - wy;
        const gap = (Math.sqrt(dx * dx + dy * dy) - near) / 2;
        if (gap > 30) continue;
        const ux = b.x - a.x, uy = b.y - a.y;
        const press = ((a.vx - b.vx) * ux + (a.vy - b.vy) * uy) / (Math.sqrt(ux * ux + uy * uy) || 1); // > 0: yaqinlashmoqda
        m = Math.max(m, Math.min(1.1, press) * (1 - gap / 30));
      }

      const nx = (x / w) * 2 - 1 - openX * 0.3 + 0.16 * nB.fbm(x * f, y * f + 90, 2);
      const ny = (y / h) * 2 - 1 - openY * 0.3 + 0.16 * nC.fbm(x * f, y * f + 40, 2);
      const r = Math.sqrt(nx * nx + ny * ny);
      let s: number;
      if (type === 'twin' || type === 'archipelago') {
        s = -0.4;
        for (const q of blobs) {
          const dx = nx - q.x, dy = ny - q.y;
          s = Math.max(s, 1 - Math.sqrt(dx * dx + dy * dy * 0.8) / q.r);
        }
        s *= 0.8;
      } else if (type === 'innersea') {
        s = 0.62 - Math.abs(r - 0.76) * 1.9;
      } else {
        s = 0.75 - r * r * 0.95;
        if (type === 'ring') m = Math.max(m * 0.5, 1.1 * Math.max(0, 1 - Math.abs(r - 0.52) / 0.09));
        if (type === 'valley') {
          const v = Math.abs(ny - tilt * nx - 0.22 * nA.at(x * f * 0.8, 7));
          s = 0.7 - Math.max(0, r - 0.55) * 1.2 - Math.max(0, 0.06 - v) * 1.2;
          m = Math.max(m * 0.4, 1.0 * Math.max(0, 1 - Math.abs(v - 0.42) / 0.1));
        }
      }
      const coast = nA.fbm(x * f, y * f, 6);
      const edge = Math.min(openX < 0 ? 999 : x, openY < 0 ? 999 : y, openX > 0 ? 999 : w - 1 - x, openY > 0 ? 999 : h - 1 - y) + 30 * coast;
      const ridge = 1 - Math.abs(nC.fbm(x * f * 3, y * f * 3, 3)) * 2.4;
      m *= 0.45 + 0.75 * ridge;
      mount[i] = m;
      elev[i] = s * 0.75 + coast * 1.05 + m * 0.28 - smooth(48, 0, edge) * 1.6;
    }
  }

  // Dengiz sathi: quruqlik ulushi har dunyoda barqaror bo'lsin
  const cut = quantile(elev, 1 - LAND_SHARE[type] * rng.range(0.94, 1.06));
  const terrain = new Uint8Array(n);
  for (let i = 0; i < n; i++) terrain[i] = elev[i] > cut ? T.GRASS : T.SEA;
  const sea = new Uint8Array(n);
  components(terrain, w, h, (land, cells) => {
    if (land && cells.length < 60) for (const c of cells) { terrain[c] = T.SEA; elev[c] = cut - 0.02; }
    else if (!land && cells.length < 50) for (const c of cells) { terrain[c] = T.GRASS; elev[c] = cut + 0.01; }
  });
  components(terrain, w, h, (land, cells) => {
    if (!land && cells.length > 1500) for (const c of cells) sea[c] = 1;
  });
  // Eng chetki bir katak o'yinda suv hisoblanadi (hisoblar xaritadan chiqib ketmaydi), chizishda esa qo'shnisiga o'xshaydi
  for (let i = 0; i < n; i++) if (rimOf(i, w, h) !== i) { terrain[i] = T.SEA; sea[i] = 0; }

  // Tog' chegarasi: quruqlikning taxminan 10% i
  const ml: number[] = [];
  for (let i = 0; i < n; i += 3) if (terrain[i]) ml.push(mount[i] + 0.1 * elev[i]);
  const mCut = Math.max(0.22, quantile(Float32Array.from(ml), 0.89));
  const snowCut = Math.max(mCut * 1.3, quantile(Float32Array.from(ml), 0.98));

  // Iqlim
  const dist = coastDistance(terrain, w, h);
  const moist = new Float32Array(n);
  const hot = rng.range(0.42, 0.62);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!terrain[i]) continue;
    moist[i] = 0.5 + 0.62 * nB.fbm(x * f * 1.5 + 200, y * f * 1.5, 4) + 0.16 * smooth(70, 0, dist[i]) - 0.1;
  }

  const { river, wide } = rivers(terrain, elev, mount, moist, w, h, nA, type === 'archipelago' ? 500 : 850);

  let land = 0;
  const height = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const e = elev[i] - cut;
    if (!terrain[i]) {
      height[i] = Math.max(0, 90 + e * 90 + 14 * nC.fbm(x * 0.03, y * 0.03, 3));
      continue;
    }
    land++;
    const mm = mount[i] + 0.1 * elev[i];
    height[i] = Math.min(255, 100 + e * 45 + Math.max(0, mount[i]) * 115 + 12 * nC.fbm(x * 0.06, y * 0.06, 3));
    const lat = y / h;
    const grain = nC.fbm(x * 0.05, y * 0.05, 4) * 1.15 + nA.at(x * 0.33, y * 0.33) * 0.16;
    const temp = lat * 0.9 + 0.12 * nA.at(x * f * 2, y * f * 2) + (hot - 0.5) - Math.max(0, mount[i]) * 0.25;
    const m = moist[i];
    if (river[i]) { terrain[i] = T.RIVER; height[i] = Math.max(60, height[i] - 14); continue; }
    // Mayda dog': o'rmon chetlari titilgan, o'tloqda yakka daraxtzorlar bo'ladi
    const speck = nA.at(x * 0.83 + 91, y * 0.83 + 17) * 0.17 + nC.at(x * 0.41 + 37, y * 0.41 + 53) * 0.12;
    if (mm > mCut + grain * 0.3) {
      // Yonbag'irlarda o'rmon va o'tloq aralash
      if (mm < snowCut && Math.abs(grain + speck) > 0.17) terrain[i] = grain + speck > 0 ? T.FOREST : T.STEPPE;
      else terrain[i] = temp < 0.05 || mm > snowCut + (temp - 0.45) * 0.5 + grain * 0.2 ? T.SNOW : T.MOUNTAIN;
    } else if (temp < 0.03 + grain * 0.05) terrain[i] = T.SNOW;
    else if (temp > 0.62 && m + grain * 0.2 < 0.38) terrain[i] = T.DESERT;
    else if (m > 0.62 && e < 0.12 && grain > 0.14 && wide[i]) terrain[i] = T.SWAMP;
    else if (m + grain * 0.42 + speck > 0.62) terrain[i] = T.FOREST;
    else if (m + grain * 0.25 + speck * 0.4 < 0.33) terrain[i] = T.STEPPE;
    else terrain[i] = T.GRASS;
  }
  return { w, h, seed, size, type, terrain, height, sea, land, realmStarts: [], minorStarts: [] };
}

function quantile(a: Float32Array, q: number): number {
  const s = a.length > 60000 ? a.filter((_, i) => i % 7 === 0) : a.slice();
  s.sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(s.length * q)))] ?? 0;
}

export function components(terrain: Uint8Array, w: number, h: number, cb: (land: boolean, cells: number[]) => void): void {
  const n = w * h;
  const seen = new Uint8Array(n);
  const src = terrain.slice();
  for (let s = 0; s < n; s++) {
    if (seen[s]) continue;
    const land = src[s] > 0;
    const q = [s];
    seen[s] = 1;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], x = c % w;
      if (x > 0 && !seen[c - 1] && src[c - 1] > 0 === land) { seen[c - 1] = 1; q.push(c - 1); }
      if (x < w - 1 && !seen[c + 1] && src[c + 1] > 0 === land) { seen[c + 1] = 1; q.push(c + 1); }
      if (c >= w && !seen[c - w] && src[c - w] > 0 === land) { seen[c - w] = 1; q.push(c - w); }
      if (c < n - w && !seen[c + w] && src[c + w] > 0 === land) { seen[c + w] = 1; q.push(c + w); }
    }
    cb(land, q);
  }
}

/** Chetki katak uchun ichkaridagi eng yaqin katak, boshqalari uchun o'zi. */
export function rimOf(i: number, w: number, h: number): number {
  const x = i % w, y = (i / w) | 0;
  return Math.min(h - 2, Math.max(1, y)) * w + Math.min(w - 2, Math.max(1, x));
}
/** Ko'rinish uchun nusxa: chetki kataklar ichkaridagidek */
export function filled(a: Uint8Array, w: number, h: number): Uint8Array {
  return a.map((_, i) => a[rimOf(i, w, h)]);
}

/** Har katakdan qirg'oqqacha masofa (4 qo'shni bo'yicha), 255 gacha. */
export function coastDistance(terrain: Uint8Array, w: number, h: number): Uint8Array {
  const n = w * h;
  const d = new Uint8Array(n).fill(255);
  const q = new Int32Array(n);
  let t = 0;
  for (let i = 0; i < n; i++) {
    const x = i % w, a = terrain[i] > 0;
    if ((x > 0 && terrain[i - 1] > 0 !== a) || (x < w - 1 && terrain[i + 1] > 0 !== a) ||
      (i >= w && terrain[i - w] > 0 !== a) || (i < n - w && terrain[i + w] > 0 !== a)) { d[i] = 0; q[t++] = i; }
  }
  for (let k = 0; k < t; k++) {
    const c = q[k], x = c % w, v = d[c] + 1;
    if (v > 250) continue;
    if (x > 0 && d[c - 1] > v) { d[c - 1] = v; q[t++] = c - 1; }
    if (x < w - 1 && d[c + 1] > v) { d[c + 1] = v; q[t++] = c + 1; }
    if (c >= w && d[c - w] > v) { d[c - w] = v; q[t++] = c - w; }
    if (c < n - w && d[c + w] > v) { d[c + w] = v; q[t++] = c + w; }
  }
  return d;
}

/** Suv baland joydan dengizga oqadi: chuqurlarni to'ldirib, har katakka oqim yo'nalishi topiladi. */
function rivers(terrain: Uint8Array, elev: Float32Array, mount: Float32Array, moist: Float32Array, w: number, h: number, noise: Noise, start: number) {
  const n = w * h;
  const down = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const order: number[] = [];
  const heap = newHeap();
  const flow = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!terrain[i]) { seen[i] = 1; continue; }
    flow[i] = Math.max(0.15, moist[i] * 1.5) + Math.max(0, mount[i]) * 1.5;
  }
  const level = (i: number) => elev[i] + mount[i] * 0.6 + 0.22 * noise.at((i % w) * 0.05, Math.floor(i / w) * 0.05) + 0.07 * noise.at((i % w) * 0.19 + 60, Math.floor(i / w) * 0.19);
  const N8 = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
  for (let i = w + 1; i < n - w - 1; i++) {
    if (!terrain[i]) continue;
    for (let k = 0; k < 4; k++) if (!terrain[i + N8[k]]) { seen[i] = 1; push(heap, level(i), i); break; }
  }
  while (heap.k.length) {
    const lv = heap.k[0];
    const c = pop(heap);
    order.push(c);
    for (let k = 0; k < 8; k++) {
      const m = c + N8[k];
      if (seen[m]) continue;
      seen[m] = 1;
      down[m] = c;
      push(heap, Math.max(lv + 1e-4, level(m)), m);
    }
  }
  const river = new Uint8Array(n);
  const wide = new Uint8Array(n);
  for (let k = order.length - 1; k >= 0; k--) {
    const c = order[k];
    if (down[c] >= 0) flow[down[c]] += flow[c];
  }
  for (const c of order) {
    if (flow[c] < start) continue;
    river[c] = 1;
    if (flow[c] > start * 5) { if (terrain[c + 1]) river[c + 1] = 1; if (terrain[c + w]) river[c + w] = 1; }
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const q = c + dy * w + dx;
      if (q >= 0 && q < n) wide[q] = 1;
    }
  }
  return { river, wide };
}

/** Yig'indi jadvali: istalgan to'rtburchak ichidagi yig'indi bir zumda. */
function summed(w: number, h: number, val: (i: number) => number) {
  const s = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += val(y * w + x);
      s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + row;
    }
  }
  return (cx: number, cy: number, r: number) => {
    const x0 = Math.max(0, cx - r), y0 = Math.max(0, cy - r), x1 = Math.min(w, cx + r + 1), y1 = Math.min(h, cy + r + 1);
    const W = w + 1;
    return s[y1 * W + x1] - s[y0 * W + x1] - s[y1 * W + x0] + s[y0 * W + x0];
  };
}

export const START_RADIUS = 18;
export function startQuality(world: World) {
  const { w, h, terrain } = world;
  return summed(w, h, (i) => FERTILITY[terrain[i]]);
}

/** Raqiblar o'xshash sifatdagi joylardan boshlaydi (farq 15% dan oshmaydi). */
function placeStarts(world: World, rng: Rng, { realms, minors }: Counts): boolean {
  const { w, h, terrain } = world;
  const fert = startQuality(world);
  const water = summed(w, h, (i) => (terrain[i] === T.SEA || terrain[i] === T.RIVER ? 1 : 0));
  const wood = summed(w, h, (i) => (terrain[i] === T.FOREST ? 1 : 0));
  const rock = summed(w, h, (i) => (terrain[i] === T.MOUNTAIN || terrain[i] === T.SNOW ? 1 : 0));
  const horse = summed(w, h, (i) => (terrain[i] === T.STEPPE || terrain[i] === T.GRASS ? 1 : 0));

  // Kichik orolda davlat boshlanmasin
  const big = new Uint8Array(w * h);
  components(terrain, w, h, (land, cells) => {
    if (land && cells.length > 2500) for (const c of cells) big[c] = 1;
  });

  const cand: { c: number; q: number }[] = [];
  for (let k = 0; k < 6000; k++) {
    const x = START_RADIUS + rng.int(w - 2 * START_RADIUS), y = START_RADIUS + rng.int(h - 2 * START_RADIUS);
    const c = y * w + x, t = terrain[c];
    if (!big[c] || t === T.RIVER || t === T.MOUNTAIN || t === T.SNOW || t === T.SWAMP) continue;
    if (water(x, y, 40) < 12) continue;
    const kinds = +(wood(x, y, 24) > 40) + +(rock(x, y, 24) > 40) + +(horse(x, y, 24) > 40);
    if (kinds < 2) continue;
    cand.push({ c, q: fert(x, y, START_RADIUS) });
  }
  if (cand.length < realms * 3) return false;
  const qs = cand.map((a) => a.q).sort((a, b) => a - b);
  const mid = qs[Math.floor(qs.length * 0.7)];
  const good = cand.filter((a) => a.q > mid * 0.93 && a.q < mid * 1.065);

  const far = (list: number[], c: number, gap: number) => {
    const x = c % w, y = Math.floor(c / w);
    for (const o of list) {
      const dx = (o % w) - x, dy = Math.floor(o / w) - y;
      if (dx * dx + dy * dy < gap * gap) return false;
    }
    return true;
  };
  const starts: number[] = [];
  for (let gap = Math.sqrt(world.land / realms) * 0.95; gap > 34 && starts.length < realms; gap *= 0.9)
    for (const a of good) if (starts.length < realms && far(starts, a.c, gap)) starts.push(a.c);
  world.realmStarts = starts;

  const small: number[] = [];
  const total = realms + minors;
  for (let gap = Math.sqrt(world.land / total) * 0.95; gap > 11 && small.length < minors; gap *= 0.88)
    for (let k = 0; k < 9000 && small.length < minors; k++) {
      const c = rng.int(w * h), t = terrain[c];
      if (!t || t === T.RIVER) continue;
      const x = c % w, y = Math.floor(c / w);
      if (x < 4 || y < 4 || x > w - 5 || y > h - 5) continue;
      if (far(small, c, gap) && far(starts, c, gap)) small.push(c);
    }
  world.minorStarts = small;
  return starts.length === realms && small.length === minors;
}
