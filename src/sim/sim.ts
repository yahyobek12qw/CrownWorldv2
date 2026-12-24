import {
  CITY, DIFFICULTY, FERTILITY, GOLD, MARCH, PAY, POP, POST, REIGN, SITE, SIZES, T, TERRAIN_COST, TICK, TRUCE, VASSAL, WAR, WIN_SHARE,
  type Building, type Rule, type SiteKind, type SizeId,
} from '../config';
import { think } from './ai';
import { newHeap, pop, push, type Heap } from './heap';
import { allies, broken, disband, fadeTrust, feel, joinLeague, leagueAgainst, mayJoin, stepLeague, trustOf, vowed, type League, type Memory } from './league';
import { checkSupply, depart, desert, embark, homeward, stepMarches, turnMarch, walkHome, type March } from './march';
import { absorbPockets } from './pockets';
import { NO_PERKS, perksOf, placeSites, type Perks, type Site } from './sites';
import { build, growCities, stepTrade, type Road, type Trader } from './trade';
import { minorName, realmName, townName } from './names';
import { able, canRise, rise, watchFall, type Fall } from './rise';
import { hashSeed, Rng } from './rng';
import type { StoryState } from '../story/types';
import type { World } from './worldgen';
import type { OldType } from './worldgen4';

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
  /** kimga bo'ysunadi (0 = mustaqil) */
  lord: number;
  /** bo'ysungan davlat shu vaqtgacha mustaqil bo'la olmaydi */
  bound?: number;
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
  /** strelkaning boshlanish nuqtasi: berilgan bo'lsa, front shu yerdan (tx, ty) gacha bo'lgan chiziq bo'ylab yoriladi */
  fx?: number;
  fy?: number;
  /** hujumning eng qizigan joyi: askarlar shu yerda to'planib ko'rinadi */
  hx: number;
  hy: number;
  river: boolean;
  /** 0 = hujumda, > 0 = shu vaqtda uyga yetib boradi */
  home: number;
  /** shu vaqtgacha desant sekin siljiydi */
  beach?: number;
  /** qo'shin yangi joyga ko'chayapti: shu vaqtgacha jang qilmaydi */
  wait?: number;
  /** o'z shaharlaridan uzilib qolgan vaqti */
  cut?: number;
  /** o'ralib qolgani haqida o'yinchiga aytilgan */
  told?: boolean;
  /** nishon oxirgi marta qachon tanlangan: eski buyruq bilan yetib kelgan kuch uni o'zgartirmaydi */
  aim?: number;
}
/** Chegaraga joylashtirilgan qo'riqchi qo'shin */
export interface Post { id: number; owner: number; cell: number; troops: number; cut?: number }
/** O'yinchiga hujum tayyorgarligi: vaqti kelguncha qo'shin to'planadi va o'yinchi ogohlantiriladi */
export interface Plot { from: number; to: number; cell: number; at: number; sea: boolean; /** shu noyob joy uchun */ site?: SiteKind }

export interface Boat {
  id: number;
  from: number;
  troops: number;
  path: number[];
  pos: number;
  target: number; // tushadigan quruqlik katagi
  back: boolean;
}

export interface City {
  cell: number; owner: number; name: string; level: number; capital: boolean;
  pop: number;
  /** shu yerda ko'pi bilan qancha odam yashay oladi */
  room: number;
  /** qamalga chidami, askar hisobida */
  hold: number;
  /** oxirgi marta hujumga uchragan vaqti */
  hit: number;
  ruin: boolean;
  /** bino -> qurilishi tugaydigan vaqt */
  b: Partial<Record<Building, number>>;
  /** dengiz va daryo yaqinidagi katak, -1 = yo'q */
  sea: number;
  river: number;
  next: number;
}
export interface War { a: number; b: number; since: number; last: number; lostA: number; lostB: number; landA: number; minor: boolean }
export type OfferKind = 'peace' | 'pact' | 'submit' | 'demand' | 'league';
export interface Offer { id: number; from: number; kind: OfferKind; until: number }
export interface PastWar { foe: number; lostMine: number; lostTheirs: number; land: number; until: number }

export type SimEvent =
  | { k: 'war'; a: number; b: number }
  | { k: 'peace'; a: number; b: number }
  | { k: 'pact'; a: number; b: number }
  | { k: 'pactEnd'; a: number; b: number }
  | { k: 'vassal'; v: number; lord: number }
  | { k: 'free'; v: number; lord: number }
  /** why: angry = yeri uchun qasos olmoqchi, league = ittifoq bilan birga jang qilyapti, trust = ishonmaydi */
  | { k: 'refused'; a: number; kind: OfferKind; why?: Refusal }
  | { k: 'dead'; n: number; by: number }
  | { k: 'attacked'; by: number }
  | { k: 'plot'; by: number; to: number; cell: number; sec: number; sea: boolean; site?: SiteKind }
  | { k: 'site'; cell: number; kind: SiteKind; by: number; from: number }
  | { k: 'plotOff'; by: number }
  | { k: 'danger'; by: number; cell: number }
  | { k: 'fleet'; by: number; cell: number }
  | { k: 'postLost'; cell: number }
  | { k: 'city'; cell: number; owner: number }
  | { k: 'cityTaken'; cell: number; by: number; from: number; ruin: boolean; loot: number }
  | { k: 'built'; cell: number; what: Building }
  | { k: 'trade'; cell: number; gold: number }
  | { k: 'pocket'; n: number }
  | { k: 'river'; from: number; to: number; cell: number }
  | { k: 'beach'; by: number; cell: number }
  /** full: qo'shinning faqat shuncha qismi sig'di */
  | { k: 'sail'; sec: number; full?: number }
  | { k: 'battle'; cell: number; killed: number; lost: number; from: number; to: number }
  | { k: 'spent'; to: number }
  | { k: 'landed'; to: number }
  /** Raqib tobelari bilan birga yerning shuncha ulushini (REIGN.warn) oldi */
  | { k: 'reign'; n: number; share: number }
  /** Qo'shin (post: qo'riqchi) o'z shaharlaridan uzilib, o'ralib qoldi */
  | { k: 'cut'; from: number; to: number; cell: number }
  /** O'yinchi xazinasi bo'sh: askar tarqalyapti */
  | { k: 'broke' }
  /** on davlatiga qarshi ittifoq tuzildi, sec soniyadan keyin birga urush ochadi */
  | { k: 'league'; on: number; crew: number[]; sec: number }
  | { k: 'leagueEnd'; on: number; crew: number[] }
  /** a davlati b bilan shartnomani buzdi */
  | { k: 'betray'; a: number; b: number }
  /** O'yinchi davlati quladi (dead) yoki qulash oldida */
  | { k: 'fallen'; by: number; dead: boolean }
  | { k: 'rise'; cell: number; from: number }
  | { k: 'end'; win: boolean; by: number }
  | { k: 'note'; code: NoteCode };
export type Refusal = 'angry' | 'league' | 'trust';
export type NoteCode =
  | 'sea' | 'own' | 'pact' | 'noTroops' | 'noWay' | 'boats' | 'poor' | 'cityNear' | 'cityLand' | 'taken' | 'noCoast' | 'cityBusy' | 'vassals' | 'postOwn' | 'postMax' | 'siteNear' | 'siteStart' | 'cut';

export interface SimOptions {
  seed: string; size: SizeId; difficulty: number; name: string; color: number;
  /** Faqat 1.0 gacha saqlangan o'yinlarda bor: dunyosi eski qoida bilan quriladi */
  type?: OldType;
  /** O'yinchi gerbi (public/art/crests.webp dagi o'rni). Hisobga ta'siri yo'q */
  crest?: number;
  /** Partiya boshlangan vaqt: saqlovda ikki partiyani ajratadi (1.9 dan). Hisobga ta'siri yo'q */
  born?: number;
  /** Davlat va beklik soni; berilmasa, hajmga qarab */
  realms?: number; minors?: number;
  /** O'chirib qo'yilgan 2.0 qoidalari */
  off?: Rule[];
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
  /** oxirgi urush vaqti: juftlik -> vaqt */
  grudge: Record<number, number>;
  past: PastWar[];
  roads: Road[];
  traders: Trader[];
  posts: Post[];
  plots: Plot[];
  sites: Site[];
  /** shahar -> oxirgi ogohlantirish vaqti */
  warned: Record<number, number>;
  /** davlat -> tobelari bilan birga egallagan yeri haqida nechta ogohlantirish berilgan. 1.9 gacha saqlovda yo'q */
  reign?: Record<number, number>;
  /** Shaharlardan frontga (yoki orqaga) ketayotgan qo'shinlar. Bu va quyidagilar 2.0 dan */
  marches: March[];
  /** a * 256 + b: a davlati b haqida nimani eslaydi */
  trust?: Record<number, Memory>;
  /** hujum qilmaslik shartnomasi qachongacha edi: juftlik -> vaqt */
  vows?: Record<number, number>;
  league?: League;
  /** keyingi ittifoq shu vaqtdan oldin tuzilmaydi */
  leagueRest?: number;
  fall?: Fall;
  nextId: number;
  player: number;
  over: boolean;
  /** Syujet holati. Hisob uni o'qimaydi, faqat saqlovda birga yuradi. */
  story?: StoryState;
}

export type Command =
  | { t: 'start'; cell: number }
  /** from: strelka shu katakdan tortilgan, qo'shin shu yo'ldan yuradi */
  | { t: 'attack'; cell: number; share: number; from?: number }
  /** Yurishdagi qo'shinni yangi askar qo'shmasdan boshqa tomonga burish */
  | { t: 'steer'; id: number; cell: number }
  | { t: 'retreat'; id: number }
  | { t: 'post'; cell: number; share: number }
  | { t: 'unpost'; id: number }
  | { t: 'fleet'; cell: number; share: number }
  | { t: 'ask'; to: number; kind: OfferKind }
  | { t: 'break'; to: number }
  /** Hujum qilmaslik shartnomasini muddatidan oldin buzish */
  | { t: 'renounce'; to: number }
  /** Yengilgan o'yinchi: eski yurtida qo'zg'olon ko'tarish yoki taslim bo'lish */
  | { t: 'rise' }
  | { t: 'yield' }
  /** 2.0 qoidalarini partiya o'rtasida ham o'chirib yoqish */
  | { t: 'rules'; off: Rule[] }
  | { t: 'build'; cell: number; what: Building }
  | { t: 'rebuild'; cell: number }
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
  /** shahar o'zagidagi katak -> shahar */
  private core = new Map<number, City>();
  private off: Set<Rule>;
  /** xaroba turgan katak -> shu xaroba: u yer bilan birga yangi egasiga o'tadi */
  private ruins = new Map<number, City>();
  private inFront = new Map<number, Set<number>>();
  private warMap = new Map<number, War>();
  private names = new Set<string>();

  constructor(readonly world: World, opt: SimOptions, saved?: SimState) {
    this.w = world.w;
    this.h = world.h;
    this.terrain = world.terrain;
    this.fort = new Uint8Array(world.w * world.h);
    this.off = new Set(opt.off);
    if (saved) {
      this.s = upgrade(saved);
      this.rng = new Rng(saved.rng);
      // 0.9 va undan eski saqlovda noyob joylar yo'q: ular shu dunyoning o'zidan topiladi
      if (!saved.sites) { saved.sites = placeSites(world, saved.cities.map((c) => c.cell)); for (const q of saved.sites) q.owner = saved.owner[q.cell]; }
      for (const n of saved.nations) this.names.add(n.name);
      for (const c of saved.cities) if (!c.next) this.survey(c);
      for (const c of saved.cities) {
        this.names.add(c.name);
        // 1.8 va undan eski saqlovda xarobaning egasi eskirib qolgan bo'lishi mumkin
        if (c.ruin) { this.ruins.set(c.cell, c); c.owner = saved.owner[c.cell] || c.owner; } else this.markFort(c);
      }
      for (const a of saved.attacks) this.inFront.set(a.id, new Set(a.front.v));
      for (const w of saved.wars) this.warMap.set(this.pair(w.a, w.b), w);
    } else {
      this.rng = new Rng(hashSeed(opt.seed + '|sim'));
      this.s = {
        opt, tick: 0, rng: this.rng.s, owner: new Uint8Array(world.w * world.h), nations: [], attacks: [], boats: [],
        cities: [], wars: [], pacts: [], offers: [], asked: {}, grudge: {}, past: [], roads: [], traders: [], posts: [], plots: [], sites: placeSites(world), warned: {}, marches: [], nextId: 1, player: 0, over: false,
      };
      this.setup();
    }
    const N = this.s.nations.length + 1;
    this.border = new Int32Array(N * N);
    this.tune();
    this.census();
  }

  get time(): number { return this.s.tick * TICK; }
  /** 2.0 qoidasi shu partiyada yoqilganmi */
  on(r: Rule): boolean { return !this.off.has(r); }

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
    const fair = world.land / (world.minorStarts.length + world.realmStarts.length * 1.5);
    for (const cell of world.minorStarts) {
      const n = this.nation(s.nations.length, minorName(rng, this.names), 0xe9e3b8, true);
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
      bold: 0, nextThink: this.rng.range(0, 4), lastWar: 0, want: 0, lord: 0, x0: this.w, y0: this.h, x1: 0, y1: 0,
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

  addCity(cell: number, n: Nation, capital: boolean): void {
    const c: City = {
      cell, owner: n.id, name: townName(this.rng, this.names), level: 1, capital, pop: capital ? CITY.capital : CITY.start,
      room: 0, hold: 0, hit: -99, ruin: false, b: {}, sea: -1, river: -1, next: this.time + this.rng.range(4, 14),
    };
    this.survey(c);
    c.hold = holdOf(c, this.time);
    this.s.cities.push(c);
    this.markFort(c);
  }

  /** Shahar atrofidagi unumdorlik, dengiz va daryoni o'lchaydi */
  survey(c: City): void {
    const cx = c.cell % this.w, cy = (c.cell / this.w) | 0, R = 12;
    let fert = 0, sd = 99, rd = 99;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = cx + dx, y = cy + dy, d = dx * dx + dy * dy;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || d > R * R) continue;
      const k = y * this.w + x;
      fert += FERTILITY[this.terrain[k]];
      if (d < 50 && d < sd && this.world.sea[k]) { sd = d; c.sea = k; }
      if (d < 50 && d < rd && this.terrain[k] === T.RIVER) { rd = d; c.river = k; }
    }
    c.room = 4500 + fert * 36;
  }

  private markFort(city: City): void {
    if (city.ruin) this.ruins.set(city.cell, city); else this.ruins.delete(city.cell);
    const cx = city.cell % this.w, cy = (city.cell / this.w) | 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const x = cx + dx, y = cy + dy, d = dx * dx + dy * dy;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || d > 26) continue;
      const c = y * this.w + x;
      this.fort[c] = city.ruin ? 0 : d <= 4 ? 2 : 1;
      if (d > 4) continue;
      if (city.ruin) this.core.delete(c); else this.core.set(c, city);
    }
  }

  /** Shu katak davlatning tayanchimi: shahar o'zagi yoki beklik markazi. Qo'shin shu yerdan chiqadi va shu yerga qaytadi */
  baseAt(c: number, id: number): boolean {
    if (this.fort[c] === 2) { const q = this.core.get(c); if (q) return q.owner === id; }
    return this.s.nations[id].minor && c === this.s.nations[id].capital;
  }

  // ---------- Buyruqlar ----------

  command(c: Command): void {
    const s = this.s;
    const me = s.nations[s.player];
    if (c.t === 'start') {
      if (me.alive || s.tick > 0) return;
      if (!this.terrain[c.cell] || this.terrain[c.cell] === T.RIVER) return this.note('sea');
      if (s.owner[c.cell]) return this.note('taken');
      if (this.siteNear(c.cell, SITE.start)) return this.note('siteStart');
      this.settle(me, c.cell, 7);
      this.census();
      return;
    }
    if (c.t === 'rules') { this.switch(c.off); return; }
    if (c.t === 'rise') { if (!s.over && canRise(this)) rise(this); return; }
    if (c.t === 'yield') { if (!s.over && s.fall && (s.fall.dead || s.fall.told)) this.lost(s.fall.by); return; }
    if (!me.alive) return;
    switch (c.t) {
      case 'attack': {
        const err = this.order(me, c.cell, Math.floor(me.ready * Math.min(1, Math.max(0, c.share))), c.from);
        if (err) this.note(err);
        break;
      }
      case 'steer': {
        const err = this.steer(me, c.id, c.cell);
        if (err) this.note(err);
        break;
      }
      case 'retreat': {
        const a = s.attacks.find((q) => q.id === c.id && q.from === me.id);
        if (a && !a.home) homeward(this, a);
        const m = s.marches.find((q) => q.id === c.id && q.from === me.id);
        if (m && !m.back) turnMarch(m);
        const b = s.boats.find((q) => q.id === c.id && q.from === me.id);
        if (b && !b.back) this.turnBack(b);
        break;
      }
      case 'fleet': {
        const err = this.sail(me, c.cell, Math.floor(me.ready * Math.min(1, Math.max(0, c.share))));
        if (err) this.note(err);
        break;
      }
      case 'post': {
        const err = this.station(me, c.cell, Math.floor(me.ready * Math.min(1, Math.max(0, c.share))));
        if (err) this.note(err);
        break;
      }
      case 'unpost': {
        const p = s.posts.find((q) => q.id === c.id && q.owner === me.id);
        if (p) { me.ready += p.troops; s.posts = s.posts.filter((q) => q !== p); }
        break;
      }
      case 'ask': this.ask(me.id, c.to, c.kind); break;
      case 'break': if (me.lord === c.to) this.rebel(me); break;
      case 'renounce': this.renounce(me.id, c.to); break;
      case 'build': {
        const city = s.cities.find((q) => q.cell === c.cell && q.owner === me.id);
        const err = city ? build(this, city, c.what) : 'cityLand';
        if (err) this.note(err);
        break;
      }
      case 'rebuild': {
        const city = s.cities.find((q) => q.cell === c.cell && q.owner === me.id && q.ruin), err = city && this.restore(me, city);
        if (err) this.note(err);
        break;
      }
      case 'answer': {
        const o = s.offers.find((q) => q.id === c.id);
        if (!o) return;
        s.offers = s.offers.filter((q) => q !== o);
        if (!c.yes) return;
        if (o.kind === 'league') joinLeague(this, me.id); else this.seal(o.from, me.id, o.kind);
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
    return Math.round((n.founded < p.length ? p[n.founded] : p[p.length - 1] + (n.founded - p.length + 1) * CITY.priceStep) * this.perk(n.id).price);
  }

  found(n: Nation, cell: number): NoteCode | null {
    const t = this.terrain[cell];
    if (this.s.owner[cell] !== n.id) return 'cityLand';
    if (t === T.RIVER || t === T.MOUNTAIN || t === T.SNOW) return 'cityLand';
    if (this.cityNear(cell)) return 'cityNear';
    if (this.siteNear(cell)) return 'siteNear';
    const price = this.cityPrice(n);
    if (n.gold < price) return 'poor';
    n.gold -= price;
    n.founded++;
    this.addCity(cell, n, false);
    this.events.push({ k: 'city', cell, owner: n.id });
    return null;
  }

  /** O'z yeridagi xarobani tiklaydi: u yana kichik qishloqdan boshlanadi */
  restore(n: Nation, city: City): NoteCode | null {
    const price = this.restorePrice(n);
    if (n.gold < price) return 'poor';
    n.gold -= price;
    Object.assign(city, { ruin: false, pop: CITY.start, level: 1, b: {}, hit: -99, next: this.time + 5 });
    city.hold = holdOf(city, this.time);
    this.markFort(city);
    this.events.push({ k: 'city', cell: city.cell, owner: n.id });
    return null;
  }
  restorePrice(n: Nation): number { return Math.round(CITY.rebuild * this.perk(n.id).price); }

  cityNear(cell: number): boolean {
    const x = cell % this.w, y = (cell / this.w) | 0;
    return this.s.cities.some((c) => {
      const dx = (c.cell % this.w) - x, dy = ((c.cell / this.w) | 0) - y;
      return dx * dx + dy * dy < CITY.gap * CITY.gap;
    });
  }

  // ---------- Noyob joylar ----------

  private perks: Perks[] = [];
  /** Noyob joylar foydasi va daraja: past darajada raqiblar (beklik emas) sekinroq o'sadi */
  private tune(): void {
    const s = this.s, k = DIFFICULTY[s.opt.difficulty].rival;
    this.perks = perksOf(s.sites, s.nations.length + 1);
    if (k !== 1) for (const n of s.nations) if (!n.human && !n.minor) { const p = this.perks[n.id]; p.grow *= k; p.cap *= k; p.income *= k; p.muster *= k; }
  }
  perk(id: number): Readonly<Perks> { return this.perks[id] ?? NO_PERKS; }
  siteNear(cell: number, r = SITE.clear): boolean { return this.s.sites.some((q) => this.gap(q.cell, cell) < r); }
  /** Joy kimning yerida qolganini tekshiradi, egasi almashsa foydani ko'chiradi */
  private checkSites(): void {
    const s = this.s;
    let moved = false;
    for (const q of s.sites) {
      const now = s.owner[q.cell];
      if (now === q.owner) continue;
      if (now === s.player || q.owner === s.player) this.events.push({ k: 'site', cell: q.cell, kind: q.kind, by: now, from: q.owner });
      q.owner = now;
      moved = true;
    }
    if (moved) this.tune();
  }

  /** Bitta bosish: quruqlikdan yoki, chegara bo'lmasa, dengizdan hujum. at: qo'shin shahardan emas, shu katakdan chiqadi */
  order(n: Nation, cell: number, troops: number, from = -1, at = -1): NoteCode | null {
    const s = this.s;
    if (!this.terrain[cell]) return 'sea';
    const to = s.owner[cell];
    if (to === n.id) return 'own';
    if (to && this.pactOf(n.id, to)) return 'pact';
    if (troops < 10) return 'noTroops';
    const same = s.attacks.find((a) => a.from === n.id && a.to === to && !a.home);
    const reach = same && to ? true : this.touches(n, cell, to);
    if (reach || (to && this.scanFront(n.id, to, null) > 0)) {
      if (this.on('march')) return depart(this, n, to, troops, cell, from, at);
      n.ready -= troops;
      this.attack(n.id, to, troops, cell, from);
      return null;
    }
    return this.sail(n, cell, troops);
  }

  /** Yurishdagi qo'shin turgan joyidan yangi nuqtaga buriladi. Nuqta boshqa davlatda bo'lsa, shu qo'shinning o'zi o'sha yerga o'tadi. */
  steer(n: Nation, id: number, cell: number): NoteCode | null {
    const s = this.s, a = s.attacks.find((q) => q.id === id && q.from === n.id && !q.home);
    if (!a) return null; // strelka tortilguncha jang tugab qolgan
    if (!this.terrain[cell]) return 'sea';
    const to = s.owner[cell], tail = Math.round(a.hy) * this.w + Math.round(a.hx);
    if (to === n.id) return 'own';
    if (to === a.to && (to || this.touches(n, cell, 0))) {
      const x = a.hx, y = a.hy;
      this.point(a, cell, tail);
      a.aim = this.time;
      // Uzoqdagi yangi joyga ko'chish vaqt oladi
      const far = Math.hypot(a.hx - x, a.hy - y);
      if (this.on('march') && far > 8) a.wait = this.time + far / MARCH.speed;
      return null;
    }
    n.ready += a.troops;
    const err = this.order(n, cell, a.troops, tail, tail);
    if (err) { n.ready -= a.troops; return err; }
    s.attacks = s.attacks.filter((q) => q !== a);
    this.inFront.delete(a.id);
    return null;
  }

  /** Dengiz orqali hujum */
  sail(n: Nation, cell: number, troops: number, most = Infinity): NoteCode | null {
    const s = this.s, to = s.owner[cell];
    if (!this.terrain[cell]) return 'sea';
    if (to === n.id) return 'own';
    if (to && this.pactOf(n.id, to)) return 'pact';
    if (troops < 10) return 'noTroops';
    if (s.boats.filter((b) => b.from === n.id).length >= WAR.maxBoats) return 'boats';
    const want = troops, ship = this.on('port') ? embark(this, n, troops) : null;
    let trip = this.searoute(n.id, cell, to, ship?.gates);
    if (ship) {
      // Portdan yo'l bo'lmasa, yaqin qirg'oqdan qayiq ketadi
      if (!trip && ship.gates) { trip = this.searoute(n.id, cell, to); ship.troops = Math.min(ship.troops, ship.raft); ship.gold = 0; }
      troops = ship.troops;
    }
    if (!trip || trip.path.length > most) return 'noWay';
    if (ship) n.gold -= ship.gold;
    n.ready -= troops;
    s.boats.push({ id: s.nextId++, from: n.id, troops, path: trip.path, pos: 0, target: trip.land, back: false });
    if (to === s.player && !n.human) this.events.push({ k: 'fleet', by: n.id, cell: trip.land });
    if (n.human) this.events.push({ k: 'sail', sec: Math.ceil(trip.path.length / WAR.boatSpeed), ...(troops < want - 1 && { full: troops }) });
    return null;
  }

  // ---------- Qo'riqchi ----------

  station(n: Nation, cell: number, troops: number): NoteCode | null {
    const s = this.s;
    if (s.owner[cell] !== n.id) return 'postOwn';
    if (troops < 10) return 'noTroops';
    const mine = s.posts.filter((p) => p.owner === n.id), near = mine.find((p) => this.gap(p.cell, cell) <= POST.merge);
    if (!near && mine.length >= POST.max) return 'postMax';
    n.ready -= troops;
    if (near) near.troops += troops; else s.posts.push({ id: s.nextId++, owner: n.id, cell, troops });
    return null;
  }
  gap(a: number, b: number): number { return Math.hypot((a % this.w) - (b % this.w), ((a / this.w) | 0) - ((b / this.w) | 0)); }

  /** Shu katakni qo'riqlayotgan eng kuchli qo'riqchi */
  private guard(c: number, owner: number): Post | null {
    let best: Post | null = null;
    for (const p of this.s.posts) if (p.owner === owner && p.troops >= 1 && (!best || p.troops > best.troops) && this.gap(p.cell, c) <= POST.radius) best = p;
    return best;
  }

  /** Yeri qo'ldan ketgan qo'riqchi ichkariga chekinib, o'sha yerda turadi. Chekinadigan joy bo'lmasa, yarmi omon qoladi. */
  private checkPosts(): void {
    const s = this.s;
    s.posts = s.posts.filter((p) => {
      const held = s.owner[p.cell] === p.owner;
      if (held && p.troops >= 1) return true;
      const n = s.nations[p.owner], back = !held && n.alive && p.troops >= 20 ? this.fallback(p) : -1;
      if (back >= 0) { p.cell = back; return true; }
      if (n.alive && p.troops >= 1) { n.ready += p.troops / 2; n.pop = Math.max(50, n.pop - p.troops / 2); }
      if (n.human) this.events.push({ k: 'postLost', cell: p.cell });
      return false;
    });
  }

  private fallback(p: Post): number {
    const { w, h } = this, o = this.s.owner, cx = p.cell % w, cy = (p.cell / w) | 0;
    let best = -1, top = 0;
    for (let dy = -9; dy <= 9; dy += 3) for (let dx = -9; dx <= 9; dx += 3) {
      const x = cx + dx, y = cy + dy;
      if (x < 4 || y < 4 || x >= w - 4 || y >= h - 4 || o[y * w + x] !== p.owner) continue;
      let v = 1;
      for (const d of [-4, 4, -4 * w, 4 * w]) if (o[y * w + x + d] === p.owner) v++;
      if (v > top) { top = v; best = y * w + x; }
    }
    return best;
  }

  /** Dushman o'yinchi shahriga yaqinlashsa, bir marta ogohlantiradi */
  private watch(): void {
    const s = this.s;
    for (const a of s.attacks) if (a.to === s.player && !a.home && a.troops > 100) for (const c of s.cities) {
      if (c.owner !== s.player || c.ruin || this.time - (s.warned[c.cell] ?? -999) < 60) continue;
      if (Math.hypot((c.cell % this.w) - a.hx, ((c.cell / this.w) | 0) - a.hy) > 24) continue;
      s.warned[c.cell] = this.time;
      this.events.push({ k: 'danger', by: a.from, cell: c.cell });
    }
  }

  // ---------- Hujum ----------

  /** id: yetib kelgan qo'shin yo'ldagi raqami bilan jangga kiradi */
  attack(from: number, to: number, troops: number, cell: number, tail = -1, id = 0): Attack {
    const s = this.s;
    if (to) this.declare(from, to);
    let a = s.attacks.find((q) => q.from === from && q.to === to && !q.home);
    if (a) {
      a.troops += troops;
      a.sent += troops;
      a.tx = cell % this.w;
      a.ty = (cell / this.w) | 0;
      delete a.fx;
      delete a.fy;
    } else {
      a = {
        id: id || s.nextId++, from, to, troops, sent: troops, killed: 0, lost: 0, taken: 0, front: newHeap(),
        tx: cell % this.w, ty: (cell / this.w) | 0, hx: -1, hy: 0, river: false, home: 0,
      };
      s.attacks.push(a);
      this.inFront.set(a.id, new Set());
      if (to === s.player) this.events.push({ k: 'attacked', by: from });
    }
    if (tail >= 0) { this.point(a, cell, tail); return a; }
    this.scanFront(from, to, a);
    if (a.hx < 0) { this.head(a); this.inFront.get(a.id)!.clear(); a.front = newHeap(); this.scanFront(from, to, a); }
    return a;
  }

  /** Strelka: front tail dan cell gacha chiziq bo'ylab yangidan tuziladi, qo'shin shu chiziq chegarani kesgan joyda to'planadi */
  private point(a: Attack, cell: number, tail: number): void {
    const { w } = this;
    a.tx = cell % w; a.ty = (cell / w) | 0;
    a.fx = tail % w; a.fy = (tail / w) | 0;
    this.inFront.get(a.id)!.clear();
    a.front = newHeap();
    this.scanFront(a.from, a.to, a);
    let bd = 1e12;
    a.hx = a.tx; a.hy = a.ty;
    for (const c of a.front.v) {
      const x = c % w, y = (c / w) | 0, d = this.aside(a, x, y) * 4 + Math.hypot(x - a.fx, y - a.fy);
      if (d < bd) { bd = d; a.hx = x; a.hy = y; }
    }
  }

  /** Nuqta strelka chizig'idan qancha chetda */
  private aside(a: Attack, x: number, y: number): number {
    const fx = a.fx!, fy = a.fy!, vx = a.tx - fx, vy = a.ty - fy, k = Math.max(0, Math.min(1, ((x - fx) * vx + (y - fy) * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(x - fx - vx * k, y - fy - vy * k);
  }

  /** Hujum boshi: bosilgan nuqtaga eng yaqin front katagi */
  private head(a: Attack): void {
    let bd = 1e12;
    a.hx = a.tx; a.hy = a.ty;
    for (const c of a.front.v) {
      const x = c % this.w, y = (c / this.w) | 0, d = (x - a.tx) ** 2 + (y - a.ty) ** 2;
      if (d < bd) { bd = d; a.hx = x; a.hy = y; }
    }
  }

  /** `to` ning `from` ga tegib turgan kataklarini topadi; a berilsa, frontga qo'shadi. */
  scanFront(from: number, to: number, a: Attack | null): number {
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
    // Kuch bosilgan joyga to'planadi: urushda bu ancha kuchli seziladi
    // Masofa hujum boshidan hisoblanadi, shuning uchun uzoqdagi nuqtaga ham tor yo'lak ochiladi
    const lead = a.to && a.hx >= 0 ? Math.hypot(a.hx - a.tx, a.hy - a.ty) : 0;
    const far = Math.max(0, Math.sqrt(dx * dx + dy * dy) - lead);
    let bias = a.to ? 0.5 + Math.min(4, far / 20) : 0.55 + Math.min(1.8, far / 50);
    // Strelka: chiziq bo'ylab yo'lak tez ochiladi, qo'shin qancha katta bo'lsa, yo'lak shuncha keng
    if (a.fx !== undefined) {
      const off = Math.max(0, this.aside(a, x, y) - Math.min(WAR.lane[1], WAR.lane[0] + Math.sqrt(a.troops) / 12));
      bias = a.to ? 0.5 + Math.min(4, off / 6) : 0.55 + Math.min(2.6, off / 10);
    }
    const base = a.to ? WAR.enemyDelay * this.pressure(a) : WAR.emptyDelay;
    // Uch tomoni o'ralgan katak tez tushadi: front tekis siljiydi
    const g = a.to ? this.guard(c, a.to) : null;
    const slow = (g ? 1 + Math.min(3.5, (g.troops * POST.bonus) / Math.max(1, a.troops * 0.5)) : 1) * (a.beach && this.time < a.beach ? WAR.beach : 1);
    const speed = this.perk(a.from).pace / (a.to ? this.perk(a.to).guard : 1);
    const wait = (base * slow * TERRAIN_COST[this.terrain[c]] * bias * this.rng.range(0.6, 1.4)) / ((0.5 + around * 0.5) * speed);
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
    if (a.wait) { if (now < a.wait) return true; delete a.wait; }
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
        let cost = WAR.emptyCost * terr;
        if (a.to) {
          const wall = this.fort[c] === 2 ? 2.2 : this.fort[c] === 1 ? 1.4 : 1;
          const m = a.troops / F, g = this.guard(c, a.to), dg = g ? (g.troops * POST.bonus) / POST.width : 0, d = D / F + dg;
          const city = this.core.get(c);
          if (city && city.owner === a.to) {
            city.hit = now;
            if (city.hold > 0) {
              // Qamal: devor qulamaguncha shahar o'zagi olinmaydi
              const blow = Math.min(a.troops, 1 + a.troops * 0.0003);
              city.hold -= blow;
              this.lose(a, A, blow);
              if (a.troops < 1) return this.finish(a, false);
              set.add(c);
              push(f, now + this.rng.range(0.7, 1.3), c);
              continue;
            }
          }
          // Yo'qotish ikki tomonda deyarli teng, katta qo'shin faqat biroz yutadi
          cost = (0.4 * terr + WAR.attrition * terr * wall * Math.pow(d, 0.75) * Math.pow(m, 0.25)) * this.perk(a.to).guard;
          // Qo'riqchi bor joyda zarbani asosan o'zi qabul qiladi
          const part = g ? dg / d : 0, hit = Math.min(WAR.attrition * Math.sqrt(m * d) + 0.3, cost * WAR.most);
          if (g) {
            const q = Math.min(g.troops, (hit * part) / Math.sqrt(POST.bonus));
            g.troops -= q;
            a.killed += q;
            B.pop = Math.max(50, B.pop - q);
            this.tally(a.to, a.from, q);
          }
          this.kill(a, B, Math.min(hit * (1 - part), this.garrison(a)));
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

  lose(a: Attack, A: Nation, n: number): void {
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
    if (!walkHome(this, a)) A.ready += Math.max(0, a.troops);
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
    const cx = c % this.w, cy = (c / this.w) | 0;
    const pull = (cx - a.tx) ** 2 + (cy - a.ty) ** 2 < (a.hx - a.tx) ** 2 + (a.hy - a.ty) ** 2 && (a.fx === undefined || this.aside(a, cx, cy) < WAR.lane[1]) ? 0.4 : 0.01;
    a.hx += (cx - a.hx) * pull;
    a.hy += (cy - a.hy) * pull;
    if (a.to && !a.river && this.terrain[c] === T.RIVER) {
      a.river = true;
      if (A.human || B.human) this.events.push({ k: 'river', from: a.from, to: a.to, cell: c });
    }
    this.give(c, a.from);
    if (this.fort[c] === 2) {
      const city = s.cities.find((q) => q.cell === c);
      if (city) this.takeCity(city, a.from, a.to);
    }
    // Poytaxti yo'q, qo'shini tugagan mayda qoldiq taslim bo'ladi
    if (a.to && B.alive && (B.cells < 12 || (B.cells < 220 && s.owner[B.capital] !== B.id && B.ready < 60))) this.annex(B, a.from);
  }

  private takeCity(city: City, by: number, from: number): void {
    const A = this.s.nations[by];
    city.owner = by;
    if (!city.ruin) {
      const loot = Math.round(city.pop * 0.03);
      A.gold += loot;
      city.pop *= CITY.sack;
      city.level = levelOf(city.pop);
      for (const k of Object.keys(city.b) as Building[]) if (city.b[k]! > this.time || k === 'walls') delete city.b[k];
      if (city.pop < CITY.ruinBelow) { city.ruin = true; city.pop = 0; city.level = 1; city.b = {}; this.markFort(city); }
      city.hold = holdOf(city, this.time) * 0.4;
      city.hit = -99;
      this.events.push({ k: 'cityTaken', cell: city.cell, by, from, ruin: city.ruin, loot });
    }
    if (!city.capital) return;
    city.capital = false;
    const next = this.s.cities.filter((q) => q.owner === from && !q.ruin).sort((p, q) => q.pop - p.pop)[0];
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
    s.marches = s.marches.filter((q) => q.from !== B.id);
    s.posts = s.posts.filter((q) => q.owner !== B.id);
    s.plots = s.plots.filter((q) => q.from !== B.id && q.to !== B.id);
    s.offers = s.offers.filter((q) => q.from !== B.id);
    s.traders = s.traders.filter((q) => q.owner !== B.id);
    for (const n of s.nations) if (n.lord === B.id) n.lord = 0;
    B.lord = 0;
    s.pacts = s.pacts.filter((q) => q.a !== B.id && q.b !== B.id);
    for (const w of s.wars.slice()) if (w.a === B.id || w.b === B.id) this.endWar(w);
    if (!B.minor || by === s.player) this.events.push({ k: 'dead', n: B.id, by });
    if (B.human && !s.over) {
      // Eski yurtida qo'zg'olon ko'tarish imkoni qolgan bo'lsa, o'yin tugamaydi: o'yinchi o'zi tanlaydi
      if (able(this)) { s.fall!.dead = true; s.fall!.by = by; this.events.push({ k: 'fallen', by, dead: true }); } else this.lost(by);
    }
  }
  /** Qoida o'chirilsa, undan qolgan narsa ham darhol tugaydi */
  private switch(off: Rule[]): void {
    const s = this.s;
    s.opt.off = off.slice();
    this.off = new Set(off);
    if (!this.on('league')) disband(this);
    if (!this.on('supply')) for (const q of [...s.attacks, ...s.posts]) delete q.cut;
    if (!s.over && s.fall?.dead && !able(this)) this.lost(s.fall.by);
  }
  private lost(by: number): void { this.s.over = true; this.events.push({ k: 'end', win: false, by }); }

  give(c: number, to: number): void {
    const s = this.s, prev = s.owner[c], f = FERTILITY[this.terrain[c]];
    if (prev === to) return;
    if (prev) { const p = s.nations[prev]; p.cells--; p.fert -= f; }
    const n = s.nations[to];
    s.owner[c] = to;
    const ruin = this.ruins.get(c);
    if (ruin) ruin.owner = to;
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
  touches(n: Nation, cell: number, to: number): boolean {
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

  /** gates: berilsa, kema istalgan qirg'oqdan emas, shu port suvlaridan chiqadi */
  private searoute(from: number, cell: number, to: number, gates?: Set<number>): { path: number[]; land: number } | null {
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
      if (gates ? gates.has(wq[k]) : o[m] === from) {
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
    if (to) a.beach = this.time + WAR.beachTime;
    this.lose(a, A, cost);
    this.capture(a, b.target);
    if (!to || s.nations[to].alive) this.scanFront(b.from, to, a);
    if (A.human) this.events.push({ k: 'landed', to });
    else if (to === s.player) this.events.push({ k: 'beach', by: b.from, cell: b.target });
    return false;
  }

  // ---------- Diplomatiya ----------

  pair(a: number, b: number): number { return a < b ? a * 256 + b : b * 256 + a; }
  warOf(a: number, b: number): War | undefined { return this.warMap.get(this.pair(a, b)); }
  /** Tinchlik qachongacha. Bo'ysungan davlat hukmdorining shartnomalari bilan himoyalangan. */
  pactOf(a: number, b: number): number {
    const N = this.s.nations, la = N[a].lord || a, lb = N[b].lord || b;
    if (la === lb) return 1e9;
    let until = allies(this.s, la, lb);
    for (const p of this.s.pacts) {
      if (((p.a === a || p.a === la) && (p.b === b || p.b === lb)) || ((p.b === a || p.b === la) && (p.a === b || p.a === lb))) until = Math.max(until, p.until);
    }
    return until;
  }
  vassals(id: number): Nation[] { return this.s.nations.filter((n) => n.alive && n.lord === id); }

  declare(a: number, b: number): void {
    if (this.warOf(a, b)) return;
    const { s } = this, A = s.nations[a], B = s.nations[b];
    const w: War = { a, b, since: this.time, last: this.time, lostA: 0, lostB: 0, landA: 0, minor: A.minor || B.minor };
    s.wars.push(w);
    s.past = s.past.filter((p) => !((a === s.player && p.foe === b) || (b === s.player && p.foe === a)));
    this.warMap.set(this.pair(a, b), w);
    s.grudge[this.pair(a, b)] = this.time;
    if (w.minor) {
      if (B.lord && !this.pactOf(a, B.lord)) this.declare(a, B.lord);
      return;
    }
    A.lastWar = B.lastWar = this.time;
    this.events.push({ k: 'war', a, b });
    vowed(this, a, b);
    // Bo'ysungan davlat hukmdorining urushiga qo'shiladi, unga tegilsa, hukmdor himoya qiladi
    if (B.lord) this.declare(a, B.lord);
    // Uzoqdagi bo'ysungan davlat bekorga urushga kirmaydi: chegarasi bo'lsagina
    const N = s.nations.length + 1;
    // O'yinchiga bitta davlat hujum qilsa, unga bo'ysunganlar ham birdan yopirilmaydi
    if (!B.human && !s.nations[B.lord]?.human) for (const v of this.vassals(a)) if (!v.minor && v.id !== b && this.border[v.id * N + b] && !this.pactOf(v.id, b)) this.declare(v.id, b);
    for (const v of this.vassals(b)) if (!v.minor && v.id !== a && this.border[v.id * N + a] && !this.pactOf(v.id, a)) this.declare(v.id, a);
  }

  /** Shartnoma ostida urush bo'lmaydi. Yangi sulh yoki bo'ysunish tobe davlatlarga ham tegishli: ularning urushi shu zahoti tugaydi. */
  calm(): void {
    for (const w of this.s.wars.slice()) if (this.pactOf(w.a, w.b)) { this.endWar(w); this.recall(w.a, w.b); }
  }

  endWar(w: War): void {
    const s = this.s, me = s.player;
    s.wars = s.wars.filter((q) => q !== w);
    this.warMap.delete(this.pair(w.a, w.b));
    if (w.a !== me && w.b !== me) return;
    if (!w.minor) s.nations[me].lastWar = this.time;
    const first = w.a === me;
    s.past.push({ foe: first ? w.b : w.a, lostMine: first ? w.lostA : w.lostB, lostTheirs: first ? w.lostB : w.lostA, land: first ? w.landA : -w.landA, until: this.time + 14 });
  }

  /** Taklifni takrorlash uchun yana necha soniya kutish kerak */
  askWait(a: number, b: number, kind: OfferKind): number {
    const wait = Math.max(0, (this.s.asked[`${a}>${b}:${kind}`] ?? -99) + (this.s.nations[a].human ? 25 : 40) - this.time);
    return kind === 'peace' && this.on('truce') ? Math.max(wait, this.tooSoon(a, b)) : wait;
  }
  /** Urushni boshlagan tomon birinchi daqiqada sulh so'ray olmaydi: yana necha soniya */
  tooSoon(a: number, b: number): number {
    const w = this.on('truce') ? this.warOf(a, b) : undefined;
    return w && !w.minor && w.a === a ? Math.max(0, w.since + TRUCE.early - this.time) : 0;
  }

  /** Taklif nega mumkin emas (null = mumkin). Oynadagi tugma ham shu qoidani ko'rsatadi. */
  askBlock(a: number, b: number, kind: OfferKind): 'war' | 'peace' | 'pact' | 'minor' | 'lord' | 'full' | null {
    const A = this.s.nations[a], B = this.s.nations[b], war = this.warOf(a, b);
    if (kind === 'peace') return war ? null : 'peace';
    if (kind === 'pact') return war ? 'war' : B.minor ? 'minor' : this.pactOf(a, b) ? 'pact' : null;
    if (kind === 'league') return mayJoin(this, b) ? null : 'pact';
    const [v, l] = kind === 'submit' ? [A, B] : [B, A];
    if (v.lord || l.lord) return 'lord';
    if (l.minor) return 'minor';
    return this.vassals(l.id).length >= VASSAL.max ? 'full' : null;
  }

  /** Dengiz orqali borib bo'ladimi: tugmada sababi ko'rinadi */
  fleetBlock(n: Nation, cell: number): NoteCode | null {
    const to = this.s.owner[cell];
    if (to && this.pactOf(n.id, to)) return 'pact';
    if (this.s.boats.filter((b) => b.from === n.id).length >= WAR.maxBoats) return 'boats';
    return this.searoute(n.id, cell, to) ? null : 'noCoast';
  }

  /** a dan b ga taklif. O'yinchi nomidan hech kim rozi bo'lmaydi: unga faqat taklif ko'rinadi. */
  ask(a: number, b: number, kind: OfferKind): void {
    const s = this.s, A = s.nations[a], B = s.nations[b];
    if (!B?.alive || this.askBlock(a, b, kind) || this.askWait(a, b, kind) > 0) return;
    s.asked[`${a}>${b}:${kind}`] = this.time;
    if (B.human) {
      if (!s.offers.some((o) => o.from === a && o.kind === kind)) s.offers.push({ id: s.nextId++, from: a, kind, until: this.time + WAR.offerTime });
      return;
    }
    this.why = undefined;
    if (this.agrees(B, A, kind)) this.seal(a, b, kind);
    else if (A.human) this.events.push({ k: 'refused', a: b, kind, why: this.why });
  }
  /** Oxirgi rad javobining sababi */
  private why: Refusal | undefined;

  private seal(from: number, to: number, kind: OfferKind): void {
    if (this.askBlock(from, to, kind)) return;
    if (kind === 'peace') this.makePeace(from, to);
    else if (kind === 'pact') this.makePact(from, to, WAR.pact);
    else if (kind === 'submit') this.subdue(from, to);
    else this.subdue(to, from);
  }

  private agrees(B: Nation, A: Nation, kind: OfferKind): boolean {
    const ratio = this.might(B) / Math.max(1, this.might(A));
    const w = this.warOf(A.id, B.id), trust = trustOf(this, B.id, A.id);
    if (kind === 'pact') {
      if (trust < -0.3) { this.why = 'trust'; return false; }
      // Unga qarshi birlashganlar bittalab ajralib ketmaydi
      if (this.s.league?.on === A.id && this.s.league.crew.includes(B.id)) { this.why = 'league'; return false; }
      return ratio < 1.5 - B.bold * 0.7 + trust * 0.8 || this.s.wars.some((q) => !q.minor && (q.a === B.id || q.b === B.id));
    }
    if (kind === 'submit') return ratio > (w ? 1 : 1.3);
    if (kind === 'demand') {
      if (!w) return ratio < (B.minor ? 0.16 : 0.12) * (1 + trust * 0.5);
      const lost = w.a === B.id ? -w.landA : w.landA;
      return ratio < 0.5 && lost > B.cells * 0.12;
    }
    if (!w) return false;
    const mine = w.a === B.id ? w.lostA : w.lostB, theirs = w.a === B.id ? w.lostB : w.lostA;
    const land = w.a === B.id ? w.landA : -w.landA;
    if (this.sated(w, B.id)) return true;
    if (leagueAgainst(this, A.id, B.id)) { this.why = 'league'; return false; }
    const age = this.time - w.since, tired = age / 200 + Math.max(0, land) / Math.max(300, A.cells);
    // Hujumga uchrab, yeri olingan davlat avval qasos olmoqchi bo'ladi: kuchlisi uzoqroq, kuchsizi qisqaroq
    const hurt = this.on('truce') && w.b === B.id && land < 0 ? Math.min(0.6, (-land / (B.cells - land)) * 3) * Math.max(0, Math.min(1, 1 - (age - TRUCE.early) / TRUCE.anger)) * Math.min(1.2, ratio) : 0;
    const will = (land < 0 ? 0.35 : -0.1) + (mine > theirs ? 0.25 : 0) + tired + (1 - ratio) * 0.8, need = 0.35 + B.bold * 0.3;
    if (will > need && will - hurt + trust * 0.35 <= need) this.why = hurt > -trust * 0.35 ? 'angry' : 'trust';
    return will - hurt + trust * 0.35 > need;
  }

  /** Bu urushda maqsadiga yetgan davlat: yetarlicha yer oldi, davom etishdan manfaatdor emas */
  sated(w: War, id: number): boolean {
    const land = w.a === id ? w.landA : -w.landA, foe = this.s.nations[w.a === id ? w.b : w.a];
    // Bosib olingan yer urush boshidagi yerga nisbatan o'lchanadi
    const share = land / Math.max(1, foe.cells + land), age = this.time - w.since;
    return land > 0 && (foe.human ? age > 15 && share > DIFFICULTY[this.s.opt.difficulty].greed : age > WAR.satedTime && land > WAR.sated * foe.cells);
  }

  /** Hujumdagi askarni uyga qaytaradi */
  callBack(from: number, to: number): void {
    for (const a of this.s.attacks) if (a.from === from && a.to === to && !a.home) homeward(this, a);
    for (const m of this.s.marches) if (m.from === from && m.to === to && !m.back) turnMarch(m);
  }

  /** v davlati l ga bo'ysunadi: urushi tugaydi, keyingi urushlari hukmdorniki bilan bir bo'ladi */
  private subdue(v: number, l: number): void {
    const s = this.s, V = s.nations[v];
    for (const w of s.wars.slice()) {
      if (w.a !== v && w.b !== v) continue;
      const other = w.a === v ? w.b : w.a;
      if (other !== l && this.warOf(l, other)) continue;
      this.endWar(w);
      this.recall(v, other);
      if (other !== l) s.pacts.push({ a: v, b: other, until: this.time + WAR.truce });
    }
    for (const n of this.vassals(v)) n.lord = l;
    V.lord = l;
    if (this.on('truce')) V.bound = this.time + TRUCE.bound;
    s.plots = s.plots.filter((p) => p.from !== v && p.to !== v);
    this.recall(v, l);
    this.calm();
    this.events.push({ k: 'vassal', v, lord: l });
  }

  /** Bo'ysungan davlat mustaqillik e'lon qiladi, bu hukmdor bilan urush degani */
  rebel(n: Nation): void {
    const l = n.lord;
    if (!l || (this.on('truce') && this.time < (n.bound ?? 0))) return;
    n.lord = 0;
    this.s.pacts = this.s.pacts.filter((p) => !((p.a === n.id && p.b === l) || (p.a === l && p.b === n.id)));
    this.events.push({ k: 'free', v: n.id, lord: l });
    feel(this, l, n.id, 'betray', 0.5);
    this.declare(n.id, l);
  }

  /** Hujum qilmaslik shartnomasini buzadi. Urushdan keyingi sulhni buzib bo'lmaydi. Buni hamma davlat eslab qoladi. */
  renounce(a: number, b: number): void {
    const s = this.s, k = this.pair(a, b);
    if (!this.on('memory') || !((s.vows?.[k] ?? 0) > this.time)) return;
    s.pacts = s.pacts.filter((p) => this.pair(p.a, p.b) !== k);
    delete s.vows![k];
    broken(this, a, b);
    this.events.push({ k: 'betray', a, b });
  }

  might(n: Nation): number {
    let m = n.ready;
    for (const a of this.s.attacks) if (a.from === n.id) m += a.troops;
    for (const p of this.s.posts) if (p.owner === n.id) m += p.troops;
    for (const q of this.s.marches) if (q.from === n.id) m += q.troops;
    return m + n.pop * 0.05;
  }

  makePeace(a: number, b: number): void {
    const s = this.s, w = this.warOf(a, b);
    if (!w) return;
    // Yeri olingan tomon buni eslab qoladi
    if (w.landA && !w.minor) { const [v, by] = w.landA > 0 ? [w.b, w.a] : [w.a, w.b], land = Math.abs(w.landA); feel(this, v, by, 'land', Math.min(1, (land / (s.nations[v].cells + land)) * 3)); }
    this.endWar(w);
    this.recall(a, b);
    s.pacts.push({ a, b, until: this.time + WAR.truce });
    this.calm();
    this.events.push({ k: 'peace', a, b });
  }

  private makePact(a: number, b: number, len: number): void {
    if (this.warOf(a, b) || this.pactOf(a, b)) return;
    this.recall(a, b);
    this.s.plots = this.s.plots.filter((p) => !(p.from === a && p.to === b) && !(p.from === b && p.to === a));
    this.s.pacts.push({ a, b, until: this.time + len });
    if (this.on('memory')) (this.s.vows ??= {})[this.pair(a, b)] = this.time + len;
    this.calm();
    this.events.push({ k: 'pact', a, b });
  }

  recall(a: number, b: number): void {
    const s = this.s;
    s.offers = s.offers.filter((o) => !((o.from === a && b === s.player) || (o.from === b && a === s.player)));
    this.callBack(a, b);
    this.callBack(b, a);
  }

  // ---------- Bir qadam ----------

  step(): void {
    const s = this.s;
    s.tick++;
    const now = this.time;
    // Qadam boshida: saqlab ochilgan o'yin ham aynan shu holatdan hisoblaydi
    if (s.tick % 20 === 1) this.census();
    this.countAway();
    for (const n of s.nations) if (n.alive) this.economy(n);
    stepMarches(this);
    if (this.on('supply')) checkSupply(this);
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

    if (s.tick % 10 === 0) {
      growCities(this);
      this.checkSites();
      this.checkPosts();
      this.watch();
      s.offers = s.offers.filter((o) => o.until > now && !this.askBlock(o.from, s.player, o.kind));
      s.past = s.past.filter((p) => p.until > now);
      for (const p of s.pacts) if (p.until <= now) {
        if (p.a === s.player || p.b === s.player) this.events.push({ k: 'pactEnd', a: p.a, b: p.b });
        // Va'dasida oxirigacha turgan davlatga ishonch oshadi
        if (Math.abs((s.vows?.[this.pair(p.a, p.b)] ?? 0) - p.until) < 0.01) { feel(this, p.a, p.b, 'pact'); feel(this, p.b, p.a, 'pact'); }
      }
      s.pacts = s.pacts.filter((p) => p.until > now);
      // Beklik bilan to'qnashuv jang tinsa o'zi tugaydi
      for (const w of s.wars.slice()) {
        if (now - w.last <= (w.minor ? 12 : WAR.idle) || !s.wars.includes(w)) continue;
        if (s.attacks.some((a) => (a.from === w.a && a.to === w.b) || (a.from === w.b && a.to === w.a))) continue;
        if (s.marches.some((m) => !m.back && ((m.from === w.a && m.to === w.b) || (m.from === w.b && m.to === w.a)))) continue;
        if (w.minor) this.endWar(w);
        else if (!s.boats.some((b) => !b.back && ((b.from === w.a && s.owner[b.target] === w.b) || (b.from === w.b && s.owner[b.target] === w.a)))) this.makePeace(w.a, w.b);
      }
    }
    stepTrade(this);
    if (s.tick % 30 === 0) absorbPockets(this);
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
    const pk = this.perk(n.id);
    if (g < 0) g = Math.max(g, -x * 0.01); else g *= pk.grow;
    n.growth = g;
    n.pop += g * TICK;
    const limit = n.pop * POP.armyShare + this.service[n.id] - this.away[n.id];
    const broke = this.isBroke(n);
    if (broke) { n.ready -= n.ready * PAY.desert * TICK; desert(this, n.id); }
    else if (n.ready < limit) n.ready = Math.min(limit, n.ready + n.pop * POP.muster * pk.muster * TICK);
    else if (n.ready > n.pop * POP.armyShare + this.service[n.id]) n.ready -= (n.ready - n.pop * POP.armyShare - this.service[n.id]) * 0.02;
    n.income = this.revenue(n) * (n.lord ? 1 - VASSAL.tribute : 1) + this.tribute[n.id];
    if (this.on('pay')) { this.wage[n.id] = (n.ready + this.guards[n.id]) * PAY.home + (this.away[n.id] - this.guards[n.id]) * PAY.field; n.income -= this.wage[n.id]; }
    n.gold += n.income * TICK;
    if (n.gold < 0) {
      n.gold = 0;
      if (!broke && n.human && this.time - (this.s.warned[-1] ?? -99) > 60) { this.s.warned[-1] = this.time; this.events.push({ k: 'broke' }); }
    }
  }

  /** O'lponsiz daromad: soliq, shaharlar va noyob joylar */
  private revenue(n: Nation): number {
    const pk = this.perk(n.id);
    // Tinch paytdagi qo'shin haqini qo'shimcha soliq qoplaydi: qimmat bo'ladigani yurish
    return (n.pop * (GOLD.perPop + (this.on('pay') ? POP.armyShare * PAY.home : 0)) + this.towns[n.id] * GOLD.perCity) * pk.income + pk.gold;
  }

  /** Urushdagi askar (har qadamda) va shahar soni (census da) */
  away: Float64Array = new Float64Array(256);
  private towns: Float64Array = new Float64Array(256);
  /** Bo'ysunganlardan keladigan askar va oltin (census da) */
  private service: Float64Array = new Float64Array(256);
  tribute: Float64Array = new Float64Array(256);

  /** Qo'riqchilar soni, askar maoshi va xazinasi bo'sh davlatlar */
  private guards: Float64Array = new Float64Array(256);
  wage: Float64Array = new Float64Array(256);

  countAway(): void {
    this.away.fill(0);
    this.guards.fill(0);
    for (const a of this.s.attacks) this.away[a.from] += a.troops;
    for (const b of this.s.boats) this.away[b.from] += b.troops;
    for (const m of this.s.marches) this.away[m.from] += m.troops;
    for (const p of this.s.posts) { this.away[p.owner] += p.troops; this.guards[p.owner] += p.troops; }
  }
  /** Xazinasi bo'sh: maosh berilmaydi, askar tarqaladi */
  isBroke(n: Nation): boolean { return this.on('pay') && n.gold <= 0; }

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
    for (const c of s.cities) if (!c.ruin) { this.towns[c.owner]++; s.nations[c.owner].cityCap += c.pop * CITY.toCap; }
    this.service.fill(0);
    this.tribute.fill(0);
    const land = campLand(s.nations);
    for (const n of s.nations) {
      if (!n.alive || !n.lord) continue;
      this.service[n.lord] += n.pop * VASSAL.service;
      this.tribute[n.lord] += this.revenue(n) * VASSAL.tribute;
    }
    for (const n of s.nations) {
      if (!n.alive) continue;
      if (n.cells <= 0) { this.die(n, 0); continue; }
      n.cap = (POP.capBase + POP.capScale * Math.pow(Math.max(0, n.fert), POP.capPower) * (n.minor ? 0.8 : 1) + n.cityCap) * this.perk(n.id).cap;
      if (!s.over && !n.minor && !n.lord && land[n.id] > this.world.land * WIN_SHARE) {
        s.over = true;
        this.events.push({ k: 'end', win: n.human, by: n.id });
      }
    }
    this.watchReign(land);
    if (this.on('memory')) fadeTrust(this);
    if (this.on('league')) stepLeague(this, land);
    if (this.on('rise')) watchFall(this);
  }

  /** G'alabaga yaqinlashgan raqib haqida har chegarada bir marta ogohlantiradi. Ancha yo'qotib, qayta o'ssa, yana aytiladi. */
  private watchReign(land: number[]): void {
    const s = this.s, told = (s.reign ??= {});
    if (s.over || !s.nations[s.player].alive) return;
    for (const n of s.nations) {
      if (n.human || n.minor || !n.id) continue;
      const share = land[n.id] / this.world.land, was = told[n.id] ?? 0;
      let now = was;
      while (now < REIGN.warn.length && share >= REIGN.warn[now]) now++;
      while (now > 0 && share < REIGN.warn[now - 1] - REIGN.slack) now--;
      if (now > was) this.events.push({ k: 'reign', n: n.id, share: REIGN.warn[now - 1] });
      if (now) told[n.id] = now; else delete told[n.id];
    }
  }
}

export const levelOf = (pop: number): number => CITY.levels.reduce((l, p, i) => (pop >= p ? i + 1 : l), 1);
export const has = (c: City, b: Building, now: number): boolean => c.b[b] !== undefined && c.b[b]! <= now;
export const holdOf = (c: City, now: number): number => (c.ruin ? 0 : (CITY.hold + c.pop * CITY.holdPop) * (has(c, 'walls', now) ? CITY.holdWalls : 1));

/** Birinchi versiyadagi saqlangan o'yinni yangi maydonlar bilan to'ldiradi */
function upgrade(s: SimState): SimState {
  // v0.6 saqlovi: u yerdagi alohida qo'shinlar tarqalib, askari umumiy lashkarga qaytadi
  const old = s as SimState & { armies?: { owner: number; polks: { n: number }[] }[]; rings?: unknown };
  for (const a of old.armies ?? []) for (const p of a.polks) s.nations[a.owner].ready += p.n;
  delete old.armies;
  delete old.rings;
  for (const n of s.nations) delete (n as Nation & { court?: unknown }).court;
  s.posts ??= [];
  s.marches ??= [];
  s.plots ??= [];
  s.warned ??= {};
  if (s.traders) return s;
  Object.assign(s, { grudge: {}, past: [], roads: [], traders: [] });
  for (const n of s.nations) n.lord = 0;
  for (const w of s.wars) w.minor = false;
  for (const a of s.attacks) Object.assign(a, { hx: a.tx, hy: a.ty, river: true });
  for (const c of s.cities) Object.assign(c, { pop: [0, 1500, 4000, 9000, 17000][c.level], room: 12000, hold: 200, hit: -99, ruin: false, b: {}, sea: -1, river: -1, next: 0 });
  return s;
}

/** Davlat ranglari: bir-biriga mos, so'niq va to'q. [tus, to'yinganlik, yorug'lik] */
const REALM_HSL: [number, number, number][] = [
  [174, 0.5, 0.26], [18, 0.5, 0.36], [286, 0.32, 0.33], [214, 0.42, 0.31], [47, 0.48, 0.31], [354, 0.5, 0.29], [120, 0.36, 0.28], [334, 0.36, 0.42],
  [200, 0.58, 0.22], [30, 0.5, 0.25], [246, 0.36, 0.34], [78, 0.4, 0.28], [8, 0.46, 0.44], [158, 0.46, 0.22], [305, 0.34, 0.26], [40, 0.46, 0.42],
];
function realmColor(i: number, _total: number, shift: number, avoid: number): number {
  const n = REALM_HSL.length, off = Math.floor(shift * n);
  for (let k = 0; ; k++) {
    const q = i + off + k * 5, [h, s, l] = REALM_HSL[q % n], turn = Math.floor(i / n);
    const c = hsl(((h + turn * 11) % 360) / 360, s * (1 - turn * 0.12), l + turn * 0.07);
    const d = Math.abs((c >> 16) - (avoid >> 16)) + Math.abs(((c >> 8) & 255) - ((avoid >> 8) & 255)) + Math.abs((c & 255) - (avoid & 255));
    if (d > 70 || k > 6) return c;
  }
}

export function hsl(h: number, s: number, l: number): number {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}

/** Har davlatning tobelari bilan birga egallagan yeri: g'alaba shu yig'indi bilan o'lchanadi. Tobe davlatning o'zida 0 turadi. */
export function campLand(all: readonly Pick<Nation, 'id' | 'alive' | 'cells' | 'lord'>[]): number[] {
  const land = all.map(() => 0);
  for (const n of all) if (n.alive) land[n.lord || n.id] += n.cells;
  return land;
}
export const realmsLeft = (s: SimState) => s.nations.filter((n) => n.alive && !n.minor).length;
export const realmsTotal = (o: SimOptions) => (o.realms ?? SIZES[o.size].realms) + 1;
