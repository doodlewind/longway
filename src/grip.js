import {Matrix4,Quaternion,Vector3} from 'three/webgpu'

// The exterior rim is part of the packed car. The close-up wheel sits
// a little lower to keep the dials readable from the driver's eye.
export const hub=new Vector3(-.322,.79,-.151)
export const cockpitHub=new Vector3(-.322,.774,-.174)
export const columnTilt=.374,rimRadius=.184
const column=new Vector3(0,.46,1).normalize()
const align=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.atan(.46)-columnTilt)

// WebGPU sun, surface, normals and motion vectors all use the same
// weights. The unused part of the blend belongs to the fixed torso.
// Upper arm and forearm on each side, then left and right palms.
// Keep this count shared by the surface, shadow and velocity passes.
export const armSlots=6
export const armShader=`
fn driveArm(p:vec4f,w:vec4f,upperL:mat4x4f,foreL:mat4x4f,upperR:mat4x4f,foreR:mat4x4f,
            left:mat4x4f,right:mat4x4f)->vec3f{
  let still=1.-dot(w.xyz,vec3f(1.));
  var v=still*p.xyz;
  if(w.w<.5){
    v+=w.x*(upperL*p).xyz+w.y*(foreL*p).xyz+w.z*(left*p).xyz;
  }else{
    v+=w.x*(upperR*p).xyz+w.y*(foreR*p).xyz+w.z*(right*p).xyz;
  }
  return v;
}`

// Two-link inverse kinematics in the packed mesh's coordinates. The
// elbow is the intersection of spheres about the shoulder and wrist.
// The pole keeps it outside the chest as the hand crosses the wheel.
export function arm([shoulder,elbow,wrist],side){
  const upper=elbow.clone().sub(shoulder),fore=wrist.clone().sub(elbow)
  const a=upper.lengthSq(),b=fore.lengthSq()
  upper.normalize();fore.normalize()
  const pole=new Vector3(side*.22,-1,.33)
  const aim=new Vector3(),bend=new Vector3(),across=new Vector3(),tip=new Vector3()
  const direction=new Quaternion(),twist=new Quaternion()
  const fromShoulder=new Matrix4().makeTranslation(shoulder.clone().negate())
  const fromElbow=new Matrix4().makeTranslation(elbow.clone().negate())
  const one=new Vector3(1,1,1)
  return (arm,sleeve,hand,rotation,angle)=>{
    tip.copy(wrist).applyMatrix4(hand)
    // The high hand lifts the elbow out beside the ribs.
    const rise=Math.max(0,angle*side)
    pole.x=side*(.22+.36*rise*rise)
    aim.subVectors(tip,shoulder)
    const length=aim.length()
    aim.normalize()
    const along=(a-b+length*length)/(2*length)
    across.copy(pole).addScaledVector(aim,-pole.dot(aim)).normalize()
    bend.copy(shoulder).addScaledVector(aim,along).addScaledVector(across,Math.sqrt(Math.max(0,a-along*along)))
    direction.setFromUnitVectors(upper,aim.subVectors(bend,shoulder).normalize())
    arm.compose(shoulder,direction,one).multiply(fromShoulder)
    direction.setFromUnitVectors(fore,aim.subVectors(tip,bend).normalize())
    // Share the palm's axial rotation with the forearm. Keep the wrist
    // free to flex without collapsing the entire shirt cuff at the joint.
    twist.copy(direction).invert().premultiply(rotation)
    if(twist.w<0)twist.set(-twist.x,-twist.y,-twist.z,-twist.w)
    const roll=2*Math.atan2(twist.x*aim.x+twist.y*aim.y+twist.z*aim.z,twist.w)
    direction.premultiply(twist.setFromAxisAngle(aim,roll*.54))
    sleeve.compose(bend,direction,one).multiply(fromElbow)
  }
}

export function gripPose(mesh){
  const local=p=>p.clone().sub(mesh.position).divideScalar(mesh.scale.x)
  const start=local(hub),driver=local(cockpitHub)
  const centre=new Matrix4().makeTranslation(start.clone().negate())
  const rotation=new Quaternion(),scale=new Vector3()
  const [left,right]=mesh.userData.arms.map((points,i)=>
    arm(points.map(p=>local(new Vector3(...p))),2*i-1))
  return (pose,shaft,angle,inside)=>{
    shaft.setFromAxisAngle(column,angle)
    rotation.copy(shaft)
    if(inside)rotation.premultiply(align)
    const palm=pose[4]
    palm.compose(inside?driver:start,rotation,scale.setScalar(inside?rimRadius/.188:1)).multiply(centre)
    left(pose[0],pose[1],palm,rotation,angle)
    right(pose[2],pose[3],palm,rotation,angle)
    pose[5]?.copy(palm)
  }
}
