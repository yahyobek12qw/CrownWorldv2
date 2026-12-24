import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { MapView, NoWebgl, type Pull } from '../render/view';
import { L } from '../lang/lang';
import { clock, short, uiScale } from './scale';
import type { SimEvent } from '../sim/sim';
import { Client } from '../worker/client';
import type { City } from '../sim/sim';
import { startSpot } from './spots';
import type { Site } from '../sim/sites';
import { CityCard, compact, Help, HoverCard, LandCard, MiniMap, NationCard, Offers, PostCard, tierOf, Toasts, useEscape } from './Hud';
import { Orders, Page } from './Page';
import { Scene } from './art';
import { Panel } from './bits';
import { around, arrowNew, arrowUsed, nearEdge, strike, type Around, type Ground } from './arrow';
import { Epilogue, Letter, Prologue, StoryBook } from './Story';
import { Guide, guideOn, keepGuide, landOf } from './Guide';
import { Menu, VERSION } from './Menu';
import { AUTO, MANUAL } from '../worker/storage';
import { listen } from '../sound/listen';
import { sound } from '../sound/sound';
import { track } from '../track/track';
import { FeedbackButton } from './Feedback';
import { Volume } from './Volume';
import { RISE, RULES, SHIP, SUPPLY } from '../config';
import { Rules } from './Rules';
import { LangPick, useLang } from './Lang';
import { T } from './words';

const client = new Client();
if (import.meta.env.DEV || location.search.includes('sinov')) Object.assign(window, { cw: client, sound });

/** Bosilgan joydagi shahar: rasm katak o'lchamidan katta bo'lgani uchun atrofi ham hisoblanadi */
function cityAt(cell: number, z: number): City | undefined {
  const w = client.world!.w, r = Math.max(2.5, (13 * uiScale()) / z);
  return client.cities.find((c) => Math.hypot((c.cell % w) - (cell % w), Math.floor(c.cell / w) - Math.floor(cell / w)) < r);
}

/** Bosilgan joydagi noyob joy. Yaqinroqda shahar bo'lsa, shahar hisoblanadi */
function siteAt(cell: number, z: number): Site | undefined {
  const w = client.world!.w, r = Math.max(2.8, (14 * uiScale()) / z), d = (c: number) => Math.hypot((c % w) - (cell % w), Math.floor(c / w) - Math.floor(cell / w));
  const q = client.frame?.sites.find((k) => d(k.cell) < r), town = q && cityAt(cell, z);
  return q && town && d(town.cell) < d(q.cell) ? undefined : q;
}

/** Tinch davlatga hujum bir bosish yoki bir strelka bilan boshlanmaydi: avval oynasi chiqadi */
const calm = (o: number): boolean => o > 0 && (!client.nations[o].minor || client.live[o]?.lord > 0) && !client.frame?.wars.some((w) => w.foe === o);

/** from: strelka tortilgan katak, hujum shu yo'ldan boshlanadi */
interface Card { city?: City; post?: number; id: number; cell: number; x: number; y: number; from?: number }

export function App() {
  useSyncExternalStore(client.subscribe, client.snapshot);
  const lang = useLang();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<MapView | null>(null);
  const [ui, setUi] = useState(uiScale);
  const [phase, setPhase] = useState<'menu' | 'play'>('menu');
  const [share, setShare] = useState(0.5);
  const [building, setBuild] = useState(false);
  const [posting, setPost] = useState(false);
  const setBuilding = useCallback((b: boolean) => { setBuild(b); setPost(false); }, []);
  const setPosting = useCallback((b: boolean) => { setPost(b); setBuild(false); }, []);
  const [card, setCard] = useState<Card | null>(null);
  const [trade, setTrade] = useState(false);
  /** Boshlang'ich ko'rsatmaning nechanchisi ko'rinib turibdi, 0: yo'q */
  const [guide, setGuide] = useState(0);
  const pinned = useRef(-1);
  const [pause, setPause] = useState(false);
  const [help, setHelp] = useState(false);
  const [rules, setRules] = useState(false);
  /** Davlat qulayotgandagi tanlov oynasi */
  const [fall, setFall] = useState(false);
  /** Pauzani o'yinchi emas, sahifadan chiqib ketgani ochgan */
  const [away, setAway] = useState(false);
  /** Brauzer xaritani chiza olmaydi */
  const [noMap, setNoMap] = useState(false);
  const [book, setBook] = useState(false);
  const [end, setEnd] = useState<{ win: boolean; by: number } | null>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [hover, setHover] = useState(0);
  const [toasts, setToasts] = useState<{ id: number; text: string; bad?: boolean }[]>([]);
  const toastId = useRef(0);
  const oldSpeed = useRef(1), bookSpeed = useRef(1);
  const spentHints = useRef(0);
  const ruinAt = useRef(0);

  const say = useCallback((text: string, bad = false, ms = 4200) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.filter((q) => q.text !== text).slice(-2), { id, text, bad }]);
    setTimeout(() => setToasts((t) => t.filter((q) => q.id !== id)), ms);
  }, []);

  /** Yuborilgan qo'shin yoki kemani uyga qaytaradi */
  const recall = useCallback((id: number) => {
    const a = client.frame?.attacks.find((q) => q.id === id && !q.home), b = client.frame?.boats.find((q) => q.id === id && !q.back);
    if (!a && !b) return; // shu orada jang tugagan yoki kema yetib borgan
    client.cmd({ t: 'retreat', id });
    const foe = a?.to ? client.nations[a.to].name : '';
    say(b ? L('Kema orqaga burildi, askarlar uyga qaytmoqda.', 'The ship has turned around, the soldiers are coming home.') : L("Qo'shin uyga qaytmoqda.", 'The army is coming home.') + (foe ? L(` ${foe} bilan urush hali tugamadi.`, ` The war with ${foe} is not over yet.`) : ''));
  }, [say]);

  // ---- Xarita
  useEffect(() => {
    const v = new MapView(client);
    view.current = v;
    client.onWorld = () => v.setWorld();
    client.onBegin = () => v.begin();
    client.onFrame = (f) => v.apply(f);
    if (import.meta.env.DEV || location.search.includes('sinov')) (window as unknown as { view: MapView }).view = v;
    v.init(host.current!).catch((e) => { setNoMap(true); if (!(e instanceof NoWebgl)) { client.error = `${L('Xarita ochilmadi.', 'The map did not open.')} ${e}`; client.emit(); } });
    return () => { document.body.classList.remove('pulling'); v.destroy(); };
  }, []);

  useEffect(() => {
    const v = view.current!;
    v.menu = phase === 'menu';
    if (phase === 'play' && !live.current.started) v.fit();
  }, [phase]);

  useEffect(() => { view.current?.relang(); }, [lang]);

  useEffect(() => {
    const f = () => setUi(uiScale());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  const f = client.frame;
  const started = !!f?.started && !client.demo;
  // Boshlash uchun qulay joy: ko'rsatma shuni belgilaydi, sahifadagi tugma esa shundan boshlaydi
  const picking = phase === 'play' && !started && !client.demo && !!f?.sites.length;
  const spot = useMemo(() => (picking ? startSpot(landOf(client), client.owner, client.frame!.sites) : null), [picking, client.opt]);
  useEffect(() => {
    if (!spot || !guide) return;
    view.current!.fit(false, spot.cell % client.world!.w);
  }, [spot]);
  const live = useRef({ phase, share, building, posting, started });
  live.current = { phase, share, building, posting, started };

  useEffect(() => {
    const v = view.current!;
    /** Oxirgi hujum bosilgan joy: ketma-ket bosganda barmoq ostida chiqib qolgan × belgisi qo'shinni qaytarib yubormasin */
    let sent = { x: 0, y: 0, at: -9999 };
    v.onTap = (t) => {
      const s = live.current;
      if (s.phase !== 'play' || !client.opt) return;
      setCard(null);
      setTip(null);
      // Telefonda barmoq aniq tegmaydi: ko'rsatma belgisining yonini bosish ham o'sha joyni bosish degani
      if (pinned.current >= 0 && !t.right) { const q = v.toScreen(pinned.current); if (Math.hypot(q.x - t.x, q.y - 14 * uiScale() - t.y) < 34 * uiScale()) t.cell = pinned.current; }
      if (!s.started) { client.cmd({ t: 'start', cell: t.cell }); v.ring(t.cell, 0xffffff); return; }
      if (s.building) { client.cmd({ t: 'city', cell: t.cell }); setBuilding(false); return; }
      if (s.posting) { client.cmd({ t: 'post', cell: t.cell, share: s.share }); setPosting(false); return; }
      const back = performance.now() - sent.at < 1500 && Math.hypot(sent.x - t.x, sent.y - t.y) < 44 * uiScale() ? 0 : v.backAt(t.x, t.y);
      if (back) { recall(back); return; }
      // Belgi katakdan katta: uni bosish aynan noyob joyning o'zini bosish degani
      const site = siteAt(t.cell, v.cam.z);
      if (site) t.cell = site.cell;
      const o = client.owner[t.cell];
      if (o === client.player || (o && t.right)) {
        const w = client.world!.w, p = o === client.player && client.frame?.posts.find((q) => Math.hypot((q.cell % w) - (t.cell % w), Math.floor(q.cell / w) - Math.floor(t.cell / w)) < Math.max(3, (13 * uiScale()) / v.cam.z));
        if (p) { setCard({ post: p.id, id: o, cell: p.cell, x: t.x, y: t.y }); return; }
        const near = site ? undefined : cityAt(t.cell, v.cam.z);
        if (near?.owner === client.player) { setCard({ city: near, id: o, cell: near.cell, x: t.x, y: t.y }); return; }
      }
      if (o === client.player) { setCard({ post: 0, id: o, cell: t.cell, x: t.x, y: t.y }); return; }
      if (o && (t.right || calm(o))) { setCard({ id: o, cell: t.cell, x: t.x, y: t.y }); return; }
      if (t.right) { if (!o && client.world!.terrain[t.cell]) setCard({ id: 0, cell: t.cell, x: t.x, y: t.y }); return; }
      client.cmd({ t: 'attack', cell: t.cell, share: s.share });
      sent = { x: t.x, y: t.y, at: performance.now() };
      if (o !== client.player && client.world!.terrain[t.cell]) v.ring(t.cell, o ? 0xff7a4d : 0xffe08a);
    };
    // ---- Strelka: chegaradan yoki yurishdagi qo'shindan tortiladi
    const ground = (): Ground => ({ w: client.world!.w, h: client.world!.h, terrain: client.world!.terrain, owner: client.owner, me: client.player });
    let sides: Around | null = null, sidesAt = 0;
    v.onGrab = (x, y, hold) => {
      const s = live.current, f = client.frame;
      if (s.phase !== 'play' || !s.started || s.building || s.posting || !f || f.over || !client.live[client.player]?.alive) return null;
      const U = uiScale(), w = client.world!.w, far = (cx: number, cy: number) => { const q = v.toScreen(Math.floor(cy) * w + Math.floor(cx)); return Math.hypot(q.x - x, q.y - y); };
      const army = f.attacks.filter((a) => a.from === client.player && !a.home && !a.walk).map((a) => ({ a, d: Math.min(far(a.x, a.y), client.owner[a.ty * w + a.tx] === client.player ? Infinity : far(a.tx, a.ty)) })).sort((p, q) => p.d - q.d)[0];
      if (army && army.d < 20 * U) return { army: army.a.id, from: Math.floor(army.a.y) * w + Math.floor(army.a.x) };
      const cell = v.toCell(x, y);
      if (cell < 0 || client.owner[cell] !== client.player) return null;
      return hold || nearEdge(ground(), cell, (70 * U) / v.cam.z) ? { army: 0, from: cell } : null;
    };
    const aim = (p: Pull) => {
      const now = performance.now(), to = v.toCell(p.x, p.y);
      if (!sides || now - sidesAt > 1500) { sides = around(ground()); sidesAt = now; }
      return to < 0 ? -1 : strike(ground(), sides, p.from, to);
    };
    /** Jangdagi qo'shindan o'z yerimizga tortilgan strelka uni uyga qaytaradi. Boshlanish joyining yonida qo'yib yuborilsa, hech narsa bo'lmaydi */
    const homeward = (p: Pull) => {
      const to = v.toCell(p.x, p.y), q = v.toScreen(p.from);
      return p.army > 0 && to >= 0 && client.owner[to] === client.player && Math.hypot(q.x - p.x, q.y - p.y) > 34 * uiScale();
    };
    // Strelka tortilayotganda oynalar xiralashadi, maqsad davlat esa yoritiladi
    v.onPull = (on) => {
      document.body.classList.toggle('pulling', on);
      if (on) { setCard(null); setTip(null); }
      v.hover = 0;
      setHover(0);
    };
    v.onAim = (p) => {
      const f = client.frame!, cell = aim(p), over = cell < 0 ? 0 : client.owner[cell];
      if (v.hover !== over) { v.hover = over; setHover(over); }
      const army = p.army ? f.attacks.find((a) => a.id === p.army && !a.home) : undefined, troops = army ? army.troops : (client.live[client.player]?.ready ?? 0) * live.current.share;
      const stop = (text: string) => ({ cell: -1, text, tone: 0x8d8798 });
      if (homeward(p)) return { cell: v.toCell(p.x, p.y), text: L("Qo'shinni uyga qaytarish", 'Call the army home'), tone: 0x8d8798 };
      if (cell < 0) return stop(L('Bekor qilish', 'Cancel'));
      if (troops < 10) return stop(L('Askar yetarli emas', 'Not enough soldiers'));
      const o = client.owner[cell], name = o ? client.nations[o].name : L("bo'sh yer", 'empty land');
      if (calm(o)) return { cell, text: ['ally', 'vassal'].includes(client.relation(o)) ? L(`${name} bilan tinchlik bor`, `At peace with ${name}`) : L(`${name} bilan urush yo'q`, `Not at war with ${name}`), tone: 0xdf8a2b };
      return { cell, text: L(`${short(troops)} askar, ${name}`, `${short(troops)} soldiers, ${name}`), tone: 0 };
    };
    v.onLoose = (p) => {
      const cell = aim(p), o = client.owner[cell];
      sides = null;
      if (homeward(p)) { arrowUsed(); recall(p.army); return; }
      if (cell < 0) return;
      setCard(null);
      setTip(null);
      arrowUsed();
      if (calm(o)) { setCard({ id: o, cell, x: p.x, y: p.y, from: p.from }); return; }
      if (p.army) client.cmd({ t: 'steer', id: p.army, cell }); else client.cmd({ t: 'attack', cell, share: live.current.share, from: p.from });
      v.ring(cell, o ? 0xff7a4d : 0xffe08a);
    };
    v.onHover = (cell, x, y) => {
      const s = live.current, w = client.world;
      const pick = s.phase === 'play' && (!s.started || s.building || s.posting) && cell >= 0;
      v.pick = pick ? { cell, r: s.posting ? 15 : s.started ? 2 : 7, own: s.started } : null;
      const o = cell >= 0 && w && s.phase === 'play' ? client.owner[cell] : 0;
      v.hover = o !== client.player && !s.posting ? o : 0;
      setHover(s.started ? o : 0);
      if (cell < 0 || !w || s.phase !== 'play') { setTip(null); return; }
      if (!pick && v.backAt(x, y)) { setTip({ x, y, text: L('Askarni uyga qaytarish', 'Call the soldiers home') }); return; }
      const site = siteAt(cell, v.cam.z);
      if (site && !s.building && !s.posting) {
        const by = client.owner[site.cell];
        setTip({ x, y, text: `${T.SITE_TEXT[site.kind][0]}: ${T.SITE_TEXT[site.kind][1]}. ${!s.started ? L('Shuning yaqinidan boshlang', 'Start near this') : !by ? L('Hozir egasiz', 'Unclaimed for now') : by === client.player ? L('Sizniki', 'Yours') : L(`Egasi ${client.nations[by].name}`, `Held by ${client.nations[by].name}`)}` });
        return;
      }
      const t = w.terrain[cell], q = o ? cityAt(cell, v.cam.z) : undefined;
      // Davlat ma'lumoti tepadagi kartochkada, bu yerda faqat joyning o'zi
      if (q) { setTip({ x, y, text: q.ruin ? L(`${q.name} xarobasi`, `Ruins of ${q.name}`) : L(`${q.name}: ${short(q.pop)} aholi`, `${q.name}: ${short(q.pop)} people`) }); return; }
      if (o && s.started && !s.building) { setTip(null); return; }
      setTip({ x, y, text: !t ? T.TERRAIN[0] : o ? `${client.nations[o].name} · ${T.TERRAIN[t]}` : `${T.TERRAIN[t]}, ${L('egasiz', 'unclaimed')}` });
    };
  }, []);

  // ---- Voqealar
  useEffect(() => client.onEvent((e: SimEvent) => {
    const me = client.player, nm = (n: number) => client.nations[n]?.name ?? '', names = (l: number[]) => l.map(nm).join(', ');
    // Tez yurayotgan o'yinda urush bir necha soniyada hal bo'lib qolmasin: xavf paytida o'zi sekinlashadi
    const slow = () => { if ((client.frame?.speed ?? 1) < 2) return ''; client.speed(1); return L(" O'yin 1× tezlikka tushdi.", ' The game slowed to 1× speed.'); };
    switch (e.k) {
      case 'note': say(T.NOTE[e.code], true); break;
      case 'sail': {
        const raft = !!e.full && e.full <= SHIP.raft, k = short(e.full ?? 0);
        say(`${e.full ? L(`Kemaga faqat ${k} askar sig'di${raft ? ", ko'prog'iga port kerak" : ''}.`, `Only ${k} soldiers fit on board${raft ? ': you need a port to send more' : ''}.`) : L("Askarlar yo'lga chiqdi.", 'Your soldiers have set sail.')} ${L(`${clock(e.sec)} dan keyin qirg'oqqa tushadi.`, `They will land in ${clock(e.sec)}.`)}`, false, e.full ? 6500 : 4200);
        break;
      }
      case 'cut': say(e.from !== me ? L(`${nm(e.from)} qo'shini o'ralib qoldi: oziqsiz tez kamayadi!`, `The army of ${nm(e.from)} is surrounded: without food it will shrink fast!`)
        : L(`${e.to ? "Qo'shiningiz" : "Qo'riqchingiz"} shaharlardan uzilib qoldi! Yo'l ochilmasa, ${SUPPLY.grace} soniyadan keyin kamaya boshlaydi.`, `Your ${e.to ? 'army' : 'guard'} is cut off from your cities! Open a way through, or it will start to shrink in ${SUPPLY.grace} seconds.`), e.from === me, 6500); view.current?.ring(e.cell, 0xff7a4d); break;
      case 'broke': say(L("Xazina bo'sh: maosh berilmayapti, askar tarqalyapti. Yurishdagi qo'shinni qaytaring.", 'The treasury is empty: soldiers are not being paid and are leaving. Recall the armies in the field.'), true, 7000); break;
      case 'league': say(e.on === me ? L(`${names(e.crew)} sizga qarshi birlashdi! ${e.sec} soniyadan keyin birga urush ochadi.`, `${names(e.crew)} have united against you! In ${e.sec} seconds they will declare war together.`) + slow() : L(`${names(e.crew)} ${nm(e.on)} davlatiga qarshi birlashdi.`, `${names(e.crew)} have united against ${client.campName(e.on)}.`), e.on === me, 9000); break;
      case 'leagueEnd': if (e.on === me) say(L('Sizga qarshi ittifoq tarqaldi.', 'The league against you has broken up.')); else if (e.crew.includes(me)) say(L(`${nm(e.on)} davlatiga qarshi ittifoq tarqaldi.`, `The league against ${nm(e.on)} has broken up.`)); break;
      case 'betray': if (e.a === me) say(L(`${nm(e.b)} bilan shartnomani buzdingiz. Buni hamma davlat eslab qoladi.`, `You broke your pact with ${nm(e.b)}. Every realm will remember it.`), true, 6500); break;
      case 'fallen': setCard(null); setFall(true); client.speed(0); break;
      case 'rise': say(L(`Eski yurtingizda xalq qo'zg'oldi, davlatingiz tiklandi! Bosqinchilar ${RISE.shield / 60} daqiqa tegmaydi.`, `The people of your old land have risen and your realm is restored! The invaders will leave you alone for ${RISE.shield / 60} minutes.`), false, 9000); view.current?.home(); break;
      case 'plot': say(L(`${nm(e.by)} ${e.to === me ? 'sizga' : `${nm(e.to)} davlatiga`} hujumga tayyorlanmoqda${e.site ? `, maqsadi: ${T.SITE_TEXT[e.site][0]}` : ''}. ${e.sec} soniya bor!`,
        `${nm(e.by)} is preparing to attack ${e.to === me ? 'you' : nm(e.to)}${e.site ? `, target: ${T.SITE_TEXT[e.site][0]}` : ''}. You have ${e.sec} seconds!`) + (e.to === me ? slow() : ''), true); break;
      case 'site': if (e.by === me) { say(`${L(`${T.SITE_TEXT[e.kind][0]} sizniki!`, `${T.SITE_TEXT[e.kind][0]} is yours!`)} ${T.SITE_TEXT[e.kind][2]}`); view.current?.ring(e.cell, 0xffd35c); } else say(L(`${T.SITE_TEXT[e.kind][0]} qo'ldan ketdi: endi ${nm(e.by) || 'egasiz'}.`, `${T.SITE_TEXT[e.kind][0]} lost: ${nm(e.by) ? `now held by ${nm(e.by)}` : 'now unclaimed'}.`), true); break;
      case 'plotOff': say(L(`${nm(e.by)} hujum qilish fikridan qaytdi.`, `${nm(e.by)} changed its mind about attacking.`)); break;
      case 'danger': { const c = client.cities.find((k) => k.cell === e.cell)?.name; say(L(`Dushman ${c ? `${c} shahriga` : 'shaharga'} yaqinlashdi!`, `The enemy is closing in on ${c ?? 'your city'}!`), true); } break;
      case 'fleet': say(L(`${nm(e.by)} kemalari qirg'og'ingizga kelmoqda!`, `Ships from ${nm(e.by)} are heading for your shore!`), true); break;
      case 'postLost': say(L("Qo'riqchi yo'q qilindi.", 'Your guard was wiped out.'), true); break;
      case 'beach': say(L(`${nm(e.by)} qirg'og'ingizga askar tushirdi!`, `${nm(e.by)} has landed soldiers on your shore!`), true); break;
      case 'river': say(e.to === me ? L(`${nm(e.from)} daryodan o'tib kelmoqda!`, `${nm(e.from)} is crossing the river toward you!`) : L("Askarlaringiz daryodan o'tmoqda.", 'Your soldiers are crossing the river.'), e.to === me); break;
      case 'pactEnd': say(L(`${nm(e.a === me ? e.b : e.a)} bilan shartnoma muddati tugadi.`, `Your pact with ${nm(e.a === me ? e.b : e.a)} has run out.`)); break;
      case 'free': if (e.lord === me) say(L(`${nm(e.v)} mustaqillik e'lon qildi!`, `${nm(e.v)} has declared independence!`), true); break;
      case 'built': say(L(`${T.BUILD_TEXT[e.what][0]} qurib bitkazildi.`, `${T.BUILD_TEXT[e.what][0]}: construction finished.`)); break;
      case 'pocket': say(L("O'ralib qolgan mayda yerlar sizga qo'shildi.", 'Small pockets of land you had surrounded are now yours.')); break;
      case 'war': if (e.b === me) say(L(`${nm(e.a)} sizga urush ochdi!`, `${nm(e.a)} has declared war on you!`) + (client.nations[e.a].minor ? '' : slow()), true); else if (e.a === me) say(L(`${nm(e.b)} bilan urush boshlandi.`, `You are now at war with ${nm(e.b)}.`)); break;
      case 'attacked': if (client.nations[e.by].minor) say(L(`${nm(e.by)} sizga hujum qilmoqda.`, `${nm(e.by)} is attacking you.`), true); break;
      case 'dead': say(e.by === me ? L(`${nm(e.n)} taslim bo'ldi va sizga qo'shildi.`, `${nm(e.n)} has surrendered and joined you.`) : L(`${nm(e.n)} davlati quladi.`, `${nm(e.n)} has fallen.`)); break;
      case 'refused': if (e.kind === 'peace' && compact()) say(e.why ? `${nm(e.a)} ${T.REFUSED_WHY[e.why].toLowerCase()}.` : L(`${nm(e.a)} hozir sulhga ko'nmadi: u ustun kelyapti.`, `${nm(e.a)} refused peace: it is winning right now.`), true); break;
      case 'spent': if (spentHints.current++ < 3) say(L("Askar tugadi, front to'xtadi. Yana kuch yuborish uchun o'sha yerni bosing.", 'The soldiers ran out and the front has stopped. Tap the same land to send more.')); break;
      case 'landed': say(L("Askarlar qirg'oqqa tushdi.", 'Your soldiers have landed.')); break;
      case 'city': if (e.owner === me) say(L('Yangi shaharga asos solindi.', 'A new city has been founded.')); break;
      case 'cityTaken': {
        const c = client.cities.find((q) => q.cell === e.cell)?.name ?? '';
        if (e.by === me) say(L(`${c} shahri olindi, o'lja ${e.loot} oltin.`, `${c || 'The city'} is taken, loot: ${e.loot} gold.`) + (e.ruin ? L(' Shahar xarobaga aylandi.', ' The city is now in ruins.') : '')); else if (e.from === me) say(L(`${c} shahri qo'ldan ketdi!`, `${c || 'Your city'} has been lost!`), true);
        break;
      }
      case 'reign': {
        const near = e.share >= 0.5, k = Math.round(e.share * 100), who = client.campName(e.n);
        say(L(`${who} quruqlikning ${k}% ini egalladi. 60% ga yetsa, siz yutqazasiz${near ? ': unga yoki tobelariga hujum qiling' : ''}.`, `${k}% of the land now belongs to ${who}. At 60% you lose${near ? ': attack the realm or its vassals' : ''}.`) + (near ? slow() : ''), true, 9000);
        break;
      } break;
      case 'end': setEnd({ win: e.win, by: e.by }); client.speed(0); break;
    }
  }), [say]);

  // ---- Ovoz: jang xaritaning qaysi tomonida bo'lsa, o'sha tomondan eshitiladi
  useEffect(() => listen(client, (x, y) => {
    const v = view.current, w = host.current?.clientWidth ?? 1, h = host.current?.clientHeight ?? 1;
    if (!v || !client.world) return { pan: 0, near: 0.5 };
    const q = v.toScreen(Math.floor(y) * client.world.w + Math.floor(x)), out = Math.max(0, -q.x, q.x - w, -q.y, q.y - h);
    return { pan: Math.max(-1, Math.min(1, (q.x / w) * 2 - 1)), near: Math.max(0.35, 1 - out / 500) };
  }), []);

  // ---- Ismsiz hisob: qancha o'ynalgani va qayerda to'xtalgani
  useEffect(() => track.start(client, VERSION), []);
  useEffect(() => { track.guide = Math.max(track.guide, guide); }, [guide]);

  // ---- Unvon oshishi
  const mine = client.live[client.player];
  const tier = mine && client.world ? tierOf(mine.cells / client.world.land) : 0;
  const bestTier = useRef(-1);
  useEffect(() => {
    // Saqlangan o'yin ochilganda eski unvon yangilik emas
    if (!started || bestTier.current < 0) { bestTier.current = started ? tier : -1; return; }
    if (tier > bestTier.current) { bestTier.current = tier; sound.play('rank'); say(L(`Davlatingiz endi ${T.TIER[tier]}!`, `Your realm is now ${tier === 3 ? "an" : "a"} ${T.TIER[tier]}!`)); }
  }, [tier, started, say]);

  // ---- Boshlangach yaqinlashish
  useEffect(() => {
    if (!started || phase !== 'play') return;
    view.current?.home();
  }, [started, phase]);

  // ---- Strelka haqida bir martalik eslatma: ko'rsatmalar tugagach, hali ishlatmagan o'yinchiga
  useEffect(() => {
    if (!started || phase !== 'play' || guide || !arrowNew()) return;
    const touch = matchMedia('(pointer: coarse)').matches;
    const t = setTimeout(() => say(touch ? L("Qo'shinni strelka bilan boshqaring: yeringizni bosib turib, dushman tomonga torting.", 'Steer your army with an arrow: press and hold your land, then drag toward the enemy.') : L("Qo'shinni strelka bilan boshqaring: chegarangizdan dushman tomonga torting.", 'Steer your army with an arrow: drag from your border toward the enemy.'), false, 9000), 5000);
    return () => clearTimeout(t);
  }, [started, phase, guide, say]);

  // ---- Avtomatik saqlash
  useEffect(() => {
    if (phase !== 'play' || !started) return;
    const save = () => { if (!client.frame?.over) client.save(); };
    const t = setInterval(save, 45000);
    // Boshqa varaqqa yoki ilovaga o'tilsa, o'yin saqlanadi va to'xtaydi: o'yinchi yo'g'ida yeri qo'ldan ketmasin
    const hide = () => { if (!document.hidden) return; save(); leave.current(); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', hide); };
  }, [phase, started]);

  // ---- Tugmalar
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (live.current.phase !== 'play' || (e.target as Element).matches?.('input, textarea')) return;
      if (e.key >= '1' && e.key <= '9') setShare(+e.key / 10);
      if (e.key === '0') setShare(1);
      if (e.key === ' ') {
        e.preventDefault();
        const s = client.frame?.speed ?? 1;
        if (s) { oldSpeed.current = s; client.speed(0); } else client.speed(oldSpeed.current);
      }
      const k = e.key.toLowerCase();
      if (k === 'b') setBuilding(!live.current.building);
      if (k === 'g' && live.current.started) setPosting(!live.current.posting);
      if (k === 'h') view.current?.home();
      if (k === 'm') sound.toggle();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  // Qissa o'qilayotganda o'yin turadi, yopilganda oldingi tezlikda davom etadi
  const readBook = (open: boolean) => {
    if (open === book) return;
    setBook(open);
    if (open) { bookSpeed.current = client.frame?.speed ?? 1; client.speed(0); } else client.speed(bookSpeed.current);
  };
  useEscape(() => { if (view.current?.pulling) view.current.drop(); else if (book) readBook(false); else if (card) setCard(null); else if (building || posting) setBuilding(false); else if (phase === 'play') togglePause(!pause); });

  const togglePause = (open: boolean) => {
    setPause(open);
    setHelp(false);
    setRules(false);
    setAway(false);
    if (open) { oldSpeed.current = client.frame?.speed || 1; client.speed(0); } else client.speed(oldSpeed.current);
  };
  const leave = useRef(() => {});
  leave.current = () => { if (client.frame?.speed) { togglePause(true); setAway(true); } };
  // Saqlov natijasi: yozilmagan bo'lsa, "saqlandi" deyilmaydi
  const lost = useRef(false), reload = useRef(false);
  client.onSaved = (slot, ok) => {
    if (reload.current && slot === AUTO) { reload.current = false; if (ok) { location.reload(); return; } lost.current = false; }
    if (ok) { if (slot === AUTO) lost.current = false; else say(L(`${slot}-joyga saqlandi.`, `Saved to slot ${slot}.`)); return; }
    if (slot === AUTO && lost.current) return;
    lost.current = true;
    say(L("O'yin saqlanmadi: brauzer xotirasi yopiq yoki to'lgan. Sahifa yopilsa, bu o'yin yo'qoladi.", 'The game was not saved: browser storage is blocked or full. If you close the page, this game will be lost.'), true, 9000);
  };
  // O'yin ochiq turgan sahifa o'zi yangilanmaydi: serverda yangi versiya chiqsa, shuni aytamiz
  const [stale, setStale] = useState(false);
  useEffect(() => {
    const mine = document.querySelector<HTMLScriptElement>('script[type=module][src*="/assets/"]')?.getAttribute('src');
    if (!mine) return;
    const look = () => {
      if (document.hidden) return;
      fetch('/', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => { const now = t.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1]; if (now && now !== mine) setStale(true); }).catch(() => { /* internet yo'q */ });
    };
    look();
    const t = setInterval(look, 120000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, []);
  const refresh = () => {
    if (!started || client.demo || client.frame?.over) { location.reload(); return; }
    reload.current = true;
    client.save();
  };
  const toMenu = () => {
    if (started && !client.frame?.over) client.save();
    setPhase('menu'); setPause(false); setBook(false); setEnd(null); setFall(false); setCard(null); setBuilding(false);
    client.speed(1);
  };
  /** at: saqlangan o'yin necha soniya o'ynalgan. Uzoq o'ynalgan o'yinda ko'rsatma kerak emas */
  const play = (at = 0) => { setPhase('play'); setEnd(null); setFall(false); setCard(null); setGuide(guideOn() && at < 600 ? 1 : 0); client.speed(1); };
  const endGuide = (skipped: boolean) => { setGuide(0); keepGuide(false); if (skipped) say(L("Ko'rsatmalar yopildi. Ularni menyudagi sozlamalardan qayta yoqish mumkin.", 'Tips are off. You can turn them back on in the menu settings.')); };
  const focus = (id: number) => {
    // Urush bo'lsa, jang joyi, aks holda davlat markazi
    const a = client.frame?.attacks.find((q) => !q.home && ((q.from === id && q.to === client.player) || (q.from === client.player && q.to === id)));
    if (a) return go(a.x, a.y);
    const l = client.labels.find((q) => q.n === id);
    if (l) view.current?.focus(Math.floor(l.y) * client.world!.w + Math.floor(l.x), Math.max(3.2, view.current.near));
  };

  const keepOn = () => { setFall(false); client.speed(1); };
  const getView = useCallback(() => view.current, []);
  const go = (x: number, y: number) => view.current?.focus(Math.floor(y) * client.world!.w + Math.floor(x), Math.max(4.2, view.current.near));
  const ruins = client.cities.filter((c) => c.ruin && c.owner === client.player);
  const nextRuin = () => {
    const c = ruins[ruinAt.current++ % ruins.length];
    if (!c) return;
    view.current?.focus(c.cell, 9);
    setCard({ city: c, id: client.player, cell: c.cell, x: host.current!.clientWidth / 2 + 40, y: host.current!.clientHeight / 2 - 120 });
  };

  // Oynalar xarita ramkasi ichida ochiladi. Panellar --ui marta kattalashtirilgan, joylashuv shunga bo'linadi
  const frame = host.current?.getBoundingClientRect() ?? new DOMRect(), on = (x: number, y: number) => ({ x: (frame.left + x) / ui, y: (frame.top + y) / ui });
  // Pastga sig'maydigan karta ramka tagiga tirkaladi va yuqoriga o'sadi
  const cardPos = card && (() => {
    const { x, y } = on(card.x, card.y), top = frame.top / ui + 8, end = frame.bottom / ui - 8;
    const tall = card.city ? 480 : card.id && card.post === undefined && !client.nations[card.id]?.minor ? 392 : 242, low = y - 40 + tall > end;
    const left = Math.max(8, Math.min(x + 16, frame.right / ui - 312)), from = Math.max(top, y - 40);
    return { left, [low ? 'bottom' : 'top']: low ? window.innerHeight / ui - end : from, '--room': `${end - (low ? top : from)}px` } as React.CSSProperties;
  })();
  const tipAt = tip && on(tip.x, tip.y);
  if (view.current) view.current.trail = trade && card?.city && f?.city?.cell === card.city.cell ? f.city.routes.map((q) => q.road) : [];
  if (view.current && (card || !hover)) view.current.hover = card && !card.city && card.post === undefined ? card.id : 0;
  return (
    <div style={{ '--ui': ui } as React.CSSProperties} className={`app ${phase === 'menu' ? 'at-menu' : 'at-play'} ${guide && phase === 'play' ? `guide-${guide} ${guide < 5 && (f?.time ?? 0) < 75 ? 'calm' : ''}` : ''} ${pause ? 'held' : ''} ${building || posting || (phase === 'play' && !started) ? 'aim' : ''}`}>
      <div ref={host} className="map" />
      <div className="ui">
      {phase === 'menu' && <Menu client={client} onPlay={play} />}
      {phase === 'play' && client.opt && <>
        {f && !client.demo && <Page client={client} share={share} setShare={setShare} building={building} setBuilding={setBuilding} posting={posting} setPosting={setPosting} focus={focus} goCell={(cell) => view.current?.focus(cell, Math.max(4.6, view.current.near))} ruins={ruins.length} onRuins={nextRuin} onHome={() => view.current?.home()} onMenu={() => togglePause(!pause)} onStory={() => readBook(true)} spot={spot} guided={guide > 0} />}
        <div className="over">
          {started && <div className="notes"><Offers client={client} />{!pause && <Letter client={client} focus={focus} />}</div>}
          <Toasts list={toasts} />
          {started && mine?.alive && <Orders client={client} share={share} go={go} focus={focus} recall={recall} onFall={() => { setFall(true); client.speed(0); }} />}
          {guide > 0 && f && !client.demo && !pause && !book && !end && (started || (spot && client.story?.intro)) && <Guide client={client} view={getView} ui={ui} share={share} building={building} start={spot?.cell ?? -1} step={guide} setStep={setGuide} onEnd={endGuide} target={pinned} />}
        </div>
        {building && <Panel className="pick"><b>{L('Shahar uchun joy tanlang', 'Choose a place for the city')}</b><p>{L("O'z yeringizdagi tekis joyni bosing. Bekor qilish uchun tugmani yana bosing.", 'Tap flat land inside your borders. To cancel, tap the button again.')}</p></Panel>}
        {posting && <Panel className="pick"><b>{L('Himoya qilinadigan joyni bosing', 'Tap the place to defend')}</b><p>{L(`${Math.round(share * 100)}% askar qo'riqchi bo'ladi. Chegaraga yaqin joy yaxshi. Bekor qilish uchun tugmani yana bosing.`, `${Math.round(share * 100)}% of your soldiers will stand guard. Near the border works best. To cancel, tap the button again.`)}</p></Panel>}
        {started && client.world && <MiniMap client={client} view={getView} />}
        {card && cardPos && <div className="cardbox" style={cardPos}>{card.city ? <CityCard key={card.cell} client={client} city={card.city} close={() => setCard(null)} onTrade={setTrade} /> : card.post !== undefined ? <PostCard client={client} cell={card.cell} id={card.post} share={share} close={() => setCard(null)} /> : !card.id ? <LandCard client={client} cell={card.cell} share={share} close={() => setCard(null)} /> : <NationCard client={client} id={card.id} cell={card.cell} from={card.from} share={share} close={() => setCard(null)} />}</div>}
        {started && (card && !card.city ? card.id : hover) > 0 && <HoverCard client={client} id={card && !card.city ? card.id : hover} />}
        {tip && tipAt && !card && <div className="tip" style={{ left: tipAt.x + 14, top: tipAt.y + 16 }}>{tip.text}</div>}
      </>}
      {phase === 'play' && !started && f && !client.demo && <Prologue client={client} />}
      {phase === 'play' && pause && <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) togglePause(false); }}><Panel className="modal paused" title={help ? L("Qanday o'ynaladi", 'How to play') : rules ? L('Yangi qoidalar', 'New rules') : L("O'yin to'xtatildi", 'Game paused')} onClose={() => togglePause(false)}>
        {help ? <><Help /><button onClick={() => setHelp(false)}>{L('Orqaga', 'Back')}</button></> : rules && f ? <><p>{L("Yoqmaganini o'chirib ko'ring: o'yin shu joydan o'sha qoidasiz davom etadi.", 'Try turning off any rule you dislike: the game goes on from here without it.')}</p><Rules off={f.off} set={(off) => client.cmd({ t: 'rules', off })} /><button onClick={() => setRules(false)}>{L('Orqaga', 'Back')}</button></> : <>
          {away && <p>{L("Siz sahifadan chiqqaningizda o'yin to'xtadi. Hech narsa o'zgarmadi.", 'The game paused when you left the page. Nothing has changed.')}</p>}
          <button className="gold" onClick={() => togglePause(false)}>{L('Davom etish', 'Continue')}</button>
          <button onClick={() => setHelp(true)}>{L("Qanday o'ynaladi", 'How to play')}</button>
          {started && <button onClick={() => setRules(true)}>{L(`Yangi qoidalar: ${RULES.length - (f?.off.length ?? 0)}/${RULES.length} yoqilgan`, `New rules: ${RULES.length - (f?.off.length ?? 0)} of ${RULES.length} on`)}</button>}
          <div className="row">{MANUAL.map((s) => <button key={s} disabled={!started} onClick={() => client.save(s)}>{L(`${s}-saqlash`, `Save ${s}`)}</button>)}</div>
          <Volume />
          <LangPick />
          <button onClick={() => client.setColorful(!client.colorful)}>{L('Ranglar', 'Colors')}: {client.colorful ? L("har davlat o'z rangida", 'each realm its own') : L("do'st va dushman", 'friend and foe')}</button>
          <button onClick={() => client.setBrief(!client.brief)}>{L('Maktublar', 'Letters')}: {client.brief ? L('faqat muhimi', 'important only') : L('hammasi', 'all')}</button>
          <FeedbackButton />
          <button onClick={toMenu}>{L("O'yindan chiqish", 'Quit to menu')}</button>
          <small>{L("Xarita urug'i", 'Map seed')} <b>{client.world?.seed}</b>, {L('versiya', 'version')} {VERSION}</small>
        </>}
      </Panel></div>}
      {phase === 'play' && book && <StoryBook client={client} close={() => readBook(false)} />}
      {client.busy && phase === 'play' && <div className="busy">{L('Dunyo tayyorlanmoqda…', 'Preparing the world…')}</div>}
      {phase === 'play' && f?.fall && (fall || f.fall.dead) && !end && !pause && <div className="veil"><Panel className="modal" title={f.fall.dead ? L('Davlatingiz quladi', 'Your realm has fallen') : L('Davlatingiz qulamoqda', 'Your realm is falling')} onClose={f.fall.dead ? undefined : keepOn}>
        <Scene name="fall" />
        <p>{f.fall.by ? L(`Yerlaringizni ${client.nations[f.fall.by].name} bosib oldi, lekin u yerdagi xalq hali bayrog'ingizni saqlab yuribdi.`, `${client.nations[f.fall.by].name} has taken your land, but the people there still keep your banner.`) : L("Eski yurtingizda xalq hali bayrog'ingizni saqlab yuribdi.", 'The people of your old land still keep your banner.')}</p>
        <button className="gold" onClick={() => { setFall(false); client.cmd({ t: 'rise' }); client.speed(1); }}>{L("Qo'zg'olon ko'tarish", 'Raise an uprising')}</button>
        <p className="note">{L(`Eski poytaxtingiz atrofida yangidan boshlaysiz. Bosqinchilar ${RISE.shield / 60} daqiqa tegmaydi.`, `You start again around your old capital. The invaders will leave you alone for ${RISE.shield / 60} minutes.`)} {f.fall.rises > 1 ? L(`Yana ${f.fall.rises} marta mumkin.`, `You can do this ${f.fall.rises} more times.`) : L('Bu oxirgi imkoniyat.', 'This is your last chance.')}</p>
        {!f.fall.dead && <button onClick={keepOn}>{L("O'zim davom etaman", 'Fight on')}</button>}
        <button onClick={() => { setFall(false); client.cmd({ t: 'yield' }); }}>{L("Taslim bo'lish", 'Surrender')}</button>
      </Panel></div>}
      {end && <div className="veil"><Panel className="modal" title={end.win ? L("G'alaba!", 'Victory!') : L("Mag'lubiyat", 'Defeat')}>
        <Scene name={end.win ? 'victory' : 'defeat'} />
        <p>{end.win ? L("Quruqlikning 60% i sizniki. Dunyo sizga bo'ysundi.", '60% of the land is yours. The world bows to you.') : end.by && client.live[client.player]?.alive ? L(`${client.campName(end.by)} quruqlikning 60% ini egalladi.`, `60% of the land now belongs to ${client.campName(end.by)}.`)
          : L(`Davlatingiz quladi${end.by ? `, yerlaringiz ${client.nations[end.by].name} qo'lida` : ''}.`, `Your realm has fallen${end.by ? `, and your land is in the hands of ${client.nations[end.by].name}` : ''}.`)}</p>
        <Epilogue client={client} />
        {mine && <p className="note">{L(`Aholi ${short(mine.pop)}, vaqt ${Math.floor((f?.time ?? 0) / 60)} daqiqa`, `People ${short(mine.pop)}, time ${Math.floor((f?.time ?? 0) / 60)} min`)}</p>}
        <button className="gold" onClick={toMenu}>{L("Yangi o'yin", 'New game')}</button>
        <FeedbackButton />
        <button onClick={() => { setEnd(null); client.speed(1); }}>{L('Kuzatishda davom etish', 'Keep watching')}</button>
      </Panel></div>}
      {noMap && <div className="veil"><Panel className="modal" title={L('Xarita ochilmadi', 'The map did not open')}>
        <p>{L("O'yin xaritasi WebGL yordamida chiziladi. Bu brauzerda u o'chirilgan yoki ishlamayapti, shuning uchun o'yinni boshlab bo'lmaydi.", 'The map is drawn with WebGL. In this browser it is turned off or not working, so the game cannot start.')}</p>
        <p>{L("Brauzer sozlamalarida apparat tezlatishni (hardware acceleration) yoqing, brauzerni yangilang yoki o'yinni boshqa brauzerda oching.", 'Turn on hardware acceleration in the browser settings, update the browser, or open the game in another one.')}</p>
        <button className="gold" onClick={() => location.reload()}>{L('Qayta urinish', 'Try again')}</button>
      </Panel></div>}
      {stale && <div className="fresh"><span>{L("O'yinning yangi versiyasi chiqdi", 'A new version of the game is out')}</span><button className="gold" onClick={refresh}>{started ? L('Saqlab yangilash', 'Save and update') : L('Yangilash', 'Update')}</button></div>}
      </div>
      {client.error && <div className="fatal"><b>{L('Xato yuz berdi.', 'Something went wrong.')}</b> {client.error.slice(0, 300)} <button onClick={() => location.reload()}>{L('Qayta yuklash', 'Reload')}</button></div>}
    </div>
  );
}
