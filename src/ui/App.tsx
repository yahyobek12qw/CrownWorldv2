import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MapView, short } from '../render/view';
import type { SimEvent } from '../sim/sim';
import { Client } from '../worker/client';
import { Bar, Board, Clock, Help, NationCard, Offers, tierOf, Toasts, useEscape, Wars } from './Hud';
import { Panel } from './bits';
import { Menu } from './Menu';
import { NOTE, TERRAIN, TIER } from './uz';

const client = new Client();
if (import.meta.env.DEV || location.search.includes('sinov')) (window as unknown as { cw: Client }).cw = client;

interface Card { id: number; cell: number; x: number; y: number }

export function App() {
  useSyncExternalStore(client.subscribe, client.snapshot);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<MapView | null>(null);
  const [phase, setPhase] = useState<'menu' | 'play'>('menu');
  const [share, setShare] = useState(0.5);
  const [building, setBuilding] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [pause, setPause] = useState(false);
  const [help, setHelp] = useState(false);
  const [end, setEnd] = useState<{ win: boolean; by: number } | null>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string; bad?: boolean }[]>([]);
  const toastId = useRef(0);
  const oldSpeed = useRef(1);
  const spentHints = useRef(0);

  const say = useCallback((text: string, bad = false) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.filter((q) => q.text !== text).slice(-2), { id, text, bad }]);
    setTimeout(() => setToasts((t) => t.filter((q) => q.id !== id)), 4200);
  }, []);

  // ---- Xarita
  useEffect(() => {
    const v = new MapView(client);
    view.current = v;
    client.onWorld = () => v.setWorld();
    client.onBegin = () => v.begin();
    client.onFrame = (f) => v.apply(f);
    if (import.meta.env.DEV || location.search.includes('sinov')) (window as unknown as { view: MapView }).view = v;
    v.init(host.current!).catch((e) => { client.error = 'Xarita ochilmadi. Brauzerda WebGL yoqilganini tekshiring. ' + e; client.emit(); });
    return () => v.destroy();
  }, []);

  const f = client.frame;
  const started = !!f?.started;
  const live = useRef({ phase, share, building, started });
  live.current = { phase, share, building, started };

  useEffect(() => {
    const v = view.current!;
    v.onTap = (t) => {
      const s = live.current;
      if (s.phase !== 'play' || !client.opt) return;
      setCard(null);
      setTip(null);
      if (!s.started) { client.cmd({ t: 'start', cell: t.cell }); v.ring(t.cell, 0xffffff); return; }
      if (s.building) { client.cmd({ t: 'city', cell: t.cell }); setBuilding(false); return; }
      const o = client.owner[t.cell], n = client.nations[o];
      const war = client.frame?.wars.some((w) => w.foe === o);
      // Tinch davlatga tasodifan urush ochilib ketmasin: avval oyna chiqadi
      if (o && o !== client.player && (t.right || (!n.minor && !war))) { setCard({ id: o, cell: t.cell, x: t.x, y: t.y }); return; }
      if (t.right) return;
      client.cmd({ t: 'attack', cell: t.cell, share: s.share });
      if (o !== client.player && client.world!.terrain[t.cell]) v.ring(t.cell, o ? 0xff7a4d : 0xffe08a);
    };
    v.onHover = (cell, x, y) => {
      const s = live.current, w = client.world;
      const pick = s.phase === 'play' && (!s.started || s.building) && cell >= 0;
      if (v.ghost) {
        v.ghost.visible = pick && !s.started;
        if (pick) v.ghost.position.set((cell % w!.w) + 0.5, Math.floor(cell / w!.w) + 0.5);
      }
      if (cell < 0 || !w || s.phase !== 'play') { setTip(null); return; }
      const t = w.terrain[cell], o = client.owner[cell];
      setTip({ x, y, text: !t ? TERRAIN[0] : o ? `${client.nations[o].name} · ${TERRAIN[t]}` : `${TERRAIN[t]}, egasiz` });
    };
  }, []);

  // ---- Voqealar
  useEffect(() => client.onEvent((e: SimEvent) => {
    const me = client.player, nm = (n: number) => client.nations[n]?.name ?? '';
    switch (e.k) {
      case 'note': say(NOTE[e.code], e.code !== 'sailing'); break;
      case 'war': if (e.b === me) say(`${nm(e.a)} sizga urush ochdi!`, true); else if (e.a === me) say(`${nm(e.b)} bilan urush boshlandi.`); break;
      case 'attacked': if (client.nations[e.by].minor) say(`${nm(e.by)} sizga hujum qilmoqda.`, true); break;
      case 'peace': if (e.a === me || e.b === me) say(`${nm(e.a === me ? e.b : e.a)} bilan sulh tuzildi.`); break;
      case 'pact': if (e.a === me || e.b === me) say(`${nm(e.a === me ? e.b : e.a)} bilan shartnoma imzolandi.`); break;
      case 'refused': say(`${nm(e.a)} taklifni rad etdi.`, true); break;
      case 'dead': say(e.by === me ? `${nm(e.n)} taslim bo'ldi va sizga qo'shildi.` : `${nm(e.n)} davlati quladi.`); break;
      case 'spent': if (spentHints.current++ < 3) say("Askar tugadi, front to'xtadi. Yana kuch yuborish uchun o'sha yerni bosing."); break;
      case 'landed': say("Askarlar qirg'oqqa tushdi."); break;
      case 'city': if (e.owner === me) say('Yangi shaharga asos solindi.'); break;
      case 'cityTaken': {
        const c = client.cities.find((q) => q.cell === e.cell)?.name ?? 'Shahar';
        if (e.by === me) say(`${c} shahri olindi!`); else if (e.from === me) say(`${c} shahri qo'ldan ketdi!`, true);
        break;
      }
      case 'end': setEnd({ win: e.win, by: e.by }); client.speed(0); break;
    }
  }), [say]);

  // ---- Unvon oshishi
  const mine = client.live[client.player];
  const tier = mine && client.world ? tierOf(mine.cells / client.world.land) : 0;
  const bestTier = useRef(0);
  useEffect(() => {
    if (!started) { bestTier.current = 0; return; }
    if (tier > bestTier.current) { bestTier.current = tier; say(`Davlatingiz endi ${TIER[tier]}!`); }
  }, [tier, started, say]);

  // ---- Boshlangach yaqinlashish
  useEffect(() => {
    if (!started || phase !== 'play') return;
    const n = client.owner.indexOf(client.player);
    const l = client.labels.find((q) => q.n === client.player);
    const cell = l ? Math.floor(l.y) * client.world!.w + Math.floor(l.x) : n;
    if (cell >= 0) view.current?.focus(cell, 7);
  }, [started, phase]);

  // ---- Avtomatik saqlash
  useEffect(() => {
    if (phase !== 'play' || !started) return;
    const save = () => { if (!client.frame?.over) client.save('auto'); };
    const t = setInterval(save, 45000);
    const hide = () => { if (document.hidden) save(); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', hide); };
  }, [phase, started]);

  // ---- Tugmalar
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (live.current.phase !== 'play' || e.target instanceof HTMLInputElement) return;
      if (e.key >= '1' && e.key <= '9') setShare(+e.key / 10);
      if (e.key === '0') setShare(1);
      if (e.key === ' ') {
        e.preventDefault();
        const s = client.frame?.speed ?? 1;
        if (s) { oldSpeed.current = s; client.speed(0); } else client.speed(oldSpeed.current);
      }
      if (e.key === 'b') setBuilding((b) => !b);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  useEscape(() => { if (card) setCard(null); else if (building) setBuilding(false); else if (phase === 'play') togglePause(!pause); });

  const togglePause = (open: boolean) => {
    setPause(open);
    setHelp(false);
    if (open) { oldSpeed.current = client.frame?.speed || 1; client.speed(0); } else client.speed(oldSpeed.current);
  };
  const toMenu = () => {
    if (started && !client.frame?.over) client.save('auto');
    setPhase('menu'); setPause(false); setEnd(null); setCard(null); setBuilding(false);
    client.speed(1);
    view.current?.fit();
  };
  const play = () => { setPhase('play'); setEnd(null); setCard(null); client.speed(1); };
  const focus = (id: number) => {
    const l = client.labels.find((q) => q.n === id);
    if (l) view.current?.focus(Math.floor(l.y) * client.world!.w + Math.floor(l.x), Math.max(3.5, view.current.cam.z));
  };

  const cardPos = card && { left: Math.min(card.x + 14, window.innerWidth - 270), top: Math.max(10, Math.min(card.y + 10, window.innerHeight - 400)) };
  return (
    <div className={`app ${building || (phase === 'play' && !started) ? 'aim' : ''}`}>
      <div ref={host} className="map" />
      {phase === 'menu' && <Menu client={client} onPlay={play} />}
      {phase === 'play' && client.opt && <>
        {started && <div className="left"><Board client={client} focus={focus} /><Wars client={client} focus={focus} /></div>}
        <div className="right"><Clock client={client} onMenu={() => togglePause(true)} />{started && <Offers client={client} />}</div>
        {started && mine?.alive && <Bar client={client} share={share} setShare={setShare} building={building} setBuilding={setBuilding} />}
        {!started && f && <Panel className="pick"><b>Boshlash joyini tanlang</b><p>Xaritadagi istalgan bo'sh yerni bosing. Daryo bo'yi va o'tloq eng unumdor.</p></Panel>}
        {building && <Panel className="pick"><b>Shahar uchun joy tanlang</b><p>O'z yeringizdagi tekis joyni bosing. Bekor qilish: Esc.</p></Panel>}
        {card && cardPos && <div className="cardbox" style={cardPos}><NationCard client={client} id={card.id} cell={card.cell} share={share} close={() => setCard(null)} /></div>}
        {tip && !card && <div className="tip" style={{ left: tip.x + 14, top: tip.y + 16 }}>{tip.text}</div>}
      </>}
      {client.busy && phase === 'play' && <div className="busy">Dunyo tayyorlanmoqda…</div>}
      {pause && <div className="veil"><Panel title="To'xtatildi" className="modal" onClose={() => togglePause(false)}>
        {help ? <><Help /><button onClick={() => setHelp(false)}>Orqaga</button></> : <>
          <button className="gold" onClick={() => togglePause(false)}>Davom etish</button>
          <button onClick={() => setHelp(true)}>Qanday o'ynaladi</button>
          <div className="row">{['1', '2', '3'].map((s) => <button key={s} disabled={!started} onClick={() => { client.save(s); say(`${s}-joyga saqlandi.`); }}>{s}-joyga saqlash</button>)}</div>
          <p className="note">Xarita urug'i: <b>{client.world?.seed}</b></p>
          <button onClick={toMenu}>Bosh menyu</button>
        </>}
      </Panel></div>}
      {end && <div className="veil"><Panel className="modal" title={end.win ? "G'alaba!" : 'Mag\'lubiyat'}>
        <p>{end.win ? "Quruqlikning 60% i sizniki. Dunyo sizga bo'ysundi." : end.by && client.live[client.player]?.alive ? `${client.nations[end.by].name} quruqlikning 60% ini egalladi.` : `Davlatingiz quladi${end.by ? `, yerlaringiz ${client.nations[end.by].name} qo'lida` : ''}.`}</p>
        {mine && <p className="note">Aholi {short(mine.pop)}, vaqt {Math.floor((f?.time ?? 0) / 60)} daqiqa</p>}
        <button className="gold" onClick={toMenu}>Yangi o'yin</button>
        <button onClick={() => { setEnd(null); client.speed(1); }}>Kuzatishda davom etish</button>
      </Panel></div>}
      <Toasts list={toasts} />
      {client.error && <div className="fatal"><b>Xato yuz berdi.</b> {client.error.slice(0, 300)} <button onClick={() => location.reload()}>Qayta yuklash</button></div>}
    </div>
  );
}
