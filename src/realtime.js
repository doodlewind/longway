import {ViewBudget} from './budget.js'
import {waterMeter} from './reflection-meter.js'
import {stopwatch} from './gpu.js'
import {motion,temporal} from './temporal.js'
import {prepare} from './world.js'
import {frameCar} from './lens.js'
import {exposure,optics,shadowTravel} from './optics.js'
import {sunSample} from './develop.js'
import {TILE} from './route.js'
import {pixels} from './cadence.js'

const faces=[5,0,4,1,2,3]
export function dimensions(quality){
  return pixels(Math.max(1,innerWidth),Math.max(1,innerHeight),devicePixelRatio||1,quality)
}
export async function realtime(canvas,width,height,loading,quality='high',stations=[]){
  const world=await prepare(canvas,width,height,loading,quality,stations)
  await loading?.stage('camera')
  const {renderer,camera,scene}=world
  if(loading){
    // Sample the player's choice again before allocating display-sized
    // history buffers. A phone may also have rotated during the transfer.
    const size=dimensions(loading.quality)
    width=size.width
    height=size.height
    renderer.setSize(width,height,false)
    camera.aspect=width/height
  }
  const timer=stopwatch(renderer.backend.device)
  const budget=new ViewBudget()
  const meter=waterMeter(renderer)
  renderer.info.autoReset=false
  renderer.frameAutoUpdate=false
  camera.coordinateSystem=renderer.coordinateSystem
  camera._reversedDepth=true
  // Three keys render contexts on MRT identity. Keep this node (and
  // thus every mesh binding) across display and dynamic size changes.
  const history=motion(world.auto.car)
  let temporalPass=temporal(renderer,width,height,world.auto,history,world.mist),previousTile=-Infinity,frame=0
  const profile={cpu:0,ms:0,draws:0,width,height,w:width,h:height,paving:0,frame:0,scale:1}
  let streaming=null,fault=null
  function resize(w,h){
    if(profile.width===w&&profile.height===h)return
    temporalPass.dispose()
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    temporalPass=temporal(renderer,w,h,world.auto,history,world.mist)
    Object.assign(profile,{width:w,height:h,w,h,scale:1})
  }
  function scale(factor=1){
    const w=Math.round(profile.width*factor),h=Math.round(profile.height*factor)
    if(profile.w===w&&profile.h===h)return
    temporalPass.size(w,h)
    Object.assign(profile,{scale:factor,w,h})
  }
  async function stream(s,brief=false,progress){
    previousTile=Math.floor(s/TILE)
    return await world.stream(s,brief,progress)
  }
  // Hidden views need every pipeline, including mirrors and the probe.
  // Leave view-dependent texture synthesis and the second reflection
  // bounce for the actual starting station under the loading screen.
  async function preflight(v,shot,report=()=>{}){
    await stream(v.s,true,(done,total)=>report('chunks',done,total))
    await report('probe')
    const plan=setup(v,shot,1/24,true,true,1,0,true)
    // Precompile into the actual offscreen targets. Three yields between
    // materials and the device can compile several pipelines in parallel.
    await world.compileProbe(({loaded,total})=>report('probe',loaded,total))
    if(v.cockpit){
      await report('rear')
      await world.auto.dash.compileMirrors(renderer,scene,(side,loaded,total)=>report(side?'wing':'rear',loaded,total))
    }
    await report('shaders')
    renderer.setMRT(history.channels)
    renderer.setRenderTarget(temporalPass.image)
    try{
      await renderer.compileAsync(scene,camera,null,({loaded,total})=>report('shaders',loaded,total))
    }finally{
      renderer.setMRT(null)
      renderer.setRenderTarget(null)
    }
    await report('frame')
    return render(v,shot,1/24,true,true,1,0,plan)
  }
  function setup(v,shot,dt,cut,refresh,shutter,pending,preflight,still){
    renderer.updateFrame(dt)
    renderer.info.reset()
    v.cockpit=!!shot.cockpit
    // A paused exposure uses one fixed set of reflections and its own
    // sample count. Leave the moving view's budget and cadence intact.
    const plan=still?
      {full:refresh,work:0,detail:0,face:null,mirror:refresh&&v.cockpit,wing:refresh,water:refresh}:
      budget.next(profile.scale,pending,cut,refresh,v.cockpit)
    profile.work=world.light.work=plan.work
    world.light.detail=plan.detail
    world.update(v,v.time,still&&sunSample(still.index),preflight?'preflight':refresh?'start':null)
    shadowTravel(world.sun.travel,world.auto.car.quaternion,v.speed,shutter)
    frameCar(camera,v,shot)
    return plan
  }
  function render(v,shot,dt=1/24,cut=false,refresh=false,shutter=1,pending=0,preflight=false,still){
    const start=performance.now()
    const tile=Math.floor(v.s/TILE)
    if(fault)throw fault
    if(previousTile!==tile){
      streaming=stream(v.s)
      streaming.catch(e=>{fault=e})
    }
    const stop=timer()
    const plan=preflight||setup(v,shot,dt,cut,refresh,shutter,pending,false,still)
    const primary=frame
    // A quality switch allocates a new probe. Even a cabin cut that
    // would skip cube faces must populate it before painting the dash.
    if(plan.full||world.needsProbe){
      world.reflect()
      if(!preflight)world.reflect()
    }else if(plan.face!==null)world.reflect(faces[plan.face])
    if(plan.mirror||plan.wing)world.auto.dash.reflect(renderer,scene,plan.wing,plan.mirror)
    const reuse=!still&&meter.view.reuse(frame,plan.full||cut,v.speed,dt)
    const water=still&&!refresh?undefined:world.reflection.draw(camera,!plan.water||reuse)
    if(water&&!still)meter.view.drawn=frame
    profile.water=water
    profile.surface=meter.view.area
    profile.nearest=meter.view.near
    const previews=renderer.info.render.drawCalls
    // The integration grid has display resolution even when its newest
    // stratum is coarse. Keep the land and asphalt sampled at that scale.
    world.light.sampleBias.value=Math.log2(profile.scale)-.153
    // The aggregate passes through several pixels during one exposure.
    // Widen its filter gradually with shutter travel, leaving the painted
    // lines, binder repairs, mirrors and stopped car at their own scales.
    const travel=Math.abs(v.speed)*shutter*exposure
    world.light.sealBlur.value=Math.min(1.68,Math.log2(1+4.87*travel))
    const {shell}=world.auto.dash
    const cropped=shell.primary(camera,shot)
    try{
      temporalPass.draw(scene,camera,dt,cut,shutter,v.speed,v.origin,optics(shot,camera.aspect),still)
    }finally{
      if(cropped)shell.restore()
      world.light.sampleBias.value=0
      world.light.sealBlur.value=0
    }
    profile.draws=renderer.info.render.drawCalls+world.sun.stats.draws
    profile.views=previews
    profile.paving=world.pavementCache.perf.ms
    const complete=stop(still||water===undefined?null:meter.read(temporalPass.image,frame))
    const cpu=profile.cpu=performance.now()-start
    profile.frame=++frame
    return complete.then(gpu=>{
      const ms=performance.now()-start
      profile.ms=ms
      profile.gpu=gpu
      return {frame:primary,ms,cpu,gpu}
    })
  }
  function freeze(v,shot,index,count){
    if(index===1)scale(1)
    return render(v,shot,1/24,index===1,index===1,0,0,false,{index,count})
  }
  return {world,budget,stream,preflight,render,freeze,resize,scale,profile,get temporal(){return temporalPass},get streaming(){return streaming}}
}
