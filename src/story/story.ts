import { TIERS } from '../config';
import { hashSeed, Rng } from '../sim/rng';
import type { Nation, Sim, SimEvent } from '../sim/sim';
import { cast, past } from './cast';
import { BLAME, BLAME_S, CHOICES, FALLS, GROWN, LINES, RESULT, roleLine, rude, VOUCH, type LineKey } from './text';
import type { Card, Known, Line, Ruler, Said, Slot, StoryCommand, StoryState, StoryView } from './types';

/** Shu vaqtdan keyin yeri kichik bo'lsa ham 2-bob boshlanadi, soniya */
const SLOW = 420;

/**
 * Hikoyachi: o'yin voqealarini kuzatib, maktub, bob va solnoma yozadi.
 * Gapning o'zi emas, matn kaliti yoziladi (types.ts, Line): shuning uchun til o'yin o'rtasida ham almashadi.
 * Uch qoida: o'yin holatini faqat o'qiydi (yagona istisno: saqlash uchun s.story), o'z tasodifiy sonidan foydalanadi, o'yinni to'xtatmaydi.
 */
export class Story {
  readonly st: StoryState;
  /** Ekranga yuboriladigan holat o'zgardi */
  changed = true;
  private rng: Rng;
  private lastScan = -9;

  constructor(private sim: Sim) {
    const s = sim.s;
    if (s.story) { this.st = s.story; this.rng = new Rng(this.st.rng); this.modern(); return; }
    this.rng = new Rng(hashSeed(s.opt.seed + '|story'));
    this.st = s.story = {
      rng: 0, cast: false, intro: false, old: past(this.rng, FALLS.length, sim), rulers: [], key: [], traitor: 0, cleared: [], known: '', guessed: 0, words: {}, shards: [],
      chapter: 0, tier: 0, mood: {}, wars: {}, met: [], said: {}, fate: {}, deeds: { wars: 0, cities: 0, vassals: 0, pardon: 0, exile: 0, avenge: 0, jail: 0, deal: 0, child: 0, name: 0 },
      done: [], later: [], queue: [], card: null, nextAt: 0, idleAt: 0, nextId: 1, log: [], end: null,
    };
  }

  private get me(): Nation { return this.sim.s.nations[this.sim.s.player]; }
  private n(id: number): Nation { return this.sim.s.nations[id]; }
  private get time(): number { return this.sim.time; }
  private get share(): number { return this.me.cells / Math.max(1, this.sim.world.land); }

  /** 1.9 gacha taqdir o'zbekcha so'z bilan yozilgan: kalitga o'giriladi */
  private modern(): void {
    const OLD: Record<string, string> = { surgunda: 'judge.1', zindonda: 'avenge.1', 'qasos olindi': 'avenge.2', 'davlati qulagan': 'gone' }, fate = this.st.fate;
    for (const id of Object.keys(fate)) fate[+id] = OLD[fate[+id]] ?? (fate[+id] === 'kechirilgan' ? (+id === this.st.traitor ? 'avenge.0' : 'judge.0') : fate[+id]);
  }

  private log(text: Said): void {
    this.st.log.push({ t: this.time, text });
    if (this.st.log.length > 80) this.st.log.splice(1, 1);
    this.changed = true;
  }
  /** Bir martalik voqea: birinchi chaqiruvda true */
  private once(k: string): boolean {
    if (this.st.done.includes(k)) return false;
    this.st.done.push(k);
    return true;
  }

  // ---------- Kartalar ----------

  private push(c: Partial<Card> & { text: Said }): void {
    const st = this.st, card: Card = { id: st.nextId++, who: 0, hot: false, at: this.time, ...c };
    if (!card.hot && st.queue.length >= 2) return;
    const i = card.hot ? st.queue.findIndex((q) => !q.hot) : -1;
    if (i < 0) st.queue.push(card); else st.queue.splice(i, 0, card);
  }
  private tell(text: Said, more: Partial<Card> = {}): void { this.push({ text, ...more }); }
  /** Hukmdor gapiradi. Guvohlarning asosiy lahzalarda o'z gapi bor. */
  private say(id: number, key: LineKey, more: Partial<Card> = {}, vars: Record<string, Slot> = {}): void {
    const r = this.st.rulers[id];
    if (!r) return;
    // Guvoh avval o'zini tanitadi, keyin mayda gaplarini aytadi
    if (r.role && this.st.words[id] && !this.st.done.includes(`w${id}`) && !['war', 'warned', 'plot', 'kneel'].includes(key)) return;
    const own = r.role && (key === 'war' ? 'attacks' : key === 'warned' ? 'attacked' : key === 'kneel' ? 'kneels' : null);
    const text = own && this.once(`${key}${id}`) ? roleLine(r, own) : this.fresh(id, r, key, !!more.hot);
    if (!text) return;
    if (!this.st.met.includes(id)) this.st.met.push(id);
    this.push({ who: id, text: line(text, id, vars), ...more });
  }

  /** Hali aytilmagan gapning kaliti, boshqalardan ham eng kam eshitilgani. Hammasi aytib bo'lingan bo'lsa, hukmdor jim turadi. */
  private fresh(id: number, r: Ruler, key: LineKey, must: boolean): string {
    const said = this.st.said, all = LINES[r.temper][key], mine = (i: number) => `${id}:${key}${i}`, any = (i: number) => `${r.temper}:${key}${i}`;
    const left = all.map((_, i) => i).filter((i) => must || !said[mine(i)]).sort((a, b) => (said[any(a)] ?? 0) - (said[any(b)] ?? 0));
    if (!left.length) return '';
    const i = left.length > 1 && (said[any(left[0])] ?? 0) === (said[any(left[1])] ?? 0) ? this.rng.pick(left.slice(0, 2)) : left[0];
    said[mine(i)] = 1;
    said[any(i)] = (said[any(i)] ?? 0) + 1;
    return `LINES.${r.temper}.${key}.${i}`;
  }

  private choose(choice: Card['choice'] & string, who: number, text: Line, scene: Card['scene']): void {
    this.push({ who, text, choice, scene, hot: true });
  }

  command(c: StoryCommand): void {
    const st = this.st;
    if (c.a === 'intro') { st.intro = true; this.changed = true; return; }
    if (c.a === 'accuse') { this.accuse(c.who); return; }
    const card = st.card;
    if (!card || card.id !== c.id) return;
    st.card = null;
    st.nextAt = this.time + (card.hot ? 6 : 22);
    this.changed = true;
    if (card.choice) this.decide(card, c.a === 'pick' ? c.n : CHOICES[card.choice].def);
  }

  private decide(card: Card, n: number): void {
    const st = this.st, id = card.who, d = st.deeds, k = card.choice!;
    if (!RESULT[k][n]) return;
    this.log(line(`RESULT.${k}.${n}`, id));
    if (k === 'judge') {
      st.fate[id] = `judge.${n}`;
      if (n === 0) { d.pardon++; if (!this.st.done.includes('advisor')) st.done.push('advisor', `a${id}`); this.rumor('pardon'); } else d.exile++;
    } else if (k === 'avenge') {
      st.fate[id] = `avenge.${n}`;
      if (n === 0) { d.pardon++; this.rumor('forgive'); } else if (n === 1) d.jail++; else { d.avenge++; this.rumor('avenge'); }
    } else if (k === 'child') { d.child = n + 1; st.later.push({ at: this.time + 300, what: 'grown', who: 0 }); } else if (k === 'name') d.name = n + 1;
    else if (k === 'deal' && n === 0) {
      d.deal = 1;
      const q = st.shards.find((x) => x.at === id);
      if (q) q.at = this.me.id;
      this.lastScan = -9;
      this.rumor('deal');
    }
  }

  private rumor(k: string): void { this.st.later.push({ at: this.time + 25, what: `rumor:${k}`, who: 0 }); }

  // ---------- Har kadrda ----------

  update(events: SimEvent[]): void {
    const st = this.st;
    if (st.end) return;
    if (!st.cast) { if (!this.me.alive) return; this.begin(); }
    for (const e of events) this.hear(e);
    if (!st.end && Math.abs(this.time - this.lastScan) >= 1) { this.lastScan = this.time; this.scan(); }
    if (!st.card && this.time >= st.nextAt) {
      // Eskirgan maktub ko'rsatilmaydi
      while (st.queue.length && !st.queue[0].hot && this.time - st.queue[0].at > 40) st.queue.shift();
      const c = st.queue.shift();
      if (c) { st.card = c; st.idleAt = this.time + 110; this.changed = true; }
    }
    st.rng = this.rng.s;
  }

  private begin(): void {
    const st = this.st, late = this.time > 5;
    Object.assign(st, cast(this.rng, this.sim, st.old), { cast: true, intro: true });
    const gems = [0, 1, 2, 3, 4, 5, 6, 7].map((g) => ({ g, o: this.rng.next() })).sort((a, b) => a.o - b.o).map((q) => q.g);
    st.shards = [this.me.id, ...st.key].map((at, i) => ({ gem: gems[i], at, mine: !i }));
    st.tier = late ? this.tier() : 0;
    st.chapter = 1;
    this.testify();
    const t = this.time;
    this.log([line(`FALLS.${st.old.fall}.night`), line('END_OF_ERA')]);
    if (st.key.length) this.tell(line(late ? 'NEWS.resume' : 'NEWS.hello', st.key[0]), { hot: true, title: chapter('CHAPTER', 1) });
    st.key.forEach((who, i) => st.later.push({ at: t + 40 + i * 60, what: 'word', who }));
    st.later.push({ at: t + 900, what: 'clue', who: 0 });
    st.nextAt = t + 2;
    st.idleAt = t + 260;
    this.changed = true;
  }

  /** Kim kimni ayblaydi: xoin begunohni qoralaydi, begunohlarning biri rost, biri adashib gapiradi */
  private testify(): void {
    const { key, traitor, words } = this.st, pure = key.filter((k) => k !== traitor);
    if (key.length < 3) return;
    const other = (id: number) => this.rng.pick(pure.filter((k) => k !== id));
    const order = pure.map((id) => ({ id, o: this.rng.next() })).sort((a, b) => a.o - b.o).map((q) => q.id);
    words[traitor] = { blame: true, who: this.rng.pick(pure) };
    order.forEach((id, i) => { words[id] = i === 0 ? { blame: false, who: other(id) } : i === 1 ? { blame: true, who: traitor } : { blame: true, who: this.rng.next() < 0.5 ? traitor : other(id) }; });
  }

  private friend(id: number): boolean { return (this.st.mood[id] ?? 0) >= 2; }
  private feel(id: number, d: number): void { this.st.mood[id] = Math.max(-9, Math.min(6, (this.st.mood[id] ?? 0) + d)); this.changed = true; }

  private hear(e: SimEvent): void {
    const st = this.st, me = this.me.id, key = (n: number) => st.key.includes(n), ruler = (n: number) => !!st.rulers[n];
    switch (e.k) {
      case 'plot': if (e.to === me) this.say(e.by, 'plot'); break;
      case 'war': {
        const foe = e.a === me ? e.b : e.b === me ? e.a : 0;
        if (!foe) { if (key(e.a) && key(e.b) && this.once(`w${Math.min(e.a, e.b)}-${Math.max(e.a, e.b)}`)) this.log(line('LOG.feud', e.a, { foe: { who: e.b } })); break; }
        if (!ruler(foe)) break;
        st.wars[foe] = (st.wars[foe] ?? 0) + 1;
        if (e.a === me) st.deeds.wars++;
        const old = this.friend(foe) && e.b === me;
        this.say(foe, e.a === me ? 'warned' : 'war', old ? { scene: 'betrayal', foot: line('NEWS.betrayal'), hot: true } : {});
        if ((key(foe) && st.wars[foe] <= 2) || old) this.log(line(e.a === me ? 'LOG.warned' : 'LOG.war', foe));
        this.feel(foe, old ? -4 : -2);
        break;
      }
      case 'peace': {
        const o = e.a === me ? e.b : e.b === me ? e.a : 0;
        if (!o || !ruler(o)) break;
        const bitter = (st.wars[o] ?? 0) >= 2, first = this.once(`peace${o}`);
        this.feel(o, bitter ? 3 : 1);
        this.say(o, 'peace', bitter && this.once('oath') ? { scene: 'oath', foot: line('NEWS.oath'), hot: true } : {});
        if (key(o) && first) this.log(line('LOG.peace', o));
        break;
      }
      case 'pact': { const o = e.a === me ? e.b : e.b === me ? e.a : 0; if (o && ruler(o)) { this.feel(o, 1); this.say(o, 'pact'); } break; }
      case 'refused': if (e.kind !== 'submit') this.say(e.a, e.kind === 'peace' ? 'noPeace' : e.kind === 'pact' ? 'noPact' : 'noKneel'); break;
      case 'vassal':
        if (e.lord === me && ruler(e.v)) { st.deeds.vassals++; this.feel(e.v, 1); this.say(e.v, 'kneel', { hot: key(e.v) }); this.log(line('LOG.kneel', e.v)); }
        else if (e.v === me) { this.say(e.lord, 'lord', { hot: true }); this.log(line('LOG.lord', e.lord)); }
        else if (key(e.v)) this.log(line('LOG.bent', e.v, { by: { nation: e.lord } }));
        break;
      case 'free': if (e.lord === me && ruler(e.v)) { this.feel(e.v, -2); this.say(e.v, 'rebel', { hot: true }); this.log(line('LOG.rebel', e.v)); } break;
      case 'city': if (e.owner === me) st.deeds.cities++; break;
      case 'cityTaken': {
        const town = this.sim.s.cities.find((c) => c.cell === e.cell)?.name ?? '';
        if (e.by === me && ruler(e.from)) { this.say(e.from, 'lostTown', {}, { city: { town } }); if (this.once('c:city')) this.clue('city'); }
        else if (e.from === me && ruler(e.by)) { this.say(e.by, 'tookTown', {}, { city: { town } }); this.feel(e.by, -1); }
        break;
      }
      case 'dead': this.fell(e.n, e.by); break;
      case 'league': if (e.on === me) this.log(line('NEWS.leagueLog', 0, { crew: { nation: e.crew } })); break;
      case 'betray': if (e.a === me && ruler(e.b)) { this.feel(e.b, -4); this.log(line('NEWS.betrayLog', e.b)); } break;
      case 'rise': this.tell(line('NEWS.rise'), { hot: true, scene: 'oath' }); this.log(line('NEWS.riseLog')); break;
      case 'end': this.finish(e.win); break;
    }
  }

  private fell(id: number, by: number): void {
    const st = this.st, me = this.me.id, r = st.rulers[id];
    if (id === me) return;
    if (!r) {
      if (by === me && this.time > 40 && this.once('child')) this.choose('child', 0, line('CHILD', id), 'child');
      return;
    }
    // Yengilgan davlatdagi toj bo'lagi g'olibga o'tadi
    const to = by || this.sim.s.nations.filter((n) => n.alive && !n.minor).sort((a, b) => b.cells - a.cells)[0]?.id || me;
    for (const q of st.shards) if (q.at === id) q.at = to;
    st.fate[id] ??= 'gone';
    st.queue = st.queue.filter((q) => q.who !== id || q.choice === 'judge' || q.choice === 'avenge');
    if (st.card?.who === id && !st.card.choice) st.card = null;
    if (!r.role) { if (by === me) { this.say(id, 'dead'); this.log(line('NEWS.deadLog', id)); } this.changed = true; return; }
    if (by === me) {
      const guilty = id === st.traitor, why = st.known ? 'TRAITOR_FALLEN' : roleLine(r, 'why');
      if (guilty && !st.known) this.reveal('confess'); else if (!guilty) this.clear(id);
      const text = guilty ? line('AVENGE', id, { say: line(why) }) : line('JUDGE', id, { say: line(roleLine(r, 'fallen')) });
      this.choose(guilty ? 'avenge' : 'judge', id, text, 'judge');
      if (!guilty && st.cleared.length >= st.key.length - 1) this.reveal('clue');
    } else {
      this.tell([line('NEWS.dead', id, { by: { nation: to } }), ...(st.known || st.cleared.includes(id) ? [] : [line('NEWS.gone', id)])], { hot: true });
      this.log(line('NEWS.deadLog', id));
    }
    this.changed = true;
  }

  // ---------- Xoin siri ----------

  private clear(id: number): void { if (!this.st.cleared.includes(id)) this.st.cleared.push(id); this.changed = true; }

  private clue(from: 'tier' | 'city' | 'shard' | 'realm' | 'old'): void {
    const st = this.st, left = st.key.filter((k) => k !== st.traitor && !st.cleared.includes(k));
    if (st.known || !left.length) return;
    // Tirik guvohni oqlash foydaliroq: qulaganlar oxiriga qoladi
    const live = left.filter((k) => this.n(k).alive), id = this.rng.pick(live.length ? live : left);
    this.clear(id);
    const alibi = line(`ROLES.${st.rulers[id]!.role}.alibi`, id);
    this.tell([line(`SOURCE.${from}`), alibi], { hot: true, scene: 'clue', foot: line('WORD.pure', id) });
    this.log([alibi, line('LOG.innocent')]);
    if (st.cleared.length >= st.key.length - 1) this.reveal('clue');
  }

  private reveal(how: Exclude<Known, ''>): void {
    const st = this.st, id = st.traitor, live = this.n(id).alive;
    if (st.known || !id) return;
    st.known = how;
    const text = line(`REVEAL.${how === 'clue' && !live ? 'dead' : how}`, id, { crime: line(`FALLS.${st.old.fall}.crime`) });
    this.tell(text, { hot: true, scene: 'traitor', title: line('REVEAL.title') });
    this.log(text);
    if (how !== 'confess') {
      this.push({ who: id, hot: true, text: line(roleLine(st.rulers[id]!, 'why')), ...(!live && { foot: line('REVEAL.letter') }) });
      this.feel(id, -4);
      if (live) st.later.push({ at: this.time + 80, what: 'deal', who: id });
    }
    this.changed = true;
  }

  private accuse(id: number): void {
    const st = this.st;
    if (st.known || st.guessed || !st.key.includes(id) || st.cleared.includes(id) || st.end) return;
    st.guessed = id;
    this.changed = true;
    if (id === st.traitor) { this.reveal('guess'); return; }
    this.feel(id, -3);
    this.push({ who: id, hot: true, text: line(rude(st.rulers[id]!.temper) ? 'WRONG.sen' : 'WRONG.siz'), foot: line('WRONG.foot') });
    this.log(line('LOG.wrong', id));
    this.clear(id);
    if (st.cleared.length >= st.key.length - 1) this.reveal('clue');
  }

  // ---------- Soniyasiga bir marta ----------

  private tier(): number { return TIERS.reduce((t, q, i) => (this.share >= q ? i : t), 0); }

  private scan(): void {
    const st = this.st, s = this.sim.s, me = this.me;
    if (!me.alive) return;
    const tier = this.tier();
    if (tier > st.tier) {
      st.tier = tier;
      if (tier >= 1 && this.once('c:tier')) this.clue('tier');
      if (tier >= 2 && this.once('c:realm')) { this.clue('realm'); this.choose('name', 0, line('NAME'), 'scribe'); }
    }
    // Toj bo'laklari: o'zimizda yoki bizga bo'ysungan davlatda bo'lsa, bizniki
    for (const q of st.shards) {
      const mine = q.at === me.id || (this.n(q.at).alive && this.n(q.at).lord === me.id);
      if (mine === q.mine) continue;
      q.mine = mine;
      this.changed = true;
      const k = st.shards.filter((x) => x.mine).length, all = st.shards.length, vars = { gem: line(`GEMS.${q.gem}.0`), k, all };
      if (!mine) { this.log(line('NEWS.lost', 0, vars)); continue; }
      const whole = k === all;
      this.tell(whole ? line('NEWS.whole') : line('NEWS.shard', 0, vars), { hot: true, scene: whole ? 'crown' : 'piece' });
      this.log(line('NEWS.shardLog', 0, vars));
      if (this.once('c:shard')) this.clue('shard');
    }
    const now = st.later.filter((x) => x.at <= this.time);
    if (now.length) st.later = st.later.filter((x) => x.at > this.time);
    for (const q of now) this.due(q.what, q.who);

    // Chegaradosh bilan birinchi tanishuv va tinch paytdagi gaplar
    const N = s.nations.length + 1, quiet = !st.card && !st.queue.length;
    if (quiet && this.time > st.nextAt && this.time > 60) {
      const near = s.nations.filter((n) => n.alive && st.rulers[n.id] && this.sim.border[me.id * N + n.id] > 2);
      const fresh = near.find((n) => !st.met.includes(n.id) && !st.rulers[n.id]!.role);
      if (fresh && this.time > (st.met.length ? st.idleAt - 60 : 0)) { st.met.push(fresh.id); if (!this.sim.warOf(me.id, fresh.id)) this.say(fresh.id, 'hello'); }
      else if (this.time > st.idleAt && near.length) {
        const n = this.rng.pick(near), m = st.mood[n.id] ?? 0;
        st.idleAt = this.time + 110;
        if (!this.sim.warOf(me.id, n.id)) this.say(n.id, m >= 1 ? 'warm' : m <= -1 ? 'cold' : 'idle');
      }
    }

    const c = this.current();
    if (c > st.chapter) {
      st.chapter = c;
      this.tell(line(c === 2 && this.share < TIERS[1] ? 'CHAPTER2_SMALL' : `CHAPTERS.${c}.1`), { hot: true, title: chapter('CHAPTER', c) });
      this.log(chapter('LOG.chapter', c));
    }
    if (JSON.stringify(this.goal()) !== this.lastGoal) this.changed = true;
  }

  /** Ro'yxatdan bittasi */
  private any(k: string, list: readonly string[], v: Record<string, Slot> = {}): Line { return line(`${k}.${this.rng.pick(list.map((_, i) => i))}`, 0, v); }

  private due(what: string, who: number): void {
    const st = this.st;
    if (what === 'word') {
      const r = st.rulers[who]!, w = st.words[who];
      if (!this.n(who).alive) return;
      st.met.push(who);
      const x = w ? this.any(!w.blame ? 'VOUCH' : rude(r.temper) ? 'BLAME' : 'BLAME_S', !w.blame ? VOUCH : rude(r.temper) ? BLAME : BLAME_S, { x: { ruler: w.who } }) : null;
      this.push({ who, hot: true, text: [...(this.sim.warOf(this.me.id, who) && x ? [] : [line(roleLine(r, 'hello'))]), ...(x ? [x] : [])], ...(w && { foot: line(w.blame ? 'WORD.blame' : 'WORD.vouch', w.who) }) });
      if (w) st.done.push(`w${who}`);
    } else if (what === 'clue') this.clue('old');
    else if (what === 'grown') { const c = st.deeds.child; if (c) { const t = this.any(`GROWN.${c - 1}`, GROWN[c - 1]); this.tell(t); this.log(t); } } else if (what === 'deal') {
      const q = st.shards.find((x) => x.at === who);
      if (!q || !this.n(who).alive || q.mine) return;
      // Urush paytida kelishuv taklif qilinmaydi: keyinroq qayta uriniladi
      if (this.sim.warOf(this.me.id, who)) st.later.push({ at: this.time + 60, what, who }); else this.choose('deal', who, line(rude(st.rulers[who]!.temper) ? 'DEAL.sen' : 'DEAL.siz'), 'piece');
    } else if (what.startsWith('rumor:')) {
      const pool = this.sim.s.nations.filter((n) => n.alive && st.rulers[n.id] && !st.rulers[n.id]!.role && !this.sim.warOf(this.me.id, n.id) && st.rulers[n.id]!.temper !== 'fierce' && st.rulers[n.id]!.temper !== 'proud');
      if (pool.length) this.push({ who: this.rng.pick(pool).id, text: line(`RUMOR.${what.slice(6)}`) });
    }
  }

  // ---------- Bob va maqsad ----------

  private current(): number {
    const st = this.st, mine = st.shards.filter((q) => q.mine).length, t = st.traitor, T = t ? this.n(t) : null;
    if (st.tier < 1 && this.share < TIERS[1] && !(this.sim.on('rise') && (st.chapter > 1 || this.heard()))) return 1;
    if (mine < 2 && st.shards.length > 1) return 2;
    if (!st.known && t) return 3;
    if (T?.alive && T.lord !== this.me.id && !st.deeds.deal) return 4;
    return mine < st.shards.length ? 5 : 6;
  }
  /** Kichik davlat ham 1-bobda qolib ketmaydi: guvohlar gapirib bo'lgach, qissa davom etadi */
  private heard(): boolean { return this.time > SLOW && !this.st.later.some((q) => q.what === 'word'); }
  private lastGoal = '';
  private goal(): Line {
    const st = this.st, c = this.current(), away = st.shards.filter((q) => !q.mine).map((q) => q.at);
    if (c === 1 && this.sim.on('rise')) return line('GOAL1_SLOW');
    return line(`GOALS.${c}`, c === 2 ? away[0] : c === 4 ? st.traitor : 0, c === 5 ? { list: { nation: [...new Set(away)] } } : {});
  }

  // ---------- Yakun ----------

  private finish(win: boolean): void {
    const st = this.st, d = st.deeds, k = Math.max(1, Math.round(this.time / 60)), age = { k, years: { years: k } }, t = st.traitor, lines: Line[] = [];
    const deed = line(`DEED.${([
      [d.avenge ? 3 : 0, 'avenge'], [d.pardon * 2, 'pardon'], [st.known === 'guess' ? 3 : 0, 'guess'], [d.wars / 2, 'wars'], [d.cities / 2.5, 'cities'], [d.wars > 3 ? 0 : d.vassals, 'vassals'], [1, 'def'],
    ] as [number, string][]).sort((a, b) => b[0] - a[0])[0][1]}`), said = line(`SAID.${d.name - 1}`);
    if (win) {
      lines.push(line('END.win', 0, age));
      const lack = st.shards.filter((q) => !q.mine).length;
      if (st.shards.length > 1) lines.push(lack ? line('END.crownPart', 0, { k: lack }) : line('END.crown'));
      if (t) {
        const f = st.fate[t], T = this.n(t);
        lines.push(line(`END.traitor.${!st.known ? 'none' : f === 'avenge.0' ? 'pardon' : f === 'avenge.1' ? 'jail' : f === 'avenge.2' ? 'avenge' : !T.alive ? 'gone' : T.lord === this.me.id ? 'vassal' : 'free'}`, t));
      }
      if (d.deal) lines.push(line('END.deal'));
      const adv = st.done.find((q) => /^a\d+$/.test(q));
      if (adv) lines.push(line('END.advisor', +adv.slice(1))); else if (d.child) lines.push(line(`END.child.${d.child - 1}`));
      lines.push(d.name ? line('END.differ', 0, { a: said, b: deed }) : line('END.only', 0, { b: deed }));
    } else {
      lines.push(line('END.lose', 0, age), line('END.loseShard'), line('END.loseHope'));
    }
    st.end = { win, name: d.name ? said : deed, lines };
    st.card = null;
    st.queue = [];
    st.later = [];
    this.log(line(win ? 'LOG.win' : 'LOG.lose'));
    this.changed = true;
  }

  view(): StoryView {
    const st = this.st, bond: StoryView['bond'] = {};
    this.changed = false;
    const goal = st.cast ? this.goal() : '';
    this.lastGoal = JSON.stringify(goal);
    for (const [id, m] of Object.entries(st.mood)) if (st.rulers[+id]) { if (m >= 2) bond[+id] = 'friend'; else if (m <= -4 || (st.wars[+id] ?? 0) >= 2) bond[+id] = 'foe'; }
    // Aytilmagan guvohlik va xoin raqami ekranga yuborilmaydi
    const words = Object.fromEntries(Object.entries(st.words).filter(([id]) => st.done.includes(`w${id}`)));
    return {
      intro: st.intro, cast: st.cast, old: st.old, rulers: st.rulers, key: st.key, traitor: st.known ? st.traitor : 0, cleared: st.cleared, known: st.known, guessed: st.guessed, words, shards: st.shards,
      chapter: st.cast ? this.current() : 0, goal, fate: this.fates(), bond, card: st.card, log: st.log, end: st.end,
    };
  }
  private fates(): Record<number, string> {
    const f = { ...this.st.fate };
    for (const id of this.st.key) if (!f[id] && this.n(id).lord === this.sim.s.player) f[id] = 'vassal';
    return f;
  }
}

/** id: gap shu davlat haqida, uning va hukmdorining nomi o'zi qo'yiladi */
const line = (k: string, id = 0, v: Record<string, Slot> = {}): Line => ({ k, ...(id && { id }), ...(Object.keys(v).length && { v }) });
const chapter = (k: string, c: number): Line => line(k, 0, { k: c, title: line(`CHAPTERS.${c}.0`) });
export type { Ruler };
