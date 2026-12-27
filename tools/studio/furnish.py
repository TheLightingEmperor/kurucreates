"""Everything that stands in the studio."""
from bk import *
import arch
from arch import X,Y0,Y1,H,SCREEN,BOARD,PLINTH,GX,niche
def mats():
    mat('boucle','#ffffff',.95,tex='boucle_c',nrm='boucle_n',ns=1.,tile=.32,sheen=.6)
    for n,c in(('rust','#C4552D'),('mari','#E9A21F'),('plum','#5A2B4E'),('sage','#8C9A7B'),('denim','#33456B'),('ink','#241a30')): mat(n,c,.93,tex='linen_c',nrm='linen_n',ns=1.,tile=.32,sheen=.4)
    mat('linen','#ffffff',.95,tex='linen_c',nrm='linen_n',tile=.32);mat('rug','#D9CBB4',1.,tex='rug_c',nrm='rug_n',ns=1.,tile=2.);mat('rug2','#C4552D',1.,tex='rug_c',nrm='rug_n',ns=1.,tile=2.);mat('rug3','#2b2036',1.,tex='rug_c',nrm='rug_n',ns=1.,tile=2.)
    mat('leather','#7a4526',.5,nrm='leather_n',rtex='leather_r',ns=.8,tile=.4);mat('leatherk','#1b181d',.5,nrm='leather_n',rtex='leather_r',ns=.8,tile=.4)
    mat('leaf','#3E6B3A',.5);mat('leafd','#28502f',.42);mat('leafl','#6f9a4e',.55);mat('soil','#3b2a20',1.);mat('stem','#6b5a3c',.8);mat('terra','#B9663F',.8);mat('ceram','#EDE7DB',.32);mat('ceramk','#26212b',.35);mat('ceramg','#6F8F86',.3)
    mat('glass','#cfe3e8',.05,alpha=.22);mat('paper','#F5EFE2',.9);mat('red','#D3301E',.32,clear=.6);mat('redd','#a3210f',.5);mat('aub','#3A2338',.4);mat('lamp','#FFF1DA',.8,emit='#FFD9A0',es=2.2);mat('screenk','#07070a',.12);mat('gold','#D9A441',.25,1);mat('mesh','#26242a',.8);mat('concp','#cfc7bb',.75,tex='concrete_c',nrm='concrete_n',tile=1.6)
    for i,c in enumerate(['#D7301F','#F6AE1C','#2447D8','#1F6B4A','#EFE7D6','#1A1024','#7CC4BE','#F07A6A','#5A2B4E','#C9BBA3','#8a4b2a','#33456B']): mat('bk%d'%i,c,.72)
    mat('kb1','#ECE6DB',.6);mat('kb2','#F6AE1C',.6);mat('sheet','#ffffff',.7);mat('spot','#fff4e2',.5,emit='#FFE2B8',es=12)
def pot(p,r,h,mt='ceram',taper=.78):
    lathe(mt,[(0,0),(r*taper,0),(r*taper+.012,.01),(r,h-.02),(r,h),(r-.025,h),(r-.03,h-.05),(0,h-.05)],p);cyl('soil',r-.03,.01,(p[0],p[1],p[2]+h-.055),bevel=0)
def plant(kind,p,s=1,seed=1):
    r=random.Random(seed);bm=bmesh.new();o=Vector(p)
    if kind=='fig':
        top=[]
        for k in range(3):
            a=k*2.1+r.random();x=[o+Vector((0,0,0)),o+Vector((math.cos(a)*.06,math.sin(a)*.06,.55*s)),o+Vector((math.cos(a)*(.2+.1*k)*s,math.sin(a)*(.2+.1*k)*s,(1.15+.22*k)*s))];tube('stem',x,.012*s,8);top.append(x)
            for i in range(22):
                t=.30+.70*i/21;q=x[1].lerp(x[2],max(0,(t-.35)/.65));b=i*2.4+k;el=.15+.75*t;d=Vector((math.cos(b)*math.cos(el),math.sin(b)*math.cos(el),math.sin(el)));leaf(bm,q,d,(0,0,1),(.29+.08*r.random())*s,.215*s,.55,.10,8)
        put(from_bm(bm),'leafd',smooth=3)
    if kind=='monstera':
        for i in range(15):
            a=i*2.4;h=(.35+.55*r.random())*s;rr=(.18+.32*r.random())*s;e=o+Vector((math.cos(a)*rr,math.sin(a)*rr,h));tube('leafl',[o,o+Vector((math.cos(a)*rr*.35,math.sin(a)*rr*.35,h*.75)),e],.007*s,6);d=Vector((math.cos(a),math.sin(a),-.15));side=d.cross(Vector((0,0,1))).normalized()
            for sgn in(-1,1):
                for j in range(6):
                    t=j/5;b=e+d*(.30*s*t);leaf(bm,b,d*(.45+t*.9)+side*sgn*(1.05-t*.55),(0,0,1),(.20-.10*abs(t-.35))*s,.075*s,.35,.05,4)
        put(from_bm(bm),'leaf',smooth=3)
    if kind=='snake':
        for i in range(16):
            a=i*2.4;rr=.02+.05*r.random();d=Vector((math.cos(a)*.16,math.sin(a)*.16,1));leaf(bm,o+Vector((math.cos(a)*rr,math.sin(a)*rr,0))*s,d,(math.cos(a),math.sin(a),0),(.45+.35*r.random())*s,.062*s,-.0,.22,7)
        put(from_bm(bm),'leaf',smooth=3)
    if kind=='trail':
        for i in range(11):
            a=i*.62-1.1;L=(.3+.55*r.random())*s;pts=[o,o+Vector((math.cos(a)*.10,math.sin(a)*.10,.05)),o+Vector((math.cos(a)*.17,math.sin(a)*.17,-L*.45)),o+Vector((math.cos(a)*.18+r.random()*.05,math.sin(a)*.18,-L))];tube('leafl',pts,.0025,4)
            for j in range(int(L*26)):
                t=j/(L*26);q=pts[1].lerp(pts[2],min(1,t*2)) if t<.5 else pts[2].lerp(pts[3],(t-.5)*2);b=j*2.2;leaf(bm,q,(math.cos(b),math.sin(b),-.5),(0,0,1),.07*s,.05*s,.3,.1,3)
        put(from_bm(bm),'leaf',smooth=3)
    if kind=='branch':
        for i in range(6):
            a=i*1.05;pts=[o,o+Vector((math.cos(a)*.05,math.sin(a)*.05,.3*s)),o+Vector((math.cos(a)*(.12+.1*r.random()),math.sin(a)*(.12+.1*r.random()),(.5+.3*r.random())*s))];tube('stem',pts,.0035,5)
            for j in range(9): t=.3+.7*j/8;q=pts[1].lerp(pts[2],(t-.3)/.7);b=j*2.4+i;leaf(bm,q,(math.cos(b),math.sin(b),.6),(0,0,1),.075,.03,.2,.1,3)
        put(from_bm(bm),'sage',smooth=3)
def books(x0,x1,y,z,depth=.2,hmax=.27,seed=0,axis='y'):
    r=random.Random(seed);t=x0
    while t<x1-.03:
        w=r.uniform(.016,.045);h=r.uniform(.17,hmax);d=r.uniform(depth*.72,depth);c='bk%d'%r.randrange(12);lean=0
        if t+w>x1:break
        P=(lambda a,b:(b,a)) if axis=='y' else(lambda a,b:(a,b));px=P(t+w/2,y);box(c,(d,w-.002,h) if axis=='y' else(w-.002,d,h),(*px,z),.003,seg=1);box('paper',((d-.012,w-.008,h-.012) if axis=='y' else(w-.008,d-.012,h-.012)),(px[0]-(.008 if axis=='y' else 0),px[1]+(0 if axis=='y' else .008),z+.006),0)
        t+=w+.001
        if r.random()<.06:t+=r.uniform(.03,.12)
def stack(p,n,seed=1,s=(.24,.17)):
    r=random.Random(seed);z=p[2]
    for i in range(n): h=r.uniform(.018,.04);a=r.uniform(-.25,.25);box('bk%d'%r.randrange(12),(s[0]-i*.012,s[1]-i*.008,h),(p[0],p[1],z),.003,rot=(0,0,a),seg=1);z+=h
    return z
def sofa():
    x,y=-2.35,.62;L=3.0;D=1.02
    box('black',(D-.16,L-.16,.07),(x,y,0),.01)
    cushion('boucle',(D,L,.24),(x,y,.065),puff=.12,wr=.003,n=18)
    for i in(-1,0,1): cushion('boucle',(D-.20,(L-.44)/3-.006,.20),(x-.09,y+i*(L-.44)/3,.27),puff=.24,wr=.006,seed=i+3)
    for i in(-1,0,1): cushion('boucle',(.27,(L-.44)/3-.01,.43),(x+.30,y+i*(L-.44)/3,.41),rot=(0,.17,0),puff=.34,wr=.010,seed=i+8)
    for s in(-1,1): cushion('boucle',(D,.23,.56),(x,y+s*(L/2-.115),.10),puff=.24,wr=.005,seed=s+12)
    cushion('boucle',(.20,L,.60),(x+D/2-.10,y,.10),puff=.20,wr=.004,seed=20,n=18)
    for (dy,c,a,b,sz) in((-1.02,'rust',.25,.35,.46),(-.70,'mari',.35,-.15,.42),(1.03,'plum',.25,-.3,.46)): cushion(c,(.15,sz,sz),(x+.06,y+dy,.46),rot=(b,.42+a*.2,a*.3),puff=.62,wr=.010,seed=int(dy*10)+40)
    # a throw over the arm
    bm=bmesh.new();g=[]
    for i in range(29):
        for j in range(13):
            u=i/28-.5;v=j/12;xx=u*.62;prof=[(-.21,.12),(-.155,.42),(-.12,.662),(0,.688),(.12,.662),(.15,.40),(.17,.14)];t=v*6;k=min(5,int(t));f=t-k;yy=prof[k][0]*(1-f)+prof[k+1][0]*f;zz=prof[k][1]*(1-f)+prof[k+1][1]*f;zz+=.006*math.sin(u*46+v*4);yy+=(.012*math.sin(u*38+1)+.01*math.sin(u*17))*(1 if v>.7 else -1 if v<.3 else 0);g.append(bm.verts.new((xx,yy,zz)))
    for i in range(28):
        for j in range(12): bm.faces.new((g[i*13+j],g[(i+1)*13+j],g[(i+1)*13+j+1],g[i*13+j+1]))
    put(from_bm(bm),'mari',(x-.02,y+L/2-.115,0),smooth=3,solid=.012)
def lounge():
    x,y=-3.05,.62;box('rug',(3.5,4.3,.018),(x+.15,y,0),.008);box('rug2',(3.5,.10,.019),(x+.15,y-1.72,0),.004);box('rug3',(3.5,.035,.019),(x+.15,y-1.60,0),.004);box('rug2',(3.5,.10,.019),(x+.15,y+1.72,0),.004);box('rug3',(3.5,.035,.019),(x+.15,y+1.60,0),.004)
    for (tx,ty,r,h) in((-3.62,.28,.46,.36),(-3.42,1.12,.32,.44)):
        lathe('stone',[(0,h-.045),(r-.01,h-.045),(r,h-.035),(r,h-.008),(r-.008,h),(0,h)],(tx,ty,.018),n=56);lathe('stone',[(0,0),(r*.52,0),(r*.52,.02),(r*.42,.06),(r*.42,h-.045)],(tx,ty,.018),n=40)
    z=.378;z2=stack((-3.70,.12,z),3,4);cyl('brass',.035,.05,(-3.70,.12,z2),n=24)
    lathe('ceramg',[(0,0),(.06,0),(.10,.05),(.11,.12),(.07,.20),(.035,.24),(.04,.27),(.032,.27),(.028,.235),(0,.2)],(-3.42,.46,z));plant('branch',(-3.42,.46,z+.24),1.0,3)
    box('screenk',(.05,.17,.014),(-3.86,.42,z),.006,rot=(0,0,.3));lathe('ceram',[(0,0),(.09,0),(.13,.045),(.125,.045),(.085,.012),(0,.012)],(-3.40,1.12,.458))
    for i in range(5): sph('rust' if i%2 else 'mari',.034,(-3.40+math.cos(i*1.25)*.055*(i>0),1.12+math.sin(i*1.25)*.055*(i>0),.49+(.03 if i==0 else 0)),n=16)
    # the lantern
    px,py,pz=-3.42,-1.42,2.70;pts=[]
    for i in range(73):
        t=i/72;a=t*math.pi;pts.append((max(.06,.38*math.sin(a)**.85)-.0035*(i%2),-.31*math.cos(a)))
    lathe('lamp',pts,(px,py,pz),n=56,smooth=.2);rod('black',(px,py,pz+.29),(px,py,H),.004);cyl('black',.05,.025,(px,py,H-.025));point((px,py,pz-.5),26,'#FFD9A8',.25)
    # a reading lamp behind the sofa
    lx,ly=-1.62,2.05;cyl('black',.15,.02,(lx,ly,0));rod('black',(lx,ly,.02),(lx,ly,1.52),.009);tube('black',[(lx,ly,1.52),(lx-.10,ly,1.66),(lx-.34,ly-.03,1.62)],.008);lathe('brass',[(.0,.10),(.03,.10),(.10,.0),(.096,.0),(.026,.092),(0,.092)],(lx-.36,ly-.03,1.50));spot((lx-.36,ly-.03,1.52),(-2.4,1.7,.4),24,'#FFCF94',1.7,.8)
def cinema():
    sy=SCREEN['y'];x=-X+.09;box('walnut',(.40,3.9,.05),(x+.20,sy,.52),.006);box('walnut',(.40,3.9,.05),(x+.20,sy,.26),.006);box('black',(.36,3.86,.21),(x+.19,sy,.31),.003)
    for i in range(78): box('walnutv',(.018,.026,.21),(x+.392,sy-1.91+i*.0496,.31),.003,seg=1)
    box('halo',(.01,3.7,.008),(x+.33,sy,.254),0);z=.57
    for s in(-1,1): # tall speakers
        yy=sy+s*2.32;box('walnut',(.30,.21,1.02),(x+.22,yy,.03),.012);box('black',(.012,.19,.98),(x+.374,yy,.05),.004)
        for zz,r in((.88,.030),(.68,.068),(.48,.068),(.28,.068)):
            lathe('alu',[(r+.010,0),(r+.010,.006),(r,.008)],(x+.378,yy,zz),rot=(0,math.pi/2,0));lathe('rubber',[(r,.007),(r*.85,.011),(r*.7,.002),(r*.25,-.012),(0,.002)],(x+.378,yy,zz),rot=(0,math.pi/2,0))
        for a in(-1,1): cyl('black',.012,.03,(x+.22,yy+a*.07,0),n=12)
    # on the shelf: a clapperboard, two reels, lenses
    with at((x+.20,sy-1.45,z),rz=.18): box('black',(.012,.30,.20),(0,0,0),.003,rot=(0,-.16,0));box('white',(.014,.30,.03),(-.030,0,.198),.002,rot=(0,-.16,0));box('white',(.014,.30,.03),(-.036,.012,.236),.002,rot=(-.22,-.16,0))
    for (dy,zz) in((-1.05,0),(-1.05,.028)): reel((x+.20,sy+dy,z+zz),.13)
    for i,(dy,r,h) in enumerate(((1.02,.036,.085),(1.14,.044,.115),(1.28,.040,.07))): lathe('black',[(0,0),(r*.9,0),(r*.9,h*.3),(r,h*.34),(r,h*.62),(r*.94,h*.66),(r*.94,h*.9),(r*.98,h),(r*.86,h),(r*.7,h-.012),(0,h-.02)],(x+.20,sy+dy,z));lathe('red' if i==1 else 'brass',[(r*1.004,h*.70),(r*1.004,h*.735)],(x+.20,sy+dy,z))
    sph('screenk',.03,(x+.2,sy+1.14,z+.092),(1,1,.35))
    z3=stack((x+.21,sy+1.62,z),4,9,(.22,.28))
    camera_rig((-4.05,-1.55,0),.72)
def reel(p,r):
    holes=[rrect(.001,.001,.0004)]
    h=[[(math.cos(a+k*TAU/5)*r*.58+math.cos(b/10*TAU)*r*.20,math.sin(a+k*TAU/5)*r*.58+math.sin(b/10*TAU)*r*.20) for b in range(10)] for a in(0,) for k in range(5)];o=[(math.cos(i/48*TAU)*r,math.sin(i/48*TAU)*r) for i in range(48)]
    plate('alu',o,h,.003,p);plate('alu',o,h,.003,(p[0],p[1],p[2]+.020));cyl('black',r*.86,.017,(p[0],p[1],p[2]+.003),n=40,bevel=0);cyl('alu',r*.18,.026,p,n=20)
def camera_rig(p,a):
    with at(p,rz=a):
        for i in range(3):
            b=i*TAU/3+.5;c,s=math.cos(b),math.sin(b);rod('black',(c*.52,s*.52,.02),(c*.05,s*.05,1.12),.013);rod('alu',(c*.36,s*.36,.38),(c*.16,s*.16,.86),.018);sph('rubber',.022,(c*.52,s*.52,.02),n=12)
        cyl('black',.055,.07,(0,0,1.10));box('black',(.13,.10,.06),(0,0,1.17),.01);rod('black',(-.06,0,1.19),(-.42,.03,1.02),.009);cyl('rubber',.015,.12,(-.42,.03,.98),n=12,rot=(0,-1.1,0))
        box('black',(.24,.13,.15),(-.02,0,1.24),.012);box('mesh',(.10,.11,.11),(-.19,0,1.26),.008);cyl('black',.052,.17,(.10,0,1.315),rot=(0,math.pi/2,0));cyl('black',.062,.05,(.24,0,1.315),rot=(0,math.pi/2,0),r2=.070);sph('screenk',.055,(.27,0,1.315),(.3,1,1));box('black',(.012,.17,.13),(.305,0,1.25),.004);box('alu',(.20,.02,.02),(0,0,1.44),.005);rod('alu',(-.08,0,1.39),(-.08,0,1.45),.008);rod('alu',(.08,0,1.39),(.08,0,1.45),.008);box('screenk',(.02,.15,.09),(-.02,.16,1.36),.005,rot=(0,0,.5));cyl('red',.006,.004,(-.05,-.066,1.36),rot=(math.pi/2,0,0),n=12)
def board():
    b=BOARD;x,y,z=b['x'],b['y'],b['z'];w,h=b['w'],b['h'];o=rrect(w+.14,h+.14,.03);i=rrect(w,h,.008);plate('black',o,[i],.13,(x,Y1-.002,z),(math.pi/2,0,0),bevel=.004);box('void',(w,.02,h),(x,Y1-.03,z-h/2),0)
    sideboard(x,Y1-.25)
    area((x,Y1-.42,z+h/2+.5),(-.75,0,0),(w*.9,.05),9,'#FFE2BC')
def sideboard(x,y):
    """an espresso corner under the board"""
    w=2.5;t=.74;box('oakb',(w,.44,.52),(x,y,.20),.005);box('oakb',(w+.02,.46,.024),(x,y,t-.022),.004)
    for i in range(1,5): box('void',(.004,.004,.50),(x-w/2+i*w/5,y-.2205,.21),0)
    for i in range(5): cyl('brass',.010,.018,(x-w/2+(i+.5)*w/5+(.19 if i%2==0 else -.19),y-.22,.50),rot=(math.pi/2,0,0),n=18)
    for s in(-1,1): box('black',(.03,.38,.20),(x+s*(w/2-.22),y,0),.003)
    # the machine
    with at((x+.62,y+.02,t)):
        box('alu',(.34,.30,.035),(0,0,.012),.006);box('white',(.34,.17,.30),(0,.065,.045),.02,seg=4);box('white',(.34,.30,.10),(0,0,.27),.02,seg=4);box('alu',(.30,.12,.010),(0,-.085,.047),.002)
        for i in range(9): box('void',(.012,.10,.002),(-.12+i*.03,-.085,.0565),0)
        for s in(-1,1): cyl('chrome',.034,.045,(s*.075,-.085,.225),n=28);cyl('chrome',.036,.016,(s*.075,-.085,.208),n=28);rod('chrome',(s*.075,-.12,.216),(s*.075,-.155,.212),.007);rod('walnut',(s*.075,-.155,.212),(s*.075,-.255,.200),.013);cyl('chrome',.006,.022,(s*.075,-.085,.186),n=10)
        tube('chrome',[(.155,-.10,.27),(.168,-.13,.20),(.172,-.14,.11),(.165,-.15,.08)],.004,8);cyl('black',.016,.02,(0,-.155,.31),rot=(math.pi/2,0,0),n=20);lathe('alu',[(0,0),(.022,0),(.022,.004),(0,.006)],(-.08,-.151,.32),rot=(math.pi/2,0,0),n=24)
        for i in range(6): lathe('ceram' if i%2 else 'rust' if False else 'ceram',[(0,0),(.020,0),(.034,.030),(.036,.048),(.032,.048),(.018,.006),(0,.006)],(-.12+(i%3)*.095,.02+(i//3)*.085,.372),n=24)
    with at((x+.93,y+.03,t)): box('black',(.13,.16,.20),(0,0,0),.015);lathe('glass' if False else 'ceramk',[(.045,.20),(.062,.33),(.066,.345),(0,.35)],(0,0,0),n=28);cyl('chrome',.02,.05,(0,-.09,.13),rot=(.5,0,0),n=16)
    lathe('ceramg',[(0,0),(.07,0),(.075,.01),(.06,.16),(.045,.19),(.05,.20),(0,.205)],(x+.28,y+.05,t));tube('ceramg',[(x+.22,y+.05,t+.16),(x+.15,y+.05,t+.13),(x+.16,y+.05,t+.05),(x+.215,y+.05,t+.03)],.007,8);tube('ceramg',[(x+.335,y+.05,t+.06),(x+.39,y+.05,t+.12),(x+.42,y+.05,t+.165)],.008,8)
    for i in range(3): mug((x+.04-i*.10,y-.10+.03*(i%2),t),('ceram','ceramk','rust')[i])
    stack((x-.44,y+.02,t),4,61,(.27,.20));pot((x-.98,y+.02,t),.095,.15,'ceram');plant('trail',(x-.98,y-.02,t+.14),.85,9);plant('snake',(x-.98,y+.02,t+.08),.5,19)
    with at((x-.44,y+.02,t+.13)): cyl('brass',.045,.012,(0,0,0),n=30);lathe('paper',[(.02,.012),(.02,.10),(.0,.10)],(0,0,0),n=20)
def desk():
    x,y=-.05,3.16;w,d=2.5,.86;z=.735
    plate('walnut',rrect(w,d,.09),[],.036,(x,y,z-.036),bevel=.004)
    for s in(-1,1):
        for t in(-1,1): rod('black',(x+s*(w/2-.17),y+t*(d/2-.12),0),(x+s*(w/2-.26),y+t*(d/2-.16),z-.036),.017)
        rod('black',(x+s*(w/2-.215),y-d/2+.14,z-.08),(x+s*(w/2-.215),y+d/2-.14,z-.08),.010)
    box('walnut',(.46,.42,.10),(x+.62,y+.1,z-.137),.004);box('brass',(.10,.008,.008),(x+.62,y-.115,z-.092),.002)
    box('leatherk',(.86,.36,.004),(x+.10,y+.14,z),.002)
    # ultrawide, seen from behind: worth looking at too
    with at((x+.10,y-.18,z)):
        n=20;bm=bmesh.new();fr=[];W2,Hh=1.10,.36
        for i in range(n+1): u=(i/n-.5)*W2;c=-(u*u)*.32+.0;fr.append((u,c))
        for off,mt,dz in((-.018,'alu',0),(.004,'screenk',.006)):
            bm=bmesh.new();a=[bm.verts.new((u,c+off,.13+dz)) for u,c in fr];b=[bm.verts.new((u,c+off,.13+Hh-dz)) for u,c in fr]
            for i in range(n): bm.faces.new((a[i],a[i+1],b[i+1],b[i]))
            put(from_bm(bm),mt,solid=.022 if mt=='alu' else .004,smooth=1.)
        box('alu',(.20,.035,.16),(0,-.045,.23),.012);box('alu',(.05,.02,.30),(0,-.052,.01),.006,rot=(.12,0,0));box('alu',(.26,.19,.010),(0,.0,0),.004);box('halo',(.44,.004,.006),(0,-.031,.31),0)
    keyboard((x+.08,y+.20,z+.004));box('kb1',(.062,.105,.030),(x+.42,y+.20,z+.004),.014,seg=4)
    # laptop, open towards the room
    with at((x-.86,y-.04,z),rz=.32):
        box('alu',(.34,.235,.014),(0,0,0),.006);box('black',(.29,.10,.002),(0,.045,.0135),.001);box('alu',(.34,.010,.225),(0,.118,.012),.004,rot=(-.24,0,0))
    mug((x+.78,y-.10,z),'ceramk');stack((x+.98,y+.20,z),3,22,(.25,.18));plant_small((x+1.02,y+.18,z+.09));headphones((x-.50,y+.24,z))
    # a desk lamp
    lx,ly=x-1.08,y+.22;cyl('brass',.075,.014,(lx,ly,z));rod('brass',(lx,ly,z+.01),(lx+.05,ly,z+.42),.006);rod('brass',(lx+.05,ly,z+.42),(lx+.36,ly-.06,z+.52),.006);sph('brass',.012,(lx+.05,ly,z+.42),n=14);lathe('brass',[(0,.06),(.022,.06),(.062,0),(.059,0),(.02,.054),(0,.054)],(lx+.38,ly-.065,z+.465));cyl('spot',.045,.004,(lx+.38,ly-.065,z+.468),n=20,bevel=0);spot((lx+.38,ly-.065,z+.46),(lx+.40,ly-.08,z),7,'#FFCF94',1.9,.6)
    chair((x+.10,y+.80,0),.12)
def keyboard(p):
    x,y,z=p;box('black',(.33,.125,.016),p,.006);r=random.Random(4)
    for j in range(5):
        i=0;c=0
        while c<15:
            w=1 if not(j==0 and c==4) else 6;c2=c+w;mt='kb2' if(j,c) in((4,0),(2,14)) else('ink' if(c<1 or c2>14) else 'kb1');box(mt,(.0205*w-.003,.018,.009),(x-.154+.0205*(c+w/2),y-.044+j*.0215,z+.014+j*.0015),.0025,seg=1);c=c2
def mug(p,mt): lathe(mt,[(0,0),(.036,0),(.040,.004),(.040,.092),(.0365,.092),(.036,.01),(0,.01)],p);tube(mt,[(p[0]+.039,p[1],p[2]+.074),(p[0]+.068,p[1],p[2]+.066),(p[0]+.066,p[1],p[2]+.03),(p[0]+.039,p[1],p[2]+.022)],.0055,8);cyl('leather',.036,.001,(p[0],p[1],p[2]+.08),bevel=0)
def plant_small(p): pot(p,.055,.09,'terra');plant('snake',(p[0],p[1],p[2]+.04),.32,5)
def headphones(p):
    x,y,z=p;cyl('walnut',.05,.012,p);rod('walnut',(x,y,z+.012),(x,y,z+.25),.009);tube('black',[(x-.085,y,z+.13),(x-.075,y,z+.24),(x,y,z+.285),(x+.075,y,z+.24),(x+.085,y,z+.13)],.008,10)
    for s in(-1,1): cyl('leatherk',.040,.032,(x+s*.072-.016,y,z+.11),rot=(0,math.pi/2,0));cyl('alu',.030,.036,(x+s*.076-.018,y,z+.11),rot=(0,math.pi/2,0))
def chair(p,a):
    with at(p,rz=a):
        for i in range(5):
            b=i*TAU/5+.3;c,s=math.cos(b),math.sin(b);rod('alu',(0,0,.10),(c*.31,s*.31,.075),.016);cyl('rubber',.028,.022,(c*.31-s*.011,s*.31+c*.011,.028),rot=(math.pi/2,0,b),n=18)
        cyl('black',.028,.34,(0,0,.09));cyl('black',.05,.05,(0,0,.40));cushion('leatherk',(.50,.48,.085),(0,0,.44),puff=.3,wr=.003);cushion('mesh',(.46,.055,.60),(0,.25,.60),rot=(-.14,0,0),puff=.3,wr=.002);rod('black',(0,.10,.43),(0,.30,.62),.018)
        for s in(-1,1): rod('black',(s*.24,.05,.45),(s*.29,.05,.66),.012);box('leatherk',(.07,.26,.03),(s*.29,.0,.66),.012)
def plinth():
    x,y,h=PLINTH;cyl('concp',1.30,h-.03,(x,y,.03),n=96,bevel=.008);cyl('black',1.24,.03,(x,y,0),n=96,bevel=0);lathe('halo',[(1.262,.012),(1.262,.024)],(x,y,0),n=96);cyl('black',1.10,.006,(x,y,h),n=96,bevel=.002)
    with group('ghost'): # stands in for the scrambler while the light is baked
        with at((x,y,h+.006),rz=arch_yaw()):
            for yy in(-.84,.72): cyl('rubber',.40,.16,(-.08,-yy,.40),rot=(0,math.pi/2,0),n=28)
            box('steel',(.30,.80,.42),(0,0,.30),.05);box('steel',(.24,.95,.20),(0,-.25,.80),.06);rod('steel',(-.4,.33,1.2),(.4,.33,1.2),.02);box('steel',(.22,.26,.9),(0,.62,.35),.05)
def arch_yaw(): return math.pi+.62   # which way the bike points
def shelf():
    x=-X;y0,y1=-5.55,-2.25;d=.34
    for y in(y0,(y0+y1)/2-.55,(y0+y1)/2+.55,y1): box('black',(d,.025,2.7),(x+d/2,y,0),.002)
    zs=(.06,.62,1.14,1.62,2.10,2.68)
    for z in zs: box('oakb',(d,y1-y0+.025,.035),(x+d/2,(y0+y1)/2,z),.003)
    box('walnut',(.012,y1-y0,2.62),(x+.012,(y0+y1)/2,.06),0)
    cols=[(y0+.03,(y0+y1)/2-.57),((y0+y1)/2-.53,(y0+y1)/2+.53),((y0+y1)/2+.57,y1-.03)];cx=x+.19
    for k,z in enumerate(zs[:-1]): box('led',(.012,y1-y0-.06,.006),(x+.03,(y0+y1)/2,zs[k+1]-.008),0);area((x+.05,(y0+y1)/2,zs[k+1]-.02),(0,-.5,0),(.03,y1-y0-.1),3.4,'#FFD7A0')
    Z=[z+.035 for z in zs]
    books(cols[0][0],cols[0][0]+.62,cx,Z[1],seed=1);books(cols[1][0]+.35,cols[1][1]-.05,cx,Z[1],seed=2);books(cols[2][0],cols[2][1]-.35,cx,Z[1],seed=3);books(cols[0][0]+.4,cols[0][1],cx,Z[2],seed=4);books(cols[2][0]+.1,cols[2][1],cx,Z[2],seed=5);books(cols[1][0],cols[1][0]+.5,cx,Z[3],seed=6);books(cols[0][0],cols[0][0]+.45,cx,Z[4],seed=7);books(cols[2][0]+.45,cols[2][1],cx,Z[3],seed=8)
    # records along the bottom, a turntable, and things worth keeping
    r=random.Random(3);y=cols[0][0]
    while y<cols[1][1]-.05:
        if cols[0][1]-.04<y<cols[1][0]: y=cols[1][0]+.004
        box('bk%d'%r.randrange(12),(.30,.004+r.random()*.003,.305),(x+.18,y,Z[0]),0,rot=(r.uniform(-.03,.05),0,0));y+=.0085
    ty=(cols[1][0]+cols[1][1])/2;box('walnut',(.30,.42,.09),(x+.18,ty,Z[2]),.008);cyl('alu',.145,.014,(x+.17,ty-.03,Z[2]+.09),n=48);cyl('rubber',.142,.004,(x+.17,ty-.03,Z[2]+.104),n=48);cyl('mari',.05,.001,(x+.17,ty-.03,Z[2]+.108),n=30,bevel=0);rod('alu',(x+.27,ty+.16,Z[2]+.125),(x+.20,ty+.03,Z[2]+.118),.004);cyl('alu',.016,.045,(x+.27,ty+.16,Z[2]+.09),n=16)
    box('black',(.13,.17,.11),(x+.20,cols[1][0]+.14,Z[1]),.012);cyl('black',.038,.07,(x+.265,cols[1][0]+.14,Z[1]+.055),rot=(0,math.pi/2,0));lathe('alu',[(.040,0),(.040,.008)],(x+.33,cols[1][0]+.14,Z[1]+.055),rot=(0,math.pi/2,0));sph('screenk',.030,(x+.332,cols[1][0]+.14,Z[1]+.055),(.3,1,1),n=20)
    lathe('ceramk',[(0,0),(.05,0),(.085,.07),(.075,.17),(.03,.23),(.03,.29),(.024,.29),(0,.22)],(cx,cols[0][0]+.2,Z[2]));lathe('ceram',[(0,0),(.07,0),(.10,.06),(.09,.12),(.06,.15),(.054,.15),(0,.05)],(cx,cols[2][0]+.2,Z[3]));sph('mari',.075,(cx,cols[1][1]-.12,Z[3]+.075));sph('red',.045,(cx+.02,cols[1][1]-.27,Z[3]+.045))
    pot((cx,cols[2][0]+.30,Z[4]),.09,.14,'ceramg');plant('trail',(cx+.02,cols[2][0]+.30,Z[4]+.13),1.,4);pot((cx,cols[0][1]-.22,Z[3]),.07,.11,'terra');plant('snake',(cx,cols[0][1]-.22,Z[3]+.05),.42,8);books(cols[1][0],cols[1][1]-.55,cx,Z[4],seed=9);stack((cx,cols[1][1]-.25,Z[4]),4,31,(.2,.26));stack((cx,cols[2][1]-.17,Z[1]),4,33,(.2,.24))
    for i in range(3): box('black',(.03,.16-.0*i,.21),(x+.10+i*.0,cols[0][0]+.62+i*.17,Z[3]),.004,rot=(0,-.12,0));box('paper',(.004,.125,.17),(x+.116,cols[0][0]+.62+i*.17,Z[3]+.022),0,rot=(0,-.12,0))
    guitar((-4.62,-2.05,0))
def guitar(p):
    with at(p,rz=-.95):
        for s in(-1,1): rod('black',(s*.16,-.10,0),(0,.02,.38),.008)
        rod('black',(0,.20,0),(0,.02,.38),.008)
        with at((0,-.03,.12),rx=-.17):
            o=[];K=[(0,0),(.13,.0),(.19,.07),(.17,.17),(.13,.24),(.155,.33),(.17,.42),(.11,.44),(.07,.37),(.03,.36),(-.03,.36),(-.06,.39),(-.10,.41),(-.14,.36),(-.125,.25),(-.165,.17),(-.18,.07),(-.12,.0)]
            n=len(K)
            for i in range(n):
                a,b,c,d=[Vector((*K[(i+j-1)%n],0)) for j in range(4)]
                for t in(0,.25,.5,.75): q=.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3);o.append((q.x,q.y))
            plate('red',o,[],.042,(0,.021,0),(math.pi/2,0,0),bevel=.008);plate('white',[(a*.72+.01,b*.62+.08) for a,b in o],[],.003,(0,-.021,0),(math.pi/2,0,0));box('oakb',(.052,.022,.60),(0,-.012,.30),.006);box('ink',(.050,.006,.56),(0,-.026,.32),.001);box('oakb',(.075,.016,.16),(0,-.008,.90),.012,rot=(.08,0,0))
            for i in range(19): box('alu',(.050,.002,.0018),(0,-.030,.34+.54*(1-2**(-i/12))/(1-2**(-19/12))),0)
            for i in range(6): rod('chrome',(-.018+i*.0072,-.033,.09),(-.016+i*.0064,-.033,.88),.0006,n=4)
            for zz in(.13,.20,.27): box('black',(.072,.010,.024),(0,-.028,zz),.004)
            for i in range(3): cyl('chrome',.010,.014,(.085+i*.012,-.024,.10+i*.045),rot=(math.pi/2,0,0),n=16);cyl('chrome',.006,.03,(-.045,-.005,.86+i*.045),rot=(0,-math.pi/2,0),n=10);cyl('chrome',.006,.03,(.045,-.005,.86+i*.045),rot=(0,math.pi/2,0),n=10)
def entrance():
    dx=2.3;y=Y0;box('aub',(.98,.05,2.49),(dx,y-.05,.005),.004);
    for i in range(5): box('ink',(.004,.004,2.44),(dx-.32+i*.16,y-.024,.03),0)
    box('brass',(.02,.05,.42),(dx+.38,y+.03,.92),.006);[rod('brass',(dx+.38,y-.03,z),(dx+.38,y+.03,z),.006) for z in(.98,1.28)];box('black',(.05,.12,2.54),(dx-.515,y-.0,0),.003);box('black',(.05,.12,2.54),(dx+.515,y-.0,0),.003);box('black',(1.08,.12,.05),(dx,y-.0,2.5),.003)
    words()
    box('rug3',(1.0,.62,.016),(dx,y+.55,0),.006);box('rug2',(1.0,.03,.017),(dx,y+.30,0),0);box('rug2',(1.0,.03,.017),(dx,y+.80,0),0)
    # the letter box
    lx,ly,lz=X-.02,-3.12,1.02;letterbox((lx,ly,lz))
    # the sheet of sixteen, framed
    fy,fz,fw,fh=-4.42,1.62,1.36,1.70;plate('black',rrect(fw+.10,fh+.10,.006),[rrect(fw,fh,.003)],.045,(X,fy,fz),(math.pi/2,0,-math.pi/2),bevel=.002);box('paper',(.006,fw,fh),(X-.012,fy,fz-fh/2),0)
    # a bench, a helmet, sneakers, an umbrella
    by=-4.42;box('oakb',(.38,1.5,.05),(X-.24,by,.42),.008);[box('black',(.32,.03,.42),(X-.24,by+s*.62,0),.004) for s in(-1,1)];cushion('leather',(.36,.95,.05),(X-.24,by+.22,.468),puff=.2,wr=.002)
    helmet((X-.26,by-.52,.47));[shoe((X-.30+.0,by+.30+i*.13,.0),.15*(1 if i else -1)+math.pi) for i in range(2)]
    for i,yy in enumerate((-2.42,-2.26,-2.10)): cyl('brass',.012,.06,(X-.0,yy,1.72),rot=(0,-math.pi/2,0),n=16);sph('brass',.018,(X-.065,yy,1.72),n=16)
    # plants by the door
    pot((3.55,-5.35,0),.21,.40,'ceramk');plant('monstera',(3.55,-5.35,.36),1.15,11)
def words():
    """films, forms & agents: solid oak letters standing off the wall, lit from behind"""
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    f=instantiateVariableFont(TTFont(os.path.join(HERE,'../../site/fonts/anek-latin.woff2')),{'wght':700,'wdth':100});gs=f.getGlyphSet();cm=f.getBestCmap();k=.98/f['head'].unitsPerEm
    from fontTools.ttLib.removeOverlaps import removeOverlaps;removeOverlaps(f,[cm[ord(c)] for c in set('films,forms&agents')]);gs=f.getGlyphSet()
    def area2(l): return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(l,l[1:]+l[:1]))/2
    for row,(txt,z) in enumerate((('films, forms',1.86),('& agents',1.00))):
        x=1.35
        for ch in txt:
            g=gs[cm[ord(ch)]] if ord(ch) in cm else None;w=g.width*k
            if ch!=' ':
                p=DecomposingRecordingPen(gs);g.draw(p);loops=[];cur=[]
                for op,a in p.value:
                    if op=='moveTo':cur=[a[0]]
                    elif op=='lineTo':cur.append(a[0])
                    elif op=='qCurveTo':
                        pts=list(a);s0=cur[-1]
                        for i in range(len(pts)-1):
                            c=pts[i];e=pts[i+1] if i==len(pts)-2 else((pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
                            for t in(.2,.4,.6,.8,1):cur.append(tuple((1-t)**2*s0[q]+2*(1-t)*t*c[q]+t*t*e[q] for q in(0,1)))
                            s0=e
                    elif op=='closePath':
                        q=[(u*k,v*k) for u,v in cur];q=[a for a,b in zip(q,q[1:]+q[:1]) if abs(a[0]-b[0])+abs(a[1]-b[1])>1e-5];loops.append(q)
                loops.sort(key=lambda l:-abs(area2(l)));outs=[l for l in loops if area2(l)*area2(loops[0])>0];ins=[l for l in loops if area2(l)*area2(loops[0])<0]
                for o in outs:
                    bx=[min(a[0] for a in o),max(a[0] for a in o)];h=[i for i in ins if bx[0]<=i[0][0]<=bx[1]]
                    plate('oakb',o,h,.045,(x,Y0+.085,z),(math.pi/2,0,math.pi),bevel=.002)
            x-=w
    area((-1.1,Y0+.05,2.06),(math.pi/2,0,0),(4.8,.06),22,'#FFC98A');area((-.3,Y0+.05,1.20),(math.pi/2,0,0),(3.2,.06),15,'#FFC98A')
def letterbox(p):
    x,y,z=p
    with at((x-.0,y,z),rz=math.pi):  # faces −x into the room: local +x is out
        box('red',(.20,.36,.62),(.10,0,0),.03,seg=4);lathe('red',[(.215,0),(.215,.02),(.19,.05),(.10,.085),(0,.095)],(.10,0,.61),n=40);box('redd',(.02,.30,.050),(.205,0,.50),.006);box('void',(.012,.24,.020),(.213,0,.515),.003);box('red',(.05,.30,.012),(.215,0,.55),.004);box('white',(.004,.20,.18),(.2015,0,.24),.002);box('brass',(.006,.03,.045),(.203,.12,.12),.004);[box('redd',(.004,.30,.006),(.2015,0,zz),.001) for zz in(.44,.10)]
        for i in range(2): box('paper',(.13,.20,.0035),(.235,.005,.523+i*.004),0,rot=(0,.10-.05*i,.05*i))
def helmet(p):
    x,y,z=p;lathe('mari',[(.10,.02),(.125,.05),(.135,.12),(.125,.19),(.085,.245),(.03,.262),(0,.264)],p,n=44,);sph('screenk',.128,(x-.018,y,z+.135),(.98,.94,.52),n=36);box('black',(.03,.20,.05),(x-.10,y,z+.03),.012);lathe('black',[(.104,.012),(.128,.012),(.130,.034),(.12,.05)],p,n=40)
def shoe(p,a):
    with at(p,rz=a): cushion('white',(.29,.10,.04),(0,0,0),puff=.15,wr=0,n=8);cushion('red',(.17,.088,.10),(-.05,0,.03),puff=.35,wr=.002,n=8);cushion('white',(.14,.085,.055),(.075,0,.03),puff=.4,wr=.001,n=8)
def curtain(x0,x1,seed):
    """sheer linen, gathered to the side"""
    r=random.Random(seed);bm=bmesh.new();n=120;rows=[]
    for j,z in enumerate((3.27,2.9,2.0,1.0,.3,.012)):
        k=j/5;row=[]
        for i in range(n+1): u=i/n;a=u*TAU*8.5+math.sin(u*9+seed)*.7;row.append(bm.verts.new((x0+(x1-x0)*(u+.012*k*math.sin(u*23+seed)),Y1-.60+math.sin(a)*(.026+.022*k)+math.sin(a*.5+k)*.012*k,z)))
        rows.append(row)
    for a,b in zip(rows,rows[1:]):
        for i in range(n): bm.faces.new((a[i],a[i+1],b[i+1],b[i]))
    put(from_bm(bm),'linen',smooth=3,solid=.004);rod('black',(x0-.04,Y1-.60,3.285),(x1+.04,Y1-.60,3.285),.010)
def windowside():
    for (xx,c,w) in((1.35,'rust',.5),(1.75,'linen',.5),(4.55,'plum',.46)): cushion(c,(w,.14,.42),(xx,Y1-.09,.47),rot=(-.30,0,.05),puff=.62,wr=.009,seed=int(xx*9))
    cushion('linen',(1.5,.46,.07),(1.75,Y1-.25,.465),puff=.18,wr=.003,n=16);stack((2.85,Y1-.28,.465),4,51);mug((3.12,Y1-.22,.465),'ceramg')
    pot((3.05,3.58,0),.24,.44,'concp');plant('fig',(3.05,3.58,.38),1.30,2);curtain(-1.92,-1.40,1);curtain(4.10,4.66,2);pot((-1.55,3.72,0),.19,.36,'terra');plant('monstera',(-1.55,3.72,.32),1.05,6);pot((.35,Y1-.22,.465),.08,.13,'ceram');plant('snake',(.35,Y1-.22,.52),.5,14);pot((4.8,Y1-.24,.465),.10,.15,'terra');plant('snake',(4.8,Y1-.24,.53),.62,15)
def ghosts():
    with group('ghost'):
        for id,_,c,r in arch.NICHES:
            n=niche(c,r);x,y,z=GX+.22,n[1],n[2]
            s={'d-virat':(.10,.30,.42),'d-minna':(.26,.5,.10),'d-kabe':(.08,.44,.56),'d-vanraj':(.24,.6,.12),'d-dakiya':(.2,.2,.05),'d-gauntlet':(.2,.2,.5),'d-flintlock':(.06,.2,.3),'d-island':(.22,.5,.03),'d-mjc':(.16,.5,.03),'d-karasu':(.12,.12,.4)}[id];box('black',s,(x,y,z),.01)
def build():
    mats()
    with group('furn'): sofa();lounge();cinema();board();desk();plinth()
    with group('prop'): shelf();entrance();windowside()
    ghosts()
