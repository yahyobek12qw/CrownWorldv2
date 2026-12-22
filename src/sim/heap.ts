/** Ikki parallel massivdagi min-heap: kalit va qiymat. Oddiy massivlar, saqlashga tayyor. */
export interface Heap {
  k: number[];
  v: number[];
}
export const newHeap = (): Heap => ({ k: [], v: [] });

export function push(h: Heap, key: number, val: number): void {
  const { k, v } = h;
  let i = k.length;
  k.push(key);
  v.push(val);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (k[p] <= key) break;
    k[i] = k[p];
    v[i] = v[p];
    i = p;
  }
  k[i] = key;
  v[i] = val;
}

export function pop(h: Heap): number {
  const { k, v } = h;
  const top = v[0];
  const key = k.pop()!;
  const val = v.pop()!;
  const n = k.length;
  if (n > 0) {
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && k[c + 1] < k[c]) c++;
      if (k[c] >= key) break;
      k[i] = k[c];
      v[i] = v[c];
      i = c;
    }
    k[i] = key;
    v[i] = val;
  }
  return top;
}
