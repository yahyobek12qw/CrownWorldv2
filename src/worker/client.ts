import type { Counts, SizeId, WorldType } from '../config';
import type { City, Command, SimEvent, SimOptions, SimState } from '../sim/sim';
import type { Label } from '../sim/labels';
import type { Frame, FromWorker, NationInfo, NationLive, RoadView, ToWorker, WorldMsg } from './protocol';
import { putSave } from './storage';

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
  player = 0;
  opt: SimOptions | null = null;
  /** Menyu orqasidagi namuna o'yin ketyapti */
  demo = false;
  error = '';
  busy = false;
  version = 0;

  onWorld: () => void = () => {};
  onBegin: () => void = () => {};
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
  speed(v: number): void { this.post({ m: 'speed', v }); }
  save(slot: string): void { this.post({ m: 'save', slot }); }

  private reset(): void {
    this.post({ m: 'stop' });
    this.frame = null;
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
        this.frame = m;
        this.onFrame(m);
        if (!this.demo) for (const e of m.events) for (const f of this.eventSubs) f(e);
        // Panellar soniyasiga 6 martadan ko'p chizilmaydi
        const now = performance.now();
        if (this.demo) return;
        if (now - this.lastUi < 160 && !m.events.length && m.speed) return;
        this.lastUi = now;
        break;
      }
      case 'saved': void putSave(m.slot, m.state).then(() => this.emit(), (e) => { this.error = String(e); this.emit(); }); return;
      case 'error': this.error = m.text; this.busy = false; console.error(m.text); break;
    }
    this.emit();
  }

  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = (): number => this.version;
  onEvent(f: (e: SimEvent) => void): () => void { this.eventSubs.add(f); return () => { this.eventSubs.delete(f); }; }
  emit(): void { this.version++; for (const f of this.subs) f(); }
}
