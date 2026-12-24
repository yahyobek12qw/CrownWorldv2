import type { Client } from '../worker/client';
import { sound } from '../sound/sound';

const ANON = 'crownworld2.anon', GAMES = 'crownworld2.partiya', URL_ = '/api/hit';
const read = <T,>(k: string, or: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? or; } catch { return or; } };
const write = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* maxfiy rejim */ } };
const uuid = (): string => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));

/** Baza ulangan nashrdami. Ulanmagan bo'lsa, hisob yuborilmaydi va fikr tugmasi ko'rinmaydi */
export const ON: boolean = __HISOB__;

/** Shu haqiqiy daqiqalarda holat yuboriladi, keyin har yarim soatda */
export const MARKS = [0, 60, 180, 300, 600, 900, 1200, 1800, 2700, 3600];
/** Navbatdagi belgi: real soniya o'ynagandan keyin qachon yuboriladi */
export const nextMark = (real: number): number => MARKS.find((m) => m > real) ?? (Math.floor(real / 1800) + 1) * 1800;
export const deviceOf = (w: number, h: number, touch: boolean): string => (!touch ? 'kompyuter' : Math.min(w, h) < 600 ? 'telefon' : 'planshet');

interface Known { id: string; nth: number; joined: number; real: number }

/**
 * Ismsiz hisob: o'yin qancha o'ynalgani va qayerda tashlab ketilgani. Ism, manzil va boshqa saytlar kuzatilmaydi.
 * Brauzerda "meni kuzatma" yoqilgan bo'lsa, hech narsa yuborilmaydi (o'yinchi o'zi yozgan fikrdan tashqari).
 */
class Track {
  /** Ko'rsatmaning qaysi qadami ochiq edi */
  guide = 0;
  private game: Known | null = null;
  private beat: Record<string, unknown> | null = null;
  private real = 0;
  private best = 0;
  private ended = '';
  private mark = 0;
  private seen = new Set<string>();
  private version = '';
  private quiet = true;
  private player = '';

  private who(): string {
    if (!this.player) { this.player = read(ANON, ''); if (!this.player) { this.player = uuid(); write(ANON, this.player); } }
    return this.player;
  }
  private get device(): string { return deviceOf(screen.width, screen.height, matchMedia('(pointer: coarse)').matches); }
  private post(q: Record<string, unknown>): void {
    if (this.quiet) return;
    const body = JSON.stringify({ ...q, player: this.who(), version: this.version, device: this.device });
    // Sahifa yopilayotganda ham yetib boradi
    if (!navigator.sendBeacon?.(URL_, new Blob([body], { type: 'application/json' }))) fetch(URL_, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => { /* internet yo'q */ });
  }

  start(client: Client, version: string): () => void {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    this.version = version;
    // Avtomatik sinovlar hisobni buzmasin: ular faqat ?hisob bilan yozadi
    this.quiet = !ON || nav.globalPrivacyControl === true || nav.doNotTrack === '1' || (nav.webdriver && !location.search.includes('hisob'));
    this.post({ t: 'visit' });
    let last = performance.now();
    const tick = () => {
      const now = performance.now(), dt = Math.min(2, (now - last) / 1000), f = client.frame, me = client.live[client.player];
      last = now;
      if (!f?.started || client.demo || !client.opt || !client.world || !me) { this.leave(); return; }
      if (!this.game) this.enter(client.opt.seed, f.time);
      if (this.ended) return;
      if (f.speed && !document.hidden) this.real += dt;
      const share = me.cells / client.world.land;
      this.best = Math.max(this.best, share);
      this.beat = { t: 'game', id: this.game!.id, nth: this.game!.nth, joined: this.game!.joined, size: client.opt.size, diff: client.opt.difficulty, real: Math.round(this.real), time: Math.round(f.time), share, best: this.best, guide: this.guide, sound: !sound.levels.off, ended: '' };
      if (this.real >= this.mark) this.send();
    };
    const offEnd = client.onEvent((e) => { if (e.k === 'end') { tick(); if (this.beat && !this.ended) { this.ended = e.win ? 'win' : 'lose'; this.beat.ended = this.ended; this.send(); } } });
    const offError = client.subscribe(() => { if (client.error) this.error(client.error); });
    const t = setInterval(tick, 1000), hide = () => { if (document.hidden) this.send(); };
    const bad = (e: ErrorEvent) => this.error(e.error?.stack ?? e.message), lost = (e: PromiseRejectionEvent) => this.error((e.reason as Error)?.stack ?? String(e.reason));
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('error', bad); window.addEventListener('unhandledrejection', lost);
    return () => { offEnd(); offError(); clearInterval(t); document.removeEventListener('visibilitychange', hide); window.removeEventListener('error', bad); window.removeEventListener('unhandledrejection', lost); };
  }

  /** Saqlangan o'yin davom etsa, o'sha qatorga yoziladi, yangi o'yinda yangi raqam olinadi */
  private enter(seed: string, time: number): void {
    const list = read<Record<string, Known>>(GAMES, {}), old = list[seed], nth = read<number>(`${GAMES}.soni`, 0) + 1;
    if (old && time > 5) this.game = old;
    else { this.game = { id: uuid(), nth, joined: time > 5 ? Math.round(time) : 0, real: 0 }; write(`${GAMES}.soni`, nth); }
    this.real = this.game.real; this.best = 0; this.ended = ''; this.beat = null;
    this.mark = this.real ? nextMark(this.real) : 0;
    this.keep(seed);
  }
  private seed = '';
  private keep(seed = this.seed): void {
    this.seed = seed;
    const list = read<Record<string, Known>>(GAMES, {});
    delete list[seed];
    // Oxirgi 8 ta o'yin yetarli: saqlash joylari 5 ta
    write(GAMES, Object.fromEntries([...Object.entries(list).slice(-7), [seed, { ...this.game!, real: Math.round(this.real) }]]));
  }
  private send(): void {
    if (!this.beat || !this.game) return;
    this.mark = nextMark(this.real);
    this.keep();
    this.post(this.beat);
  }
  private leave(): void { if (!this.game) return; if (!this.ended) this.send(); this.game = null; this.beat = null; this.guide = 0; }

  /** Bir xil xato bir marta, jami beshtagacha yuboriladi */
  error(raw: string): void {
    const text = String(raw).split('\n').slice(0, 3).join(' | ').replaceAll(location.origin, '').slice(0, 500);
    if (!text || this.seen.has(text) || this.seen.size >= 5) return;
    this.seen.add(text);
    this.post({ t: 'note', kind: 'xato', mood: 0, text, game: this.game?.id, time: Number(this.beat?.time ?? 0) });
  }
  /** O'yinchining o'z fikri. true: bazaga yozildi */
  async tell(mood: number, text: string): Promise<boolean> {
    try {
      const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ t: 'note', kind: 'fikr', mood, text, player: this.quiet ? undefined : this.who(), game: this.quiet ? undefined : this.game?.id, version: this.version, device: this.device, time: Number(this.beat?.time ?? 0) }) });
      return r.ok && (await r.json()).ok === true;
    } catch { return false; }
  }
}
export const track = new Track();
