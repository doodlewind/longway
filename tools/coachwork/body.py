"""1969 long-wheelbase narrow body. Patches share analytic shut lines.
A cross section runs from the centre of the lid to a rolled outer sill."""
from coach import *

AX=1134
# Slender steel wings. The first two stations are behind the horn grilles.
wing=spline((-1920,538),(-1850,654),(-1750,777),(-1650,804),(-1360,826),(-1040,839),(-695,853),(-440,860),(130,859),(672,857),(1080,882),(1350,867),(1560,813),(1760,732),(1920,653),(2040,567))
shoulder=spline((-1920,514),(-1810,601),(-1730,623),(-1380,642),(-890,667),(-530,674),(250,676),(750,678),(1220,645),(1640,609),(1890,579),(2040,514))
breadth=spline((-1920,658),(-1850,729),(-1750,754),(-1600,773),(-1190,787),(-800,789),(0,780),(800,788),(1230,791),(1660,768),(1880,744),(1980,707),(2040,660))
centre=spline((-1920,496),(-1830,545),(-1720,599),(-1540,696),(-1280,775),(-950,841),(-708,899),(-565,911),(770,915),(1165,990),(1320,985),(1440,951),(1630,870),(1840,745),(1970,643),(2040,565))
bonnet=spline((-1920,376),(-1720,403),(-1350,458),(-940,532),(-730,572),(-540,605),(680,590),(1260,536),(1540,525),(2040,498))
def valley(z):
    return (1-sm(-840,-485,z))*13+sm(735,1410,z)*16
def screenFoot(u):
    return 911-49*u**4,-686+154*u**2
def crown(x,z):
    # The scuttle curves down under the lower windscreen gasket.
    # Roll it out to meet the wing instead of continuing the centre
    # of the bonnet straight through the corners of the glass.
    seat,along=screenFoot(x/682.)
    delta=seat-7.-(centre(along)-(x/bonnet(along))**2*valley(along))
    reach=sm(-537.,-21.,z-along)*(1.-sm(12.,391.,z-along))
    return centre(z)-(x/bonnet(z))**2*valley(z)+reach*delta
def deck(x,z):
    # Taper the centre pressing to the width of the fresh-air intake
    # just below the screen. The crown stays continuous outside it.
    rise=sm(-1231,-749,z)
    edge=lerp(288.,256.,rise)
    inset=(1-sm(edge-8.,edge+4.,abs(x)))*rise*(1-sm(-750,-730,z))
    return crown(x,z)-17.6*inset
def lip(z):
    dz=abs(abs(z)-AX)
    # semicircular crown flattens out into the doglegs
    return np.where(dz<=356,320+360*sqrt(np.maximum(0,1-(dz/356)**2)),np.maximum(208,320-5.1*(dz-356)))
def sill(z):
    a=abs(z)
    return 210+sm(1361,1515,a)*57+sm(1515,1760,a)*28+sm(1555,1840,a)*138
def bottom(z):
    fender=np.where(z<0,508*sm(-1660,-1691,z),539*sm(1730,1766,z))
    return np.maximum(fender,np.maximum(lip(z),sill(z)))
def sideX(y,z):
    a=np.maximum(0,wing(z)-y)
    # Tangent at the crown, nearly vertical at the rub strip.
    q=np.minimum(1,a/193)
    side=shoulder(z)+(breadth(z)-shoulder(z))*sqrt(np.maximum(0,2*q-q*q))
    side-=31*(1-sm(208,593,y))**1.32+11*(1-sm(211,235,y))
    delta=sqrt((abs(z)-AX)**2+np.maximum(0,y-320)**2)-357
    waist=sm(-1050,-605,z)*sm(887,529,z)
    side-=waist*(9.55*exp(-((y-386)/139)**2)-2.1*exp(-((y-676)/124)**2))
    # Shallow stamped recess under the door pull, and a slight convex
    # crown below the window line to turn the lower door into the sill.
    well=((y-732)/46)**2+((z-418)/82)**2
    side-=15.6*(1-sm(.13,1.36,well))
    side+=6.82*waist*exp(-((y-523)/189)**2)
    # The rolled wing tucks behind the bumper where the wheel opening
    # meets the apron. Follow the pressed lip on both returns.
    side-=112*sm(1470,1513,abs(z))*np.maximum(0.,(368.-y)/139.)**2
    return side+16.2*exp(-((delta-4)/34)**2)-4.3*exp(-((delta+1)/5.1)**2)
def hoodBand(t,z):
    # Share the folded wing's exact outer coordinate even down near the
    # lamps, where the rolled edge sits inside the nominal shoulder.
    x=lerp(bonnet(z),sideX(wing(z),z),t)
    # A short vertical return alongside the bonnet leaves a full
    # rectangular aperture for the grille at the bottom of the wing.
    y0=deck(bonnet(z),z)+21*np.clip((-1744.-z)/176.,0,1)**1.86
    y=lerp(y0,wing(z),t*t*(3-2*t))
    y-=t*(1-t)**2*(.023*(shoulder(z)-bonnet(z))+10.)
    return x,y
def press(x,y,z):
    # Countersunk circular opening in the pressed wing. Push the sheet into
    # the headlamp well behind its beaded chrome edge.
    p=vec(x,y,z)
    axis=unit(vec(.048*np.sign(x),.440,-.8967))
    d=p-vec(np.sign(x)*613,665,-1787)
    dot=np.sum(axis*d,axis=-1)
    radial=np.linalg.norm(d-dot[...,None]*axis,axis=-1)
    # Pull the wing to the machined rim on *both* sides. The folded
    # return sits behind the reflector to avoid closing the opening.
    weight=(1-sm(129,208,radial))*sm(-203,-88,dot)
    tangent=-2-.27*np.maximum(radial-123,-14)
    well=46*(1-sm(73,107,radial))
    depth=weight*(dot-tangent+well)
    return p-depth[...,None]*axis

def intake():
    x=span(-252,252,72)
    top=crown(x,-746)
    # Recessed plenum and rolled edge. The two small jets sit in the
    # fixed panel behind the diagonal ends of the bonnet shut line.
    face=vec(x,top+np.array([-16.5,-.7])[:,None],np.array([-751,-746])[:,None])
    patch('black',face,[0,.25,-1])
    tube('ivory',vec(x,top+1,-746),1.74,8)
    tube('shut',vec(x,top-15.4,-752),1.14,6)
    for h in [4.,8.,12.]:
        tube('grille',vec(x,top-h,-747.-h*.323),.84,6)
    for side in (-1,1):
        x0,z=side*312,-710
        y=deck(x0,z)
        roll('rubber',[x0,y+1,z],[0,1,0],[(8.4,-1),(8.7,2),(6.,3),(.1,3)],n=20)
        bead('chrome',[x0,y+4,z],None,[7.6,6.7,9.1],n=20,m=9)
        bead('black',[x0,y+6.2,z+8.],None,[2.,1.43,1.],n=8,m=4)

def wingStations():
    # Circular resampling avoids long skinny edges at either end of the cut.
    base=np.r_[-1920,-1917,span(-1694,-1672,29),-1692,-1668,-1661,span(-1910,-1580,54),span(-735,735,43),span(315,524,17),1734,span(1746,1766,23),1769,span(1520,2025,32),2035,2039,2040]
    knots=span(-pi/2,pi/2,75)
    z0=np.unique(np.r_[base,*[i*(AX+np.r_[-379,-375,-369,-363,-359,356*sin(knots),359,363,369,375,379]) for i in [-1,1]]])
    return z0

def wingSkin(sign):
    # Form one continuous sheet from the lip of the bonnet, over the
    # shoulder, down the side and to the folded edge of the wheel arch.
    # The last rows are also the trim lines above the indicator lenses.
    stations=wingStations()
    z=stations[:,None]
    t=np.unique(np.r_[(1-cos(span(0,pi,36)))*.5,[.181,.218,.249,.283,.327]])
    # Keep the upper rows level where the aperture drops steeply at
    # the outer end of a headlamp. Running the full section down there
    # would fold two triangles back under the pressed lip.
    u=t[1:]**1.26
    top,low=wing(z),bottom(z)
    pivot=lerp(lerp(top,low,.45),562.,sm(-1607,-1670,z)*sm(-1791,-1732,z))
    y=np.where(u<.45,lerp(top,pivot,u/.45),lerp(pivot,low,(u-.45)/.55))
    side=press(sign*sideX(y,z),y,z)
    x,y=hoodBand(span(n=23),z)
    p=np.concatenate([press(sign*x,y,z),side],axis=1)
    n=unit(sign*np.cross(np.gradient(p,stations,axis=0),np.gradient(p,axis=1)))
    # Where the circular arch turns down into a dogleg two rows can
    # be less than half a millimetre apart in Z and 15 mm apart in Y.
    # Differentiate the side panel at a fixed height, decoupling its
    # tangent from the cut line. Leave the shoulder and lamp pressings.
    h=side[...,1]
    e=.4
    dy=(sideX(h+e,z)-sideX(h-e,z))/(2*e)
    dz=(sideX(h,z+e)-sideX(h,z-e))/(2*e)
    rolloff=sm(6.,24.,wing(z)-h)*(1-sm(12,42,abs(abs(abs(z)-AX)-356)))
    panel=n[:,len(x[0]):]
    panel[:]=unit(lerp(panel,unit(vec(sign,-dy,-dz)),rolloff[...,None]))
    # Continue the tangent of the annular seating beneath the turned rim.
    # Neighbouring samples in the reflector well have a different tangent.
    axis=unit(np.array([sign*.048,.440,-.8967]))
    q=p-[sign*613,665,-1787]
    axial=np.sum(q*axis,axis=-1)
    spoke=q-axis*axial[...,None]
    radial=np.linalg.norm(spoke,axis=-1)
    weight=sm(99,116,radial)*(1-sm(129,143,radial))*sm(-28,-9,axial)
    n=unit(lerp(n,unit(axis+.27*unit(spoke)),weight[...,None]))
    return p,n

def wingReturn(sign,head):
    p,n=wingSkin(sign)
    stations=wingStations()
    # End the join inside the rubber trim, which hides its seam. Follow
    # the actual pressing through the steep drop to the indicator.
    y=p[:,-1,1]
    index=np.where((stations<-1660)&(y>=502))[0] if head else np.where((stations>1734)&(y>=535))[0][::-1]
    def cut(a):
        return np.vstack([a[index[0]],a[index[1:],-1]])
    return cut(p),cut(n)

def body():
    z0=wingStations()
    for sign in [-1,1]:
        z=z0[:,None]
        ybot=bottom(z)
        skin,normals=wingSkin(sign)
        patch('ivory',skin,[sign,1,0],normal=normals)
        # Join the inboard lip of the wing down to the shut line.
        cheek=skin[z0<-1744,0]
        x,_,zz=cheek.T
        patch('ivory',np.stack([cheek,vec(x,deck(x,zz)-2.,zz)]),[-sign,0,0])
        # Roll the arch return back into the inner wheelhouse.
        xb=sideX(ybot,z)
        returns=press(sign*(xb-[0,3,9,24]),ybot+[0,-2,-3,-2],z)
        patch('ivory',returns,[0,-1,0])
        # Keep a continuous black liner from the turned lip of the steel
        # to the bulkhead. An independently sampled arc left a crescent
        # of daylight through each wheelhouse on a low sightline.
        r=np.where((z0>-1732)&(z0<1752))[0]
        liner=vec(sign*(xb[r]-[24,109,191,233]),ybot[r]+[-2,12,21,23],z[r])
        liner[:,0]=returns[r,-1]
        liner[:,-1,0]=sign*510
        patch('black',liner,[0,-1,0])
        for axis in [-AX,AX]:
            arch=liner[abs(z0[r]-axis)<=386,-1]
            lower=211+43*sm(1390,1510,abs(arch[:,2]))
            patch('black',np.stack([arch,vec(sign*510,lower,arch[:,2])]),[sign,0,0])
        # Painted ledges under glass and the door-edge seam.
        outline=curve((-582,855),(-655,824),(-681,710),(-674,285),(-664,275),(-476,272),(245,271),(361,286),(436,427),(514,655),(527,796),(520,846),n=136,smooth=False)
        zz,yy=outline.T
        tube('shut',vec(sign*(sideX(yy,zz)+.5),yy,zz),2.25,n=6)
        zline=span(-713,595,30)
        # Return the polished rim over the black strip instead of putting
        # all three profiles at the same outer tangent.
        for radius,offset,mat in [(12,0,'rubber'),(10.1,4.8,'chrome'),(6.3,10.1,'rubber')]:
            p=vec(sign*(sideX(246,zline)+offset),246,zline)
            tube(mat,p,radius,12)
            for tip in (p[0],p[-1]):bead(mat,tip,None,[radius]*3,n=10)
        # flush circular access cover
        a=span(0,2*pi,30);yy=265+35*sin(a);zz=638+35*cos(a)
        tube('shut',vec(sign*(sideX(yy,zz)+1.2),yy,zz),1.8,5)
        # Chrome handles and the lock barrels
        # Handle tapers into its front mounting. The lock faces outward
        # and the sprung button at the rear is concentric with its shroud.
        z1,z2=326,490
        pocket=sideX(747,307)
        for end,zl in enumerate((z1,z2)):
            x=sign*(pocket-2)
            block=[20,34+12*end,31+22*end]
            box('rubber',[x,747,zl],block,8,n=2)
            box('chrome',[sign*(pocket+11),747,zl],[33,30+10*end,26+17*end],11,n=2)
        v,t=grid(33,13)
        t=2*pi*t
        h=7.4+v*4+5*v**6
        z=z1-11+(z2-z1+14)*v
        x=pocket+15+18*sin(v*pi*.86)**.79+10*cos(t)
        p=vec(sign*x,745+v*1.95+h*sin(t),z)
        patch('chrome',p,out=sign<0)
        bead('chrome',p[0,0]+[-sign*10,0,0],None,[11,7.5,6])
        base=[sign*(pocket+17),747,491]
        roll('chrome',base,[sign,0,0],[(18,0),(17,14),(14,18),(12,19),(11,17),(11,12)],n=28)
        roll('black',base,[sign,0,0],[(11,14),(10,17),(.01,17)],n=20)
        roll('rim',base,[sign,0,0],[(9,17),(9,23),(7,25),(.01,25)],n=20)
        box('shut',[sign*(pocket+42.4),747,491],[1.7,9,2.2],.4)
    # central decks, radiused shut gaps
    for front in [True,False]:
        z=np.unique(np.r_[span(-1920,-464,75),-751,-749,-744,-739,-732,-729]) if front else span(710,2040,78)
        t=np.r_[-1,-.994,span(-.985,.985,47),.994,1]
        x=bonnet(z)[:,None]*t
        if front:
            edge=lerp(288.,256.,sm(-1231,-749,z))
            # Reserve support loops for the shoulders of the pressing.
            # Keep the same vertex order across every section.
            ribs=edge[:,None]+[-15.,-8.,-4.,0.,4.,11.]
            left=(edge[:,None]-15.)*span(-1,1,27)
            outer=lerp(edge[:,None]+11.,bonnet(z)[:,None],
                       np.r_[span(.061,.958,11),.985,.994,1.])
            half=np.column_stack([ribs[:,1:],outer])
            x=np.column_stack([-half[:,::-1],left,half])
        y=deck(x,z[:,None])-(np.abs(x)>bonnet(z)[:,None]-.05)*1.8
        if front:
            # The scuttle turns down behind the windscreen gasket. Keep
            # the seal land, but clear the speaker basket and demisters.
            _,foot=screenFoot(x/682.)
            y-=17.5*sm(8.,64.,z[:,None]-foot)*(1.-sm(506.,580.,np.abs(x)))
        panel=vec(x,y,z[:,None])
        if front:
            # Roll the edge of the bonnet down to meet the top of the
            # bumper. Carry the support loops around the bend so that
            # the reflected sky rolls continuously over the pressing.
            a=panel[0]
            b=vec(a[:,0],431,-1961+12*(a[:,0]/376)**2)
            u=span(n=14)[1:,None,None]
            derivative=(a-panel[1])*3.15
            rolled=lerp(a,b,u*u*(3-2*u))+u*(1-u)*((1-u)*derivative-u*[0,-53,-3])
            panel=np.concatenate((rolled[::-1],panel))
        patch('ivory',panel,[0,1,0])
        if not front:
            # One continuous return around the upper corners of the
            # engine lid. Work in plan, then lay the gap on the crown.
            t=span(n=13)[1:-1,None]
            side=span(1434,2040,52)
            x=span(0,506,24)
            z=1428-26*(x/bonnet(1428))**6
            a=np.array([x[-1],z[-1]])
            b=a+[16.,-4.]
            d=np.array([bonnet(side[0]),side[0]])
            c=d+[.83,-18.]
            fillet=(1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
            half=np.vstack([vec(x,z),fillet,vec(bonnet(side),side)])
            x,z=np.vstack([half[:0:-1]*[-1,1],half]).T
            tube('shut',vec(x,deck(x,z)+.7,z),1.84,8,up=[0,1,0])
            continue
        for sign in [-1,1]:
            zz=span(-1744,-722,64)
            x=sign*bonnet(zz)
            seam=vec(x,deck(x,zz)+1.,zz)
            # Inboard of the lamp, the visible dark line follows
            # the upper edge of the turned wing right to the horn.
            lip=wingSkin(sign)[0][z0<-1744,0]
            seam=np.vstack([lip[0]+[0,-4,-19],lip+[0,.61,0],seam])
            tube('shut',seam,1.63,7)
        z=-739
        x=span(-bonnet(z),bonnet(z),43)
        zz=z+26*(x/bonnet(z))**6
        tube('shut',vec(x,deck(x,zz)+.4,zz),2.1,6)
    intake()
    # Floor, footwells, seat bulkhead, rear-quarter outer ledge
    box('black',[0,206,0],[1312,52,2688],24)
    box('black',[0,475,1021],[1100,572,483],60)
    box('black',[0,454,-960],[1055,512,550],35)
    box('leather',[0,799,992],[1246,105,549],49)
    # Paint wraps under the engine lid and registration recess.
    x=span(-502,502,44)
    z=2039-2*sm(428,500,abs(x))
    y0=565-15*(x/520)**2
    patch('ivory',vec(x,np.array([y0,y0-4,y0-12]),z+np.array([0,2.8,-7])[:,None]),[0,0,1])
    # Rounded return, separate folded underside and lamp over the plate.
    # The number plate is proud of a shallow pressing. Keep the face
    # flat across the mounting bolts and roll its two ends into the
    # bumper guards without a second inset around the registration.
    yy=span(235,556,43)[:,None]
    rear=z-33-52*(1-sm(224,303,yy))-10.4*(x/502)**2
    rear+=2.67*np.cos((yy-338)/132)
    patch('ivory',vec(x,yy,rear),[0,0,1])
    patch('ivory',vec(x,np.array([y0-12,y0-16,y0-20]),z+np.array([-7,-33,-65])[:,None]),[0,-1,.32])
    tube('rubber',vec(x,y0-13,z-11),3.7,6)
    box('chrome',[0,501,2012],[130,18,27],6,n=2)
    box('prism',[0,493,2014],[118,7,19],2,n=1)
    box('black',[0,387,2007],[374,136,8],4,n=2)
    # Upper crossmember above the transverse silencer.
    box('black',[0,406,1791],[1092,72,334],33,n=1)
    box('ivory',[0,366,-1830],[1334,138,180],64)
    # Stamped inner returns. The unibody ends behind the polished guards.
    for s in [-1,1]:
        for d in [-1,1]:
            z=span(1509,1781,40)*d
            y0=bottom(z)
            patch('ivory',vec(s*(sideX(y0,z)-23),np.stack([y0,np.minimum(y0,374+sm(1660,1775,abs(z))*78)]),z),[s,0,0])
            box('black',[s*568,344,d*1647],[130,146,209],59)
    # Tank cap on the driver's front wing
    a=span(0,pi*2,40);z=-923+91*cos(a);x=704+54*sin(a)
    y=wing(z)-193*(1-sqrt(1-np.clip((x-shoulder(z))/(breadth(z)-shoulder(z)),0,1)**2))
    y=np.where(x<shoulder(z),hoodBand((x-bonnet(z))/(shoulder(z)-bonnet(z)),z)[1],y)
    tube('shut',vec(-x,y+.3,z),1.6,6)
