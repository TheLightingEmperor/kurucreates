"""Packs the baked studio for the browser: studio/studio.glb (then compressed), studio/light0.webp, light1.webp, studio/layout.json."""
import numpy as np,json,struct,os,sys,subprocess
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'../../studio/');S=os.environ['S']
z=np.load(S+'/st/baked.npz',allow_pickle=True);M=json.load(open(S+'/st/mats.json'))
def lin(h): h=h.lstrip('#');c=np.array([int(h[i:i+2],16)/255 for i in(0,2,4)]);return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
RANGE=float(max(np.percentile(z['L0'],99.8),np.percentile(z['L1'],99.8),3.));RANGE=min(RANGE,9.)
enc=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
r=np.random.default_rng(1)
for i,k in enumerate(('L0','L1')):
    a=enc(np.clip(z[k]/RANGE,0,1))*255+r.random(z[k].shape)-.5;im=Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)[::-1]);im.save(OUT+f'light{i}.webp',quality=93,method=6);im.resize((im.width//2,)*2,Image.LANCZOS).save(OUT+f'light{i}-s.webp',quality=90,method=6);print(k,im.size,os.path.getsize(OUT+f'light{i}.webp')//1024,'KB')
buf=bytearray();bv=[];ac=[]
def put(a,t,ct,tgt=None,mm=False,norm=False):
    global buf
    a=np.ascontiguousarray(a)
    while len(buf)%4:buf.append(0)
    d={'buffer':0,'byteOffset':len(buf),'byteLength':a.nbytes}
    if tgt:d['target']=tgt
    bv.append(d);buf.extend(a.tobytes());x={'bufferView':len(bv)-1,'componentType':ct,'count':a.shape[0] if t!='SCALAR' else a.size,'type':t}
    if norm:x['normalized']=True
    if mm:x['min']=a.min(0).tolist();x['max']=a.max(0).tolist()
    ac.append(x);return len(ac)-1
prims={};mats=[]
for k in('L0','L1','V'):
    P,N,U,T=[z[f'{k}_{n}'] for n in 'PNUT'];LM=z[f'{k}_LM'] if k!='V' else None;VL=z['V'] if k=='V' else None
    tm=np.array([('glow' if M[t]['es'] else ('tex_'+(t if not t.startswith('n_') else 'niche') if M[t]['tex'] or M[t]['nrm'] else 'plain')) for t in T]);names=np.unique(tm)
    for b in names:
        q=np.nonzero(tm==b)[0];c=(q[:,None]*3+np.arange(3)).ravel();mt=T[q];col=np.stack([lin(M[t]['color'])*(1 if not M[t]['es'] else 0)+(lin(M[t]['emit'])*min(1,M[t]['es']/14) if M[t]['es'] else 0) for t in np.unique(mt)]);ix={t:i for i,t in enumerate(np.unique(mt))};cc=np.repeat(col[[ix[t] for t in mt]],3,0);orm=np.repeat(np.array([[M[t]['rough'],M[t]['metal']] for t in np.unique(mt)])[[ix[t] for t in mt]],3,0)
        p=np.c_[P[c][:,0],P[c][:,2],-P[c][:,1]];n=np.c_[N[c][:,0],N[c][:,2],-N[c][:,1]]
        A={'POSITION':p,'NORMAL':n}
        if b!='glow': A['COLOR_0']=np.sqrt(cc)
        else:
            lm=np.repeat(mt=='lamp',3);w=P[c][lm];zc=(w[:,2].min()+w[:,2].max())/2;a_=np.arccos(np.clip(-(w[:,2]-zc)/.31,-1,1));f=(.62+.44*np.sin(a_)**1.5)*np.where(np.round(a_/np.pi*72)%2>0,.86,1.) if lm.any() else 1;cc[lm]*=np.reshape(f,(-1,1));A['COLOR_0']=np.sqrt(np.clip(cc,0,1))
        if b.startswith('tex_'): u=U[c].copy();u-=np.floor(u.min(0));A['TEXCOORD_0']=u
        if k!='V' and b!='glow': A['TEXCOORD_1']=np.c_[LM[c][:,0],1-LM[c][:,1]]
        if k=='V' and b!='glow': A['_LIGHT']=np.sqrt(np.clip(VL[c]/RANGE,0,1))
        if b=='plain': A['_ORM']=orm
        # weld identical corners
        key=np.concatenate([np.round(v*(s:={'POSITION':8000,'NORMAL':90,'COLOR_0':200,'TEXCOORD_0':4000,'TEXCOORD_1':16000,'_LIGHT':200,'_ORM':200}[a_])) for a_,v in A.items()],1).astype(np.int32);_,fi,iv=np.unique(key,axis=0,return_index=True,return_inverse=True);iv=iv.ravel()
        at={}
        for a_,v in A.items():
            v=v[fi].astype('f4')
            if a_ in('COLOR_0','_LIGHT'): at[a_]=put((np.clip(v,0,1)*65535+.5).astype('u2') if False else v,'VEC3',5126,34962)
            else: at[a_]=put(v,{2:'VEC2',3:'VEC3'}[v.shape[1]],5126,34962,a_=='POSITION')
        name=f'{k}|{b}';m0=M[mt[0]];mats.append({'name':name,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':1}});prims[name]={'attributes':at,'indices':put(iv.astype('u4'),'SCALAR',5125,34963),'material':len(mats)-1};print(name,len(q),'tris',len(fi),'verts')
g={'asset':{'version':'2.0','generator':'studio'},'scene':0,'scenes':[{'nodes':list(range(len(prims)))}],'nodes':[{'name':n,'mesh':i} for i,n in enumerate(prims)],'meshes':[{'name':n,'primitives':[p]} for n,p in prims.items()],'materials':mats,'buffers':[{'byteLength':len(buf)+(-len(buf)%4)}],'bufferViews':bv,'accessors':ac}
while len(buf)%4:buf.append(0)
j=json.dumps(g).encode();j+=b' '*(-len(j)%4);open(S+'/st/studio_raw.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(buf))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+bytes(buf))
G=os.environ.get('GLTF_TRANSFORM','gltf-transform');subprocess.run([G,'draco',S+'/st/studio_raw.glb',OUT+'studio.glb','--quantize-position','14','--quantize-normal','8','--quantize-color','8','--quantize-texcoord','13','--quantize-generic','8'],stdout=subprocess.DEVNULL);print('studio.glb',os.path.getsize(OUT+'studio.glb')//1024,'KB')
import hashlib,ast;v=hashlib.sha256(open(OUT+'studio.glb','rb').read()+open(OUT+'light0.webp','rb').read()+open(OUT+'light1.webp','rb').read()).hexdigest()[:8];open(OUT+'js/ver.js','w').write(f"// Written by tools/studio/export.py. Geometry, light and layout are baked together, so they are fetched together.\nexport default '{v}';\n");src=open(os.path.join(HERE,'arch.py')).read()
def grab(n): i=src.index('\n'+n+'=')+len(n)+2;return src[i:]
exec(compile('\n'.join(l for l in src.split('\n') if l.startswith(('X,Y0','GX,NW','SCREEN','BOARD','PLINTH'))),'a','exec'));NI=ast.literal_eval(src[src.index('NICHES=')+7:src.index(']\nGX')+1].split('\n',1)[0].split('#')[0]+'\n'+src[src.index('NICHES='):src.index(']\nGX')+1].split('\n',1)[1])
json.dump({'range':RANGE,'room':[X,Y0,Y1,H],'screen':SCREEN,'board':BOARD,'plinth':PLINTH,'niches':[{'id':i,'color':c,'p':[GX,(2.02 if r==0 else .66),-(2.86-q*NP)]} for i,c,q,r in NI],'niche':[NW,NH,ND],'mats':{n:{k:m[k] for k in('color','rough','tex','nrm','ns','rtex')} for n,m in M.items() if (m['tex'] or m['nrm']) and not n.startswith('n_')}},open(OUT+'layout.json','w'),indent=0)
