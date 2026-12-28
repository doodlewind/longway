import * as T from 'three/webgpu'
import {route,frame} from './route.js'
import {stance} from './stance.js'
import {optics} from './optics.js'
const axis=new T.Vector3(0,1,0)
const focus=new T.Vector3(),relative=new T.Quaternion()
const perch=new T.Vector3(),grade=new T.Euler()
export function frameCar(camera,state,shot={}){
  const {s,offset=0}=state,r=frame(s)
  camera.near=state.cockpit?.026:.059
  if(shot.forward){
    camera.fov=shot.fov
    camera.position.set(shot.side,shot.height+(state.bob||0)*.69,shot.back)
    const plane=stance(r,offset,state.steer)
    camera.rotation.set(plane.pitch+(state.nod||0)*.73,plane.yaw,plane.bank+.48*(state.roll||0),'YXZ')
    camera.position.applyEuler(camera.rotation)
    camera.position.x+=r.x+offset;camera.position.y+=plane.base;camera.position.z+=(state.origin||0)-s
    camera.rotation.x+=shot.tilt
    camera.rotation.y+=shot.turn||0
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return
  }
  if(state.cockpit){
    const {side=-.322,height=1.126,back=.257,tilt=-.143,fov=58.5,turn=0}=shot
    const bob=state.bob||0,roll=state.roll||0,nod=state.nod||0
    camera.fov=fov
    camera.position.set(side,height+bob,back)
    const plane=stance(r,offset,state.steer)
    camera.rotation.set(plane.pitch+nod,plane.yaw,plane.bank+roll,'YXZ')
    camera.position.applyEuler(camera.rotation)
    camera.position.x+=r.x+offset;camera.position.y+=plane.base;camera.position.z+=(state.origin||0)-s
    if(shot.gaze)relative.copy(camera.quaternion).multiply(shot.gaze)
    camera.rotation.x+=tilt
    camera.rotation.y+=turn
    if(shot.gaze)camera.quaternion.slerp(relative,1-shot.settle)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return
  }
  const {back=9.58,height=1.78,side=1.88,aim=.63,tilt=-.012,fov=36}=shot
  camera.fov=fov
  camera.position.set(side,height,back)
  if(shot.target)focus.fromArray(shot.target)
  else focus.set(aim,height-tilt*back,0)
  if(shot.rack){
    const plane=stance(r,offset,state.steer)
    grade.set(plane.pitch,state.steer,plane.bank,'YXZ')
    const tip=(x,y,z)=>{
      perch.set(x,y,z).applyEuler(grade)
      perch.y+=plane.base-r.h
      return perch
    }
    camera.position.lerp(tip(-.793,1.862,1.777),shot.rack)
    focus.lerp(tip(.317,1.564+.46*(shot.lift||0),.694),shot.rack)
    const close=Math.max(19.5,Math.atan(Math.tan(10*Math.PI/180)/camera.aspect)*360/Math.PI)
    camera.fov+=(close-camera.fov)*shot.rack
    shot.depth=optics({fov:camera.fov,focus:camera.position.distanceTo(focus),aperture:5.6/shot.rack},camera.aspect)
  }
  camera.position.applyAxisAngle(axis,r.yaw)
  camera.position.x+=r.x+offset
  camera.position.y+=r.h
  camera.position.z+=(state.origin||0)-s
  // Close-up lenses can centre on a particular axle or trim piece.
  focus.applyAxisAngle(axis,r.yaw)
  focus.x+=r.x+offset
  focus.y+=r.h
  focus.z+=(state.origin||0)-s
  camera.lookAt(focus)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
