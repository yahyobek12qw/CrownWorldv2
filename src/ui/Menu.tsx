import { useEffect, useState } from 'react';
import { COUNTS, SIZES, WORLD_TYPES, type SizeId, type WorldType } from '../config';
import { hsl } from '../sim/sim';
import type { Client } from '../worker/client';
import { listSaves, type SaveRow } from '../worker/storage';
import { CRESTS } from '../sim/faces';
import { Emblem } from './art';
import { Pennant } from './bits';
import { Help } from './Hud';
import { clock, DIFF, SIZE, WORLD } from './uz';

const THUMBS = import.meta.glob<string>('./thumbs/*.jpg', { eager: true, import: 'default', query: '?url' });
export const newSeed = (): string => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0].toString(36).toUpperCase();
};

/** Tus va to'qlik: 0 och krem, 1 deyarli qora */
export const VERSION = '1.1';

export const paint = (hue: number, shade: number): number =>
  shade < 0.5 ? hsl(hue / 360, 0.42 + shade * 0.4, 0.9 - shade * 0.92) : hsl(hue / 360, 0.62 - (shade - 0.5) * 0.3, 0.44 - (shade - 0.5) * 0.6);
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

const KEY = 'crownworld2.menu2';
interface Prefs { name: string; crest: number; hue: number; shade: number; size: SizeId; type: WorldType | 'random'; diff: number; realms: number; minors: number }
function prefs(): Prefs {
  const base: Prefs = { name: 'Turoniya', crest: 0, hue: 134, shade: 0.72, size: 'M', type: 'random', diff: 1, realms: SIZES.M.realms, minors: SIZES.M.minors };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; }
}

function Stepper({ text, v, set, range: [lo, hi], step }: { text: string; v: number; set: (n: number) => void; range: readonly [number, number]; step: number }) {
  return (
    <div className="step"><span>{text}</span>
      <button disabled={v <= lo} onClick={() => set(Math.max(lo, v - step))} aria-label={`${text}: kamaytirish`}>−</button><b>{v}</b>
      <button disabled={v >= hi} onClick={() => set(Math.min(hi, v + step))} aria-label={`${text}: ko'paytirish`}>+</button>
    </div>
  );
}

function Saved({ s, open }: { s: SaveRow; open: () => void }) {
  const ago = Math.round((Date.now() - s.at) / 60000);
  return (
    <div className="saved panel">
      <small>Saqlangan o'yin{s.slot === 'auto' ? '' : `, ${s.slot}-joy`}</small>
      <b>{s.name}, {WORLD[s.state.opt.type]}</b>
      <small>{clock(s.time)} o'ynaldi, yer {(s.share * 100).toFixed(1)}%, {ago < 1 ? 'hozirgina' : ago < 60 ? `${ago} daqiqa oldin` : ago < 1440 ? `${Math.round(ago / 60)} soat oldin` : `${Math.round(ago / 1440)} kun oldin`}.</small>
      <button className="gold" onClick={open}>Davom etish</button>
    </div>
  );
}

export function Menu({ client, onPlay }: { client: Client; onPlay: () => void }) {
  const [p, setP] = useState(prefs);
  const [seed, setSeed] = useState(newSeed);
  const [saves, setSaves] = useState<SaveRow[]>([]);
  const [tab, setTab] = useState<'new' | 'saves' | 'help'>('new');
  const [tint, setTint] = useState<'color' | 'crest' | ''>('color');
  const open = (k: 'color' | 'crest') => () => setTint(tint === k ? '' : k);
  const set = (q: Partial<Prefs>) => setP((o) => ({ ...o, ...q }));
  const color = paint(p.hue, p.shade);

  useEffect(() => { listSaves().then((s) => setSaves(s.sort((a, b) => b.at - a.at)), () => {}); }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* maxfiy rejim */ } }, [p]);
  // Urug' qo'lda yozilayotganda yoki son tez-tez bosilganda har safar dunyo qurilmasin
  useEffect(() => {
    const t = setTimeout(() => client.generate(seed.trim() || '0', p.size, p.type, { realms: p.realms, minors: p.minors }), 350);
    return () => clearTimeout(t);
  }, [client, seed, p.size, p.type, p.realms, p.minors]);

  const w = client.world;
  const ready = w && !client.busy && w.seed === (seed.trim() || '0') && w.size === p.size;
  const play = (s: SaveRow) => () => { client.load(s.state); onPlay(); };
  const name = p.type === 'random' && ready ? WORLD[w.type] : WORLD[p.type];
  return (
    <>
      <aside className="menu">
        <div className="brand"><h1>CrownWorld</h1><em>Sinov</em><small>v{VERSION}</small></div>
        <nav>{([['new', "Yangi o'yin"], ['saves', 'Saqlanganlar'], ['help', "Qo'llanma"]] as const).map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</nav>
        {tab === 'help' ? <Help /> : tab === 'saves' ? (saves.length ? saves.map((s) => <Saved key={s.slot} s={s} open={play(s)} />) : <p className="note">Hali saqlangan o'yin yo'q. O'yin o'zi har 45 soniyada saqlanadi.</p>) : <>
          <p className="lead">Har safar yangi xarita: hech qachon takrorlanmaydi</p>
          <div className="realm"><Pennant color={color} w={29} h={48} rod crest={p.crest} />
            <label><small>Davlatingiz</small><input value={p.name} maxLength={16} onChange={(e) => set({ name: e.target.value })} aria-label="Davlat nomi" /></label>
            <span className="links"><button className="link" onClick={open('color')} aria-expanded={tint === 'color'}>Rang</button><button className="link" onClick={open('crest')} aria-expanded={tint === 'crest'}>Gerb</button></span>
          </div>
          {tint === 'crest' && <div className="panel crests">{Array.from({ length: CRESTS }, (_, i) => <button key={i} className={i === p.crest ? 'on' : ''} onClick={() => set({ crest: i })} aria-label={`${i + 1}-gerb`} aria-pressed={i === p.crest}><svg width={26} height={26} viewBox="0 0 26 26"><Emblem n={i} x={0} y={0} size={26} /></svg></button>)}</div>}
          {tint === 'color' && <div className="panel tint">
            <label>Tus<input type="range" min={0} max={359} value={p.hue} onChange={(e) => set({ hue: +e.target.value })} style={{ background: `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 359].map((h) => css(paint(h, Math.min(0.55, p.shade)))).join()})` }} /></label>
            <label>To'qlik<input type="range" min={0} max={1} step={0.01} value={p.shade} onChange={(e) => set({ shade: +e.target.value })} style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((s) => css(paint(p.hue, s))).join()})` }} /></label>
          </div>}
          {saves[0] && <Saved s={saves[0]} open={play(saves[0])} />}
          <h2>{name}</h2>
          <small>Qiyinlik</small>
          <div className="four">{DIFF.map(([a, b], i) => <button key={a} className={i === p.diff ? 'on' : ''} onClick={() => set({ diff: i })}><b>{a}</b><small>{b}</small></button>)}</div>
          <small>Xarita hajmi</small>
          <div className="four three">{(['S', 'M', 'L'] as const).map((s) => <button key={s} className={s === p.size ? 'on' : ''} onClick={() => set({ size: s, realms: SIZES[s].realms, minors: SIZES[s].minors })}><b>{SIZE[s]}</b><small>{SIZES[s].w} × {SIZES[s].h}</small></button>)}</div>
          <div>
            <Stepper text="Raqib davlatlar" v={p.realms} set={(realms) => set({ realms })} range={COUNTS.realms} step={1} />
            <Stepper text="Mayda bekliklar" v={p.minors} set={(minors) => set({ minors })} range={COUNTS.minors} step={10} />
            <div className="step"><span>Xarita urug'i</span><input value={seed} maxLength={20} onChange={(e) => setSeed(e.target.value)} aria-label="Xarita urug'i" /><button onClick={() => setSeed(newSeed())} title="Yangi xarita" aria-label="Yangi xarita">↻</button></div>
          </div>
          <button className="gold big" disabled={!ready} onClick={() => {
            client.start({ seed: w!.seed, size: p.size, type: w!.type, difficulty: p.diff, name: p.name.trim() || 'Turoniya', color, crest: p.crest, realms: p.realms, minors: p.minors });
            onPlay();
          }}>{ready ? "O'yinni boshlash" : 'Dunyo yaratilmoqda…'}</button>
        </>}
      </aside>
      <div className="maps panel">
        <span className="tag">Dunyo turi <small>{WORLD_TYPES.length + 1}</small></span>
        <div>{(['random', ...WORLD_TYPES] as const).map((t) => (
          <button key={t} className={t === p.type ? 'on' : ''} onClick={() => { set({ type: t }); if (t === p.type) setSeed(newSeed()); }}>
            <i style={{ backgroundImage: `url(${THUMBS[`./thumbs/${t}.jpg`] ?? ''})` }} /><b>{WORLD[t]}</b>
          </button>
        ))}</div>
      </div>
    </>
  );
}
