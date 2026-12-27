"""The view: a dusk city in three layers (sky and far towers, middle, near), painted from rules."""
import numpy as np,os
from PIL import Image,ImageDraw,ImageFilter
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../studio/tex/')
h2=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
W,H=4096,1536;HZ=1010
def sky():
    y=np.linspace(0,1,H)[:,None];st=[(0,'#5B5A93'),(.22,'#8A77A8'),(.42,'#D79A9C'),(.56,'#F6B684'),(.655,'#FFD39A'),(.70,'#FFE2B4'),(1,'#E9B48E')];t=[s[0] for s in st];c=np.stack([np.interp(y[:,0],t,[h2(s[1])[k] for s in st]) for k in range(3)],-1);a=np.repeat(c[:,None],W,1)
    X,Y=np.meshgrid(np.arange(W),np.arange(H));d=np.hypot(X-2830,(Y-930)*1.15);a+=np.exp(-(d/520)**1.3)[...,None]*np.array([60,48,22])+np.exp(-(d/1500)**1.5)[...,None]*np.array([26,8,-10]);s=np.clip((66-d)/3,0,1)[...,None];a=a*(1-s)+np.array([255,244,214])*s
    r=np.random.default_rng(4)
    cl=Image.new('L',(W,H),0);dr=ImageDraw.Draw(cl)
    for i in range(46):
        cx,cy=r.uniform(-200,W+200),r.uniform(240,860);L=r.uniform(260,900)
        for j in range(16): u=r.uniform(-.5,.5);v=r.uniform(-9,9);dr.ellipse([cx+u*L-r.uniform(40,150),cy+v-7,cx+u*L+r.uniform(40,150),cy+v+8],fill=int(r.uniform(40,115)))
    cl=np.array(cl.filter(ImageFilter.GaussianBlur(11)),float)[...,None]/255;lit=np.array([255,214,176]);sh=np.array([170,118,140]);k=np.clip((Y-300)/600,0,1)[...,None];a=a*(1-cl)+(sh*(1-k)+lit*k)*cl
    return a
def towers(a,alpha,seed,base,n,hh,ww,body,haze,hz,win,wa,scale,crane=0):
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8));d=ImageDraw.Draw(im);m=Image.fromarray(alpha) if alpha is not None else None;dm=ImageDraw.Draw(m) if m else None;r=np.random.default_rng(seed);body,haze=h2(body),h2(haze)
    def rc(b,c):
        d.rectangle(b,fill=tuple(int(q) for q in c))
        if dm:dm.rectangle(b,fill=255)
    xs=np.sort(r.uniform(-60,W,n));order=np.argsort(-r.random(n))
    for i in order:
        x=xs[i];w=r.uniform(*ww);h=r.uniform(*hh)*(1.45 if r.random()<.1 else 1);y=base-h;k=hz*r.uniform(.86,1.1);c=body*(1-k)+haze*k;c=c*r.uniform(.94,1.05)
        rc([x,y,x+w,H],c);rc([x+w*.72,y,x+w,H],c*.93+np.array([10,5,0]))
        t=r.random()
        if t<.35: q=w*r.uniform(.3,.6);o=r.uniform(.1,.35)*w;rc([x+o,y-h*.07,x+o+q,y],c*.97)
        if t>.72: q=x+w*r.uniform(.3,.7);rc([q,y-h*.22,q+max(1,scale*.7),y],c*.8)
        if .5<t<.62: q=x+w*.3;rc([q,y-scale*5,q+scale*7,y-scale*1.2],c*.85);rc([q+scale,y-scale*1.2,q+scale*1.6,y],c*.8);rc([q+scale*5.4,y-scale*1.2,q+scale*6,y],c*.8)
        px,py=scale*r.uniform(2.6,3.8),scale*r.uniform(3.4,4.6);nx,ny=int(w/px)-1,int((H-y)/py);style=r.random();on=r.uniform(.16,.5)*wa
        for b in range(ny):
            fl=r.random()<.05
            for q in range(nx):
                lit=fl or r.random()<on;X0=x+px*(q+.8);Y0=y+py*(b+.8);cc=c*.86 if not lit else c*(1-win[1])+h2(win[0] if r.random()<.8 else '#FFF3DA')*win[1]
                if style<.7 or lit: d.rectangle([X0,Y0,X0+px*(.62 if style<.45 else .82),Y0+py*(.5 if style<.45 else .36)],fill=tuple(int(v) for v in cc))
    return np.array(im,float),(np.array(m) if m else None)
if __name__=='__main__':
    a=sky()
    a,_=towers(a,None,1,HZ,150,(40,150),(26,74),'#8b7596','#F3BE98',.72,('#FFE3AE',.35),.5,2.4);a,_=towers(a,None,2,HZ+30,120,(90,270),(34,92),'#6d5c86','#E9AE98',.55,('#FFDFA6',.6),.8,3.0)
    g=np.clip((np.arange(H)-HZ+130)/330,0,1)[:,None,None];a=a*(1-g*.55)+np.array([240,184,152])*g*.55;Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(OUT+'city_far.webp',quality=84,method=6)
    for n,seed,cnt,hh,ww,body,hz,win,wa,sc in(('mid',5,46,(230,560),(74,190),'#4b4069',.32,('#FFD898',.85),1.,5.2),('near',9,17,(170,520),(170,400),'#2f2746',.12,('#FFD08A',.95),.9,9.5)):
        a=np.zeros((H,W,3))+h2(body);al=np.zeros((H,W),np.uint8);a,al=towers(a,al,seed,H-200 if n=='mid' else H+40,cnt,hh,ww,body,'#E2A494',hz,win,wa,sc)
        if n=='mid': g=np.clip((np.arange(H)-900)/600,0,1)[:,None,None];a=a*(1-g*.5)+np.array([214,152,140])*g*.5
        Image.fromarray(np.dstack([np.clip(a,0,255),al]).astype(np.uint8)).resize((3072,1152),3).save(OUT+f'city_{n}.webp',quality=80,method=6)
    for n in('far','mid','near'):print(n,os.path.getsize(OUT+f'city_{n}.webp')//1024,'KB')
