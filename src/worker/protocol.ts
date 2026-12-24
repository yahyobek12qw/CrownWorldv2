import type { Counts, Rule, SiteKind, SizeId } from '../config';
import type { Label } from '../sim/labels';
import type { City, Command, NoteCode, Offer, OfferKind, PastWar, Post, Sim, SimEvent, SimOptions, SimState } from '../sim/sim';
import type { Deed } from '../sim/league';
import type { Site } from '../sim/sites';
import type { CityView } from '../sim/trade';
import type { StoryCommand, StoryView } from '../story/types';

export type ToWorker =
  | { m: 'generate'; seed: string; size: SizeId; counts: Partial<Counts> }
  | { m: 'new'; opt: SimOptions }
  | { m: 'load'; state: SimState }
  | { m: 'cmd'; c: Command }
  | { m: 'look'; nation: number; cell: number; city: number }
  | { m: 'story'; c: StoryCommand }
  | { m: 'speed'; v: number }
  | { m: 'save'; slot: string }
  | { m: 'stop' };

export interface WorldMsg {
  m: 'world'; w: number; h: number; seed: string; size: SizeId; land: number; parts: [number, number];
  terrain: Uint8Array; height: Uint8Array; relief: Uint8Array; starts: number[];
}
export interface NationInfo { id: number; name: string; color: number; minor: boolean }
export interface NationLive {
  id: number; alive: boolean; cells: number; pop: number; cap: number; ready: number; away: number;
  gold: number; income: number; growth: number; lord: number;
}
export interface AttackView {
  id: number; from: number; to: number; troops: number; home: boolean; killed: number; lost: number; pts: number[]; n: number;
  x: number; y: number; tx: number; ty: number;
  /** hali yo'lda: yetib borishiga necha soniya qoldi */
  walk?: number;
  /** shaharlaridan uzilib qolgan */
  cut?: boolean;
}
export interface BoatView { id: number; from: number; troops: number; x: number; y: number; tx: number; ty: number; back: boolean; left: number; route: number[] | null }
export interface TraderView { id: number; owner: number; x: number; y: number; dx: number; sea: boolean }
/** path: silliqlangan yo'l, x va y ketma-ket */
export interface RoadView { path: number[]; sea: boolean; mine: boolean }
export interface NationLook {
  id: number; border: boolean; fleet: NoteCode | null; vassals: number; grudge: boolean;
  block: Record<OfferKind, ReturnType<Sim['askBlock']>>; wait: Record<OfferKind, number>;
  /** urushni o'yinchi boshlagan: shuncha soniyadan keyin sulh so'rasa bo'ladi */
  early: number;
  /** u o'yinchi haqida nimani eslaydi */
  trust: { v: number; why: Deed } | null;
  /** hujum qilmaslik shartnomasini buzish mumkin */
  vow: boolean;
}
export interface WarView { foe: number; mine: number; theirs: number; lostMine: number; lostTheirs: number; land: number }
export interface Frame {
  m: 'frame'; time: number; speed: number; cells: Int32Array; owners: Uint8Array;
  nations: NationLive[]; attacks: AttackView[]; boats: BoatView[]; cities: City[] | null; events: SimEvent[];
  offers: (Offer & { left: number })[]; pacts: { with: number; left: number }[]; wars: WarView[]; labels: Label[] | null;
  /** o'yinchining qo'riqchilari va unga tayyorlanayotgan hujumlar */
  posts: Post[]; plots: { from: number; to: number; cell: number; left: number; sea: boolean; site?: SiteKind }[];
  sites: Site[];
  /** qurilish narxi shunga ko'paytiriladi */
  cheap: number;
  /** o'yinchi: askar maoshi (oltin/s), xazinasi bo'sh, bir safarda kemaga sig'adigan askar, mustaqillikkacha soniya */
  wage: number; broke: boolean; lift: number; bound: number;
  /** kuchayib ketgan davlatga qarshi ittifoq. left: birga urush ochishigacha */
  league: { on: number; crew: number[]; open: boolean; left: number } | null;
  /** o'yinchi davlati quladi (dead) yoki qulayapti: qo'zg'olon ko'tarish mumkin */
  fall: { by: number; dead: boolean; rises: number } | null;
  off: Rule[];
  cityPrice: number; started: boolean; over: boolean;
  past: PastWar[]; traders: TraderView[]; roads: RoadView[] | null; look: NationLook | null; city: CityView | null;
  /** o'zgarmagan bo'lsa null */
  story: StoryView | null;
}
export type FromWorker =
  | WorldMsg
  | { m: 'begin'; demo: boolean; nations: NationInfo[]; player: number; owner: Uint8Array; opt: SimOptions }
  | Frame
  | { m: 'saved'; slot: string; state: SimState }
  | { m: 'error'; text: string };
