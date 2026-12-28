import {test} from 'node:test'
import assert from 'node:assert/strict'
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {MeshoptDecoder} from 'meshoptimizer'
import {Matrix4,Quaternion,Vector3} from 'three/webgpu'
import {gripPose,cockpitHub,hub,rimRadius,columnTilt} from '../src/grip.js'
import {gripLimit} from '../src/steering.js'

await MeshoptDecoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder})
const coat=(await io.read('public/models/coat.glb')).getRoot().listNodes().find(n=>n.getName()==='Coat')
const primitive=coat.getMesh().listPrimitives()[0],matrix=new Matrix4().fromArray(coat.getWorldMatrix())
const position=new Vector3(),scale=new Vector3(),rotation=new Quaternion()
matrix.decompose(position,rotation,scale)
const userData=coat.getExtras(),turn=gripPose({position,scale,userData})
const poseArray=()=>Array.from({length:5},()=>new Matrix4())
const local=p=>new Vector3(...p).sub(position).divideScalar(scale.x)
const xyz=primitive.getAttribute('POSITION'),grip=primitive.getAttribute('_ARM')
const verts=Array.from({length:xyz.getCount()},(_,i)=>{
  const v=new Vector3().fromArray(xyz.getElement(i,[]))
  const p=v.clone().applyMatrix4(matrix),[a,f,h,s]=grip.getElement(i,[])
  return {v,p,a,f,h,index:2*s,g:.03*a+.36*f+h}
})

test('Both gloved hands keep their contact with the wooden rim throughout a turn',()=>{
  assert.ok(scale.x===scale.y&&scale.y===scale.z&&Math.abs(rotation.w)>.99999)
  const start=poseArray(),pose=poseArray(),shaft=new Quaternion()
  const axis=new Vector3(0,.46,1).normalize()
  for(const inside of [true,false]){
    turn(start,shaft,0,inside)
    const pivot=inside?cockpitHub:hub
    const axle=inside?new Vector3(0,Math.sin(columnTilt),Math.cos(columnTilt)):axis
    const radius=inside?rimRadius:.188
    for(const angle of [-gripLimit,-.3,.6,gripLimit]){
      turn(pose,shaft,angle,inside)
      const contacts=[0,0]
      for(const {v,h} of verts){
        if(h<.99999)continue
        const rest=v.clone().applyMatrix4(start[4]).applyMatrix4(matrix).sub(pivot)
        const moved=v.clone().applyMatrix4(pose[4]).applyMatrix4(matrix).sub(pivot)
        const depth=rest.dot(axle)
        const radial=rest.clone().addScaledVector(axle,-depth).length()
        if(Math.hypot(radial-radius,depth)<.018)contacts[+(rest.x>0)]++
        assert.ok(rest.applyAxisAngle(axle,angle).distanceTo(moved)<1e-8)
      }
      assert.ok(Math.min(...contacts)>=20,contacts.join(','))
    }
  }
})

test('Both arm chains remain connected without stretching to reach the wheel',()=>{
  const pose=poseArray(),shaft=new Quaternion()
  for(const inside of [false,true])for(let i=-32;i<=32;i++){
    turn(pose,shaft,i*gripLimit/32,inside)
    for(const [side,[shoulder,elbow,wrist]] of userData.arms.entries()){
      const upper=pose[2*side],fore=pose[2*side+1]
      const match=(p,a,b)=>assert.ok(local(p).applyMatrix4(a).distanceTo(local(p).applyMatrix4(b))<1e-7)
      assert.ok(Math.abs(upper.determinant()-1)<1e-8)
      assert.ok(Math.abs(fore.determinant()-1)<1e-8)
      match(shoulder,upper,new Matrix4())
      match(elbow,upper,fore)
      match(wrist,fore,pose[4])
    }
  }
})

test('The glove and sleeve blends stay continuous on the final packed mesh',()=>{
  const ix=primitive.getIndices().getArray(),pose=poseArray(),shaft=new Quaternion()
  for(const {a,f,h} of verts)assert.ok(a>=0&&f>=0&&h>=0&&a+f+h<=1.00001)
  for(const sign of [1,-1])for(const [angle,limit] of [[.3,1.21],[.6,1.35],[gripLimit,1.54]]){
    turn(pose,shaft,sign*angle,true)
    const moved=verts.map(({v,a,f,h,index})=>{
      const p=v.clone().multiplyScalar(1-a-f-h)
      for(const [k,w] of [[index,a],[index+1,f],[4,h]])if(w)p.addScaledVector(v.clone().applyMatrix4(pose[k]),w)
      return p.applyMatrix4(matrix)
    })
    const stretch=[]
    for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
      const a=ix[i+j],b=ix[i+(j+1)%3],u=verts[a],v=verts[b]
      if(Math.min(u.g,v.g)<.19||Math.max(u.g,v.g)>.99)continue
      const rest=u.p.distanceTo(v.p)
      if(rest>.003)stretch.push(moved[a].distanceTo(moved[b])/rest)
    }
    assert.ok(stretch.length>12000)
    stretch.sort((a,b)=>a-b)
    const tail=stretch[Math.floor(stretch.length*.98)]
    assert.ok(stretch.at(-1)<1.9)
    assert.ok(stretch[Math.floor(stretch.length*.02)]>.6)
    assert.ok(tail<limit,`98th percentile at ${angle*sign} rad is ${tail}`)
  }
})

test('Fingers curled around the timber receive less sky light than the back of the gloves',()=>{
  const cavity=primitive.getAttribute('_CAVITY')
  const axis=new Vector3(0,.46,1).normalize()
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
  const near=[],far=[]
  for(const [i,{p,h}] of verts.entries()){
    if(h<.99)continue
    const v=p.clone().sub(hub),depth=v.dot(axis)
    const distance=Math.hypot(depth,v.addScaledVector(axis,-depth).length()-.188)
    if(distance<.022)near.push(cavity.getScalar(i))
    if(distance>.04)far.push(cavity.getScalar(i))
  }
  assert.ok(near.length>80&&far.length>80)
  assert.ok(mean(near)<mean(far)-.14)
})
