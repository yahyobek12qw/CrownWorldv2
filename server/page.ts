import type { Report, Row } from './store.js';

/** O'yinchi yozgan matn sahifaga kod bo'lib kirib qolmasin */
export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DIFF = ['Oson', "O'rta", 'Qiyin', 'Juda qiyin'], SIZE: Record<string, string> = { S: 'kichik', M: "o'rta", L: 'katta' }, MOOD = ['', 'Yoqmadi', "O'rtacha", 'Yoqdi'];
const STEP = ['', 'Joy tanlash', "Bo'sh yer olish", 'Askar ulushi', 'Noyob joy', 'Shahar qurish', "Oxirigacha o'qigan"];
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '0%'), min = (s: number) => (s < 60 ? `${s} s` : `${Math.round(s / 60)} daq`);
const when = (d: Date | string) => new Date(d).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const table = (head: string[], rows: string[][], none: string) => (rows.length ? `<div class="wide"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>` : `<p class="dim">${none}</p>`);
const cut = (r: Row) => [String(r.n), pct(r.m5, r.n), pct(r.m15, r.n), pct(r.win + r.lose, r.n), String(r.win)];

export function page(r: Report, days: number): string {
  const a = r.all, steps: [string, number][] = [['Saytga kirdi (odam)', Math.max(r.visitors, r.players)], ["O'yin boshladi (odam)", r.players], ["O'yinlar soni", a.n], ["1 daqiqa o'ynadi", a.m1], ["5 daqiqa o'ynadi", a.m5], ["15 daqiqa o'ynadi", a.m15], ["30 daqiqa o'ynadi", a.m30], ['Oxirigacha yetdi', a.win + a.lose]];
  const bars = (rows: [string, number, number][]) => rows.map(([t, n, of]) => `<div class="bar"><span>${t}</span><i><u style="width:${of ? Math.min(100, (n / of) * 100) : 0}%"></u></i><b>${n}</b><em>${pct(n, of)}</em></div>`).join('');
  const firsts = r.guide.reduce((n, q) => n + q.n, 0);
  return `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Tojnoma: natijalar</title><style>
:root { --bg: #f8e8dc; --ink: #2a2350; --mid: #6b5f86; --red: #cf3f2a; --lapis: #1f3690; --line: #e6cdbd; } * { box-sizing: border-box; } body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.4 system-ui, sans-serif; } main { max-width: 860px; margin: 0 auto; padding: 22px 16px 60px; }
h1 { font: 700 30px Georgia, serif; margin: 0; } h2 { font: 700 21px Georgia, serif; color: var(--red); margin: 32px 0 8px; } nav { display: flex; gap: 14px; margin: 8px 0 0; } nav a { color: var(--lapis); } nav .on { font-weight: 700; color: var(--red); text-decoration: none; } .dim { color: var(--mid); } .wide { overflow-x: auto; }
.bar { display: grid; grid-template-columns: 178px 1fr 48px 48px; gap: 10px; align-items: center; padding: 4px 0; } .bar i { height: 12px; background: var(--line); } .bar u { display: block; height: 100%; background: var(--lapis); } .bar b { text-align: right; } .bar em { color: var(--mid); font-style: normal; text-align: right; }
table { border-collapse: collapse; width: 100%; font-size: 15px; } th { text-align: left; color: var(--mid); font-weight: 500; } th, td { padding: 5px 10px 5px 0; border-bottom: 1px solid var(--line); white-space: nowrap; } .note { border-bottom: 1px solid var(--line); padding: 9px 0; } .note p { margin: 2px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; } .m1 { color: var(--red); } .m3 { color: #2f7d4f; }
@media (max-width: 560px) { .bar { grid-template-columns: 138px 1fr 34px 42px; font-size: 14.5px; gap: 7px; } }</style></head><body><main>
<h1>Tojnoma: natijalar</h1><nav>${[[1, 'Bugun'], [7, '7 kun'], [30, '30 kun'], [3650, 'Hammasi']].map(([d, t]) => `<a href="?kun=${d}"${d === days ? ' class="on"' : ''}>${t}</a>`).join('')}</nav>
<h2>Qayergacha o'ynashdi</h2>${bars([[steps[0][0], steps[0][1], steps[0][1]], [steps[1][0], steps[1][1], steps[0][1]], ...steps.slice(2).map(([t, n]): [string, number, number] => [t, n, a.n])])}
<p class="dim">Boshqa kuni qaytib kelgan: ${r.back} kishi (${pct(r.back, r.players)}). Daqiqa haqiqiy vaqt bilan, pauza hisobga kirmaydi. Yutganlar ${a.win}, yutqazganlar ${a.lose}.</p>
<h2>Fikrlar</h2>${r.notes.length ? r.notes.map((n) => `<div class="note"><b class="m${n.mood}">${MOOD[n.mood] || 'Fikr'}</b> <span class="dim">${when(n.at)}, ${esc(n.device)}, ${esc(n.version)}${n.time ? `, ${min(n.time)} o'yin vaqtida` : ''}</span>${n.text ? `<p>${esc(n.text)}</p>` : ''}</div>`).join('') : '<p class="dim">Hali fikr kelmagan.</p>'}
<h2>Birinchi o'yinda ko'rsatma qayerda to'xtadi</h2>${firsts ? bars(r.guide.map((q) => [STEP[q.key] ?? String(q.key), q.n, firsts])) : `<p class="dim">Hali ma'lumot yo'q.</p>`}
<h2>Qiyinlik bo'yicha</h2>${table(['Daraja', "O'yin", '5 daq', '15 daq', 'Tugatgan', 'Yutgan'], r.byDiff.map((q) => [DIFF[q.key] ?? '', ...cut(q)]), "Hali o'yin yo'q.")}
<h2>Qurilma bo'yicha</h2>${table(['Qurilma', "O'yin", '5 daq', '15 daq', 'Tugatgan', 'Yutgan'], r.byDevice.map((q) => [esc(q.key), ...cut(q)]), "Hali o'yin yo'q.")}
<h2>Xatolar</h2>${table(['Soni', 'Odam', 'Versiya', 'Oxirgisi', 'Matni'], r.errors.map((e) => [String(e.n), String(e.players), esc(e.version), when(e.at), esc(e.text)]), 'Xato kelmagan.')}
<h2>Oxirgi o'yinlar</h2>${table(['Boshlandi', 'Qurilma', 'Daraja', 'Dunyo', "O'ynadi", 'Yeri', 'Eng ko\'pi', 'Yakuni'], r.last.map((g) => [when(g.at), esc(g.device), DIFF[g.diff] ?? '', SIZE[g.size] ?? '', min(g.real), `${(g.share * 100).toFixed(1)}%`, `${(g.best * 100).toFixed(1)}%`, g.ended === 'win' ? "G'alaba" : g.ended === 'lose' ? "Mag'lubiyat" : 'Tugamagan']), "Hali o'yin yo'q.")}
</main></body></html>`;
}
