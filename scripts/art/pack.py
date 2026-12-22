"""raw/ dagi saralangan yuz va manzaralarni kichraytirib, public/art ga joylaydi. SWAP va SC: qo'lda tanlanganlari"""
import os
from PIL import Image
SWAP={'f-adult-fierce-1':'3-f-adult-fierce-1','f-adult-fierce-2':'3-f-adult-fierce-2','f-adult-fierce-3':'3-f-adult-fierce-3','f-adult-proud-1':'3-f-adult-proud-3','f-old-fierce-1':'3-f-old-fierce-2','f-old-fierce-3':'3-f-old-fierce-3','m-old-fierce-1':'3-m-old-fierce-1','m-old-wise-2':'3-m-old-wise-2','m-old-wise-3':'3-m-old-wise-3'}
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/art'); os.makedirs(A+'/face',exist_ok=True); os.makedirs(A+'/scene',exist_ok=True)
def q(im,n): return im.quantize(n,method=Image.Quantize.MEDIANCUT,kmeans=2,dither=Image.Dither.NONE)
miss=[]
for sex,per in (('m',4),('f',3)):
    for a in ('young','adult','old'):
        for t in ('fierce','proud','sly','calm','kind','wise'):
            for k in range(1,per+1):
                id=f'{sex}-{a}-{t}-{k}'; f=f'raw/{SWAP.get(id,"4-"+id)}.png'
                if not os.path.exists(f): miss.append(id); continue
                im=Image.open(f).convert('RGB').crop((16,0,496,480)).resize((96,96),Image.Resampling.LANCZOS); im=q(im,40)
                o=f'{A}/face/{id}.webp'; im.convert('RGB').save(o,lossless=True,quality=100,method=6)
SC=dict(betrayal=1,child=2,clue=2,crown=1,defeat=1,fall=2,judge=2,oath=3,piece=5,scribe=1,traitor=1,victory=3)
for n,k in SC.items():
    im=q(Image.open(f'raw/2-{n}-{k}.png').convert('RGB').resize((320,160),Image.Resampling.LANCZOS),56).convert('RGB'); o=f'{A}/scene/{n}.webp'; im.save(o,lossless=True,quality=100,method=6)
print('topilmadi:',miss)
