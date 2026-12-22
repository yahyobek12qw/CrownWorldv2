# CrownWorld 2

Brauzerda ishlaydigan o'rta asr strategiya o'yini: bir bosishda yer egallanadi, chegara jonli siljiydi, xarita har o'yinda yangidan yaratiladi. Eski CrownWorld'dan alohida, noldan yozilgan loyiha.

**Hozirgi holat:** rejaning 1- va 2-bosqichi (xarita va bosib olish), o'ynab ko'rish uchun oddiy raqiblar, sulh, shahar, kema va saqlash bilan.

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
| `src/sim/` | O'yin hisobi, ekransiz ishlaydi: `worldgen` xarita, `sim` mexanika, `ai` raqiblar |
| `src/worker/` | Hisob alohida oqimda, ekran qotmaydi. Saqlash IndexedDB'da |
| `src/render/` | PixiJS: `shader` xarita, `sprites` kod bilan chizilgan pixel art, `view` kamera va qatlamlar |
| `src/ui/` | React panellar, matnlar `uz.ts` da |

Uch qoida: hisob rasmdan alohida; bir xil urug' va buyruq bir xil natija beradi; raqib AI o'yinchi bera oladigan buyruqlardan boshqasini ishlatmaydi.

Rasmlar kod bilan chizilgan. Shrift: [Jersey 15](https://fonts.google.com/specimen/Jersey+15), SIL Open Font License.
