import { DIFFICULTY, T, type Building } from '../config';
import { leagueAgainst, trustOf } from './league';
import { lift } from './march';
import type { City, Nation, Sim } from './sim';
import type { Site } from './sites';
import { blocked, build, buildPrice } from './trade';

/** Raqib qoidani buzmaydi: faqat o'yinchi ham bera oladigan buyruqlarni beradi. */
export function think(sim: Sim, n: Nation): void {
  const { s, rng } = sim;
  const N = s.nations.length + 1;
  const row = n.id * N;
  const diff = DIFFICULTY[s.opt.difficulty];

  // 1. Bo'sh yer
  if (sim.border[row] > 0 && (!n.minor || n.cells < n.want)) {
    const busy = s.attacks.some((a) => a.from === n.id && a.to === 0) || s.marches.some((m) => m.from === n.id && m.to === 0 && !m.back);
    if (n.ready > 60 && (!busy || rng.next() < 0.5)) {
      // Yaqinda egasiz noyob joy bo'lsa, kengayish o'sha tomonga ketadi
      const goal = n.minor || rng.next() < 0.3 ? null : prize(sim, n, 0);
      const c = goal && sim.touches(n, goal.cell, 0) ? goal.cell : edgeCell(sim, n, 0);
      if (c >= 0) sim.order(n, c, Math.floor(n.ready * (n.minor ? 0.35 : 0.6)));
    }
  }
  if (n.minor) {
    // Beklik faqat o'zini bosib kelayotganga, kuchi yetsa, javob qaytaradi
    const foe = s.attacks.find((a) => a.to === n.id && !a.home);
    if (foe && n.ready > foe.troops * 1.3 && rng.next() < 0.2) hit(sim, n, foe.from, 0.25);
    return;
  }

  if (s.over && rng.next() < 0.5) return;
  const ruin = n.gold > sim.restorePrice(n) ? safeRuin(sim, n) : undefined;
  if (ruin) sim.restore(n, ruin);
  else if (n.gold > sim.cityPrice(n)) buildCity(sim, n);
  else if (rng.next() < 0.25) improve(sim, n);

  // 2. Hujumga javob
  let threat = 0, foe = 0;
  for (const a of s.attacks) if (a.to === n.id && !a.home && a.troops > threat) { threat = a.troops; foe = a.from; }
  const fight = foe && s.nations[foe].human ? sim.warOf(n.id, foe) : undefined;
  if (foe && n.ready > threat * 0.5 && n.ready > n.pop * 0.05 && !(fight && sim.sated(fight, n.id))) hit(sim, n, foe, 0.55);

  // 3. Sulh
  let wars = 0;
  for (const w of s.wars.slice()) {
    if (w.minor || (w.a !== n.id && w.b !== n.id)) continue;
    wars++;
    const other = w.a === n.id ? w.b : w.a;
    const age = sim.time - w.since;
    const land = w.a === n.id ? w.landA : -w.landA;
    const weak = sim.might(n) < sim.might(s.nations[other]) * 0.8;
    const idle = sim.time - w.last > 40;
    const sated = sim.sated(w, n.id), calmed = sated && s.nations[other].human;
    // O'yinchidan ko'zlagan yerini oldi: askarini qaytaradi va sulh kutadi, o'yinchi butunlay yo'q bo'lib ketmaydi
    if (calmed) { sim.callBack(n.id, other); sim.ask(n.id, other, 'peace'); }
    const M = sim.might(n), F = sim.might(s.nations[other]);
    // Butunlay yengilgandan ko'ra bo'ysunish afzal. Yutayotgan tomon esa buni talab qiladi.
    if (age > 45 && land < -0.2 * n.cells && M < F * 0.45 && rng.next() < 0.3) sim.ask(n.id, other, 'submit');
    else if (age > 60 && land > 0.25 * s.nations[other].cells && M > F * 2.2 && rng.next() < 0.3) sim.ask(n.id, other, 'demand');
    if (n.lord) break;
    if (leagueAgainst(sim, other, n.id)) continue; // ittifoq birga boshladi, birga tugatadi
    if (age > 35 && ((weak && land < 0) || idle || sated || age > 260)) sim.ask(n.id, other, 'peace');
  }

  if (n.lord && !s.nations[n.lord].human && rng.next() < 0.01 && sim.might(n) > sim.might(s.nations[n.lord]) * 1.1) sim.rebel(n);
  else if (n.lord && s.nations[n.lord].human && rng.next() < 0.01 && sim.might(n) > sim.might(s.nations[n.lord]) * 1.5) sim.rebel(n);

  // 4. Yangi nishon
  if (advance(sim, n)) return;
  const early = sim.time < diff.grace;
  if (threat < n.ready * 0.6 && n.ready > n.pop * 0.17) {
    let best = 0, score = 0;
    // Uzoq tinchlik jasoratni oshiradi, shuning uchun dunyo qotib qolmaydi
    const rest = sim.time - n.lastWar;
    const calm = Math.max(0.4, 1 - Math.max(0, rest - 240) / 1000);
    for (const m of s.nations) {
      if (!m.alive || m === n) continue;
      const edge = sim.border[row + m.id];
      if (edge < 3 || sim.pactOf(n.id, m.id)) continue;
      if (!m.minor && early && !sim.warOf(n.id, m.id)) continue; // avval bo'sh yer va bekliklar
      const war = sim.warOf(n.id, m.id), atWar = !!war;
      if (war && m.human && sim.sated(war, n.id)) continue;
      if (!m.minor && !atWar && (rest < 200 || n.lord)) continue;
      if (!m.minor && !atWar && wars >= 1 + (n.bold > 0.6 ? 1 : 0)) continue;
      // Allaqachon ikki urushda turgan davlatga hamma birdan yopirilmaydi
      if (!m.minor && !atWar && s.wars.filter((q) => !q.minor && (q.a === m.id || q.b === m.id)).length >= 2) continue;
      if (!m.minor && !atWar && !mayThreaten(sim, m)) continue;
      const def = m.ready + sim.away[m.id] * 0.5 + m.pop * 0.03 + 50;
      // Ittifoqdoshlar bilan birga hujum qilinganda raqib kuchi bo'linadi
      const band = leagueAgainst(sim, m.id, n.id) ? Math.sqrt(s.league!.crew.length) : 1;
      const ratio = (n.ready * 0.75 * band) / def;
      const nerve = (m.minor ? 2.5 - n.bold * 0.7 - Math.min(0.5, sim.time / 1500) : (diff.nerve - n.bold * 0.5) * calm) * (atWar ? 0.6 : 1);
      if (ratio < nerve) continue;
      // Noyob joyi bor qo'shni qimmatroq nishon
      const v = (prize(sim, n, m.id) ? 1.5 : 1) * Math.min(4, ratio) * Math.min(3, 0.6 + edge / 60) * (m.human ? diff.onPlayer : 1) * (atWar ? 1.6 : 1) * rng.range(0.6, 1.4) * (1 - trustOf(sim, n.id, m.id) * 0.6);
      if (v > score) { score = v; best = m.id; }
    }
    if (best && !sim.warOf(n.id, best) && playerOf(sim, s.nations[best])) plot(sim, n, best, edgeCell(sim, n, best), false, prize(sim, n, best));
    else if (best) hit(sim, n, best, s.nations[best].minor ? 0.4 : 0.7);
    else if (rng.next() < 0.12 && !s.boats.some((b) => b.from === n.id)) overseas(sim, n, early);
  }

  // O'yin boshida yaqin qo'shnilar o'yinchiga o'zi shartnoma taklif qiladi
  const me = s.nations[s.player];
  if (sim.time > 8 && sim.time < 90 && me.alive && n.bold < 0.75 && rng.next() < 0.25) {
    const d = Math.hypot((n.x0 + n.x1 - me.x0 - me.x1) / 2, (n.y0 + n.y1 - me.y0 - me.y1) / 2);
    if (d < 130) sim.ask(n.id, me.id, 'pact');
  }

  // 5. Hujum qilmaslik shartnomasi: kuchliroq qo'shniga
  if (rng.next() < 0.05) {
    for (const m of s.nations) {
      if (!m.alive || m.minor || m === n || sim.border[row + m.id] < 8 || sim.warOf(n.id, m.id)) continue;
      if (sim.might(m) > sim.might(n) * (1.05 + n.bold * 0.5)) { sim.ask(n.id, m.id, 'pact'); break; }
    }
  }
}

/** Shu davlatga tegish o'yinchiga tegish degani: o'yinchining o'zi yoki unga bo'ysungan davlat */
function playerOf(sim: Sim, m: Nation): Nation | null {
  const h = m.human ? m : sim.s.nations[m.lord];
  return h?.human && h.alive ? h : null;
}

/** O'yinchiga bir vaqtda ko'pchilik yopirilmaydi va urushlar orasida nafas olishga vaqt beriladi */
function mayThreaten(sim: Sim, m: Nation): boolean {
  const h = playerOf(sim, m), { s } = sim, diff = DIFFICULTY[s.opt.difficulty];
  if (!h) return true;
  const wars = s.wars.filter((w) => !w.minor && (w.a === h.id || w.b === h.id)).length;
  return sim.time >= diff.grace && wars + s.plots.length < diff.gang && (h.lastWar === 0 || sim.time - h.lastWar > diff.rest);
}

/** O'yinchiga hujum birdan boshlanmaydi: qo'shin chegarada to'planadi, o'yinchi buni ko'radi va tayyorlanadi */
function plot(sim: Sim, n: Nation, to: number, cell: number, sea: boolean, goal: Site | null = null): void {
  if (cell < 0) return;
  if (goal) cell = edgeCell(sim, n, to, goal.cell);
  const sec = DIFFICULTY[sim.s.opt.difficulty].warn;
  sim.s.plots.push({ from: n.id, to, cell, at: sim.time + sec, sea, site: goal?.kind });
  sim.events.push({ k: 'plot', by: n.id, to, cell, sec, sea, site: goal?.kind });
}

/** Tayyorgarlikdagi davlat: vaqti kelsa, kuchini qayta chamalaydi. true = hozir boshqa nishon qidirmaydi */
function advance(sim: Sim, n: Nation): boolean {
  const { s } = sim, p = s.plots.find((q) => q.from === n.id);
  if (!p) return false;
  if (sim.time < p.at) return true;
  s.plots = s.plots.filter((q) => q !== p);
  const m = s.nations[p.to], posts = s.posts.reduce((a, q) => a + (q.owner === m.id ? q.troops : 0), 0);
  const def = m.ready + posts * 1.5 + (sim.away[m.id] - posts) * 0.5 + m.pop * 0.03 + 50;
  const cell = p.sea ? (s.owner[p.cell] === m.id ? p.cell : -1) : edgeCell(sim, n, m.id);
  if (!m.alive || n.lord || cell < 0 || sim.pactOf(n.id, m.id) || n.ready * 0.75 < def * 1.05) sim.events.push({ k: 'plotOff', by: n.id });
  else if (p.sea) sim.sail(n, cell, Math.floor(n.ready * 0.5), SEA_REACH);
  else hit(sim, n, m.id, 0.7);
  return true;
}
/** Kema bilan bundan uzoqdagi davlatga hujum qilinmaydi, katakda */
const SEA_REACH = 130, SEA_FREE = 260;

function hit(sim: Sim, n: Nation, to: number, share: number): void {
  if (sim.pactOf(n.id, to)) return;
  // Frontdagi askar ham hisobda: qo'shin keragidan ortiq to'planib boravermaydi
  const B = sim.s.nations[to], out = sim.s.attacks.find((a) => a.from === n.id && a.to === to && !a.home)?.troops ?? 0;
  const road = sim.s.marches.reduce((q, m) => q + (m.from === n.id && m.to === to && !m.back ? m.troops : 0), 0);
  const troops = Math.min(n.ready * share, B.ready * 3 + B.cells * 1.6 + 200 - out - road);
  const goal = prize(sim, n, to), c = goal && sim.touches(n, goal.cell, to) ? goal.cell : edgeCell(sim, n, to);
  if (c >= 0) sim.order(n, c, Math.floor(troops));
}

/** `to` yeridagi (0 = egasiz) eng yaqin noyob joy: chegaramizdan ko'pi bilan 70 katak narida */
function prize(sim: Sim, n: Nation, to: number): Site | null {
  let best: Site | null = null, least = 70;
  for (const q of sim.s.sites) {
    if (sim.s.owner[q.cell] !== to) continue;
    const x = q.cell % sim.w, y = (q.cell / sim.w) | 0;
    const d = Math.hypot(Math.max(n.x0 - x, 0, x - n.x1), Math.max(n.y0 - y, 0, y - n.y1));
    if (d < least) { least = d; best = q; }
  }
  return best;
}

/** Umumiy chegaradan tasodifiy katak (0 = bo'sh yer). near berilsa, shu katakka eng yaqini */
function edgeCell(sim: Sim, n: Nation, to: number, near = -1): number {
  const { w, h, terrain } = sim, o = sim.s.owner;
  const bw = n.x1 - n.x0 + 1, bh = n.y1 - n.y0 + 1;
  if (bw < 1 || bh < 1) return -1;
  const total = bw * bh;
  let i = sim.rng.int(total), best = -1, least = Infinity;
  for (let k = 0; k < total; k++, i = i + 1 === total ? 0 : i + 1) {
    const x = n.x0 + (i % bw), y = n.y0 + ((i / bw) | 0), c = y * w + x;
    if (o[c] !== n.id) continue;
    const e = x > 0 && o[c - 1] === to && terrain[c - 1] ? c - 1 : x < w - 1 && o[c + 1] === to && terrain[c + 1] ? c + 1
      : y > 0 && o[c - w] === to && terrain[c - w] ? c - w : y < h - 1 && o[c + w] === to && terrain[c + w] ? c + w : -1;
    if (e < 0) continue;
    if (near < 0) return e;
    const d = sim.gap(e, near);
    if (d < least) { least = d; best = e; }
  }
  return best;
}

/** O'z yeridagi eng yirik bo'la oladigan xaroba. Yonida jang ketayotgani tiklanmaydi: u yana vayron bo'ladi */
function safeRuin(sim: Sim, n: Nation): City | undefined {
  let best: City | undefined;
  for (const c of sim.s.cities) if (c.ruin && c.owner === n.id && (!best || c.room > best.room) && !sim.s.attacks.some((a) => a.to === n.id && !a.home && Math.hypot(a.hx - (c.cell % sim.w), a.hy - ((c.cell / sim.w) | 0)) < RUIN_CALM)) best = c;
  return best;
}
const RUIN_CALM = 40;

function buildCity(sim: Sim, n: Nation): void {
  const bw = n.x1 - n.x0 + 1, bh = n.y1 - n.y0 + 1;
  let best = -1, score = 0;
  for (let k = 0; k < 30; k++) {
    const x = n.x0 + sim.rng.int(bw), y = n.y0 + sim.rng.int(bh), c = y * sim.w + x;
    const t = sim.terrain[c];
    if (sim.s.owner[c] !== n.id || t === T.RIVER || t === T.MOUNTAIN || t === T.SNOW || sim.cityNear(c) || sim.siteNear(c)) continue;
    // Chegaradan ichkarida bo'lgani yaxshi
    let v = 1 + sim.rng.next();
    for (const d of [-8, 8, -8 * sim.w, 8 * sim.w]) if (sim.s.owner[c + d] === n.id) v++;
    if (v > score) { score = v; best = c; }
  }
  if (best >= 0) sim.found(n, best);
}

/** Tasodifiy bir shaharga eng kerakli binoni quradi */
function improve(sim: Sim, n: Nation): void {
  const mine = sim.s.cities.filter((c) => c.owner === n.id && !c.ruin);
  if (!mine.length) return;
  const c = mine[sim.rng.int(mine.length)];
  const order: Building[] = sim.time - c.hit < 120 ? ['walls', 'market', 'port', 'bridge'] : ['market', 'port', 'bridge', 'walls'];
  for (const b of order) if (!blocked(c, b)) { if (n.gold > buildPrice(sim, n.id, b) * 1.1) build(sim, c, b); return; }
}

/** Dengiz ortidagi yaqin yer: bo'sh joy yoki zaif qo'shni. Dunyoning narigi chetiga hech kim bormaydi. */
function overseas(sim: Sim, n: Nation, early: boolean): void {
  const { s, rng, w, h } = sim, R = 110, war = s.wars.some((q) => !q.minor && (q.a === n.id || q.b === n.id));
  for (let k = 0; k < 40; k++) {
    const x = n.x0 - R + rng.int(n.x1 - n.x0 + 1 + 2 * R), y = n.y0 - R + rng.int(n.y1 - n.y0 + 1 + 2 * R);
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const c = y * w + x, to = s.owner[c];
    if (!sim.terrain[c] || to === n.id) continue;
    if (!to) { sim.sail(n, c, Math.floor(n.ready * 0.5), SEA_FREE); return; }
    const m = s.nations[to], atWar = !!sim.warOf(n.id, to);
    if (m.ready * 1.6 > Math.min(n.ready * 0.6, lift(sim, n)) || sim.pactOf(n.id, to)) continue;
    if (!m.minor && !atWar && (early || war || n.lord || sim.time - n.lastWar < 200 || !mayThreaten(sim, m))) continue;
    if (!atWar && playerOf(sim, m)) { if (!sim.fleetBlock(n, c)) plot(sim, n, to, c, true); return; }
    sim.sail(n, c, Math.floor(n.ready * 0.5), SEA_REACH);
    return;
  }
}
