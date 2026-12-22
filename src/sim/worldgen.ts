import { FERTILITY, SIZES, T, type Counts, type SizeId } from '../config';
import { newHeap, pop, push } from './heap';
import { hashSeed, Noise, Rng } from './rng';

export interface World {
  w: number;
  h: number;
  seed: string;
  size: SizeId;
  terrain: Uint8Array;
  /** 0..255: soya va balandlik uchun */
  height: Uint8Array;
  /** 0 = ko'l yoki quruqlik, 1 = kema yuradigan dengiz */
  sea: Uint8Array;
  land: number;
  realmStarts: number[];
  minorStarts: number[];
  /** Katta quruqliklar va orollar soni */
  parts: [number, number];
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const rngOf = (seed: string, size: SizeId, attempt: number) => new Rng((hashSeed(`${seed}|${size}`) + Math.imul(attempt, 0x9e3779b1)) >>> 0);

/** Bir xil seed + hajm har doim aynan bir xil dunyo beradi. Tayyor tur yo'q: shaklning o'zi ham urug'dan chiqadi. */
export function generateWorld(seed: string, size: SizeId, counts: Partial<Counts> = {}): World {
  const want = { ...SIZES[size], ...counts };
  let last: World | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const rng = rngOf(seed, size, attempt);
    const world = build(rng, seed, size);
    if (placeStarts(world, rng, want)) return world;
    if (!last || world.realmStarts.length > last.realmStarts.length) last = world;
  }
  return last!;
}

/** Egri yo'l bo'ylab cho'zilgan shakl: qit'a, orollar zanjiri, ko'rfaz, bo'g'oz va tog' tizmasi shundan yasaladi. Birlik: xarita balandligi. */
interface Arc { x: number[]; y: number[]; r: number[] }

/** Tasodifiy yo'nalish. Sinus ishlatilmaydi: uning oxirgi raqami brauzerlarda farq qiladi, dunyo esa hamma joyda bir xil chiqishi kerak. */
function heading(rng: Rng): [number, number] {
  for (;;) {
    const x = rng.range(-1, 1), y = rng.range(-1, 1), d = Math.sqrt(x * x + y * y);
    if (d > 0.1 && d < 1) return [x / d, y / d];
  }
}
function makeArc(rng: Rng, x: number, y: number, [dx, dy]: [number, number], step: number, steps: number, bend: number, r: number, vary: number): Arc {
  const a: Arc = { x: [x], y: [y], r: [r] };
  const turn = rng.range(-1, 1) * bend; // doim bir tomonga burilish yoyni, tasodifiysi ilonizini beradi
  for (let k = 0; k < steps; k++) {
    const t = turn + rng.range(-0.5, 0.5) * bend, nx = dx - dy * t, ny = dy + dx * t, d = Math.sqrt(nx * nx + ny * ny);
    dx = nx / d; dy = ny / d;
    x += dx * step; y += dy * step;
    a.x.push(x); a.y.push(y); a.r.push(r * (1 + rng.range(-vary, vary)));
  }
  return a;
}
/** Shakl chegarasigacha masofa: ichida musbat */
function inside(arcs: Arc[], x: number, y: number): number {
  let best = -9;
  for (const a of arcs) for (let k = 0; k < Math.max(1, a.x.length - 1); k++) {
    const j = Math.min(k + 1, a.x.length - 1), ux = a.x[j] - a.x[k], uy = a.y[j] - a.y[k], len = ux * ux + uy * uy;
    const t = len ? Math.min(1, Math.max(0, ((x - a.x[k]) * ux + (y - a.y[k]) * uy) / len)) : 0;
    const px = x - a.x[k] - ux * t, py = y - a.y[k] - uy * t;
    best = Math.max(best, a.r[k] + (a.r[j] - a.r[k]) * t - Math.sqrt(px * px + py * py));
  }
  return best;
}

/** Dunyoning rejasi: quruqlik nechta va qanday bo'laklardan iborat, suv qayerdan kesib kirgan, tog' qayerdan o'tgan. */
function plan(rng: Rng, size: SizeId, gap = 6) {
  const { w, h } = SIZES[size], W = w / h;
  const share = rng.range(0.4, 0.66);
  // Bo'laklar soni: bitta yaxlit quruqlikdan tarqoq orollargacha
  const roll = rng.next();
  const pieces = roll < 0.24 ? 1 : roll < 0.52 ? 2 + rng.int(2) : roll < 0.8 ? 4 + rng.int(4) : 8 + rng.int(9);
  const apart = rng.next(); // 0: ustma-ust to'planadi, 1: bir-biridan qochadi
  const lands: Arc[] = [];
  for (let k = 0; k < pieces; k++) {
    let x = 0, y = 0, best = -9;
    for (let q = 0; q < 8; q++) {
      const px = rng.range(0.06, 0.94) * W, py = rng.range(0.08, 0.92);
      const v = k ? -inside(lands, px, py) * apart + rng.next() * 0.25 : -Math.abs(px / W - 0.5) - Math.abs(py - 0.5) + rng.next() * 1.4;
      if (v > best) { best = v; x = px; y = py; }
    }
    const long = rng.next(), steps = long < 0.3 ? 0 : 1 + rng.int(4);
    const r = Math.sqrt((share * W) / pieces / 3.14) * rng.range(0.45, 1.25) / Math.sqrt(1 + steps * 0.55);
    lands.push(makeArc(rng, x, y, heading(rng), r * rng.range(0.9, 2), steps, rng.range(0, 1.1), r, 0.45));
  }
  for (let k = rng.int(3) * rng.int(5); k > 0; k--) {
    const r = rng.range(0.015, 0.05);
    lands.push(makeArc(rng, rng.next() * W, rng.next(), heading(rng), r * rng.range(2.2, 3.5), rng.int(5), 0.6, r, 0.8));
  }
  // Suv: ichki dengiz, chetdan kirgan ko'rfaz yoki butun xaritani kesgan bo'g'oz
  const waters: Arc[] = [];
  for (let k = pieces < 4 ? 1 + rng.int(5) : rng.int(3); k > 0; k--) {
    const kind = rng.next(), side = rng.int(4), at = rng.next();
    const x = side < 2 ? at * W : side === 2 ? 0 : W, y = side < 2 ? side : at;
    if (kind < 0.35) waters.push(makeArc(rng, rng.range(0.15, 0.85) * W, rng.range(0.2, 0.8), heading(rng), rng.range(0.08, 0.22), rng.int(4), 0.8, rng.range(0.05, 0.19), 0.5));
    else {
      const [ax, ay] = heading(rng), tx = W * rng.range(0.3, 0.7) - x, ty = rng.range(0.3, 0.7) - y, d = Math.sqrt(tx * tx + ty * ty);
      const strait = kind > 0.75;
      waters.push(makeArc(rng, x, y, norm(tx / d + ax * 0.4, ty / d + ay * 0.4), rng.range(0.14, 0.26), strait ? 7 + rng.int(4) : 1 + rng.int(4), strait ? 0.5 : 0.8, strait ? rng.range(0.025, 0.06) : rng.range(0.05, 0.15), 0.5));
    }
  }
  // Tizmalar quruqlik ustidan o'tadi
  const ranges: Arc[] = [];
  for (let k = rng.int(6); k > 0; k--) {
    const a = rng.pick(lands), j = rng.int(a.x.length);
    ranges.push(makeArc(rng, a.x[j] + rng.range(-0.8, 0.8) * a.r[j], a.y[j] + rng.range(-0.8, 0.8) * a.r[j], heading(rng), rng.range(0.07, 0.16), 1 + rng.int(7), rng.range(0.1, 0.9), 0, 0));
  }
  const nA = new Noise(rng), nB = new Noise(rng), nC = new Noise(rng);
  const f = 1 / 150; // xarita kattalashsa, relyef cho'zilmaydi, balki ko'payadi
  // Yirik shakl esa xarita bilan birga kattalashadi: aks holda katta xaritalar bir xil mayda dog'lardan iborat bo'lib qoladi
  const big = h / 500, oct = big > 1.2 ? 7 : 6;
  const wave = (f / big) * rng.range(0.6, 1.7), bow = (f * 1.4) / big, wild = rng.range(0.45, 1.5), fjord = rng.next() < 0.45 ? rng.range(0.15, 0.6) : 0, warp = rng.range(12, 62) * big;
  // Quruqlik xaritaning ochiq chetidan tashqariga davom etadi: orol emas, katta dunyoning bo'lagi
  const open = [0, 0, 0, 0].map(() => (rng.next() < 0.38 ? 999 : 0));

  // Shakllar siyrak to'rda hisoblanib, oraliqda silliqlanadi: har katakda qayta hisoblash juda sekin
  const gw = Math.ceil(w / gap) + 2, gh = Math.ceil(h / gap) + 2;
  const form = new Float32Array(gw * gh), crest = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const px = (x * gap) / h, py = (y * gap) / h;
    form[y * gw + x] = Math.max(-0.26, Math.min(0.3, inside(lands, px, py), -inside(waters, px, py)));
    crest[y * gw + x] = Math.max(-0.2, inside(ranges, px, py)) * h;
  }
  const at = (a: Float32Array, x: number, y: number) => {
    const gx = Math.min(gw - 1.001, Math.max(0, x / gap)), gy = Math.min(gh - 1.001, Math.max(0, y / gap)), i = Math.floor(gx), j = Math.floor(gy), u = gx - i, v = gy - j, c = j * gw + i;
    return (a[c] * (1 - u) + a[c + 1] * u) * (1 - v) + (a[c + gw] * (1 - u) + a[c + gw + 1] * u) * v;
  };
  const shift = (x: number, y: number) => [x + warp * nB.fbm(x * bow, y * bow, 3), y + warp * nC.fbm(x * bow + 50, y * bow, 3)];
  /** Balandlik, tog'siz. Dengiz sathi keyin tanlanadi. */
  const rise = (x: number, y: number, wx: number, wy: number) => {
    const coast = nA.fbm(x * wave, y * wave, oct);
    const edge = Math.min(x + open[0], y + open[1], w - 1 - x + open[2], h - 1 - y + open[3]) + 30 * coast;
    return 2.3 * at(form, wx, wy) + coast * wild + (fjord ? fjord * nB.fbm(x * f * 4.5 + 9, y * f * 4.5, 3) : 0) - smooth(48, 0, edge) * 1.6;
  };
  return { w, h, f, share, nA, nB, nC, shift, rise, crest: (x: number, y: number) => at(crest, x, y), pieces };
}

/** Dunyo shaklining 32 x 20 katakli xomaki izi (1 = quruqlik). Dunyoni qurmasdan, bir zumda chiqadi. */
const OW = 32, OH = 20;
export function outline(seed: string, size: SizeId): Uint8Array {
  const { w, h, share, shift, rise } = plan(rngOf(seed, size, 0), size, 25), e = new Float32Array(OW * OH);
  for (let i = 0; i < e.length; i++) {
    const x = (((i % OW) + 0.5) * w) / OW, y = ((Math.floor(i / OW) + 0.5) * h) / OH, [wx, wy] = shift(x, y);
    e[i] = rise(x, y, wx, wy);
  }
  const cut = quantile(e, 1 - share);
  return Uint8Array.from(e, (v) => +(v > cut));
}
/** Ikki dunyo shakli qanchalik o'xshash: 1 aynan bir xil, 0 umuman bog'liq emas. Ag'darilgan nusxa ham o'xshash hisoblanadi. */
export function likeness(a: Uint8Array, b: Uint8Array): number {
  const n = a.length;
  let top = -1, sa = 0, sb = 0;
  for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; }
  for (let flip = 0; flip < 4; flip++) {
    let both = 0;
    for (let i = 0; i < n; i++) {
      const x = i % OW, y = (i - x) / OW;
      both += a[i] & b[(flip & 2 ? OH - 1 - y : y) * OW + (flip & 1 ? OW - 1 - x : x)];
    }
    top = Math.max(top, (n * both - sa * sb) / Math.sqrt(sa * (n - sa) * sb * (n - sb) || 1));
  }
  return top;
}
function norm(x: number, y: number): [number, number] {
  const d = Math.sqrt(x * x + y * y) || 1;
  return [x / d, y / d];
}

function build(rng: Rng, seed: string, size: SizeId): World {
  const { w, h, f, share, nA, nB, nC, shift, rise, crest, pieces } = plan(rng, size);
  const n = w * h;

  // Plitalar: to'qnashgan chegaralar tog' tizmasiga aylanadi
  const plates = Array.from({ length: 5 + rng.int(12) }, () => ({
    x: rng.next() * w, y: rng.next() * h, vx: rng.range(-1, 1), vy: rng.range(-1, 1),
  }));
  const crash = rng.range(0.35, 1);
  const broad = rng.range(20, 38);

  const elev = new Float32Array(n);
  const mount = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const [wx, wy] = shift(x, y);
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
      m = Math.max(m * crash, 1.05 * (1 + crest(wx, wy) / broad));
      const ridge = 1 - Math.abs(nC.fbm(x * f * 3, y * f * 3, 3)) * 2.4;
      m *= 0.45 + 0.75 * ridge;
      mount[i] = m;
      elev[i] = rise(x, y, wx, wy) + m * 0.28;
    }
  }

  const cut = quantile(elev, 1 - share);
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

  // Iqlim: sovuq va issiq tomon har dunyoda boshqa, qor, cho'l va o'rmon ulushi ham
  const dist = coastDistance(terrain, w, h);
  const moist = new Float32Array(n), temp = new Float32Array(n);
  const [cx, cy] = heading(rng), slope = rng.range(0.15, 1), wet = rng.range(0.8, 2.3), spots = rng.range(0.1, 0.5);
  const ml: number[] = [], tl: number[] = [], wl: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!terrain[i]) continue;
    moist[i] = 0.5 + 0.62 * nB.fbm(x * f * wet + 200, y * f * wet, 4) + 0.16 * smooth(70, 0, dist[i]) - 0.1;
    temp[i] = ((x / w - 0.5) * cx + (y / h - 0.5) * cy) * slope + spots * nA.fbm(x * f * 0.9 + 300, y * f * 0.9, 3) + 0.1 * nA.at(x * f * 2, y * f * 2) - Math.max(0, mount[i]) * 0.2;
    if (i % 3 === 0) { ml.push(mount[i] + 0.1 * elev[i]); tl.push(temp[i]); wl.push(moist[i]); }
  }
  const part = (l: number[], q: number) => quantile(Float32Array.from(l), q);
  const rocky = rng.range(0.055, 0.15);
  const mCut = Math.max(0.22, part(ml, 1 - rocky));
  const snowCut = Math.max(mCut * 1.3, part(ml, 1 - rocky * rng.range(0.05, 0.3)));
  // Unumsiz yer (qor va cho'l) ulushi cheklangan: dunyolar har xil, lekin o'sish tezligi deyarli bir xil qoladi
  const barren = rng.range(0.02, 0.17), ice = Math.min(1, Math.max(0, rng.range(-0.3, 1.3)));
  const cold = barren * ice > 0.01 ? part(tl, barren * ice) : -9;
  const mild = part(tl, 0.5), swing = Math.max(0.05, part(tl, 0.95) - part(tl, 0.05));
  const arid = rng.range(0.35, 0.75), dry = part(wl, arid), sand = (barren * (1 - ice)) / arid, hot = sand > 0.01 ? part(tl, 1 - sand) : 9;
  const lush = part(wl, 1 - rng.range(0.1, 0.36)), bare = part(wl, rng.range(0.06, 0.28));

  const { river, wide } = rivers(terrain, elev, mount, moist, w, h, nA, pieces > 7 ? 500 : rng.range(560, 1150));

  let land = 0;
  const height = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const e = elev[i] - cut;
    if (!terrain[i]) {
      height[i] = Math.min(255, Math.max(0, 90 + e * 90 + 14 * nC.fbm(x * 0.03, y * 0.03, 3)));
      continue;
    }
    land++;
    const mm = mount[i] + 0.1 * elev[i];
    height[i] = Math.min(255, 100 + e * 45 + Math.max(0, mount[i]) * 115 + 12 * nC.fbm(x * 0.06, y * 0.06, 3));
    const grain = nC.fbm(x * 0.05, y * 0.05, 4) * 1.15 + nA.at(x * 0.33, y * 0.33) * 0.16;
    const m = moist[i], t = temp[i];
    if (river[i]) { terrain[i] = T.RIVER; height[i] = Math.max(60, height[i] - 14); continue; }
    // Mayda dog': o'rmon chetlari titilgan, o'tloqda yakka daraxtzorlar bo'ladi
    const speck = nA.at(x * 0.83 + 91, y * 0.83 + 17) * 0.17 + nC.at(x * 0.41 + 37, y * 0.41 + 53) * 0.12;
    if (mm > mCut + grain * 0.3) {
      // Yonbag'irlarda o'rmon va o'tloq aralash
      if (mm < snowCut && Math.abs(grain + speck) > 0.17) terrain[i] = grain + speck > 0 ? T.FOREST : T.STEPPE;
      else terrain[i] = t < cold || mm > snowCut + ((t - mild) / swing) * 0.35 + grain * 0.2 ? T.SNOW : T.MOUNTAIN;
    } else if (t < cold + grain * 0.05) terrain[i] = T.SNOW;
    else if (t > hot && m + grain * 0.2 < dry) terrain[i] = T.DESERT;
    else if (m > lush && e < 0.12 && grain > 0.14 && wide[i]) terrain[i] = T.SWAMP;
    else if (m + grain * 0.42 + speck > lush) terrain[i] = T.FOREST;
    else if (m + grain * 0.25 + speck * 0.4 < bare) terrain[i] = T.STEPPE;
    else terrain[i] = T.GRASS;
  }
  return { w, h, seed, size, terrain, height, sea, land, realmStarts: [], minorStarts: [], parts: [0, 0] };
}

export function quantile(a: Float32Array, q: number): number {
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
export function rivers(terrain: Uint8Array, elev: Float32Array, mount: Float32Array, moist: Float32Array, w: number, h: number, noise: Noise, start: number) {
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
export function placeStarts(world: World, rng: Rng, { realms, minors }: Counts): boolean {
  const { w, h, terrain } = world;
  const fert = startQuality(world);
  const water = summed(w, h, (i) => (terrain[i] === T.SEA || terrain[i] === T.RIVER ? 1 : 0));
  const wood = summed(w, h, (i) => (terrain[i] === T.FOREST ? 1 : 0));
  const rock = summed(w, h, (i) => (terrain[i] === T.MOUNTAIN || terrain[i] === T.SNOW ? 1 : 0));
  const horse = summed(w, h, (i) => (terrain[i] === T.STEPPE || terrain[i] === T.GRASS ? 1 : 0));

  // Kichik orolda davlat boshlanmasin
  const big = new Uint8Array(w * h);
  world.parts = [0, 0];
  components(terrain, w, h, (land, cells) => {
    if (land) world.parts[cells.length > world.land * 0.08 ? 0 : 1]++;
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
