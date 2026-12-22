# CrownWorld 2

Brauzerda ishlaydigan o'rta asr strategiya o'yini: bir bosishda yer egallanadi, chegara jonli siljiydi, xarita har o'yinda yangidan yaratiladi. Eski CrownWorld'dan alohida, noldan yozilgan loyiha.

**Hozirgi holat:** xarita va bosib olish, raqiblar, sulh va shartnoma, bo'ysundirish (o'lpon), shahar aholisi, qamal va xarobalar, binolar (port, bozor, devor, ko'prik), yo'l, karvon va savdo kemalari, noyob joylar (oltin koni, qadimiy shahar va boshqalar, yeri kimda bo'lsa, foydasi o'shaniki), saqlash.

## Ishga tushirish

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # mexanika va xarita sinovlari
npm run build    # dist/ papkasi
```

**Vercel:** repo'ni import qiling va Deploy bosing. Vercel Vite'ni o'zi taniydi, qo'shimcha sozlash yoki kalit kerak emas.

## Tuzilishi

| Papka | Vazifasi |
| --- | --- |
| `src/config.ts` | Barcha o'yin sonlari: o'sish, jang, narx, qiyinlik, xarita hajmi |
| `src/sim/` | O'yin hisobi, ekransiz ishlaydi: `worldgen` xarita (`worldgen4` faqat 1.0 gacha saqlangan o'yinlar uchun), `relief` tog' soyasi va dengiz tubi, `sim` mexanika, `trade` shahar va savdo, `sites` noyob joylar, `pockets` uzilgan parchalar, `ai` raqiblar |
| `src/worker/` | Hisob alohida oqimda, ekran qotmaydi. Saqlash IndexedDB'da |
| `src/render/` | PixiJS: `shader` xarita, `sprites` kod bilan chizilgan pixel art, `view` kamera va qatlamlar |
| `src/ui/` | React panellar, matnlar `uz.ts` da |

Uch qoida: hisob rasmdan alohida; bir xil urug' va buyruq bir xil natija beradi; raqib AI o'yinchi bera oladigan buyruqlardan boshqasini ishlatmaydi.

Rasmlar kod bilan chizilgan. Shriftlar: [Marcellus](https://fonts.google.com/specimen/Marcellus) (xaritadagi nomlar) va [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) (panellar), SIL Open Font License.
