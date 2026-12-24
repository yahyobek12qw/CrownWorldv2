import type { SimEvent } from '../sim/sim';
import type { EFFECTS } from './sheet';

export type Effect = keyof typeof EFFECTS;
/** Voqea haqida bilish kerak bo'lgan narsa: o'yinchi kim va qaysi davlat mayda beklik */
export interface Side { me: number; minor: (id: number) => boolean }

/** Qaysi voqeada qaysi tovush chiqadi. Bo'sh: jim o'tadi. Begonalarning ishlari faqat davlat qulaganda eshitiladi */
export function cue(e: SimEvent, { me, minor }: Side): Effect | '' {
  switch (e.k) {
    case 'note': case 'refused': return 'bad';
    case 'plot': case 'danger': case 'fleet': case 'reign': return 'alarm';
    case 'attacked': return minor(e.by) ? 'alarm' : '';
    case 'war': return e.b === me ? (minor(e.a) ? 'alarm' : 'war') : '';
    case 'peace': case 'pact': return e.a === me || e.b === me ? 'peace' : '';
    case 'vassal': return e.lord === me ? 'peace' : e.v === me ? 'lost' : '';
    case 'free': return e.lord === me ? 'lost' : '';
    case 'site': return e.by === me ? 'site' : e.from === me ? 'lost' : '';
    case 'city': return e.owner === me ? 'built' : '';
    case 'built': return 'built';
    case 'cityTaken': return e.by === me ? 'taken' : e.from === me ? 'lost' : '';
    case 'postLost': case 'broke': return 'lost';
    case 'cut': return e.to === me ? 'march' : 'lost';
    case 'league': return e.on === me ? 'war' : e.crew.includes(me) ? 'peace' : '';
    case 'betray': return 'bad';
    case 'fallen': return 'lose';
    case 'rise': return 'rank';
    case 'dead': return e.by === me ? 'taken' : 'fall';
    case 'river': return e.to === me ? 'alarm' : 'march';
    case 'sail': return 'sail';
    case 'landed': case 'beach': return 'beach';
    case 'end': return e.win ? 'win' : 'lose';
    default: return '';
  }
}

/** Muhimlik darajasi va shu tovush qayta chiqishi uchun kamida necha soniya o'tishi kerak */
export const RULE: Record<Effect, [rank: number, gap: number]> = {
  tap: [0, 0.04], clash1: [0, 0.1], clash2: [0, 0.1], clash3: [0, 0.1], clash4: [0, 0.1],
  bad: [1, 0.5], march: [1, 0.9], sail: [1, 1], beach: [1, 1.5], fall: [1, 6], letter: [1, 1], offer: [1, 1],
  built: [2, 1.5], peace: [2, 1.5], site: [2, 1.5], taken: [3, 2.5], alarm: [3, 4], lost: [3, 3], rank: [3, 4], war: [4, 3], win: [5, 1], lose: [5, 1],
};
/** Bir vaqtda ikkita baland tovush ustma-ust tushmaydi: muhimrog'i qoladi. busy: hozirgi baland tovush tugash vaqti va darajasi */
export function allowed(name: Effect, now: number, last: number | undefined, busy: { till: number; rank: number }): boolean {
  const [rank, gap] = RULE[name];
  if (last !== undefined && now - last < gap) return false;
  return rank < 2 || now >= busy.till || rank > busy.rank;
}
