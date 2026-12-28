"""Bent rear light, roll-over hoop, door lights and removable roof."""
from body import *

def front(u,v):
    # Crown across the laminated glass, compound bend along the posts
    x=u*lerp(682,558,v)
    lower,edge=screenFoot(u)
    y=lerp(lower,1289-42*u*u,v)+8*v*(1-v)
    z=lerp(edge,-139+66*u**2,v)-34*v*(1-v)
    return vec(x,y,z)
def sideglass(s,u,v):
    a=front(s,v)
    y=a[...,1]+u*(11*v-1.)
    x=a[...,0]+s*(10+18*sin(v*pi)+7*u)
    z=lerp(a[...,2],531+95*v,u)
    return vec(x,y,z)
def roof(u,v):
    q=front(u,1)
    x=q[...,0]+13*u+u*7*v
    y=q[...,1]+8+8*v+19*sin(v*pi)-15*u**16
    z=q[...,2]+v*(621+5*abs(u)-q[...,2])
    return vec(x,y,z)
def bar(t,s,b):
    # Spline through measured hoop corners. b is distance along the brushed steel.
    xy=bar_xy(t)
    foot=(9+13*b*b)*sm(.86,1,t)
    return vec(s*xy[...,0],xy[...,1]-11*b**2+foot,621+170*b-(92-52*b)*sm(.52,1,t))
bar_xy=spline((0,0,1306),(.28,307,1300),(.47,497,1281),(.53,545,1268),(.59,575,1232),(.68,608,1156),(.82,656,1027),(1.,701,852))
# Carry the bottom seal around the haunch and into the foot of the
# steel hoop. The folded edge over the wheel rises aft of the door.
back_xy=spline((0,0,994,1348),(.29,316,990,1333),(.46,504,977,1310),(.55,582,951,1267),(.63,628,909,1174),(.71,654,891,1075),(.84,686,883,958),(.94,701,872,853),(1.,704,863,758))
def rear(t,s,v):
    start=bar(t,s,1)
    end=back_xy(t)*[s,1,1]
    middle=lerp(start,end,v[...,None])
    bow=(sin(v*pi)*sm(1,.44,t))[...,None]
    return middle+bow*vec(s*9*sm(0.,.42,t),11,22)
def seal(p,r=12,group='shell',mat='chrome'):
    tube('rubber',p,r,n=9,group=group)
    if mat:
        normal=unit((p-[0,862,325])*[1,1.45,.5])
        tube(mat,p+normal*r*.72,r*.49,n=9,group=group)
def signature(s):
    # A tiny cast script, curved to the hoop with a darker undercut. Units
    # on the drawing are about 1.3 mm. Keep the two sides reading forwards.
    paths=[
        [(0,10),(8,10),(17,10),(23,10)],
        [(13,15),(9,11),(5,6),(5.2,3.6),(9,2.2),(16,4.1),(23,7.3)],
        [(36,10),(31,10.4),(26,9.2),(22,6.5),(20,3.9),(22.4,2.5),(28,3.5),(34.8,7.5),(37,10.2),
         (32.2,4.3),(33,2.7),(37.6,3),(43.4,6.5),(46,11),(41,2.8),(49,9.3),(53.8,10.4),(57,9.3),(60,7.4)],
        [(71,9.7),(66,10.2),(59,7.4),(55.8,4.3),(57.7,2.6),(62.7,3.2),(69.4,7),(72.4,10.5),(65.8,1),
         (62,-3),(57,-4.2),(55.2,-2.6),(58,0.),(65.8,1.9),(75,5.6),(79.7,8.3)],
        [(93,9.9),(86,10.4),(79.6,8.3),(75.6,5),(76.8,2.8),(82.4,3.2),(89.7,7.1),(93,10.4),
         (88.6,4.5),(89.5,2.7),(94,3.4),(102.8,7.)]]
    for pts in paths:
        u,v=curve(*pts,n=len(pts)*4).T
        t=.951-(v+2)*.00122
        b=.5-s*(u/103-.5)*.671
        line=bar(t,s,b)
        tube('shut',line+[s*.82,-.52,0],1.58,6,up=[1,0,0])
        tube('rim',line+[s*2.48,0,0],1.49,8,up=[1,0,0])

def door_mirror():
    # The base is pressed to the actual door curvature. The rubber skirt
    # seats under the surface even at the tapered forward end.
    t=span(0,2*pi,41)
    def bezel(material,profile):
        r,h,shift=np.asarray(profile).T[...,None]
        z=-488+shift+58*r*sin(t)
        y=829+.104*(z+488)+16.1*r*(1+.249*sin(t))*cos(t)
        door=vec(-sideX(y,z),y,z)
        n=unit(vec(-1.,sideX(y-.5,z)-sideX(y+.5,z),sideX(y,z-.5)-sideX(y,z+.5)))
        patch(material,door+n*h[...,None],[-1,1,0])
    bezel('rubber',[(.991,-3.,0.),(1.,.7,0.),(.993,2.7,0.),(.947,3.82,0.),(.74,3.88,0.)])
    bezel('chrome',[(.921,2.83,0.),(.918,5.16,0.),(.866,7.37,0.),(.733,11.73,4.),
                    (.552,17.13,11.),(.427,21.3,15.),(.31,22.4,17.),(.002,23.8,17.)])
    # Swaged stem, wider at its heel and a ball joint in the back of
    # the cup. Keep the glass plane shared with the live door mirror.
    path=curve((-745,842,-472),(-751,851,-468),(-763,867,-462),(-778,891,-451),
               (-787,915,-439),(-788,925,-427),n=23)
    rise=sm(844.,886.,path[:,1])
    foot=14.7-5.3*rise+1.39*sm(906.,923.,path[:,1])
    tube('chrome',path,foot[:,None,None],16,up=[0,0,1])
    bead('chrome',[-787,923,-431],None,[14.8,15.3,13.],n=20,m=12)
    axis=[-.23,.05,1]
    roll('chrome',[-791,942,-406],axis,[(.05,-28),(27,-24),(45,-16),(55,-7),(57,-1),(55,7),(51,7),(49,3)],n=56)
    roll('rubber',[-791,942,-406],axis,[(50.8,4),(50.9,6.7),(49.74,7.11),(48.7,4)],n=56)
    roll('mirror',[-791,942,-406],axis,[(51,4),(23,6),(.01,6)],n=48)

def quarterlight(s):
    # The quarterlight divider is a straight plated extrusion in side
    # elevation. The edges of the pane follow the taper of the windscreen.
    def pane(z,v,offset):
        f=front(s,v)[...,2]
        u=(z-f)/(531+95*v-f)
        return sideglass(s,u,v)+[s*offset,0.,0.]
    def post(v):
        return lerp(-166.,6.,v)
    def border(t,v,r=0):
        return lerp(front(s,v)[...,2]+44.+r,post(v)-17.-r,t)
    q=span(n=33)
    rail=pane(post(q),q,4.)
    tube('rubber',rail,10.6,10)
    tube('chrome',rail+[s*8.,0.,0.],6.74,12)
    tube('steel',rail-[s*7.,0.,0.],4.3,9)
    tube('chrome',sideglass(s,.016,q)+[s*11,0,0],7,10)
    # Straight hinges and a rounded lower front corner. Seat a narrow
    # bright frame in a thicker channel, visible from inside as well.
    def outline(r):
        h=.042+.0022*r
        k=.944-.0025*r
        a=span(0,pi*.5,14)
        v=np.r_[span(h,h,9)[:-1],h+.124*(1.-cos(a)),span(h+.14,k-.047,26),
                k-.032*(1.-sin(a)),span(k,k,7)[1:],span(k,h,24)[1:]]
        t=np.r_[span(1.,.146,9)[:-1],.146*(1.-sin(a)),np.zeros(26),
                .183*(1.-cos(a)),span(.183,1.,7)[1:],np.ones(23)]
        return pane(border(t,v,r),v,0.)
    welt=outline(0.)
    tube('rubber',welt,7.74,9,up=[s,0,0])
    inner=outline(6.1)
    for offset,radius in [(8.,3.33),(-5.14,2.82)]:
        tube('rim',inner+[s*offset,0.,0.],radius,8,up=[s,0,0])
    # Upper pivot with a machined joint, then a cast shoe and rotating
    # inboard latch along the lower edge.
    v=.791
    pivot=pane(border(0.,v),v,12.)
    axis=unit(vec(-s*.29,1.,.59))
    roll('chrome',pivot,axis,[(.1,-21),(5,-19),(7,-11),(7,-3),(5.6,-2),(5.6,.4),
                             (8.4,1.3),(9.,12),(8.4,16),(6.,20),(.08,22)],n=17)
    roll('black',pivot,axis,[(5.8,-2.23),(6.,.83)],n=17)
    bead('chrome',pivot+[-s*3.,9.,2.],None,[10.,13.,8.],n=13,m=8)
    v=.098
    latch=pane(post(v)-41.,v,0.)
    roll('rubber',latch,[s,0,0],[(.1,-11),(15.,-9),(16.,4),(13.4,8.4),(.1,8.6)],n=22)
    roll('chrome',latch,[s,0,0],[(15.,4),(13.3,9.1),(10.7,10.9),(9.1,9.1),
                              (7.9,10.6),(.2,11.8)],n=22)
    tube('chrome',latch+[[-s*6.,-18,11],[-s*9.,-10.,-8.],[-s*10.,0.,-2.]],7.,11)
    tube('rim',latch+[[-s*4.,-19,-80],[-s*4.,-18.,-28],[-s*3.,-14.,-16],
                     [-s*4.,-3.,-11.]],4.9,9)
    stem=curve((-s*16.,0.,0.),(-s*24.,9.,-4.),(-s*27.,22.,-6.),(-s*29.,45.,-5.),n=13)
    tube('chrome',latch+stem,4.68,10,up=[0,0,1])
    bead('rim',latch+stem[-1],None,[5.,6.3,5.2],n=11)
    bead('steel',latch+[-s*15.,0.,.0],None,[9.,11.4,11.4],n=15,m=11)

def wiper(f):
    # A spring arm and articulated bows hold the wiping rubber against
    # the compound curve of the screen. Trace each contact on the glass,
    # then offset along its own normal rather than a single world axis.
    def rail(t,h):
        u=f-.99+.63*t
        v=.113-.061*t
        du=front(u+.001,v)-front(u-.001,v)
        dv=front(u,v+.001)-front(u,v-.001)
        normal=unit(np.cross(dv,du))
        return front(u,v)+normal*np.asarray(h)[...,None]
    def strip(path,width,depth):
        along=unit(np.gradient(path,axis=0))
        across=unit(np.cross(along,[0,1,-1]))
        high=np.cross(across,along)
        p=vec(width*.5,depth*.5)
        corners=np.array([[1.,1.],[-1.,1.],[-1.,-1.],[1.,-1.]])*p
        edge=path[:,None]+across[:,None]*corners[:,0,None]+high[:,None]*corners[:,1,None]
        for i in range(4):
            pair=edge[:,[i,(i+1)%4]]
            patch('enamel',pair,(pair-path[:,None]).mean(axis=(0,1)))
    t=span(n=29)
    tube('rubber',rail(t,2.6),3.45,n=8)
    strip(rail(t,7.2),8.1,5.2)
    for start in [.079,.547]:
        u=span(n=11)
        k=start+.374*u
        strip(rail(k,9.4+8.8*(1.-(u*2.-1.)**2)),7.9,4.1)
        for grip in [k[0],k[-1]]:
            bead('enamel',rail(grip,8.),None,[5.4,5.1,5.7],n=8,m=4)
    u=span(n=15)
    strip(rail(.266+.468*u,18.+9.8*(1.-(u*2.-1.)**2)),8.7,4.7)
    for t,v in [(.266,18.),(.734,18.),(.5,28.)]:
        roll('grilleSilver',rail(t,v),[0,1,1],[(.04,-5.),(2.6,-4.7),(2.8,5),(.04,5)],n=9)
    x,_,z=front(f-.44,0.)
    z-=36.
    base=vec(x,deck(x,z)-3.,z)
    up=unit(vec(0.,1.,-.29))
    roll('rubber',base,up,[(12.,-1.),(14.,3.),(12.,7.),(.1,7.)],n=16)
    roll('rim',base,up,[(11.,6.),(11.,8.),(9.,10.),(9.,17.),(.1,17.)],n=17)
    roll('enamel',base,up,[(9.,14.),(11.,17.),(11.,25.),(.1,26.)],n=13)
    roll('steel',base,up,[(6.,25.),(6.,30.),(.1,30.)],n=6)
    neck=base+up*21.
    coupler=rail(.5,28.)
    elbow=lerp(neck,coupler,.416)+[0,12.,-9.]
    strip(curve(neck,elbow,coupler,n=18),9.,4.3)
    strip(curve(neck,lerp(neck,elbow,.43)+[0,1.,-2.],elbow,n=9),13.4,8.2)
    bead('enamel',coupler,None,[10.,5.8,6.7],n=11,m=6)

def windscreen():
    # A single continuous weatherstrip turns around all four corners.
    # Sample each circular quadrant by angle. Keep the glass UVs tied
    # to the actual height, including the dense rows near the corners.
    a=span(0.,pi*.5,13)
    w=.963
    v=np.r_[.129*(1.-cos(a)),span(.129,.916,25)[1:-1],.916+.084*sin(a)]
    limit=w-np.r_[.126*(1.-sin(a)),np.zeros(23),.079*(1.-cos(a))]
    st,t=np.meshgrid(span(n=61),v)
    u=(st*2-1)*limit[:,None]
    p=front(u,t)
    patch('windows',p,[0,.7,-1],uv=vec(st,t))
    # Fill the triangular corners between the seal and pillars.
    for s in [-1,1]:
        xx=s*lerp(limit[:,None],1.008,span(n=11))
        lip=front(xx,v[:,None])
        patch('ivory',lip,[s*.5,.7,-1])
    def loop(m):
        return np.concatenate((m[0],m[1:,-1],m[-1,-2::-1],m[-2::-1,0]))
    a,b=loop(u),loop(t)
    dv=front(a,b+.001)-front(a,b-.001)
    du=front(a+.001,b)-front(a-.001,b)
    normal=unit(np.cross(dv,du))
    rail=loop(p)
    tube('rubber',rail,12.1,12,up=[0,1,-1])
    tube('chrome',rail+11.15*normal,4.16,10,up=[0,1,-1])

def greenhouse():
    windscreen()
    for s in [-1,1]:
        edge=front(s,span(n=41))
        # Turn the pillar into the wing behind the lower gasket.
        seat=edge[0]+[s*2,-18,-13]
        tube('ivory',np.vstack([seat+[0,-9,0],seat,edge])+[s*7,-2,-2],24,16)
        # Rain gutter, window rubber and vent shut.
        u,v=grid(18,13)
        pp=sideglass(s,u,v)
        patch('windows',pp,[s,0,0])
        for line,radius in [(pp[0],11),(pp[-1],11),(pp[:,-1],12),(pp[:,0],10)]:
            seal(line,radius)
        quarterlight(s)
        # Top of each door, transition from the beltline to the leather door card
        rail=sideglass(s,span(n=39),0.)
        patch('ivory',np.stack([rail+[s*9,-10,0],vec(s*640,839,rail[:,2])]),[0,1,0])
        box('leather',[s*668,590,-16],[84,503,1150],37)
        tube('leather',rail+[-s*18,-23,0],21,10)
        tube('chrome',rail+[s*7,-6,0],6,8)
        # Brushed hoop, return, inner liner and perimeter gasket
        t,b=grid(40,13)
        p=bar(t,s,b)
        patch('steel',p,[s,1,0])
        for row in (p[0],p[-1]):
            tube('rubber',row,6,8)
            tube('chrome',row,4.1,8)
        inside=p+vec(-s*19*t,-26*(1-t*t),0)
        patch('leather',inside,[-s,-1,0])
        patch('rubber',np.stack([p[0],inside[0]]),[0,0,-1])
        patch('rubber',np.stack([p[-1],inside[-1]]),[0,0,1])
        # The smooth early band carries a small script at its foot.
        signature(s)
        t,v=grid(42,24)
        pane=rear(t,s,v)
        # The glass is continuous across the centre. Match its tangent
        # exactly to remove a doubled reflection on the centreline.
        dn=unit(np.cross(np.gradient(pane,axis=1),np.gradient(pane,axis=0)))
        dn[:,0,0]=0
        dn*=np.sign(dn[11,5,2])
        patch('windows',pane,[s,1,1],normal=unit(dn))
        seal(pane[0],11)
        seal(pane[-1],12)
        # Piece of the rear shelf that connects the glass to the wing.
        lower=pane[-1]
        x=abs(lower[:,0]);z=lower[:,2]
        y=np.where(x<bonnet(z),deck(x,z),hoodBand(np.clip((x-bonnet(z))/(shoulder(z)-bonnet(z)),0,1),z)[1])
        foot=vec(s*x,y-17,z+13)
        patch('ivory',np.stack([lower,foot]),[s,1,1])
        tube('shut',lower+[s*2.8,-9.1,9],5.8,7)
        tube('chrome',lower+[s*4.2,-7.7,12.5],3.3,7)
        # A bound black parcel shelf follows the foot of the wraparound.
        # Below the window the inner deck is upholstered, right up to the
        # perimeter seal, even at the very shallow side corners.
        k,r=grid(56,23)
        base=back_xy(k*.854)
        x=base[...,0]
        z=lerp(710,base[...,2]-2,r)
        t=np.clip((x-bonnet(z))/(shoulder(z)-bonnet(z)),0,1)
        y=np.where(x<bonnet(z),deck(x,z),hoodBand(t,z)[1])
        interior=vec(s*(x-4*k),y+5.4,z)
        patch('hide',interior,[0,1,0])
        tube('leather',interior[0]+[0,-4,-2],8,10)
        # Dress the cut end of the steel with a compressible foot gasket.
        b=span(n=23)
        foot=bar(1.,s,b)
        patch('rubber',np.stack([foot,foot+[0,-12,0]]),[s,0,0])
        tube('rubber',foot+[s*1.5,-2.5,0],5.3,9)
        tube('rim',foot+[s*2.6,1.3,0],2.6,8)
        tube('rubber',interior[-1],7,10)
    # A complete removable panel with a curved headliner and chrome gutters.
    u,v=grid(52,19)
    p=roof(2*u-1,v)
    patch('top',p,[0,1,0],group='panel')
    patch('leather',p-[0,21,0],[0,-1,0],group='panel')
    for line in (p[:,0],p[:,-1],p[0],p[-1]):
        tube('rubber',line-[0,10,0],13,10,group='panel')
    for line in (p[:,0],p[:,-1]):tube('chrome',line,4.8,9,group='panel')
    # Chrome stalk and round mirror, on the driver's door only.
    door_mirror()
    for f in (.10,.86):
        wiper(f)
