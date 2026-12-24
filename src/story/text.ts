import type { Age, ChoiceId, RoleId, Ruler, Sex, Temper } from './types';

/**
 * Syujetning hamma o'zbekcha matni shu yerda. Inglizchasi text.en.ts da, tuzilishi bir xil: biriga yozuv qo'shilsa, ikkinchisiga ham qo'shiladi.
 * Qissa holatida matnning o'zi emas, kaliti turadi (masalan "RESULT.judge.1"), uni tell.ts hozirgi tilda o'qiydi.
 * O'rinbosarlar: {me} o'yinchi davlati, {n} gapirayotgan yoki tilga olingan davlat, {r} hukmdor, {who} "amakingiz Bahrom" kabi to'liq atash,
 * {city} shahar, {old} otangizning ismi, {seat} eski poytaxt, {k} son. {r:ga} qo'shimchani to'g'ri qo'shadi. Bosh harfli kalit ({Who}) bosh harf bilan yoziladi.
 */

export const NAMES: Record<Sex, string[]> = {
  m: ['Sanjar', 'Arslon', 'Bahrom', 'Farrux', 'Qobus', 'Mardon', 'Siyovush', 'Rustam', "To'g'rul", 'Alptegin', 'Botir', 'Davron', 'Humoyun', 'Zafar', 'Iskandar', 'Shohmurod', 'Eltuz', "O'tkir", 'Savlat', 'Jahongir', 'Anvar', 'Bobur', 'Kamol', 'Nodir', 'Sardor', 'Temur', 'Ulmas', 'Xisrav', 'Yodgor', 'Asad', 'Doniyor', 'Eldor', 'Faridun', "G'iyos", 'Hamdam', 'Jasur', 'Luqmon', 'Mansur', 'Parviz', 'Saidkarim'],
  f: ['Zulfiya', 'Gulbahor', 'Nigora', 'Sarvinoz', 'Oyxon', 'Turkon', 'Shirin', "Qutlug'oy", 'Robiya', 'Saodat', 'Zebo', 'Barno', 'Oyqiz', 'Xonzoda', 'Humo', 'Dilorom', 'Ruxshona', 'Marjona'],
};
export const NICKS: Record<Temper, string[]> = {
  fierce: ["Bo'ron", 'Temirqo\'l', 'Yalangtosh', "Bo'ri", 'Olov', 'Qoraqilich', 'Sherdil', 'Chaqmoq'],
  proud: ['Burgut', 'Oltinkamar', 'Baland', 'Tojdor', 'Yulduz', 'Yetti otaxon', 'Marmar'],
  sly: ['Tulki', 'Soya', 'Ming yuz', 'Ipakqo\'l', 'Tungi', 'Oq ilon', 'Shaxmatchi'],
  calm: ['Sokin', 'Tosh', 'Chuqur daryo', 'Kamgap', 'Qish', "Og'ir", 'Uzoq yo\'l'],
  kind: ['Saxiy', "Bog'bon", 'Ochiq eshik', 'Oqko\'ngil', 'Mehmondo\'st', 'Issiq non', 'Bahor'],
  wise: ['Kitobxon', 'Dono', 'Yulduzshunos', 'Oqsoqol', 'Mezon', 'Chiroq', 'Hisobdon'],
};
export const TEMPER_NAME: Record<Temper, string> = { fierce: 'Jahldor', proud: "Mag'rur", sly: 'Ayyor', calm: 'Vazmin', kind: "Ko'ngilchan", wise: 'Dono' };

/** Tojning besh toshi */
export const GEMS: [string, string][] = [['yoqut', '#c8323c'], ['zumrad', '#2f9e58'], ['feruza', '#2fa9b5'], ["la'l", '#c2559a'], ['kahrabo', '#d99a2b'], ['olmos', '#d8e4ee'], ['lojuvard', '#3658b8'], ['marvarid', '#e8dcc6']];

export interface Fall { night: string; four: string; crime: string }
/** Otangiz saltanati qanday quladi: har o'yinda biri tanlanadi */
export const FALLS: Fall[] = [
  { night: "Bir kecha dushman {seat} devoriga yetib keldi. Darvoza buzilmadi: uni ichkaridan ochib berishdi.", four: "Darvoza kaliti to'rt kishida edi", crime: 'darvozani dushmanga ochgan' },
  { night: "Katta ziyofatda otangiz kosani ko'tardi va joyiga qaytib o'tirmadi. Kosada zahar bor edi.", four: "O'sha dasturxonda uning yonida to'rt kishi o'tirgan edi", crime: 'kosaga zahar solgan' },
  { night: "Yarim tunda {seat} saroyi to'rt tomondan birdan yondi. Otangiz ichkarida qoldi.", four: "O'sha kecha saroyga to'rt kishi kirgan edi", crime: "saroyga o't qo'ydirgan" },
  { night: "Otangiz ovga chiqdi va qaytmadi. Yo'lida uni pistirma kutib turgan edi.", four: "Qaysi yo'ldan ketishini faqat to'rt kishi bilardi", crime: "ov yo'lini dushmanga aytgan" },
  { night: "Otangiz sulh maktubiga ishonib, qurolsiz yo'lga chiqdi. Maktub soxta ekan.", four: "Maktub to'rt kishining qo'lidan o'tgan edi", crime: 'soxta maktubni yozgan' },
];

export const INTRO = {
  open: "Otangiz sulton {old} o'ttiz yil {seat} taxtida o'tirdi.",
  break: "Ertasiga saltanat bo'linib ketdi, toj esa besh bo'lakka sindi.",
  four: "{four}. Har biri tojning bir bo'lagini olib ketdi. Biri xoin.",
  you: "Sizda beshinchi bo'lak, {me} degan kichik beklik va otangizning nomi qoldi.",
  goal: "Eski qonun: quruqlikning 60% ini birlashtirgan odam yangi sulton bo'ladi.",
};
export const END_OF_ERA = "Otangiz saltanati shu bilan tugadi, sizning hikoyangiz esa boshlandi.";

export interface Role {
  /** "amakingiz" */
  label: string;
  sex: Sex | null;
  age: Age;
  /** Birinchi maktubi: aybdor ham, begunoh ham shunday yozadi */
  hello: string;
  /** Begunohligining isboti */
  alibi: string;
  /** Aybdor bo'lsa, sababi */
  why: string;
  /** Begunoh bo'lib yengilganda aytadigan gapi */
  fallen: string;
  attacks: string;
  attacked: string;
  kneels: string;
}
export type RoleLine = 'hello' | 'why' | 'fallen' | 'attacks' | 'attacked' | 'kneels';
export const ROLES: Record<RoleId, Role> = {
  amaki: {
    label: 'amakingiz', sex: 'm', age: 'old',
    hello: "Jiyan, tirik ekansan. Otang bilan bir onadan tug'ilganmiz, lekin taxt bitta edi. Yo'limga chiqmasang, senga tegmayman.",
    alibi: "Amakingiz {r} o'sha kuni yarador yotgan, o'rnidan ham turolmagan. Uch tabib guvoh.",
    why: "Taxt menga tegishli edi. Otang uni yigirma yil oldin mendan tortib olgan. Men faqat o'zimnikini qaytardim.",
    fallen: "Jiyan, otangni men sotmadim. O'sha kuni faqat o'z boshimni o'yladim. Aybim shu, xolos.",
    attacks: "Jiyan, oilada bitta toj yetadi. Uni men kiyaman.",
    attacked: "Otangning qoniga qo'l ko'taryapsanmi? Mayli, o'zing boshlading.",
    kneels: "Qarib qoldim, jiyan. Bo'lakni ol. Otangga juda o'xshar ekansan.",
  },
  aka: {
    label: 'akangiz', sex: 'm', age: 'adult',
    hello: "Jigarim, omon ekansan. Birinchi bo'lib tug'ilgan men edim, merosni ham men so'rayman. Avval oyoqqa turib ol, keyin gaplashamiz.",
    alibi: "O'sha kuni akangiz {r} sizni yelkasida olib chiqib ketgan. Sizni qutqargan odam aynan u.",
    why: "Otam meni emas, seni tanlagan ekan. Vasiyatni o'z ko'zim bilan o'qidim. O'sha kundan otam yo'q edi men uchun.",
    fallen: "Jigarim, men taxt uchun emas, qo'rqqanim uchun jang qildim. Hammadan qo'rqib charchadim.",
    attacks: "Kechir, jigarim. Ikki aka-uka bitta taxtga sig'maymiz.",
    attacked: "Yoshligingda senga qilich ushlashni men o'rgatganman. Ko'ramiz, esingda qolganmi.",
    kneels: "Yutding. Otam to'g'ri tanlagan ekan. Bo'lakni o'zim olib kelaman.",
  },
  opa: {
    label: 'opangiz', sex: 'f', age: 'adult',
    hello: "Jigarim, seni o'ldi deyishgandi, ishonmagandim. Endi men ham taxtdaman, buni unutma. Qo'shni bo'lsak, yaxshi qo'shni bo'laylik.",
    alibi: "Opangiz {r} o'sha kuni bolalarni yerto'laga yashirgan. O'n ikki bola tirik, hammasi guvoh.",
    why: "Otam meni dushmaniga kelin qilib bermoqchi edi. Hech kim rozimisan deb so'ramadi. Men ham hech kimdan so'ramadim.",
    fallen: "Bo'lakni senga saqlab kelgandim. Faqat uni o'zing kelib olishing kerak edi. Kelding.",
    attacks: "Seni yaxshi ko'raman. Lekin elim ham bor, u non so'rayapti. Yeringni olaman.",
    attacked: "Opangga askar yubordingmi? Otam buni ko'rmagani yaxshi bo'ldi.",
    kneels: "Bas, urushdan charchadim. Yoningda turganim yaxshiroq ekan.",
  },
  vazir: {
    label: 'otangizning vaziri', sex: 'm', age: 'old',
    hello: "Tirikligingizdan xursandman. O'ttiz yil otangizning muhrini men bosganman, davlat ishini sizdan yaxshi bilaman. Maslahat kerak bo'lsa, yozing.",
    alibi: "Vazir {r} tongacha davlat muhri yonidan jilmagan. Soqchilar buni qasam ichib aytdi.",
    why: "Davlatni o'ttiz yil men boshqardim, toj esa uning boshida turdi. Bir kun kelib shu adolatsizlik tugashi kerak edi.",
    fallen: "Muhrni sizga topshiraman. Men faqat davlat qulamasin degandim. Eplolmadim.",
    attacks: "Hisobladim: siz hozir zaifsiz. Bu adovat emas, oddiy hisob.",
    attacked: "Menga qarshi urush xatosini men sizga oldindan aytgan bo'lardim. So'ramadingiz.",
    kneels: "Kuchlar nisbati aniq. Men sizga xizmat qilaman, otangizga qilganimdek.",
  },
  lashkarboshi: {
    label: "otangizning lashkarboshisi", sex: 'm', age: 'adult',
    hello: "Otangiz bilan o'n yetti jangda yonma-yon turganman. Siz hali birorta ham ko'rmagansiz. Avval askarga aylaning, keyin hukmdorga.",
    alibi: "Lashkarboshi {r} o'sha kuni chegarada edi va faqat tongda yetib kelgan. Butun lashkar guvoh.",
    why: "O'n yetti jangni men yutdim, qo'shiqlarda esa uning nomi kuylandi. Askar ham odam, unga ham alam qiladi.",
    fallen: "Otangizni asray olmaganim uchun har kecha uyg'onaman. Qilichimni oling, u sizniki.",
    attacks: "Meni kechiring yoki kechirmang. Askar to'xtab tursa, zanglaydi.",
    attacked: "Mana endi otangizning farzandiga o'xshadingiz. Kelavering.",
    kneels: "Otangizga qasam ichgandim. Endi qasamim sizniki.",
  },
  ustoz: {
    label: 'ustozingiz', sex: 'm', age: 'old',
    hello: "Shogirdim, savodingiz esingizdami? Birinchi darsimiz shunday edi: ko'p ko'ring, kam gapiring. Atrofingizda hamma gapiryapti, siz kuzating.",
    alibi: "Ustozingiz {r} o'sha tun kutubxonada kitob ko'chirgan. Shogirdlari yonida bo'lgan.",
    why: "Otangizga adolatni o'rgatdim, u urushni tanladi. O'z shogirdimni to'xtatishim kerak edi. Endi siz ham o'sha yo'ldasiz.",
    fallen: "Shogird ustozidan o'tibdi. Bundan ortiq baxt bormi? Faqat shafqatni unutmang.",
    attacks: "Bu oxirgi darsingiz: hech kimga to'liq ishonmang. Menga ham.",
    attacked: "Kitobni yopib, qilichni oldingizmi? Mayli, imtihon boshlandi.",
    kneels: "Men sizga harf o'rgatganman, siz menga mag'lubiyatni o'rgatdingiz. Tengmiz.",
  },
  tabib: {
    label: 'saroy tabibasi', sex: 'f', age: 'old',
    hello: "Sizni tug'ilganingizda qo'lga olgan odam menman. Endi mening ham o'z elim bor. Kasal bo'lmang, urush esa eng yomon kasallik.",
    alibi: "Tabiba {r} o'sha tun shahar chetida bemor yonida bo'lgan. Bola tug'ilgan, onasi guvoh.",
    why: "U yolg'iz o'g'limni urushga yubordi va nomini ham eslab qolmadi. Men esa har kuni uning tomirini ushlardim.",
    fallen: "Bu qo'llar mingta odamni davoladi. Otangizga esa ulgurmadim. O'zimni kechirolmayman.",
    attacks: "Ba'zi yarani kesmasa bo'lmaydi. Kechiring, bu safar yara sizsiz.",
    attacked: "Dori so'rab kelasiz degandim. Askar bilan keldingiz.",
    kneels: "Odamlarim o'lmasin, menga shu yetadi. Sizga bo'ysunaman.",
  },
  xazinachi: {
    label: 'saroy xazinachisi', sex: 'm', age: 'adult',
    hello: "Otangizning har bir tangasini bilardim. Sizda hozir juda kam ekan. Savdo qiling, urush qimmat turadi.",
    alibi: "Xazinachi {r} o'sha kuni xazina eshigi oldida bog'langan holda topilgan. Qo'lida izi hali ham bor.",
    why: "Xazina bo'sh edi. Ertasiga buni hamma bilardi va mening boshim ketardi. Bir kun oldin harakat qildim, xolos.",
    fallen: "Hammasini yozib qo'yganman, bitta tanga ham kam emas. Hisobim ochiq, vijdonim ham.",
    attacks: "Yeringizning narxini hisobladim. Sotib olishdan ko'ra tortib olish arzonroq.",
    attacked: "Bu urush sizga qanchaga tushishini bilasizmi? Men bilaman.",
    kneels: "Kelishdik. O'lponni o'z vaqtida to'layman, bunga ishonsangiz bo'ladi.",
  },
  ogay: {
    label: "o'gay onangiz", sex: 'f', age: 'adult',
    hello: "Meni hech qachon ona demagansan, mayli. Lekin otangni ikkalamiz yo'qotdik. Mening ham farzandlarim bor, ularni himoya qilaman.",
    alibi: "O'gay onangiz {r} otangizga ogohlantirish xati yozgan ekan. Xat unga yetib bormagan.",
    why: "O'z farzandimni taxtda ko'rmoqchi edim. Seni esa hamma yaxshi ko'rardi. Ona nimalar qilmaydi.",
    fallen: "Yomon ko'rishga haqqing bor. Lekin otangni men ham sevganman. Hech kim bunga ishonmadi.",
    attacks: "Farzandlarimga yer kerak. Ona sifatida boshqa yo'lim yo'q.",
    attacked: "Bir dasturxondan non yegan edik. Buni ham unutibsan.",
    kneels: "Farzandlarimga tegma, menga boshqa narsa kerak emas. Senga bo'ysunaman.",
  },
  dost: {
    label: "bolalik do'stingiz", sex: null, age: 'young',
    hello: "Sen tirikmisan! Esingdami, saroy bog'ida yog'och qilich bilan o'ynardik? Endi ikkalamizda ham haqiqiysi bor. G'alati.",
    alibi: "Do'stingiz {r} o'sha kuni ko'chama-ko'cha sizni qidirib yurgan. Uni yuzlab odam ko'rgan.",
    why: "Menga bitta shahar va'da qilishdi. Yosh edim, ishondim. Seni ham o'ldirishadi deb aytishmagandi.",
    fallen: "Bu safar ham sen yutding. Yog'och qilich bilan ham doim sen yutarding.",
    attacks: "Do'st edik, bilaman. Lekin taxtda o'tirgan odamning do'sti bo'lmas ekan.",
    attacked: "Sendan kutmagandim. Rostdan kutmagandim.",
    kneels: "Senga bo'ysunish menga og'ir emas. Bog'dagi o'yinda ham sen podshoh bo'larding.",
  },
};

/** Yumshoq fe'lli qarindosh va do'st "siz" deb gapiradi. Shunda gaplari fe'liga mos keladi. */
export const SOFT: Partial<Record<RoleId, Record<RoleLine, string>>> = {
  amaki: {
    hello: "Jiyan, tirik ekansiz, xursandman. Otangiz bilan bir onadan tug'ilganmiz. Men sizga tegmayman, siz ham menga tegmang.",
    why: "Taxt menga tegishli edi. Otangiz uni yigirma yil oldin mendan olgan. Yigirma yil jim yurdim, oxiri chidolmadim.",
    fallen: "Jiyan, otangizni men sotmadim. O'sha kuni faqat o'z boshimni o'yladim. Aybim shu, xolos.",
    attacks: "Kechiring, jiyan. Oilada bitta toj yetadi, uni men kiyishim kerak.",
    attacked: "Otangizning qoniga qo'l ko'taryapsizmi? Mayli, o'zingiz boshladingiz.",
    kneels: "Qarib qoldim, jiyan. Bo'lakni oling. Otangizga juda o'xshar ekansiz.",
  },
  aka: {
    hello: "Jigarim, omon ekansiz. Meros haqida keyin gaplashamiz, avval oyoqqa turib oling. Men shoshmayapman.",
    why: "Otam meni emas, sizni tanlagan ekan. Vasiyatni o'z ko'zim bilan o'qidim. O'sha tun uxlamadim, ertasiga esa kech bo'ldi.",
    fallen: "Jigarim, men taxt uchun emas, qo'rqqanim uchun jang qildim. Hammadan qo'rqib charchadim.",
    attacks: "Kechiring, jigarim. Bitta taxtga ikkalamiz sig'maymiz.",
    attacked: "Yoshligingizda qilich ushlashni sizga men o'rgatganman. Ko'ramiz, esingizda qolganmi.",
    kneels: "Yutdingiz. Otam to'g'ri tanlagan ekan. Bo'lakni o'zim olib kelaman.",
  },
  opa: {
    hello: "Jigarim, sizni o'ldi deyishgandi, ishonmagandim. Har kuni yo'lingizga qaradim. Endi qo'shnimiz, yaxshi qo'shni bo'laylik.",
    why: "Otam meni dushmaniga kelin qilib bermoqchi edi. Hech kim rozimisan deb so'ramadi. Men ham hech kimdan so'ramadim.",
    fallen: "Bo'lakni sizga saqlab kelgandim. Faqat uni o'zingiz kelib olishingiz kerak edi. Keldingiz.",
    attacks: "Sizni yaxshi ko'raman. Lekin elim ham bor, u non so'rayapti. Kechiring.",
    attacked: "Opangizga askar yubordingizmi? Otam buni ko'rmagani yaxshi bo'ldi.",
    kneels: "Bas, urushdan charchadim. Yoningizda turganim yaxshiroq ekan.",
  },
  ogay: {
    hello: "Meni hech qachon ona demagansiz, mayli. Lekin otangizni ikkalamiz yo'qotdik. Dasturxonimda sizga ham joy bor.",
    why: "O'z farzandimni taxtda ko'rmoqchi edim. Sizni esa hamma yaxshi ko'rardi. Ona nimalar qilmaydi.",
    fallen: "Yomon ko'rishga haqqingiz bor. Lekin otangizni men ham sevganman. Hech kim bunga ishonmadi.",
    attacks: "Farzandlarimga yer kerak. Ona sifatida boshqa yo'lim yo'q. Kechiring.",
    attacked: "Bir dasturxondan non yegan edik. Buni ham unutibsiz.",
    kneels: "Farzandlarimga tegmang, menga boshqa narsa kerak emas. Sizga bo'ysunaman.",
  },
  dost: {
    hello: "Siz tirikmisiz! Esingizdami, saroy bog'ida yog'och qilich bilan o'ynardik? Endi sizlashib gaplashamiz, taxt shuni talab qiladi.",
    why: "Menga bitta shahar va'da qilishdi. Yosh edim, ishondim. Sizni ham o'ldirishadi deb aytishmagandi.",
    fallen: "Bu safar ham siz yutdingiz. Yog'och qilich bilan ham doim siz yutardingiz.",
    attacks: "Do'st edik, bilaman. Lekin taxtda o'tirgan odamning do'sti bo'lmas ekan.",
    attacked: "Sizdan kutmagandim. Rostdan kutmagandim.",
    kneels: "Sizga bo'ysunish menga og'ir emas. Bog'dagi o'yinda ham siz podshoh bo'lardingiz.",
  },
};
/** Hukmdorning o'z hikoyasiga oid gapi: matn kaliti */
export const roleLine = (r: Ruler, k: RoleLine): string => `${!rude(r.temper) && SOFT[r.role!] ? 'SOFT' : 'ROLES'}.${r.role}.${k}`;

/** Guvohlik: kimni ayblaydi yoki oqlaydi. {x} = ism */
export const BLAME = [
  "Bilib qo'y: men {x:dan} shubhalanaman.",
  "O'sha kuni {x} hammadan oldin g'oyib bo'ldi. O'zing xulosa qil.",
  "{x:ning} ko'zlariga qaragin. Begunoh odam bunday qaramaydi.",
];
export const BLAME_S = [
  "Bilib qo'ying: men {x:dan} shubhalanaman.",
  "O'sha kuni {x} hammadan oldin g'oyib bo'ldi. Xulosa sizdan.",
  "{x:ning} ko'zlariga qarang. Begunoh odam bunday qaramaydi.",
];
export const VOUCH = ["{x} esa begunoh, bunga men kafil.", "{x:dan} shubhalanish kerak emas, uni o'z ko'zim bilan ko'rganman."];

/** Dalil qayerdan chiqdi */
export const SOURCE = {
  tier: "Xonlik bo'lganingizni eshitib, saroyning eski soqchisi sizni topib keldi.",
  city: "Olingan shahar arxividan otangiz davridagi xat chiqdi.",
  shard: "Toj bo'lagi o'ralgan matoning ichida xat bor ekan.",
  realm: "Bozordagi kitobfurushdan otangizning kundaligi topildi.",
  old: "Qari karvonboshi o'sha kuni ko'rganlarini nihoyat aytib berdi.",
} as const;

export const REVEAL = {
  clue: "Uch guvoh oqlandi, bitta nom qoldi: {who}. Otangizni sotib, {crime} odam shu.",
  title: 'Xoinning nomi',
  letter: 'Undan qolgan maktub',
  guess: "Siz haq chiqdingiz. {Who} yuzlashtirilganda rangi o'chdi. Otangizni sotib, {crime} odam shu.",
  confess: "{Who} oxirida tan oldi: {crime} odam u ekan.",
  dead: "Dalillar bitta nomni ko'rsatdi: {who}. {Crime} odam shu edi. U allaqachon qulagan, jazosini sizdan oldin olgan.",
};
export const WRONG = {
  sen: "Meni ayblayapsanmi? Bu gapingni unutmayman.",
  siz: "Meni aybladingiz. Adashdingiz, lekin so'z qaytib kelmaydi.",
  foot: "Ayblov noto'g'ri chiqdi. Endi faqat dalillarga tayanamiz.",
};
/** Guvohlik kartasi ostidagi izoh */
export const WORD = { blame: '{Who}ni ayblayapti', vouch: '{Who}ni oqlayapti', pure: '{Who} xoin emas' };

/** Boblar: [nomi, boshlanish so'zi] */
export const CHAPTERS: [string, string][] = [
  ['', ''],
  ['Kichik beklik', "Hozircha sizni hech kim hisobga olmaydi. Bu yaxshi: bemalol o'sing."],
  ["To'rt guvoh", "Endi sizni xonlik deb atashyapti. Tojning birinchi bo'lagini olish vaqti keldi."],
  ['Xoinning nomi', "Bo'lak qo'lingizda. Lekin otangizni kim sotganini hali bilmaymiz."],
  ['Hisob-kitob', "Xoinning nomi ma'lum. Qasosmi yoki kechirimmi, buni siz hal qilasiz."],
  ['Butun toj', "Eski hisob yopildi. Endi tojning qolgan bo'laklarini yig'ing."],
  ['Yangi saltanat', "Toj butun, faqat unga yarasha saltanat kerak. Qonun esingizda: quruqlikning 60% i."],
];
export const CHAPTER2_SMALL = "Yurtingiz hali kichik, lekin to'rt guvohning hammasi gapirib bo'ldi. Endi tojning birinchi bo'lagini olish vaqti keldi.";
export const GOAL1_SLOW = "Yeringizni 2% ga yetkazing yoki to'rt guvohning so'zini kuting";
export const CHAPTER = '{k}-bob. {title}';
export const GOALS = {
  1: 'Yeringizni 2% ga yetkazing',
  2: "{n} davlatini yenging yoki bo'ysundiring",
  3: "Shahar yoki toj bo'lagini oling: dalil topiladi",
  4: "{n} davlatini yenging yoki bo'ysundiring",
  5: "Qolgan bo'laklar: {list}",
  6: 'Quruqlikning 60% ini birlashtiring',
};

export const CHOICES: Record<ChoiceId, { picks: string[]; def: number }> = {
  judge: { picks: ['Kechirish', 'Surgun qilish'], def: 1 },
  avenge: { picks: ['Kechirish', 'Zindonga tashlash', 'Qasos olish'], def: 1 },
  child: { picks: ["Saroyda o'stirish", 'Qarindoshlariga berish'], def: 1 },
  name: { picks: ['Adolatli', 'Qudratli', 'Dono'], def: 0 },
  deal: { picks: ["Bo'lakni olib, jim turish", 'Rad etish'], def: 1 },
};
export const JUDGE = "{Who} taxtingiz oldida turibdi: “{say}”";
export const AVENGE = "{Who} zanjirda. Otangizni sotgan odam endi sizning hukmingizni kutyapti: “{say}”";
export const TRAITOR_FALLEN = "Pushaymon emasman. Faqat charchadim.";
export const CHILD = "{n} qo'rg'oni yiqildi. Vayronada bekning yetim bolasi topildi, qo'lida singan qilich. Uni nima qilamiz?";
export const NAME = "Solnomaning yangi varag'ini ochdim. Kelajakda sizni qanday eslashsin?";
export const DEAL = { sen: "Sirimni el oldida boshqa aytma, evaziga tojdagi bo'lagimni olasan. Urushsiz, qonsiz. O'yla.", siz: "Sirimni el oldida boshqa aytmang, evaziga tojdagi bo'lagimni olasiz. Urushsiz, qonsiz. O'ylab ko'ring." };

/** Qaror natijasi: solnomaga yoziladi */
export const RESULT = {
  judge: ["{Who} kechirildi va saroyingizda maslahatchi bo'lib qoldi.", '{Who} surgun qilindi. Ketarkan, orqasiga qaramadi.'],
  avenge: ['Xoin kechirildi. Saroyda uzoq jimlik cho\'kdi.', 'Xoin zindonga tashlandi. Kalitni daryoga otishdi.', 'Otangizning qasosi olindi.'],
  child: ["Bekning yetim bolasi saroyingizda o'sadigan bo'ldi.", 'Bekning yetim bolasi qarindoshlariga topshirildi.'],
  name: ['Solnomachi sizni “Adolatli” deb yozdi.', 'Solnomachi sizni “Qudratli” deb yozdi.', 'Solnomachi sizni “Dono” deb yozdi.'],
  deal: ["Siz xoin bilan kelishdingiz: bo'lak sizda, sir ham sizda.", 'Siz xoinning taklifini rad etdingiz.'],
};
export const FATE = {
  judge: ['kechirilgan', 'surgunda'],
  avenge: ['kechirilgan', 'zindonda', 'qasos olindi'],
  gone: 'davlati qulagan', vassal: "sizga bo'ysungan",
};

/** Bola voyaga yetadi: [o'stirilgan, topshirilgan] */
export const GROWN: string[][] = [
  ["Bekning bolasini eslaysizmi? Bugun u singan qilichini eritib, sizga uzuk yasab berdi.", "Saroyda o'sgan bekning bolasi birinchi she'rini yozdi. She'r siz haqingizda, biroz qo'rqinchli ham."],
  ["Bekning bolasi uzoq tog'da voyaga yetibdi. Sizga non va tuz yubordi: “Tirik qoldirganingiz uchun”.", "Bekning bolasi tog'da qo'shiq to'qibdi: “Qal'am yiqildi, lekin meni qo'yib yuborishdi”. Uni hamma kuylayapti."],
];

/** Boshqa hukmdorlar qaroringizni eshitadi */
export const RUMOR: Record<string, string> = {
  pardon: "Mag'lub raqibni kechirganingizni eshitdim. Sizga yengilish unchalik qo'rqinchli emas ekan.",
  avenge: "Qasos olganingizni eshitdim. Bugundan elchilarim siz bilan pastroq ovozda gaplashadi.",
  forgive: "Otangizni sotgan odamni kechiribsiz. Bu buyuklikmi yoki zaiflikmi, bilolmadim.",
  deal: "Odamlar xoin bilan kelishgan deb yurishibdi. Men ishonmadim. To'g'rimi?",
};

export type LineKey = 'hello' | 'plot' | 'war' | 'warned' | 'peace' | 'noPeace' | 'pact' | 'noPact' | 'lostTown' | 'tookTown' | 'kneel' | 'lord' | 'rebel' | 'noKneel' | 'dead' | 'askPeace' | 'askPact' | 'askSubmit' | 'askDemand' | 'warm' | 'cold' | 'idle';
/**
 * Fe'lga qarab gaplar. war: u sizga urush ochdi, warned: siz unga urush ochdingiz, lostTown: siz uning shahrini oldingiz, tookTown: u sizning shahringizni oldi,
 * kneel: u sizga bo'ysundi, lord: siz unga bo'ysundingiz, noKneel: bo'ysunish talabini rad etdi, warm/cold/idle: tinch paytdagi gap.
 */
export const LINES: Record<Temper, Record<LineKey, string[]>> = {
  fierce: {
    hello: ["Chegaramga yaqin kelding. Qilichim qinida zerikib yotibdi, bilib qo'y.", "{me} degani senmisan? Kichkina ekansan."],
    plot: ["Otlarim egarlangan. Ko'p kutmaysan!", 'Bugun uxlama. Kelyapman!'],
    war: ['Gap tugadi. Endi qilich gapiradi!', 'Yeringni ham, nomingni ham olaman!'],
    warned: ['Nihoyat! Shuni kutgandim.', "Meni uyg'otding. Endi o'zingdan ko'r."],
    peace: ["Yaxshi jang qilding. Qilichimni qinga soldim.", "Mayli, bugun yetar. Ertaga ko'ramiz."],
    noPeace: ['Sulh? Endi qizidim-ku!', "Yo'q. Bu urush sening devoring ostida tugaydi."],
    pact: ["So'z berdim. So'zim qilichimdan o'tkir."],
    noPact: ["Qog'ozga ishonmayman. Kuchga ishonaman."],
    lostTown: ["{city} uchun qon bilan to'laysan!", "{city:ni} qaytarib olaman. Eslab qol!"],
    tookTown: ["{city} endi meniki. Keyingisi qaysi bo'lsin?"],
    kneel: ['Kuchliga bosh egish uyat emas. Sen kuchlisan.'],
    lord: ["To'g'ri qilding. Endi men bilan birga jangga borasan."],
    rebel: ['Zanjirni uzdim! Endi teng gaplashamiz.'],
    noKneel: ["Menga bosh eg deyapsanmi? Kelib, o'zing egib ko'r!"],
    dead: ["Tik turib yiqildim. Shunisi yetadi."],
    askPeace: ["Yetar. Ikkalamizda ham yara ko'p."],
    askPact: ["Orqamni qo'riqla, men ham senikini qo'riqlayman."],
    askSubmit: ['Qilichimni senga beraman. Boshqa hech kimga bermasdim.'],
    askDemand: ["Tiz cho'k, tirik qolasan."],
    warm: ["Senga tegmayman. Sen bilan yonma-yon jang qilish zerikarli bo'lmasdi."],
    cold: ['Yaram bitdi, lekin esimda.', "Ko'zimga ko'rinma, deb maslahat beraman."],
    idle: ['Askarlarim zerikdi. Yaqinda ularga ish topaman.', "Bugun ayiq ovladim. U senga o'xshab qaysar ekan."],
  },
  proud: {
    hello: ["Senga birinchi bo'lib yozganim uchun rahmat aytishing mumkin.", "Ajdodlarim yetti yuz yil hukmronlik qilgan. Sening {me} necha kunlik?"],
    plot: ["Yeringda bayrog'im yaxshiroq ko'rinadi. Tez orada ko'rasan.", 'Qo\'shinim yo\'lga tayyor. Mehmon kutgin.'],
    war: ["Senga urush e'lon qilish ham sen uchun sharaf.", 'Kichkina bir davlat xaritamni buzib turibdi. Tuzataman.'],
    warned: ['Menga? Sen? Qiziq.', 'Bu jasoratmi yoki aqlsizlikmi, tarix aytadi.'],
    peace: ["Rahm qildim, deb yozdirib qo'yaman.", "Sulhga imzo qo'ydim. Imzom chiroyli, asrab qo'y."],
    noPeace: ["Men urushni o'zim xohlagan kuni tugataman.", "Sulh so'rashni ham bilmaysan. Qaytadan urinib ko'r."],
    pact: ["Mening so'zim oltindan qimmat. Seniki ham shunday bo'lsin."],
    noPact: ['Men faqat tenglar bilan shartnoma tuzaman.'],
    lostTown: ['{city:ni} oldingmi? U yerdagi haykalimga tegma.', "{city} meniki edi va yana meniki bo'ladi."],
    tookTown: ["{city} ahli meni gullar bilan kutib oldi. Deyarli."],
    kneel: ["Bosh egdim. Lekin tojim boshimda qoladi, kelishdikmi?"],
    lord: ['Nihoyat, dunyo joy-joyiga tushdi.'],
    rebel: ['Men birovning soyasida yashash uchun tug\'ilmaganman.'],
    noKneel: ["Bunday maktubni boshqa yozma. Uni kulib-kulib o'qidik."],
    dead: ["Tarixga mening ismimni to'g'ri yozdir. Iltimos."],
    askPeace: ["Bu urush menga yarashmayapti. To'xtataylik."],
    askPact: ["Senga tegmaslikka va'da beraman. Bu katta sovg'a."],
    askSubmit: ["Dunyoda mendan yuqori bitta odam bo'lsa, u sen bo'l."],
    askDemand: ["Menga bo'ysunish sharafdir. O'ylab o'tirma."],
    warm: ["Tan olaman: yomon hukmdor emassan. Buni hech kimga aytma."],
    cold: ["Elchilaring eshigimda kutib o'tiribdi. Kutaversin.", 'Haqoratingni unutmadim. Men hech narsani unutmayman.'],
    idle: ['Yangi saroy qurdiryapman. Senikidan uch baravar katta.', "Rassom suratimni chizdi. Bir nusxasini senga ham yuborsammi?"],
  },
  sly: {
    hello: ["Salom, qo'shni. Men do'stman. Hamma shunday deydi, lekin men haqiqatan ham shunday deyman.", "Siz haqingizda ko'p narsa bilaman. Siz men haqimda bilmaysiz. Shunday qolsin."],
    plot: ["Chegarangizdagi askarlarmi? Shunchaki sayr qilishyapti.", 'Tashvishlanmang. Yo\'q, aslida tashvishlaning.'],
    war: ["Shaxsiy narsa emas. Shunchaki siz juda qulay joydasiz.", "Kecha do'st edik, bugun dushmanmiz. Ertaga yana ko'ramiz."],
    warned: ["Buni kutgandim. Ochig'i, sanasini ham bilardim.", "Yomon tanlov. Lekin men uchun foydali."],
    peace: ["Sulh! Men doim tinchlik tarafdori edim, guvohlarim bor.", "Kelishdik. Shartlarni o'qidingizmi? Ha, hazil."],
    noPeace: ['Hozirmi? Endi yuta boshlaganimda-ya?', "O'ylab ko'raman. O'yladim: yo'q."],
    pact: ["Imzoladim. Barmoqlarim ham chalishgan emas, qarang."],
    noPact: ["Shartnoma meni bezovta qiladi. Keyinroq so'rang."],
    lostTown: ["{city} ombori bo'sh edi, bilib qo'ying. Oxirgi qopni kecha olib chiqdik.", "{city:ni} oldingizmi? Aynan shuni xohlagandim. Deyarli."],
    tookTown: ["{city} darvozasi ochiq ekan, kirdik. Qulflab yurish kerak."],
    kneel: ["Yutqazgan tomonda qolish odatim emas. Endi biz sizlarmiz."],
    lord: ["Yaxshi tanlov. Kichik harflarni keyin tushuntiraman."],
    rebel: ["Shartnomadagi kichik harflarni o'qimabsiz. Men ozodman."],
    noKneel: ["Qiziq taklif. Yo'q, lekin qiziq."],
    dead: ["Buni ham rejalashtirgandim... Yo'q, buni rejalashtirmagandim."],
    askPeace: ["Urush ikkalamizga qimmatga tushyapti. Ayniqsa, menga."],
    askPact: ["Bir-birimizga tegmasak, boshqalarga vaqt qoladi. Tushundingizmi?"],
    askSubmit: ["Siz kuchli, men foydali. Yaxshi juftlik."],
    askDemand: ["Menga bo'ysunsangiz, hamma siz bilan hisoblashadi. Deyarli hamma."],
    warm: ["Sizga maslahat: orqangizga ham qarab turing. Menga emas, boshqalarga."],
    cold: ["Ishonchni bir marta yo'qotishadi. Siz ikki marta uddaladingiz.", 'Kulib turibman. Bu yaxshi belgi emas.'],
    idle: ['Bozorda siz haqingizda mish-mish bor. Uni men tarqatmadim. Hammasini emas.', "Shaxmatda yurishingiz qachon? Uch oydan beri kutyapman."],
  },
  calm: {
    hello: ['Salom. Tinch qo\'shni bo\'lamiz, umid qilaman.', "Yeringiz kengayibdi. Ko'rib turibman."],
    plot: ["Askarlarim chegarada. Sababini bilasiz.", 'Qaror qabul qilindi. Tayyorlaning.'],
    war: ['Urush. Boshqa yo\'l qolmadi.', "Uzoq o'yladim. Javob baribir urush chiqdi."],
    warned: ['Tushunarli.', "Shoshildingiz. Qishgacha gaplashsak bo'lardi."],
    peace: ['Tinchlik. Yaxshi.', "To'xtaganimiz to'g'ri bo'ldi."],
    noPeace: ['Hozir emas.', "Yo'q. Hali ish tugamadi."],
    pact: ["Kelishdik. Men so'zimda turaman."],
    noPact: ["Bunga hozircha asos ko'rmayapman."],
    lostTown: ['{city:ni} yo\'qotdik. Yozib qo\'ydim.', '{city} sizda. Vaqtincha.'],
    tookTown: ["{city} endi bizda. Aholisiga tegmaymiz."],
    kneel: ["Bo'ysunaman. Elim omon qolsa, bas."],
    lord: ["Yaxshi. O'lponni o'z vaqtida kutaman."],
    rebel: ["Qarzim tugadi. Endi o'z yo'limga ketaman."],
    noKneel: ["Yo'q."],
    dead: ["Hammasi o'tkinchi. Bu ham."],
    askPeace: ["Yetarlicha odam yo'qotdik. To'xtaylik."],
    askPact: ["Chegaramiz tinch tursin. Boshqa shartim yo'q."],
    askSubmit: ["Elim charchadi. Himoyangiz ostiga o'tamiz."],
    askDemand: ["Bo'ysuning. Shunda hamma tirik qoladi."],
    warm: ['Siz bilan qo\'shni bo\'lish oson. Bu kamdan-kam bo\'ladi.'],
    cold: ['Sizga ishonmayman. Shunchaki aytib qo\'yay dedim.'],
    idle: ["Bu yil hosil yaxshi. Shuning o'zi yangilik.", 'Bugun qor yog\'di. Hamma jim. Menga yoqadi.'],
  },
  kind: {
    hello: ["Assalomu alaykum, qo'shni! Bir piyola choy ustida tanishsak bo'lardi.", 'Yangi qo\'shni! Sizga bir savat anor yubordim, yetib bordimi?'],
    plot: ["Kechiring, ammo maslahatchilarim meni ko'ndirishdi. Tayyor turing.", 'Buni qilishni xohlamasdim. Ogohlantirib qo\'ymoqchi edim.'],
    war: ["Uzr so'rayman. Elimga yer kerak, sizdan boshqa joy yo'q.", 'Bu urushni boshlaganim uchun kechasi uxlamayman.'],
    warned: ['Nega? Axir sizga anor yuborgandim...', "Farzandlarimizga nima deymiz endi?"],
    peace: ["Xudoga shukr! Bugun butun shahrim ko'chada.", "Tinchlik! Choy damlab qo'ydim, keling."],
    noPeace: ["Istardim, lekin odamlarim hali kechirmadi.", "Hozir emas. Yarador ko'p, alam ham ko'p."],
    pact: ["Qo'lingizni bering. Shundan yaxshisi yo'q."],
    noPact: ["Kechiring, boshqaga so'z berib qo'yganman."],
    lostTown: ["{city} ahlini xafa qilmang, iltimos. Ular yaxshi odamlar.", "{city} bog'larini sug'orib turing. O'riklar gullab turgandi."],
    tookTown: ["{city} aholisiga non tarqatdik. Xavotir olmang."],
    kneel: ['Sizga ishonaman. Elimni asrang.'],
    lord: ['Sizni ukamdek himoya qilaman.'],
    rebel: ["Sizdan xafa emasman. Faqat elim ozod yashashni xohladi."],
    noKneel: ["Yo'q, lekin ranjimang. Choyga baribir keling."],
    dead: ["Bog'imga qarab turing. Shu yetadi."],
    askPeace: ["Iltimos, to'xtaylik. Onalar kutib o'tiribdi."],
    askPact: ["Keling, bir-birimizga yomonlik qilmaymiz deb so'z beraylik."],
    askSubmit: ["Yolg'iz qolishdan qo'rqaman. Siz bilan bo'lsak, mayli."],
    askDemand: ["Biz bilan qo'shiling. Hech kimga og'ir bo'lmaydi, va'da beraman."],
    warm: ["Karvonlaringizdagi bolalar shahrimizda qo'g'irchoq teatri ko'rsatishdi. Hamma kuldi!", 'Sizga yana anor yubordim. Bu yil shirin chiqdi.'],
    cold: ["Sizni kechirishga harakat qilyapman. Qiyin bo'lyapti."],
    idle: ["Nevaram yurib ketdi! Buni kimgadir aytgim keldi.", 'Bugun bozorda sizning elingizdan kelgan ustani ko\'rdim. Qo\'li gul ekan.'],
  },
  wise: {
    hello: ["Yangi qo'shni yangi kitobga o'xshaydi: ochguncha bilmaysan.", "Otangizni tanirdim. U ham sizdek xaritaga qarab uzoq o'tirardi."],
    plot: ["Yulduzlar emas, hisob shunday chiqdi: sizga hujum qilaman.", "Askar yig'dim. Buni ko'rib turibsiz, demak hali vaqtingiz bor."],
    war: ["Tarix takrorlanadi. Bu safar siz bilan.", "Kuchli qo'shni ertangi dushman. Bugun kichik ekansiz."],
    warned: ['Birinchi yurish sizniki. Oxirgisi kimniki, ko\'ramiz.', "Urushni boshlash oson. Uni tugatadigan odam kerak."],
    peace: ["Yomon sulh yaxshi urushdan afzal. Buniki yaxshi sulh.", 'Kitob yozishga qaytaman. Siz ham dam oling.'],
    noPeace: ["Sulhning vaqti bor. U hali kelmadi.", "Savolingiz to'g'ri, lekin erta berildi."],
    pact: ["Shartnoma devordan arzon va mustahkamroq."],
    noPact: ["Ikkimizga ham kerak bo'lgan kuni tuzamiz."],
    lostTown: ['{city} kutubxonasini yoqmang. Qolganini kechiraman.', "{city:ni} oldingiz. Uni ushlab turish olishdan qiyinroq."],
    tookTown: ["{city:da} maktab ochdik. Bolalaringiz ham kelsin."],
    kneel: ["Daraxt egiladi, shuning uchun sinmaydi. Sizga bo'ysunaman."],
    lord: ["Boshqarishni emas, eshitishni o'rganing. Men eshitaman."],
    rebel: ["Har bir soya bir kuni egasidan ajraladi. Bugun o'sha kun."],
    noKneel: ["So'rash bepul. Javobi ham: yo'q."],
    dead: ["Kitoblarimni asrang. Men ularning ichidaman."],
    askPeace: ["G'olib yo'q joyda to'xtash ham g'alaba."],
    askPact: ["Ikki tomon ham qo'rqqan chegara eng tinch chegara. Keling, yozib qo'yaylik."],
    askSubmit: ["Sizning davringiz keldi. Buni ko'rgan birinchi odam bo'lay."],
    askDemand: ["Bosh egsangiz, tarixda qolasiz. Aks holda, faqat xarobada."],
    warm: ["Sizga bir kitob yubordim. 40-betiga qarang, u yerda siz haqingizda yozilgan."],
    cold: ['Sizdan xafa emasman. Faqat sizni endi yaxshi bilaman.'],
    idle: ['Bugun hisoblab chiqdim: dunyo yumaloq. Demak, hammamiz qo\'shnimiz.', "Eng xavfli savol: “Yana biroz yer olsammi?”"],
  },
};
/** Bu ikki fe'l "sen" deb gapiradi */
export const rude = (t: Temper): boolean => t === 'fierce' || t === 'proud';
/** Saroy odamlari har doim "siz" deydi, shuning uchun ularga keskin fe'l berilmaydi */
export const polite = (r: RoleId): boolean => !(r in SOFT);

export const NEWS = {
  dead: '{Who} yengildi: {n} davlatini {by} bosib oldi. Tojdagi bo\'lagi ham endi o\'sha yerda.',
  deadLog: '{n} davlati quladi, hukmdori {who} edi.',
  gone: "{Who} sirini o'zi bilan olib ketdi.",
  shard: "Tojning {gem} toshli bo'lagi endi sizda. Yig'ilgani: {k}/{all}.",
  shardLog: "Tojning {gem} toshli bo'lagi qo'lga kiritildi ({k}/{all}).",
  lost: "Tojning {gem} toshli bo'lagi qo'ldan ketdi.",
  whole: "Tojning besh bo'lagi yana birga. Zargar uni bir kechada quydi va haq olmadi.",
  rise: "Xalq sizni unutmagan ekan. Kechasi eski yurtingizda gulxanlar yoqildi, ertalab esa bozorda yana sizning bayrog'ingiz turardi.",
  leagueLog: '{crew} davlatlari sizga qarshi birlashdi.',
  betrayLog: 'Siz {who} bilan shartnomani buzdingiz.',
  riseLog: "Eski yurtda qo'zg'olon bo'ldi, davlatingiz yangidan tiklandi.",
  betrayal: 'Kecha do\'st edi, bugun chegarada askari bilan turibdi.',
  oath: "Necha yil jang qildingiz, bugun esa bir dasturxonda o'tiribsiz. Askarlar buni ko'rib yig'ladi.",
  hello: "Men {old} saroyining solnomachisi edim, endi sizniki. To'rt guvohni topdim. Eng yaqini {who}: {n} hukmdori. Hammasi “Qissa” oynasida.",
  resume: "Yurtingiz tarixini o'qib chiqdim. Otangizni kim sotgani hali ma'lum emas. To'rt guvohning ismi “Qissa” oynasida.",
};

/** Solnoma yozuvlari */
export const LOG = {
  feud: "{Who} va {foe} o'rtasida urush boshlandi.",
  warned: 'Siz {who} bilan urush boshladingiz.',
  war: '{Who} sizga urush ochdi.',
  peace: '{Who} bilan sulh tuzildi.',
  kneel: "{Who} sizga bo'ysundi.",
  lord: "Siz {who} hukmiga bo'ysundingiz.",
  bent: "{Who} {by} davlatiga bo'ysundi.",
  rebel: "{Who} sizga qarshi bosh ko'tardi.",
  innocent: 'Demak, u xoin emas.',
  wrong: 'Siz {who} haqida adashdingiz.',
  chapter: '{k}-bob boshlandi: {title}.',
  win: "Siz yangi sulton deb e'lon qilindingiz.",
  lose: 'Davlatingiz tarixda qoldi.',
};

/** Yakun. win: g'alaba, lose: mag'lubiyat */
export const END = {
  win: "{k} yildan keyin parchalangan saltanat yana bir bayroq ostida.",
  crown: "Tojning besh bo'lagi qayta quyildi. Yangi toj otangiznikidan og'irroq chiqdi.",
  crownPart: "Tojda hali {k} ta tosh yetishmaydi. El buni ko'rdi, lekin hech kim aytmadi.",
  traitor: {
    none: "Otangizni kim sotgani sirligicha qoldi. Ba'zi kechalar shu savol uyg'otib yuboradi.",
    pardon: "Otangizni sotgan {r} umrining oxirigacha uning qabrini supurdi.",
    jail: "Otangizni sotgan {r} zindonda. Derazasidan sizning bayrog'ingiz ko'rinadi.",
    avenge: "Otangizning qasosi olindi, lekin uning o'rni bo'shligicha qoldi.",
    vassal: "Otangizni sotgan {r} endi sizga bosh egib turadi.",
    gone: "Otangizni sotgan {r} qulab bo'lgan. Hukmni siz emas, taqdir chiqardi.",
    free: "Otangizni sotgan {r} hali ham o'z taxtida. Bu hikoya tugamagan.",
  },
  deal: "Xoin bilan qilgan kelishuvingizni faqat solnomachi biladi. U yozmadi.",
  child: ["Bekning yetim bolasi bugun saroyingizda birinchi maslahatchi.", "Bekning yetim bolasi tojni kiygan kuningiz bozorda qo'shiq aytdi."],
  advisor: "Kechirilgan {r} yangi saltanatning eng sodiq odami bo'ldi.",
  differ: 'Solnomachi sizni “{a}” deb yozdi. El esa “{b}” deb atadi.',
  only: 'El sizni “{b}” deb atadi.',
  lose: "{k} yillik hikoya shu yerda uzildi.",
  loseShard: "Sizdagi toj bo'lagini kimdir yashirib olib chiqib ketdi.",
  loseHope: "Solnomachi oxirgi varaqni bo'sh qoldirdi. Balki uni boshqa birov to'ldirar.",
};
export const DEED = { pardon: 'Kechirimli', avenge: 'Qasoskor', wars: 'Fotih', cities: "Me'mor", vassals: 'Tinchlikparvar', guess: 'Ziyrak', def: 'Birlashtiruvchi' };
export const SAID = ['Adolatli', 'Qudratli', 'Dono'];
export const YEARS = ['1 yil', '{k} yil'];

/** {kalit}, {Kalit} (bosh harf bilan) va {kalit:qo'shimcha} */
export function fill(text: string, v: Record<string, string | number>): string {
  return text.replace(/\{(\w+)(?::(\w+))?\}/g, (all, key: string, tail?: string) => {
    const low = key[0].toLowerCase() + key.slice(1), raw = v[key] ?? v[low];
    if (raw === undefined) return all;
    let s = String(raw);
    if (v[key] === undefined) s = s[0].toUpperCase() + s.slice(1);
    if (!tail) return s;
    if (tail === 'ga') return s + (/k$/.test(s) ? 'ka' : /q$/.test(s) ? 'qa' : 'ga');
    return s + tail;
  });
}
