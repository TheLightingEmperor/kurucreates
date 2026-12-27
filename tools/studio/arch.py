"""The studio's bones: floor, walls, windows, ceiling, gallery wall, cinema wall."""
from bk import *
X,Y0,Y1,H=5.2,-5.8,4.4,3.6
mat('oak','#ded8d0',.42,tex='oak_c',nrm='oak_n',rtex='oak_r',ns=.7,tile=1.104,rot=45)
mat('walnut','#ffffff',.45,tex='walnut_c',nrm='walnut_n',rtex='walnut_r',ns=.8,tile=1.2)
mat('walnutv','#ffffff',.45,tex='walnut_c',nrm='walnut_n',rtex='walnut_r',ns=.8,tile=1.2,rot=90)
mat('oakb','#ffffff',.5,tex='oakboard_c',nrm='oakboard_n',rtex='oakboard_r',ns=.8,tile=1.2)
mat('plaster','#F3ECE1',.92,tex='plaster_c',nrm='plaster_n',ns=.5,tile=2.4)
mat('ceiling','#F6F2EA',.95,tex='plaster_c',nrm='plaster_n',ns=.25,tile=2.4)
mat('clay','#C9B39A',.9,tex='plaster_c',nrm='plaster_n',ns=.9,tile=2.4)
mat('concrete','#ffffff',.7,tex='concrete_c',nrm='concrete_n',ns=.7,tile=2.4)
mat('stone','#ffffff',.38,tex='stone_c',nrm='stone_n',ns=.6,tile=1.2)
mat('black','#16141a',.42);mat('steel','#1d1b20',.38,1);mat('rubber','#131216',.85);mat('white','#F4F1EA',.5);mat('joinery','#EFE8DC',.55)
mat('chrome','#d9dbe0',.18,1,rtex=None);mat('brass','#C9973F',.28,1);mat('alu','#b9bcc2',.35,1)
mat('led','#FFE2B8',.5,emit='#FFC98A',es=9);mat('ledw','#ffffff',.5,emit='#FFF0DA',es=14);mat('halo','#ffffff',.5,emit='#FFB066',es=6)
mat('void','#050508',.9)
NICHES=[ # id, colour, column (0 = nearest the window), row (0 = upper)
 ('d-virat','#2A1C6E',0,0),('d-karasu','#4B525C',1,0),('d-minna','#E3A72E',2,0),('d-kabe','#D8392B',3,0),('d-vanraj','#2F5A3A',4,0),
 ('d-dakiya','#6FC2BA',0,1),('d-gauntlet','#15131a',1,1),('d-flintlock','#EDE6DA',2,1),('d-island','#1F7A6B',3,1),('d-mjc','#F07A5E',4,1)]
GX,NW,NH,NP,ND=4.72,.94,1.14,1.06,.44   # face of the gallery wall, niche width, height, pitch, depth
def niche(col,row): return (GX,2.86-col*NP,(2.02 if row==0 else .66))   # centre of the niche's floor, at the face
SCREEN=dict(x=-4.98,y=.62,z=1.98,w=4.1,h=2.306)
BOARD=dict(x=-3.62,y=4.3,z=1.98,w=2.86,h=1.9)
PLINTH=(2.05,.35,.14)
def build():
    with group('arch'):
        box('oak',(2*X+.4,Y1-Y0+.4,.2),(0,(Y0+Y1)/2,-.2),0)
        # west wall: plaster behind, then slats
        box('plaster',(.2,Y1-Y0,H),(-X-.1,(Y0+Y1)/2,0),0)
        box('plaster',(.2,Y1-Y0,H),(X+.1,(Y0+Y1)/2,0),0)
        # south wall with a door opening
        dx,dw,dh=2.3,1.0,2.5
        box('plaster',(X+dx-dw/2,.2,H),((-X+dx-dw/2)/2,Y0-.1,0),0);box('plaster',(X-dx-dw/2,.2,H),((X+dx+dw/2)/2,Y0-.1,0),0);box('plaster',(dw,.2,H-dh),(dx,Y0-.1,dh),0)
        # north wall: clay plaster on the left, glass on the right
        wx=-1.95;box('clay',(wx+X,.24,H),((wx-X)/2,Y1+.12,0),0)
        box('concrete',(X-wx,.24,.42),((X+wx)/2,Y1+.12,0),0);box('plaster',(X-wx,.24,.30),((X+wx)/2,Y1+.12,H-.30),0)
        # ceiling with two light slots
        sl=(-3.05,3.05);xs=[-X-.2,sl[0]-.06,sl[0]+.06,sl[1]-.06,sl[1]+.06,X+.2]
        for a,b in((0,1),(2,3),(4,5)): box('ceiling',(xs[b]-xs[a],Y1-Y0+.4,.15),((xs[a]+xs[b])/2,(Y0+Y1)/2,H),0)
        for x in sl:
            box('void',(.13,Y1-Y0,.02),(x,(Y0+Y1)/2,H+.10),0)
            for i in range(9):
                y=Y0+.9+i*1.05;cyl('black',.034,.15,(x,y,H-.075),n=24);cyl('black',.028,.012,(x,y,H-.080),n=20,bevel=0)
        # skirting: a shadow gap, not a board
        for a,s in(((-X+.006,(Y0+Y1)/2,0),(.012,Y1-Y0,.05)),((X-.006,(Y0+Y1)/2,0),(.012,Y1-Y0,.05)),((0,Y0+.006,0),(2*X,.012,.05))): box('void',s,a,0)
    with group('arch'): windows(wx);slats();gallery()
    ceiling_lights(sl);sky()
def windows(wx):
    z0,z1=.42,H-.30;n=6;w=(X-wx)/n
    for i in range(n+1): box('steel',(.055 if 0<i<n else .09,.11,z1-z0),(wx+i*w,Y1+.05,z0),.004)
    for z,t in((z0,.07),(2.62,.045),(z1-.06,.06)): box('steel',(X-wx,.11,t),((X+wx)/2,Y1+.05,z),.004)
    box('walnut',(X-wx-.04,.52,.045),((X+wx)/2+.02,Y1-.24,.42),.008);box('concrete',(X-wx-.04,.44,.42),((X+wx)/2+.02,Y1-.21,0),.006) # the window seat
    box('concrete',(X-wx+1,.55,.09),((X+wx)/2,Y1+.53,.30),.004) # the ledge outside
    tube('steel',[(wx-.2,Y1+.76,.86),((X+wx)/2,Y1+.76,.86),(X+.3,Y1+.76,.86)],.018)
    for i in range(12): rod('steel',(wx+i*.66,Y1+.76,.39),(wx+i*.66,Y1+.76,.86),.009)
def slats():
    x=-X;y0,y1=-1.98,3.30;box('black',(.03,y1-y0,H),(x+.015,(y0+y1)/2,0),0)
    sy,sz,sw,sh=SCREEN['y'],SCREEN['z'],SCREEN['w'],SCREEN['h'];p=.062;n=int((y1-y0)/p)
    for i in range(n):
        y=y0+(i+.5)*(y1-y0)/n
        if abs(y-sy)<sw/2+.07:
            box('walnutv',(.05,.036,sz-sh/2-.07),(x+.055,y,0),.003);box('walnutv',(.05,.036,H-sz-sh/2-.07),(x+.055,y,sz+sh/2+.07),.003)
        else: box('walnutv',(.05,.036,H),(x+.055,y,0),.003)
    box('black',(.10,sw+.05,sh+.05),(x+.13,sy,sz-sh/2-.025),.012)          # the screen's body
    for a,b in(((sy,sz+sh/2+.045),(sw,.016)),((sy,sz-sh/2-.06),(sw,.016))): box('halo',(.012,b[0],b[1]),(x+.075,a[0],a[1]),0)
    for s in(-1,1): box('halo',(.012,.016,sh),(x+.075,sy+s*(sw/2+.05),sz-sh/2),0)
def gallery():
    y0=2.86+NP/2+.10;y1=2.86-4*NP-NP/2-.10;W=y0-y1;cy=(y0+y1)/2;holes=[]
    def cy_(c): return 2.86-c*NP
    for _,_,c,r in NICHES:
        n=niche(c,r);holes.append(rrect(NW,NH,.10,-(cy_(c)-cy),n[2]+NH/2,8))
    # plate's xy -> (−y, z); it faces −x
    rot=(math.pi/2,0,-math.pi/2)
    plate('joinery',[(-W/2,0),(W/2,0),(W/2,H),(-W/2,H)],holes,.05,(GX,cy,0),rot,bevel=0)
    box('joinery',(X-GX,.05,H),((X+GX)/2,y0-.025,0),.002);box('joinery',(X-GX,.05,H),((X+GX)/2,y1+.025,0),.002)
    for i,(id,c,col,row) in enumerate(NICHES):
        mt=mat('n_'+id,c,.75,tex='plaster_c',nrm='plaster_n',ns=.35,tile=2.4);n=niche(col,row);y,z=n[1],n[2]
        # a rounded tunnel with a back
        out=rrect(NW+.02,NH+.02,.11,0,z+NH/2,8);bm=bmesh.new();a=[bm.verts.new((GX+.03,y+p[0],p[1])) for p in out];b=[bm.verts.new((GX+ND,y+p[0],p[1])) for p in out];k=len(a)
        for j in range(k): bm.faces.new((a[j],a[(j+1)%k],b[(j+1)%k],b[j]))
        bm.faces.new(b);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bmesh.ops.reverse_faces(bm,faces=bm.faces);put(from_bm(bm),mt,smooth=.7)
        box('ledw',(.014,NW-.26,.008),(GX+.075,y,z+NH-.012),0)                 # a line of light at the front edge
        area((GX+.09,y,z+NH-.03),(0,.42,0),(.05,NW-.24),9 if id not in('d-gauntlet','d-karasu','d-virat') else 20,'#FFFAF2')
    box('joinery',(.10,W,.56),(GX-.04,cy,0),.004)  # a plinth below, with drawers
    for i in range(5): box('void',(.004,.004,.52),(GX-.0915,cy_(i)+NP/2-.0,.02),0);box('brass',(.012,.16,.012),(GX-.098,cy_(i),.44),.004)
    box('void',(.004,W,.006),(GX-.0915,cy,.55),0)
def ceiling_lights(sl):
    # warm accents from the slots, aimed at what matters
    for p,t,w,a in(((-3.05,.6,3.5),(-2.9,.6,.3),46,1.15),((3.05,-1.8,3.5),PLINTH,190,.75),((3.05,2.5,3.5),(2.1,.4,.5),130,.75),((-3.05,-3.6,3.5),(-4.9,-3.8,1.3),120,.9),((3.05,-3.8,3.5),(4.9,-4.1,1.3),130,.85),((-3.05,3.2,3.5),(-3.6,4.3,1.6),70,.9),((3.05,-4.6,3.5),(1.0,-5.7,1.5),90,.9),((-3.05,2.0,3.5),(-.3,2.6,.7),150,.75)): spot(p,t,w,'#FFF7EE',a,.9,.05)
    for y in(-3.9,-1.4,1.1,3.2): area((0,y,3.57),(0,0,0),(7,1.9),66,'#FFFFFF')   # a soft lift, standing in for the many small spots
def sky():
    # late sun through the glass, and a wide pale sky
    area((1.7,6.6,2.6),(math.pi/2,0,math.pi),(9,4.6),560,'#FFF2EA');area((1.7,6.2,5.0),(math.pi/2+.75,0,math.pi),(8,3),240,'#C9C2EA')
    l=bpy.data.lights.new('sun','SUN');l.energy=11;l.angle=.022;l.color=srgb('#FFC08A');o=bpy.data.objects.new('sun',l);o.matrix_world=Vector((-.62,-1.0,-.40)).to_track_quat('-Z','Y').to_matrix().to_4x4();bpy.context.scene.collection.objects.link(o)
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(*srgb('#DCC3C6'),1);w.node_tree.nodes['Background'].inputs[1].default_value=.85
