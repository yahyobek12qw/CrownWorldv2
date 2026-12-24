import type { Counts, SizeId } from '../config';
import { campLand, type City, type Command, type SimEvent, type SimOptions, type SimState } from '../sim/sim';
import type { Label } from '../sim/labels';
import { L } from '../lang/lang';
import { ownName, place, spoken } from '../lang/names';
import { tell } from '../story/tell';
import type { Said, StoryCommand, StoryView } from '../story/types';
import type { Frame, FromWorker, NationInfo, NationLive, RoadView, ToWorker, WorldMsg } from './protocol';
import { hashSeed, Rng } from '../sim/rng';
import { CRESTS } from '../sim/faces';
import { AUTO, endSave, putSave } from './storage';

export type Relation = 'me' | 'foe' | 'threat' | 'ally' | 'vassal' | 'none';
/** Munosabat ranglari: dushman qizil, tahdid to'q sariq, ittifoqchi ko'k, qolganlar och va bir xil */
export const TONE = { foe: 0xcf3f2a, threat: 0xdf8a2b, ally: 0x3456b0, vassal: 0x8fbf8a, none: 0xf0dcb6, minor: 0xf6e8cb, me: 0x2f8f63 } as const;
const VIEW_KEY = 'crownworld2.colors', BRIEF_KEY = 'crownworld2.brief';
/** Cookie taqiqlangan brauzerda localStorage ga tegishning o'zi xato beradi */
const flag = (k: string): boolean => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };

/** Ekran tomoni: worker bilan gaplashadi, oxirgi holatni saqlaydi. */
export class Client {
  world: WorldMsg | null = null;
  owner: Uint8Array = new Uint8Array(0);
  nations: NationInfo[] = [];
  live: NationLive[] = [];
  cities: City[] = [];
  labels: Label[] = [];
  roads: RoadView[] = [];
  frame: Frame | null = null;
  story: StoryView | null = null;
  player = 0;
  opt: SimOptions | null = null;
  /** Menyu orqasidagi namuna o'yin ketyapti */
  demo = false;
  /** true: hamma davlat o'z rangida, false: ranglar faqat munosabatni ko'rsatadi */
  colorful = flag(VIEW_KEY);
  /** true: hukmdorlarning oddiy maktublari ko'rsatilmaydi, faqat syujetning muhim lahzalari chiqadi */
  brief = flag(BRIEF_KEY);
  error = '';
  busy = false;
  version = 0;

  onWorld: () => void = () => {};
  onBegin: () => void = () => {};
  /** ok: brauzer saqlovni haqiqatan yozdi */
  onSaved: (slot: string, ok: boolean) => void = () => {};
  /** Nechta saqlov yozildi: menyu ro'yxatini shunga qarab yangilaydi */
  stored = 0;
  onFrame: (f: Frame) => void = () => {};
  private eventSubs = new Set<(e: SimEvent) => void>();
  private subs = new Set<() => void>();
  private lastUi = 0;
  private worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });

  constructor() {
    this.worker.onmessage = (e: MessageEvent<FromWorker>) => this.receive(e.data);
    this.worker.onerror = (e) => { this.error = e.message; this.emit(); };
  }

  private post(m: ToWorker): void { this.worker.postMessage(m); }

  generate(seed: string, size: SizeId, counts: Partial<Counts> = {}): void {
    this.reset();
    this.busy = true;
    this.post({ m: 'generate', seed, size, counts });
    this.emit();
  }
  start(opt: SimOptions): void { this.reset(); this.busy = true; this.post({ m: 'new', opt: { ...opt, born: Date.now() } }); this.emit(); }
  load(state: SimState): void { this.reset(); this.busy = true; this.post({ m: 'load', state }); this.emit(); }
  /** Ochiq oyna uchun batafsil ma'lumot so'raydi (0 / -1 = yopildi) */
  look(nation: number, cell: number, city: number): void { this.post({ m: 'look', nation, cell, city }); }
  cmd(c: Command): void { this.post({ m: 'cmd', c }); }
  tell(c: StoryCommand): void { this.post({ m: 'story', c }); }
  speed(v: number): void { this.post({ m: 'speed', v }); }
  save(slot: string = AUTO): void { this.post({ m: 'save', slot }); }

  setColorful(on: boolean): void {
    this.colorful = on;
    try { localStorage.setItem(VIEW_KEY, on ? '1' : '0'); } catch { /* maxfiy rejim */ }
    this.emit();
  }

  setBrief(on: boolean): void {
    this.brief = on;
    try { localStorage.setItem(BRIEF_KEY, on ? '1' : '0'); } catch { /* maxfiy rejim */ }
    this.emit();
  }

  relation(id: number): Relation {
    const me = this.player, f = this.frame;
    if (id === me) return 'me';
    if (!id || !f) return 'none';
    if (f.wars.some((w) => w.foe === id)) return 'foe';
    if (f.plots.some((p) => p.from === id)) return 'threat';
    if (this.live[id]?.lord === me) return 'vassal';
    if (f.league?.crew.includes(me) && f.league.crew.includes(id)) return 'ally';
    return this.live[me]?.lord === id || f.pacts.some((p) => p.with === id) ? 'ally' : 'none';
  }
  /** Davlat tobelari bilan birga quruqlikning qancha ulushini egallagan: g'alaba shu bilan o'lchanadi */
  camp(id: number): number { return (campLand(this.live)[id] ?? 0) / Math.max(1, this.world?.land ?? 1); }
  /** "Buxoro" yoki "Buxoro tobelari bilan birga" */
  campName(id: number): string { return `${this.nations[id].name}${this.live.some((n) => n.alive && n.lord === id) ? L(' tobelari bilan birga', ' and its vassals') : ''}`; }
  /** Qissadagi gap hozirgi tilda */
  read(q: Said): string {
    const s = this.story;
    return s ? tell(q, { me: this.nations[this.player]?.name ?? ownName(this.opt?.name ?? ''), old: s.old, rulers: s.rulers, nation: (id) => this.nations[id]?.name ?? '' }) : '';
  }
  /** Xarita va panellarda davlat shu rangda ko'rinadi */
  shade(id: number): number {
    const own = this.nations[id]?.color ?? 0;
    if (this.colorful || this.demo || !this.frame?.started) return own;
    const r = this.relation(id);
    if (r === 'none') return this.nations[id].minor ? TONE.minor : TONE.none;
    return r === 'me' ? (distinct(own) ? own : TONE.me) : TONE[r];
  }

  private crests: number[] = [];
  /** Davlat gerbi: urug'dan aralashtiriladi, bitta o'yinda takrorlanmaydi. Bekliklarda gerb yo'q: -1 */
  crest(id: number): number {
    if (!this.nations[id] || this.nations[id].minor) return -1;
    if (!this.crests.length) {
      const own = this.opt?.crest ?? 0;
      this.crests = [-1, own, ...shuffled(CRESTS, `gerb ${this.opt?.seed ?? ''}`).filter((c) => c !== own)];
    }
    return this.crests[id] ?? id % CRESTS;
  }

  /** Davlat hukmdorining yuzi (public/art/face): syujet boshida beriladi. O'yinchi va bekliklarda bo'sh */
  face(id: number): string { return this.story?.rulers[id]?.face ?? ''; }

  private reset(): void {
    this.post({ m: 'stop' });
    this.clear();
  }
  private clear(): void {
    this.crests = [];
    this.frame = null;
    this.story = null;
    this.nations = [];
    this.live = [];
    this.cities = [];
    this.labels = [];
    this.roads = [];
    this.opt = null;
  }

  private receive(m: FromWorker): void {
    switch (m.m) {
      case 'world':
        this.world = m;
        this.owner = new Uint8Array(m.w * m.h);
        this.busy = false;
        this.onWorld();
        break;
      case 'begin':
        this.demo = m.demo;
        // Oldingi dunyodan kechikib kelgan kadr yangi davlatlar bilan aralashmasin
        this.clear();
        // Hisobda nomlar o'zbekcha turadi, ekranda esa hozirgi tilda o'qiladi
        this.nations = m.nations.map((n) => spoken(n, n.id === m.player ? ownName : place));
        this.player = m.player;
        this.owner = m.owner;
        this.opt = m.opt;
        this.busy = false;
        this.onBegin();
        break;
      case 'frame': {
        if (!this.opt) return;
        for (let i = 0; i < m.cells.length; i++) this.owner[m.cells[i]] = m.owners[i];
        this.live = m.nations;
        if (m.cities) this.cities = m.cities.map((c) => spoken(c));
        if (m.labels) this.labels = m.labels;
        if (m.roads) this.roads = m.roads;
        if (m.story) this.story = m.story;
        this.frame = m;
        this.onFrame(m);
        if (!this.demo) for (const e of m.events) {
          if (e.k === 'end') void endSave(this.opt).then(() => { this.stored++; }, () => { /* xotira yopiq */ });
          for (const f of this.eventSubs) f(e);
        }
        // Panellar soniyasiga 6 martadan ko'p chizilmaydi
        const now = performance.now();
        if (this.demo) return;
        if (now - this.lastUi < 160 && !m.events.length && !m.story && m.speed) return;
        this.lastUi = now;
        break;
      }
      case 'saved': {
        const told = (ok: boolean) => { if (ok) this.stored++; this.onSaved(m.slot, ok); this.emit(); };
        void putSave(m.slot, m.state).then(() => told(true), (e) => { console.warn('saqlanmadi', e); told(false); });
        return;
      }
      case 'error': this.error = m.text; this.busy = false; console.error(m.text); break;
    }
    this.emit();
  }

  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = (): number => this.version;
  onEvent(f: (e: SimEvent) => void): () => void { this.eventSubs.add(f); return () => { this.eventSubs.delete(f); }; }
  emit(): void { this.version++; for (const f of this.subs) f(); }
}

/** 0..n-1 sonlari, urug'ga qarab aralashtirilgan: bir urug'da tartib doim bir xil */
export function shuffled(n: number, seed: string): number[] {
  const rng = new Rng(hashSeed(seed)), a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const k = rng.int(i + 1); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
}

/** O'yinchi tanlagan rang och bo'lsa yoki dushman qizili va ittifoqchi ko'kiga o'xshasa, xaritada yashil bilan almashtiriladi */
function distinct(c: number): boolean {
  const r = c >> 16, g = (c >> 8) & 255, b = c & 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (hi - lo < 45 || r * 0.3 + g * 0.59 + b * 0.11 > 170) return false;
  return g === hi || (r === hi && b > g + 50);
}
