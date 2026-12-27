"""Sculpts the crows: one perched, one on the wing. Writes studio/crow.glb. Units: metres; a crow is about 0.46 m long, facing +z."""
import numpy as np,json,struct,os,subprocess
from skimage.measure import marching_cubes
import fast_simplification as fs
HERE=os.path.dirname(os.path.abspath(__file__));V=lambda *a:np.array(a,float)
def sm(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
def ell(p,c,r,R=None):
    q=p-c
    if R is not None:q=q@R
    k0=np.linalg.norm(q/r,axis=-1);k1=np.linalg.norm(q/(r*r),axis=-1);return k0*(k0-1)/np.maximum(k1,1e-9)
def cap(p,a,b,ra,rb): ab=b-a;t=np.clip(((p-a)@ab)/(ab@ab),0,1);return np.linalg.norm(p-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
def rx(a): c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def body(p,fly):
    if fly: T=0.;c=V(0,0,0);d=ell(p,c,V(.062,.058,.135));d=sm(d,ell(p,V(0,-.012,.06),V(.055,.055,.075)),.04);h=V(0,.022,.165)
    else: T=-.72;R=rx(T).T;d=ell(p,V(0,.155,0),V(.056,.058,.128),rx(-T).T);d=sm(d,ell(p,V(0,.185,.045),V(.051,.056,.062)),.05);h=V(0,.285,.082)
    n=cap(p,V(0,.02,.09) if fly else V(0,.215,.05),h,.046,.036);d=sm(d,n,.035);d=sm(d,ell(p,h,V(.037,.036,.043)),.016)
    bk=ell(p,h+V(0,-.004,.052),V(.0088,.0120,.038));tip=ell(p,h+V(0,-.012,.080),V(.0045,.0065,.014));d=sm(d,sm(bk,tip,.008),.006)
    if not fly:
        for s in(-1,1): d=sm(d,cap(p,V(s*.032,.10,-.005),V(s*.034,.05,.004),.024,.011),.02)
    # throat hackles and a little broken plumage
    d=d+.0016*np.sin(p[...,1]*150+p[...,0]*60)*np.sin(p[...,2]*120)*np.clip(1-np.abs(p[...,2]-h[2]+.03)/.06,0,1)
    return d
def mc(fly,h=.0028):
    lo=V(-.10,-.09,-.20) if fly else V(-.10,.0,-.17);hi=V(.10,.09,.30) if fly else V(.10,.35,.22);n=((hi-lo)/h).astype(int);g=np.stack(np.meshgrid(*[np.arange(k) for k in n],indexing='ij'),-1)*h+lo;d=body(g,fly);v,f,_,_=marching_cubes(d,0);v=v*h+lo;v,f=fs.simplify(v.astype('f4'),f.astype('i4'),target_count=2600,agg=3);a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]];vol=np.einsum('ij,ij->i',a,np.cross(b,c)).sum();return v.astype(float),f if vol>0 else f[:,::-1]
class Mesh:
    def __init__(s): s.P=[];s.T=[];s.W=[];s.C=[];s.n=0
    def add(s,v,f,w=0,c=0): s.P.append(v);s.T.append(np.asarray(f)+s.n);s.W.append(np.full(len(v),w,float) if np.isscalar(w) else w);s.C.append(np.full(len(v),c,float));s.n+=len(v)
    def feather(s,a,d,up,L,W,w=None,c=0,cv=.10,th=.0016):
        d=d/np.linalg.norm(d);side=np.cross(d,up);side/=np.linalg.norm(side);nrm=np.cross(side,d);N=7;v=[];f=[]
        for i in range(N+1):
            t=i/N;ww=W*(np.sin(np.pi*min(1,t*.82+.10))**.55)*(1 if t<.86 else max(.18,1-((t-.86)/.14)**1.6));p=a+d*L*t-nrm*cv*L*t*t
            v+=[p-side*ww*.5-nrm*ww*.07,p+nrm*th,p+side*ww*.42-nrm*ww*.05]
        for i in range(N):
            for q in(0,1): k=i*3+q;f+=[[k,k+1,k+4],[k,k+4,k+3]]
        v=np.array(v);s.add(v,f,0 if w is None else w(v),c)
    def out(s): P=np.concatenate(s.P);T=np.concatenate(s.T);return P,T,np.concatenate(s.W),np.concatenate(s.C)
def eyes(m,h):
    for s in(-1,1):
        u,v=np.meshgrid(np.linspace(0,2*np.pi,11),np.linspace(0,np.pi,7));p=np.stack([np.sin(v)*np.cos(u),np.cos(v),np.sin(v)*np.sin(u)],-1).reshape(-1,3)*.0072+h+V(s*.0295,.008,.020);f=[[r*11+c,r*11+c+1,(r+1)*11+c+1] for r in range(6) for c in range(10)]+[[r*11+c,(r+1)*11+c+1,(r+1)*11+c] for r in range(6) for c in range(10)];m.add(p,f,0,1.)
def perched():
    m=Mesh();v,f=mc(False);m.add(v,f);eyes(m,V(0,.285,.082));R=np.random.default_rng(2)
    for s in(-1,1): # folded wings: coverts over long flight feathers
        for i in range(8): t=i/7;m.feather(V(s*(.066-.004*t),.205-.105*t,.030-.030*t),V(-s*(.16-.05*t),-.70+.02*i,-.74+.012*i),V(s,.12,-.05),.215+.075*(1-abs(t-.3)),.036,cv=-.02)
        for r in range(4):
            for i in range(6): t=i/5;m.feather(V(s*(.050+.021*min(1,(i+1)/2.2)*min(1,(6.2-i)/2.4)+.0012*(4-r)),.238-.024*r-.110*t,.058-.026*r-.020*t),V(-s*.02,-.68,-.73),V(s,.25,0),.070+.012*r,.033,cv=.03)
    for i in range(6): a=(i-2.5)*.075;m.feather(V((i-2.5)*.008,.088,-.085),V(a,-.60,-.80),V(0,.8,-.6),.165-.006*abs(i-2.5),.026,cv=.02)
    for s in(-1,1): # legs and toes
        def leg(a,b,r,c=.5):
            d=b-a;L=np.linalg.norm(d);d/=L;x=np.cross(d,V(.3,.2,.9));x/=np.linalg.norm(x);y=np.cross(d,x);A=np.arange(6)/6*2*np.pi;c0=np.stack([a+(x*np.cos(q)+y*np.sin(q))*r for q in A]);c1=c0+d*L;m.add(np.r_[c0,c1],[[i,(i+1)%6,6+(i+1)%6] for i in range(6)]+[[i,6+(i+1)%6,6+i] for i in range(6)],0,c)
        k=V(s*.034,.052,.004);g=V(s*.034,.006,.012);leg(k,g,.0042)
        for d in((0,.040),(.018,.034),(-.018,.034),(0,-.030)): leg(g,g+V(d[0],-.002,d[1]),.0034)
    return m.out()
def flying():
    m=Mesh();v,f=mc(True);m.add(v,f);eyes(m,V(0,.022,.165));w=lambda q:np.clip((np.abs(q[:,0])-.035)/.42,0,1)
    for s in(-1,1):
        for i in range(10): t=i/9;a=V(s*(.235+.13*min(1,t*1.4)),.026,.075-.030*t*(t<.6)-.015);an=-1.35+1.62*t;m.feather(a,V(s*np.cos(an)*1.0,0,np.sin(an) if False else -np.cos((t)*1.38)*.95+.0),V(0,1,0),.155+.085*np.sin(np.pi*min(1,t*.8+.2)),.036,w,cv=-.05)
        for i in range(11): t=i/10;m.feather(V(s*(.045+.20*t),.026,.045),V(s*(.10+.16*t),0,-1),V(0,1,0),.165-.012*t,.036,w,cv=.02)
        for r in range(3):
            for i in range(13-r): t=i/12;m.feather(V(s*(.035+.31*t),.031+.003*r,.082-.016*r-.020*t),V(s*(.25+.5*t),0,-1),V(0,1,0),.060+.022*r,.034,w,cv=.06)
        b=[V(s*.03,.022,.075),V(s*.20,.026,.105),V(s*.375,.026,.055)]
        for a,c in zip(b,b[1:]): # leading edge
            d=c-a;A=np.arange(7)/7*2*np.pi;c0=np.stack([a+V(0,np.cos(q)*.010,np.sin(q)*.013) for q in A]);c1=np.stack([c+V(0,np.cos(q)*.007,np.sin(q)*.009) for q in A]);p=np.r_[c0,c1];m.add(p,[[i,(i+1)%7,7+(i+1)%7] for i in range(7)]+[[i,7+(i+1)%7,7+i] for i in range(7)],w(p))
    for i in range(9): a=(i-4)*.105;m.feather(V((i-4)*.007,.0,-.115),V(a,-.04,-1),V(0,1,0),.165-.007*abs(i-4),.030,cv=.02)
    return m.out()
def write(ms,path):
    buf=bytearray();bv=[];ac=[]
    def put(a,t,ct,mm=False):
        while len(buf)%4:buf.append(0)
        bv.append({'buffer':0,'byteOffset':len(buf),'byteLength':a.nbytes});buf.extend(np.ascontiguousarray(a).tobytes());x={'bufferView':len(bv)-1,'componentType':ct,'count':len(a),'type':t}
        if mm:x['min']=a.min(0).tolist();x['max']=a.max(0).tolist()
        ac.append(x);return len(ac)-1
    me=[]
    for n,(P,T,W,C) in ms.items():
        a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]];fn=np.cross(b-a,c-a);N=np.zeros_like(P)
        for k in range(3): np.add.at(N,T[:,k],fn)
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;print(n,len(P),len(T));me.append({'name':n,'primitives':[{'attributes':{'POSITION':put(P.astype('f4'),'VEC3',5126,True),'NORMAL':put(N.astype('f4'),'VEC3',5126),'TEXCOORD_0':put(np.c_[W,C].astype('f4'),'VEC2',5126)},'indices':put(T.astype('u4').ravel(),'SCALAR',5125)}]})
    while len(buf)%4:buf.append(0)
    j=json.dumps({'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':list(range(len(me)))}],'nodes':[{'name':x['name'],'mesh':i} for i,x in enumerate(me)],'meshes':me,'buffers':[{'byteLength':len(buf)}],'bufferViews':bv,'accessors':ac}).encode();j+=b' '*(-len(j)%4);open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(buf))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+bytes(buf))
if __name__=='__main__':
    p=os.environ['S']+'/st/crow_raw.glb';write({'perched':perched(),'flying':flying()},p);o=os.path.join(HERE,'../../studio/crow.glb');subprocess.run([os.environ.get('GLTF_TRANSFORM','gltf-transform'),'draco',p,o,'--quantize-position','13'],stdout=subprocess.DEVNULL);print(os.path.getsize(o)//1024,'KB')
