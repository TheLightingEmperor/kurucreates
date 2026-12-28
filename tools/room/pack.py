"""Packs $S/st/room.npz for the browser: room/light/room.bin (gzip) + warm/cool textures. See room/js/light.js for the reader."""
import numpy as np,json,gzip,os,pickle,hashlib
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'../../room/light/');os.makedirs(OUT,exist_ok=True);S=os.environ['S']
z=np.load(S+'/st/room.npz');M=pickle.load(open(S+'/st/room.pkl','rb'));P=np.fromfile(os.path.join(HERE,'../../_shots/room_P.bin'),'f4').reshape(-1,3);N=np.fromfile(os.path.join(HERE,'../../_shots/room_N.bin'),'f4').reshape(-1,3)
RNG={w:float(np.clip(max(np.percentile(z[f'{k}_{w}'].astype('f4'),99.7) for k in'ABV'),1.5,8)) for w in('warm','cool')}
r=np.random.default_rng(1)
for w in RNG:
    for k in'AB':
        a=np.sqrt(np.clip(z[f'{k}_{w}'].astype('f4')/RNG[w],0,1))*255;a=a+r.random(a.shape)-.5;im=Image.fromarray(np.clip(a+.5,0,255).astype('u1')[::-1]);im.save(OUT+f'{k}-{w}.webp',quality=88,method=6);im.resize((im.width//2,)*2,Image.LANCZOS).save(OUT+f'{k}-{w}-s.webp',quality=86,method=6)
full=np.zeros((len(P),6),'f4');full[z['idx']]=np.c_[np.sqrt(np.clip(z['V_warm'].astype('f4')/RNG['warm'],0,1)),np.sqrt(np.clip(z['V_cool'].astype('f4')/RNG['cool'],0,1))]
q=lambda a:np.clip(a*255+.5,0,255).astype('i4')
# the throw lies so close to the couch that many of its points sit in the couch's own shadow: take the light of its open folds instead
from scipy.spatial import cKDTree
for x in M:
    if (x['path'] or '').endswith('blanket') and x['set']=='V':
        v=slice(x['v0'],x['v1']);p=P[v];_,j=cKDTree(p).query(p,k=90);full[v]=np.sort(full[v][j],1)[:,60:84].mean(1)
heads=[];st={k:[] for k in('back','light','vm','ix','uv')};zig=lambda a:np.where(a<0,-2*a-1,2*a).astype('u4')
for x in M:
    h=[x['id'],x['n'],{'A':1,'B':2,'V':0}[x['set']]]
    if x['set']=='V':
        if x['inst']: h[2]=3;h.append(x['inst']);st['light'].append(q(full[x['v0']:x['v1']].reshape(x['inst'],-1,6).mean(1)))
        else:
            v=np.arange(x['v0'],x['v1']);key=np.round(np.c_[P[v]*2500,N[v]*6]).astype('i4');_,fi,iv=np.unique(key,axis=0,return_index=True,return_inverse=True);f=fi[iv.ravel()];new=f==np.arange(len(v));rank=np.cumsum(new)-1
            back=np.where(new,0,rank+1-rank[f]);st['back'].append(back.astype('u4'));st['light'].append(q(full[v][new]));h.append(int(new.sum()))
    else:
        h+= [len(x['vm']),x['ix'].size];st['vm'].append(zig(np.diff(x['vm'],prepend=0)));st['ix'].append(zig(np.diff(x['ix'].ravel(),prepend=0)));st['uv'].append(np.clip(np.c_[x['uv'][:,0],1-x['uv'][:,1]]*65535+.5,0,65535).astype('i4'))
    heads.append(h)
cat=lambda k:np.concatenate(st[k]) if st[k] else np.zeros(0,'u4')
lt=cat('light');parts=[]
def planes(a,nb):  # byte planes compress far better than whole numbers
    a=a.astype('u4');return b''.join(((a>>(8*b))&255).astype('u1').tobytes() for b in range(nb))
d=np.diff(lt,axis=0,prepend=0)&255          # each value as the step from the one before
uv=cat('uv');du=np.diff(uv,axis=0,prepend=0)&65535
blocks={'back':planes(cat('back'),3),'light':b''.join(d[:,c].astype('u1').tobytes() for c in range(6)),'vm':planes(cat('vm'),3),'ix':planes(cat('ix'),3),'uv':planes(du[:,0],2)+planes(du[:,1],2)}
head=json.dumps({'range':RNG,'meshes':heads,'blocks':{k:len(v) for k,v in blocks.items()}},separators=(',',':')).encode();head+=b' '*(-len(head)%4)
raw=np.uint32(len(head)).tobytes()+head+b''.join(blocks.values());open(OUT+'room.bin','wb').write(gzip.compress(raw,9,mtime=0))
v=hashlib.sha256(b''.join(open(OUT+f,'rb').read() for f in sorted(os.listdir(OUT)))).hexdigest()[:8]
open(os.path.join(HERE,'../../room/js/lightver.js'),'w').write(f"// Written by tools/room/pack.py: geometry and light are fetched as a matching set.\nexport default '{v}';\n")
print(RNG,'raw',len(raw)//1024,'KB',{k:len(gzip.compress(v,9))//1024 for k,v in blocks.items()});[print(f,os.path.getsize(OUT+f)//1024,'KB') for f in sorted(os.listdir(OUT))]
