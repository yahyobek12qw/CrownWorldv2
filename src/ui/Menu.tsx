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
import { L, many } from '../lang/lang';
import { ownDefault, ownName, place } from '../lang/names';
import { LangPick } from './Lang';
import { clock } from './scale';
import { T } from './words';

export const VERSION = '2.0';

/** Tus va to'qlik: 0 och krem, 1 deyarli qora */
export const paint = (hue: number, shade: number): number =>
  shade < 0.5 ? hsl(hue / 360, 0.42 + shade * 0.4, 0.9 - shade * 0.92) : hsl(hue / 360, 0.62 - (shade - 0.5) * 0.3, 0.44 - (shade - 0.5) * 0.6);
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

const KEY = 'crownworld2.menu2';
interface Prefs { name: string; crest: number; hue: number; shade: number; size: SizeId; diff: number; realms: number; minors: number; off: Rule[] }
function prefs(): Prefs {
  // Birinchi marta kirgan odam oson darajadan boshlaydi, tanlagan darajasi keyin eslab qolinadi
  const base: Prefs = { name: ownDefault(), crest: 0, hue: 134, shade: 0.72, size: 'M', diff: 0, realms: SIZES.M.realms, minors: SIZES.M.minors, off: [] };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; }
}

function Stepper({ text, v, set, range: [lo, hi], step }: { text: string; v: number; set: (n: number) => void; range: readonly [number, number]; step: number }) {
  return (
    <div className="step"><span>{text}</span>
      <button disabled={v <= lo} onClick={() => set(Math.max(lo, v - step))} aria-label={`${text}: ${L('kamaytirish', 'fewer')}`}>−</button><b>{v}</b>
      <button disabled={v >= hi} onClick={() => set(Math.min(hi, v + step))} aria-label={`${text}: ${L("ko'paytirish", 'more')}`}>+</button>
    </div>
  );
}

/** Saqlangan o'yin nomi: davlat va dunyo */
const title = (s: SaveRow): string => `${ownName(s.name)}, ${place(worldName(s.state.opt.seed))}`;
function Saved({ s, open }: { s: SaveRow; open: () => void }) {
  const ago = Math.round((Date.now() - s.at) / 60000), h = Math.round(ago / 60), d = Math.round(ago / 1440);
  const when = ago < 1 ? L('hozirgina', 'just now') : ago < 60 ? L(`${ago} daqiqa oldin`, `${ago} min ago`) : ago < 1440 ? L(`${h} soat oldin`, `${many(h, 'hour')} ago`) : L(`${d} kun oldin`, `${many(d, 'day')} ago`);
  return (
    <div className="saved">
      <small>{s.slot === AUTO ? L("Oxirgi o'yin", 'Latest game') : s.slot === PREV ? L("Oldingi o'yin", 'Previous game') : L(`${s.slot}-joy`, `Slot ${s.slot}`)}</small>
      <b>{title(s)}</b>
      <small>{L(`${clock(s.time)} o'ynaldi, yer`, `Played ${clock(s.time)}, land`)} {(s.share * 100).toFixed(1)}%, {when}.</small>
      <button className="gold" onClick={open}>{L('Davom etish', 'Continue')}</button>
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
  return <canvas ref={ref} width={W} height={H} className={world ? '' : 'wait'} aria-label={L('Butun dunyo xaritasi', 'Map of the whole world')} />;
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
  const world = place(worldName(seed.trim() || '0')), last = saves[0];
  const lead = L("Bir kechada saltanat quladi, toj besh bo'lakka singan. To'rt guvohdan biri otangizni sotgan. Kimligini toping, toj bo'laklarini yig'ing, yurtni qayta birlashtiring.", 'In one night the sultanate fell and the crown broke into five pieces. One of four witnesses betrayed your father. Find out who it was, gather the pieces and unite the land again.');
  return (
    <>
      <aside className="menu">
        <div className="title"><Unvon w={440} h={150} /><h1>Tojnoma</h1></div>
        <LangPick />
        <nav>{([['new', L("Yangi o'yin", 'New game')], ['saves', L('Saqlanganlar', 'Saved games')], ['help', L("Qo'llanma", 'How to play')]] as const).map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</nav>
        {tab === 'help' ? <Help /> : tab === 'saves' ? (saves.length ? <>{saves.map((s) => <Saved key={s.slot} s={s} open={play(s)} />)}<p className="note">{L("Yangi o'yin boshlasangiz, tugamagan oxirgi o'yiningiz “Oldingi o'yin” bo'lib qoladi.", 'If you start a new game, your unfinished latest game stays here as “Previous game”.')}</p></> : <p className="note">{locked ? L('Bu brauzer saqlashga ruxsat bermayapti (maxfiy rejim yoki cookie taqiqlangan).', 'This browser does not allow saving (private mode, or cookies are blocked).') : L("Hali saqlangan o'yin yo'q. O'yin o'zi har 45 soniyada saqlanadi.", 'No saved games yet. The game saves itself every 45 seconds.')}</p>) : <>
          {!edit && <p className="lead"><i>{lead[0]}</i>{lead.slice(1)}</p>}
          {!edit ? <div className="realm brief"><Pennant color={color} w={30} h={50} crest={p.crest} />
            <span><b>{ownName(p.name.trim() || ownDefault())}</b><small>{L(`${T.DIFF[p.diff][1]} daraja, ${T.SIZE[p.size].toLowerCase()} dunyo`, `${T.DIFF[p.diff][1]}, ${T.SIZE[p.size].toLowerCase()} world`)}</small></span>
            <button onClick={() => setEdit(true)} aria-expanded={false}>{L("O'zgartirish", 'Change')}</button>
          </div> : <>
            <div className="realm"><Pennant color={color} w={30} h={50} crest={p.crest} />
              <label><small>{L('Davlatingiz nomi', 'Name of your realm')}</small><input value={ownName(p.name)} maxLength={16} onChange={(e) => set({ name: e.target.value })} aria-label={L('Davlat nomi', 'Realm name')} /></label>
              <span className="links"><button className={tint === 'color' ? 'on' : ''} onClick={open('color')} aria-expanded={tint === 'color'}>{L('Rangi', 'Color')}</button><button className={tint === 'crest' ? 'on' : ''} onClick={open('crest')} aria-expanded={tint === 'crest'}>{L('Gerbi', 'Crest')}</button></span>
            </div>
            {tint === 'crest' && <div className="crests">{Array.from({ length: CRESTS }, (_, i) => <button key={i} className={i === p.crest ? 'on' : ''} onClick={() => set({ crest: i })} aria-label={L(`${i + 1}-gerb`, `Crest ${i + 1}`)} aria-pressed={i === p.crest}><svg width={30} height={30} viewBox="0 0 26 26"><Emblem n={i} x={0} y={0} size={26} /></svg></button>)}</div>}
            {tint === 'color' && <div className="tint">
              <label>{L('Tusi', 'Hue')}<input type="range" min={0} max={359} value={p.hue} onChange={(e) => set({ hue: +e.target.value })} style={{ background: `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 359].map((h) => css(paint(h, Math.min(0.55, p.shade)))).join()})` }} /></label>
              <label>{L("To'qligi", 'Darkness')}<input type="range" min={0} max={1} step={0.01} value={p.shade} onChange={(e) => set({ shade: +e.target.value })} style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((s) => css(paint(p.hue, s))).join()})` }} /></label>
            </div>}
            <div className="levels" role="group" aria-label={L('Qiyinlik', 'Difficulty')}>{T.DIFF.map(([, b], i) => <button key={b} className={i === p.diff ? 'on' : ''} aria-pressed={i === p.diff} onClick={() => set({ diff: i })}>{b}</button>)}</div>
            <p className="level-note">{T.DIFF[p.diff][2]}</p>
            {more && <div className="world">
              <div className="levels" role="group" aria-label={L('Xarita hajmi', 'Map size')}><span>{L('Xarita hajmi', 'Map size')}</span>{(['S', 'M', 'L'] as const).map((s) => <button key={s} className={s === p.size ? 'on' : ''} title={`${SIZES[s].w} × ${SIZES[s].h}`} aria-pressed={s === p.size} onClick={() => { set({ size: s, realms: SIZES[s].realms, minors: SIZES[s].minors }); if (s !== p.size && !typed.current) another(s); }}>{T.SIZE[s]}</button>)}</div>
              <Stepper text={L('Raqib davlatlar', 'Rival realms')} v={p.realms} set={(realms) => set({ realms })} range={COUNTS.realms} step={1} />
              <Stepper text={L('Mayda bekliklar', 'Minor beyliks')} v={p.minors} set={(minors) => set({ minors })} range={COUNTS.minors} step={10} />
              <div className="step"><span>{L("Xarita urug'i", 'Map seed')}</span><input value={seed} maxLength={20} onChange={(e) => { typed.current = true; setSeed(e.target.value); }} aria-label={L("Xarita urug'i", 'Map seed')} /></div>
            </div>}
            <div className="levels teach" role="group" aria-label={L("O'yin boshida xaritada o'rgatish", 'Teach me on the map at the start')}><span>{L("Boshida xaritada o'rgatish", 'Show me how at the start')}</span>{([[true, L('Ha', 'Yes')], [false, L("Yo'q", 'No')]] as const).map(([v, t]) => <button key={t} className={v === teach ? 'on' : ''} aria-pressed={v === teach} onClick={() => { setTeach(v); keepGuide(v); }}>{t}</button>)}</div>
            <div className="ends"><button className="link" onClick={() => setMore(!more)} aria-expanded={more}>{more ? L('Dunyo sozlamalarini yopish', 'Hide world settings') : L('Dunyo sozlamalari', 'World settings')}</button><button className="link" onClick={() => { setEdit(false); setMore(false); setTint(''); }}>{L('Tayyor', 'Done')}</button></div>
          </>}
          {locked && <p className="note">{L("Bu brauzer saqlashga ruxsat bermayapti (maxfiy rejim yoki cookie taqiqlangan). O'ynash mumkin, lekin sahifa yopilsa, o'yin yo'qoladi.", 'This browser does not allow saving (private mode, or cookies are blocked). You can play, but the game will be lost when you close the page.')}</p>}
          <button className="play" disabled={!ready} onClick={() => guard(() => {
            client.start({ seed: w!.seed, size: p.size, difficulty: p.diff, name: ownName(p.name.trim() || ownDefault()), color, crest: p.crest, realms: p.realms, minors: p.minors, off: p.off });
            onPlay();
          })}>{ready ? L("O'ynash", 'Play') : L('Dunyo yaratilmoqda…', 'Creating the world…')}</button>
          <button className="link" onClick={() => setRules(!rules)} aria-expanded={rules}>{rules ? L('Yangi qoidalarni yopish', 'Hide the new rules') : L(`Yangi qoidalar (sinov): ${RULES.length - p.off.length}/${RULES.length} yoqilgan`, `New rules (test): ${RULES.length - p.off.length} of ${RULES.length} on`)}</button>
          {rules && <Rules off={p.off} set={(off) => set({ off })} />}
          {last && !rules && <button className="resume" onClick={play(last)}><b>{L('Davom etish', 'Continue')}</b><small>{title(last)}, {L(`${clock(last.time)} o'ynalgan`, `played ${clock(last.time)}`)}</small></button>}
        </>}
        <div className="edition"><small>{L('Sinov nashri', 'Test version')} {VERSION}</small><FeedbackButton link /><MuteButton text /></div>
      </aside>
      <div className="globe panel">
        <Overview world={ready ? w : null} />
        <div>
          <b>{world}</b>
          <small>{ready ? L(`${w.parts[0]} ta katta quruqlik${w.parts[1] ? `, ${w.parts[1]} ta orol` : ''}`, `${many(w.parts[0], 'large landmass', 'large landmasses')}${w.parts[1] ? `, ${many(w.parts[1], 'island')}` : ''}`) : L('Dunyo chizilmoqda…', 'Drawing the world…')}</small>
          <button onClick={() => another()}>{L('Boshqa dunyo', 'Another world')}</button>
        </div>
      </div>
      {ask && <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) setAsk(null); }}><Panel className="modal" title={L("Eski o'yin o'chib ketadi", 'An old game will be deleted')} onClose={() => setAsk(null)}>
        <p>{L("Ikkita tugamagan o'yiningiz bor. Davom etsangiz, eskirog'i o'chadi:", 'You have two unfinished games. If you go on, the older one will be deleted:')} <b>{title(ask.old)}</b>, {L(`${clock(ask.old.time)} o'ynalgan, yer`, `played ${clock(ask.old.time)}, land`)} {(ask.old.share * 100).toFixed(1)}%.</p>
        {spare && <button className="gold" onClick={() => { copySave(ask.old, spare).then(ask.go, ask.go); }}>{L(`${spare}-joyga saqlab, davom etish`, `Save it to slot ${spare} and go on`)}</button>}
        <button onClick={ask.go}>{L("O'chirib, davom etish", 'Delete it and go on')}</button>
        <button onClick={() => setAsk(null)}>{L('Bekor qilish', 'Cancel')}</button>
      </Panel></div>}
    </>
  );
}
