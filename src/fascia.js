import * as T from 'three/webgpu'
import {cubeTexture,reflectVector,texture} from 'three/tsl'
import {piece,block} from './automobile.js'

// Screen print under the glass of a two-band receiver. The indicator
// and the push-buttons sit in front of the printed frequencies.
function dial(cube){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=256
  const g=canvas.getContext('2d')
  g.fillStyle='#121419';g.fillRect(0,0,1024,256)
  g.fillStyle='#e2dac0';g.textAlign='center'
  for(const [y,band,start,step] of [[61,'FM',88,2],[189,'AM',55,10]]){
    g.font='bold 28px Arial';g.fillText(band,60,y)
    g.font='32px Arial'
    for(let i=0;i<=100;i++){
      const x=126+i*8.54
      const leg=i%10===0?35:i%5===0?24:13
      if(i%10===0)g.fillText(String(start+step*i/10),x,y)
      g.fillRect(x-1,y<80?74:146-leg,2,leg)
    }
  }
  g.fillRect(49,115,944,2)
  g.font='small-caps 26px Georgia';g.fillText('Endless Road',520,236)
  const plate=new T.CanvasTexture(canvas)
  plate.colorSpace=T.SRGBColorSpace
  plate.anisotropy=4
  const m=new T.MeshBasicNodeMaterial()
  m.colorNode=texture(plate).rgb.mul(.36).add(cubeTexture(cube,reflectVector,2.3).rgb.mul(.016))
  return m
}

// Separate raised, bevelled numerals on the glovebox. Use the same
// squat, squared-off style as the small script on the engine lid.
function emblem(group,metal,bakelite){
  const digits=[
    [[0,0],[19,0],[21,2],[21,11],[19,13],[2,13],[0,11],[0,7],[2,5],[17,5],[17,3],[0,3]],
    [[24,10],[27,10],[27,0],[31,0],[31,13],[24,13]],
    [[34,10],[51,10],[51,8],[36,8],[34,6],[34,0],[55,0],[55,3],[38,3],[38,5],[53,5],[55,7],[55,11],[53,13],[34,13]]
  ]
  const polygon=points=>new T.Shape(points.map(([x,y])=>new T.Vector2(.001*x,.001*y)))
  for(const [i,path] of digits.entries()){
    const shape=polygon(path)
    if(!i)shape.holes.push(polygon([[4,8],[4,10],[17,10],[17,8]]))
    for(const [m,d,z] of [[bakelite,.00067,-.2903],[metal,.00032,-.2894]]){
      const g=new T.ExtrudeGeometry(shape,{depth:.00078,bevelSize:d,bevelThickness:d,bevelSegments:2})
      piece(group,g,m,.502,.624,z)
    }
  }
}

export function fascia(dash,{satin,pad,metal,bakelite,diamond},cube){
  const disc=(m,x,y,z,r,d)=>{
    const o=piece(dash,new T.CylinderGeometry(r,r,d,32),m,x,y,z)
    o.rotation.x=Math.PI/2
  }
  block(dash,bakelite,0,.699,-.378,1.316,.21,.089,.016)
  block(dash,satin,0,.656,-.31,1.304,.119,.032,.007)
  block(dash,pad,0,.572,-.311,1.315,.064,.099,.028)
  block(dash,bakelite,0,.725,-.319,1.301,.026,.054,.007)
  block(dash,metal,0,.715,-.292,1.279,.0028,.003,.0013)
  block(dash,bakelite,.365,.654,-.293,.451,.112,.0031,.002)
  block(dash,satin,.365,.654,-.2915,.446,.107,.0034,.0012)
  disc(metal,.358,.726,-.289,.0094,.007)
  disc(bakelite,.358,.726,-.284,.007,.003)
  block(dash,metal,.358,.726,-.282,.0105,.0014,.0009,.0003)
  emblem(dash,metal,bakelite)

  block(dash,bakelite,.016,.665,-.286,.196,.073,.021,.007)
  block(dash,metal,.016,.665,-.279,.192,.07,.022,.005)
  block(dash,bakelite,.016,.665,-.267,.185,.062,.012,.005)
  block(dash,satin,.016,.675,-.261,.129,.034,.004,.002)
  piece(dash,new T.PlaneGeometry(.126,.031),dial(cube),.016,.675,-.2587)
  block(dash,diamond,.033,.675,-.2577,.0012,.029,.00084,.00036)
  for(let x of [-.06,.092]){
    disc(metal,x,.665,-.259,.014,.007)
    disc(bakelite,x,.665,-.249,.012,.017)
    disc(metal,x,.665,-.24,.008,.0017)
    disc(satin,x,.665,-.239,.0066,.0008)
  }
  for(let i=-2;i<=2;i++){
    const x=.016+i*.021
    block(dash,metal,x,.646,-.26,.0202,.012,.007,.0013)
    block(dash,bakelite,x,.646,-.252,.0183,.0104,.018,.002)
  }
}
