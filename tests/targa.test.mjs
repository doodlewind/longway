import {test} from 'node:test'
import assert from 'node:assert/strict'
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {MeshoptDecoder} from 'meshoptimizer'
import {Box3,Matrix4,Vector3,Ray} from 'three'
import {rear} from '../src/rearview.js'

await MeshoptDecoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder})
const model=(await io.read('public/models/targa.glb')).getRoot()
const node=name=>model.listNodes().find(n=>n.getName()===name)
function vertices(name){
  const part=node(name)
  const basis=new Matrix4().fromArray(part.getWorldMatrix())
  const primitive=part.getMesh().listPrimitives()[0]
  const xyz=primitive.getAttribute('POSITION'),st=primitive.getAttribute('TEXCOORD_0')
  return Array.from({length:xyz.getCount()},(_,i)=>({
    p:new Vector3().fromArray(xyz.getElement(i,[])).applyMatrix4(basis),
    uv:st.getElement(i,[])
  }))
}
const bounds=name=>new Box3().setFromPoints(vertices(name).map(v=>v.p))

test('The bonnet emblem reads upright to an observer in front of the car',()=>{
  const badge=vertices('shell_badge')
  const corner=(x,y)=>badge.find(v=>Math.abs(v.uv[0]-x)<.001&&Math.abs(v.uv[1]-y)<.001).p
  // flipY is off on the horn and bonnet textures.
  assert.ok(corner(0,0).x>corner(1,0).x)
  assert.ok(corner(0,0).y>corner(0,1).y)
  assert.ok(corner(0,0).z>corner(0,1).z)
})
test('The reflection plane clears the curved windscreen and sits ahead of its camera',()=>{
  const frame=bounds('mirrorGlass_mirror')
  const points=vertices('shell_windows').map(v=>v.p).filter(p=>p.z<-.1&&
    p.x>=frame.min.x-.02&&p.x<=frame.max.x+.02&&p.y>=frame.min.y-.013&&p.y<=frame.max.y+.013)
  assert.ok(points.length>20)
  assert.ok(Math.max(...points.map(p=>p.z))<frame.min.z-.014)
  assert.ok(frame.max.z<rear.eye[2])
})
test('Wheel hubs and tyres retain their registration with the four suspension pivots',()=>{
  for(const side of [-1,1])for(const axle of [-1,1]){
    const tyre=bounds('wheel'+(side<0?'L':'R')+(axle<0?'F':'B')+'_tread')
    const hub=tyre.getCenter(new Vector3())
    assert.ok(hub.distanceTo(new Vector3(side*(axle<0?.683:.673),.318,axle*1.134))<.001)
    assert.ok(tyre.min.y<.001&&tyre.min.y>-.008)
    assert.ok(Math.abs(tyre.max.x-tyre.min.x-.165)<.004)
  }
})
test('All four stamped sidewalls face outwards and have an unobstructed view of the sky',()=>{
  for(const corner of ['LF','LB','RF','RB']){
    const side=corner[0]==='L'?-1:1
    const part=node('wheel'+corner+'_sidewall')
    const prim=part.getMesh().listPrimitives()[0]
    const normal=prim.getAttribute('NORMAL'),baked=prim.getAttribute('COLOR_0')
    const basis=new Matrix4().fromArray(part.getWorldMatrix())
    const n=new Vector3()
    let sky=0
    for(let i=0;i<normal.getCount();i++){
      n.fromArray(normal.getElement(i,[])).transformDirection(basis)
      assert.ok(n.x*side>.95,'inverted bead at '+corner)
      sky+=baked.getElement(i,[])[0]
    }
    assert.ok(sky/normal.getCount()>.75,'dark sidewall at '+corner)
  }
})

test('The five recessed nuts on each wheel lie on the 130 mm bolt circle',()=>{
  for(const corner of ['LF','LB','RF','RB']){
    const name='wheel'+corner
    const hub=bounds(name+'_tread').getCenter(new Vector3())
    const side=corner[0]==='L'?-1:1
    // The centres are the frontmost tips of the caps. The cast
    // disc and the shallow embossing closer to the hub are separate.
    const caps=vertices(name+'_disc').map(v=>v.p.sub(hub))
      .filter(p=>p.x*side>.0655&&Math.hypot(p.y,p.z)>.045)
    const tips=caps.filter(p=>Math.abs(Math.hypot(p.y,p.z)-.065)<.0003)
    const angles=[]
    for(const p of tips){
      const angle=Math.atan2(p.z,p.y)
      if(angles.every(a=>Math.cos(a-angle)<.999))angles.push(angle)
    }
    assert.equal(angles.length,5,corner)
    angles.sort((a,b)=>a-b)
    for(let i=1;i<5;i++)assert.ok(Math.abs(angles[i]-angles[i-1]-2*Math.PI/5)<.008)
  }
})

test('The rear window seal clears the shoulder on both sides from the steel hoop aft',()=>{
  const pane=vertices('shell_windows').map(v=>v.p)
  for(const side of [-1,1]){
    const glass=pane.filter(p=>p.x*side>.65&&p.z>.748&&p.z<1.075)
    assert.ok(glass.length>50)
    for(const p of glass){
      // Lower bound along the crown measured at the rear glass spline.
      const minimum=.86+Math.max(0,p.z-.76)*.08
      assert.ok(p.y>minimum,'buried glass at '+p.z)
    }
  }
})

test('Each brake caliper lies inside its rim on an independent upright',()=>{
  for(const s of [-1,1])for(const d of [-1,1]){
    const corner=(s<0?'L':'R')+(d<0?'F':'B')
    const hub=bounds('wheel'+corner+'_tread').getCenter(new Vector3())
    const carrier='upright'+corner
    const caliper=carrier+'_disc'
    assert.equal(node(caliper).getParentNode(),node(carrier))
    assert.notEqual(node(carrier).getParentNode(),node('wheel'+corner))
    for(const {p} of vertices(caliper)){
      const v=p.sub(hub)
      assert.ok(Math.abs(v.x)<.041)
      assert.ok(Math.hypot(v.y,v.z)<.167)
      assert.ok(v.z>.074)
    }
  }
})
test('The pressed wings clear the lower bumper returns',()=>{
  const panel=vertices('shell_ivory')
  for(const s of [-1,1])for(const d of [-1,1]){
    const wing=panel.filter(({p})=>p.x*s>.685&&p.z*d>1.503&&p.z*d<1.677)
    assert.ok(wing.length>60)
    assert.ok(Math.min(...wing.map(({p})=>p.y))>.243)
  }
})

// Trace the finished, quantised shell. A small gap behind an arch can
// admit an ivory highlight without changing any part's outer bounds.
function probe(name){
  const points=vertices(name).map(v=>v.p)
  const idx=node(name).getMesh().listPrimitives()[0].getIndices().getArray()
  const ray=new Ray(),hit=new Vector3()
  return (eye,dir)=>{
    ray.set(eye,dir)
    let distance=Infinity
    for(let k=0;k<idx.length;k+=3){
      if(!ray.intersectTriangle(points[idx[k]],points[idx[k+1]],points[idx[k+2]],false,hit))continue
      distance=Math.min(distance,eye.distanceTo(hit))
    }
    return distance
  }
}

test('The ribbed sump and exhaust stay below the valance and clear of the road',()=>{
  const metal=probe('shell_disc'),up=new Vector3(0,1,0)
  for(const x of [-.485,-.231,0,.231,.485]){
    const h=metal(new Vector3(x,0,1.762),up)
    assert.ok(h>.19&&h<.204,'Missing or misplaced silencer at '+x)
  }
  for(const x of [-.105,.105]){
    const h=metal(new Vector3(x,0,1.583),up)
    assert.ok(h>.14&&h<.17,'The cooling fins should show below the exhaust')
  }
  for(const {p} of vertices('shell_disc')){
    if(p.z>1.32)assert.ok(p.y>.135)
  }
})

test('The deck lid line rounds both shoulders without a break',()=>{
  const points=vertices('shell_shut')
  const triangles=node('shell_shut').getMesh().listPrimitives()[0].getIndices().getArray()
  const neighbours=new Map()
  for(let i=0;i<triangles.length;i+=3){
    for(let t=0;t<3;t++){
      const a=triangles[i+t],b=triangles[i+(t+1)%3]
      if(!neighbours.has(a))neighbours.set(a,[])
      neighbours.get(a).push(b)
    }
  }
  const start=points.findIndex(({p})=>Math.abs(p.x)<.012&&p.z>1.423&&p.z<1.433&&p.y>.92)
  assert.ok(start>=0)
  const reached=new Set([start])
  for(const i of reached)for(const j of neighbours.get(i))reached.add(j)
  for(const side of [-1,1]){
    assert.ok([...reached].some(i=>{
      const {p}=points[i]
      return p.z>2.031&&p.x*side>.491&&p.y<.59
    }))
  }
})

test('The lower windscreen sits in its seal across both outer corners of the cowl',()=>{
  const deck=probe('shell_ivory'),rubber=probe('shell_rubber')
  const down=new Vector3(0,-1,0)
  const feet=vertices('shell_windows').filter(({p,uv})=>
    uv[1]<.001&&p.z<-.54&&p.y>.84&&Math.abs(p.x)<.652)
  assert.ok(feet.length>=45)
  for(const {p} of feet){
    const eye=new Vector3(p.x,p.y+.05,p.z)
    const gap=deck(eye,down)-.05
    assert.ok(gap>.003&&gap<.011,'Scuttle out of register at '+p.x)
    assert.ok(rubber(eye,down)<.046,'Unsealed glass at '+p.x)
  }
})

test('The painted scuttle stays below the speaker backing and both demister outlets',()=>{
  const metal=probe('shell_ivory'),down=new Vector3(0,-1,0)
  const clearance=(x,y,z)=>{
    const gap=metal(new Vector3(x,y+.05,z),down)-.05
    assert.ok(gap>.001,'Scuttle clearance '+gap+' at '+x+', '+z)
  }
  for(let i=0;i<=8;i++)for(let j=0;j<=6;j++){
    clearance(.099+.031*(i-4),.905,-.529+.022*(j-3))
  }
  for(const side of [-1,1])for(let i=0;i<=6;i++)for(let j=-1;j<=1;j++){
    clearance(side*(.409+.036*(i-3)),.902,-.553+.018*j)
  }
})

test('The engine grille preserves the louvre pitch, camber and five support flags',()=>{
  const supports=new Set(),bars=new Set()
  for(const {p:{x,y,z},uv} of vertices('shell_grilleSilver')){
    if(z<1.44)continue
    const dz=z-1.584
    if(uv[1]===1){
      const side=Math.round(x/.2)
      assert.ok(Math.abs(x-.2*side)<.025,'support registration')
      supports.add(side)
    }else{
      const row=Math.round(dz/.012)
      const top=.902319-dz*(.4651+dz*(.42976+.1863*dz))-(.058345+.0066976*dz)*x*x
      assert.equal(uv[1],0)
      assert.ok(Math.abs(dz-row*.012)<.0027,'12 mm pitch')
      assert.ok(Math.abs(y-top)<.0032,'slat lies off the engine lid')
      bars.add(row)
    }
  }
  assert.equal(supports.size,5)
  assert.equal(bars.size,19)
})

test('The rolled lip joins the wheelhouse with no daylight behind either axle',()=>{
  const liner=probe('shell_black')
  for(const s of [-1,1])for(const axle of [-1.134,1.134]){
    // From within the wheelhouse, look just past the back edge of its
    // liner at the former gap between the arch and the inboard wall.
    for(const z of [-.175,-.126,-.06,0.,.073,.128,.176]){
      const upper=.343+.36*Math.sqrt(1-(z/.356)**2)
      for(const height of [upper-.003,upper-.022]){
        const eye=new Vector3(s*.626,height,axle+z)
        const d=liner(eye,new Vector3(-s,0,0))
        assert.ok(d<.117,'Unsealed arch at '+(z+axle))
      }
    }
  }
})

test('The driver mirror rests on a gasket compressed into the door skin',()=>{
  const door=probe('shell_ivory')
  const inward=new Vector3(1,0,0)
  const sections=Array.from({length:8},()=>[])
  for(const {p} of vertices('shell_rubber')){
    if(p.x>-.706||p.z<-.55||p.z>-.426||p.y<.8||p.y>.851)continue
    const eye=new Vector3(-.877,p.y,p.z)
    const edge=door(eye,inward)-eye.distanceTo(p)
    const angle=Math.atan2((p.z+.488)/.058,(p.y-.829)/.016)
    sections[Math.floor(4*angle/Math.PI+8)%8].push(edge)
  }
  for(const gaps of sections){
    assert.ok(gaps.length>5)
    assert.ok(Math.min(...gaps)<-.001,'Rubber skirt floats above the door')
    assert.ok(Math.max(...gaps)>.002&&Math.max(...gaps)<.011,'Incorrect gasket depth')
  }
})
test('Both front and rear lamp returns share the pressed wing edge and its normals',()=>{
  const panel=node('shell_ivory'),mesh=panel.getMesh().listPrimitives()[0]
  const position=mesh.getAttribute('POSITION'),normal=mesh.getAttribute('NORMAL')
  const basis=new Matrix4().fromArray(panel.getWorldMatrix())
  const idx=mesh.getIndices().getArray()
  // A UV split can duplicate a vertex. Identify it by its other attributes
  // so a gap or a change of tangent fails even after mesh optimisation.
  const seams=Array.from({length:4},()=>new Map())
  const marked=new Map(),p=new Vector3()
  for(let i=0;i<position.getCount();i++){
    const raw=position.getElement(i,[])
    p.fromArray(raw).applyMatrix4(basis)
    const x=Math.abs(p.x)
    const nose=Math.abs(p.z+1.920)<.00012&&x>.399&&x<.489&&p.y>.441&&p.y<.543
    const tail=Math.abs(p.z-2.040)<.00012&&x>.502&&x<.587&&p.y>.546&&p.y<.574
    if(!nose&&!tail)continue
    const seam=seams[(tail?2:0)+(p.x>0?1:0)]
    marked.set(i,{seam,key:[...raw,...normal.getElement(i,[])].join()})
  }
  for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
    const a=marked.get(idx[i+k]),b=marked.get(idx[i+(k+1)%3])
    if(!a||!b||a.seam!==b.seam||a.key===b.key)continue
    const pair=[a.key,b.key].sort().join(' ')
    a.seam.set(pair,(a.seam.get(pair)||0)+(a.key<b.key?1:-1))
  }
  for(const seam of seams){
    assert.ok(seam.size>=12)
    for(const winding of seam.values())assert.equal(winding,0)
  }
})
test('Lens and bowl share the bucket projection for both headlights',()=>{
  const vertical=new Vector3(0,1,0)
  for(const name of ['shell_headlamp','shell_bowl']){
    const points=vertices(name)
    for(const side of [-1,1]){
      const centre=new Vector3(side*.613,.665,-1.787)
      const axis=new Vector3(side*.048,.440,-.8967).normalize()
      const across=axis.clone().cross(vertical).normalize()
      const up=across.clone().cross(axis)
      let error=0,reach=0
      for(const {p,uv} of points){
        if(p.x*side<0)continue
        const offset=p.clone().sub(centre)
        const u=offset.dot(across)*side,v=offset.dot(up)
        reach=Math.max(reach,Math.hypot(u,v))
        error=Math.max(error,Math.hypot(u-(uv[0]-.5)*.212,v-(uv[1]-.5)*.212))
      }
      assert.ok(reach>.105)
      assert.ok(error<.0001,`${name} projection off by ${error*1000} mm`)
    }
  }
})
test('Slim quarter returns and upright horn grilles clear the bumper',()=>{
  for(const [part,height] of [['chrome',40.8],['rubber',17.6]]){
    const all=vertices('shell_'+part)
    for(const side of [-1,1])for(const end of [-1,1]){
      const points=all.map(v=>v.p).filter(p=>p.x*side>.744&&p.z*end>1.55&&p.z*end<1.66&&p.y>.31&&p.y<.43)
      const box=new Box3().setFromPoints(points)
      const dy=box.getSize(new Vector3()).y*1000
      assert.ok(Math.abs(dy-height)<1.6,`${part} band is ${dy.toFixed(1)} mm`)
    }
  }
  const grille=vertices('shell_grille')
  for(const side of [-1,1]){
    const corners=grille.map(v=>v.p).filter(p=>p.z<-1.93&&p.x*side>.37&&p.x*side<.396)
    const box=new Box3().setFromPoints(corners)
    assert.ok(box.min.y>.426&&box.max.y>.492&&box.max.y-box.min.y>.064)
  }
})
test('The removable panel is separate from the hoop, glass and luggage mounts',()=>{
  assert.ok(node('panel').listChildren().every(n=>!/(windows|steel|mirror)/.test(n.getName())))
  const roof=bounds('panel_top')
  assert.ok(roof.max.y<1.34&&roof.min.y>1.20)
  assert.ok(node('shell_windows').getParentNode()===node('shell'))
})

test('The open Targa carrier rests on paint, clears the engine grille and leaves the horizon visible in the mirror',async()=>{
  const {deckCarrier,deckFeet}=await import('../src/deck.js')
  const {MeshStandardMaterial,PerspectiveCamera}=await import('three')
  const rail=new MeshStandardMaterial(),brass=new MeshStandardMaterial()
  const deck=deckCarrier({rail,brass})
  deck.updateMatrixWorld()
  const paint=probe('shell_ivory'),toRack=deck.matrixWorld.clone().invert()
  assert.equal(deckFeet.length,4)
  for(const {centre,normal} of deckFeet){
    const n=new Vector3(...normal).normalize()
    const start=new Vector3(...centre).addScaledVector(n,.03)
    assert.ok(Math.abs(paint(start,n.negate())-.03)<.0006)
  }
  const grille=new Box3()
  for(const {p} of vertices('shell_grilleSilver'))if(p.z>1.44)grille.expandByPoint(p.applyMatrix4(toRack))
  assert.ok(grille.max.y<-.04)
  const mirror=new PerspectiveCamera(rear.fov,rear.w/rear.h,rear.near,50)
  mirror.position.fromArray(rear.eye)
  mirror.lookAt(...rear.aim)
  mirror.updateMatrixWorld()
  const point=new Vector3(),profile=new Box3(),straps=new Set(),materials=new Set()
  const supports=new Set()
  let top=-Infinity,triangles=0
  deck.traverse(o=>{
    if(!o.isMesh)return
    materials.add(o.material)
    const p=o.geometry.attributes.position
    triangles+=(o.geometry.index?.count??p.count)/3
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
      top=Math.max(top,point.clone().project(mirror).y)
      point.applyMatrix4(toRack)
      profile.expandByPoint(point)
      // Each leg must enter the straight side of the perimeter rail
      // before its rounded return, including the two rearward feet.
      const x=Math.abs(point.x),z=Math.abs(point.z-.014)
      if(o.material===rail&&point.y<-.011&&point.y>-.024&&Math.abs(x-.464)<.011&&z>.14&&z<.19){
        supports.add(Math.sign(point.x)+'/'+Math.sign(point.z))
      }
      if(Math.abs(point.x)<.45)assert.ok(point.y>grille.max.y+.019)
      if(o.material.name==='Saddle leather'&&point.y>.144){
        if(Math.abs(point.x)<.2)straps.add('cross')
        if(Math.abs(point.z)>.1)straps.add(Math.sign(point.x))
      }
    }
  })
  assert.equal(supports.size,4,'disconnected rack foot')
  assert.ok(top<-.055,'case obstructs rearward view')
  assert.deepEqual(straps,new Set([-1,1,'cross']))
  assert.ok(profile.max.y>.145&&profile.max.y<.17)
  assert.ok(profile.max.x<.54&&profile.min.x>-.54)
  assert.ok(materials.has(rail)&&materials.has(brass))
  assert.ok(materials.size<=7&&triangles<50000)
})
