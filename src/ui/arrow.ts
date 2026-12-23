/**
 * Strelka: o'yinchi yeridan yoki yurishdagi qo'shindan tortilgan chiziq qayerga borib taqalishini topadi.
 * Faqat ekrandagi holatni o'qiydi, buyruqni baribir hisob tekshiradi.
 */
export interface Ground { w: number; h: number; terrain: Uint8Array; owner: Uint8Array; me: number }
/** realms: bizga quruqlikdan tutash davlatlar. open: egasiz katakka piyoda borsa bo'ladimi (faqat so'ralganda hisoblanadi, og'irroq) */
export interface Around { realms: Set<number>; open: (cell: number) => boolean }

/** Ikki katak orasidagi to'g'ri chiziq, boshi va oxiri bilan */
export function line(w: number, a: number, b: number): number[] {
  const ax = a % w, ay = Math.floor(a / w), dx = (b % w) - ax, dy = Math.floor(b / w) - ay, n = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: n + 1 }, (_, i) => (n ? Math.round(ay + (dy * i) / n) * w + Math.round(ax + (dx * i) / n) : a));
}

/** Yerimizga tutash davlatlar */
export function around(g: Ground): Around {
  const { w, terrain, owner, me } = g, realms = new Set<number>(), n = owner.length;
  const look = (m: number) => { if (terrain[m] && owner[m] && owner[m] !== me) realms.add(owner[m]); };
  for (let c = 0; c < n; c++) {
    if (owner[c] !== me) continue;
    const x = c % w;
    if (x) look(c - 1);
    if (x < w - 1) look(c + 1);
    if (c >= w) look(c - w);
    if (c + w < n) look(c + w);
  }
  let open: Uint8Array | null = null;
  return { realms, open: (c) => (open ??= flood(g))[c] > 0 };
}

/** Yerimizdan chiqib, egasiz yer bo'ylab borsa bo'ladigan hamma kataklar */
function flood({ w, terrain, owner, me }: Ground): Uint8Array {
  const n = owner.length, open = new Uint8Array(n), q = new Int32Array(n);
  let end = 0;
  const step = (m: number) => { if (terrain[m] && !owner[m] && !open[m]) { open[m] = 1; q[end++] = m; } };
  const spread = (c: number) => {
    const x = c % w;
    if (x) step(c - 1);
    if (x < w - 1) step(c + 1);
    if (c >= w) step(c - w);
    if (c + w < n) step(c + w);
  };
  for (let c = 0; c < n; c++) if (owner[c] === me) spread(c);
  for (let k = 0; k < end; k++) spread(q[k]);
  return open;
}

/**
 * Strelka uchi qaysi katakka tegadi. -1: o'z yerimizda yoki suvda tugadi, ya'ni buyruq yo'q.
 * Uchi yetib bo'lmaydigan joyda bo'lsa, yo'ldagi birinchi qo'shni davlatning chiziqdagi oxirgi katagi olinadi:
 * uzun tortilgan strelka ham yo'nalishni bildiradi.
 */
export function strike(g: Ground, near: Around, from: number, to: number): number {
  const { w, terrain, owner, me } = g, path = line(w, from, to);
  if (owner[to] === me) return -1;
  let i = path.length - 1;
  while (i >= 0 && !terrain[path[i]]) i--;
  const tip = i < 0 ? -1 : path[i];
  if (tip < 0 || owner[tip] === me) return -1;
  if (near.realms.has(owner[tip])) return tip;
  const first = path.slice(0, i).find((c) => terrain[c] && owner[c] !== me && near.realms.has(owner[c]));
  return first === undefined || (!owner[tip] && near.open(tip)) ? tip : path.slice(0, i).filter((c) => owner[c] === owner[first]).pop()!;
}

/** Katakdan r katak ichida yerimiz tugaydimi */
export function nearEdge({ w, h, owner, me }: Ground, cell: number, r: number): boolean {
  const cx = cell % w, cy = Math.floor(cell / w), step = Math.max(1, r / 8);
  for (let a = 0; a < 16; a++) for (let d = step; d <= r; d += step) {
    const x = Math.round(cx + Math.cos((a * Math.PI) / 8) * d), y = Math.round(cy + Math.sin((a * Math.PI) / 8) * d);
    if (x < 0 || y < 0 || x >= w || y >= h) break;
    if (owner[y * w + x] !== me) return true;
  }
  return false;
}

const KEY = 'crownworld2.arrow';
/** Strelka hali biror marta ishlatilmagan bo'lsa, eslatma chiqadi */
export const arrowNew = (): boolean => { try { return !localStorage.getItem(KEY); } catch { return false; } };
export const arrowUsed = (): void => { try { localStorage.setItem(KEY, '1'); } catch { /* maxfiy rejim */ } };
