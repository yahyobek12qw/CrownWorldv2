import { SIZES } from '../config';
import type { SimOptions, SimState } from '../sim/sim';

export interface SaveRow {
  slot: string; at: number; name: string; time: number; share: number; state: SimState; map?: number;
  /** Partiya yutuq yoki mag'lubiyat bilan tugagan: uni asrab qolish shart emas */
  done?: boolean;
}
/** Dunyo yasash qoidasi o'zgarsa, bittaga oshiriladi: saqlovda xaritaning o'zi emas, urug'i turadi */
const MAP = 5;
/** 0.9 va 1.0 saqlovlari: ularning dunyosi worldgen4 da qayta quriladi */
const OLD_MAP = 4;
/**
 * auto: o'yin o'zi saqlaydigan joy. Boshqa partiya boshlansa, undagi tugamagan o'yin PREV joyiga ko'chadi.
 * MANUAL: o'yinchi o'zi saqlaydigan joylar, ularga o'yin tegmaydi.
 */
export const AUTO = 'auto', PREV = 'oldingi', MANUAL = ['1', '2', '3'];
/** Bundan kam o'ynalgan partiya asrab qolinmaydi, soniya */
const SHORT = 120;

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
  const row: SaveRow = { slot, at: Date.now(), name: me.name, time: state.tick / 10, share: me.cells / Math.max(1, land), state, map: state.opt.type ? OLD_MAP : MAP };
  if (state.over) row.done = true;
  if (slot !== AUTO) return run('readwrite', (s) => s.put(row));
  // Ko'chirish va yozish bitta amal: orada sahifa yopilsa ham hech biri yo'qolmaydi
  return run('readwrite', (s) => {
    const r = s.get(AUTO) as IDBRequest<SaveRow | undefined>;
    r.onsuccess = () => { if (r.result && fits(r.result) && dear(r.result) && wipes(r.result, row)) s.put({ ...r.result, slot: PREV }); s.put(row); };
    return r;
  });
}
/** Shu partiya tugadi: endi u yangi o'yinga joyini so'ramasdan bo'shatadi */
export function endSave(opt: SimOptions): Promise<unknown> {
  return run('readwrite', (s) => {
    const r = s.get(AUTO) as IDBRequest<SaveRow | undefined>;
    r.onsuccess = () => { if (r.result && same(r.result.state.opt, opt)) s.put({ ...r.result, done: true }); };
    return r;
  });
}
export const copySave = (row: SaveRow, slot: string): Promise<unknown> => run('readwrite', (s) => s.put({ ...row, slot }));

const same = (a: SimOptions, b: SimOptions): boolean => (['born', 'seed', 'size', 'name', 'color', 'difficulty'] as const).every((k) => a[k] === b[k]);
/** Asrab qolishga arziydigan partiya: tugamagan va juda qisqa emas */
const dear = (r: SaveRow): boolean => !r.done && r.time >= SHORT;
/** old o'rniga next yozilsa, o'ynalgan vaqt yo'qoladimi: boshqa partiya yoki shu partiyaning oldinroq saqlangani */
const wipes = (old: SaveRow, next: Pick<SaveRow, 'state' | 'time'>): boolean => !same(old.state.opt, next.state.opt) || old.time > next.time;

/**
 * opening ochilsa (berilmasa, yangi o'yin boshlansa), qaysi tugamagan o'yin butunlay o'chadi.
 * auto PREV ga ko'chadi, shuning uchun yo'qoladigani faqat PREV dagi o'yin. null: hech narsa yo'qolmaydi, so'rash shart emas.
 */
export function victim(rows: SaveRow[], opening?: SaveRow): SaveRow | null {
  const auto = rows.find((r) => r.slot === AUTO), prev = rows.find((r) => r.slot === PREV);
  if (!auto || !prev || opening?.slot === AUTO || opening?.slot === PREV) return null;
  const moves = dear(auto) && (!opening || wipes(auto, opening));
  return moves && dear(prev) && wipes(prev, auto) ? prev : null;
}
/** Xaritasi boshqacha yasaladigan eski versiya saqlovlari ochilmaydi, shuning uchun ro'yxatga chiqmaydi */
const fits = (r: SaveRow) => (r.map === MAP || (r.map === OLD_MAP && !!r.state.opt.type)) && r.state.owner.length === SIZES[r.state.opt.size].w * SIZES[r.state.opt.size].h;
export const listSaves = async (): Promise<SaveRow[]> => (await run('readonly', (s) => s.getAll() as IDBRequest<SaveRow[]>)).filter(fits);
