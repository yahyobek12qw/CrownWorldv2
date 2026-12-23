import { allowed, RULE, type Effect } from './cues';
import { Score } from './score';
import { BAR, EFFECTS, MUSIC } from './sheet';

const KEY = 'crownworld2.sound', BLOCK = BAR * 8;
export interface Levels { music: number; effects: number; off: boolean }
function saved(): Levels {
  const base: Levels = { music: 0.6, effects: 0.7, off: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; }
}
/** Quloq balandlikni chiziqli sezmaydi: suriladigan belgining yarmi ovozning yarmidek eshitilsin */
const ear = (v: number): number => v * v;
/** Kuylar xona bo'ylab joylashgan: dutor chaproqda, ney o'ngroqda */
const PLACE: Partial<Record<keyof typeof MUSIC, number>> = { ney1: 0.28, ney2: 0.28, bed: 0, drums: 0 };

/**
 * Hamma ovoz shu yerdan chiqadi. Brauzer ovozga faqat ekran bosilgandan keyin ruxsat beradi,
 * shuning uchun fayllar ham birinchi bosishdan keyin yuklanadi: menyu ochilishini sekinlashtirmaydi.
 */
class Sound {
  levels = saved();
  private ctx: AudioContext | null = null;
  private song!: GainNode;
  private hush!: GainNode;
  private hits!: GainNode;
  private war!: GainNode;
  private effects: AudioBuffer | null = null;
  private music: AudioBuffer | null = null;
  private asked = { effects: false, music: false };
  private score = new Score();
  private from = 0;
  private block = 0;
  private tense = 0;
  private last = new Map<Effect, number>();
  private busy = { till: 0, rank: 0 };
  private subs = new Set<() => void>();

  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = (): Levels => this.levels;

  set(q: Partial<Levels>): void {
    this.levels = { ...this.levels, ...q };
    try { localStorage.setItem(KEY, JSON.stringify(this.levels)); } catch { /* maxfiy rejim */ }
    this.mix();
    this.wake();
    for (const f of this.subs) f();
  }
  toggle(): void { this.set({ off: !this.levels.off }); }

  /** Har bosishda chaqiriladi: birinchisida ovoz ochiladi, keyingilarida telefon to'xtatib qo'ygan bo'lsa, davom etadi */
  wake(): void {
    const { off, music, effects } = this.levels;
    if (off || document.hidden || typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.build();
    const c = this.ctx!;
    if (c.state !== 'running') c.resume().catch(() => { /* ruxsat hali yo'q, keyingi bosishda qayta uriniladi */ });
    if (effects > 0) void this.load('effects');
    if (music > 0) void this.load('music');
  }
  /** Oyna yashirilganda ovoz to'xtaydi, qaytib ochilganda davom etadi */
  show(on: boolean): void { if (!on) this.sleep(); else if (this.ctx) this.wake(); }
  private sleep(): void { if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => { /* yopilgan */ }); }

  private build(): void {
    const c = this.ctx = new AudioContext({ latencyHint: 'balanced' }), node = (to: AudioNode, v = 1) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    // Ko'p tovush bir vaqtda chiqsa, telefon karnayi xirillamasin
    const end = c.createDynamicsCompressor();
    end.threshold.value = -9; end.knee.value = 6; end.ratio.value = 8; end.attack.value = 0.003; end.release.value = 0.2;
    end.connect(c.destination);
    this.song = node(end, 0); this.hits = node(end, 0);
    this.hush = node(this.song); this.war = node(this.hush, 0);
    this.mix();
  }
  private mix(): void {
    if (!this.ctx) return;
    const { off, music, effects } = this.levels, t = this.ctx.currentTime;
    this.song.gain.setTargetAtTime(off ? 0 : ear(music) * 1.8, t, 0.08);
    this.hits.gain.setTargetAtTime(off ? 0 : ear(effects) * 1.7, t, 0.03);
    if (off) setTimeout(() => { if (this.levels.off) this.sleep(); }, 500);
  }

  private async load(what: 'effects' | 'music'): Promise<void> {
    if (this.asked[what]) return;
    this.asked[what] = true;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}sound/${what}.mp3`);
      if (!r.ok) throw new Error(String(r.status));
      const data = await r.arrayBuffer();
      // Fayl 32 kHz: shu tezlikda ochilsa, xotirada uchdan bir kam joy oladi
      let sheet: AudioBuffer;
      try { sheet = await new OfflineAudioContext(1, 1, 32000).decodeAudioData(data.slice(0)); } catch { sheet = await this.ctx!.decodeAudioData(data); }
      this[what] = sheet;
      if (what === 'music') this.begin();
    } catch { this.asked[what] = false; /* internet uzildi: keyingi bosishda qayta uriniladi */ }
  }

  // ---- Musiqa
  private begin(): void {
    const c = this.ctx!;
    this.from = c.currentTime + 0.15;
    this.loop('bed', this.hush);
    this.loop('drums', this.war);
    setInterval(() => this.ahead(), 1500);
    this.ahead();
  }
  private loop(name: 'bed' | 'drums', to: AudioNode): void {
    const s = this.ctx!.createBufferSource(), [at, long] = MUSIC[name];
    s.buffer = this.music; s.loop = true; s.loopStart = at; s.loopEnd = at + long;
    s.connect(to); s.start(this.from, at);
  }
  /** Navbatdagi band bir necha soniya oldin joylab qo'yiladi: hamma bo'lak bitta usulda aniq tushadi */
  private ahead(): void {
    const c = this.ctx!;
    if (c.state !== 'running') return;
    while (this.from + this.block * BLOCK < c.currentTime) this.block++;
    if (this.from + this.block * BLOCK > c.currentTime + 3) return;
    const name = this.score.next(this.tense > 0.5);
    if (name) this.run(this.music!, MUSIC[name], this.hush, this.from + this.block * BLOCK, 1, 1, PLACE[name] ?? -0.18);
    this.block++;
  }
  /** Urush keskinligi, 0..1: nog'oralar shunga qarab kiradi va chiqadi */
  tension(v: number): void {
    if (v === this.tense) return;
    this.tense = v;
    if (this.ctx) this.war.gain.setTargetAtTime(v * 0.8, this.ctx.currentTime, v ? 0.5 : 1.6);
  }

  // ---- Tovushlar
  private run(sheet: AudioBuffer, [at, long]: readonly [number, number], to: AudioNode, when: number, gain: number, rate: number, pan: number): void {
    const c = this.ctx!, s = c.createBufferSource(), g = c.createGain();
    s.buffer = sheet; s.playbackRate.value = rate; g.gain.value = gain;
    s.connect(g);
    let out: AudioNode = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
    out.connect(to);
    s.onended = () => { s.disconnect(); g.disconnect(); out.disconnect(); };
    s.start(when, at, long);
  }
  play(name: Effect, { gain = 1, pan = 0, rate = 1 } = {}): boolean {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !this.effects || this.levels.off || !this.levels.effects) return false;
    const now = c.currentTime, [rank] = RULE[name], long = EFFECTS[name][1];
    if (!allowed(name, now, this.last.get(name), this.busy)) return false;
    this.last.set(name, now);
    if (rank > 1) this.busy = { till: now + long * 0.6, rank };
    // Muhim tovush paytida musiqa pasayadi, o'yin yakunida esa butunlay jim turadi
    if (rank > 2) {
      const g = this.hush.gain;
      g.cancelScheduledValues(now); g.setTargetAtTime(rank > 4 ? 0 : 0.35, now, 0.08); g.setTargetAtTime(1, now + long * (rank > 4 ? 1 : 0.7), rank > 4 ? 1.5 : 0.6);
    }
    this.run(this.effects, EFFECTS[name], this.hits, now + 0.004, gain, rate, pan);
    return true;
  }

  /** Sinov uchun: hozir qanday holatda */
  state(): { ctx: string; effects: boolean; music: boolean; block: number; tense: number; rate: number } {
    return { ctx: this.ctx?.state ?? 'yopiq', effects: !!this.effects, music: !!this.music, block: this.block, tense: this.tense, rate: this.ctx?.sampleRate ?? 0 };
  }
  /** Sinov uchun: chiqayotgan ovozni yozib olish */
  tap(): MediaStream | null {
    if (!this.ctx) return null;
    const d = this.ctx.createMediaStreamDestination();
    this.song.connect(d); this.hits.connect(d);
    return d.stream;
  }
}
export const sound = new Sound();
