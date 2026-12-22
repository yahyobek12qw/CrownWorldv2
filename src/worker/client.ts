import type { Counts, SizeId, WorldType } from '../config';
import type { City, Command, SimEvent, SimOptions, SimState } from '../sim/sim';
import type { Label } from '../sim/labels';
import type { StoryCommand, StoryView } from '../story/types';
import type { Frame, FromWorker, NationInfo, NationLive, RoadView, ToWorker, WorldMsg } from './protocol';
import { hashSeed, Rng } from '../sim/rng';
import { CRESTS } from '../sim/faces';
import { putSave } from './storage';

export type Relation = 'me' | 'foe' | 'threat' | 'ally' | 'vassal' | 'none';
/** Munosabat ranglari: dushman qizil, tahdid to'q sariq, ittifoqchi ko'k, qolganlar och va bir xil */
export const TONE = { foe: 0xb52d24, threat: 0xc9721c, ally: 0x2f6fb3, vassal: 0x7cbf7e, none: 0xc4bfae, minor: 0xd9d5c3, me: 0x23963a } as const;
const VIEW_KEY = 'crownworld2.colors', BRIEF_KEY = 'crownworld2.brief';
const flag = (k: string) => typeof localStorage !== 'undefined' && localStorage.getItem(k) === '1';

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
  onSaved: () => void = () => {};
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

  generate(seed: string, size: SizeId, type: WorldType | 'random', counts: Partial<Counts> = {}): void {
    this.reset();
    this.busy = true;
    this.post({ m: 'generate', seed, size, type, counts });
    this.emit();
  }
  start(opt: SimOptions): void { this.reset(); this.busy = true; this.post({ m: 'new', opt }); this.emit(); }
  load(state: SimState): void { this.reset(); this.busy = true; this.post({ m: 'load', state }); this.emit(); }
  /** Ochiq oyna uchun batafsil ma'lumot so'raydi (0 / -1 = yopildi) */
  look(nation: number, cell: number, city: number): void { this.post({ m: 'look', nation, cell, city }); }
  cmd(c: Command): void { this.post({ m: 'cmd', c }); }
  tell(c: StoryCommand): void { this.post({ m: 'story', c }); }
  speed(v: number): void { this.post({ m: 'speed', v }); }
  save(slot: string): void { this.post({ m: 'save', slot }); }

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
    return this.live[me]?.lord === id || f.pacts.some((p) => p.with === id) ? 'ally' : 'none';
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
    this.crests = [];
    this.post({ m: 'stop' });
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
        this.crests = [];
            this.nations = m.nations;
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
        if (m.cities) this.cities = m.cities;
        if (m.labels) this.labels = m.labels;
        if (m.roads) this.roads = m.roads;
        if (m.story) this.story = m.story;
        this.frame = m;
        this.onFrame(m);
        if (!this.demo) for (const e of m.events) for (const f of this.eventSubs) f(e);
        // Panellar soniyasiga 6 martadan ko'p chizilmaydi
        const now = performance.now();
        if (this.demo) return;
        if (now - this.lastUi < 160 && !m.events.length && !m.story && m.speed) return;
        this.lastUi = now;
        break;
      }
      case 'saved': void putSave(m.slot, m.state).then(() => { this.onSaved(); this.emit(); }, (e) => { this.error = String(e); this.emit(); }); return;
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
