import {gridView} from './grid-view.js'
import {mobile,picture} from './picture.js'
import {watchGraphics,requestGraphicsDevice} from './graphics.js'
import {compactUniformWrites} from './gpu.js'
import {deltaBlocks} from './floodplain.js'
import {BLOCK} from './mountain-grid.js'
import {neighborhood,requests} from './requests.js'
import {terrainLayer,groundView,stageTerrain} from './relief.js'
import {shade} from './shade.js'
import {probes} from './probes.js'
import {waterfalls} from './cascades.js'
import {portals} from './portals.js'
import {grass} from './grass.js'
import {populations} from './instances.js'
import {pavement} from './pavement.js'
import {radiance} from './irradiance.js'
import {sunMaps} from './sun.js'
import * as T from 'three/webgpu'
import { assets } from './assets.js'
import { lighting } from './light.js'
import { massif } from './massif.js'
import { outcrops,simplifierReady } from './outcrops.js'
import { nature } from './nature.js'
import { automobile } from './automobile.js'
import { probeHeight } from './finish.js'
import { surface,surfaceMaterials,groundVariant } from './materials.js'
import { water } from './water.js'
import { roadside } from './highway.js'
import { frame,TILE,originAt } from './route.js'

export async function prepare(canvas,width,height,loading,quality='film',stations=[]){
  loading?.stage('webgpu')
  const device=await requestGraphicsDevice(navigator.gpu,loading?.recovering)
  const manager=new T.LoadingManager()
  const {signal}=manager.abortController
  let renderer,worker
  function dispose(){
    manager.abort()
    worker?.terminate()
    // Three leaves externally supplied devices alive. Abort first so our
    // own destruction cannot turn an unrelated failure into a restart.
    if(!renderer)return device.destroy()
    renderer.dispose().finally(()=>device.destroy()).catch(error=>console.warn('Renderer cleanup failed',error))
  }
  try{
    renderer=new T.WebGPURenderer({canvas,device,reversedDepthBuffer:true,antialias:false,alpha:false})
    // We need compute pipelines. Keep the original initialization error
    // instead of allowing r188 to silently switch this canvas to WebGL.
    renderer._getFallback=null
    if(loading?.onDeviceLost)watchGraphics(renderer,info=>{
      if(signal.aborted)return
      manager.abort()
      loading.onDeviceLost(info)
    },device)
    renderer.setSize(width,height,false)
    // Alpha stores scene coverage up to the sky draw in light.js.
    renderer.setClearAlpha(0)
    renderer.outputColorSpace=T.LinearSRGBColorSpace
    renderer.toneMapping=T.NoToneMapping
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    await renderer.init()
    signal.throwIfAborted()
    worker=new Worker(new URL('./tiles.worker.js',import.meta.url),{type:'module'})
    const world=await assemble(renderer,worker,manager,width,height,loading,quality,stations)
    world.dispose=dispose
    return world
  }catch(error){
    dispose()
    throw error
  }
}
async function assemble(renderer,worker,manager,width,height,loading,quality,stations){
  const request=requests(worker,buf=>{
    if(buf.key!==undefined)reflection.install(buf)
    else addTile(buf)
  })
  const {signal}=manager.abortController
  const stop=()=>request.stop('The graphics device disconnected.')
  if(loading?.onDeviceLost)signal.addEventListener('abort',stop,{once:true})
  else renderer.backend.device.lost.then(stop)
  // Avoid parking every warmup's geometry in memory during decoding on
  // a phone. Prepare one view ahead, then the full opening corridor.
  const compact=(mobile||loading?.recovering)&&quality!=='film'
  let upcoming=0
  function prefetch(needed){
    if(upcoming>=stations.length)return
    const s=stations[upcoming++]
    for(const job of neighborhood(s,upcoming<stations.length)){
      if(!needed||needed(job))request.prefetch(job)
    }
  }
  if(compact)prefetch()
  else while(upcoming<stations.length)prefetch()
  const compression=!new URLSearchParams(location.search).has('rawRoad')
  function onSurvey(data){
    if(!data.length||data.length%BLOCK)throw new Error('Incomplete terrain survey.')
    const delta=deltaBlocks(data)
    worker.postMessage({delta},[delta.buffer])
  }
  const ready=assets({progress:loading?.download,film:quality==='film',compact,
    rendererReady:compression?Promise.resolve(renderer):null,manager,onSurvey})
  const [a]=await Promise.all([ready,simplifierReady]).catch(error=>{
    request.stop(error.message)
    throw error
  })
  compactUniformWrites(renderer.backend)
  await loading?.stage('landscape')
  quality=loading?.quality||quality
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,width/height,.06,41000)
  const light=lighting(scene,a,renderer,quality),sun=sunMaps(renderer,light,quality),peaks=massif(scene,a,light,renderer)
  await loading?.stage('lighting')
  const cubeSize=q=>picture(q).cube
  const edge=cubeSize(quality)
  const cube=new T.CubeRenderTarget(edge,{depthTexture:new T.CubeDepthTexture(edge,T.FloatType),type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const changedFaces=new Set()
  const probe=new T.CubeCamera(.45,41000,cube)
  const bounce=radiance(renderer,scene,light,cube)
  const crowns=shade(renderer,light)
  const volume=probes(renderer,light,sun)
  const pavementCache=pavement(renderer,compression,compact)
  a.wear=pavementCache.pages
  a.bead=pavementCache.normal
  a.roughness=pavementCache.roughness
  await loading?.stage('road')
  const mats=surfaceMaterials(a,light,cube.texture)
  const shapes=nature(a,light)
  await loading?.yieldForInput()
  Object.assign(shapes,outcrops(a,light))
  await loading?.yieldForInput()
  Object.assign(shapes,roadside(a,light))
  const cuttings=portals(scene,a,light,mats),cascade=waterfalls(scene,a,light,renderer)
  const reflection=water(scene,a,light,cube.texture,renderer,quality==='film')
  await loading?.stage('car')
  const auto=automobile(scene,a,cube.texture,light)
  await loading?.stage('plants')
  const meadow=grass(renderer,scene,light,a)
  const props=populations(renderer,scene,sun,shapes,meadow.cards)
  const corridor=new Map()
  const grids=gridView(renderer)
  const stage=stageTerrain(renderer,grids)
  const terrain=groundView(corridor)
  scene.onBeforeRender=(_,root,camera,target)=>{
    // A detached visitor borrows the scene lights for compilation.
    // Only a world view should rebuild the terrain visibility lists.
    if(root!==scene)return
    const device=renderer.backend.device
    const encoder=device.createCommandEncoder({label:'View / visibility'})
    grids.begin(camera)
    terrain(camera,target,grids,light.detail)
    if(reflection.group.visible){
      for(const w of reflection.group.children)if(w.visible)grids.submit(w,w.position.z)
    }
    grids.finish(encoder)
    peaks.cull(camera,target,encoder)
    // Far trees append to the meadow silhouettes for this view.
    meadow.cull(camera,target,encoder)
    props.camera(camera,target,encoder,light.detail)
    device.queue.submit([encoder.finish()])
  }
  function addTile(buf){
    const group=new T.Group()
    const material=mats[groundVariant(buf)]
    const ground=terrainLayer(surface(buf.ground,material),buf.ground)
    const road=surface(buf.road,mats.road)
    road.userData.damp=buf.road.state.some((v,i)=>i%4===0&&v>0)
    if(road.userData.damp)road.material=mats.damp
    group.add(road,ground)
    scene.add(group)
    const items=props.collect(buf)
    corridor.set(buf.id,{group,ground,road,items,grass:buf.grass,tussocks:buf.tussocks,sward:buf.sward,
      shrubs:buf.shrubs,highCrowns:buf.highCrowns,conifers:buf.conifers,points:buf.points,sod:buf.sod})
  }
  const missing=job=>typeof job==='number'?!corridor.has(job):!reflection.has(job.water,job.lap)
  function stream(s,brief=false,progress) {
    const id=Math.floor(s/TILE)
    const pending=[]
    for(const job of neighborhood(s,brief)){
      if(missing(job))pending.push(request(job))
    }
    for(const [key,{group}] of corridor){
      if(key<id-5||key>id+12){
        group.removeFromParent()
        group.traverse(m=>{
          // r188 caches each mesh in RenderObjects, even after removal
          // from the scene. Release those references and the separate
          // geometry buffers. Ground and road materials stay shared.
          m.dispose()
          if(m.isMesh&&!m.userData.shared)m.geometry.dispose()
        })
        corridor.delete(key)
      }
    }
    if(brief)prefetch(missing)
    if(!progress)return Promise.all(pending)
    let done=0
    progress(0,pending.length)
    return Promise.all(pending.map(job=>job.then(()=>progress(++done,pending.length))))
  }
  function update(state,time,jitter,arrival){
    const preflight=arrival==='preflight'
    const s=state.s,r=frame(s),origin=originAt(s)
    state.origin=origin
    light.origin.value=origin
    if(!preflight)pavementCache.update(s)
    light.update(r,s,time,jitter,preflight)
    light.cabinFill.value=state.cockpit?(state.open?.28:1):0
    auto.update(state,r)
    auto.visitors?.update(state)
    // A late worker or a seek can land anywhere in a tile. Keep
    // staging plants until ready, even in the second half. On arrival
    // close to a boundary, do the remaining uploads behind the cover.
    const centre=Math.floor(s/TILE)
    const live=quality!=='film'&&!preflight
    const offset=s-centre*TILE
    // Even a full planting buffer takes at most 30 upload frames
    // (35 m at maximum speed). Leave some headroom for a missed frame.
    const complete=arrival==='start'&&TILE-offset<40
    meadow.roots(s,corridor,live&&(complete?'complete':true))
    crowns(s,corridor)
    reflection.update(s,origin)
    cuttings(s,origin)
    cascade.update(s,time,origin)
    for(const [id,{group,ground}] of corridor){
      ground.visible=true
      const dist=(id+.5)*TILE-s
      group.position.z=origin-id*TILE
      group.visible=dist> -630&&dist<1900
    }
    props.update(corridor,origin,s)
    if(live&&offset>=82){
      const future=corridor.get(centre+11)
      stage(future?.group.visible?null:future,complete)
    }
    sun.stats=sun.render(scene,auto,!!jitter,props,meadow,peaks)
    volume.update(s,corridor,!!jitter)
    return r
  }
  let refreshCube=false
  function preset(q){
    if(q===quality)return
    quality=q
    // Standard materials do not observe the raw texture bindings in the
    // custom shadow node. Evict only their compiled object records so the
    // first newly sized exposure cannot bind a previous shadow view.
    const changed=new Set()
    scene.traverse(m=>{
      if(m.isMesh&&m.material.isMeshStandardMaterial&&!m.material.isNodeMaterial)changed.add(m.material)
    })
    for(const finish of changed)finish.dispose()
    sun.preset(q)
    light.preset(q)
    const edge=cubeSize(q)
    cube.setSize(edge,edge)
    refreshCube=true
  }
  function positionProbe(){
    probe.position.copy(auto.car.position)
    probe.position.y+=probeHeight
    probe.updateMatrixWorld()
    if(probe.coordinateSystem!==renderer.coordinateSystem){
      probe.coordinateSystem=renderer.coordinateSystem
      probe.updateCoordinateSystem()
    }
  }
  function probing(active){
    if(auto.visitors)auto.visitors.roadside.visible=!active&&auto.visitors.roadside.children.some(o=>o.visible)
    auto.car.visible=reflection.group.visible=!active
    // The road can reflect this probe, so it must use its uncoated
    // chip seal while the sky and the waterfall are being captured.
    for(const {road} of corridor.values())if(road.userData.damp)road.material=active?mats.road:mats.damp
  }
  function reflect(face=-1){
    if(refreshCube){face=-1;refreshCube=false}
    positionProbe()
    probing(true)
    if(face<0){
      probe.update(renderer,scene)
    }else{
      const previous=renderer.getRenderTarget()
      // In r188 the default mip builder refreshes every array layer.
      // Restrict it to the one face that has changed this exposure.
      changedFaces.clear()
      changedFaces.add(face)
      renderer.backend.get(cube.texture).mipmapLayers=changedFaces
      renderer.setRenderTarget(cube,face)
      renderer.render(scene,probe.children[face])
      renderer.setRenderTarget(previous)
    }
    bounce.project(face<0)
    probing(false)
  }
  return {preset,scene,props,camera,renderer,light,sun,auto,pavementCache,volume,cube,probe,bounce,reflection,reflect,stream,update,peaks,corridor,assets:a,
    mist:cascade.mist,get needsProbe(){return refreshCube}}
}
