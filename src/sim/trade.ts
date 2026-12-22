import { BUILD, CITY, TICK, TRADE, type Building } from '../config';
import { newHeap, pop, push } from './heap';
import { has, holdOf, levelOf, type City, type NoteCode, type Sim } from './sim';

/** Ikki shahar orasidagi yo'l. Bir marta topiladi, keyin har karvon shundan yuradi. */
export interface Road { a: number; b: number; sea: boolean; path: number[] }
export interface Trader {
  id: number; owner: number; from: number; to: number; road: number; sea: boolean;
  pos: number; back: boolean; gold: number;
}

export const caravans = (c: City, now: number): number => 1 + (has(c, 'market', now) ? 1 : 0);
export const ships = (c: City, now: number): number => (has(c, 'port', now) ? 1 : 0);

// ---------- Shahar hayoti ----------

/** Har shaharga kirib-chiqadigan savdo yo'llari soni */
function traffic(sim: Sim): Map<number, number> {
  const n = new Map<number, number>();
  for (const t of sim.s.traders) for (const cell of [t.from, t.to]) n.set(cell, (n.get(cell) ?? 0) + 1);
  return n;
}
const boost = (links: number): number => 1 + CITY.trade * Math.min(CITY.links, links);

export function growCities(sim: Sim): void {
  const now = sim.time, urban = new Float64Array(256), square = new Float64Array(256), links = traffic(sim);
  for (const c of sim.s.cities) { urban[c.owner] += c.pop; square[c.owner] += c.pop * c.pop; }
  for (const c of sim.s.cities) {
    if (c.ruin) continue;
    const full = urban[c.owner] / (sim.s.nations[c.owner].pop * CITY.share);
    const calm = now - c.hit > 8;
    const room = c.room * (has(c, 'bridge', now) ? 1.3 : 1) * (has(c, 'market', now) ? 1.1 : 1);
    const was = c.pop;
    c.pop += CITY.growth * c.pop * (1 - c.pop / room) * (calm ? boost(links.get(c.cell) ?? 0) : -0.5);
    // Shaharlarda joy tugasa, ortiqcha odam asosan katta shahardan ketadi: yangi shahar shu hisobga o'saveradi
    if (full > 1) c.pop -= was * Math.min(0.03, (Math.min(0.02, (full - 1) * 0.5) * urban[c.owner] * was) / square[c.owner]);
    c.level = levelOf(c.pop);
    if (calm) c.hold = Math.min(holdOf(c, now), c.hold + holdOf(c, now) * 0.02);
    for (const k in c.b) {
      const at = c.b[k as Building]!;
      if (at <= now && at > now - 1 && c.owner === sim.s.player) sim.events.push({ k: 'built', cell: c.cell, what: k as Building });
    }
  }
}

/** Bino nega qurilmaydi (null = quriladi) */
export function blocked(c: City, what: Building): 'has' | 'small' | 'noSea' | 'noRiver' | null {
  if (c.b[what] !== undefined) return 'has';
  if (what === 'port' && c.sea < 0) return 'noSea';
  if (what === 'bridge' && c.river < 0) return 'noRiver';
  return c.pop < BUILD[what].pop ? 'small' : null;
}

export const buildPrice = (sim: Sim, owner: number, what: Building): number => Math.round(BUILD[what].price * sim.perk(owner).price);

export function build(sim: Sim, c: City, what: Building): NoteCode | null {
  const n = sim.s.nations[c.owner];
  if (c.ruin || blocked(c, what)) return 'cityBusy';
  const price = buildPrice(sim, c.owner, what);
  if (n.gold < price) return 'poor';
  n.gold -= price;
  c.b[what] = sim.time + BUILD[what].time;
  return null;
}

// ---------- Yo'llar ----------

const COST = [0, 1, 1.5, 1, 1.4, 2.4, 3.4, 4, 3];
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]] as const;
/** Topilmagan yo'llar shu o'yin davomida qayta qidirilmaydi, tezlik uchun */
const dead = new WeakMap<Sim, Set<string>>();

function findPath(sim: Sim, from: number, to: number, sea: boolean): number[] | null {
  const { w, h, terrain } = sim;
  const pad = sea ? 160 : 36, fx = from % w, fy = (from / w) | 0, gx = to % w, gy = (to / w) | 0;
  const x0 = Math.max(0, Math.min(fx, gx) - pad), y0 = Math.max(0, Math.min(fy, gy) - pad);
  const W = Math.min(w - 1, Math.max(fx, gx) + pad) - x0 + 1, H = Math.min(h - 1, Math.max(fy, gy) + pad) - y0 + 1;
  // Bor yo'l bo'ylab yurish arzon: yangi yo'l eskisiga ulanib ketadi
  const paved = new Uint8Array(W * H);
  if (!sea) for (const r of sim.s.roads) if (!r.sea) for (const c of r.path) {
    const x = (c % w) - x0, y = ((c / w) | 0) - y0;
    if (x >= 0 && y >= 0 && x < W && y < H) paved[y * W + x] = 1;
  }
  const dist = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1);
  const start = (fy - y0) * W + fx - x0, goal = (gy - y0) * W + gx - x0;
  const low = sea ? 1 : 0.55;
  const q = newHeap();
  dist[start] = 0;
  push(q, 0, start);
  while (q.k.length) {
    const i = pop(q);
    if (i === goal) break;
    const x = i % W, y = (i / W) | 0;
    if (dist[i] >= 1e9) continue;
    for (const [dx, dy, len] of DIRS) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const j = Y * W + X, c = (Y + y0) * w + X + x0;
      if (sea ? !sim.world.sea[c] : !terrain[c]) continue;
      const v = dist[i] + len * (sea ? 1 : paved[j] ? 0.55 : COST[terrain[c]]);
      if (v >= dist[j] - 1e-4) continue;
      dist[j] = v;
      prev[j] = i;
      push(q, v + Math.hypot(X - (gx - x0), Y - (gy - y0)) * low, j);
    }
  }
  if (prev[goal] < 0) return null;
  const path: number[] = [];
  for (let i = goal; i >= 0; i = prev[i]) path.push((((i / W) | 0) + y0) * w + (i % W) + x0);
  return path.reverse();
}

const pair = (a: City, b: City, sea: boolean): string => `${Math.min(a.cell, b.cell)}-${Math.max(a.cell, b.cell)}-${sea}`;

function roadOf(sim: Sim, a: City, b: City, sea: boolean): number {
  const lo = a.cell < b.cell ? a : b, hi = lo === a ? b : a, s = sim.s;
  const at = s.roads.findIndex((r) => r.a === lo.cell && r.b === hi.cell && r.sea === sea);
  if (at >= 0) return at;
  let none = dead.get(sim);
  if (!none) dead.set(sim, (none = new Set()));
  const key = pair(a, b, sea);
  if (none.has(key)) return -1;
  const path = findPath(sim, sea ? lo.sea : lo.cell, sea ? hi.sea : hi.cell, sea);
  if (!path || (!sea && path.length > TRADE.reach * 1.7)) { none.add(key); return -1; }
  s.roads.push({ a: lo.cell, b: hi.cell, sea, path });
  return s.roads.length - 1;
}

const payOf = (a: City, b: City, len: number, sea: boolean): number =>
  Math.round((TRADE.base + Math.min(len, 170) * TRADE.perCell + (a.pop + b.pop) * TRADE.perPop) * (sea ? 1.25 : 1));

export const partner = (sim: Sim, a: City, b: City): boolean => b !== a && !b.ruin && !sim.warOf(a.owner, b.owner);

/**
 * Yangi shahar karvonni kutmaydi: yo'l eng yaqin o'z shahriga darhol ochiladi (urush va qamalda ham),
 * o'z shahri yetib bo'lmas joyda bo'lsa, urushda bo'lmagan qo'shni shaharga. Bir chaqiriqda ko'pi bilan bitta qidiruv.
 */
function link(sim: Sim): void {
  const { s, w } = sim, linked = new Set<number>();
  for (const r of s.roads) if (!r.sea) { linked.add(r.a); linked.add(r.b); }
  const none = dead.get(sim), bare = s.cities.filter((c) => !c.ruin && !linked.has(c.cell));
  // O'yinchi kutib qolmasin: eski saqlovda yo'lsiz shaharlar ko'p bo'lishi mumkin
  for (const c of bare.sort((a, b) => Number(b.owner === s.player) - Number(a.owner === s.player))) {
    let best: City | null = null, least = Infinity;
    for (const q of s.cities) {
      if (!partner(sim, c, q) || none?.has(pair(c, q, false))) continue;
      const d = Math.hypot((q.cell % w) - (c.cell % w), ((q.cell / w) | 0) - ((c.cell / w) | 0));
      const v = d + (q.owner === c.owner ? 0 : 1000);
      if (d <= TRADE.reach && v < least) { least = v; best = q; }
    }
    if (best) { roadOf(sim, c, best, false); return; }
  }
}

/** Yo'lsiz shahar avval yaqin o'z shahriga ulanadi. Keyin eng foydali shaharni tanlaydi, bir xil shaharga ikki karvon yubormaslikka harakat qiladi */
function dispatch(sim: Sim, c: City, sea: boolean): boolean {
  const { s, w } = sim, now = sim.time;
  const busy = new Set(s.traders.filter((t) => t.from === c.cell && t.sea === sea).map((t) => t.to));
  const list: { q: City; v: number }[] = [], paved = sea || s.roads.some((r) => !r.sea && (r.a === c.cell || r.b === c.cell));
  for (const q of s.cities) {
    if (!partner(sim, c, q) || (sea && !ships(q, now))) continue;
    const d = Math.hypot((q.cell % w) - (c.cell % w), ((q.cell / w) | 0) - ((c.cell / w) | 0));
    if (!sea && d > TRADE.reach) continue;
    if (sea && d < 25) continue;
    list.push({ q, v: (payOf(c, q, d, sea) / (d + 35)) * (!paved ? (q.owner === c.owner ? 3 : 1) * (30 / (d + 30)) : q.owner === c.owner ? 1 : 1.15) * (busy.has(q.cell) ? 0.5 : 1) * sim.rng.range(0.85, 1.15) });
  }
  list.sort((a, b) => b.v - a.v);
  for (const { q } of list.slice(0, 3)) {
    const road = roadOf(sim, c, q, sea);
    if (road < 0) continue;
    s.traders.push({ id: s.nextId++, owner: c.owner, from: c.cell, to: q.cell, road, sea, pos: 0, back: false, gold: payOf(c, q, s.roads[road].path.length, sea) });
    return true;
  }
  return false;
}

export function stepTrade(sim: Sim): void {
  const { s } = sim, now = sim.time;
  const at = new Map<number, City>();
  for (const c of s.cities) at.set(c.cell, c);
  const gone = new Set<Trader>();
  for (const t of s.traders) {
    const home = at.get(t.from), goal = at.get(t.to), len = s.roads[t.road].path.length - 1;
    if (!home || home.ruin || home.owner !== t.owner) { gone.add(t); continue; }
    // Urush chiqsa, karvon yarim yo'ldan bo'sh qaytadi
    if (!t.back && (!goal || !partner(sim, home, goal))) { t.back = true; t.gold = 0; }
    t.pos += (t.sea ? TRADE.ship : TRADE.caravan) * TICK * (t.back ? -1 : 1);
    if (!t.back && t.pos >= len) {
      t.pos = len;
      t.back = true;
      if (goal!.owner !== t.owner) earn(sim, goal!, Math.round(t.gold * TRADE.guest));
    } else if (t.back && t.pos <= 0) {
      if (t.gold) earn(sim, home, t.gold);
      home.next = now + TRADE.rest;
      gone.add(t);
    }
  }
  if (gone.size) s.traders = s.traders.filter((t) => !gone.has(t));
  if (s.tick % 5) return;
  link(sim);
  // Navbat adolatli: yo'lsiz shahar birinchi, keyin eng uzoq kutgani. Ro'yxat tartibida yurilsa, yangi shaharlarga navbat yetmaydi
  const due: { c: City; land: number; sea: boolean; bare: number }[] = [], linked = new Set(s.roads.flatMap((r) => [r.a, r.b]));
  const out = new Map<number, [number, number]>();
  for (const t of s.traders) { const n = out.get(t.from) ?? [0, 0]; n[t.sea ? 1 : 0]++; out.set(t.from, n); }
  for (const c of s.cities) {
    if (c.ruin || now < c.next || now - c.hit < 10) continue;
    const [land, water] = out.get(c.cell) ?? [0, 0], sea = water < ships(c, now);
    if (sea || land < caravans(c, now)) due.push({ c, land, sea, bare: linked.has(c.cell) ? 1 : 0 });
  }
  due.sort((a, b) => a.bare - b.bare || a.c.next - b.c.next || a.c.cell - b.c.cell);
  // Bir vaqtda bitta yangi yo'l qidiriladi: hisob sakrab ketmasin
  const searched = () => s.roads.length + (dead.get(sim)?.size ?? 0), before = searched();
  for (const { c, land, sea } of due.slice(0, 6)) {
    const ok = dispatch(sim, c, sea) || (sea && land < caravans(c, now) && dispatch(sim, c, false));
    c.next = now + (ok ? 6 : 15);
    if (searched() > before) return;
  }
}

function earn(sim: Sim, c: City, base: number): void {
  const gold = Math.round(base * sim.perk(c.owner).trade);
  sim.s.nations[c.owner].gold += gold;
  if (c.owner === sim.s.player) sim.events.push({ k: 'trade', cell: c.cell, gold });
}

// ---------- Shahar oynasi uchun ma'lumot ----------

export interface CityView {
  cell: number; land: number; landMax: number; sea: number; seaMax: number; perSec: number; ports: number;
  /** kirib-chiqadigan yo'llar, o'sish tezlashuvi, karvon chiqishiga qolgan vaqt, karvon yetadigan shaharlar */
  road: boolean; links: number; boost: number; wait: number; near: number;
  routes: { name: string; owner: number; gold: number; len: number; sea: boolean; back: boolean; road: number }[];
}
export function cityView(sim: Sim, c: City): CityView {
  const now = sim.time, s = sim.s, mine = s.traders.filter((t) => t.from === c.cell);
  let perSec = 0;
  const more = sim.perk(c.owner).trade;
  const routes = mine.map((t) => {
    const len = s.roads[t.road].path.length, q = s.cities.find((k) => k.cell === t.to);
    perSec += (t.gold * more) / ((2 * len) / (t.sea ? TRADE.ship : TRADE.caravan) + TRADE.rest);
    return { name: q?.name ?? '', owner: q?.owner ?? 0, gold: Math.round(t.gold * more), len, sea: t.sea, back: t.back, road: t.road };
  });
  const links = traffic(sim).get(c.cell) ?? 0, w = sim.w;
  const none = dead.get(sim), shut = (q: City) => none?.has(pair(c, q, false));
  const near = s.cities.filter((q) => partner(sim, c, q) && !shut(q) && Math.hypot((q.cell % w) - (c.cell % w), ((q.cell / w) | 0) - ((c.cell / w) | 0)) <= TRADE.reach).length;
  return {
    road: s.roads.some((r) => !r.sea && (r.a === c.cell || r.b === c.cell)), links, boost: boost(links), wait: Math.max(0, c.next - now), near,
    cell: c.cell, land: mine.filter((t) => !t.sea).length, landMax: caravans(c, now), sea: mine.filter((t) => t.sea).length, seaMax: ships(c, now),
    perSec, ports: s.cities.filter((q) => partner(sim, c, q) && ships(q, now)).length, routes,
  };
}
