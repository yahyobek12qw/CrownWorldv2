import { CITY, FERTILITY, SITE, T, type SiteKind } from '../config';
import type { City } from '../sim/sim';
import type { Site } from '../sim/sites';

/**
 * Yangi o'yinchiga ko'rsatiladigan joylar. Faqat ekrandagi holatdan hisoblanadi, o'yin hisobiga tegmaydi:
 * bu yerda topilgan katakni baribir o'yinchining o'zi bosadi.
 */
export interface Land { w: number; h: number; terrain: Uint8Array; starts: number[] }

const flat = (t: number) => t === T.GRASS || t === T.STEPPE || t === T.FOREST || t === T.DESERT;
const dist = (w: number, a: number, b: number) => Math.hypot((a % w) - (b % w), Math.floor(a / w) - Math.floor(b / w));

/** from kataklaridan ok() yer bo'ylab n qadamgacha boradi: har katakning qadami */
function spread(m: Land, from: number[], n: number, ok: (c: number) => boolean): Map<number, number> {
  const at = new Map(from.map((c) => [c, 0]));
  let edge = from;
  for (let d = 1; d <= n && edge.length; d++) {
    const next: number[] = [];
    for (const c of edge) {
      const x = c % m.w;
      for (const q of [x ? c - 1 : -1, x < m.w - 1 ? c + 1 : -1, c - m.w, c + m.w]) if (q >= 0 && q < m.terrain.length && !at.has(q) && ok(q)) { at.set(q, d); next.push(q); }
    }
    edge = next;
  }
  return at;
}

/** Birinchi noyob joy sifatida qaysi biri tushunarliroq: oltin darrov ko'rinadi, mo'jiza uchun esa hamma talashadi */
const EASY: Partial<Record<SiteKind, number>> = { mine: 30, spring: 10, ancient: 8, iron: 8, wonder: -14 };

/** Eng yaqin egali katakkacha masofa, r dan uzoqqa qaralmaydi */
function nearest(m: Land, owner: Uint8Array, cell: number, r: number): number {
  const cx = cell % m.w, cy = Math.floor(cell / m.w);
  let best = r;
  for (let y = Math.max(0, cy - r); y <= Math.min(m.h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(m.w - 1, cx + r); x++) if (owner[y * m.w + x]) best = Math.min(best, Math.hypot(x - cx, y - cy));
  return best;
}

/** Boshlash uchun qulay joy: noyob joyga quruqlikdan yaqin, yeri unumdor, raqiblardan uzoq */
export function startSpot(m: Land, owner: Uint8Array, sites: Site[]): { cell: number; site: Site } | null {
  let best: { cell: number; site: Site } | null = null, top = -Infinity;
  for (const site of sites) {
    const free = (c: number) => !!m.terrain[c] && m.terrain[c] !== T.RIVER && m.terrain[c] !== T.MOUNTAIN && !owner[c];
    const rival = nearest(m, owner, site.cell, 52);
    for (const [cell, d] of spread(m, [site.cell], 34, free)) {
      const x = cell % m.w, y = Math.floor(cell / m.w);
      if (d < 24 || x % 3 || y % 3 || !flat(m.terrain[cell]) || sites.some((q) => dist(m.w, q.cell, cell) < SITE.start + 3)) continue;
      // Qo'shni beklik noyob joyga bizdan oldin yetib borsa, ko'rsatma bekor ketadi
      const race = Math.max(0, d + 12 - rival) * 4;
      let v = (EASY[site.kind] ?? 0) - race + Math.min(80, ...m.starts.map((s) => dist(m.w, s, cell))) * 0.7, near = false;
      for (let dy = -24; dy <= 24; dy += 4) for (let dx = -24; dx <= 24; dx += 4) {
        const px = x + dx, py = y + dy, c = py * m.w + px;
        if (px < 0 || py < 0 || px >= m.w || py >= m.h) continue;
        // Barmoq biroz chetga tegsa ham, dengizga tushib qolmasin
        if (!m.terrain[c] && Math.abs(dx) < 12 && Math.abs(dy) < 12) near = true;
        if (owner[c]) { v -= 3; if (Math.abs(dx) < 12 && Math.abs(dy) < 12) near = true; } else v += FERTILITY[m.terrain[c]] * 0.8;
      }
      if (!near && v > top) { top = v; best = { cell, site }; }
    }
  }
  return best;
}

/** Yerimiz yonidagi egasiz, tekis joy: birinchi hujum shu yerga ko'rsatiladi. goal berilsa, o'sha tomondagisi */
export function landSpot(m: Land, owner: Uint8Array, me: number, goal = -1): number {
  const own: number[] = [];
  for (let c = 0; c < owner.length; c++) if (owner[c] === me) own.push(c);
  let best = -1, top = -Infinity;
  for (const [c, d] of spread(m, own, 13, (q) => !owner[q] && !!m.terrain[q] && m.terrain[q] !== T.RIVER)) {
    if (d < 7 || !flat(m.terrain[c])) continue;
    let v = goal >= 0 ? -dist(m.w, c, goal) * 0.8 : 0;
    for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) { const q = c + dy * m.w + dx; if (m.terrain[q] && !owner[q]) v += FERTILITY[m.terrain[q]]; }
    if (v > top) { top = v; best = c; }
  }
  return best;
}

/** Yerimizdan quruqlik bo'ylab yetib boriladigan eng yaqin egasiz noyob joy */
export function siteSpot(m: Land, owner: Uint8Array, me: number, sites: Site[]): Site | null {
  const own: number[] = [];
  for (let c = 0; c < owner.length; c++) if (owner[c] === me) own.push(c);
  const at = spread(m, own, 70, (q) => !owner[q] && !!m.terrain[q]);
  return sites.filter((q) => q.owner !== me && at.has(q.cell)).sort((a, b) => at.get(a.cell)! - at.get(b.cell)!)[0] ?? null;
}

/** Shahar uchun joy: o'z yerimizdagi unumdor tekislik, boshqa shahar va noyob joydan uzoqroq, chegaradan ichkarida */
export function citySpot(m: Land, owner: Uint8Array, me: number, cities: City[], sites: Site[]): number {
  const home = cities.find((c) => c.owner === me && c.capital)?.cell ?? cities.find((c) => c.owner === me)?.cell;
  let best = -1, top = -Infinity;
  for (let c = 0; c < owner.length; c++) {
    if (owner[c] !== me || !flat(m.terrain[c]) || cities.some((q) => dist(m.w, q.cell, c) < CITY.gap + 1) || sites.some((q) => dist(m.w, q.cell, c) < SITE.clear + 1)) continue;
    let v = home === undefined ? 0 : -dist(m.w, home, c) * 0.12;
    for (let dy = -8; dy <= 8; dy += 4) for (let dx = -8; dx <= 8; dx += 4) { const q = c + dy * m.w + dx; v += owner[q] === me ? FERTILITY[m.terrain[q]] + 0.4 : 0; }
    if (v > top) { top = v; best = c; }
  }
  return best;
}
