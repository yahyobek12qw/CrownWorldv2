import { useEffect, useRef, useState } from 'react';
import { COUNTS, SIZES, type SizeId } from '../config';
import { worldName } from '../sim/names';
import { hsl } from '../sim/sim';
import type { Client } from '../worker/client';
import type { WorldMsg } from '../worker/protocol';
import { listSaves, type SaveRow } from '../worker/storage';
import { CRESTS } from '../sim/faces';
import { Emblem } from './art';
import { Pennant } from './bits';
import { Help } from './Hud';
import { freshSeed, remember } from './seed';
import { clock, DIFF, SIZE } from './uz';

/** Tus va to'qlik: 0 och krem, 1 deyarli qora */
export const VERSION = '1.3';

export const paint = (hue: number, shade: number): number =>
  shade < 0.5 ? hsl(hue / 360, 0.42 + shade * 0.4, 0.9 - shade * 0.92) : hsl(hue / 360, 0.62 - (shade - 0.5) * 0.3, 0.44 - (shade - 0.5) * 0.6);
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

const KEY = 'crownworld2.menu2';
interface Prefs { name: string; crest: number; hue: number; shade: number; size: SizeId; diff: number; realms: number; minors: number }
function prefs(): Prefs {
  const base: Prefs = { name: 'Turoniya', crest: 0, hue: 134, shade: 0.72, size: 'M', diff: 1, realms: SIZES.M.realms, minors: SIZES.M.minors };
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
      <b>{s.name}, {worldName(s.state.opt.seed)}</b>
      <small>{clock(s.time)} o'ynaldi, yer {(s.share * 100).toFixed(1)}%, {ago < 1 ? 'hozirgina' : ago < 60 ? `${ago} daqiqa oldin` : ago < 1440 ? `${Math.round(ago / 60)} soat oldin` : `${Math.round(ago / 1440)} kun oldin`}.</small>
      <button className="gold" onClick={open}>Davom etish</button>
    </div>
  );
}

/** Yer ranglari katta xaritadagidek (shader.ts, LAND) */
const LAND = [0x35506b, 0xa7b571, 0x4a7a5c, 0xbeaa75, 0xcbb076, 0x82805a, 0xb0a576, 0xe6e1d2, 0x3e6c94];
function Overview({ world }: { world: WorldMsg | null }) {
  const ref = useRef<HTMLCanvasElement>(null), W = 256, H = 160;
  useEffect(() => {
    if (!world) return;
    const g = ref.current!.getContext('2d')!, img = g.createImageData(W, H), { w, h, terrain, relief } = world, k = w / W, r = Math.ceil(k / 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      // Har nuqtaga bir necha katak o'rtachasi: mayda orol va qirg'oq silliq ko'rinadi
      const sum = [0, 0, 0];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const c = Math.min(h - 2, Math.max(1, Math.floor(y * k) + j * r)) * w + Math.min(w - 2, Math.max(1, Math.floor(x * k) + i * r)), v = LAND[terrain[c]];
        const lit = 1 + (relief[c * 2] - 128) / (terrain[c] ? 260 : 700) - (terrain[c] ? 0 : relief[c * 2 + 1] / 900);
        for (let q = 0; q < 3; q++) sum[q] += ((v >> (16 - q * 8)) & 255) * lit;
      }
      for (let q = 0; q < 3; q++) img.data[(y * W + x) * 4 + q] = sum[q] / 4;
      img.data[(y * W + x) * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, [world]);
  return <canvas ref={ref} width={W} height={H} className={world ? '' : 'wait'} aria-label="Butun dunyo xaritasi" />;
}

export function Menu({ client, onPlay }: { client: Client; onPlay: () => void }) {
  const [p, setP] = useState(prefs);
  const [seed, setSeed] = useState(() => freshSeed(p.size));
  const typed = useRef(false); // urug'ni o'yinchining o'zi yozgan
  const another = (size = p.size) => { typed.current = false; setSeed(freshSeed(size)); };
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
    const t = setTimeout(() => client.generate(seed.trim() || '0', p.size, { realms: p.realms, minors: p.minors }), 350);
    return () => clearTimeout(t);
  }, [client, seed, p.size, p.realms, p.minors]);

  const w = client.world;
  const ready = w && !client.busy && w.seed === (seed.trim() || '0') && w.size === p.size;
  const play = (s: SaveRow) => () => { client.load(s.state); onPlay(); };
  useEffect(() => { if (ready) remember(w.seed, w.size); }, [ready, w]);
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
          <h2>{worldName(seed.trim() || '0')}</h2>
          <small>Qiyinlik</small>
          <div className="four">{DIFF.map(([a, b], i) => <button key={a} className={i === p.diff ? 'on' : ''} onClick={() => set({ diff: i })}><b>{a}</b><small>{b}</small></button>)}</div>
          <small>Xarita hajmi</small>
          <div className="four three">{(['S', 'M', 'L'] as const).map((s) => <button key={s} className={s === p.size ? 'on' : ''} onClick={() => { set({ size: s, realms: SIZES[s].realms, minors: SIZES[s].minors }); if (s !== p.size && !typed.current) another(s); }}><b>{SIZE[s]}</b><small>{SIZES[s].w} × {SIZES[s].h}</small></button>)}</div>
          <div>
            <Stepper text="Raqib davlatlar" v={p.realms} set={(realms) => set({ realms })} range={COUNTS.realms} step={1} />
            <Stepper text="Mayda bekliklar" v={p.minors} set={(minors) => set({ minors })} range={COUNTS.minors} step={10} />
            <div className="step"><span>Xarita urug'i</span><input value={seed} maxLength={20} onChange={(e) => { typed.current = true; setSeed(e.target.value); }} aria-label="Xarita urug'i" /><button onClick={() => another()} title="Boshqa xarita" aria-label="Boshqa xarita">↻</button></div>
          </div>
          <button className="gold big" disabled={!ready} onClick={() => {
            client.start({ seed: w!.seed, size: p.size, difficulty: p.diff, name: p.name.trim() || 'Turoniya', color, crest: p.crest, realms: p.realms, minors: p.minors });
            onPlay();
          }}>{ready ? "O'yinni boshlash" : 'Dunyo yaratilmoqda…'}</button>
        </>}
      </aside>
      <div className="maps panel">
        <Overview world={ready ? w : null} />
        <div>
          <b>Butun dunyo</b>
          <small>{ready ? `${w.parts[0]} ta katta quruqlik${w.parts[1] ? `, ${w.parts[1]} ta orol` : ''}` : 'Dunyo yaratilmoqda…'}</small>
          <small>{ready && `Xaritaning ${Math.round((w.land / (w.w * w.h)) * 100)}% i quruqlik`}</small>
          <button onClick={() => another()}>Boshqa xarita</button>
        </div>
      </div>
    </>
  );
}
