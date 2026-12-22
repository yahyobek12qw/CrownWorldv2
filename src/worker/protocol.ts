import type { SizeId, WorldType } from '../config';
import type { Label } from '../sim/labels';
import type { City, Command, Offer, SimEvent, SimOptions, SimState } from '../sim/sim';

export type ToWorker =
  | { m: 'generate'; seed: string; size: SizeId; type: WorldType | 'random' }
  | { m: 'new'; opt: SimOptions }
  | { m: 'load'; state: SimState }
  | { m: 'cmd'; c: Command }
  | { m: 'speed'; v: number }
  | { m: 'save'; slot: string }
  | { m: 'stop' };

export interface WorldMsg {
  m: 'world'; w: number; h: number; seed: string; size: SizeId; type: WorldType; land: number;
  terrain: Uint8Array; height: Uint8Array; starts: number[];
}
export interface NationInfo { id: number; name: string; color: number; minor: boolean }
export interface NationLive {
  id: number; alive: boolean; cells: number; pop: number; cap: number; ready: number; away: number;
  gold: number; income: number; growth: number;
}
export interface AttackView {
  id: number; from: number; to: number; troops: number; home: boolean; killed: number; lost: number; pts: number[]; n: number;
}
export interface BoatView { id: number; from: number; troops: number; x: number; y: number; tx: number; ty: number; back: boolean }
export interface WarView { foe: number; mine: number; theirs: number; lostMine: number; lostTheirs: number; land: number }
export interface Frame {
  m: 'frame'; time: number; speed: number; cells: Int32Array; owners: Uint8Array;
  nations: NationLive[]; attacks: AttackView[]; boats: BoatView[]; cities: City[] | null; events: SimEvent[];
  offers: (Offer & { left: number })[]; pacts: { with: number; left: number }[]; wars: WarView[]; labels: Label[] | null;
  cityPrice: number; started: boolean; over: boolean;
}
export type FromWorker =
  | WorldMsg
  | { m: 'begin'; nations: NationInfo[]; player: number; owner: Uint8Array; opt: SimOptions }
  | Frame
  | { m: 'saved'; slot: string; state: SimState }
  | { m: 'error'; text: string };
