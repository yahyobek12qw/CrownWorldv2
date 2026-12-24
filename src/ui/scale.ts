/** Ekran kattaligi: 1 = 1280 x 720. Katta oynada panel, yozuv va xarita bir xil nisbatda kattalashadi. */
export function uiScale(): number {
  const w = window.innerWidth, h = window.innerHeight;
  if (w < 700 || h < 500) return 1;
  return Math.max(0.9, Math.min(2.2, Math.min(w / 1280, h / 720)));
}
/** 93 812 -> 93.8k */
export function short(n: number): string {
  n = Math.max(0, Math.round(n));
  if (n < 1000) return String(n);
  if (n < 99950) return (Math.floor(n / 100) / 10).toFixed(1) + 'k';
  if (n < 1e6) return Math.floor(n / 1000) + 'k';
  return (n / 1e6).toFixed(2) + 'm';
}
export const full = (n: number): string => String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, ',');
/** 75 -> 1:15 */
export const clock = (s: number): string => { const t = Math.max(0, s); return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; };
