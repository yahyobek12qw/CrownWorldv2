import { MARCH, PAY, SHIP, SUPPLY, TICK, WAR } from '../config';
import type { Attack, Nation, NoteCode, Sim } from './sim';
import { has } from './sim';

/** Shahardan frontga (back: frontdan uyga) ketayotgan qo'shin */
export interface March {
  id: number; from: number; to: number; troops: number;
  /** bosilgan nuqta va strelka boshi (-1 = strelkasiz) */
  cell: number; tail: number;
  path: number[]; pos: number;
  /** buyruq berilgan vaqt */
  since: number;
  back: boolean;
}

// ---------- Yo'l qidirish ----------

/** Yerga qarab bir katak yo'l narxi. Tekis yer 2, karvon yo'li 1 */
const COST = [0, 2, 3, 2, 3, 4, 5, 5, 5], ROAD = 1, SPAN = 6;
/** Bir marta ajratiladi: har qidiruvda yangi massiv ochilmaydi. mark: qidiruv raqami * 65536 + masofa */
interface Grid { mark: Int32Array; dir: Uint8Array; paved: Uint8Array; roads: number; round: number }
const grids = new WeakMap<Sim, Grid>();

function gridOf(sim: Sim): Grid {
  let g = grids.get(sim);
  const n = sim.w * sim.h, roads = sim.s.roads;
  if (!g) grids.set(sim, (g = { mark: new Int32Array(n), dir: new Uint8Array(n), paved: new Uint8Array(n), roads: 0, round: 0 }));
  if (g.roads > roads.length) { g.paved.fill(0); g.roads = 0; }
  for (; g.roads < roads.length; g.roads++) if (!roads[g.roads].sea) for (const c of roads[g.roads].path) g.paved[c] = 1;
  if (++g.round > 32000) { g.round = 1; g.mark.fill(0); }
  return g;
}
const price = (sim: Sim, g: Grid, c: number): number => (g.paved[c] ? ROAD : COST[sim.terrain[c]]);

/** path: shahardan start gacha, null = quruqlikda shahar bilan aloqa yo'q. coast: ajralib qolgan yer dengizga chiqadimi, seen: o'sha yerning kataklari */
interface Way { path: number[] | null; cost: number; coast: boolean; seen: number[] }

/** start katagidan eng yaqin o'z shahrimizgacha: o'z yerimiz va tobe yoki hukmdor davlat yeri orqali */
export function wayHome(sim: Sim, id: number, start: number): Way {
  const { w, h, terrain } = sim, o = sim.s.owner, sea = sim.world.sea, N = sim.s.nations, g = gridOf(sim), { mark, dir } = g, base = g.round * 65536;
  const camp = N[id].lord || id, pass = new Uint8Array(256);
  for (const n of N) if (n.id && (n.id === id || (n.lord || n.id) === camp)) pass[n.id] = 1;
  const queue: number[][] = Array.from({ length: SPAN }, () => []);
  queue[0].push(start);
  mark[start] = base + 1;
  let coast = false;
  const seen: number[] = [];
  for (let d = 0, idle = 0; idle < SPAN && d < 60000; d++) {
    const q = queue[d % SPAN];
    if (!q.length) { idle++; continue; }
    idle = 0;
    // Bir xil masofadagi kataklar shu yerning o'zida qo'shilmaydi: narx doim 1 dan katta
    queue[d % SPAN] = [];
    for (const c of q) {
      if (mark[c] !== base + 1 + d) continue;
      if (sim.baseAt(c, id)) {
        const path = [c];
        for (let k = c; k !== start; ) { k += dir[k] === 0 ? 1 : dir[k] === 1 ? -1 : dir[k] === 2 ? w : -w; path.push(k); }
        return { path, cost: d, coast, seen };
      }
      if (seen.push(c) > MARCH.far) return { path: [start], cost: 400, coast, seen };
      const x = c % w;
      for (let k = 0; k < 4; k++) {
        if ((k === 0 && x === 0) || (k === 1 && x === w - 1)) continue;
        const m = k === 0 ? c - 1 : k === 1 ? c + 1 : k === 2 ? c - w : c + w;
        if (m < 0 || m >= w * h) continue;
        if (!terrain[m]) { if (sea[m]) coast = true; continue; }
        if (!pass[o[m]]) continue;
        const v = d + price(sim, g, m), was = mark[m] - base - 1;
        if (was >= 0 && was <= v) continue;
        mark[m] = base + 1 + v;
        dir[m] = k;
        queue[v % SPAN].push(m);
      }
    }
  }
  return { path: null, cost: 0, coast, seen };
}
/** Yo'l narxidan soniyaga */
const secs = (cost: number): number => cost / 2 / MARCH.speed;

/** Shahri qolmagan davlat askarni o'zi turgan yeridan yig'adi: unga yo'l ham, ta'minot ham kerak emas */
export function rootless(sim: Sim, n: Nation): boolean {
  return !sim.s.cities.some((c) => c.owner === n.id && !c.ruin) && (!n.minor || sim.s.owner[n.capital] !== n.id);
}

/** Nuqta yaqinidagi o'z katagimiz, -1 = yo'q */
function near(sim: Sim, id: number, cell: number, r: number): number {
  const { w, h } = sim, o = sim.s.owner, cx = cell % w, cy = (cell / w) | 0;
  if (o[cell] === id) return cell;
  let best = -1, least = Infinity;
  for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) {
    if (o[y * w + x] !== id) continue;
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < least) { least = d; best = y * w + x; }
  }
  return best;
}

/** Umumiy chegaraning shu nuqtaga eng yaqin joyi, o'z tomonimizda. lost: shaharlardan uzilgan kataklar hisobga kirmaydi */
function gate(sim: Sim, n: Nation, cell: number, to: number, most = Infinity, lost?: Set<number>): number {
  const { w, h, terrain } = sim, o = sim.s.owner, cx = cell % w, cy = (cell / w) | 0;
  let best = -1, least = most * most;
  for (let y = n.y0; y <= n.y1; y++) for (let x = n.x0, c = y * w + x; x <= n.x1; x++, c++) {
    if (o[c] !== n.id) continue;
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d >= least || lost?.has(c)) continue;
    if ((x > 0 && o[c - 1] === to && terrain[c - 1]) || (x < w - 1 && o[c + 1] === to && terrain[c + 1]) || (y > 0 && o[c - w] === to && terrain[c - w]) || (y < h - 1 && o[c + w] === to && terrain[c + w])) { least = d; best = c; }
  }
  return best;
}

// ---------- Yo'lga chiqish ----------

/** Qo'shin eng yaqin shahardan frontga yuradi. at: allaqachon frontda turgan qo'shin shu yerdan boshqa davlatga buriladi */
export function depart(sim: Sim, n: Nation, to: number, troops: number, cell: number, from: number, at: number): NoteCode | null {
  const strike = () => { n.ready -= troops; return sim.attack(n.id, to, troops, cell, from); };
  if (at >= 0) {
    const old = sim.s.attacks.some((a) => a.from === n.id && a.to === to && !a.home), a = strike();
    const far = Math.hypot(a.hx - (at % sim.w), a.hy - ((at / sim.w) | 0));
    if (!old && far > 8) a.wait = sim.time + far / MARCH.speed;
    return null;
  }
  // Egasiz yerga chegaradagi ko'chmanchilar kiradi, urushga esa qo'shin yig'ilib boradi
  if (!to || rootless(sim, n)) { strike(); return null; }
  let door = from >= 0 && sim.s.owner[from] === n.id ? from : gate(sim, n, cell, to);
  if (door < 0) { strike(); return null; }
  let way = wayHome(sim, n.id, door);
  // Eng yaqin chegara shaharlardan uzilgan yerda bo'lsa, qo'shin shu davlat bilan asosiy yerimizdagi chegaradan boradi
  if (!way.path) {
    const lost = new Set<number>();
    for (let k = 0; k < 4 && !way.path; k++) {
      for (const c of way.seen) lost.add(c);
      const next = gate(sim, n, cell, to, Infinity, lost);
      if (next < 0) break;
      door = next;
      way = wayHome(sim, n.id, door);
    }
  }
  const path = way.path?.slice(-MARCH.reach);
  if (!path) {
    // Hamma chegara ajralib qolgan yerda: faqat dengizdan yetib borsa bo'ladi
    if (n.human && !sim.sail(n, cell, troops)) return null;
    return 'cut';
  }
  if (secs(way.cost) < MARCH.least) { strike(); return null; }
  n.ready -= troops;
  sim.declare(n.id, to);
  sim.s.marches.push({ id: sim.s.nextId++, from: n.id, to, troops, cell, tail: from, path, pos: 0, since: sim.time, back: false });
  return null;
}

export function turnMarch(m: March): void {
  m.back = true;
  m.path = m.path.slice(0, Math.floor(m.pos) + 1).reverse();
  m.pos = 0;
}

/** Frontdagi qo'shin uyga qaytadi: endi u ham yo'l yuradi. O'ralib qolgan bo'lsa, qurshovdan chiqish vaqt oladi */
export function homeward(sim: Sim, a: Attack): void {
  a.home = sim.time + WAR.retreatTime;
  if (!sim.on('march') || !a.to) return;
  const n = sim.s.nations[a.from], cell = near(sim, a.from, Math.round(a.hy) * sim.w + Math.round(a.hx), 12);
  if (cell < 0 || rootless(sim, n)) return;
  const way = wayHome(sim, a.from, cell);
  if (!way.path) { if (!way.coast) a.home = sim.time + SUPPLY.escape; return; }
  a.home = Math.max(sim.time, TICK);
  walkBack(sim, a, way);
}
function walkBack(sim: Sim, a: Attack, way: Way): void {
  if (a.troops >= 1) sim.s.marches.push({ id: a.id, from: a.from, to: a.to, troops: a.troops, cell: -1, tail: -1, path: way.path!.slice(-MARCH.reach).reverse(), pos: 0, since: sim.time, back: true });
  a.troops = 0;
}

/** Jang tugadi: qolgan askar uyga. true = yo'lga chiqdi, false = shu yerning o'zida umumiy lashkarga qo'shiladi */
export function walkHome(sim: Sim, a: Attack): boolean {
  if (!sim.on('march') || !a.to || a.troops < 1) return false;
  const n = sim.s.nations[a.from], cell = near(sim, a.from, Math.round(a.hy) * sim.w + Math.round(a.hx), 12);
  if (cell < 0 || rootless(sim, n)) return false;
  const way = wayHome(sim, a.from, cell);
  if (!way.path || secs(way.cost) < MARCH.least) return false;
  walkBack(sim, a, way);
  return true;
}

export function stepMarches(sim: Sim): void {
  const { s } = sim;
  if (!s.marches.length) return;
  const g = gridOf(sim), done = new Set<March>();
  for (const m of s.marches.slice()) {
    const n = s.nations[m.from];
    for (let go = MARCH.speed * TICK * 2; go > 0; ) {
      const at = Math.floor(m.pos), cost = price(sim, g, m.path[Math.min(at + 1, m.path.length - 1)]), left = (at + 1 - m.pos) * cost;
      if (left <= go) { m.pos = at + 1; go -= left; } else { m.pos += go / cost; go = 0; }
      const next = m.path[Math.floor(m.pos) + 1];
      // Yo'l tugadi yoki uni dushman kesib qo'ydi
      if (next === undefined || (!m.back && s.owner[next] !== m.from && !friend(sim, s.owner[next], m.from))) { if (arrive(sim, n, m)) done.add(m); break; }
    }
  }
  if (done.size) s.marches = s.marches.filter((m) => !done.has(m));
}
const friend = (sim: Sim, a: number, b: number): boolean => { const N = sim.s.nations; return a > 0 && (N[a].lord || a) === (N[b].lord || b); };

/** Yetib keldi. false = jang qiladigan joy qolmagan, orqaga yurdi */
function arrive(sim: Sim, n: Nation, m: March): boolean {
  if (m.back) { n.ready += m.troops; return true; }
  const { s } = sim, here = m.path[Math.min(Math.floor(m.pos), m.path.length - 1)];
  const old = s.attacks.find((a) => a.from === m.from && a.to === m.to && !a.home);
  if (m.to && (sim.pactOf(m.from, m.to) || !s.nations[m.to].alive)) { turnMarch(m); return false; }
  if (old) {
    // Yo'lda ekanida qo'shin boshqa tomonga burilgan bo'lsa, eski buyruq uni qaytarmaydi
    if ((old.aim ?? 0) > m.since) { old.troops += m.troops; old.sent += m.troops; } else { sim.attack(m.from, m.to, m.troops, m.cell, m.tail); old.aim = m.since; }
    return true;
  }
  if (gate(sim, n, here, m.to, 45) < 0) { turnMarch(m); return false; }
  sim.attack(m.from, m.to, m.troops, m.cell, m.tail, m.id).aim = m.since;
  return true;
}

/** Yetib borishiga necha soniya qoldi */
export function eta(sim: Sim, m: March): number {
  const g = gridOf(sim);
  let cost = 0;
  for (let i = Math.floor(m.pos) + 1; i < m.path.length; i++) cost += price(sim, g, m.path[i]);
  return secs(cost);
}

// ---------- Ta'minot ----------

/** Frontdagi yer shaharlar bilan bog'langanmi. Uzilgan, lekin dengizga chiqadigan yerni kema boqadi: portsiz faqat kichik qo'shinni */
function fed(sim: Sim, id: number, cell: number, troops: number): boolean {
  const at = near(sim, id, cell, 6);
  if (at < 0) return true;
  const way = wayHome(sim, id, at);
  return !!way.path || (way.coast && (troops <= SHIP.raft * 1.5 || ports(sim, id).length > 0));
}

/** Har qo'shin SUPPLY.every soniyada bir marta tekshiriladi, tekshiruvlar vaqt bo'ylab yoyilgan */
export function checkSupply(sim: Sim): void {
  const { s } = sim, now = sim.time, turn = s.tick % 10 === 0 ? (s.tick / 10) % SUPPLY.every : -1;
  const hungry = (cut?: number) => cut !== undefined && now - cut > SUPPLY.grace;
  for (const a of s.attacks) {
    if (!a.to) continue;
    const n = s.nations[a.from];
    if (turn === a.id % SUPPLY.every && !a.home) {
      const cell = Math.round(a.hy) * sim.w + Math.round(a.hx);
      if (rootless(sim, n) || fed(sim, a.from, cell, a.troops)) delete a.cut;
      else if (a.cut === undefined) {
        a.cut = now;
        if (!a.told && a.troops > 50 && (n.human || s.nations[a.to].human)) { a.told = true; sim.events.push({ k: 'cut', from: a.from, to: a.to, cell }); }
      }
    }
    if (hungry(a.cut)) sim.lose(a, n, a.troops * SUPPLY.starve * TICK);
  }
  for (const p of s.posts) {
    const n = s.nations[p.owner];
    if (turn === p.id % SUPPLY.every) {
      if (rootless(sim, n) || fed(sim, p.owner, p.cell, p.troops)) delete p.cut;
      else if (p.cut === undefined) { p.cut = now; if (n.human) sim.events.push({ k: 'cut', from: p.owner, to: 0, cell: p.cell }); }
    }
    if (hungry(p.cut)) { const q = p.troops * SUPPLY.starve * TICK; p.troops -= q; n.pop = Math.max(50, n.pop - q); }
  }
}

/** Maosh berilmagan yurishdagi askar ham tarqaladi. Ular o'lmaydi, uyiga qaytadi: aholi soni o'zgarmaydi */
export function desert(sim: Sim, id: number): void {
  const k = 1 - PAY.desert * TICK;
  for (const a of sim.s.attacks) if (a.from === id) a.troops *= k;
  for (const m of sim.s.marches) if (m.from === id) m.troops *= k;
}

// ---------- Kemalar ----------

export const ports = (sim: Sim, id: number) => sim.s.cities.filter((c) => c.owner === id && !c.ruin && c.sea >= 0 && has(c, 'port', sim.time));
/** Bitta safarda eng ko'pi bilan shuncha askar suzadi */
export function lift(sim: Sim, n: Nation): number {
  if (!sim.on('port')) return Infinity;
  const p = ports(sim, n.id).length;
  return SHIP.raft + (p ? Math.min(SHIP.hold * p, n.gold / SHIP.fare) : 0);
}
/** Katta kemalar faqat portdan chiqadi (gates), qayiqda istalgan qirg'oqdan ozgina askar ketadi */
export function embark(sim: Sim, n: Nation, troops: number): { troops: number; raft: number; gold: number; gates?: Set<number> } {
  const most = Math.floor(Math.min(troops, lift(sim, n))), raft = Math.min(troops, SHIP.raft);
  if (most <= SHIP.raft) return { troops: most, raft, gold: 0 };
  return { troops: most, raft, gold: (most - SHIP.raft) * SHIP.fare, gates: new Set(ports(sim, n.id).map((c) => c.sea)) };
}
