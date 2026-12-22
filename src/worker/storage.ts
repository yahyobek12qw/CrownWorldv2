import { SIZES } from '../config';
import type { SimState } from '../sim/sim';

export interface SaveRow { slot: string; at: number; name: string; time: number; share: number; state: SimState; map?: number }
/** Dunyo yasash qoidasi o'zgarsa, bittaga oshiriladi: saqlovda xaritaning o'zi emas, urug'i turadi */
const MAP = 5;
/** 0.9 va 1.0 saqlovlari: ularning dunyosi worldgen4 da qayta quriladi */
const OLD_MAP = 4;
export const SLOTS = ['auto', '1', '2', '3'];

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('crownworld2', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'slot' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run<X>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<X>): Promise<X> {
  const db = await open();
  try {
    return await new Promise<X>((ok, no) => {
      const t = db.transaction('saves', mode);
      const r = f(t.objectStore('saves'));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => no(t.error);
      t.onabort = () => no(t.error);
    });
  } finally {
    db.close();
  }
}

export function putSave(slot: string, state: SimState): Promise<unknown> {
  const me = state.nations[state.player];
  let land = 0;
  for (const n of state.nations) land += n.cells;
  return run('readwrite', (s) => s.put({ slot, at: Date.now(), name: me.name, time: state.tick / 10, share: me.cells / Math.max(1, land), state, map: state.opt.type ? OLD_MAP : MAP } satisfies SaveRow));
}
/** Xaritasi boshqacha yasaladigan eski versiya saqlovlari ochilmaydi, shuning uchun ro'yxatga chiqmaydi */
const fits = (r: SaveRow) => (r.map === MAP || (r.map === OLD_MAP && !!r.state.opt.type)) && r.state.owner.length === SIZES[r.state.opt.size].w * SIZES[r.state.opt.size].h;
export const listSaves = async (): Promise<SaveRow[]> => (await run('readonly', (s) => s.getAll() as IDBRequest<SaveRow[]>)).filter(fits);
