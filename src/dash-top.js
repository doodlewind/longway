import * as T from 'three/webgpu'
import {texture,positionGeometry,vec2,vec3,normalMap} from 'three/tsl'
import {piece,block} from './automobile.js'

const half=Math.PI/2
function rounded(x,y,w,h,r){
  const s=new T.Shape()
  const l=x-w*.5,b=y-h*.5,u=x+w*.5,v=y+h*.5
  s.moveTo(l+r,b)
  s.absarc(u-r,b+r,r,-half,0)
  s.absarc(u-r,v-r,r,0,half)
  s.absarc(l+r,v-r,r,half,2*half)
  s.absarc(l+r,b+r,r,2*half,3*half)
  return s
}

// The padded top, radio speaker and the demister outlets all meet
// on the same leather skin. Dimensions in metres, including the inset.
export function dashTop(dash,a,bakelite,light){
  const pad=new T.MeshPhysicalNodeMaterial({roughness:.683,specularIntensity:.267})
  // Set the grain in dashboard space, including the radius at its lip.
  const p=positionGeometry
  const st=vec2(p.x,p.z.sub(p.y.mul(.68))).mul(3.2)
  const pebble=texture(a.hide,st).rgb
  pad.colorNode=vec3(new T.Color(0x171c22)).mul(pebble.r.mul(.95).add(.525))
  pad.normalNode=normalMap(pebble,vec2(.51))
  pad.emissiveNode=light.polish(5.13,.0089,.026)
  const body=block(dash,pad,0,.828,-.508,1.312,.172,.36,.04)
  // Retain the compound radius and the underside of the pad. Replace
  // just the two central top triangles with the cut leather pattern.
  const shell=body.geometry,index=shell.index.array,pos=shell.attributes.position
  const keep=[]
  for(let i=0;i<index.length;i+=3){
    const t=index.subarray(i,i+3)
    if(!t.every(j=>pos.getY(j)>.08599))keep.push(...t)
  }
  shell.setIndex(keep)
  const skin=new T.Shape()
  skin.moveTo(-.616,-.161)
  skin.lineTo(.616,-.161)
  skin.lineTo(.616,.119)
  skin.lineTo(-.616,.119)
  skin.closePath()

  const x=.099
  const speaker=rounded(x,0,.271,.184,.036)
  skin.holes.push(speaker)
  const cloth=new T.MeshBasicMaterial({color:0x090909})
  function surface(s,m,y,n=7){
    const g=new T.ShapeGeometry(s,n)
    piece(dash,g,m,0,y,-.529).rotation.x=-half
  }
  surface(speaker,cloth,.905)
  const lip=rounded(x,0,.27,.183,.0355)
  lip.holes.push(rounded(x,0,.264,.177,.0325))
  const bevel=new T.ExtrudeGeometry(lip,{depth:.0032,bevelThickness:.0011,bevelSize:.00074,
    bevelSegments:3,curveSegments:9})
  piece(dash,bevel,pad,0,.9101,-.529).rotation.x=-half
  const plate=rounded(x,0,.257,.17,.029)
  // A punched oval of round holes. Their open centres see the actual
  // black backing, also at the oblique angle from the passenger side.
  for(let i=-9;i<=9;i++)for(let j=-8;j<=8;j++){
    const dx=i*.0104,dy=j*.0085
    if((dx/.102)**2+(dy/.069)**2>1)continue
    const hole=new T.Path()
    hole.absarc(x+dx,dy,.00267,0,Math.PI*2,true)
    plate.holes.push(hole)
  }
  surface(plate,pad,.9124,5)
  for(const sign of [-1,1]){
    const xc=sign*.409
    const mouth=rounded(xc,.024,.236,.044,.009)
    skin.holes.push(mouth)
    surface(mouth,cloth,.902)
    for(let i=-1;i<=1;i++){
      block(dash,bakelite,xc,.9104,-.553+i*.012,.228,.005,.005,.002).rotation.x=.297
    }
  }
  surface(skin,pad,.914)
}
