import {
  ARMY, POLK, RANKS, SUPPLY, T, TERRAIN_COST, TICK, TIERS, TRAITS, TRICKS, TRICK_TIME, WAR,
  type PolkType, type Trait, type Trick,
} from '../config';
import { newHeap, pop, push } from './heap';
import { leadName } from './names';
import type { Rng } from './rng';
import { holdOf, type Nation, type NoteCode, type Post, type Sim } from './sim';

export interface Polk { t: PolkType; n: number; xp: number }
/** Sarkarda. s: hujum, mudofaa, yurish, qamal mahorati (1..10) */
export interface Lead { name: string; s: number[]; traits: Trait[]; trick: Trick; lvl: number; xp: number; use: number[]; face: number }
export interface Army {
  id: number; owner: number; cell: number; polks: Polk[]; lead: Lead;
  order: 'hold' | 'march' | 'home';
  path: number[];
  pos: number;
  /** hozir kimning yerini olyapti: 0 = egasiz yer, -1 = jang yo'q */
  foe: number;
  /** atrofi tozalanmaguncha oldinga yurmaydi */
  stuck: boolean;
  work: number;
  fought: number;
  since: number;
  /** maxsus buyruq: tayyor bo'ladigan va tugaydigan vaqti */
  trickAt: number;
  trickTill: number;
  /** qirg'oqqa endigina tushgan: shu vaqtgacha kuchsizroq */
  wet: number;
  killed: number;
  lost: number;
}
/** O'rab olingan bo'lak: ta'minoti uzilgan, vaqti tugasa taslim bo'ladi */
export interface Ring { owner: number; by: number; cell: number; cells: number; since: number }

const CUT = 255, FREE = 254, SHIP = 200;

// ---------- Hisob ----------

export const men = (a: Army): number => a.polks.reduce((n, p) => n + p.n, 0);
export const rankOf = (xp: number): number => RANKS.reduce((r, x, i) => (xp >= x ? i : r), 0);
export const polkSize = (n: Nation): number => Math.min(ARMY.maxSize, Math.max(ARMY.minSize, Math.round((n.pop * ARMY.share) / 20) * 20));
export const polkPrice = (n: Nation, t: PolkType): number => Math.round((POLK[t].price * (0.5 + polkSize(n) / 800)) / 10) * 10;
export const leadPrice = (l: Lead): number => 60 + 20 * l.s.reduce((a, b) => a + b, 0);
export const armiesOf = (sim: Sim, id: number): Army[] => sim.s.armies.filter((a) => a.owner === id);
/** Unvon oshgan sari ko'proq sarkarda yollash mumkin */
export const armyCap = (sim: Sim, n: Nation): number => 1 + TIERS.reduce((t, x, i) => (n.cells / sim.world.land >= x ? i : t), 0);
export const polkCap = (sim: Sim, n: Nation): number => ARMY.baseCap + ARMY.perCity * sim.s.cities.reduce((k, c) => k + (c.owner === n.id && !c.ruin ? 1 : 0), 0);
export const polksOf = (sim: Sim, id: number): number => armiesOf(sim, id).reduce((k, a) => k + a.polks.length, 0);
export const upkeepOf = (n: Nation, list: Army[]): number => list.reduce((g, a) => g + a.polks.reduce((q, p) => q + polkPrice(n, p.t) * ARMY.upkeep, 0), 0);
const fullOf = (n: Nation, a: Army): number => a.polks.length * polkSize(n);
const has = (a: Army, t: Trait): boolean => a.lead.traits.includes(t);
const trickOn = (sim: Sim, a: Army, t: Trick): boolean => a.lead.trick === t && sim.time < a.trickTill;

/** Polk turi raqib armiyasi tarkibiga qarshi qanchalik qulay */
function edge(t: PolkType, foe: Army): number {
  let all = 0, up = 0, down = 0;
  for (const p of foe.polks) {
    all += p.n;
    if (POLK[t].beats.includes(p.t)) up += p.n;
    if (POLK[p.t].beats.includes(t)) down += p.n;
  }
  return all ? 1 + (0.45 * up - 0.3 * down) / all : 1;
}

/** Armiyaning kuchi, oddiy askar hisobida: tur × tajriba × yer × sarkarda × ta'minot */
export function power(sim: Sim, a: Army, mode: 'att' | 'def', cell: number, foe: Army | null = null): number {
  const land = sim.terrain[cell], wild = land === T.FOREST || land === T.MOUNTAIN || land === T.SNOW, open = land === T.GRASS || land === T.STEPPE || land === T.DESERT;
  const wolf = has(a, 'wolf') && wild, wall = mode === 'def' && sim.fortAt(cell) > 0;
  let sum = 0;
  for (const p of a.polks) {
    const d = POLK[p.t];
    let q = d[mode] * (1 + 0.12 * rankOf(p.xp));
    if (d.good.includes(land)) q *= 1.3; else if (d.bad.includes(land) && !wolf) q *= 0.7;
    if (wall && p.t === 'bow') q *= 1.4;
    if (foe) q *= edge(p.t, foe);
    sum += p.n * q;
  }
  let k = (1 + 0.06 * a.lead.s[mode === 'att' ? 0 : 1]) * fedOf(sim, a);
  if (wolf) k *= 1.2;
  if (has(a, 'steppe') && open) k *= 1.15;
  if (has(a, 'bold')) k *= mode === 'att' ? 1.15 : 0.95;
  if (sim.time < a.wet) k *= 0.7;
  if (mode === 'def') {
    if (a.order === 'hold') k *= ARMY.dug; else if (a.order === 'home') k *= 0.6;
    if (trickOn(sim, a, 'shield')) k *= 1.8;
  }
  return sum * k;
}
export function fedOf(sim: Sim, a: Army): number {
  const f = sim.terrain[a.cell] ? sim.fed(a.cell) : 0.9;
  return has(a, 'supply') ? 1 - (1 - f) * 0.4 : f;
}
export const armySpeed = (sim: Sim, a: Army): number =>
  ARMY.speed * Math.min(1.8, ...a.polks.map((p) => POLK[p.t].speed)) * (1 + 0.05 * a.lead.s[2]) * (trickOn(sim, a, 'forced') ? 2.4 : 1);
export const siegePower = (a: Army, walls: boolean): number =>
  a.polks.reduce((q, p) => q + p.n * (p.t === 'siege' ? POLK.siege.siege : POLK[p.t].siege * (walls ? 0.35 : 1)), 0) * ARMY.siege * (1 + 0.06 * a.lead.s[3]) * (has(a, 'breaker') ? 1.4 : 1);

/** Yo'qotish polklarga teng taqsimlanadi. Aslida nechta askar halok bo'lganini qaytaradi. */
export function hurt(sim: Sim, a: Army, n: number, by: number): number {
  const all = men(a), n0 = sim.s.nations[a.owner];
  if (all <= 0) return 0;
  if (has(a, 'careful')) n *= 0.8;
  if (has(a, 'bold')) n *= 1.1;
  if (trickOn(sim, a, 'feint')) n *= 0.6;
  n = Math.min(all, n);
  for (const p of a.polks) p.n -= (n * p.n) / all;
  a.lost += n;
  n0.pop = Math.max(50, n0.pop - n);
  if (by > 0) sim.tally(a.owner, by, n);
  return n;
}
/** Jang tajribasi: polk va sarkarda o'ldirilgan dushman hisobiga o'sadi */
export function learn(sim: Sim, a: Army, kills: number, skill: number): void {
  const all = Math.max(100, men(a)), k = (kills / all) * (has(a, 'teacher') ? 1.6 : 1), L = a.lead;
  for (const p of a.polks) p.xp = Math.min(150, p.xp + k * 26);
  a.killed += kills;
  L.xp += k * 24;
  L.use[skill] += k;
  const need = 25 + 20 * L.lvl;
  if (L.xp < need || L.lvl >= 12) return;
  L.xp -= need;
  L.lvl++;
  // Eng ko'p ishlatilgan mahorat oshadi
  let best = 0;
  for (let i = 1; i < 4; i++) if (L.s[i] < 10 && (L.s[best] >= 10 || L.use[i] > L.use[best])) best = i;
  L.s[best] = Math.min(10, L.s[best] + 1);
  L.use = [0, 0, 0, 0];
  if (sim.s.nations[a.owner].human) sim.events.push({ k: 'army', what: 'level', name: L.name, cell: a.cell, n: best });
}

// ---------- Tuzish ----------

export function newLead(rng: Rng): Lead {
  const s = [1, 1, 1, 1];
  for (let i = 0, n = 3 + rng.int(6); i < n; i++) s[rng.int(4)]++;
  const traits: Trait[] = [rng.pick(TRAITS)];
  if (rng.next() < 0.35) { const t = rng.pick(TRAITS); if (!traits.includes(t)) traits.push(t); }
  return { name: leadName(rng), s: s.map((x) => Math.min(6, x)), traits, trick: rng.pick(TRICKS), lvl: 1, xp: 0, use: [0, 0, 0, 0], face: rng.int(1000) };
}

/** Yangi armiya poytaxtda yoki berilgan shaharda tuziladi */
export function raise(sim: Sim, n: Nation, lead: Lead, at = -1): NoteCode | null {
  const s = sim.s;
  if (armiesOf(sim, n.id).length >= armyCap(sim, n)) return 'armyMax';
  const mine = s.cities.filter((c) => c.owner === n.id && !c.ruin);
  const home = mine.find((c) => c.cell === at) ?? mine.find((c) => c.capital) ?? mine[0];
  if (!home) return 'armyCity';
  if (n.gold < leadPrice(lead)) return 'poor';
  n.gold -= leadPrice(lead);
  s.armies.push({
    id: s.nextId++, owner: n.id, cell: home.cell, polks: [], lead, order: 'hold', path: [], pos: 0, foe: -1, stuck: false, work: 0,
    fought: -99, since: sim.time, trickAt: 0, trickTill: 0, wet: 0, killed: 0, lost: 0,
  });
  if (n.human) sim.events.push({ k: 'army', what: 'raised', name: lead.name, cell: home.cell, n: 0 });
  return null;
}

/** Polk nega tuzilmaydi (null = tuziladi) */
export function polkBlock(sim: Sim, n: Nation, a: Army, t: PolkType): NoteCode | null {
  if (a.polks.length >= ARMY.polks) return 'polkFull';
  if (polksOf(sim, n.id) >= polkCap(sim, n)) return 'polkMax';
  if (t === 'guard' && a.polks.some((p) => p.t === 'guard')) return 'guardMax';
  if (sim.time - a.fought < 4 || sim.supply[a.cell] > ARMY.nearCity) return 'armyCity';
  if (n.ready < polkSize(n) * ARMY.fresh) return 'noTroops';
  return n.gold < polkPrice(n, t) ? 'poor' : null;
}
export function enlist(sim: Sim, n: Nation, a: Army, t: PolkType): NoteCode | null {
  const why = polkBlock(sim, n, a, t);
  if (why) return why;
  n.gold -= polkPrice(n, t);
  const k = Math.floor(polkSize(n) * ARMY.fresh);
  n.ready -= k;
  a.polks.push({ t, n: k, xp: 0 });
  return null;
}
export function dismiss(sim: Sim, a: Army, i: number): void {
  const p = a.polks[i];
  if (!p) return;
  sim.s.nations[a.owner].ready += p.n;
  a.polks.splice(i, 1);
}
export function disband(sim: Sim, a: Army): void {
  sim.s.nations[a.owner].ready += men(a);
  sim.s.armies = sim.s.armies.filter((q) => q !== a);
}

// ---------- Yo'l ----------

const friend = (sim: Sim, a: number, b: number): boolean => a === b || (b > 0 && (sim.s.nations[a].lord === b || sim.s.nations[b].lord === a));
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]] as const;
const grids = new WeakMap<Sim, { g: Float32Array; from: Int32Array }>();

/** A*: o'z yeri arzon, dushman yeri qimmat, begona tinch yerdan o'tilmaydi. ship: dengizdan ham, safe: faqat o'z yeridan */
function route(sim: Sim, a: Army, to: number, most: number, ship = false, safe = false): number[] | null {
  const { w, h, terrain } = sim, s = sim.s, o = s.owner, me = a.owner, goal = o[to];
  let q = grids.get(sim);
  if (!q) grids.set(sim, (q = { g: new Float32Array(w * h), from: new Int32Array(w * h) }));
  const { g, from } = q, tx = to % w, ty = (to / w) | 0;
  g.fill(1e9);
  const pass = new Float32Array(s.nations.length).fill(0);
  for (const n of s.nations) pass[n.id] = friend(sim, me, n.id) ? 1 : !safe && (n.id === goal || (n.alive && sim.warOf(me, n.id))) ? 1.8 : 0;
  pass[0] = safe ? 0 : 1.5;
  const H = (c: number) => { const dx = Math.abs((c % w) - tx), dy = Math.abs(((c / w) | 0) - ty); return (Math.max(dx, dy) + 0.42 * Math.min(dx, dy)) * (ship ? 0.5 : 1); };
  const heap = newHeap();
  g[a.cell] = 0;
  from[a.cell] = -1;
  push(heap, H(a.cell), a.cell);
  for (let k = 0; heap.v.length && k < most; k++) {
    const c = pop(heap);
    if (c === to) {
      const path = [];
      for (let i = c; i >= 0; i = from[i]) path.push(i);
      return path.reverse();
    }
    const x = c % w, y = (c / w) | 0, wet = !terrain[c];
    for (const [dx, dy, d] of DIRS) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const m = Y * w + X;
      let cost: number;
      if (!terrain[m]) {
        if (!ship || !sim.world.sea[m] || (!wet && !friend(sim, me, o[c]))) continue;
        cost = 0.6 * d + (wet ? 0 : 12);
      } else {
        const p = pass[o[m]];
        if (!p) continue;
        cost = d * p * Math.sqrt(TERRAIN_COST[terrain[m]]) + (wet ? 12 : 0);
      }
      const n = Math.fround(g[c] + cost); // g da ham shu aniqlikda turadi, aks holda bir katak qayta-qayta ochiladi
      if (n >= g[m]) continue;
      g[m] = n;
      from[m] = c;
      push(heap, n + H(m), m);
    }
  }
  return null;
}

/** Bitta buyruq: o'z yeri bo'lsa boradi, dushmanniki bo'lsa bosib boradi */
export function march(sim: Sim, a: Army, cell: number, far = true): NoteCode | null {
  const s = sim.s, to = s.owner[cell], n = s.nations[a.owner];
  if (!sim.terrain[cell]) return 'sea';
  const own = friend(sim, a.owner, to);
  if (!own) {
    if (!a.polks.length) return 'armyEmpty';
    if (to && sim.pactOf(a.owner, to)) return 'pact';
    if (n.lord && to && !s.nations[to].minor && !sim.warOf(a.owner, to)) return 'pact';
  }
  if (!sim.terrain[a.cell]) return 'armyBusy';
  const path = route(sim, a, cell, far ? 4e5 : 5e4) ?? (far ? route(sim, a, cell, 9e5, true) : null);
  if (!path) return 'armyWay';
  if (!own && to) sim.declare(a.owner, to);
  Object.assign(a, { order: 'march', path, pos: 0, foe: -1, stuck: false, work: 0 });
  return null;
}
export function halt(sim: Sim, a: Army): void {
  if (!sim.terrain[a.cell]) return;
  Object.assign(a, { order: 'hold', path: [], pos: 0, foe: -1, stuck: false, since: sim.time });
}
/** Eng yaqin shaharga chekinadi va u yerda to'ladi. Yo'l to'silgan bo'lsa, joyida qoladi (false). */
export function retreat(sim: Sim, a: Army): boolean {
  const wet = !sim.terrain[a.cell];
  const list = sim.s.cities.filter((c) => c.owner === a.owner && !c.ruin)
    .sort((p, q) => sim.gap(p.cell, a.cell) - sim.gap(q.cell, a.cell)).slice(0, 3);
  for (const c of list) {
    if (c.cell === a.cell) { halt(sim, a); return true; }
    const path = route(sim, a, c.cell, 8e4, wet, true);
    if (!path) continue;
    Object.assign(a, { order: 'home', path, pos: 0, foe: -1, stuck: false, work: 0 });
    return true;
  }
  if (wet) lose(sim, a, 0); else halt(sim, a);
  return false;
}
/** Sulh yoki to'siq: quruqlikda to'xtaydi, dengizda bo'lsa, uyga buriladi */
export function stop(sim: Sim, a: Army): void {
  if (sim.terrain[a.cell]) halt(sim, a); else retreat(sim, a);
}

export function useTrick(sim: Sim, a: Army): NoteCode | null {
  if (sim.time < a.trickAt || !a.polks.length) return 'armyBusy';
  if (a.lead.trick === 'sap') {
    const c = sim.s.cities.find((q) => !q.ruin && q.hold > 0 && sim.warOf(a.owner, q.owner) && sim.gap(q.cell, a.cell) < ARMY.reach + 4);
    if (!c) return 'noSiege';
    c.hold = Math.max(0, c.hold - holdOf(c, sim.time) * (0.35 + 0.03 * a.lead.s[3]));
    c.hit = sim.time;
  }
  a.trickTill = sim.time + TRICK_TIME[a.lead.trick];
  a.trickAt = sim.time + ARMY.cooldown;
  return null;
}

// ---------- Himoya ----------

export interface Cover { eff: number; post: Post | null; posts: number; army: Army | null; armyEff: number }

/** Dushman zarbasi: shu yerdagi armiyaga tushgan qismi */
export function strike(sim: Sim, a: Army, eff: number, hit: number, by: number): number {
  const q = Math.max(1, eff / Math.max(1, men(a)));
  a.fought = sim.time;
  const n = hurt(sim, a, hit / Math.sqrt(q), by);
  learn(sim, a, n * 0.8, 1);
  return n;
}

// ---------- Bir qadam ----------

export function stepArmies(sim: Sim): void {
  for (const a of sim.s.armies.slice()) if (sim.s.armies.includes(a)) step(sim, a);
}

function step(sim: Sim, a: Army): void {
  const { s } = sim, o = s.owner, wet = !sim.terrain[a.cell];
  if (!wet && !friend(sim, a.owner, o[a.cell]) && !rally(sim, a)) return;
  if ((s.tick + a.id) % 10 === 0 && !live(sim, a)) return;
  if (a.order === 'hold') return;
  const i = Math.floor(a.pos);
  if (i >= a.path.length - 1) {
    if (a.order === 'march' && s.nations[a.owner].human) sim.events.push({ k: 'army', what: 'arrived', name: a.lead.name, cell: a.cell, n: 0 });
    return halt(sim, a);
  }
  const next = a.path[i + 1], e = o[next], sea = !sim.terrain[next];
  if (!sea && !friend(sim, a.owner, e)) {
    if (a.order === 'home') { retreat(sim, a); return; }
    // Begona tinch davlat yo'lda: urush bo'lmasa, to'xtaydi
    if (e && !sim.warOf(a.owner, e)) {
      if (s.nations[e].minor && !sim.pactOf(a.owner, e)) sim.declare(a.owner, e);
      else { if (s.nations[a.owner].human) sim.events.push({ k: 'army', what: 'stop', name: a.lead.name, cell: a.cell, n: e }); return stop(sim, a); }
    }
    if (wet) { land(sim, a, next, e); return; }
    if ((s.tick + a.id) % 3 === 0) assault(sim, a, e);
    return;
  }
  if (a.foe >= 0 && !wet && !sea && a.order === 'march' && (s.tick + a.id) % 3 === 0) {
    assault(sim, a, a.foe);
    if (a.order !== 'march' || !s.armies.includes(a)) return;
  }
  if (a.stuck && !wet) return;
  const v = sea || wet ? WAR.boatSpeed : armySpeed(sim, a) / Math.sqrt(TERRAIN_COST[sim.terrain[next]]);
  a.pos = Math.min(a.path.length - 1, a.pos + v * TICK);
  a.cell = a.path[Math.floor(a.pos)];
  a.lead.use[2] += 0.0003;
}

/** Kemadan tushish: birinchi katak kuch bilan olinadi */
function land(sim: Sim, a: Army, c: number, e: number): void {
  if (e) {
    const B = sim.s.nations[e], cost = 2 + WAR.attrition * (B.ready / 40);
    hurt(sim, a, cost, e);
    if (men(a) < 20) return lose(sim, a, e);
  }
  a.wet = sim.time + 30;
  sim.seize(a.owner, e, c);
  a.pos = Math.floor(a.pos) + 1;
  a.cell = c;
  a.foe = e;
  if (e === sim.s.player) sim.events.push({ k: 'beach', by: a.owner, cell: c });
}

/** Armiya oldidagi dushman kataklarini bosib oladi */
function assault(sim: Sim, a: Army, e: number): void {
  const { s, w, h, terrain } = sim, o = s.owner, now = sim.time, R = ARMY.reach, me = a.owner, dt = 3 * TICK;
  const cx = a.cell % w, cy = (a.cell / w) | 0, all = men(a), clear = Math.min(8, 4 + Math.sqrt(all) / 18);
  const aim = a.path[Math.min(a.path.length - 1, Math.floor(a.pos) + 4)], ax = aim % w, ay = (aim / w) | 0;
  const F: number[] = [], D: number[] = [];
  let near = 0;
  for (let y = Math.max(0, cy - R); y <= Math.min(h - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(w - 1, cx + R); x++) {
    const d = (x - cx) ** 2 + (y - cy) ** 2, c = y * w + x;
    if (d > R * R || o[c] !== e || !terrain[c]) continue;
    if (d <= clear * clear) near++;
    if ((x > 0 && o[c - 1] === me) || (x < w - 1 && o[c + 1] === me) || (y > 0 && o[c - w] === me) || (y < h - 1 && o[c + w] === me)) {
      F.push(c);
      D.push(((x - ax) ** 2 + (y - ay) ** 2 + 2) * sim.rng.range(0.7, 1.3));
    }
  }
  a.stuck = near > 0 && F.length > 0;
  a.foe = F.length ? e : -1;
  if (!F.length) return;
  if (e) a.fought = now;
  const B = s.nations[e], A = s.nations[me], order = F.map((_, i) => i).sort((p, q) => D[p] - D[q]);
  const rival: Army | null = e ? sim.cover(aim, e)?.army ?? null : null, night = trickOn(sim, a, 'night'), feint = trickOn(sim, a, 'feint');
  const eff = power(sim, a, 'att', aim, rival), q = Math.max(0.3, eff / Math.max(1, all)), m = eff / ARMY.width;
  let levy = 0;
  if (e) {
    let fronts = F.length;
    for (const k of s.attacks) if (k.to === e && !k.home) fronts += k.front.k.length;
    levy = (sim.levy(e, me) + B.pop * WAR.militia) / Math.max(ARMY.spread, fronts);
  }
  a.work = Math.min(F.length, a.work + dt * F.length);
  let sieged = false, kills = 0;
  for (const i of order) {
    const c = F[i];
    if (o[c] !== e) continue;
    const terr = night ? 1 : terrain[c] === T.RIVER && a.polks.some((p) => p.t === 'siege') ? 1.1 : TERRAIN_COST[terrain[c]];
    const city = e ? sim.coreAt(c) : undefined;
    if (city && city.owner === e && city.hold > 0) {
      if (sieged) continue;
      sieged = true;
      const blow = siegePower(a, city.b.walls !== undefined && city.b.walls <= now) * dt;
      city.hold -= blow;
      city.hit = now;
      hurt(sim, a, blow * 0.12, e);
      a.lead.use[3] += 0.02;
      learn(sim, a, blow * 0.25, 3);
      continue;
    }
    const cov: Cover | null = e ? sim.cover(c, e) : null, dg: number = cov ? cov.eff / ARMY.coverWidth : 0, d = levy * (e ? sim.fed(c) : 0) + dg;
    const pressure = e ? Math.min(4, Math.max(0.35, d / Math.max(0.1, m))) * (night ? 0.5 : 1) : 0.5;
    const t = (e ? ARMY.delay : WAR.emptyDelay) * pressure * terr;
    if (a.work < t) break;
    a.work -= t;
    if (e) {
      const f = sim.fortAt(c), wall = night ? 1 : f === 2 ? 2.2 : f === 1 ? 1.4 : 1;
      const cost = 0.4 * terr + WAR.attrition * terr * wall * Math.pow(d, 0.75) * Math.pow(m, 0.25);
      hurt(sim, a, (cost / q) * ARMY.loss, e);
      const hit = (WAR.attrition * Math.sqrt(m * d) + 0.3) * (feint ? 1.8 : 1) * 0.8;
      kills += sim.smite(e, me, hit, cov, d);
    } else hurt(sim, a, (WAR.emptyCost * terr * 0.6) / q, 0);
    sim.seize(me, e, c);
    if (e && !B.alive) break;
    if (men(a) < 1) break;
  }
  if (kills) learn(sim, a, kills, 0);
  if (men(a) < 20) return lose(sim, a, e);
  if (e && men(a) < fullOf(A, a) * ARMY.weary) {
    const away = retreat(sim, a);
    if (A.human) sim.events.push({ k: 'army', what: away ? 'weary' : 'trapped', name: a.lead.name, cell: a.cell, n: 0 });
  }
}

/** Har soniyada: to'ldirish, maosh, qurshovdagi yo'qotish. false = armiya tugadi */
function live(sim: Sim, a: Army): boolean {
  const n = sim.s.nations[a.owner], now = sim.time, size = polkSize(n), v = sim.terrain[a.cell] ? sim.supply[a.cell] : 0;
  if (v === CUT) {
    hurt(sim, a, men(a) * SUPPLY.wither * (has(a, 'supply') ? 0.4 : 1), 0);
    if (a.polks.length && men(a) < 20) { lose(sim, a, 0); return false; }
    return true;
  }
  if (n.gold <= 0 && n.income < 0) for (const p of a.polks) { const k = p.n * 0.004; p.n -= k; n.ready += k; }
  if (now - a.fought < 5 || !sim.terrain[a.cell] || n.gold <= 0) return true;
  const rate = size * ARMY.refill * fedOf(sim, a) * (has(a, 'loved') ? 1.6 : 1);
  for (const p of a.polks) {
    const k = Math.min(size - p.n, rate, n.ready - 20);
    if (k <= 0) continue;
    // Yangi askar polkning o'rtacha tajribasini pasaytiradi
    p.xp *= p.n / (p.n + k * 0.7);
    p.n += k;
    n.ready -= k;
  }
  return true;
}

/** Turgan yeri qo'ldan ketsa, eng yaqin o'z yeriga chekinadi. Joy topilmasa, asir tushadi. */
function rally(sim: Sim, a: Army): boolean {
  const { w, h } = sim, o = sim.s.owner, cx = a.cell % w, cy = (a.cell / w) | 0, by = o[a.cell];
  let best = -1, bd = 1e9;
  for (let r = 3; r <= 27 && best < 0; r += 3) for (let k = 0; k < 24; k++) {
    const x = Math.round(cx + Math.cos((k * Math.PI) / 12) * r), y = Math.round(cy + Math.sin((k * Math.PI) / 12) * r);
    if (x < 0 || y < 0 || x >= w || y >= h || o[y * w + x] !== a.owner) continue;
    let v = r;
    for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || o[Y * w + X] !== a.owner) v += 5; }
    if (v < bd) { bd = v; best = y * w + x; }
  }
  if (best < 0) { lose(sim, a, by); return false; }
  hurt(sim, a, men(a) * 0.06, by);
  a.cell = best;
  if (a.order === 'hold') { a.since = sim.time; return true; }
  // Yo'l yangi joydan qayta topiladi
  const to = a.path[a.path.length - 1];
  if (a.order === 'home') retreat(sim, a);
  else if (march(sim, a, to, false)) halt(sim, a);
  return true;
}

export function lose(sim: Sim, a: Army, by: number): void {
  const n = sim.s.nations[a.owner], left = men(a);
  n.pop = Math.max(50, n.pop - left);
  sim.s.armies = sim.s.armies.filter((q) => q !== a);
  if (n.human || by === sim.s.player) sim.events.push({ k: 'army', what: n.human ? 'lost' : 'beaten', name: a.lead.name, cell: a.cell, n: by });
}

// ---------- Ta'minot va qurshov ----------

/** Ta'minot darajasi: shahargacha masofaga bog'liq */
export function fedAt(v: number): number {
  if (v === FREE) return 1;
  if (v === CUT) return SUPPLY.cut;
  if (v === SHIP) return SUPPLY.sea;
  return v <= SUPPLY.full ? 1 : Math.max(SUPPLY.floor, 1 - ((v - SUPPLY.full) / (SUPPLY.low - SUPPLY.full)) * (1 - SUPPLY.floor));
}

let queue = new Int32Array(0);
/** Har davlatning shaharlaridan o'z yeri bo'ylab yoyiladi. Yetib bormagan bo'laklar uzilgan hisoblanadi. */
export function flow(sim: Sim, rings: boolean): void {
  const { w, h, terrain, supply } = sim, s = sim.s, o = s.owner, N = w * h, sea = sim.world.sea;
  if (queue.length < N) queue = new Int32Array(N);
  const fed = new Uint8Array(256);
  supply.fill(CUT);
  let tail = 0;
  for (const c of s.cities) if (!c.ruin && supply[c.cell] === CUT) { fed[c.owner] = 1; supply[c.cell] = 0; queue[tail++] = c.cell; }
  for (let k = 0; k < tail; k++) {
    const c = queue[k], id = o[c], v = Math.min(SHIP - 1, supply[c] + 1), x = c % w;
    if (x > 0 && supply[c - 1] === CUT && o[c - 1] === id) { supply[c - 1] = v; queue[tail++] = c - 1; }
    if (x < w - 1 && supply[c + 1] === CUT && o[c + 1] === id) { supply[c + 1] = v; queue[tail++] = c + 1; }
    if (c >= w && supply[c - w] === CUT && o[c - w] === id) { supply[c - w] = v; queue[tail++] = c - w; }
    if (c < N - w && supply[c + w] === CUT && o[c + w] === id) { supply[c + w] = v; queue[tail++] = c + w; }
  }
  const old = s.rings, next: Ring[] = [];
  for (let i = 0; i < N; i++) {
    if (supply[i] !== CUT) continue;
    const id = o[i];
    if (!id || !fed[id]) { supply[i] = FREE; continue; }
    // Uzilgan bo'lak: chegaradosh dushmanlar va qirg'oq sanaladi
    const start = tail, touch = new Map<number, number>();
    let shore = 0, end = tail;
    queue[end++] = i;
    supply[i] = SHIP + 1;
    for (let k = start; k < end; k++) {
      const c = queue[k], x = c % w;
      for (let d = 0; d < 4; d++) {
        if ((d === 0 && x === 0) || (d === 1 && x === w - 1)) continue;
        const m = d === 0 ? c - 1 : d === 1 ? c + 1 : d === 2 ? c - w : c + w;
        if (m < 0 || m >= N) continue;
        if (o[m] === id && supply[m] === CUT) { supply[m] = SHIP + 1; queue[end++] = m; }
        else if (sea[m]) shore++;
        else if (terrain[m] && o[m] !== id && o[m]) touch.set(o[m], (touch.get(o[m]) ?? 0) + 1);
        if (end >= N) break;
      }
    }
    const cells = queue.slice(start, end), level = shore > 6 ? SHIP : CUT;
    let by = 0, most = 0;
    for (const [q, n] of touch) if (n > most && sim.warOf(q, id)) { most = n; by = q; }
    for (const c of cells) supply[c] = level === CUT ? SHIP + 2 : level;
    if (level !== CUT || !by || cells.length < SUPPLY.ringMin || !rings) continue;
    const inside = new Set<number>(cells), prev = old.find((r) => r.owner === id && inside.has(r.cell));
    const r: Ring = prev ? { ...prev, by, cells: cells.length } : { owner: id, by, cell: middle(cells, w), cells: cells.length, since: sim.time };
    if (!inside.has(r.cell)) r.cell = cells[0];
    if (sim.time - r.since < SUPPLY.ring) {
      next.push(r);
      if (!prev && (id === s.player || by === s.player) && cells.length > 60) sim.events.push({ k: 'ring', owner: id, by, cell: r.cell });
      continue;
    }
    yieldTo(sim, cells, id, by);
  }
  for (let i = 0; i < N; i++) if (supply[i] > SHIP && supply[i] < FREE) supply[i] = CUT;
  if (rings) s.rings = next;
}

function middle(cells: Int32Array, w: number): number {
  let sx = 0, sy = 0, best = cells[0], bd = 1e12;
  for (const c of cells) { sx += c % w; sy += (c / w) | 0; }
  sx /= cells.length;
  sy /= cells.length;
  for (const c of cells) { const d = ((c % w) - sx) ** 2 + (((c / w) | 0) - sy) ** 2; if (d < bd) { bd = d; best = c; } }
  return best;
}

/** Qurshov tugadi: bo'lak va undagi qo'shin taslim bo'ladi */
function yieldTo(sim: Sim, cells: Int32Array, from: number, by: number): void {
  const s = sim.s, B = s.nations[from], part = cells.length / Math.max(1, B.cells), inside = new Set<number>(cells);
  let caught = B.ready * part;
  B.ready -= caught;
  B.pop = Math.max(50, B.pop - caught);
  for (const a of s.armies.slice()) if (a.owner === from && inside.has(a.cell)) { caught += men(a); lose(sim, a, by); }
  for (const p of s.posts) if (p.owner === from && inside.has(p.cell)) { caught += p.troops; B.pop = Math.max(50, B.pop - p.troops); p.troops = 0; }
  sim.tally(from, by, caught);
  for (const c of cells) { if (!B.alive) break; if (s.owner[c] === from) sim.seize(by, from, c); }
  if (from === s.player || by === s.player) sim.events.push({ k: 'ringEnd', owner: from, by, cell: cells[0], men: Math.round(caught), cells: cells.length });
}
