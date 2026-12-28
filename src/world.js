import {gridView} from './grid-view.js'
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

export async function prepare(canvas,width,height,progress=()=>{},quality='film',stations=[]){
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
  if(!adapter)throw new Error('WebGPU is unavailable. Open in Chrome with hardware acceleration enabled.')
  const requiredLimits={}
  for(const k in adapter.limits) if(typeof adapter.limits[k]==='number')requiredLimits[k]=adapter.limits[k]
  const renderer=new T.WebGPURenderer({canvas,reversedDepthBuffer:true,antialias:false,alpha:false,powerPreference:'high-performance',requiredLimits})
  renderer.setSize(width,height,false)
  // Alpha stores scene coverage up to the sky draw in light.js.
  renderer.setClearAlpha(0)
  renderer.outputColorSpace=T.LinearSRGBColorSpace
  renderer.toneMapping=T.NoToneMapping
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const worker=new Worker(new URL('./tiles.worker.js',import.meta.url),{type:'module'})
  const manager=new T.LoadingManager()
  function dispose(){
    manager.abort()
    worker.terminate()
    // An init failure may itself have triggered cleanup. Keep the
    // original error, even if disposing the device also fails.
    renderer.dispose().catch(error=>console.warn('Renderer cleanup failed',error))
  }
  try{
    const world=await assemble(renderer,worker,manager,width,height,progress,quality,stations)
    world.dispose=dispose
    return world
  }catch(error){
    dispose()
    throw error
  }
}
async function assemble(renderer,worker,manager,width,height,progress,quality,stations){
  const request=requests(worker,buf=>{
    if(buf.key!==undefined)reflection.install(buf)
    else addTile(buf)
  })
  // Generate the warmups while decoding the scene. The final station
  // is the full opening shot and needs the entire road corridor.
  for(const [i,s] of stations.entries()){
    for(const job of neighborhood(s,i<stations.length-1))request.prefetch(job)
  }
  const compression=!new URLSearchParams(location.search).has('rawRoad')
  const rendererReady=renderer.init().then(()=>{
    if(!renderer.backend.isWebGPUBackend)throw new Error('WebGPU renderer initialization failed.')
    return renderer
  })
  // The eight tiles by the river mouth can start as soon as the first
  // height survey arrives, even while the other maps are being packed.
  function onSurvey(data){
    if(!data.length||data.length%BLOCK)throw new Error('Incomplete terrain survey.')
    const delta=deltaBlocks(data)
    worker.postMessage({delta},[delta.buffer])
  }
  const loading=assets({progress:p=>progress(p*.76),film:quality==='film',
    rendererReady:compression?rendererReady:null,manager,onSurvey})
  const [a]=await Promise.all([loading,rendererReady,simplifierReady])
  compactUniformWrites(renderer.backend)
  async function present(value){
    progress(value)
    if(stations.length)await new Promise(requestAnimationFrame)
  }
  await present(.77)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,width/height,.06,41000)
  const light=lighting(scene,a,renderer,quality),sun=sunMaps(renderer,light,quality),peaks=massif(scene,a,light,renderer)
  const cubeSize=q=>q==='low'?256:q==='medium'?384:512
  const edge=cubeSize(quality)
  const cube=new T.CubeRenderTarget(edge,{depthTexture:new T.CubeDepthTexture(edge,T.FloatType),type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const changedFaces=new Set()
  const probe=new T.CubeCamera(.45,41000,cube)
  const bounce=radiance(renderer,scene,light,cube)
  const crowns=shade(renderer,light)
  const volume=probes(renderer,light,sun)
  const pavementCache=pavement(renderer,compression)
  a.wear=pavementCache.pages
  a.bead=pavementCache.normal
  a.roughness=pavementCache.roughness
  const mats=surfaceMaterials(a,light,cube.texture)
  await present(.82)
  const shapes={...nature(a,light),...outcrops(a,light),...roadside(a,light)}
  await present(.91)
  const cuttings=portals(scene,a,light,mats),cascade=waterfalls(scene,a,light,renderer)
  const reflection=water(scene,a,light,cube.texture,renderer,quality==='film')
  const auto=automobile(scene,a,cube.texture,light)
  await present(.97)
  const meadow=grass(renderer,scene,light,a)
  const props=populations(renderer,scene,sun,shapes,meadow.cards)
  const corridor=new Map()
  const grids=gridView(renderer)
  const stage=stageTerrain(renderer,grids)
  const terrain=groundView(corridor)
  scene.onBeforeRender=(_,scene,camera,target)=>{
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
  function stream(s,brief=false) {
    const id=Math.floor(s/TILE)
    const pending=[]
    for(const job of neighborhood(s,brief)){
      if(typeof job==='number'?corridor.has(job):reflection.has(job.water,job.lap))continue
      pending.push(request(job))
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
    return Promise.all(pending)
  }
  function update(state,time,jitter,arrival){
    const preflight=arrival==='preflight'
    const s=state.s,r=frame(s),origin=originAt(s)
    state.origin=origin
    light.origin.value=origin
    if(!preflight)pavementCache.update(s)
    light.update(r,s,time,jitter,preflight)
    auto.update(state,r)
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
  function reflect(face=-1){
    if(refreshCube){face=-1;refreshCube=false}
    probe.position.copy(auto.car.position)
    probe.position.y+=probeHeight
    auto.car.visible=false
    reflection.group.visible=false
    // The road can reflect this probe, so it must use its uncoated
    // chip seal while the sky and the waterfall are being captured.
    for(const {road} of corridor.values())if(road.userData.damp)road.material=mats.road
    if(face<0){
      probe.update(renderer,scene)
    }else{
      probe.updateMatrixWorld()
      if(probe.coordinateSystem!==renderer.coordinateSystem){
        probe.coordinateSystem=renderer.coordinateSystem
        probe.updateCoordinateSystem()
      }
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
    for(const {road} of corridor.values())if(road.userData.damp)road.material=mats.damp
    auto.car.visible=true
    reflection.group.visible=true
  }
  return {preset,scene,props,camera,renderer,light,sun,auto,pavementCache,volume,cube,probe,bounce,reflection,reflect,stream,update,peaks,corridor,assets:a,
    mist:cascade.mist,get needsProbe(){return refreshCube}}
}
