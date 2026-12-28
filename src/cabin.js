import {rear,wing as side,sightlines} from './rearview.js'
import * as T from 'three/webgpu'
import {texture,uv,vec3,mix,cubeTexture,reflectVector,float,positionGeometry,vec2} from 'three/tsl'
import {piece,block,sweep,consolidate} from './automobile.js'
import {target} from './develop.js'
import {instruments} from './instruments.js'
import {cockpitHub,columnTilt,rimRadius} from './grip.js'
import {dashTop} from './dash-top.js'
import {fascia} from './fascia.js'
import {cabinLight} from './cabin-light.js'
import {shifter} from './shifter.js'

const pi=Math.PI
function leather(a,color,r=.57){
  const m=new T.MeshStandardNodeMaterial({color,roughness:r})
  m.colorNode=vec3(new T.Color(color)).mul(texture(a.hide,uv().mul(1.61)).r.mul(.536).add(.73))
  m.normalMap=a.hide
  m.normalScale.set(.23,.23)
  return m
}
function wheelAssembly(a,palette,badge,light){
  const {metal,bakelite,hide}=palette
  const steering=new T.Group()
  const rim=new T.MeshPhysicalNodeMaterial({roughness:.427,specularIntensity:.039,clearcoat:.78,clearcoatRoughness:.088})
  // Veneer laid up along the rim, with short pores crossing the laminations.
  const angle=uv().x.mul(6.283185)
  const grain=texture(a.rock,vec2(angle.sin().mul(.049),uv().y))
  const layer=uv().y.mul(6.283185).sin()
  const vein=texture(a.ground,vec2(angle.cos().mul(.024),layer.mul(.294))
    .add(grain.r.mul(.006)).add(angle.mul(3).sin().mul(.002)))
  const fibre=texture(a.hide,uv().mul(vec2(3,1))).r
  const roll=layer.mul(19).add(grain.g).sin().mul(.108)
  const dye=vein.r.mul(.85).add(grain.g.mul(.53)).smoothstep(.411,.835)
    .add(roll).add(fibre.sub(.5).mul(1.27)).clamp()
  rim.colorNode=mix(vec3(.071,.003,.0001),vec3(.264,.051,.0027),dye)
  rim.emissiveNode=light.polish(2.68,.028,.163).mul(vec3(1,.72,.333))
  piece(steering,new T.TorusGeometry(rimRadius,.0131,38,148),rim,0,0,0)
  for(let z of [-.0098,.0098]){
    piece(steering,new T.TorusGeometry(.192,.00078,8,148),bakelite,0,0,z)
  }
  const cut=new T.Shape()
  cut.moveTo(-.018,.031);cut.lineTo(-.014,.151)
  cut.bezierCurveTo(-.014,.166,-.019,.17,-.024,.177)
  cut.lineTo(.024,.177);cut.bezierCurveTo(.019,.17,.014,.166,.014,.151)
  cut.lineTo(.018,.031);cut.closePath()
  for(let j=0;j<3;j++){
    const hole=new T.Path()
    hole.absarc(0,.076+j*.036,.0107-.001*j,0,2*pi,true)
    cut.holes.push(hole)
  }
  for(const angle of [-1.68,1.68,pi]){
    const geo=new T.ExtrudeGeometry(cut,{depth:.0026,bevelSegments:2,steps:1,bevelSize:.0007,bevelThickness:.00078,curveSegments:14})
    const attr=geo.attributes.position
    for(let i=0;i<attr.count;i++)attr.setZ(i,attr.getZ(i)+.035-.19*attr.getY(i))
    geo.computeVertexNormals()
    const arm=piece(steering,geo,metal,0,0,0)
    arm.rotation.z=angle
  }
  for(const [r,z,thickness,surface] of [[.0475,.007,.043,bakelite],[.049,.032,.005,metal],[.047,.037,.009,hide],[.042,.043,.006,bakelite]]){
    const o=piece(steering,new T.CylinderGeometry(r,r,thickness,58),surface,0,0,z)
    o.rotation.x=pi*.5
  }
  const crest=piece(steering,new T.PlaneGeometry(.029,.038),badge,0,.0002,.0465)
  const a0=crest.geometry.attributes.uv
  for(let k=0;k<a0.count;k++)a0.setY(k,1-a0.getY(k))
  for(let i=0;i<6;i++){
    const alpha=i*pi/3
    piece(steering,new T.SphereGeometry(.00221,7,5),metal,.037*Math.sin(alpha),.037*Math.cos(alpha),.046)
  }
  consolidate(steering)
  return steering
}

export function cabin(a,body,original,cube,finishes,bags,sampleBias){
  const {mat}=finishes
  const oldWheel=original.getObjectByName('steering')
  const mirrorGlass=original.getObjectByName('mirrorGlass')
  const group=new T.Group()
  body.add(group)
  const dashboard=new T.Group()
  const light=cabinLight(body,cube)
  const hide=leather(a,0x292626)
  const pad=leather(a,0x1d201f)
  const thread=new T.MeshStandardMaterial({color:0x928775,roughness:.942})
  const bakelite=new T.MeshStandardMaterial({color:0x131516,roughness:.39})
  const metal=new T.MeshStandardNodeMaterial({metalness:.739,roughness:.235,color:0x918982})
  metal.emissiveNode=cubeTexture(cube,reflectVector,2.11).rgb.mul(.319)
  const satin=new T.MeshStandardNodeMaterial({metalness:.669,roughness:.462})
  const brush=texture(a.hide,positionGeometry.xy.mul(vec2(.44,9.8))).r
  const sheen=brush.sub(.5).mul(2.1).add(1)
  satin.colorNode=vec3(new T.Color(0x8c867b)).mul(sheen)
  const skylight=cubeTexture(cube,vec3(0,1,0),6.6).rgb.dot(vec3(.37,.48,.15))
  satin.emissiveNode=cubeTexture(cube,reflectVector,4.92).rgb.mul(.154)
    .add(skylight.mul(vec3(.095,.091,.08))).mul(sheen)
  const diamond=new T.MeshBasicMaterial({color:0x912820})
  const palette={metal,bakelite,hide}
  const wheel=wheelAssembly(a,palette,mat.badge,light)
  const mount=new T.Group()
  mount.position.copy(cockpitHub)
  mount.rotation.x=-columnTilt
  mount.add(wheel);group.add(mount)
  const pod=new T.Group()
  pod.position.set(-.322,.807,-.303)
  pod.rotation.x=-.246
  block(pod,pad,0,-.016,-.048,.622,.191,.078,.037)
  const dials=instruments(pod,metal,bakelite,cube,sampleBias)
  // A continuous padded hood follows the stepped heights of all five cups.
  const shape=[[-.31,-.069,-.034],[-.294,.018,-.019],[-.245,.048,-.017],[-.133,.072,-.01],[0,.083,-.003],[.14,.07,-.009],[.252,.053,-.014],[.302,.02,-.023],[.316,-.062,-.03]]
  sweep(pod,hide,shape,.022,76)
  sweep(pod,thread,shape.map(([x,y,z])=>[x,y+.0141,z+.0167]),.00084,76)
  consolidate(pod)
  pod.add(...dials.pivots);group.add(pod)

  dashTop(dashboard,a,bakelite,light)
  fascia(dashboard,{satin,pad,metal,bakelite,diamond},cube)
  // The passenger-side seam follows the leather around the dash lip.
  for(let i=0;i<62;i++)block(dashboard,thread,.014+i*.0096,.812,-.328,.0058,.00066,.00093,.00032)
  // Switchgear, column and horn, plus the period analogue radio.
  piece(dashboard,new T.CylinderGeometry(.035,.052,.256,24),bakelite,-.322,.703,-.247).rotation.x=pi*.5-columnTilt
  sweep(dashboard,bakelite,[[-.352,.727,-.188],[-.421,.74,-.211],[-.501,.781,-.195]],.0053,17)
  block(dashboard,bakelite,-.505,.785,-.196,.041,.013,.013,.006)
  for(const x of [-.573,-.527,-.451,-.173,-.126]){
    piece(dashboard,new T.CylinderGeometry(.0132,.0141,.029,17),metal,x,.669,-.28).rotation.x=pi*.5
    piece(dashboard,new T.SphereGeometry(.0127,17,10),x===-.573?diamond:bakelite,x,.669,-.262)
  }
  // The inner windscreen reveal and both A-pillars are built on the
  // glass in greenhouse.py. Stop the door cap at the actual pillar.
  for(const side of [-1,1]){
    sweep(dashboard,pad,[[.676*side,.84,-.405],[.655*side,.839,-.29],[.651*side,.841,.09],[.654*side,.838,.31]],.027,25)
  }
  consolidate(dashboard)
  group.add(dashboard)

  const lever=shifter(body,original,bakelite,light)
  const shell=sightlines(original,bags)
  const image=target(rear.w,rear.h,true)
  image.isPlanar=true
  const face=new T.MeshBasicNodeMaterial({fog:false})
  face.receiverNode=float(-1)
  face.colorNode=texture(image.texture,uv().mul(-1).add(1)).rgb.mul(.86)
  const mirror=piece(group,new T.PlaneGeometry(.190,.052),face,-.014,1.179,-.174)
  mirror.castShadow=false
  const view=new T.PerspectiveCamera(rear.fov,rear.w/rear.h,rear.near,41000)
  const roundImage=target(side.w,side.h,true)
  roundImage.isPlanar=true
  const glass=new T.MeshBasicNodeMaterial({fog:false})
  glass.receiverNode=float(-2)
  const circle=uv().sub(.5)
  const edge=circle.length()
  const angle=circle.mul(edge.mul(edge).mul(-.342).add(.948)).add(.5)
  glass.colorNode=texture(roundImage.texture,angle.mul(-1).add(1)).rgb
    .mul(vec3(.751,.813,.825)).add(edge.smoothstep(.39,.5).mul(.068))
  const left=piece(group,new T.CircleGeometry(.0491,48),glass,...side.face.toArray())
  left.rotation.set(-Math.asin(side.normal.y),Math.atan2(side.normal.x,side.normal.z),0,'YXZ')
  left.castShadow=false
  const wing=new T.PerspectiveCamera(side.fov,side.w/side.h,side.near,41000)
  const dir=new T.Vector3()
  function aimMirror(renderer,index){
    shell.mirror(index)
    const lens=index?wing:view,settings=index?side:rear
    lens.position.fromArray(settings.eye).applyMatrix4(body.matrixWorld)
    lens.lookAt(dir.fromArray(settings.aim).applyMatrix4(body.matrixWorld))
    lens.updateMatrixWorld(true)
    renderer.setRenderTarget(index?roundImage:image)
    return lens
  }
  return {group,mount,wheel,lever,mirror,image,left,roundImage,view,shell,update(state){
    const on=!!state.cockpit
    group.visible=on;oldWheel.visible=!on;mirrorGlass.visible=!on
    finishes.inside.value=on?1:0
    lever.update(state)
    light.open.value=state.open?1:0
    if(!on)return
    dials.update(state)
    wheel.rotation.z=state.wheel||0
  },reflect(renderer,scene,drawWing=true,drawRear=true){
    if(!group.visible)return
    group.visible=false
    body.updateWorldMatrix(true,false)
    const saved=renderer.getRenderTarget()
    if(drawRear)renderer.render(scene,aimMirror(renderer,0))
    if(drawWing)renderer.render(scene,aimMirror(renderer,1))
    shell.restore()
    renderer.setRenderTarget(saved)
    group.visible=true
  }}
}
