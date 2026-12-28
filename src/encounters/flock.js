import {Shape,mesh,group,tint} from './shape.js'
import {TAU,noise,hash,frame,landY,clamp,smooth,mix,mod} from '../route.js'
import {sealHeight} from '../road-profile.js'
import {MeshBasicNodeMaterial,MeshStandardNodeMaterial,BufferAttribute,PlaneGeometry} from 'three/webgpu'
import {attribute,uv,wgslFn,positionGeometry,vec3} from 'three/tsl'
import {emboss} from '../trim.js'

const {sin,cos,abs,min,max,hypot,PI,atan2,sqrt}=Math
const hoof=0x312b27,hide=0xc5b495
const wool=[0xdacaa5,0xede0be,0xbfb099]
// Matted locks break into fine crimps. Sample in body space to keep
// the pattern attached during the walk, and filter as each lock falls
// below a pixel. No additional image download.
const lock=wgslFn(`
fn wool(p:vec3f)->vec2f{
  let d=max(length(dpdx(p)),length(dpdy(p)));
  var cell=p*vec3f(31.,23.,33.);
  var h=0.;
  var light=0.;
  var strength=1.;
  for(var k=0;k<3;k++){
    let a=cell+.34*sin(cell.zxy*3.4)+.16*sin(cell.yzx*6.7);
    let q=floor(a);
    let phase=fract(sin(dot(q,vec3f(132.7,51.7,76.54)))*139.71);
    let valley=length(fract(a)-.5);
    let ridge=sin(valley*18.+phase*1.8);
    let crown=smoothstep(.02,.76,valley);
    let weight=strength*(1.-smoothstep(.008,.052,d/strength));
    h+=weight*(.0015*ridge-.004*crown);
    light+=(.137*ridge+.186*(phase-.5)+.21*(.58-crown))*weight;
    cell=cell.yzx*2.42;
    strength*=.48;
  }
  return vec2f(h,1.+light);
}`)
function crimp(scale=1,strength=1){
  const m=new MeshStandardNodeMaterial({vertexColors:true,roughness:.98})
  const curls=lock(positionGeometry.mul(scale)).toVar()
  m.colorNode=vec3(curls.y.sub(1).mul(strength).add(1))
  m.normalNode=emboss(curls.x.mul(strength/scale))
  return m
}
function fleece(seed){
  // Deep crimp along the flank. End each tuft in a lighter tip and
  // let the light rake across the ridges of the displaced surface.
  return (p,u,v)=>{
    const [x,y,z]=p
    const a=noise(x*17-y*4,z*15+y*22+seed)
    const b=noise(x*39+z*11,y*38-z*30+seed)
    const k=.013*(a-.46)+.009*(b-.48)+.006*(hash(Math.round(u*2281+v*40393))-.5)
    p[1]+=k*cos(u*TAU)
    p[2]+=k*sin(u*TAU)
    p[4]=(.57+.42*a+.36*b)*(.42+.58*smooth(.29,.63,y))
  }
}

function body(index){
  const coat=wool[index]
  const s=new Shape()
  // From the brisket to the dock, including the hollow behind the withers.
  s.loft('x',[
    [-.505,.596,0,.015,.024],[-.463,.573,0,.153,.121],[-.383,.542,0,.223,.183],
    [-.29,.535,0,.232,.195],[-.133,.507,0,.216,.206],[.027,.507,0,.219,.211],
    [.179,.52,0,.224,.20],[.307,.54,0,.215,.193],[.392,.543,0,.186,.159],
    [.457,.55,0,.133,.116],[.494,.565,0,.054,.071],[.502,.57,0,.002,.002]
  ],coat,78,10,fleece(index))
  // The neck ruff overlaps the shoulder. Sparse wool near the dock
  // catches the low sun and gives way to mud at the heel.
  s.loft('x',[
    [-.56,.69,0,.059,.071],[-.507,.677,0,.141,.121],[-.456,.63,0,.188,.156],
    [-.383,.601,0,.204,.184],[-.31,.59,0,.188,.169],[-.174,.56,0,.088,.115]
  ],coat,56,10,fleece(index+7))
  s.tube([[.437,.677,0,.037],[.466,.648,0,.043],[.49,.593,0,.043],[.502,.54,0,.017],[.501,.533,0,.001]],tint(coat,hide,.49),15,4)
  return s.geometry()
}

function head(index,mat,fleece){
  const root=group()
  const coat=wool[index],face=index===2?0xb1a494:0xe5dbc4
  const s=new Shape()
  s.loft('x',[
    [-.234,-.047,0,.006,.026],[-.224,-.05,0,.029,.044],[-.194,-.042,0,.046,.051],
    [-.136,-.01,0,.069,.065],[-.086,.007,0,.088,.084],[-.033,.019,0,.102,.094],
    [.021,.03,0,.094,.084],[.071,.015,0,.061,.064],[.099,.004,0,.001,.002]
  ],face,34,4,(p,u,v)=>{
    const mask=smooth(-.21,-.08,p[0])*smooth(.054,-.014,p[1])
    const temple=Math.exp(-(((p[0]+.099)/.048)**2+((p[1]-.041)/.022)**2))
    p[4]=(.94+.17*noise(v*39,u*57))*(1-.28*mask-.31*temple)
  })
  s.loft('x',[
    [-.22,-.074,0,.006,.021],[-.194,-.081,0,.017,.035],[-.158,-.07,0,.022,.043],
    [-.122,-.051,0,.022,.049],[-.074,-.037,0,.022,.051]
  ],tint(face,hide,.22))
  s.oval([-.224,-.043,0],[.014,.016,.034],0x655854,[0,0,-.34])
  s.tube([[-.234,-.071,0,.001],[-.236,-.058,0,.002],[-.236,-.05,0,.002]],0x3b2c2a)
  // A woolly poll, lid folds, amber horizontal pupils and split lip.
  new Shape().oval([.014,.088,0],[.083,.049,.079],coat,[0,0,-.14],24,13).add(root,fleece)
  const ears=[],eyes=[]
  for(const side of [-1,1]){
    const z=d=>side*d
    s.oval([-.233,-.044,z(.022)],[.006,.006,.012],0x221d1a,[.52*side,.24*side,0])
    s.tube([[-.227,-.069,0,.002],[-.216,-.072,z(.026),.0021],[-.189,-.072,z(.043),.001],[-.176,-.07,z(.047),.0006]],0x594341)
    s.oval([-.102,.034,z(.068)],[.039,.026,.013],tint(face,0x554236,.64),[0,-side*.47,0])
    const eye=group(root,-.106,.039,z(.075))
    eye.rotation.y=-side*.45
    const iris=new Shape()
    iris.oval([0,0,0],[.021,.011,.006],0x352922)
    iris.oval([-.003,0,z(.004)],[.012,.008,.005],0x8f6c45)
    iris.oval([-.003,0,z(.008)],[.011,.0035,.002],0x140e09)
    iris.oval([-.01,.004,z(.009)],[.002,.0016,.0013],0xfff8e3,null,6,4)
    iris.add(eye,mat)
    eyes.push(eye)
    s.tube([[-.14,.037,z(.059),.003],[-.114,.052,z(.071),.008],[-.09,.054,z(.077),.009],[-.059,.039,z(.086),.003]],face)
    const ear=group(root,-.012,.068,z(.063))
    const blade=new Shape()
    blade.loft('z',[
      [0,0,0,.026,.023],[z(.034),.005,.009,.024,.035],[z(.078),.021,.022,.017,.034],
      [z(.113),.023,.033,.009,.017],[z(.13),.022,.037,.001,.001]
    ],face,22,6,(p,u,v)=>{
      const cup=smooth(.1,.32,v)*smooth(.95,.79,v)*smooth(-.35,-.8,cos(u*TAU))
      p[0]+=.016*cup
      p[3]=tint(face,0x996756,cup)
    })
    blade.add(ear,mat)
    ears.push(ear)
  }
  s.add(root,mat)
  return {root,ears,eyes}
}

function legShapes(front){
  const upper=new Shape()
  upper.loft('y',[
    [-.252,0,0,.017,.015],[-.227,0,0,.034,.032],[-.16,0,.007,.041,.047],
    [-.096,0,0,.066,.085],[.016,0,front?0:-.024,.094,front?.098:.121],
    [.108,0,0,.061,.08],[.14,0,0,.004,.004]
  ],hide,18,3,(p,u,v)=>{
    p[3]=tint(hide,0xd3c7ae,smooth(.22,.7,v))
    p[4]=.47+.39*v+.23*noise(u*22,v*27)
  })
  const lower=new Shape().loft('y',[
    [-.236,0,0,.017,.021],[-.211,0,0,.025,.023],[-.143,0,0,.016,.017],[-.068,0,0,.019,.021],
    [-.018,0,0,.03,.025],[.019,0,0,.028,.029],[.032,0,0,.013,.018]
  ],hide,12,3,(p,u,v)=>p[4]=.45+v*.31)
  const foot=new Shape()
  foot.oval([0,.061,0],[.025,.041,.022],0x9e8567,[0,0,-.31])
  for(const side of [-1,1]){
    foot.loft('y',[
      [.001,side*.012,-.016,.011,.034],[.017,side*.012,-.017,.012,.033],
      [.039,side*.009,-.007,.012,.019],[.05,side*.009,-.001,.01,.017]
    ],hoof,10,2)
  }
  return [upper,lower,foot].map(s=>s.geometry())
}
function articulate(parent,parts,mat,coat,leg){
  const [top,shin,foot]=parts.map((g,i)=>mesh(parent,g,i?mat:coat))
  const front=leg<2
  const side=leg%2?-1:1
  const x=front?-.315:.311,z=side*(front?.105:.116)
  const phase=[.0,.5,.71,.21][leg]
  return (cycle,stride,walking,torso,ground)=>{
    // A four-beat lateral walk. The hoof travels rearward at road
    // speed throughout stance, clearing the seal only during swing.
    const p=mod(cycle+phase,1),swing=clamp((p-.61)/.39)
    const dx=(p-.305-smooth(0,1,swing))*stride*walking+side*.021
    const lift=.091*sin(PI*swing)**2*walking
    const y=ground(x+dx,z)+lift
    const hip=torso+.476
    const dy=hip-y-.079
    const folded=sqrt(max(.00068,.226**2-(dx*dx+dy*dy)*.25))
    const bend=front?-.01-folded*.15-lift*.85:.016+folded*.39+lift*.47
    const midX=dx*.5+bend,midY=hip-dy*.5+bend*dx/dy
    top.position.set(x,hip,z)
    top.rotation.z=atan2(midX,hip-midY)
    top.scale.y=hypot(midX,hip-midY)/.228
    shin.position.set(x+midX,midY,z)
    shin.rotation.z=atan2(dx-midX,midY-y-.079)
    shin.scale.y=hypot(dx-midX,midY-y-.079)/.214
    foot.position.set(x+dx,y,z)
    foot.rotation.z=lift*4.1*cos(PI*swing)
    return foot.position
  }
}

// A hoof is about as wide as one texel on the 49 m shadow map. Fill
// the contact underneath it separately, tapering to zero as it lifts.
// Five small patches in a single mesh follow the crown of the road.
function contact(parent){
  const g=new PlaneGeometry(1,1,2,2)
  const {position,uv:st}=g.attributes
  const index=g.index.array
  const n=position.count,total=n*5
  const p=new BufferAttribute(new Float32Array(total*3),3)
  const weight=new BufferAttribute(new Float32Array(total),1)
  const xy=new BufferAttribute(new Float32Array(total*2),2)
  const indices=[]
  for(let i=0;i<5;i++){
    xy.array.set(st.array,i*st.array.length)
    for(const id of index)indices.push(i*n+id)
  }
  g.setAttribute('position',p)
  g.setAttribute('uv',xy)
  g.deleteAttribute('normal')
  g.setAttribute('contact',weight)
  g.setIndex(indices)
  const shade=new MeshBasicNodeMaterial({color:0x0c1016,transparent:true,depthWrite:false})
  const d=uv().sub(.5).length().mul(2)
  shade.opacityNode=d.smoothstep(0,1).oneMinus().pow(2).mul(attribute('contact','float'))
  const shadow=mesh(parent,g,shade)
  shadow.frustumCulled=shadow.castShadow=false
  return (ground,legs,offset)=>{
    shadow.visible=abs(offset)<4.21
    if(!shadow.visible)return
    for(let i=0;i<5;i++){
      const x=i?legs[i-1].x-.013:0,z=i?legs[i-1].z:0
      const lift=i?max(0,legs[i-1].y-ground(x,z)):0
      const a=i?.78*smooth(.083,0,lift):.295
      for(let j=0;j<n;j++){
        const u=x+position.getX(j)*(i?.304+lift:2.23)
        const v=z-position.getY(j)*(i?.217+lift:1.5)
        const k=n*i+j
        p.setXYZ(k,u,ground(u,v)+.004,v)
        weight.setX(k,a)
      }
    }
    p.needsUpdate=weight.needsUpdate=true
  }
}

function ewe(parent,mat,index,parts,coat){
  const root=group(parent),torso=group(root)
  mesh(torso,body(index),coat)
  const face=head(index,mat,coat)
  face.root.name='Ewe head'
  torso.add(face.root)
  const feet=contact(root)
  const legs=Array.from({length:4},(_,i)=>articulate(root,parts[+(i<2)],mat,coat,i))
  return (sheep,state)=>{
    const {x,s,size,phase,travel,look,rest}=sheep
    const r=frame(s),t=state.time+index*8
    const dx=Math.tan(r.yaw),dh=Math.tan(r.pitch)/cos(r.yaw)
    const ground=(along,across)=>{
      const q=x+(along-dx*across)*size
      if(abs(q)<3.62)return r.h+sealHeight(q)-across*size*dh
      return landY(s-across*size,q)
    }
    const base=ground(0,0)
    root.position.set(r.x+x,base,state.origin-s)
    root.scale.setScalar(size)
    const gait=1-rest,stride=.815,cycle=travel/(size*stride)+phase
    const step=sin(TAU*cycle)
    torso.position.y=.009*sin(t*3.1)*rest+gait*(.009+.014*sin(TAU*cycle*2))
    torso.rotation.x=.046*step*gait
    torso.rotation.z=.025*step*gait+clamp((ground(.32,0)-ground(-.32,0))/(.64*size),-.19,.19)
    const graze=rest*(1-look)*(.71+.21*sin(t*.75))
    const shoulder=-.447+.069*look
    face.root.position.set(shoulder,.768+.016*step*gait-.077*graze,.013+look*.114)
    // Sight the windscreen, which can be either side of the striper.
    const gaze=atan2(s-state.s,r.x+x+size*shoulder-frame(state.s).x-state.offset)
    face.root.rotation.set(.03*sin(t*2.8)+look*.104,
      mix(.09*sin(t*.85)+.052,gaze,look),
      .144+.058*sin(t*2.4)+graze*.74-look*.046,'YXZ')
    const blink=1-(1-look)*smooth(.092,.016,abs(mod(t,4.03)-2.91))
    for(let i=0;i<2;i++){
      const side=2*i-1,k=t+3*i
      const flick=max(0,cos(k*3))**21
      face.eyes[i].scale.y=max(.069,blink)
      face.ears[i].rotation.x=side*(.078-.376*look+.275*flick)
      face.ears[i].rotation.y=side*(.18+.126*sin(t*2.93)-.29*flick-.41*look)
    }
    const y=(dx,z)=>(ground(dx,z)-base)/size
    feet(y,legs.map(leg=>leg(cycle,stride,gait,torso.position.y,y)),x)
  }
}
export function create(){
  const root=group(),mat=crimp(3.55,.39),coat=crimp()
  const parts=[legShapes(false),legShapes(true)]
  const animals=[0,1,2].map(i=>ewe(root,mat,i,parts,coat))
  return {group:root,pose(event,state){
    animals.forEach((pose,i)=>pose(event.sheep[i],state))
  }}
}
