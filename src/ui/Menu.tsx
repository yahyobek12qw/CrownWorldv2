import { useEffect, useState } from 'react';
import { SIZES, WORLD_TYPES, type SizeId, type WorldType } from '../config';
import { hsl } from '../sim/sim';
import type { Client } from '../worker/client';
import { listSaves, type SaveRow } from '../worker/storage';
import { Emblem } from './bits';
import { clock, DIFF, SIZE, WORLD } from './uz';

const COLORS = [0xf0ead8, 0xc8402f, 0x2a9d94, 0xe0a62e, 0x3f63b5, 0x7d4a9e, 0x4c8a3f, 0xc9679a, 0x2b2b33];
export const newSeed = (): string => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0].toString(36).toUpperCase();
};

const KEY = 'crownworld2.menu';
interface Prefs { name: string; color: number; size: SizeId; type: WorldType | 'random'; diff: number }
function prefs(): Prefs {
  const base: Prefs = { name: 'Turoniya', color: COLORS[2], size: 'M', type: 'random', diff: 1 };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; }
}

export function Menu({ client, onPlay }: { client: Client; onPlay: () => void }) {
  const [p, setP] = useState(prefs);
  const [seed, setSeed] = useState(newSeed);
  const [saves, setSaves] = useState<SaveRow[]>([]);
  const set = (q: Partial<Prefs>) => setP((o) => ({ ...o, ...q }));

  useEffect(() => { listSaves().then((s) => setSaves(s.sort((a, b) => b.at - a.at)), () => {}); }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* maxfiy rejim */ } }, [p]);
  // Urug' qo'lda yozilayotganda har harfda dunyo qurilmasin
  useEffect(() => {
    const t = setTimeout(() => client.generate(seed.trim() || '0', p.size, p.type), 250);
    return () => clearTimeout(t);
  }, [client, seed, p.size, p.type]);

  const w = client.world;
  const ready = w && !client.busy && w.seed === (seed.trim() || '0') && w.size === p.size;
  return (
    <aside className="menu panel">
      <h1><span>Crown</span>World<b>2</b></h1>
      <p className="sub">Birinchi holat: xarita va bosib olish</p>

      {saves[0] && (
        <div className="saved">
          <div><b>{saves[0].name}</b><small>{clock(saves[0].time)} · yer {(saves[0].share * 100).toFixed(1)}%</small></div>
          <button className="gold" onClick={() => { client.load(saves[0].state); onPlay(); }}>Davom etish</button>
        </div>
      )}

      <label className="row"><Emblem id={1} color={p.color} size={34} />
        <input value={p.name} maxLength={16} onChange={(e) => set({ name: e.target.value })} aria-label="Davlat nomi" />
      </label>
      <div className="colors">{COLORS.map((c) => (
        <button key={c} aria-label="Rang" className={c === p.color ? 'on' : ''} style={{ background: '#' + c.toString(16).padStart(6, '0') }} onClick={() => set({ color: c })} />
      ))}
        <input type="range" min={0} max={359} aria-label="Boshqa rang" onChange={(e) => set({ color: hsl(+e.target.value / 360, 0.6, 0.47) })} />
      </div>

      <h2>Dunyo turi</h2>
      <div className="chips">{(['random', ...WORLD_TYPES] as const).map((t) => (
        <button key={t} className={t === p.type ? 'on' : ''} onClick={() => set({ type: t })}>{WORLD[t]}</button>
      ))}</div>
      <h2>Hajmi <small>{SIZES[p.size].realms} davlat, {SIZES[p.size].minors} beklik</small></h2>
      <div className="chips">{(['S', 'M', 'L'] as const).map((s) => <button key={s} className={s === p.size ? 'on' : ''} onClick={() => set({ size: s })}>{SIZE[s]}</button>)}</div>
      <h2>Qiyinlik</h2>
      <div className="chips">{DIFF.map((d, i) => <button key={d} className={i === p.diff ? 'on' : ''} onClick={() => set({ diff: i })}>{d}</button>)}</div>

      <h2>Xarita urug'i <small>o'sha urug' o'sha xaritani beradi</small></h2>
      <div className="row"><input value={seed} maxLength={20} onChange={(e) => setSeed(e.target.value)} aria-label="Xarita urug'i" />
        <button onClick={() => setSeed(newSeed())}>Yangi xarita</button></div>

      <button className="gold big" disabled={!ready} onClick={() => {
        client.start({ seed: w!.seed, size: p.size, type: w!.type, difficulty: p.diff, name: p.name.trim() || 'Turoniya', color: p.color });
        onPlay();
      }}>{ready ? "O'yinni boshlash" : 'Dunyo yaratilmoqda…'}</button>
      {saves.length > 1 && <details><summary>Saqlangan o'yinlar</summary>{saves.map((s) => (
        <button key={s.slot} className="slot" onClick={() => { client.load(s.state); onPlay(); }}>
          {s.slot === 'auto' ? 'Avtomatik' : `${s.slot}-joy`}: {s.name}, {clock(s.time)}, {(s.share * 100).toFixed(1)}%
        </button>
      ))}</details>}
    </aside>
  );
}
