// Original dial artwork. Printed marks are one atlas. The seven pointers
// sit between the printed layer and the curved glass, in separate pivots.
import * as T from 'three/webgpu'
import {uv,texture,cubeTexture,reflectVector,positionViewDirection,sampler,uniform,wgslFn} from 'three/tsl'
import {clamp,TAU} from './route.js'

const mint='#1f805c'
const degrees=Math.PI/180
export const layout=[
  [-.222,.043,'fuel'],[-.125,.0505,'oil'],[0,.065,'rpm'],[.127,.053,'speed'],[.232,.043,'clock']
]
const sweep=252,first=-126
function print(c,index){
  const [,,kind]=layout[index]
  c.save()
  c.translate(256+index*512,256)
  const circle=(radius,fill,stroke,b=2)=>{
    c.beginPath();c.arc(0,0,radius,0,TAU)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=b;c.stroke()}
  }
  const type=(text,x,y,size=19,tint=mint,font='Arial')=>{
    c.fillStyle=tint;c.font='500 '+size+'px '+font
    c.textAlign='center';c.textBaseline='middle'
    c.fillText(text,x,y)
  }
  const tick=(a,r1,r2,width=2,colour=mint)=>{
    c.save();c.rotate(a*degrees)
    c.fillStyle=colour;c.fillRect(-width*.5,-r2,width,r2-r1);c.restore()
  }
  const number=(n,a,r,size,colour=mint)=>type(n,r*Math.sin(a*degrees),-r*Math.cos(a*degrees),size,colour)
  const brush=c.createRadialGradient(-27,-117,22,0,0,256)
  brush.addColorStop(0,'#262c2b');brush.addColorStop(.71,'#111616');brush.addColorStop(.93,'#0a0e0e');brush.addColorStop(1,'#1c1b18')
  circle(256,brush,'#6c6f67',7)
  circle(237,null,'#353834',3)
  circle(122,'#161919','#928f83',2.7)
  circle(116,null,'#090908',5)
  if(kind==='speed'||kind==='rpm'){
    const steps=kind==='speed'?40:35
    for(let j=0;j<=steps;j++){
      const a=first+sweep*j/steps
      const major=kind==='rpm'?j%5===0:j%10===0
      const medium=kind==='speed'&&j%2===0
      tick(a,major?178:medium?187:200,222,major?6:medium?5:3)
      if(major)number(kind==='speed'?j*5:j/5,a,154,kind==='speed'?26:32)
    }
    if(kind==='rpm'){
      type('U P M / R P M',0,143,14)
      type('X 1000',0,159,14)
      for(let j=0;j<=9;j++)tick(78+j*1.57,174,225,3.4,'#ff4432')
      for(let j of [-1,1])type(j<0?'◀':'▶',34*j,-72,18,'#2b6343')
    }else{
      type('k m / h',0,155,20)
      for(let j=0;j<6;j++)tick(-70+j*1.5,171,217,3,'#f5553f')
      c.fillStyle='#060806'
      c.fillRect(-78,-94,156,40)
      c.fillRect(-63,54,126,40)
    }
  }else if(kind==='clock'){
    for(let k=0;k<60;k++)tick(k*6,k%5?198:178,222,k%5?2:7)
    for(let k=1;k<=12;k++)number(''+k,k*30,151,31)
    type('QUARZ',0,61,14)
    type('ZEIT',0,77,13)
  }else{
    for(let j=0;j<=24;j++){
      const a=-108+j*9
      tick(a,j%6?202:169,222,j%6?3:8,j<2||kind==='oil'&&j>22?'#db402a':mint)
    }
    const nums=kind==='fuel'?['0','1/2','1']:['50','100','150']
    nums.forEach((n,i)=>number(n,-101+101*i,145,25))
    type(kind==='fuel'?'TANK':'OEL',0,64,21)
    type(kind==='fuel'?'LTR':'°C',0,85,16)
    for(const k of [-1,1]){
      c.beginPath();c.arc(k*87,139,24,0,TAU)
      c.fillStyle=k<0?'#4c1411':'#112617';c.fill()
      c.strokeStyle='#736955';c.lineWidth=2.8;c.stroke()
    }
  }
  type('VDO',0,201,kind==='rpm'?15:18)
  type('GERMANY',0,220,10,'#91b09a')
  c.restore()
}
// The last column of the atlas holds the ten normal and ten red-on-ivory
// drum faces. Only two small uniforms change as distance accumulates.
function drums(c){
  c.save()
  c.translate(5*512,0)
  c.font='600 28px monospace'
  c.textAlign='center';c.textBaseline='middle'
  for(let k=0;k<20;k++){
    const x=k%5*96+48,y=Math.floor(k/5)*112+56
    const inverted=k>=10
    const paper=c.createLinearGradient(x,y-18,x,y+18)
    paper.addColorStop(0,inverted?'#b5a889':'#171512')
    paper.addColorStop(.41,inverted?'#ede9db':'#322d25')
    paper.addColorStop(1,inverted?'#a6927b':'#151310')
    c.fillStyle='#060806';c.fillRect(x-31,y-38,62,76)
    c.fillStyle=paper;c.fillRect(x-14,y-23,28,46)
    c.fillStyle=inverted?'#a12919':'#ecdec8'
    c.fillText(k%10,x,y+2)
  }
  c.restore()
}
export function counters(metres){
  const t=Math.floor(Math.max(metres,0)/100)
  return [(45312+Math.floor(t/10))%100000,(276+t)%10000]
}
const instrument=wgslFn(`
fn instrument(art:texture_2d<f32>,s:sampler,st:vec2f,odometer:vec2f,direction:vec3f,sky:vec3f,bias:f32)->vec3f{
  let tile=st.x*6.;
  let offset=vec2f(fract(tile)-.5,.5-st.y)*512.;
  let local=offset/256.;
  var coords=st;
  if(floor(tile)==3.&&abs(abs(offset.y)-74.)<17.){
    let trip=offset.y>0.;
    let count=select(5.,4.,trip);
    let px=offset.x+count*15.;
    if(px>=0.&&px<count*30.){
      let idx=floor(px/30.);
      let whole=floor(select(odometer.x,odometer.y,trip)/pow(10.,count-1.-idx)+.0001);
      let digit=whole%10.+select(0.,10.,trip&&idx==3.);
      let origin=vec2f(2608.+96.*(digit%5.),56.+112.*floor(digit/5.));
      let p=origin+vec2f(px-idx*30.-15.,offset.y-select(-74.,74.,trip));
      coords=vec2f(p.x/3072.,1.-p.y/512.);
    }
  }
  // Keep the numerals in the display pixel footprint. The TAA stratum
  // can be twice as wide. Filtering the ink to that footprint first
  // erases the thin ticks before they can be integrated over the jitter.
  let footprint=exp2(min(0.,bias+.153));
  let ink=textureSampleGrad(art,s,coords,dpdx(st)*footprint,dpdy(st)*footprint).rgb;
  let r=length(local);
  let shade=(1.-smoothstep(.794,1.04,r))*(.91+.09*local.y);
  // A curved cover sees the bright rear window in a small arc above
  // its centre, with a dark dash and steering column in the other half.
  let bend=local+vec2f(.21*direction.x,-.045+.1*direction.y);
  let arc=bend.y+.417-.29*bend.x*bend.x;
  let edge=1.-smoothstep(.832,.982,r);
  let sheen=exp(-arc*arc*15.8-2.13*bend.x*bend.x);
  let gleam=exp(-arc*arc*33.-15.*(bend.x-.437)*(bend.x-.437));
  let light=mix(sky,vec3f(dot(sky,vec3f(.25,.64,.11))),.82);
  let glow=light*(.002+.011*sheen+.013*gleam)+vec3f(.002,.003,.004)*sheen;
  return ink*(.34*shade+.065)+edge*glow;
}`)
// Concentric tooling on the aluminium centre of each hand.
const radial=wgslFn(`
fn brushedCap(st:vec2f,view:vec3f,sky:vec3f)->vec3f{
  let p=st*2.-1.;
  let r=length(p);
  let a=atan2(p.y+.00001,p.x)+view.x*1.3+.5;
  let glow=pow(abs(cos(a)),7.)+.36*pow(abs(sin(a)),3.);
  let edge=smoothstep(.82,.95,r);
  let tool=.93+.047*cos(r*47.)+.019*sin(r*21.);
  let base=vec3f(.88,.878,.84)*(.027+.163*glow)*tool;
  let env=mix(sky,vec3f(dot(sky,vec3f(.25,.64,.11))),.51);
  return base*(1.-edge*.41)+env*(.018+.062*edge);
}`)

export function dialFaces(){
  const canvas=document.createElement('canvas')
  canvas.width=3072;canvas.height=512
  const c=canvas.getContext('2d')
  for(let i=0;i<5;i++)print(c,i)
  drums(c)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}
export function instruments(group,metal,bakelite,cube,sampleBias){
  const dials=new T.MeshBasicNodeMaterial()
  const art=texture(dialFaces())
  const distance=uniform(new T.Vector2())
  const reflection=cubeTexture(cube,reflectVector,3.4).rgb
  dials.colorNode=instrument(art,sampler(art),uv(),distance,positionViewDirection,reflection,sampleBias)
  const cap=new T.MeshBasicNodeMaterial()
  cap.colorNode=radial(uv(),positionViewDirection,reflection)
  const rim=new T.MeshStandardNodeMaterial({color:0x796d60,metalness:.92,roughness:.13})
  rim.emissiveNode=cubeTexture(cube,reflectVector,1.6).rgb.mul(.064)
  const ivory=new T.MeshBasicMaterial({color:0x968e7b})
  const red=new T.MeshBasicMaterial({color:0xd93622})
  const add=(g,m,x,y,z)=>{
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z)
    group.add(o)
    return o
  }
  const pivots=[]
  for(let [i,[x,r,name]] of layout.entries()){
    const y=-.002-Math.abs(x)*.094
    const z=.012-Math.abs(x)*.029
    add(new T.CylinderGeometry(r+.0054,r+.0054,.037,68),bakelite,x,y,z-.018).rotation.x=Math.PI/2
    const face=new T.CircleGeometry(r*.99,72)
    const attr=face.attributes.uv
    for(let k=0;k<attr.count;k++)attr.setX(k,(i+attr.getX(k))/6)
    add(face,dials,x,y,z+.001)
    add(new T.TorusGeometry(r+.001,.00146,9,72),rim,x,y,z+.0048)
    add(new T.TorusGeometry(r-.0019,.00104,7,72),rim,x,y,z+.0042)
    add(new T.CylinderGeometry(r*.111,r*.118,.004,32),metal,x,y,z+.011).rotation.x=Math.PI/2
    add(new T.CircleGeometry(r*.112,32),cap,x,y,z+.0131)
    for(let j of [-1,1])add(new T.SphereGeometry(.0015,8,5),bakelite,x+j*r*.37,y,z+.002)
    const count=i===4?3:1
    for(let h=0;h<count;h++){
      const L=r*(h===0&&i===4?.578:.819),w=r*(h===2?.006:.016)
      const tail=h===2?.136:.245
      const hand=new T.Shape()
      hand.moveTo(0,-tail*r)
      hand.lineTo(-w*2.1,-.19*r)
      hand.lineTo(-w*1.34,0)
      hand.lineTo(-w*.54,L)
      hand.lineTo(w*.54,L)
      hand.lineTo(w*1.34,0)
      hand.lineTo(w*2.1,-.19*r)
      const g=new T.ExtrudeGeometry(hand,{bevelEnabled:false,depth:.00072})
      const tip=add(g,h===2?red:ivory,x,y,z+.005+h*.0016)
      pivots.push(tip)
    }
  }
  for(let o of pivots)o.removeFromParent()
  const hand=(i,degreesClockwise)=>{pivots[i].rotation.z=-degreesClockwise*degrees}
  return {pivots,update(state){
    const {speed=18,rpm=870+speed*128,travel=state.s,time=state.s/18}=state
    distance.value.fromArray(counters(travel))
    hand(0,-108+216*(.91-.63*(travel%162000)/162000))
    hand(1,-62+55*smoothTemp(time)+speed*.61)
    hand(2,first+clamp(rpm/7000)*sweep)
    hand(3,first+clamp(speed*3.6/200)*sweep)
    const clock=4*3600+8*60+time
    hand(4,clock/120)
    hand(5,clock/10)
    hand(6,Math.floor(clock)*6)
  }}
}
function smoothTemp(t){return 1-Math.exp(-Math.max(t,0)/100)}
