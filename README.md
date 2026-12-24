# Tojnoma

Brauzerda ishlaydigan o'rta asr strategiya o'yini: bir bosishda yer egallanadi, chegara jonli siljiydi, xarita har o'yinda yangidan yaratiladi. 1.4 versiyagacha nomi CrownWorld 2 edi. Eski CrownWorld'dan alohida, noldan yozilgan loyiha.

**Hozirgi holat:** xarita va bosib olish, raqiblar, sulh va shartnoma, bo'ysundirish (o'lpon), shahar aholisi, qamal va xarobalar, binolar (port, bozor, devor, ko'prik), yo'l, karvon va savdo kemalari, noyob joylar (oltin koni, qadimiy shahar va boshqalar, yeri kimda bo'lsa, foydasi o'shaniki), har o'yinda yangi qissa (hukmdorlar, maktublar, otangiz saltanatini yiqitgan xoin), saqlash.

## Ishga tushirish

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # mexanika va xarita sinovlari
npm run build    # dist/ papkasi
```

**Vercel:** repo'ni import qiling va Deploy bosing. Vercel Vite'ni o'zi taniydi, o'yin uchun qo'shimcha sozlash yoki kalit kerak emas. Baza ulanmagan nashrda fikr tugmasi ko'rinmaydi va hech narsa yuborilmaydi. Hisob va fikrlar yozilishi uchun ikkita muhit o'zgaruvchisi kerak: `DATABASE_URL` (Postgres, masalan Neon) va `RESULTS_KEY` (kamida 16 belgi). Jadvallar o'zi yaratiladi, natijalar `/api/natija?k=KALIT` da ochiladi.

## Tuzilishi

| Papka | Vazifasi |
| --- | --- |
| `src/config.ts` | Barcha o'yin sonlari: o'sish, jang, narx, qiyinlik, xarita hajmi |
| `src/sim/` | O'yin hisobi, ekransiz ishlaydi: `worldgen` xarita (`worldgen4` faqat 1.0 gacha saqlangan o'yinlar uchun), `relief` tog' soyasi va dengiz tubi, `sim` mexanika, `trade` shahar va savdo, `sites` noyob joylar, `pockets` uzilgan parchalar, `march` qo'shin yo'li, ta'minoti va kemasi, `league` xotira va ittifoq, `rise` qo'zg'olon, `ai` raqiblar |
| `src/story/` | Qissa: `cast` hukmdorlar, `story` voqealar, `text` va `text.en` matnlar, `tell` ularni hozirgi tilda o'qiydi. O'yin hisobini faqat o'qiydi, unga hech narsa yozmaydi |
| `src/lang/` | Til: `lang` tanlov va `L(uz, en)`, `names` joy va odam nomlarining inglizchasi |
| `src/worker/` | Hisob alohida oqimda, ekran qotmaydi. Saqlash IndexedDB'da |
| `src/render/` | PixiJS: `shader` xarita, `sprites` kod bilan chizilgan pixel art, `view` kamera va qatlamlar |
| `src/sound/` | Ovoz: `cues` qaysi voqeada qaysi tovush, `score` musiqa tartibi, `sound` brauzerda chalish, `listen` o'yinga ulanishi, `sheet` bo'laklarning fayldagi joyi |
| `src/track/` | Ismsiz hisob: o'yin qancha o'ynalgani, xatolar va o'yinchi fikri. "Meni kuzatma" yoqilgan brauzerda hech narsa yubormaydi |
| `server/`, `api/` | Vercel funksiyalari: `/api/hit` xabarlarni bazaga yozadi, `/api/natija` natijalar sahifasi. O'yin ularsiz ham ishlaydi |
| `src/ui/` | React: `Menu` bosh sahifa, `Guide` birinchi besh daqiqadagi ko'rsatmalar (joylarini `spots.ts` topadi), `Page` o'yin paytidagi yon sahifa va yurishlar, `Hud` kartalar, `Rules` yangi qoidalar ro'yxati, `Story` qissa. Matnlar `uz.ts` va `en.ts`, belgilar `bits.tsx`, naqsh `ornament.tsx`, ranglar va joylashuv `style.css` da |

Ko'rinish qo'lyozma miniatyurasidan olingan: qog'oz, lojuvard, zarhal va qizil siyoh. Xarita hoshiyali rasm ichida, hamma sonlar yonidagi sahifada, telefonda esa pastda.

Urush qoidasi: jangda ikki tomon deyarli teng askar yo'qotadi. O'yinchiga hujum qilgan raqib oldindan ogohlantiradi, yerining bir qismini (`DIFFICULTY.greed`) olgach to'xtaydi va sulh taklif qiladi.

Daraja qoidasi: "Oson" va "O'rta"da raqib davlatlarning aholisi, oltini va askar yig'ishi sekinroq o'sadi (`DIFFICULTY.rival`), "Qiyin"dan boshlab o'yinchi bilan teng. Qo'shin chegarasi (aholining 30% i) va shahar narxi har darajada hammaga bir xil.

G'alaba: davlat o'z yeri va tobelarining yeri bilan birga quruqlikning 60% ini (`WIN_SHARE`) olsa, yutadi. Raqib 40% va 50% ga yetganda (`REIGN`) o'yinchi ogohlantiriladi. Shartnoma ostida urush bo'lmaydi: sulh, shartnoma yoki bo'ysunish ikkala tomonning tobelari orasidagi urushni ham shu zahoti tugatadi. Xaroba yer bilan birga yangi egasiga o'tadi, raqiblar ham uni o'yinchi bilan bir xil narxda tiklaydi.

Saqlash: `auto` joyiga o'yin o'zi yozadi (har 45 soniyada va sahifadan chiqilganda). Boshqa partiya boshlansa, undagi tugamagan o'yin `oldingi` joyiga ko'chadi, u ham band bo'lsa, menyu avval so'raydi. 1-3 joylarga faqat o'yinchi yozadi. Sahifa yashirinsa, o'yin to'xtaydi.

2.0 qoidalari sakkizta kalitga bo'lingan (`RULES`, `config.ts`), har biri menyudagi va pauzadagi "Yangi qoidalar" ro'yxatida alohida o'chiriladi (`SimOptions.off`, partiya o'rtasida `rules` buyrug'i). Hammasi o'chiq bo'lsa, hisob aynan 1.9 dagidek ketadi:

| Kalit | Nima qiladi | Kod |
| --- | --- | --- |
| `truce` | Urushni boshlagan tomon bir daqiqa sulh so'ray olmaydi, yeri olingan raqib darhol ko'nmaydi, bo'ysungan davlat 3 daqiqa mustaqil bo'la olmaydi | `sim.ts` (`tooSoon`, `agrees`, `rebel`) |
| `rise` | Qulagan o'yinchi eski yurtida qo'zg'olon ko'taradi yoki taslim bo'ladi, qissa kichik davlatda ham 2-bobga o'tadi | `rise.ts`, `story.ts` |
| `memory` | Raqib xiyonat, urush va va'dani eslaydi, bu sulh, shartnoma va nishon tanlashga ta'sir qiladi | `league.ts` |
| `league` | Juda kuchaygan davlatga (raqib yoki o'yinchi) qarshi qo'shnilari birlashib, birga urush ochadi | `league.ts` |
| `march` | Askar eng yaqin shahardan frontga yurib boradi va yurib qaytadi | `march.ts` |
| `pay` | Yurishdagi askar oltin yeydi, xazina bo'shasa, askar tarqaladi | `sim.ts`, `march.ts` |
| `supply` | Shaharlaridan uzilgan qo'shin och qolib kamayadi | `march.ts` |
| `port` | Portsiz faqat qayiq, katta qo'shin portdan suzadi | `march.ts` (`embark`), `sim.ts` (`sail`) |

Til qoidasi: o'yin o'zbekcha ochiladi, ikkinchi tili inglizcha, ekrandagi har yozuv ikkala tilda bo'ladi. Qisqa yozuv joyida `L("Hujum", 'Attack')` ko'rinishida, ro'yxatlar `src/ui/uz.ts` va `en.ts` da, qissa `src/story/text.ts` va `text.en.ts` da. Hisob, qissa holati va saqlovga tayyor gap yozilmaydi, faqat kod yoki matn kaliti yoziladi: til o'yin o'rtasida ham almashadi. Nomlar hisobda o'zbekcha turadi. `tests/lang.test.ts` tarjimasi yo'q yozuvni topib beradi. Inglizcha havola: `/?lang=en`.

Uch qoida: hisob rasmdan alohida; bir xil urug' va buyruq bir xil natija beradi; raqib AI o'yinchi bera oladigan buyruqlardan boshqasini ishlatmaydi.

Strelka: o'z chegarasidan (telefonda yerini bosib turib) tortilsa, yangi qo'shin shu chiziq bo'ylab yoriladi (`attack` buyrug'ining `from` maydoni). Jangdagi qo'shindan tortilsa, o'sha qo'shin yangi askarsiz buriladi (`steer`). Strelka jang va yo'qotish hisobini o'zgartirmaydi, faqat front qayerdan tezroq siljishini belgilaydi. Tortilgan chiziq qayerga borishini `src/ui/arrow.ts` topadi. Yuborilgan qo'shin va kemani qaytarish (`retreat`): xaritadagi × belgisi, ro'yxatdagi "Qaytarish" tugmasi yoki jangdagi qo'shindan o'z yeriga tortilgan strelka. Olingan yer qoladi, urush esa sulhgacha davom etadi.

Xarita va belgilar kod bilan chizilgan. Gerblar, hukmdor yuzlari va voqea manzaralari (`public/art/`) Cloudflare Workers AI (FLUX.2 klein 4B) bilan oldindan yaratilib, pixel art ko'rinishiga keltirilgan: faqat oyna ochilganda yuklanadi, o'yin paytida hech narsa yaratilmaydi. Qayta yasash: `scripts/art/`. Musiqa va tovushlar (`public/sound/`) ham hisob bilan yasalgan, begona yozuv ishlatilmagan: `scripts/sound/`. Ular ekran birinchi marta bosilgandan keyin yuklanadi (1,4 MB). Shriftlar: [Aref Ruqaa](https://fonts.google.com/specimen/Aref+Ruqaa) (nomlar va sarlavhalar) va [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans) (qolgan matn), SIL Open Font License.
