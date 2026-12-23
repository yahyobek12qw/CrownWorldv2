"""Rasm buyruqlari: 1- gerblar, 2- voqea manzaralari, 4- hukmdorlar. jobs/ ichiga yozadi, keyin generate.py yaratadi."""
import json,random
def job(id,p,w,h,s): json.dump(dict(id=id,prompt=p,width=w,height=h,seed=s),open(f'jobs/{id}.json','w'))
S1="pixel art heraldic emblem, {x}, bold simple silhouette filling the frame, solid gold with lighter gold highlights and darker gold shading, thick dark brown outline, centered, whole figure visible with small margin, plain flat pure white background, 16-bit game icon, no text, no shield, no frame, no shadow"
EMB={
'wolf':'howling wolf head in profile','lion':'rampant lion standing on hind legs in profile','eagle':'eagle with spread wings facing front, head turned','horse':'rearing horse in profile','deer':'stag head with large branching antlers facing front','leopard':'snow leopard walking in profile with spots and long tail','bear':'standing roaring bear in profile','bull':'bull head with long horns facing front','ram':'ram head with big curled horns facing front','camel':'two-humped camel standing in profile',
'elephant':'elephant head with tusks facing front','scorpion':'scorpion seen from above with raised tail','snake':'coiled cobra snake rising','dragon':'winged dragon in profile','phoenix':'phoenix bird with long tail feathers rising from flames','griffin':'griffin with eagle head and lion body in profile','owl':'owl facing front with big eyes','raven':'raven standing in profile','crane':'crane bird standing on one leg','peacock':'peacock with open tail fan facing front',
'rooster':'proud rooster in profile','fish':'leaping carp fish curved','tiger':'roaring tiger head facing front with stripes','fox':'sitting fox in profile with bushy tail','boar':'boar head with tusks in profile','hound':'running greyhound in profile','turtle':'turtle seen from above','bee':'honey bee seen from above with open wings','falcon':'falcon diving with folded wings, talons forward','goat':'mountain ibex with huge curved horns standing in profile',
'tree':'leafy oak tree with visible roots','cypress':'tall narrow cypress tree on a small hill','tulip':'single tulip flower with two leaves','pomegranate':'pomegranate fruit cut open showing seeds with leaf','wheat':'sheaf of wheat tied with ribbon','rose':'single round heraldic rose blossom from front, five petals','lotus':'lotus flower blossom from the side','grapes':'bunch of grapes with leaf',
'sun':'sun disc with sixteen wavy rays, no face','star':'eight-pointed star rosette with inner pattern','comet':'comet star with long flaming tail','mountain':'three mountain peaks with snow caps','tower':'castle tower with gate and battlements','swords':'two crossed curved sabres','bow':'drawn recurve bow with arrow','anchor':'ship anchor','ship':'sailing ship with one big sail from the side','key':'large ornate old key vertical',
'chalice':'ornate goblet cup','flame':'burning flame torch','hammer':'hammer over an anvil','lyre':'lyre harp instrument','horseshoe':'horseshoe','helmet':'pointed steppe warrior helmet with plume facing front','axe':'double-bladed battle axe vertical','book':'open book with bookmark','wheel':'eight-spoked wagon wheel','well':'jug pouring water','spider':'spider seen from above','yurt':'round nomad yurt tent',
}
for i,(k,x) in enumerate(EMB.items()):
    for s in (1,2): job(f'1-{k}-{s}',S1.format(x=x),512,512,100*s+i)
S2="pixel art scene, 16-bit strategy game cutscene, {x}, medieval Central Asian Silk Road fantasy kingdom, warm light and deep brown shadows, limited palette, crisp visible pixels, cinematic wide shot, no text, no letters, no border"
SC={
'fall':'last night in the palace hall during an attack, a golden crown snapped into two broken halves lying on a red carpet, fire and smoke through the arches',
'piece':'close-up of a jagged torn fragment of gold metal with one red gem lying on an open leather glove, only a small broken piece, dark stone background, candle glow',
'clue':'an old folded parchment letter with a red wax seal on a wooden desk lit by a single candle, ink pot and dagger beside it',
'traitor':'a hooded nobleman pulling back his hood in a dark palace corridor, face revealed by torchlight, guards with spears behind him',
'judge':'a defeated king kneeling on the carpet with head bowed before a high golden throne in a palace hall, guards on both sides, seen from behind the king',
'child':'a small lonely boy in a noble robe standing before the ruined smoking gate of a mud-brick fortress, seen from behind, morning light',
'scribe':'an old white-bearded chronicler in a turban writing in a huge open book by candlelight, shelves of scrolls behind him',
'betrayal':'two men in rich robes at a feast table, one of them drawing a curved sword against the other, overturned cup, dramatic shadows',
'oath':'two medieval rulers in rich robes clasping hands in front of their two armies with banners, sunrise',
'crown':'a complete radiant golden crown with red gems resting on a velvet cushion on a pedestal, light beam from above, palace hall',
'victory':'a new sultan standing before the golden throne with raised arms, cheering crowd with colorful banners, sunlit palace hall, petals falling',
'defeat':'a fallen torn banner on a battlefield hill at dusk, broken spears, crows circling, small army leaving in the distance',
}
for i,(k,x) in enumerate(SC.items()):
    for s in (1,2,3): job(f'2-{k}-{s}',S2.format(x=x),1024,512,1000*s+i)

R=random.Random(77)
AGE={'young':'in early twenties, smooth youthful face','adult':'about forty years old, mature face','old':'about seventy years old, deep wrinkles'}
TEMP={'fierce':'fierce angry glare, clenched jaw','proud':'proud haughty look, chin raised','sly':'sly half-smile, narrowed eyes looking sideways','calm':'calm serious look','kind':'warm kind smile','wise':'thoughtful wise gaze'}
HM=['wide fur-trimmed khan hat with a gold plate','tall white turban with a black feather','small embroidered skullcap','gold crown with tall spikes','pointed steel helmet with gold rim','bare head, hair tied in a topknot','red felt pointed hat with fur brim','green silk turban with an emerald brooch','sable fur cap with a ruby','iron circlet on long loose hair','striped blue turban','golden winged crown','black sheepskin papakha hat','white headscarf with a black band','domed gold crown with pearls','fox-fur hat with ear flaps','purple turban with pearl strings','leather headband with a silver coin','high conical white felt hat','crown shaped like golden leaves','crimson hood','plumed bronze helmet','brown turban with loose end','bald head with a gold earring']
BM={'young':['clean-shaven','light stubble','thin moustache','short goatee','short trimmed beard'],'adult':['full black beard','long drooping moustache','short brown beard','pointed goatee','thick curled moustache','red bushy beard','clean-shaven square jaw','braided dark beard'],'old':['long white beard','short grey beard','long grey moustache','forked white beard','clean-shaven wrinkled face','thin white goatee','bushy grey beard']}
GM=['dark blue caftan with silver buttons','crimson brocade robe','green silk robe with gold flowers','black cloak with fur collar','scale armour with a red scarf','white tunic with embroidered border','purple mantle with gold clasp','yellow silk robe with dragons','brown leather coat','wolf pelt on the shoulders','turquoise deel robe','orange robe with a wide sash','grey chainmail and a white cape','burgundy velvet coat with gold braid','striped ikat robe in many colours','teal robe with star pattern','olive cloak with a silver brooch','lamellar armour with gold edges','pink-red silk robe with white collar','dark indigo robe with moon pattern']
SK=['Central Asian Turkic face','Persian face','Mongolian face','Arab face','Indian face, brown skin','Slavic face, light hair','East Asian face','East African face, dark skin','Caucasian mountain face','Mediterranean face','Nordic face']
HF=['tall silver headdress with coral beads','thin gold diadem','very tall boqta hat with pearls','white silk scarf with gold coins on the forehead','black veil with silver chains','golden crown with hanging pearls','fur hat','golden hairpins with tassels','blue embroidered kerchief','crown of golden leaves','red velvet cap with gold coins','green silk turban with a brooch','simple silver circlet','white wimple','kokoshnik headdress with pearls','bare head with flowers woven in the hair','leather headband with a feather','purple hood with gold trim']
AF={'young':['two long black braids','loose wavy dark hair','auburn hair','blond braid','hair in a bun','curly black hair'],'adult':['dark braided hair','long straight black hair','brown hair in a bun','red wavy hair','curly dark hair','hidden hair'],'old':['white braided hair','grey hair in a bun','long loose white hair','silver curly hair','hidden grey hair']}
GF=['dark blue velvet robe','emerald dress with gold embroidery','red silk robe','purple cloak','orange sari','white dress with coloured border','leather armour','pink silk robe','ikat striped robe','burgundy dress with fur collar','teal gown with silver stars','black dress with gold necklace','yellow brocade robe','grey-blue dress with a pearl necklace','olive robe with coral beads','crimson dress with silver plates']
BG=['deep brown','dark teal','dark maroon','dark olive','dark indigo','dark slate']
S="pixel art character portrait, head and shoulders, 16-bit strategy game, {sex} medieval ruler, {sk}, {head}, {hair}, wearing {g}, {age}, {t}, facing the viewer slightly turned, face large and centered, {bg} plain flat dark background, warm side light, clean readable face, crisp visible pixels, limited palette, no text, no border"
def deck(L):
    while True:
        q=L[:]; R.shuffle(q); yield from q
n=0
for sex,H,B,G,per in (('m',HM,BM,GM,4),('f',HF,AF,GF,3)):
    dh,dg,ds=deck(H),deck(G),deck(SK); db={a:deck(B[a]) for a in B}
    for k in range(per):
        for a in AGE:
            for t in TEMP:
                job(f'4-{sex}-{a}-{t}-{k+1}',S.format(sex='male' if sex=='m' else 'female',sk=next(ds),head=next(dh),hair=next(db[a]),g=next(dg),age=AGE[a],t=TEMP[t],bg=BG[n%6]),512,512,9000+n); n+=1
