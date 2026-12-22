import {
  CITY, DIFFICULTY, FERTILITY, GOLD, POP, SIZES, T, TERRAIN_COST, TICK, WAR, WIN_SHARE,
  type SizeId, type WorldType,
} from '../config';
import { think } from './ai';
import { newHeap, pop, push, type Heap } from './heap';
import { minorName, realmName, townName } from './names';
import { hashSeed, Rng } from './rng';
import type { World } from './worldgen';

export interface Nation {
  id: number;
  name: string;
  color: number;
  minor: boolean;
  human: boolean;
  alive: boolean;
  cells: number;
  fert: number;
  pop: number;
  cap: number;
  ready: number;
  gold: number;
  income: number;
  growth: number;
  capital: number;
  cityCap: number;
  founded: number;
  /** AI xarakteri: 0 ehtiyotkor .. 1 bosqinchi */
  bold: number;
  nextThink: number;
  /** oxirgi marta davlatga urush ochgan vaqti: uzoq tinchlikdan keyin AI jasurroq bo'ladi */
  lastWar: number;
  /** mayda beklik bo'sh yerga shu chegaragacha kengayadi */
  want: number;
  x0: number; y0: number; x1: number; y1: number;
}

export interface Attack {
  id: number;
  from: number;
  to: number; // 0 = egasiz yer
  troops: number;
  sent: number;
  killed: number;
  lost: number;
  taken: number;
  front: Heap;
  tx: number; // o'yinchi bosgan nuqta: front shu tomonga tezroq siljiydi
  ty: number;
  /** 0 = hujumda, > 0 = shu vaqtda uyga yetib boradi */
  home: number;
}

export interface Boat {
  id: number;
  from: number;
  troops: number;
  path: number[];
  pos: number;
  target: number; // tushadigan quruqlik katagi
  back: boolean;
}

export interface City { cell: number; owner: number; name: string; level: number; grow: number; capital: boolean }
export interface War { a: number; b: number; since: number; last: number; lostA: number; lostB: number; landA: number }
export interface Offer { id: number; from: number; kind: 'peace' | 'pact'; until: number }

export type SimEvent =
  | { k: 'war'; a: number; b: number }
  | { k: 'peace'; a: number; b: number }
  | { k: 'pact'; a: number; b: number }
  | { k: 'refused'; a: number; kind: 'peace' | 'pact' }
  | { k: 'dead'; n: number; by: number }
  | { k: 'attacked'; by: number }
  | { k: 'city'; cell: number; owner: number }
  | { k: 'cityTaken'; cell: number; by: number; from: number }
  | { k: 'battle'; cell: number; killed: number; lost: number; from: number; to: number }
  | { k: 'spent'; to: number }
  | { k: 'landed'; to: number }
  | { k: 'end'; win: boolean; by: number }
  | { k: 'note'; code: NoteCode };
export type NoteCode =
  | 'sea' | 'own' | 'pact' | 'noTroops' | 'noWay' | 'boats' | 'poor' | 'cityNear' | 'cityLand' | 'taken' | 'sailing';

export interface SimOptions {
  seed: string; size: SizeId; type: WorldType | 'random'; difficulty: number; name: string; color: number;
}

/** Saqlanadigan holat: faqat oddiy massiv, son va typed array. */
export interface SimState {
  opt: SimOptions;
  tick: number;
  rng: number;
  owner: Uint8Array;
  nations: Nation[];
  attacks: Attack[];
  boats: Boat[];
  cities: City[];
  wars: War[];
  pacts: { a: number; b: number; until: number }[];
  offers: Offer[];
  asked: Record<string, number>;
  nextId: number;
  player: number;
  over: boolean;
}

export type Command =
  | { t: 'start'; cell: number }
  | { t: 'attack'; cell: number; share: number }
  | { t: 'retreat'; id: number }
  | { t: 'peace'; to: number }
  | { t: 'pact'; to: number }
  | { t: 'answer'; id: number; yes: boolean }
  | { t: 'city'; cell: number };

export class Sim {
  readonly s: SimState;
  readonly w: number;
  readonly h: number;
  readonly rng: Rng;
  readonly terrain: Uint8Array;
  events: SimEvent[] = [];
  /** Oxirgi o'qishdan beri egasi o'zgargan kataklar */
  dirty: number[] = [];
  /** border[a * N + b]: a va b orasidagi chegara uzunligi. Har 2 soniyada yangilanadi. */
  border: Int32Array;
  private fort: Uint8Array;
  private inFront = new Map<number, Set<number>>();
  private warMap = new Map<number, War>();
  private names = new Set<string>();

  constructor(readonly world: World, opt: SimOptions, saved?: SimState) {
    this.w = world.w;
    this.h = world.h;
    this.terrain = world.terrain;
    this.fort = new Uint8Array(world.w * world.h);
    if (saved) {
      this.s = saved;
      this.rng = new Rng(saved.rng);
      for (const n of saved.nations) this.names.add(n.name);
      for (const c of saved.cities) { this.names.add(c.name); this.markFort(c.cell); }
      for (const a of saved.attacks) this.inFront.set(a.id, new Set(a.front.v));
      for (const w of saved.wars) this.warMap.set(this.pair(w.a, w.b), w);
    } else {
      this.rng = new Rng(hashSeed(opt.seed + '|sim'));
      this.s = {
        opt, tick: 0, rng: this.rng.s, owner: new Uint8Array(world.w * world.h), nations: [], attacks: [], boats: [],
        cities: [], wars: [], pacts: [], offers: [], asked: {}, nextId: 1, player: 0, over: false,
      };
      this.setup();
    }
    const N = this.s.nations.length + 1;
    this.border = new Int32Array(N * N);
    this.census();
  }

  get time(): number { return this.s.tick * TICK; }

  // ---------- Boshlanish ----------

  private setup(): void {
    const { world, rng, s } = this;
    const none = this.nation(0, '', 0, true);
    none.alive = false;
    s.nations.push(none);
    // 1-raqam o'yinchiga: joy tanlaguncha yersiz turadi
    const me = this.nation(1, s.opt.name, s.opt.color, false);
    me.human = true;
    me.alive = false;
    s.nations.push(me);
    s.player = 1;
    this.names.add(me.name);
    const shift = rng.next();
    world.realmStarts.forEach((cell, i) => {
      const n = this.nation(s.nations.length, realmName(rng, this.names), realmColor(i, world.realmStarts.length, shift, s.opt.color), false);
      n.bold = rng.next();
      s.nations.push(n);
      this.settle(n, cell, 7);
    });
    const fair = world.land / (world.minorStarts.length + world.realmStarts.length * 3);
    for (const cell of world.minorStarts) {
      const n = this.nation(s.nations.length, minorName(rng, this.names), 0xd9c79a, true);
      n.want = fair * rng.range(0.6, 1.5);
      n.pop = POP.start * 0.7;
      s.nations.push(n);
      this.settle(n, cell, 5);
    }
  }

  private nation(id: number, name: string, color: number, minor: boolean): Nation {
    return {
      id, name, color, minor, human: false, alive: true, cells: 0, fert: 0, pop: POP.start, cap: POP.capBase,
      ready: POP.start * POP.armyShare, gold: GOLD.start, income: 0, growth: 0, capital: -1, cityCap: 0, founded: 0,
      bold: 0, nextThink: this.rng.range(0, 4), lastWar: 0, want: 0, x0: this.w, y0: this.h, x1: 0, y1: 0,
    };
  }

  private settle(n: Nation, cell: number, r: number): void {
    const cx = cell % this.w, cy = (cell / this.w) | 0;
    n.alive = true;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || dx * dx + dy * dy > r * r + 1) continue;
      const c = y * this.w + x;
      if (this.terrain[c] && !this.s.owner[c]) this.give(c, n.id);
    }
    n.capital = cell;
    if (!n.minor) this.addCity(cell, n, true);
  }

  private addCity(cell: number, n: Nation, capital: boolean): void {
    this.s.cities.push({
      cell, owner: n.id, name: townName(this.rng, this.names), level: 1, grow: this.time + CITY.growEvery, capital,
    });
    this.markFort(cell);
  }

  private markFort(cell: number): void {
    const cx = cell % this.w, cy = (cell / this.w) | 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const x = cx + dx, y = cy + dy, d = dx * dx + dy * dy;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || d > 26) continue;
      const c = y * this.w + x;
      this.fort[c] = Math.max(this.fort[c], d <= 4 ? 2 : 1);
    }
  }

  // ---------- Buyruqlar ----------

  command(c: Command): void {
    const s = this.s;
    const me = s.nations[s.player];
    if (c.t === 'start') {
      if (me.alive || s.tick > 0) return;
      if (!this.terrain[c.cell] || this.terrain[c.cell] === T.RIVER) return this.note('sea');
      if (s.owner[c.cell]) return this.note('taken');
      this.settle(me, c.cell, 7);
      this.census();
      return;
    }
    if (!me.alive) return;
    switch (c.t) {
      case 'attack': {
        const err = this.order(me, c.cell, Math.floor(me.ready * Math.min(1, Math.max(0, c.share))));
        if (err) this.note(err);
        break;
      }
      case 'retreat': {
        const a = s.attacks.find((q) => q.id === c.id && q.from === me.id);
        if (a && !a.home) a.home = this.time + WAR.retreatTime;
        const b = s.boats.find((q) => q.id === c.id && q.from === me.id);
        if (b && !b.back) this.turnBack(b);
        break;
      }
      case 'peace': if (this.warOf(me.id, c.to)) this.ask(me.id, c.to, 'peace'); break;
      case 'pact': if (!this.warOf(me.id, c.to)) this.ask(me.id, c.to, 'pact'); break;
      case 'answer': {
        const o = s.offers.find((q) => q.id === c.id);
        if (!o) return;
        s.offers = s.offers.filter((q) => q !== o);
        if (!c.yes) return;
        if (o.kind === 'peace') this.makePeace(o.from, me.id);
        else this.makePact(o.from, me.id, WAR.pact);
        break;
      }
      case 'city': {
        const err = this.found(me, c.cell);
        if (err) this.note(err);
        break;
      }
    }
  }

  private note(code: NoteCode): void { this.events.push({ k: 'note', code }); }

  cityPrice(n: Nation): number {
    const p = CITY.prices;
    return n.founded < p.length ? p[n.founded] : p[p.length - 1] + (n.founded - p.length + 1) * CITY.priceStep;
  }

  found(n: Nation, cell: number): NoteCode | null {
    const t = this.terrain[cell];
    if (this.s.owner[cell] !== n.id) return 'cityLand';
    if (t === T.RIVER || t === T.MOUNTAIN || t === T.SNOW) return 'cityLand';
    if (this.cityNear(cell)) return 'cityNear';
    const price = this.cityPrice(n);
    if (n.gold < price) return 'poor';
    n.gold -= price;
    n.founded++;
    this.addCity(cell, n, false);
    this.events.push({ k: 'city', cell, owner: n.id });
    return null;
  }

  cityNear(cell: number): boolean {
    const x = cell % this.w, y = (cell / this.w) | 0;
    return this.s.cities.some((c) => {
      const dx = (c.cell % this.w) - x, dy = ((c.cell / this.w) | 0) - y;
      return dx * dx + dy * dy < CITY.gap * CITY.gap;
    });
  }

  /** Bitta bosish: quruqlikdan yoki, chegara bo'lmasa, dengizdan hujum. */
  order(n: Nation, cell: number, troops: number): NoteCode | null {
    const s = this.s;
    if (!this.terrain[cell]) return 'sea';
    const to = s.owner[cell];
    if (to === n.id) return 'own';
    if (to && this.pactOf(n.id, to)) return 'pact';
    if (troops < 10) return 'noTroops';
    const same = s.attacks.find((a) => a.from === n.id && a.to === to && !a.home);
    const reach = same && to ? true : this.touches(n, cell, to);
    if (reach || (to && this.scanFront(n.id, to, null) > 0)) {
      n.ready -= troops;
      this.attack(n.id, to, troops, cell);
      return null;
    }
    if (s.boats.filter((b) => b.from === n.id).length >= WAR.maxBoats) return 'boats';
    const trip = this.searoute(n.id, cell, to);
    if (!trip) return 'noWay';
    n.ready -= troops;
    s.boats.push({ id: s.nextId++, from: n.id, troops, path: trip.path, pos: 0, target: trip.land, back: false });
    if (n.human) this.note('sailing');
    return null;
  }

  // ---------- Hujum ----------

  attack(from: number, to: number, troops: number, cell: number): Attack {
    const s = this.s;
    if (to && !s.nations[to].minor) this.declare(from, to);
    let a = s.attacks.find((q) => q.from === from && q.to === to && !q.home);
    if (a) {
      a.troops += troops;
      a.sent += troops;
      a.tx = cell % this.w;
      a.ty = (cell / this.w) | 0;
    } else {
      a = {
        id: s.nextId++, from, to, troops, sent: troops, killed: 0, lost: 0, taken: 0, front: newHeap(),
        tx: cell % this.w, ty: (cell / this.w) | 0, home: 0,
      };
      s.attacks.push(a);
      this.inFront.set(a.id, new Set());
      if (to === s.player) this.events.push({ k: 'attacked', by: from });
    }
    this.scanFront(from, to, a);
    return a;
  }

  /** `to` ning `from` ga tegib turgan kataklarini topadi; a berilsa, frontga qo'shadi. */
  private scanFront(from: number, to: number, a: Attack | null): number {
    const { w, h } = this, o = this.s.owner, A = this.s.nations[from], B = this.s.nations[to];
    let x0 = Math.max(0, A.x0 - 1), y0 = Math.max(0, A.y0 - 1), x1 = Math.min(w - 1, A.x1 + 1), y1 = Math.min(h - 1, A.y1 + 1);
    if (to) { x0 = Math.max(x0, B.x0); y0 = Math.max(y0, B.y0); x1 = Math.min(x1, B.x1); y1 = Math.min(y1, B.y1); }
    let found = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0, c = y * w + x0; x <= x1; x++, c++) {
      if (o[c] !== to || !this.terrain[c]) continue;
      if ((x > 0 && o[c - 1] === from) || (x < w - 1 && o[c + 1] === from) || (y > 0 && o[c - w] === from) || (y < h - 1 && o[c + w] === from)) {
        found++;
        if (!a) return found;
        this.enqueue(a, c);
      }
    }
    return found;
  }

  private enqueue(a: Attack, c: number): void {
    const set = this.inFront.get(a.id)!;
    if (set.has(c)) return;
    set.add(c);
    const { w } = this, o = this.s.owner, x = c % w, y = (c / w) | 0;
    let around = 0;
    if (o[c - 1] === a.from) around++;
    if (o[c + 1] === a.from) around++;
    if (o[c - w] === a.from) around++;
    if (o[c + w] === a.from) around++;
    const dx = x - a.tx, dy = y - a.ty;
    const bias = 0.55 + Math.min(1.6, Math.sqrt(dx * dx + dy * dy) / 60); // bosilgan tomonga tezroq
    const base = a.to ? WAR.enemyDelay * this.pressure(a) : WAR.emptyDelay;
    // Uch tomoni o'ralgan katak tez tushadi: front tekis siljiydi
    const wait = (base * TERRAIN_COST[this.terrain[c]] * bias * this.rng.range(0.6, 1.4)) / (0.5 + around * 0.5);
    push(a.front, this.time + wait, c);
  }

  /** Mudofaachining shu hujumga qarshi tura oladigan kuchi. */
  private defence(a: Attack): number {
    if (!a.to) return 0;
    const B = this.s.nations[a.to];
    let all = 0, back = 0;
    for (const q of this.s.attacks) {
      if (q.home) continue;
      if (q.to === a.to) all += Math.max(4, q.front.k.length);
      else if (q.from === a.to && q.to === a.from) back = q.troops;
    }
    return ((B.ready + B.pop * WAR.militia) * Math.max(4, a.front.k.length)) / Math.max(1, all) + back;
  }

  /** < 1 tez, > 1 sekin: kuchlar nisbatiga bog'liq. */
  private pressure(a: Attack): number {
    return Math.min(3, Math.max(0.45, this.defence(a) / Math.max(1, a.troops)));
  }

  private stepAttack(a: Attack): boolean {
    const s = this.s, now = this.time, { w } = this, o = s.owner;
    const A = s.nations[a.from], B = s.nations[a.to];
    if (a.home) {
      if (now < a.home) return true;
      A.ready += a.troops;
      return false;
    }
    if (a.to && !B.alive) { A.ready += a.troops; return false; }
    const set = this.inFront.get(a.id)!;
    const f = a.front;
    if (f.k.length && f.k[0] <= now) {
      const F = Math.max(WAR.minFront, f.k.length);
      const D = this.defence(a);
      while (f.k.length && f.k[0] <= now) {
        const c = pop(f);
        set.delete(c);
        if (o[c] !== a.to) continue;
        if (o[c - 1] !== a.from && o[c + 1] !== a.from && o[c - w] !== a.from && o[c + w] !== a.from) continue;
        const terr = TERRAIN_COST[this.terrain[c]];
        let cost = terr;
        if (a.to) {
          const wall = this.fort[c] === 2 ? 2.5 : this.fort[c] === 1 ? 1.5 : 1;
          const d = D / F;
          cost = 0.8 * terr + WAR.attrition * d * terr * wall;
          const hit = Math.min(WAR.attrition * (a.troops / F) + 0.3, this.garrison(a));
          this.kill(a, B, hit);
        }
        if (cost > a.troops) {
          this.lose(a, A, a.troops);
          return this.finish(a, false);
        }
        this.lose(a, A, cost);
        this.capture(a, c);
        if (a.to && !B.alive) return this.finish(a, true);
        if (c % w > 0 && o[c - 1] === a.to && this.terrain[c - 1]) this.enqueue(a, c - 1);
        if (c % w < w - 1 && o[c + 1] === a.to && this.terrain[c + 1]) this.enqueue(a, c + 1);
        if (o[c - w] === a.to && this.terrain[c - w]) this.enqueue(a, c - w);
        if (o[c + w] === a.to && this.terrain[c + w]) this.enqueue(a, c + w);
      }
    }
    if (a.troops < 1) return this.finish(a, false);
    if (!f.k.length && !this.scanFront(a.from, a.to, a)) return this.finish(a, true);
    return true;
  }

  private garrison(a: Attack): number {
    let n = this.s.nations[a.to].ready;
    const back = this.s.attacks.find((q) => q.from === a.to && q.to === a.from && !q.home);
    if (back) n += back.troops;
    return n;
  }

  private kill(a: Attack, B: Nation, hit: number): void {
    if (hit <= 0) return;
    a.killed += hit;
    const back = this.s.attacks.find((q) => q.from === a.to && q.to === a.from && !q.home);
    let left = hit;
    if (back) {
      const part = Math.min(back.troops, (hit * back.troops) / (back.troops + B.ready + 1e-6));
      back.troops -= part;
      back.lost += part;
      left -= part;
    }
    B.ready = Math.max(0, B.ready - left);
    B.pop = Math.max(50, B.pop - hit);
    this.tally(a.to, a.from, hit);
  }

  private lose(a: Attack, A: Nation, n: number): void {
    a.troops -= n;
    a.lost += n;
    A.pop = Math.max(50, A.pop - n);
    if (a.to) this.tally(a.from, a.to, n);
  }

  private tally(who: number, enemy: number, n: number): void {
    const w = this.warOf(who, enemy);
    if (!w) return;
    if (w.a === who) w.lostA += n; else w.lostB += n;
    w.last = this.time;
  }

  private finish(a: Attack, won: boolean): false {
    const A = this.s.nations[a.from];
    A.ready += Math.max(0, a.troops);
    if (a.killed > 40 || a.lost > 200) {
      const cell = a.front.v[0] ?? a.ty * this.w + a.tx;
      this.events.push({ k: 'battle', cell, killed: Math.round(a.killed), lost: Math.round(a.lost), from: a.from, to: a.to });
    }
    if (!won && A.human) this.events.push({ k: 'spent', to: a.to });
    return false;
  }

  private capture(a: Attack, c: number): void {
    const s = this.s, A = s.nations[a.from], B = s.nations[a.to];
    if (a.to && B.cells > 0) {
      const civ = Math.max(0, B.pop - B.ready) / B.cells;
      B.pop = Math.max(50, B.pop - civ * 0.6);
      A.pop += civ * POP.taken;
      const w = this.warOf(a.from, a.to);
      if (w) w.landA += w.a === a.from ? 1 : -1;
    }
    a.taken++;
    this.give(c, a.from);
    if (this.fort[c] === 2) {
      const city = s.cities.find((q) => q.cell === c);
      if (city) this.takeCity(city, a.from, a.to);
    }
    // Poytaxti yo'q, qo'shini tugagan mayda qoldiq taslim bo'ladi
    if (a.to && B.alive && (B.cells < 12 || (B.cells < 220 && s.owner[B.capital] !== B.id && B.ready < 60))) this.annex(B, a.from);
  }

  private takeCity(city: City, by: number, from: number): void {
    city.owner = by;
    city.level = Math.max(1, city.level - 1);
    city.grow = this.time + CITY.growEvery;
    this.events.push({ k: 'cityTaken', cell: city.cell, by, from });
    if (!city.capital) return;
    city.capital = false;
    const next = this.s.cities.filter((q) => q.owner === from).sort((p, q) => q.level - p.level)[0];
    if (next) { next.capital = true; this.s.nations[from].capital = next.cell; }
  }

  private annex(B: Nation, by: number): void {
    const o = this.s.owner;
    for (let y = B.y0; y <= B.y1; y++) for (let x = B.x0, c = y * this.w + x; x <= B.x1; x++, c++) if (o[c] === B.id) this.give(c, by);
    for (const q of this.s.cities) if (q.owner === B.id) { q.capital = false; this.takeCity(q, by, B.id); }
    this.s.nations[by].gold += B.gold * 0.5;
    this.die(B, by);
  }

  private die(B: Nation, by: number): void {
    if (!B.alive) return;
    const s = this.s;
    B.alive = false;
    B.pop = B.ready = B.gold = B.cells = 0;
    s.attacks = s.attacks.filter((q) => q.from !== B.id);
    s.boats = s.boats.filter((q) => q.from !== B.id);
    s.offers = s.offers.filter((q) => q.from !== B.id);
    s.pacts = s.pacts.filter((q) => q.a !== B.id && q.b !== B.id);
    for (const w of s.wars) if (w.a === B.id || w.b === B.id) this.warMap.delete(this.pair(w.a, w.b));
    s.wars = s.wars.filter((q) => q.a !== B.id && q.b !== B.id);
    if (!B.minor || by === s.player) this.events.push({ k: 'dead', n: B.id, by });
    if (B.human && !s.over) { s.over = true; this.events.push({ k: 'end', win: false, by }); }
  }

  private give(c: number, to: number): void {
    const s = this.s, prev = s.owner[c], f = FERTILITY[this.terrain[c]];
    if (prev === to) return;
    if (prev) { const p = s.nations[prev]; p.cells--; p.fert -= f; }
    const n = s.nations[to];
    s.owner[c] = to;
    n.cells++;
    n.fert += f;
    const x = c % this.w, y = (c / this.w) | 0;
    if (x < n.x0) n.x0 = x;
    if (x > n.x1) n.x1 = x;
    if (y < n.y0) n.y0 = y;
    if (y > n.y1) n.y1 = y;
    this.dirty.push(c);
  }

  // ---------- Dengiz ----------

  /** Bosilgan katak bizga quruqlik orqali (shu egalik ichida) ulanganmi */
  private touches(n: Nation, cell: number, to: number): boolean {
    const { w, h } = this, o = this.s.owner;
    const seen = new Uint8Array(w * h);
    const q = [cell];
    seen[cell] = 1;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], x = c % w;
      for (let d = 0; d < 4; d++) {
        if ((d === 0 && x === 0) || (d === 1 && x === w - 1)) continue;
        const m = d === 0 ? c - 1 : d === 1 ? c + 1 : d === 2 ? c - w : c + w;
        if (m < 0 || m >= w * h || seen[m] || !this.terrain[m]) continue;
        if (o[m] === n.id) return true;
        if (o[m] !== to) continue;
        seen[m] = 1;
        q.push(m);
      }
    }
    return false;
  }

  private searoute(from: number, cell: number, to: number): { path: number[]; land: number } | null {
    const { w, h } = this, n = w * h, o = this.s.owner, sea = this.world.sea;
    const step = (c: number, d: number) => {
      const x = c % w;
      if ((d === 0 && x === 0) || (d === 1 && x === w - 1)) return -1;
      const m = d === 0 ? c - 1 : d === 1 ? c + 1 : d === 2 ? c - w : c + w;
      return m < 0 || m >= n ? -1 : m;
    };
    // 1) bosilgan joyga eng yaqin qirg'oq
    const seen = new Uint8Array(n);
    const q = [cell];
    seen[cell] = 1;
    let land = -1, port = -1;
    for (let k = 0; k < q.length && land < 0; k++) for (let d = 0; d < 4; d++) {
      const m = step(q[k], d);
      if (m < 0 || seen[m]) continue;
      if (sea[m]) { land = q[k]; port = m; break; }
      if (!this.terrain[m] || o[m] !== to) continue;
      seen[m] = 1;
      q.push(m);
    }
    if (land < 0) return null;
    // 2) suv bo'ylab o'z qirg'og'imizgacha
    const prev = new Int32Array(n).fill(-1);
    const wq = [port];
    prev[port] = port;
    for (let k = 0; k < wq.length; k++) for (let d = 0; d < 4; d++) {
      const m = step(wq[k], d);
      if (m < 0) continue;
      if (o[m] === from) {
        const path: number[] = [];
        for (let c = wq[k]; ; c = prev[c]) { path.push(c); if (c === port) break; }
        return { path, land };
      }
      if (sea[m] && prev[m] < 0) { prev[m] = wq[k]; wq.push(m); }
    }
    return null;
  }

  private turnBack(b: Boat): void {
    b.back = true;
    b.path = b.path.slice(0, Math.floor(b.pos) + 1).reverse();
    b.pos = 0;
  }

  private stepBoat(b: Boat): boolean {
    const s = this.s, A = s.nations[b.from];
    b.pos += WAR.boatSpeed * TICK;
    if (b.pos < b.path.length) return true;
    const to = s.owner[b.target];
    if (b.back || to === b.from) { A.ready += b.troops; return false; }
    if (to && this.pactOf(b.from, to)) { this.turnBack(b); return true; }
    // Desant: birinchi katak majburan olinadi, keyin odatdagi hujum davom etadi
    const cost = to ? 2 + WAR.attrition * 2 * (s.nations[to].ready / 40) : 2;
    if (cost >= b.troops) {
      A.pop = Math.max(50, A.pop - b.troops);
      if (A.human) this.events.push({ k: 'spent', to });
      return false;
    }
    const a = this.attack(b.from, to, b.troops, b.target);
    this.lose(a, A, cost);
    this.capture(a, b.target);
    if (!to || s.nations[to].alive) this.scanFront(b.from, to, a);
    if (A.human) this.events.push({ k: 'landed', to });
    return false;
  }

  // ---------- Diplomatiya ----------

  pair(a: number, b: number): number { return a < b ? a * 256 + b : b * 256 + a; }
  warOf(a: number, b: number): War | undefined { return this.warMap.get(this.pair(a, b)); }
  pactOf(a: number, b: number): number {
    const p = this.s.pacts.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
    return p ? p.until : 0;
  }

  private declare(a: number, b: number): void {
    if (this.warOf(a, b) || this.s.nations[a].minor) return;
    const w: War = { a, b, since: this.time, last: this.time, lostA: 0, lostB: 0, landA: 0 };
    this.s.wars.push(w);
    this.warMap.set(this.pair(a, b), w);
    this.s.nations[a].lastWar = this.s.nations[b].lastWar = this.time;
    this.events.push({ k: 'war', a, b });
  }

  /** a dan b ga taklif. O'yinchi nomidan hech kim rozi bo'lmaydi: unga faqat taklif ko'rinadi. */
  ask(a: number, b: number, kind: 'peace' | 'pact'): void {
    const s = this.s, key = `${a}>${b}:${kind}`;
    if ((s.asked[key] ?? -99) > this.time - (s.nations[a].human ? 15 : 40)) {
      if (s.nations[a].human) this.events.push({ k: 'refused', a: b, kind });
      return;
    }
    s.asked[key] = this.time;
    const B = s.nations[b];
    if (!B?.alive || B.minor || this.pactOf(a, b)) return;
    if (B.human) {
      if (!s.offers.some((o) => o.from === a && o.kind === kind)) s.offers.push({ id: s.nextId++, from: a, kind, until: this.time + WAR.offerTime });
      return;
    }
    if (this.agrees(B, s.nations[a], kind)) {
      if (kind === 'peace') this.makePeace(a, b); else this.makePact(a, b, WAR.pact);
    } else if (s.nations[a].human) this.events.push({ k: 'refused', a: b, kind });
  }

  private agrees(B: Nation, A: Nation, kind: 'peace' | 'pact'): boolean {
    const ratio = this.might(B) / Math.max(1, this.might(A));
    if (kind === 'pact') return ratio < 1.5 - B.bold * 0.7 || this.s.wars.some((w) => w.a === B.id || w.b === B.id);
    const w = this.warOf(A.id, B.id)!;
    const mine = w.a === B.id ? w.lostA : w.lostB, theirs = w.a === B.id ? w.lostB : w.lostA;
    const land = w.a === B.id ? w.landA : -w.landA;
    const tired = (this.time - w.since) / 200 + Math.max(0, land) / Math.max(300, A.cells);
    return (land < 0 ? 0.35 : -0.1) + (mine > theirs ? 0.25 : 0) + tired + (1 - ratio) * 0.8 > 0.35 + B.bold * 0.3;
  }

  might(n: Nation): number {
    let m = n.ready;
    for (const a of this.s.attacks) if (a.from === n.id) m += a.troops;
    return m + n.pop * 0.05;
  }

  makePeace(a: number, b: number): void {
    const s = this.s, w = this.warOf(a, b);
    if (!w) return;
    s.wars = s.wars.filter((q) => q !== w);
    this.warMap.delete(this.pair(a, b));
    this.recall(a, b);
    s.pacts.push({ a, b, until: this.time + WAR.truce });
    this.events.push({ k: 'peace', a, b });
  }

  private makePact(a: number, b: number, len: number): void {
    if (this.warOf(a, b) || this.pactOf(a, b)) return;
    this.recall(a, b);
    this.s.pacts.push({ a, b, until: this.time + len });
    this.events.push({ k: 'pact', a, b });
  }

  private recall(a: number, b: number): void {
    const s = this.s;
    s.offers = s.offers.filter((o) => !((o.from === a && b === s.player) || (o.from === b && a === s.player)));
    for (const q of s.attacks) if (!q.home && ((q.from === a && q.to === b) || (q.from === b && q.to === a))) q.home = this.time + WAR.retreatTime;
  }

  // ---------- Bir qadam ----------

  step(): void {
    const s = this.s;
    s.tick++;
    const now = this.time;
    this.countAway();
    for (const n of s.nations) if (n.alive) this.economy(n);
    // Hujumlar ro'yxati qadam ichida o'zgarishi mumkin (davlat yo'q bo'lsa), shuning uchun nusxa
    const done = new Set<Attack>();
    for (const a of s.attacks.slice()) {
      if (!s.nations[a.from].alive) continue;
      if (!this.stepAttack(a)) { done.add(a); this.inFront.delete(a.id); }
    }
    if (done.size) s.attacks = s.attacks.filter((a) => !done.has(a));
    const sunk = new Set<Boat>();
    for (const b of s.boats.slice()) if (!this.stepBoat(b)) sunk.add(b);
    if (sunk.size) s.boats = s.boats.filter((b) => !sunk.has(b));

    if (s.tick % 20 === 0) this.census();
    if (s.tick % 10 === 0) {
      for (const c of s.cities) if (c.level < CITY.maxLevel && now > c.grow) { c.level++; c.grow = now + CITY.growEvery * c.level; }
      s.offers = s.offers.filter((o) => o.until > now);
      s.pacts = s.pacts.filter((p) => p.until > now);
    }
    const every = DIFFICULTY[s.opt.difficulty].think;
    for (const n of s.nations) {
      if (!n.alive || n.human || now < n.nextThink) continue;
      n.nextThink = now + every * this.rng.range(0.7, 1.4) * (n.minor ? 2 : 1);
      think(this, n);
    }
    s.rng = this.rng.s;
  }

  private economy(n: Nation): void {
    const x = n.pop;
    const boost = 1 + POP.smallBoost / (1 + (x / POP.smallAt) * (x / POP.smallAt));
    let g = POP.growth * boost * x * (1 - x / n.cap);
    if (g < 0) g = Math.max(g, -x * 0.01);
    n.growth = g;
    n.pop += g * TICK;
    const limit = n.pop * POP.armyShare - this.away[n.id];
    if (n.ready < limit) n.ready = Math.min(limit, n.ready + n.pop * POP.muster * TICK);
    else if (n.ready > n.pop * POP.armyShare) n.ready -= (n.ready - n.pop * POP.armyShare) * 0.02;
    n.income = n.pop * GOLD.perPop + this.towns[n.id] * GOLD.perCity;
    n.gold += n.income * TICK;
  }

  /** Urushdagi askar (har qadamda) va shahar soni (census da) */
  away: Float64Array = new Float64Array(256);
  private towns: Float64Array = new Float64Array(256);

  countAway(): void {
    this.away.fill(0);
    for (const a of this.s.attacks) this.away[a.from] += a.troops;
    for (const b of this.s.boats) this.away[b.from] += b.troops;
  }

  /** Butun xaritani bir marta aylanib, chegara va o'lchamlarni yangilaydi. */
  census(): void {
    const { w, h } = this, s = this.s, o = s.owner, N = s.nations.length + 1, B = this.border.fill(0);
    for (const n of s.nations) { n.x0 = w; n.y0 = h; n.x1 = 0; n.y1 = 0; n.cityCap = 0; }
    for (let y = 0; y < h; y++) for (let x = 0, c = y * w; x < w; x++, c++) {
      const a = o[c];
      if (a) {
        const n = s.nations[a];
        if (x < n.x0) n.x0 = x;
        if (x > n.x1) n.x1 = x;
        if (y < n.y0) n.y0 = y;
        n.y1 = y;
      }
      if (x < w - 1) { const b = o[c + 1]; if (a !== b && this.terrain[c] && this.terrain[c + 1]) { B[a * N + b]++; B[b * N + a]++; } }
      if (y < h - 1) { const b = o[c + w]; if (a !== b && this.terrain[c] && this.terrain[c + w]) { B[a * N + b]++; B[b * N + a]++; } }
    }
    this.towns.fill(0);
    for (const c of s.cities) { this.towns[c.owner]++; s.nations[c.owner].cityCap += CITY.cap[c.level]; }
    for (const n of s.nations) {
      if (!n.alive) continue;
      if (n.cells <= 0) { this.die(n, 0); continue; }
      n.cap = POP.capBase + POP.capScale * Math.pow(Math.max(0, n.fert), POP.capPower) * (n.minor ? 0.8 : 1) + n.cityCap;
      if (!s.over && !n.minor && n.cells > this.world.land * WIN_SHARE) {
        s.over = true;
        this.events.push({ k: 'end', win: n.human, by: n.id });
      }
    }
  }
}

function realmColor(i: number, total: number, shift: number, avoid: number): number {
  // Oltin nisbat bo'yicha tus: qo'shni raqamlar bir-biriga o'xshamaydi
  for (let k = 0; ; k++) {
    const hue = (shift + (i + k * total) * 0.618034) % 1;
    const c = hsl(hue, [0.46, 0.36, 0.54][i % 3], [0.42, 0.5, 0.36][(i >> 1) % 3]);
    const d = Math.abs((c >> 16) - (avoid >> 16)) + Math.abs(((c >> 8) & 255) - ((avoid >> 8) & 255)) + Math.abs((c & 255) - (avoid & 255));
    if (d > 90 || k > 6) return c;
  }
}

export function hsl(h: number, s: number, l: number): number {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}

export const realmsLeft = (s: SimState) => s.nations.filter((n) => n.alive && !n.minor).length;
export const realmsTotal = (o: SimOptions) => SIZES[o.size].realms + 1;
