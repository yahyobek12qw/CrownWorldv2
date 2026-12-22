import type { SimState } from '../sim/sim';

export interface SaveRow { slot: string; at: number; name: string; time: number; share: number; state: SimState }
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
  return run('readwrite', (s) => s.put({ slot, at: Date.now(), name: me.name, time: state.tick / 10, share: me.cells / Math.max(1, land), state } satisfies SaveRow));
}
export const listSaves = (): Promise<SaveRow[]> => run('readonly', (s) => s.getAll() as IDBRequest<SaveRow[]>);
