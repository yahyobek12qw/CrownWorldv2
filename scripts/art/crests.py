"""raw/1-*.png dan crests.webp yasaydi. Gerb: oq fonni qirqadi, 40 px ga kichraytiradi, tilla rangga tortadi, chetiga qoramtir chiziq qo'shadi"""
import numpy as np, os
from PIL import Image
from collections import deque
PICK='wolf-2 lion-2 eagle-2 horse-1 deer-1 leopard-2 bear-1 bull-1 ram-2 camel-1 elephant-1 scorpion-1 snake-1 dragon-1 phoenix-2 griffin-2 owl-2 raven-2 crane-1 peacock-2 rooster-2 fish-1 tiger-2 fox-2 boar-1 hound-2 turtle-1 bee-1 falcon-1 goat-1 tree-1 cypress-2 tulip-2 pomegranate-1 wheat-1 rose-1 lotus-2 grapes-2 sun-2 star-2 comet-2 mountain-1 tower-2 swords-1 bow-1 anchor-1 ship-1 key-2 chalice-1 flame-2 hammer-2 lyre-1 horseshoe-2 axe-1 wheel-1 yurt-2'.split()
N=40
RAMP=np.array([[46,26,12],[104,62,20],[158,104,28],[206,148,38],[238,188,66],[255,226,130],[255,246,205]],float)
def cut(im):
    a=np.array(im.convert('RGB')).astype(int); h,w,_=a.shape
    white=(a.min(2)>225)
    seen=np.zeros((h,w),bool); q=deque([(0,x) for x in range(w)]+[(h-1,x) for x in range(w)]+[(y,0) for y in range(h)]+[(y,w-1) for y in range(h)])
    while q:
        y,x=q.popleft()
        if y<0 or x<0 or y>=h or x>=w or seen[y,x] or not white[y,x]: continue
        seen[y,x]=True; q.extend([(y+1,x),(y-1,x),(y,x+1),(y,x-1)])
    # ichki yirik oq bo'shliqlar ham fon (dum orasi, g'ildirak kegaylari)
    for y0 in range(0,h,4):
        for x0 in range(0,w,4):
            if white[y0,x0] and not seen[y0,x0] and a[y0,x0].min()>246:
                comp=[]; s2={(y0,x0)}; q=deque([(y0,x0)])
                while q:
                    y,x=q.popleft(); comp.append((y,x))
                    for yy,xx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                        if 0<=yy<h and 0<=xx<w and a[yy,xx].min()>246 and (yy,xx) not in s2: s2.add((yy,xx)); q.append((yy,xx))
                if len(comp)>150:
                    for y,x in comp: seen[y,x]=True
    return a,~seen
def make(name):
    a,m=cut(Image.open(f'raw/1-{name}.png')); ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    k=(N-2)/max(y1-y0,x1-x0); W,H=max(1,round((x1-x0)*k)),max(1,round((y1-y0)*k))
    al=Image.fromarray((m*255).astype('uint8')).crop((x0,y0,x1,y1)).resize((W,H),Image.Resampling.BOX)
    pre=(a*m[...,None]).astype('float32')
    chans=[np.array(Image.fromarray(pre[...,c]).crop((x0,y0,x1,y1)).resize((W,H),Image.Resampling.BOX)) for c in range(3)]
    A=np.array(al)/255.; rgb=np.stack(chans,2)/np.maximum(A,1e-3)[...,None]
    lum=rgb@np.array([.3,.59,.11]); on=A>.45
    lo,hi=np.percentile(lum[on],[3,98]); v=((lum-lo)/max(1,hi-lo)).clip(0,1)**1.3
    idx=(v*(len(RAMP)-1)).round().astype(int); out=np.zeros((N,N,4),'uint8'); oy,ox=(N-H)//2,(N-W)//2
    t=np.zeros((H,W,4),'uint8'); t[...,:3]=RAMP[idx]; t[...,3]=on*255; out[oy:oy+H,ox:ox+W]=t
    o=out[...,3]>0; p=np.pad(o,1); near=(p[2:,1:-1]|p[:-2,1:-1]|p[1:-1,2:]|p[1:-1,:-2])&~o
    out[near]=[38,22,12,255]
    return Image.fromarray(out)
if __name__=='__main__':
    ims=[make(n) for n in PICK]; C=8; R=-(-len(ims)//C)
    A=Image.new('RGBA',(C*N,R*N))
    for i,q in enumerate(ims): A.paste(q,(i%C*N,i//C*N))
    A.save('crests.webp',lossless=True,quality=100,method=6); print(len(ims),A.size,os.path.getsize('crests.webp'))
