import type { Counts, SiteKind, SizeId, WorldType } from '../config';
import type { Label } from '../sim/labels';
import type { City, Command, NoteCode, Offer, OfferKind, PastWar, Post, Sim, SimEvent, SimOptions, SimState } from '../sim/sim';
import type { Site } from '../sim/sites';
import type { CityView } from '../sim/trade';
import type { StoryCommand, StoryView } from '../story/types';

export type ToWorker =
  | { m: 'generate'; seed: string; size: SizeId; type: WorldType | 'random'; counts: Partial<Counts> }
  | { m: 'new'; opt: SimOptions }
  | { m: 'load'; state: SimState }
  | { m: 'cmd'; c: Command }
  | { m: 'look'; nation: number; cell: number; city: number }
  | { m: 'story'; c: StoryCommand }
  | { m: 'speed'; v: number }
  | { m: 'save'; slot: string }
  | { m: 'stop' };

export interface WorldMsg {
  m: 'world'; w: number; h: number; seed: string; size: SizeId; type: WorldType; land: number;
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
}
export interface BoatView { id: number; from: number; troops: number; x: number; y: number; tx: number; ty: number; back: boolean; left: number; route: number[] | null }
export interface TraderView { id: number; owner: number; x: number; y: number; dx: number; sea: boolean }
/** path: silliqlangan yo'l, x va y ketma-ket */
export interface RoadView { path: number[]; sea: boolean; mine: boolean }
export interface NationLook {
  id: number; border: boolean; fleet: NoteCode | null; vassals: number; grudge: boolean;
  block: Record<OfferKind, ReturnType<Sim['askBlock']>>; wait: Record<OfferKind, number>;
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
