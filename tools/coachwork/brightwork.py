"""Polished bumpers, sealed-beam units, reflectors and engine-lid details."""
from body import *

def lights():
    for side in [-1,1]:
        axis=[side*.048,.440,-.8967]
        c=[side*613,665,-1787]
        # Register the prisms on the bowl and glass in the same plane.
        # The tangent axes follow the tilted bucket even under body roll.
        across=unit(np.cross(axis,[0,1,0]))
        up=unit(np.cross(across,axis))
        def optic(points):
            return .5+(points-c)@np.stack([across*side,up],axis=1)/212.
        def dish(mat,profile,res=64):
            project=optic if mat in ('headlamp','bowl') else None
            roll(mat,c,axis,profile,n=res,project=project)
        # Paint returns into the pressed headlamp bucket.
        dish('ivory',[(129,-49),(132,-24),(132,-11),(131,-3),(128,3),(124,9)],128)
        dish('rubber',[(129,2),(129,8),(121,16),(117,10)])
        dish('chrome',[(127,7),(126,10),(124,13),(121,16.5),(118,19.4),(114,21.4),(111,22),(108.5,21.8),(107,20),(106,13)],96)
        dish('shut',[(110,16),(107,20),(104,19),(103,13)])
        dish('bowl',[(106,17),(103,14),(98,8),(92,1),(86,-4),(79,-9),(68,-18),(57,-23),(47,-26),(33,-29),(21,-32),(.01,-33)],92)
        # Short, hooded bulb. The shield masks direct glare and throws
        # a crescent of light back into the lower part of the dish.
        dish('chrome',[(.01,-34),(12,-29),(11,-25),(9,-15),(8,-9),(10,-6),(8,-4)],32)
        bead('bulb',np.array(c)+np.array(axis)*1.2,None,[8.7,9.3,8.6],n=24,m=10)
        dish('chrome',[(8,4),(9,8),(9,10),(6,13),(.01,14)],36)
        dish('chrome',[(105,15),(103,19),(101,20),(100,16)],92)
        dish('rubber',[(105,20),(104,22),(103,21)],92)
        # Convex outer lens.
        dish('headlamp',[(106,17),(105,22),(99,26),(85,31),(59,35),(33,38),(11,39),(.01,39)],96)
        # Three small slotted adjusters on the turned retaining ring.
        for a,r in [(0.,3.7),(-.838,3.2),(.838,3.2)]:
            radial=across*sin(a)-up*cos(a)
            mount=np.array(c)+radial*116.4+np.array(axis)*20.35
            roll('shut',mount,axis,[(r+1.1,-1),(r+.45,.52),(r*.8,.6)],n=16)
            roll('chrome',mount,axis,[(r,.23),(r*.94,1.29),(r*.75,1.57),(.01,1.64)],n=16)
            slit=mount+np.array(axis)*1.62
            direction=across*cos(a+.3)+up*sin(a+.3)
            tube('shut',np.stack([slit-direction*r*.76,slit+direction*r*.76]),.41,n=5)
        # Wrap-around tail lights divided into brake, reverse and indicator.
        for head in (False,True):
            if head:
                corners=[(376,-1948),(453,-1945),(570,-1934),(649,-1917),(722,-1863),(751,-1790),(764,-1688)]
                colors=[('grille',0,.24),('prism',.24,.42),('amber',.42,1)]
                low,high=432,504
            else:
                corners=[(500,2046),(562,2043),(626,2036),(692,2006),(729,1954),(751,1864),(766,1760)]
                colors=[('ruby',0,.247),('prism',.247,.344),('amber',.344,1.)]
                low,high=432,539
            path=curve(*corners,n=44)
            shape=CubicSpline(span(n=len(path)),path)
            def lens(f,v):
                x,z=np.moveaxis(shape(f),-1,0)
                x=x-6*(v-.5)**2+sin(f*pi)*4
                z+=(1 if head else -1)*((1-f)**4*6*v+(0 if head else 27*(v-.5)**2))
                y=lerp(low,high,v)-(1 if head else 3)*f
                if head:
                    y-=v*(1-sm(375,488,x))*5+5*sm(.19,.4,f)
                    z-=(9-26*(1-v))*sm(.781,1.,f)
                else:
                    y-=5
                    z+=14*(1-sm(.185,.513,f))+(11-31*(1-v))*sm(.789,1.,f)
                return vec(x*side,y,z)
            for mat,a,b in colors:
                u,v=grid(37,13)
                patch(mat,lens(lerp(a,b,u),v),[side,0,(-1 if head else 1)])
                for f in (a,b):
                    tube('shut',lens(f,span(n=12)),2.7,7)
                    tube('chrome',lens(f,span(n=12))+[side*.85,0,(-1 if head else 1)],1.83,6)
                if mat!='grille':
                    outward=[side*1.2,0,(-1.21 if head else 1.21)]
                    for t in (.062,.928):
                        tube('steel',lens(lerp(a,b,span(n=33)),t)+outward,1.27,6)
            band=lambda t: lens(span(n=45),t)
            for rail in [band(0),band(1),lens(1,span(n=8)),lens(0,span(n=8))]:
                tube('rubber',rail,6.1,9)
                tube('chrome',rail+[side*2,0,(-4 if head else 4)],3.7,7)
            for f in ([.28,.943] if head else [.043,.81]):
                q=lens(f,.52)
                vv=unit(np.array([side*f,0,(1-f)*(-1 if head else 1)]))
                roll('chrome',q,vv,[(4.6,-2),(4.5,1),(3,2.3),(.05,2.2)],n=10)
                box('shut',q+vv*2.4,[1.1,4,1.1],.4,n=1)
            # infill white metal with recessed lamp housing behind the coloured lens
            u,v=grid(34,10)
            p=lens(u,v)
            # Tuck the backing under the lens, following its turn. A
            # fixed diagonal offset leaves a black tab on the bonnet.
            turn=sm(.45,.95,u)
            back=p-vec(side*(turn*16-3*(1-sm(0,.12,u))),0,(-1 if head else 1)*(15-12*turn))
            patch('black',back,[side,0,-1 if head else 1])
            # Never resample the stamped perimeter. Match its vertices
            # and normals, carrying the extra samples to the rubber bead.
            q,n=wingReturn(side,head)
            knots=np.linalg.norm(np.diff(q[:,[0,2]],axis=0),axis=1)
            length=np.r_[0,knots.cumsum()]
            arc=length/length[-1]
            # The two contours turn at different rates. Blend arc length
            # with the closest point in plan so the return stays ordered
            # while the rows follow the very tight inner radius.
            samples=span(n=1201)
            offsets=q[:,None,:]-lens(samples,1)[None,:,:]
            nearest=samples[np.argmin(np.sum(offsets[:,:,[0,2]]**2,axis=-1),axis=1)]
            nearest[0],nearest[-1]=0,1
            f=lerp(arc,nearest,.58)
            assert np.all(np.diff(f)>0)
            run=lens(f,1)
            t=(1-(1-span(n=11))**1.65)[:,None,None]
            # A cubic return comes tangent to the wing at t = 1. Use
            # its analytic normal at the join, even on the tight turn.
            rise=np.sum((q-run)*n,axis=-1,keepdims=True)*n
            skin=lerp(run,q,t)+t*t*(1-t)*rise
            face=np.array([side,1,-1 if head else 1])
            normals=unit(np.cross(np.gradient(skin,axis=1),np.gradient(skin,axis=0)))
            if (normals*face).sum()<0:normals=-normals
            normals[-1]=n
            patch('ivory',skin,face,normal=normals)
            patch('ivory',np.stack([p[:,-1],p[:,-1]+[-side*20,-3,32 if head else -37]]),[side,0,0])
            if head:
                patch('ivory',np.stack([p[:,0],vec(side*376,lerp(431,504,v[:,0]),-1920)]),[-side,0,0])
                for t in span(.081,.922,5):
                    tube('chrome',lens(span(.003,.239,16),t)+[0,0,-4],2.3,7)
                for x0 in [.042,.203]:
                    p=lens(x0,.494)+[0,0,-5]
                    roll('rim',p,[0,0,-1],[(4.85,-1),(4.58,1.51),(3.7,2.6),(.1,2.68)],14)
                    box('shut',p+[0,0,-2.64],[5.8,1.17,.72],.21,n=1)

def apron_depth(skin,x,y):
    """Intersect the closure seam with the actual triangles of the valance."""
    a,b,c,d=skin[:-1,:-1],skin[:-1,1:],skin[1:,:-1],skin[1:,1:]
    def flat(p,q): return np.vstack([p.reshape(-1,3),q.reshape(-1,3)])
    p=flat(a,d)
    u,v=flat(b,c)-p,flat(c,b)-p
    den=u[:,0]*v[:,1]-v[:,0]*u[:,1]
    dx=x[:,None]-p[:,0]
    dy=y[:,None]-p[:,1]
    r=(dx*v[:,1]-dy*v[:,0])/den
    t=(dy*u[:,0]-dx*u[:,1])/den
    hit=(r>=0)&(t>=0)&(r+t<=1)
    assert hit.any(1).all()
    return np.where(hit,p[:,2]+u[:,2]*r+v[:,2]*t,np.inf).min(1)

def bumper_trim(s,d,q,n):
    """Polished surround and inset welt, rolled over the wheel end.

    Stop the centre of the cap 59 mm short of the painted apron. A
    half-turn of the same radial section closes each strip, including
    the continuous bright highlight along both lips.
    """
    up=np.array([0,1,0])
    along=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
    cut=along[-1]-59
    run=np.r_[along[along<cut],cut]
    spine=CubicSpline(along,q)(run)+up*(368 if d<0 else 374)
    outward=unit(CubicSpline(along,n)(run))
    if d<0:outward[0]=[0,0,-1]
    tip=unit(spine[-1]-spine[-2])
    a=span(0,pi,25)[:,None]
    fan=sin(a)*tip+cos(a)*up
    for mat,profile in [
        ('chrome',[(0,16.5),(7,16.5),(11,16.2),(15,14.7),(18.5,11.4),(20,7.6),(20.4,3),(20.2,-3)]),
        ('rubber',[(0,22.4),(5.5,22.1),(7.7,21.2),(8.6,19.8),(8.8,15.1)])
    ]:
        radius,depth=np.array(profile).T
        r=np.r_[-radius[:0:-1],radius]
        u=np.r_[depth[:0:-1],depth]
        pts=spine[:,None]+r[:,None]*up+u[:,None]*outward[:,None]
        normal=unit(np.gradient(r)[:,None]*outward[:,None]-np.gradient(u)[:,None]*up)
        patch(mat,pts,[s,0,d],normal=normal)
        cap=spine[-1]+radius[:,None]*fan[:,None]+depth[:,None]*outward[-1]
        dn=unit(np.gradient(radius)[:,None]*outward[-1]-np.gradient(depth)[:,None]*fan[:,None])
        dn[:,0]=outward[-1]
        patch(mat,cap,outward[-1],normal=dn)

def bumpers():
    for d in (-1,1):
        front=d<0
        # half centreline in plan, with swept quarter returns
        knots=[(0,1969),(396,1959),(609,1937),(701,1877),(748,1809),(771,1692),(771,1512)] if front else [(472,2077),(599,2061),(697,2035),(747,1964),(769,1888),(780,1761),(783,1520)]
        for s in (-1,1):
            p=curve(*knots,n=52)
            direction=np.gradient(p,axis=0)
            n=unit(vec(-direction[:,1]*s,0,direction[:,0]*d))
            q=vec(s*p[:,0],0,d*p[:,1])
            # The painted valance turns up and back into each wheel opening.
            heights,ds=np.array([(247,-103),(251,-69),(268,-35),(302,-13),(341,-1),(379,2),(405,1),(426,-7),(429,-48)]).T
            skin=q[:,None]+ds[:,None]*n[:,None]+vec(0,heights,0)
            relief=sm(163,0,p[:,1]-p[-1,1])
            skin[...,2]+=d*relief[:,None]*(426-heights)*.211
            patch('ivory',skin,[s,-.2,d])
            end=skin[-1]
            patch('ivory',np.stack([end,end-[s*121,0,0]]),[0,0,-d])
            bumper_trim(s,d,q,n)
            # The bumper welt rides over the front wing where the wheel
            # arch swells. Turn the same seal down around the end cap.
            welt=q+vec(0,428,0)-n*5.7
            trim=end[-2:1:-1]+[s*1.44,0,-d]
            line=np.vstack([welt[:-1],.21*welt[-2]+.79*welt[-1],
                            .25*trim[1]+.75*trim[0],trim[1:]])
            if front:
                z=line[:,2]
                pressed=sideX(line[:,1],z)
                line[:,0]=s*lerp(abs(line[:,0]),np.maximum(pressed+1.03,abs(line[:,0])),sm(-1596.,-1552.,z))
            tube('shut',line,3.62,10)
            bead('shut',line[-1],None,[3.62]*3)
            if front:
                # Small removable tow-eye plate in the painted apron.
                a=span(0,pi*2,47)
                xx=s*(533+62*np.sign(cos(a))*abs(cos(a))**.62)
                yy=290+23*np.sign(sin(a))*abs(sin(a))**.48
                zz=apron_depth(skin,xx,yy)
                tube('shut',vec(xx,yy,zz-.3),1.69,7)
                plug=apron_depth(skin,np.array([s*345]),np.array([311]))[0]
                roll('shut',[s*345,311,plug],[0,.38,-1],[(7.8,-4),(7.8,.9),(7.4,1.4),(.01,1.4)],n=16)
                box('steel',[s*115,293,-1960],[18,23,51],3,n=2)
                continue
            # This European car only has rear overriders.
            loc=[s*476,384,2064]
            # Tapered cast chrome guards with a flattened tread and a
            # cupped top return. The inboard rubber gaskets are separate.
            u,v=grid(37,35)
            a=u*2*pi
            top=sm(.935,1,v)
            base=1-sm(0,.093,v)
            shoulder=sm(.39,.53,v)
            width=36+4*sin(v*pi)-3*v-5*top-5*base
            x=loc[0]+np.sign(cos(a))*abs(cos(a))**.56*width
            y=loc[1]+(v-.5)*272
            lip=44+19*sin(v*pi)-13*shoulder-8*top-14*base
            z=loc[2]+d*(12-15*v+np.sign(sin(a))*abs(sin(a))**.61*lip)
            frontface=vec(x,y,z)
            patch('chrome',frontface)
            for k,ring in [(-1,frontface[0]),(1,frontface[-1])]:
                patch('chrome',np.stack([ring,ring*.01+.99*ring.mean(axis=0)+[0,3.5*k,0]]),[0,k,0])
            for f in (-1,1):
                track=frontface[:,0 if f>0 else 18]
                tube('rubber',track+[0,0,-13],3.8,7)
            box('rubber',[s*476,315,2123],[72,102,21],10,n=3)
            box('black',[s*589,359,2089],[116,76,27],8,n=3)
            box('chrome',[s*589,359,2100],[108,70,9],5,n=2)
            box('reflector',[s*589,359,2108],[101,63,16],7,n=3)
            for sign in (-1,1):
                roll('steel',[s*589+sign*42,359,2116],[0,0,1],[(2.2,-2),(2.6,0),(1.65,.54),(.01,.9)],n=12)
    engine()

def engine():
    # Flat four viewed below the rear apron. The upper tin is tucked
    # behind the wings. A ribbed sump shows below the transverse can.
    box('black',[0,396,1511],[964,330,497],42,n=2)
    box('enamel',[0,255,1494],[413,163,407],41,n=2)
    box('disc',[0,209,1553],[293,104,291],26,n=2)
    for x in range(-126,127,21):
        box('disc',[x,173,1559],[6,46,224],2.6,n=1)
    roll('grille',[0,152,1587],[0,-1,0],[(79,-8),(78,2),(75,6),(.01,6)],n=24)
    for a in span(0,2*pi,7)[:-1]:
        roll('disc',[64*cos(a),146,1587+64*sin(a)],[0,-1,0],[(5,-1),(5,4),(.01,4)],n=6)
    # Rolled end seams, two steel straps and the short mounting ears.
    c=[0,283,1762]
    end=np.array([[.01,548],[67,548],[82,544],[89,539],[91,536],
                  [91,531],[87,528],[88,508],[88,377]])
    roll('disc',c,[1,0,0],np.vstack([end*[1,-1],end[::-1]]),n=36)
    for s in (-1,1):
        roll('enamel',[s*331,*c[1:]],[1,0,0],
             [(87,-12),(91,-12),(92,-9),(92,9),(91,12),(87,12)],n=32)
        box('disc',[s*331,349,1826],[26,115,10],2,n=1)
        roll('steel',[s*331,384,1830],[0,0,1],[(7,-1),(7,6),(.01,6)],n=6)
        box('black',[s*321,291,1482],[192,149,317],52,n=2)
        tube('disc',curve([s*422,294,1268],[s*431,222,1465],
             [s*439,209,1616],[s*424,253,1718],n=12),27,14,up=[0,1,0])
        roll('enamel',[s*439,208,1594],[0,.037,1],
             [(25,-14),(32,-13),(33,13),(25,14)],n=16)
        box('disc',[s*311,212,1588],[163,52,123],22,n=2)
        tube('black',curve([s*218,232,1489],[s*321,184,1556],
             [s*394,188,1544],[s*462,344,1437],n=13),14,9,up=[0,0,1])
    # A single centre outlet returns along the can and swings down
    # through the left-hand cutout. Keep the chrome finisher hollow.
    pipe=curve([0,291,1811],[-19,285,1883],[-97,280,1906],[-341,276,1905],
               [-544,270,1910],[-613,262,1926],[-643,256,1963],[-647,252,2008],
               n=29,smooth=False)
    tube('disc',pipe,29,18,up=[0,1,0])
    for x in [-262,-286]:
        roll('steel',[x,277,1906],[1,0,0],[(28,-5),(32,-5),(32,5),(28,5)],n=20)
    c=np.array([-647,246,2040])
    roll('steel',c,[0,-.17,1],[(31,-76),(36,-48),(35,42),(34,45),(31,45),(29,43)])
    roll('black',c,[0,-.17,1],[(29,43),(29,24),(28,-52),(.01,-55)])

def badges():
    # Engine cooling louvres following the central compound curvature.
    z=span(1464,1704,21)
    x=span(-478,478,63)
    xx=x*(1-.032*((z[:,None]-1584)/120)**6)
    y=deck(xx,z[:,None])
    p=vec(xx,y+5,z[:,None])
    patch('grille',p,[0,1,0])
    for line in [p[0],p[-1],p[:,0],p[:,-1]]:
        tube('shut',line,6,7)
        tube('chrome',line+[0,4,0],3.8,8)
    # Keep the five supports and all horizontal slats in one draw.
    # V flags the close pitch that needs filtering in long shots.
    for line in p[1:-1]:
        tube('grilleSilver',line+[0,5,0],2.6,5,uv=vec(span(n=len(line))[:,None],np.zeros(6)))
    for k in [5,18,31,44,57]:
        tube('grilleSilver',p[:,k]+[0,6,0],3.3,6,uv=vec(span(n=len(p))[:,None],np.ones(7)))
    # Thin, raised cast letters. Compact stroked geometry, with a dark edge.
    lettering=dict(P=[[(-1,-1),(-1,1),(.8,1),(1,.7),(1,.3),(.9,0),(-1,0)]],
      O=[[(-.74,-1),(-1,-.74),(-1,.74),(-.74,1),(.74,1),(1,.74),(1,-.74),(.74,-1),(-.74,-1)]],
      R=[[(-1,-1),(-1,1),(.85,1),(1,.77),(1,.28),(.82,0),(-1,0)],[(.2,0),(1,-1)]],
      S=[[(1,1),(-.84,1),(-1,.75),(-1,.3),(-.83,0),(.83,0),(1,-.22),(1,-.77),(.76,-1),(-1,-1)]],
      C=[[(1,1),(-.77,1),(-1,.6),(-1,-.6),(-.7,-1),(1,-1)]],
      H=[[(-1,-1),(-1,1)],[(1,-1),(1,1)],[(-1,0),(1,0)]],
      E=[[(1,1),(-1,1),(-1,-1),(1,-1)],[(-1,0),(.79,0)]])
    lettering.update({'9':[[(-1,-1),(.86,-1),(1,-.82),(1,.82),(.82,1),(-.79,1),(-1,.88),(-1,.09),(-.79,-.05),(1,-.05)]],
                      '1':[[(-.4,1),(.25,1),(.25,-1)]],
                      '2':[[(-1,1),(.8,1),(1,.76),(1,.3),(.69,0),(-.83,0),(-1,-.26),(-1,-1),(1,-1)]]})
    for logo,z0,spacing,wide,tall in [('PORSCHE',1960,116,24,11),('912',1736,38,14,9)]:
        for i,ch in enumerate(logo):
            for stroke in lettering[ch]:
                x,g=np.array(stroke).T
                x=x*wide+spacing*(i-(len(logo)-1)/2)
                z=z0-g*tall
                p=vec(x,deck(x,z),z)
                tube('rubber',p+[0,2,1],4,6,up=[0,1,0])
                tube('chrome',p+[0,6,2],3.4,7,up=[0,1,0])
    # A shallow domed escutcheon at the foot of the bonnet. In a front
    # view the photographer's right is the car's left. The emblem carries
    # its own outline, so do not squeeze the UVs a second time.
    u,v=grid(15,17)
    z=-1774-70*v
    x=(.5-u)*56
    camber=4.3-1.48*(2*u-1)**2-1.26*(2*v-1)**2
    patch('badge',vec(x,deck(x,z)+camber,z),[0,1,-1],uv=vec(u,v))
