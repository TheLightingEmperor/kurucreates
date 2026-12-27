"""Paints the studio's materials from noise: no photographs, no downloads. Writes studio/tex/*.webp (colour, normal, roughness)."""
import numpy as np, os
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../studio/tex/')
def smooth(t): return t*t*t*(t*(t*6-15)+10)
def noise(u,v,pu,pv,seed=0):
    """periodic gradient noise, period pu,pv in lattice units"""
    r=np.random.default_rng(seed);a=r.random((pv,pu))*2*np.pi;gx,gy=np.cos(a),np.sin(a)
    i=np.floor(u).astype(int);j=np.floor(v).astype(int);fu,fv=u-i,v-j;su,sv=smooth(fu),smooth(fv)
    def g(di,dj):
        ii,jj=(i+di)%pu,(j+dj)%pv;return gx[jj,ii]*(fu-di)+gy[jj,ii]*(fv-dj)
    return (g(0,0)*(1-su)+g(1,0)*su)*(1-sv)+(g(0,1)*(1-su)+g(1,1)*su)*sv
def fbm(u,v,pu,pv,o=5,seed=0,gain=.5):
    s=0;a=1;t=0
    for k in range(o): s=s+a*noise(u*2**k,v*2**k,pu*2**k,pv*2**k,seed+k*17);t+=a;a*=gain
    return s/t*1.6
def grid(n,m=None): m=m or n;v,u=np.mgrid[0:m,0:n];return (u+.5)/n,(v+.5)/m
def hexc(h): h=h.lstrip('#');return np.array([int(h[i:i+2],16)/255 for i in(0,2,4)])
def ramp(t,stops):
    t=np.clip(t,0,1);xs=[s[0] for s in stops];cs=np.array([hexc(s[1]) for s in stops]);return np.stack([np.interp(t,xs,cs[:,k]) for k in range(3)],-1)
def normal(h,strength,px): # h in metres, px metres per pixel
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px);dy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px)
    n=np.stack([-dx*strength,dy*strength,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return n*.5+.5
def save(name,a,q=88):
    a=(np.clip(a,0,1)*255+.5).astype(np.uint8);Image.fromarray(a).save(OUT+name+'.webp',quality=q,method=6);print(name,a.shape,os.path.getsize(OUT+name+'.webp')//1024,'KB')
def grain(along,across,ident,seed):
    """wood figure for a board: along/across in metres, ident a per-board random in 0..1"""
    a=along*1.0+ident*37;c=across+ident*11
    P=4096
    warp=fbm(a*1.6,c*9,P,P,3,seed)*.018
    ring=np.sin((c+warp+.02*np.sin(a*1.3+ident*40))*2*np.pi*(26+ident*14)+fbm(a*2,c*30,P,P,3,seed+5)*4)
    fine=fbm(a*7,c*420,P,P,3,seed+9);pore=np.clip(fbm(a*16,c*700,P,P,2,seed+13)*2.6-.55,0,1)
    return ring*.5+.5,fine,pore
def herringbone(n=2048,w=.092,k=6):
    T=2*k*w;u,v=grid(n);x,y=u*T/w,v*T/w;i,j=np.floor(x).astype(int),np.floor(y).astype(int);fx,fy=x-i,y-j;d=(i-j)%(2*k);H=d<k
    e=2*k-1-d;along=np.where(H,d+fx,e+fy);across=np.where(H,fy,fx);ida=np.where(H,(i-d)%(2*k),i%(2*k));idb=np.where(H,j%(2*k),(j-e)%(2*k))
    r=np.random.default_rng(3).random((2,2*k,2*k));ident=np.where(H,r[0][ida,idb],r[1][ida,idb]);id2=(ident*7.31)%1
    R,F,Po=grain(along*w,across*w,ident,1)
    t=.44+(ident-.5)*.34+R*.16+F*.22-Po*.30;c=ramp(t,[(0,'#8f6a45'),(.35,'#b98f62'),(.6,'#cfa97b'),(1,'#e6c79c')]);c*=(1+(id2-.5)*.08)[...,None]
    edge=np.minimum(np.minimum(across,1-across),np.minimum(along,k-along))*w;gap=np.clip(edge/.0011,0,1);bev=np.clip(edge/.0032,0,1)
    c*=(.35+.65*gap)[...,None];h=bev*.0007-Po*.00012+F*.00005+(ident-.5)*.0002
    save('oak_c',c,86);save('oak_n',normal(h,1.0,T/n),86);save('oak_r',np.clip(.40+Po*.22+(1-gap)*.35+F*.10+(id2-.5)*.10,0,1));return T
def boards(name,stops,n=1024,T=1.2,rows=4,rough=.45,seed=21):
    u,v=grid(n);y=v*rows;j=np.floor(y).astype(int);r=np.random.default_rng(seed).random(rows);ident=r[j]
    R,F,Po=grain(u*T,(y-j)*T/rows,ident,seed) # not periodic along u for the ring term: blend the ends
    R2,F2,Po2=grain(u*T-T,(y-j)*T/rows,ident,seed);b=np.clip((u-.88)/.12,0,1);b=b*b*(3-2*b);R=R*(1-b)+R2*b;F=F*(1-b)+F2*b;Po=Po*(1-b)+Po2*b
    c=ramp(.48+(ident-.5)*.12+R*.18+F*.26-Po*.34-.06,stops);save(name+'_c',c,86);save(name+'_n',normal(-Po*.00016+F*.00006,1.0,T/n),84);save(name+'_r',np.clip(rough+Po*.2+F*.1,0,1),84)
def fabric(name,base,n=768,T=.32,threads=64,boucle=False,seed=40):
    u,v=grid(n)
    if boucle:
        h=0
        for k,(p,a) in enumerate(((22,1.),(37,.7),(61,.5))):
            f=noise(u*p,v*p,p,p,seed+k);g=noise(u*p+5.2,v*p+1.7,p,p,seed+k+9);h=h+a*(1-np.abs(np.sin((f*2.2+g)*np.pi*1.4)))
        h=(h-h.min())/(h.max()-h.min());c=np.ones((n,n,3))*hexc(base)*(.74+.32*h)[...,None];save(name+'_c',c,82);save(name+'_n',normal(h*.0032,1.,T/n),84)
    else:
        x,y=u*threads,v*threads;a=np.abs(np.sin(np.pi*x));b=np.abs(np.sin(np.pi*y));over=((np.floor(x)+np.floor(y))%2)==0;h=np.where(over,a*(.55+.45*b),b*(.55+.45*a));m=fbm(u*8,v*8,8,8,4,seed)
        c=np.ones((n,n,3))*hexc(base)*(.72+.30*h+.12*m)[...,None];save(name+'_c',c,82);save(name+'_n',normal(h*.0011,1.,T/n),82)
def plaster(n=1024,T=2.4):
    u,v=grid(n);a=fbm(u*4,v*4,4,4,6,60,.55);s=fbm(u*6,v*18,6,18,5,66,.55);h=a*.0016+s*.0010;c=np.ones((n,n,3))*(.955+.035*a+.02*s)[...,None];save('plaster_c',c,80);save('plaster_n',normal(h,1.,T/n),82)
def concrete(n=1024,T=2.4):
    u,v=grid(n);a=fbm(u*3,v*3,3,3,7,70,.6);b=fbm(u*14,v*14,14,14,4,75);r=np.random.default_rng(8);h=a*.001;pit=np.zeros((n,n))
    for _ in range(260):
        x,y,q=r.random(),r.random(),r.random()**3*.0035+.0008;dx=np.abs(u-x);dx=np.minimum(dx,1-dx);dy=np.abs(v-y);dy=np.minimum(dy,1-dy);pit=np.maximum(pit,np.clip(1.4-np.hypot(dx,dy)/q,0,1))
    c=ramp(.5+a*.55+b*.12-pit*.5,[(0,'#6f6a66'),(.5,'#96908a'),(1,'#b4aea6')]);save('concrete_c',c,82);save('concrete_n',normal(h-pit*.0012,1.,T/n),82)
def travertine(n=1024,T=1.2):
    u,v=grid(n);w=fbm(u*3,v*3,3,3,4,80);y=v+w*.05;l=np.sin(y*2*np.pi*9+fbm(u*4,v*8,4,8,4,83)*5)*.5+.5;f=fbm(u*8,v*46,8,46,4,86);pit=np.clip(fbm(u*22,v*90,22,90,3,88)*3-.95,0,1)
    c=ramp(.35+l*.3+f*.35-pit*.8,[(0,'#9c8266'),(.35,'#c9b393'),(.7,'#ddccb0'),(1,'#eee3cf')]);save('stone_c',c,84);save('stone_n',normal(-pit*.0012+f*.0001,1.,T/n),82)
def leather(n=768,T=.4):
    u,v=grid(n);r=np.random.default_rng(5);m=42;px,py=r.random((m,m)),r.random((m,m));x,y=u*m,v*m;i,j=np.floor(x).astype(int),np.floor(y).astype(int);d1=np.full((n,n),9.);d2=d1.copy()
    for a in(-1,0,1):
        for b in(-1,0,1):
            ii,jj=(i+a)%m,(j+b)%m;d=np.hypot(i+a+px[jj,ii]-x,j+b+py[jj,ii]-y);d2=np.where(d<d1,d1,np.minimum(d2,d));d1=np.minimum(d1,d)
    e=np.clip((d2-d1)*2.4,0,1);w=fbm(u*5,v*5,5,5,4,90);save('leather_n',normal(e*.0007+w*.0012,1.,T/n),84);save('leather_r',np.clip(.52-.12*e+.14*w,0,1),80)
def rug(n=1024):
    u,v=grid(n);t=noise(u*340,v*340,340,340,95)*.5+.5;x=(u*200)%1;h=np.abs(np.sin(np.pi*u*200))*.6+t*.4;save('rug_n',normal(h*.004,1.,2.0/n),84);save('rug_c',np.ones((n,n,3))*(.80+.22*h+.08*fbm(u*6,v*6,6,6,4,97))[...,None],82)
def brushed(n=512):
    u,v=grid(n);f=fbm(u*2,v*180,2,180,3,99);save('brushed_r',np.clip(.32+f*.25,0,1),82)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    print('herringbone period',herringbone())
    boards('walnut',[(0,'#2c1a10'),(.3,'#4c3020'),(.6,'#6b4730'),(1,'#8d6546')]);boards('oakboard',[(0,'#8f6a45'),(.35,'#b98f62'),(.6,'#cba777'),(1,'#e2c49a')],seed=33,rough=.5)
    fabric('boucle','#EFE7DA',boucle=True);fabric('linen','#D9CDBB',threads=72);plaster();concrete();travertine();leather();rug();brushed()
