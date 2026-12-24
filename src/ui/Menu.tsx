import { useEffect, useRef, useState } from 'react';
import { COUNTS, RULES, SIZES, type Rule, type SizeId } from '../config';
import { worldName } from '../sim/names';
import { hsl } from '../sim/sim';
import type { Client } from '../worker/client';
import type { WorldMsg } from '../worker/protocol';
import { AUTO, copySave, listSaves, MANUAL, PREV, victim, type SaveRow } from '../worker/storage';
import { CRESTS } from '../sim/faces';
import { Emblem } from './art';
import { Panel, Pennant } from './bits';
import { FeedbackButton } from './Feedback';
import { guideOn, keepGuide } from './Guide';
import { Help } from './Hud';
import { Unvon } from './ornament';
import { Rules } from './Rules';
import { freshSeed, remember } from './seed';
import { MuteButton } from './Volume';
import { clock, DIFF, SIZE } from './uz';

export const VERSION = '2.0';

/** Tus va to'qlik: 0 och krem, 1 deyarli qora */
export const paint = (hue: number, shade: number): number =>
  shade < 0.5 ? hsl(hue / 360, 0.42 + shade * 0.4, 0.9 - shade * 0.92) : hsl(hue / 360, 0.62 - (shade - 0.5) * 0.3, 0.44 - (shade - 0.5) * 0.6);
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

const KEY = 'crownworld2.menu2';
interface Prefs { name: string; crest: number; hue: number; shade: number; size: SizeId; diff: number; realms: number; minors: number; off: Rule[] }
function prefs(): Prefs {
  // Birinchi marta kirgan odam oson darajadan boshlaydi, tanlagan darajasi keyin eslab qolinadi
  const base: Prefs = { name: 'Turoniya', crest: 0, hue: 134, shade: 0.72, size: 'M', diff: 0, realms: SIZES.M.realms, minors: SIZES.M.minors, off: [] };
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
    <div className="saved">
      <small>{s.slot === AUTO ? "Oxirgi o'yin" : s.slot === PREV ? "Oldingi o'yin" : `${s.slot}-joy`}</small>
      <b>{s.name}, {worldName(s.state.opt.seed)}</b>
      <small>{clock(s.time)} o'ynaldi, yer {(s.share * 100).toFixed(1)}%, {ago < 1 ? 'hozirgina' : ago < 60 ? `${ago} daqiqa oldin` : ago < 1440 ? `${Math.round(ago / 60)} soat oldin` : `${Math.round(ago / 1440)} kun oldin`}.</small>
      <button className="gold" onClick={open}>Davom etish</button>
    </div>
  );
}

/** Yer ranglari katta xaritadagidek (shader.ts, LAND) */
const LAND = [0x7f8fbe, 0xc3cf98, 0x5f8f68, 0xecd3a0, 0xf0c99f, 0xa9ad86, 0xdcb3b4, 0xf3e4e6, 0x6f86bb];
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

export function Menu({ client, onPlay }: { client: Client; onPlay: (time?: number) => void }) {
  const [p, setP] = useState(prefs);
  const [seed, setSeed] = useState(() => freshSeed(p.size));
  const typed = useRef(false); // urug'ni o'yinchining o'zi yozgan
  const another = (size = p.size) => { typed.current = false; setSeed(freshSeed(size)); };
  const [saves, setSaves] = useState<SaveRow[]>([]);
  const [tab, setTab] = useState<'new' | 'saves' | 'help'>('new');
  const [tint, setTint] = useState<'color' | 'crest' | ''>('');
  const [edit, setEdit] = useState(false);
  const [more, setMore] = useState(false);
  const [teach, setTeach] = useState(guideOn);
  const [rules, setRules] = useState(false);
  const open = (k: 'color' | 'crest') => () => setTint(tint === k ? '' : k);
  const set = (q: Partial<Prefs>) => setP((o) => ({ ...o, ...q }));
  const color = paint(p.hue, p.shade);

  /** Brauzer saqlashga ruxsat bermaydi: maxfiy rejim yoki cookie taqiqlangan */
  const [locked, setLocked] = useState(false);
  // O'yindan chiqilganda oxirgi saqlov hali yozilayotgan bo'ladi: yozilgach, ro'yxat yangilanadi
  useEffect(() => { listSaves().then((s) => setSaves(s.sort((a, b) => b.at - a.at)), () => setLocked(true)); }, [client.stored]);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* maxfiy rejim */ } }, [p]);
  // Urug' qo'lda yozilayotganda yoki son tez-tez bosilganda har safar dunyo qurilmasin
  useEffect(() => {
    const t = setTimeout(() => client.generate(seed.trim() || '0', p.size, { realms: p.realms, minors: p.minors }), 350);
    return () => clearTimeout(t);
  }, [client, seed, p.size, p.realms, p.minors]);

  const w = client.world;
  const ready = w && !client.busy && w.seed === (seed.trim() || '0') && w.size === p.size;
  /** Boshlansa, eski tugamagan o'yin o'chib ketadi: avval so'raladi */
  const [ask, setAsk] = useState<{ old: SaveRow; go: () => void } | null>(null);
  const guard = (go: () => void, opening?: SaveRow) => { const old = victim(saves, opening); if (old) setAsk({ old, go }); else go(); };
  const spare = MANUAL.find((k) => !saves.some((s) => s.slot === k));
  const play = (s: SaveRow) => () => guard(() => { client.load(s.state); onPlay(s.time); }, s);
  useEffect(() => { if (ready) remember(w.seed, w.size); }, [ready, w]);
  const world = worldName(seed.trim() || '0'), last = saves[0];
  return (
    <>
      <aside className="menu">
        <div className="title"><Unvon w={440} h={150} /><h1>Tojnoma</h1></div>
        <nav>{([['new', "Yangi o'yin"], ['saves', 'Saqlanganlar'], ['help', "Qo'llanma"]] as const).map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</nav>
        {tab === 'help' ? <Help /> : tab === 'saves' ? (saves.length ? <>{saves.map((s) => <Saved key={s.slot} s={s} open={play(s)} />)}<p className="note">Yangi o'yin boshlasangiz, tugamagan oxirgi o'yiningiz "Oldingi o'yin" bo'lib qoladi.</p></> : <p className="note">{locked ? "Bu brauzer saqlashga ruxsat bermayapti (maxfiy rejim yoki cookie taqiqlangan)." : "Hali saqlangan o'yin yo'q. O'yin o'zi har 45 soniyada saqlanadi."}</p>) : <>
          {!edit && <p className="lead"><i>B</i>ir kechada saltanat quladi, toj besh bo'lakka singan. To'rt guvohdan biri otangizni sotgan. Kimligini toping, toj bo'laklarini yig'ing, yurtni qayta birlashtiring.</p>}
          {!edit ? <div className="realm brief"><Pennant color={color} w={30} h={50} crest={p.crest} />
            <span><b>{p.name.trim() || 'Turoniya'}</b><small>{DIFF[p.diff][1]} daraja, {SIZE[p.size].toLowerCase()} dunyo</small></span>
            <button onClick={() => setEdit(true)} aria-expanded={false}>O'zgartirish</button>
          </div> : <>
            <div className="realm"><Pennant color={color} w={30} h={50} crest={p.crest} />
              <label><small>Davlatingiz nomi</small><input value={p.name} maxLength={16} onChange={(e) => set({ name: e.target.value })} aria-label="Davlat nomi" /></label>
              <span className="links"><button className={tint === 'color' ? 'on' : ''} onClick={open('color')} aria-expanded={tint === 'color'}>Rangi</button><button className={tint === 'crest' ? 'on' : ''} onClick={open('crest')} aria-expanded={tint === 'crest'}>Gerbi</button></span>
            </div>
            {tint === 'crest' && <div className="crests">{Array.from({ length: CRESTS }, (_, i) => <button key={i} className={i === p.crest ? 'on' : ''} onClick={() => set({ crest: i })} aria-label={`${i + 1}-gerb`} aria-pressed={i === p.crest}><svg width={30} height={30} viewBox="0 0 26 26"><Emblem n={i} x={0} y={0} size={26} /></svg></button>)}</div>}
            {tint === 'color' && <div className="tint">
              <label>Tusi<input type="range" min={0} max={359} value={p.hue} onChange={(e) => set({ hue: +e.target.value })} style={{ background: `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 359].map((h) => css(paint(h, Math.min(0.55, p.shade)))).join()})` }} /></label>
              <label>To'qligi<input type="range" min={0} max={1} step={0.01} value={p.shade} onChange={(e) => set({ shade: +e.target.value })} style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((s) => css(paint(p.hue, s))).join()})` }} /></label>
            </div>}
            <div className="levels" role="group" aria-label="Qiyinlik">{DIFF.map(([, b], i) => <button key={b} className={i === p.diff ? 'on' : ''} aria-pressed={i === p.diff} onClick={() => set({ diff: i })}>{b}</button>)}</div>
            <p className="level-note">{DIFF[p.diff][2]}</p>
            {more && <div className="world">
              <div className="levels" role="group" aria-label="Xarita hajmi"><span>Xarita hajmi</span>{(['S', 'M', 'L'] as const).map((s) => <button key={s} className={s === p.size ? 'on' : ''} title={`${SIZES[s].w} × ${SIZES[s].h}`} aria-pressed={s === p.size} onClick={() => { set({ size: s, realms: SIZES[s].realms, minors: SIZES[s].minors }); if (s !== p.size && !typed.current) another(s); }}>{SIZE[s]}</button>)}</div>
              <Stepper text="Raqib davlatlar" v={p.realms} set={(realms) => set({ realms })} range={COUNTS.realms} step={1} />
              <Stepper text="Mayda bekliklar" v={p.minors} set={(minors) => set({ minors })} range={COUNTS.minors} step={10} />
              <div className="step"><span>Xarita urug'i</span><input value={seed} maxLength={20} onChange={(e) => { typed.current = true; setSeed(e.target.value); }} aria-label="Xarita urug'i" /></div>
            </div>}
            <div className="levels teach" role="group" aria-label="O'yin boshida xaritada o'rgatish"><span>Boshida xaritada o'rgatish</span>{([[true, 'Ha'], [false, "Yo'q"]] as const).map(([v, t]) => <button key={t} className={v === teach ? 'on' : ''} aria-pressed={v === teach} onClick={() => { setTeach(v); keepGuide(v); }}>{t}</button>)}</div>
            <div className="ends"><button className="link" onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Dunyo sozlamalarini yopish' : 'Dunyo sozlamalari'}</button><button className="link" onClick={() => { setEdit(false); setMore(false); setTint(''); }}>Tayyor</button></div>
          </>}
          {locked && <p className="note">Bu brauzer saqlashga ruxsat bermayapti (maxfiy rejim yoki cookie taqiqlangan). O'ynash mumkin, lekin sahifa yopilsa, o'yin yo'qoladi.</p>}
          <button className="play" disabled={!ready} onClick={() => guard(() => {
            client.start({ seed: w!.seed, size: p.size, difficulty: p.diff, name: p.name.trim() || 'Turoniya', color, crest: p.crest, realms: p.realms, minors: p.minors, off: p.off });
            onPlay();
          })}>{ready ? "O'ynash" : 'Dunyo yaratilmoqda…'}</button>
          <button className="link" onClick={() => setRules(!rules)} aria-expanded={rules}>{rules ? 'Yangi qoidalarni yopish' : `Yangi qoidalar (sinov): ${RULES.length - p.off.length}/${RULES.length} yoqilgan`}</button>
          {rules && <Rules off={p.off} set={(off) => set({ off })} />}
          {last && !rules && <button className="resume" onClick={play(last)}><b>Davom etish</b><small>{last.name}, {worldName(last.state.opt.seed)}, {clock(last.time)} o'ynalgan</small></button>}
        </>}
        <div className="edition"><small>Sinov nashri {VERSION}</small><FeedbackButton link /><MuteButton text /></div>
      </aside>
      <div className="globe panel">
        <Overview world={ready ? w : null} />
        <div>
          <b>{world}</b>
          <small>{ready ? `${w.parts[0]} ta katta quruqlik${w.parts[1] ? `, ${w.parts[1]} ta orol` : ''}` : 'Dunyo chizilmoqda…'}</small>
          <button onClick={() => another()}>Boshqa dunyo</button>
        </div>
      </div>
      {ask && <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) setAsk(null); }}><Panel className="modal" title="Eski o'yin o'chib ketadi" onClose={() => setAsk(null)}>
        <p>Ikkita tugamagan o'yiningiz bor. Davom etsangiz, eskirog'i o'chadi: <b>{ask.old.name}, {worldName(ask.old.state.opt.seed)}</b>, {clock(ask.old.time)} o'ynalgan, yer {(ask.old.share * 100).toFixed(1)}%.</p>
        {spare && <button className="gold" onClick={() => { copySave(ask.old, spare).then(ask.go, ask.go); }}>{spare}-joyga saqlab, davom etish</button>}
        <button onClick={ask.go}>O'chirib, davom etish</button>
        <button onClick={() => setAsk(null)}>Bekor qilish</button>
      </Panel></div>}
    </>
  );
}
