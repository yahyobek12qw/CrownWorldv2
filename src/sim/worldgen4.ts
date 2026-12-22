import { SIZES, T, type Counts, type SizeId } from '../config';
import { hashSeed, Noise, Rng } from './rng';
import { coastDistance, components, placeStarts, quantile, rimOf, rivers, smooth, type World } from './worldgen';

/**
 * 0.9 va 1.0 versiyalardagi dunyo yasash qoidasi: olti xil tayyor tur. Yangi o'yinda ishlatilmaydi.
 * Saqlovda xaritaning o'zi emas, urug'i turadi, shuning uchun o'sha paytda boshlangan o'yinlar shu yerda qayta quriladi.
 * Bu faylni o'zgartirmang: natija eski saqlovdagi egalik xaritasiga katakma-katak mos kelishi shart.
 */
export type OldType = 'continent' | 'twin' | 'archipelago' | 'innersea' | 'ring' | 'valley';

const LAND_SHARE: Record<OldType, number> = {
  continent: 0.56, twin: 0.5, archipelago: 0.38, innersea: 0.56, ring: 0.58, valley: 0.62,
};

export function oldWorld(seed: string, size: SizeId, type: OldType, counts: Partial<Counts> = {}): World {
  const base = hashSeed(`${seed}|${size}`);
  const want = { ...SIZES[size], ...counts };
  let last: World | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const rng = new Rng((base + Math.imul(attempt, 0x9e3779b1)) >>> 0);
    const world = build(rng, seed, size, type);
    if (placeStarts(world, rng, want)) return world;
    if (!last || world.realmStarts.length > last.realmStarts.length) last = world;
  }
  return last!;
}

function build(rng: Rng, seed: string, size: SizeId, type: OldType): World {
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
  return { w, h, seed, size, terrain, height, sea, land, realmStarts: [], minorStarts: [], parts: [0, 0] };
}
