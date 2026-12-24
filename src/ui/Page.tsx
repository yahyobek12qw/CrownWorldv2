import { useRef, useState, type CSSProperties } from 'react';
import { POP, REIGN, VASSAL } from '../config';
import { campLand, realmsTotal } from '../sim/sim';
import type { Site } from '../sim/sites';
import { TONE, type Client } from '../worker/client';
import { Icon, Pennant, Shield } from './bits';
import { MuteButton } from './Volume';
import { tierOf } from './Hud';
import { Unvon } from './ornament';
import { L, many } from '../lang/lang';
import { clock, full, short } from './scale';
import { StoryBar } from './Story';
import { T } from './words';

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
const phone = () => window.innerWidth <= 700;

interface Props {
  client: Client; share: number; setShare: (n: number) => void; building: boolean; setBuilding: (b: boolean) => void; posting: boolean; setPosting: (b: boolean) => void;
  focus: (id: number) => void; goCell: (cell: number) => void; ruins: number; onRuins: () => void; onHome: () => void; onMenu: () => void; onStory: () => void;
  /** Boshlash uchun qulay joy; guided: u xaritada belgilab turilibdi */
  spot: { cell: number; site: Site } | null; guided: boolean;
}

/**
 * Kitob sahifasi: o'yinning hamma sonlari shu yerda, xarita yonida.
 * Telefonda ekran pastida turadi, sarlavhasi bosilsa, davlatlar va urushlar ham ochiladi.
 */
export function Page(p: Props) {
  const { client } = p, f = client.frame!, me = client.live[client.player];
  const [open, setOpen] = useState(false), site = p.spot ? T.SITE_TEXT[p.spot.site.kind][0] : '';
  if (!me || !client.world) return null;
  const rank = client.live.filter((n) => n.alive && !client.nations[n.id].minor).sort((a, b) => b.cells - a.cells), place = rank.findIndex((n) => n.id === client.player) + 1, part = me.cells / client.world.land;
  // Telefonda ro'yxatdan joy tanlansa, sahifa yig'iladi va xarita ko'rinadi
  const focus = (id: number) => { setOpen(false); p.focus(id); }, goCell = (cell: number) => { setOpen(false); p.goCell(cell); };
  return (
    <aside className={`page ${open ? 'open' : ''}`}>
      <button className="head" onClick={() => (phone() ? setOpen(!open) : p.onHome())} title={phone() ? undefined : L("Yerimni ko'rsatish (H)", 'Show my land (H)')} aria-expanded={phone() ? open : undefined}>
        <Unvon w={270} h={92} />
        <Pennant color={client.shade(client.player)} w={27} h={46} crest={client.crest(client.player)} />
        <span><b>{client.nations[client.player].name}</b><small>{!f.started ? L("O'yin boshlanishi", 'The game begins') : `${T.TIER[tierOf(part)]}${place ? L(`, ${place}-o'rin`, `, rank ${place}`) : ''}`}</small></span>
        {f.started && <strong>{(part * 100).toFixed(1)}%</strong>}
        <i className={open ? 'dn' : 'up'} />
      </button>
      <Time client={client} onHome={p.onHome} onMenu={p.onMenu} />
      {!f.started ? <div className="begin"><h4>{L('Boshlash joyini tanlang', 'Choose where to start')}</h4>{p.guided && p.spot ? <p>{L(`Qizil belgi turgan joy qulay: yaqinida ${site.toLowerCase()} bor. Xohlasangiz, boshqa bo'sh yerni bosing.`, `The red marker shows a good place: there is ${/^[AEIOU]/.test(site) ? 'an' : 'a'} ${site.toLowerCase()} nearby. You can tap any other empty land if you like.`)}</p> : <>
        <p>{L("Xaritadagi istalgan bo'sh yerni bosing. Dumaloq belgilar noyob joylar: ularga yaqin boshlasangiz, foydasini tezroq olasiz.", 'Tap any empty land on the map. The round marks are landmarks: start close to one and you will get its bonus sooner.')}</p>
        {p.spot && <button className="gold" onClick={() => client.cmd({ t: 'start', cell: p.spot!.cell })}>{L('Qulay joydan boshlash', 'Start from a good place')}</button>}</>}
        <div className="sites">{f.sites.map((q) => <SiteRow key={q.cell} q={q} go={goCell} />)}</div></div> : <>
        {me.alive && <><Ledger client={client} /><Send {...p} /></>}
        <div className="rest">
          <Wars client={client} focus={focus} />
          <Realms client={client} focus={focus} go={goCell} />
          <StoryBar client={client} onOpen={p.onStory} />
        </div>
      </>}
    </aside>
  );
}

function Time({ client, onHome, onMenu }: { client: Client; onHome: () => void; onMenu: () => void }) {
  const f = client.frame!, v = f.speed;
  return (
    <div className="time">
      <button onClick={() => client.speed(v ? 0 : 1)} title={L("Pauza (bo'sh joy tugmasi)", 'Pause (Space)')} aria-label={v ? L('Pauza', 'Pause') : L('Davom etish', 'Continue')}><Icon n={v ? 'pause' : 'play'} size={14} /></button><b>{clock(f.time)}</b>
      <button className="spd" onClick={() => client.speed(v ? (v % 3) + 1 : 1)} title={L('Tezlik', 'Speed')} aria-label={`${L('Tezlik', 'Speed')} ${v}`}>{v || 1}×</button>
      {f.started && <button onClick={onHome} title={L("Yerimni ko'rsatish (H)", 'Show my land (H)')} aria-label={L("Yerimni ko'rsatish", 'Show my land')}><Icon n="home" size={15} /></button>}
      <MuteButton />
      <button onClick={onMenu} aria-label={L('Menyu', 'Menu')}><Icon n="menu" size={17} /></button>
    </div>
  );
}

function Stat({ icon, label, name = label, value, of, extra, k, bad }: { icon: string; label: string; name?: string; value: string; of?: string; extra: string; k?: number; bad?: boolean }) {
  return (
    <div className={`stat ${bad ? 'low' : ''}`} title={label}><Icon n={icon} size={19} /><small>{name}</small><b>{value}{of && <i> / {of}</i>}</b><em>{extra}</em>
      {k !== undefined && <i className="fill"><i style={{ width: `${Math.min(100, k * 100)}%` }} /></i>}</div>
  );
}

function Ledger({ client }: { client: Client }) {
  const recent = useRef<{ t: number; pop: number; army: number; lost: number }[]>([]);
  const f = client.frame!, me = client.live[client.player], out = me.away - f.posts.reduce((n, q) => n + q.troops, 0);
  const army = me.ready + me.away, lost = f.wars.reduce((n, w) => n + w.lostMine, 0);
  // Qo'shin chegarasi hamma davlatda bir xil: aholining 30% i va bo'ysunganlar bergan askar
  const room = me.pop * POP.armyShare + client.live.reduce((n, q) => n + (q.alive && q.lord === client.player ? q.pop * VASSAL.service : 0), 0);
  // Askar va aholi nega o'zgarayotgani ko'rinib tursin: oxirgi soniyalardagi haqiqiy o'zgarish o'lchanadi
  const log = recent.current;
  if (log.length && log[log.length - 1].t > f.time) log.length = 0;
  if (!log.length || f.time - log[log.length - 1].t >= 1) log.push({ t: f.time, pop: me.pop, army, lost });
  while (log.length > 2 && f.time - log[1].t >= 4) log.shift();
  const old = log[0], sec = Math.max(1, f.time - old.t), fight = Math.max(0, lost - old.lost) / sec, net = (me.pop - old.pop) / sec, gain = (army - old.army) / sec;
  const flow = fight >= 5 ? net : me.growth, hard = fight >= Math.max(5, army * 0.002), per = (n: number) => `${n >= 0 ? '+' : '−'}${full(Math.abs(n))}/s`;
  const note = hard ? `−${full(fight)}/s ${L('jangda', 'in battle')}` : out >= 1 ? `${short(out)} ${L('yurishda', 'marching')}` : gain >= 1 && army < room * 0.98 ? per(gain) : army >= room * 0.98 ? L("to'la", 'full') : '';
  return (
    <div className="ledger">
      <Stat icon="gold" label={f.wage ? L(`Oltin. Askar maoshi soniyasiga ${f.wage.toFixed(1)}`, `Gold. Soldiers' wages: ${f.wage.toFixed(1)} per second`) : L('Oltin', 'Gold')} name={L('Oltin', 'Gold')} value={full(me.gold)} extra={f.broke ? L("maosh yo'q", 'no pay') : `${me.income < 0 ? '−' : '+'}${Math.abs(me.income).toFixed(1)}/s`} bad={f.broke || me.income < 0} />
      <Stat icon="people" label={L('Aholi', 'People')} value={short(me.pop)} of={short(me.cap)} extra={per(flow)} k={me.pop / me.cap} bad={flow < -0.5} />
      <Stat icon="soldier" label={L('Tayyor askar', 'Soldiers ready')} value={short(me.ready)} of={short(room)} extra={note} k={me.ready / Math.max(1, room)} bad={hard} />
    </div>
  );
}

function Send({ client, share, setShare, building, setBuilding, posting, setPosting, ruins, onRuins }: Props) {
  const ref = useRef<HTMLDivElement>(null), f = client.frame!, me = client.live[client.player], send = me.ready * share, guards = f.posts.reduce((n, q) => n + q.troops, 0);
  const drag = (e: React.PointerEvent) => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.buttons) return;
    const r = ref.current!.getBoundingClientRect();
    setShare(Math.max(0.05, Math.min(1, Math.round(((e.clientX - r.left) / r.width) * 20) / 20)));
  };
  return (
    <div className="send">
      <div className="top"><span>{L('Hujumga', 'Attack with')} <b>{full(send)}</b>{L(' askar', '')}</span><b>{Math.round(share * 100)}%</b></div>
      <div className="rule" ref={ref} onPointerDown={drag} onPointerMove={drag} role="slider" tabIndex={0} aria-label={L('Hujumga ketadigan ulush', 'Share of soldiers sent to attack')} aria-valuenow={Math.round(share * 100)} aria-valuemin={5} aria-valuemax={100}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') setShare(Math.min(1, share + 0.05)); if (e.key === 'ArrowLeft') setShare(Math.max(0.05, share - 0.05)); }}>
        <i style={{ width: `${share * 100}%` }} />{Array.from({ length: 9 }, (_, i) => <u key={i} style={{ left: `${(i + 1) * 10}%` }} />)}
        <svg style={{ left: `${share * 100}%` }} viewBox="0 0 20 30" width={20} height={30} aria-hidden><path d="M10 29C4 22 1 16 1 10a9 9 0 0 1 18 0c0 6-3 12-9 19z" /><circle cx={10} cy={10} r={3.5} /></svg>
      </div>
      <div className="acts">
        <button className={`main ${building ? 'on' : ''}`} disabled={me.gold < f.cityPrice && !building} onClick={() => setBuilding(!building)} title={L('Shahar qurish (B)', 'Build a city (B)')}><Icon n="city" size={19} /><span>{L('Shahar', 'City')}<small>{full(f.cityPrice)} {L('oltin', 'gold')}</small></span></button>
        <button className={posting ? 'on' : ''} disabled={send < 10 && !posting} onClick={() => setPosting(!posting)} title={L("Qo'riqchi qo'yish: tanlangan ulush chegarada turib himoya qiladi (G)", 'Place a guard: the chosen share of soldiers stands at the border and defends it (G)')}><Icon n="guard" size={18} /><span>{L("Qo'riqchi", 'Guard')}<small>{guards >= 1 ? `${short(guards)} ${L('askar', 'soldiers')}` : L("qo'yish", 'place')}</small></span></button>
        {ruins > 0 && <button className="ruins" onClick={onRuins} title={L("Xarobalarni ko'rsatish", 'Show the ruins')}><Icon n="ruin" size={18} /><small>{ruins}</small></button>}
      </div>
    </div>
  );
}

function Wars({ client, focus }: { client: Client; focus: (n: number) => void }) {
  const [all, setAll] = useState(false);
  const f = client.frame!;
  if (!(f.wars.length + f.past.length)) return null;
  const hot = f.wars.filter((w) => w.mine + w.theirs > 0), quiet = f.wars.length - hot.length;
  return (
    <section className="wars">
      <h4>{L('Urushlar', 'Wars')} {f.wars.length > 1 && <small>{f.wars.length}</small>}</h4>
      <div className="list">
        {(all ? f.wars : hot).map((w) => {
          const sum = w.mine + w.theirs;
          return (
            <button key={w.foe} className="war" onClick={() => focus(w.foe)} title={L("Jang joyini ko'rsatish", 'Show the battle')}>
              <Shield id={w.foe} color={client.nations[w.foe].color} crest={client.crest(w.foe)} size={24} />
              <b>{client.nations[w.foe].name}</b><em>{short(w.mine)}<i>/</i>{short(w.theirs)}</em>
              <i className="tug" style={{ '--foe': sum ? hex(client.shade(w.foe)) : 'var(--line)' } as CSSProperties}>{sum > 0 && <i style={{ width: `${(w.mine / sum) * 100}%`, background: hex(client.shade(client.player)) }} />}</i>
              <small title={L("Shu urushda yo'qotilgan askar", 'Soldiers lost in this war')}>−{short(w.lostMine)}<i>/</i>−{short(w.lostTheirs)}</small>
            </button>
          );
        })}
        {f.past.map((w) => <button key={`p${w.foe}`} className="war past" onClick={() => focus(w.foe)}><Shield id={w.foe} color={client.nations[w.foe].color} crest={client.crest(w.foe)} size={24} /><b>{client.nations[w.foe].name}</b><em>{L('Urush tugadi', 'War is over')}</em><small>−{short(w.lostMine)}<i>/</i>−{short(w.lostTheirs)}</small></button>)}
        {quiet > 0 && <button className="quiet" onClick={() => setAll(!all)}>{all ? L('Sokinlarini yashirish', 'Hide the quiet ones') : L(`${hot.length ? 'Yana ' : ''}${quiet} ta sokin urush, hozir jang yo'q`, `${quiet} ${hot.length ? 'more ' : ''}quiet ${quiet === 1 ? 'war' : 'wars'}, no fighting now`)}</button>}
      </div>
    </section>
  );
}

function SiteRow({ q, go, owner }: { q: Site; go: (cell: number) => void; owner?: string }) {
  return <button onClick={() => go(q.cell)} title={T.SITE_TEXT[q.kind][2]}><Icon n={q.kind} size={18} /><b>{T.SITE_TEXT[q.kind][0]}{owner && <small>{owner}</small>}</b><span>{T.SITE_TEXT[q.kind][1]}</span></button>;
}

/** Ikki ro'yxat bir joyda: davlatlar o'rni va noyob joylar */
function Realms({ client, focus, go }: { client: Client; focus: (n: number) => void; go: (cell: number) => void }) {
  const [tab, setTab] = useState<'realms' | 'sites'>('realms');
  const { live, nations, player } = client, f = client.frame!, land = client.world!.land, w = client.world!.w;
  const rank = live.filter((n) => n.alive && !nations[n.id].minor).sort((a, b) => b.cells - a.cells), camp = campLand(live);
  const l = client.labels.find((q) => q.n === player), far = (q: Site) => (l ? Math.hypot((q.cell % w) - l.x, Math.floor(q.cell / w) - l.y) : 0);
  const mine = f.sites.filter((q) => q.owner === player), other = f.sites.filter((q) => q.owner !== player).sort((a, b) => far(a) - far(b));
  return (
    <section className="lists">
      <nav><button className={tab === 'realms' ? 'on' : ''} onClick={() => setTab('realms')}>{L('Davlatlar', 'Realms')}</button>{f.sites.length > 0 && <button className={tab === 'sites' ? 'on' : ''} onClick={() => setTab('sites')}>{L('Noyob joylar', 'Landmarks')} <small>{mine.length}/{f.sites.length}</small></button>}</nav>
      {tab === 'realms' || !f.sites.length ? <>
        <div className="realms">{rank.map((n, i) => (
          <button key={n.id} className={n.id === player ? 'self' : ''} onClick={() => focus(n.id)}>
            <em>{i + 1}</em><Pennant color={client.shade(n.id)} w={9} h={13} />
            <b>{nations[n.id].name}{!i && <Icon n="crown" size={11} />}{f.pacts.some((q) => q.with === n.id) && <Icon n="pact" size={11} />}</b><span>{((n.cells / land) * 100).toFixed(1)}%</span><span>{short(n.pop)}</span>
            {/* G'alaba tobelar yeri bilan birga hisoblanadi, shuning uchun yig'indi ham ko'rinib turadi */}
            {camp[n.id] > n.cells && <small className={n.id !== player && camp[n.id] >= land * REIGN.warn[0] ? 'bad' : ''}>{L('tobelari bilan birga', 'with vassals')} {((camp[n.id] / land) * 100).toFixed(1)}%</small>}
          </button>
        ))}</div>
        <footer>{client.colorful ? L(`${realmsTotal(client.opt!)} davlatdan ${rank.length} tasi turibdi`, `${rank.length} of ${realmsTotal(client.opt!)} realms still stand`) : ([['me', L('siz', 'you')], ['foe', L('dushman', 'enemy')], ['ally', L('ittifoqchi', 'ally')], ['none', L('betaraf', 'neutral')]] as const).map(([k, t]) => <span key={k}><i style={{ background: hex(k === 'me' ? client.shade(player) : TONE[k]) }} />{t}</span>)}</footer>
      </> : <div className="sites">
        {mine.map((q) => <SiteRow key={q.cell} q={q} go={go} owner={L('sizniki', 'yours')} />)}
        {other.map((q) => <SiteRow key={q.cell} q={q} go={go} owner={q.owner ? nations[q.owner].name : L('egasiz', 'unclaimed')} />)}
      </div>}
    </section>
  );
}

/** Xarita ustidagi yurishlar: hujum, qamal, kema, tayyorgarlik va shartnomalar */
export function Orders({ client, share, go, focus, recall, onFall }: { client: Client; share: number; onFall: () => void; go: (x: number, y: number) => void; focus: (id: number) => void; recall: (id: number) => void }) {
  const f = client.frame!, me = client.live[client.player], w = client.world!.w, mine = client.player, name = (n: number) => client.nations[n].name;
  /** Sulh oxirgi marta qachon so'ralgan: ketma-ket so'rab bo'lmaydi */
  const asked = useRef<Record<number, number>>({});
  const flag = (n: number) => n > 0 && <Pennant color={client.shade(n)} w={8} h={11} />;
  const soon = f.pacts.filter((q) => q.left < 30), calm = f.pacts.length - soon.length;
  const back = (id: number) => <button className="guard back" onClick={() => recall(id)} title={L('Askar uyga qaytadi', 'The soldiers go home')}>{L('Qaytarish', 'Recall')}</button>;
  const union = f.league, crew = union?.crew.map(name).join(', '), homing = f.attacks.filter((a) => a.from === mine && a.home), homes = homing.reduce((n, a) => n + a.troops, 0), last = Math.max(0, ...homing.map((a) => a.walk ?? 0));
  const near = client.live.filter((n) => n.alive && n.id !== mine && !client.nations[n.id].minor && client.camp(n.id) >= REIGN.warn[0]);
  return (
    <div className="orders">
      {f.fall && !f.fall.dead && <span className="order plot"><button onClick={onFall}><Icon n="alarm" size={14} />{L('Davlatingiz qulamoqda', 'Your realm is falling')} <em>{L('Nima qilish mumkin?', 'What can I do?')}</em></button></span>}
      {union && union.on === mine && <span className="order plot"><button onClick={() => focus(union.crew[0])} title={L("Kuchayib ketganingiz uchun birlashishdi. Yeringiz kamaysa yoki vaqt o'tsa, ittifoq tarqaladi", 'They united because you have grown too strong. The league breaks up if you lose land or enough time passes')}><Icon n="guard" size={14} />{L('Sizga qarshi ittifoq', 'League against you')}: {crew} {!union.open && <em>{clock(union.left)}</em>}</button></span>}
      {union && union.crew.includes(mine) && <span className="order pact"><button onClick={() => focus(union.on)}><Icon n="guard" size={13} />{L(`${name(union.on)} davlatiga qarshi ittifoqdasiz`, `You are in the league against ${name(union.on)}`)} {!union.open && <em>{clock(union.left)}</em>}</button></span>}
      {!f.over && near.map((n) => <span key={`r${n.id}`} className="order plot"><button onClick={() => focus(n.id)} title={L(`${client.campName(n.id)} quruqlikning ${(client.camp(n.id) * 100).toFixed(1)}% ini egallagan. 60% ga yetsa, siz yutqazasiz`, `Land held by ${client.campName(n.id)}: ${(client.camp(n.id) * 100).toFixed(1)}%. You lose if it reaches 60%`)}><Icon n="crown" size={14} />{name(n.id)}: {Math.floor(client.camp(n.id) * 100)}% {L('yer', 'land')} <em>{L('60% da yutadi', 'wins at 60%')}</em></button></span>)}
      {f.plots.filter((q) => q.to === mine || client.live[q.to]?.lord === mine).map((q) => (
        <span key={`p${q.from}`} className="order plot"><button onClick={() => go(q.cell % w, Math.floor(q.cell / w))} title={q.site ? `${L('Maqsadi', 'Target')}: ${T.SITE_TEXT[q.site][0]}` : q.sea ? L('Dengizdan hujumga tayyorlanmoqda', 'Preparing to attack by sea') : L("Chegarada qo'shin to'playapti", 'Gathering an army at the border')}><Icon n="alarm" size={14} />{q.site && <Icon n={q.site} size={14} />} {name(q.from)} {L('hujumga tayyor', 'will attack')} <em>{clock(q.left)}</em></button>
          {client.owner[q.cell] === mine && me.ready * share >= 10 && <button className="guard" onClick={() => client.cmd({ t: 'post', cell: q.cell, share })} title={L(`${short(me.ready * share)} askarni shu yerga qo'yish`, `Place ${short(me.ready * share)} soldiers here`)}>{L('Himoyalash', 'Defend')}</button>}</span>
      ))}
      {f.attacks.filter((a) => a.to === mine && !a.home && a.troops > 20).map((a) => {
        const calm = f.offers.find((o) => o.from === a.from && o.kind === 'peace'), wait = f.time - (asked.current[a.from] ?? -99) < 25;
        return (
          <span key={a.id} className="order raid"><button onClick={() => go(a.x, a.y)} title={a.walk ? L("Bu qo'shin hali yo'lda", 'This army is still on its way') : L(`Hozir hujumda ${short(a.troops)} askari bor, ${short(a.lost)} tasini yo'qotdi`, `${short(a.troops)} soldiers attacking, ${short(a.lost)} lost so far`)}><Icon n="keep" size={14} /><b>{short(a.troops)}</b> {name(a.from)} {a.walk ? <>{L('kelmoqda', 'is coming')} <em>{clock(a.walk + 0.99)}</em></> : a.cut ? L("o'ralib qoldi", 'surrounded') : L('hujumda', 'attacking')}{a.lost >= 1 && <em>−{short(a.lost)}</em>}</button>
            {calm ? <button className="guard" onClick={() => client.cmd({ t: 'answer', id: calm.id, yes: true })}>{L('Sulhga rozilik', 'Accept peace')}</button>
              : !client.nations[a.from].minor && !me.lord && <button className="guard" disabled={wait} onClick={() => { asked.current[a.from] = f.time; client.cmd({ t: 'ask', to: a.from, kind: 'peace' }); }}>{L("Sulh so'rash", 'Ask for peace')}</button>}</span>
        );
      })}
      {f.attacks.filter((a) => a.from === mine && !a.home).map((a) => <span key={a.id} className="order"><button onClick={() => go(a.x, a.y)}><Icon n="sword" size={13} /><b>{short(a.troops)}</b> {flag(a.to)} {a.to ? name(a.to) : L("Bo'sh yer", 'Empty land')}{a.walk ? <em>{clock(a.walk + 0.99)}</em> : a.cut && <em className="bad">{L("o'ralib qoldi", 'surrounded')}</em>}</button>{back(a.id)}</span>)}
      {f.boats.filter((b) => b.from === mine && !b.back).map((b) => <span key={b.id} className="order"><button onClick={() => go(b.x, b.y)}><Icon n="ship" size={14} /><b>{short(b.troops)}</b> {L('kemada', 'at sea')} <em>{clock(b.left)}</em></button>{back(b.id)}</span>)}
      {homes >= 1 && <span className="order home" title={L('Askar uyga qaytmoqda', 'Soldiers are going home')}><Icon n="back" size={13} /><b>{short(homes)}</b> {L('uyga qaytmoqda', 'going home')} {last > 0 && <em>{clock(last + 0.99)}</em>}</span>}
      {f.boats.filter((b) => b.from === mine && b.back).map((b) => <span key={b.id} className="order home" title={L('Kema uyga qaytmoqda', 'The ship is going home')}><Icon n="ship" size={13} /><b>{short(b.troops)}</b> {L('uyga qaytmoqda', 'going home')} <em>{clock(b.left)}</em></span>)}
      {calm > 0 && <span className="order pact" title={f.pacts.map((q) => `${name(q.with)} ${clock(q.left)}`).join(', ')}><Icon n="pact" size={13} />{L(`${calm} ta tinchlik shartnomasi`, many(calm, 'non-aggression pact'))}</span>}
      {soon.map((q) => <span key={q.with} className="order pact"><Icon n="pact" size={13} />{L('Hujum qilmaslik', 'Pact')} {flag(q.with)} {name(q.with)} <em>{clock(q.left)}</em></span>)}
      {me.lord > 0 && <span className="order pact"><Icon n="crown" size={13} />{L("O'lpon", 'Tribute to')} {flag(me.lord)} {name(me.lord)}</span>}
    </div>
  );
}
