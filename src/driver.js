import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three/webgpu'
import {wgslFn,Fn,attribute,uniform,varying,cubeTexture,reflectVector,vec3,vec4,texture,uv,
  positionGeometry,normalGeometry,normalLocal,normalMap,positionView,vec2} from 'three/tsl'
import {gripPose,armShader,hub,fingerWeights} from './grip.js'

const arm=wgslFn(armShader)

// Keep the perforations, sleeve ribs and folded seams in the rest pose
// so that small features follow the moving fabric, including its normals.
const textile=wgslFn(`
fn hideAndCotton(p:vec3f,base:vec3f,seam:vec3f,knit:vec3f,arm:vec3f)->vec4f{
  let leather=smoothstep(.07,.291,base.r-.61*base.g);
  let u=vec2f(p.z+p.y*.417+p.x*.28,p.x*.56-p.y*.799)*161.;
  let stitch=length(fract(vec2f(u.x+floor(u.y)*.5,u.y))-.5);
  let hole=(1.-smoothstep(.079,.185,stitch))*(1.-smoothstep(.36,1.31,length(fwidth(u))));
  let piping=1.-smoothstep(.006,.011,abs(fract((p.x+.322)*7.+p.z*2.8)-.5));
  let grain=clamp(.921+.916*(seam.g-.49)+.65*(seam.r-.51),.518,1.52);
  let glove=vec3f(.086,.028,.0087)*grain*(.93+.44*(knit.r-.56))*(1.-.79*hole)*(1.+.42*piping);
  let peel=.000087*(seam.g+seam.r-1.)-.000088*hole+.000056*piping;

  let angle=atan2(arm.y,arm.x+.00001);
  let armWeight=(1.-smoothstep(.07,.105,length(arm.xy)))*smoothstep(-.235,-.145,arm.z);
  let d=arm.z+.002*sin(angle*3.)+.001*sin(angle*5.);
  let cuff=armWeight*smoothstep(-.052,-.05,d);
  let rib=.5+.5*cos(76.*angle);
  let hem=1.-smoothstep(.0009,.0021,abs(d+.051));
  let thread=(1.-smoothstep(.00025,.00061,abs(d+.0543)))*smoothstep(-.94,-.4,cos(65.*angle));
  let crease=.62*sin(173.*d+3.1*sin(angle*2.)+.92*knit.g)+.38*sin(259.*d+1.41*sin(angle*3.));
  let relief=.00069*crease*(1.-cuff)+.00016*rib*cuff-.00045*hem+.00018*thread;
  let warp=sin(p.y*3105.-1312.*p.x)*sin(1183.*p.y+3098.*p.z);
  let cloth=.89+.145*crease*armWeight+.173*warp+.73*(knit.g-.53)+.55*(seam.r-.5);
  let coat=vec3f(.035,.033,.027)*cloth*(.16+9.18*base.g)*(1.-cuff*(.37-.28*rib))*(1.+armWeight*(thread*.92-.43*hem));
  return vec4f(mix(coat,glove,leather),mix(relief*armWeight+.000023*warp,peel,leather));
}`)
const folds=wgslFn(`
fn sleeveNormal(n:vec3f,p:vec3f,height:f32)->vec3f{
  let u=dpdx(p); let v=dpdy(p);
  let a=cross(v,n); let b=cross(n,u);
  let det=dot(u,a);
  let slope=(a*dpdx(height)+b*dpdy(height))*sign(det)/max(abs(det),1.e-8);
  return normalize(n-slope*min(.77,.37/max(length(slope),.001)));
}`)

function sleeveFrame([,e,h]){
  const wrist=new T.Vector3(...h),z=wrist.clone().sub(new T.Vector3(...e)).normalize()
  const x=new T.Vector3(1,0,0).cross(z).normalize(),y=z.clone().cross(x)
  return uniform(new T.Matrix4().makeBasis(x,y,z).setPosition(wrist).invert())
}

// Laminated amber sun lenses and a narrow tortoiseshell frame, attached to
// the same pivot as the driver's head. Distances are in metres.
function shades(look,cube){
  const rims=[],glass=[]
  function tube(points,width,closed=false){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
    rims.push(new T.TubeGeometry(path,closed?48:19,width,7,closed))
  }
  for(let s of [-1,1]){
    const P=[],ix=[],N=48
    const curve=(t,k)=>{
      const u=Math.cos(t),v=Math.sin(t)
      const x=(.036+.0271*u*k*(1.+.127*v))*s
      const y=.144+(.0209-.0028*v)*k*v*(1.-.117*u)
      return [x,y,.0981-.0143*u*k-.0052*(u*u+v*v)*k*k+.129*(y-.144)]
    }
    const edge=[]
    for(let i=0;i<5;i++){
      for(let j=0;j<N;j++){
        const p=curve(j*2*Math.PI/N,(i+.001)/4)
        P.push(...p)
        if(i===4)edge.push(p)
        if(i>0){
          const a=i*N+j,b=i*N+(j+1)%N
          ix.push(a,b,a-N,a-N,b,b-N)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(P,3))
    g.setIndex(ix)
    g.computeVertexNormals()
    glass.push(g)
    tube(edge,.00251,true)
    tube([[s*.058,.156,.086],[s*.065,.155,.078],[s*.073,.152,.035],[s*.075,.144,-.012],[s*.077,.127,-.029]],.00247)
  }
  tube([[-.01,.152,.108],[-.004,.155,.106],[.004,.155,.106],[.01,.152,.108]],.00236)
  tube([[-.016,.162,.102],[0,.164,.105],[.016,.162,.102]],.00162)
  const acetate=new T.MeshStandardMaterial({color:0x26160b,roughness:.29})
  const lens=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  lens.colorNode=cubeTexture(cube,reflectVector,1.24).rgb.mul(.034).add(vec3(.007,.005,.003))
  const frame=new T.Mesh(mergeGeometries(rims),acetate)
  frame.castShadow=frame.receiveShadow=true
  look.add(frame,new T.Mesh(mergeGeometries(glass),lens))
}

export function driver(a,body,original,cube){
  const passenger=new T.Group()
  body.add(passenger)
  const jacket=a.coat.getObjectByName('Coat')
  const top=a.portrait
  const inside=uniform(0)
  const pose=Array.from({length:7},()=>new T.Matrix4())
  fingerWeights(jacket)
  jacket.geometry.userData.armPose=pose
  const current=pose.map(m=>uniform(m)),previous=pose.map(m=>uniform(m.clone()))
  const look=new T.Group()
  look.position.set(-.333,.982,.211)
  top.position.set(0,-.014,0)
  top.rotation.y=Math.PI
  look.add(top)
  passenger.add(jacket,look)
  const turn=gripPose(jacket)
  const local=uniform(new T.Vector4(...jacket.position,jacket.scale.x))
  const old=jacket.material
  const coat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
  const weight=attribute('_arm','vec4')
  coat.positionNode=Fn(()=>{
    normalLocal.assign(arm(vec4(normalGeometry,0),weight,...current).normalize())
    return arm(vec4(positionGeometry,1),weight,...current)
  })()
  coat.lastPoseNode=arm(vec4(positionGeometry,1),weight,...previous)
  coat.maskNode=inside.lessThan(.5).or(varying(weight.xyz.dot(vec3(1))).greaterThan(.19))
  const rest=positionGeometry.mul(local.w).add(local.xyz)
  const [left,right]=jacket.userData.arms.map(sleeveFrame)
  const sleeve=varying(weight.w.lessThan(.5).select(left.mul(vec4(rest,1)),right.mul(vec4(rest,1))).xyz)
  const point=varying(rest)
  const projection=point.xy.add(point.z.mul(.84))
  const dyed=texture(old.map,uv()).rgb
  const fabric=textile(point,dyed,texture(a.hide,projection.mul(5.1)).rgb,
    texture(a.grass,projection.mul(1.26)).rgb,sleeve).toVar()
  // WebGPU accepts normalised eight-bit data in pairs or fours.
  const packed=jacket.geometry.getAttribute('_cavity')
  const sky=Float32Array.from({length:packed.count},(_,i)=>packed.getX(i))
  jacket.geometry.setAttribute('_cavity',new T.BufferAttribute(sky,1))
  const light=varying(attribute('_cavity','float'))
  coat.aoNode=light
  coat.colorNode=fabric.rgb.mul(light.mul(.44).add(.56))
  coat.roughnessNode=dyed.r.smoothstep(.07,.48).mul(-.237).add(.861).add(light.oneMinus().mul(.15))
  coat.normalNode=folds(normalMap(texture(old.normalMap),vec2(.52)),positionView,fabric.a)
  jacket.material=coat
  jacket.castShadow=jacket.receiveShadow=true
  top.traverse(m=>{
    if(!m.isMesh)return
    m.material.color.setRGB(.719,.653,.605)
    m.material.side=T.FrontSide
    m.castShadow=m.receiveShadow=true
  })
  shades(top,cube)
  const shaft=new T.Group(),wheel=original.getObjectByName('steering')
  shaft.position.copy(hub)
  original.add(shaft)
  wheel.position.sub(hub)
  shaft.add(wheel)
  function savePose(){
    for(let i=0;i<pose.length;i++)previous[i].value.copy(pose[i])
  }
  return {look,jacket,passenger,savePose,reaching:false,update(v){
    const wheel=v.wheel||0
    this.reaching=v.cockpit&&v.shift<1
    turn(pose,shaft.quaternion,wheel,v.cockpit,v)
    look.visible=!v.cockpit
    inside.value=v.cockpit?1:0
    look.rotation.set(-.039-(v.nod||0)*.49,.029+.159*wheel+.018*Math.sin(v.s*.047),.009-.34*(v.roll||0),'YXZ')
  }}
}
