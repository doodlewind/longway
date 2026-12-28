import {wgslFn,positionWorld,reflectVector,cubeTexture,normalWorld,cameraPosition,uniform,vec3} from 'three/tsl'

// The probe is above the car. Clip reflected scenery to the side windows,
// the raked windscreen, rear glass and (when open) the roof panel. Trace
// in car coordinates so a highlight follows the road around a bend.
const aperture=wgslFn(`
fn throughGlass(point:vec3f,ray:vec3f,body:mat4x4f,open:f32)->f32{
  let p=(vec4f(point-body[3].xyz,0.)*body).xyz;
  let d=(vec4f(ray,0.)*body).xyz;
  let front=(p.z+.685-1.372*(p.y-.91))/max(.001,1.372*d.y-d.z);
  let rear=(1.176-p.z-1.61*(p.y-.898))/max(.001,d.z+1.61*d.y);
  let side=(.642-p.x*sign(d.x))/max(.001,abs(d.x));
  let cap=(1.268-p.y)/max(.001,d.y);
  let s=p+side*d;
  let a=p+front*d;
  let b=p+rear*d;
  let t=p+cap*d;
  let flank=min(min(s.y-.89,1.247-s.y),min(.503-s.z,s.z+.593-1.29*(s.y-.89)));
  let winds=min(min(a.y-.922,1.245-a.y),.61-abs(a.x));
  let back=min(min(b.y-.92,1.214-b.y),.581-abs(b.x));
  let sky=min(.538-abs(t.x),min(t.z+.089,.411-t.z));
  let pane=max(max(flank,winds),back);
  return max(smoothstep(-.048,.078,pane),open*smoothstep(-.051,.066,sky));
}`)

export function cabinLight(body,cube){
  const open=uniform(0)
  const window=aperture(positionWorld,reflectVector,uniform(body.matrixWorld),open)
  const angle=normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().clamp()
  const grazing=angle.oneMinus().pow(4)
  function polish(mip,base,edge){
    const image=cubeTexture(cube,reflectVector,mip).rgb
    const neutral=image.dot(vec3(.263,.661,.076))
    const glare=image.mul(.62).add(neutral.mul(.38))
    const strength=window.mul(.923).add(.077).mul(grazing.mul(edge).add(base))
    return glare.mul(strength)
  }
  return {open,polish}
}
