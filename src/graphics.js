import {mobile} from './picture.js'

export class WebGPUUnavailable extends Error {
  constructor(){
    super('WebGPU isn’t available on this page. Open it over HTTPS in a browser with WebGPU enabled.')
  }
}

export class GraphicsError extends Error {}

// The snowy ground material binds 21 textures, including the shadow
// cascades. The 12-page road atlas already has a half-height fallback.
// Keep the adapter and its descriptor together, even on hybrid laptops.
export async function requestGraphicsDevice(gpu,recovering=false){
  if(!gpu)throw new WebGPUUnavailable()
  const textures=21
  let preferences=['high-performance','low-power',undefined]
  let adapterError,deviceError
  for(const minimal of [false,true]){
    const retry=[]
    for(const powerPreference of preferences){
      let adapter
      try{
        adapter=await gpu.requestAdapter(powerPreference?{powerPreference}:undefined)
      }catch(error){
        adapterError=error.message
        continue
      }
      if(!adapter)continue
      const {limits,features}=adapter
      if(limits.maxSampledTexturesPerShaderStage<textures){
        adapterError='The terrain needs '+textures+' sampled textures per shader stage. This adapter supports '+limits.maxSampledTexturesPerShaderStage+'.'
        continue
      }
      const requiredLimits={maxSampledTexturesPerShaderStage:textures}
      const requiredFeatures=[]
      if(features.has('core-features-and-limits'))requiredFeatures.push('core-features-and-limits')
      if(!minimal){
        if(features.has('texture-compression-bc'))requiredFeatures.push('texture-compression-bc')
        if(!recovering&&features.has('timestamp-query'))requiredFeatures.push('timestamp-query')
        if(!recovering&&!mobile&&limits.maxTextureDimension2D>=12288)requiredLimits.maxTextureDimension2D=12288
      }
      try{
        return await adapter.requestDevice({requiredFeatures,requiredLimits})
      }catch(error){
        deviceError=error.message
        // Some drivers reject an advertised feature. Retry only those
        // candidates, with a fresh adapter and no optional requests.
        if(requiredLimits.maxTextureDimension2D||requiredFeatures.some(f=>f!=='core-features-and-limits'))retry.push(powerPreference)
      }
    }
    preferences=retry
  }
  if(deviceError)throw new GraphicsError('WebGPU couldn’t create a graphics device. '+deviceError)
  throw new GraphicsError('WebGPU couldn’t access a graphics adapter. '+(adapterError||'Close other graphics-heavy tabs and try again.'))
}

// A navigation releases the lost device, canvas and workers together.
// Bound automatic recovery even when already on Low or storage is blocked.
// Deliberate restarts during a drive always carry the current station.
export function lowRetryURL(href,station){
  const url=new URL(href)
  if(station===undefined&&url.searchParams.has('gpuRetry'))return null
  if(station!==undefined)url.searchParams.set('s',Math.round(station))
  url.searchParams.set('quality','low')
  url.searchParams.set('gpuRetry','1')
  return url
}

// Safari can terminate the entire tab before device.lost fires. Mark only
// the risky interval, and only in this tab. Normal reloads run pagehide.
export function highTrial(tab=mobile?window:null){
  const key='endlessroad.high.pending'
  let interrupted=false,pending=false,timer
  if(tab){
    try{interrupted=tab.sessionStorage.getItem(key)==='1'}catch{}
    tab.addEventListener('pagehide',clear)
  }
  function clear(){
    pending=false
    clearTimeout(timer)
    if(tab)try{tab.sessionStorage.removeItem(key)}catch{}
  }
  function begin(quality){
    if(!tab)return
    if(quality!=='high')return clear()
    pending=true
    clearTimeout(timer)
    try{tab.sessionStorage.setItem(key,'1')}catch{}
  }
  function running(){
    if(!pending)return
    clearTimeout(timer)
    timer=setTimeout(clear,8000)
  }
  return {interrupted,begin,running,clear}
}

// Three reports an actual device loss and uncaptured allocations through
// separate callbacks. The device promise also covers explicit destruction.
export function watchGraphics(renderer,recover,device=renderer.backend.device){
  const report=renderer.onError
  let lost=false
  function disconnect(info){
    if(lost)return
    lost=true
    // Keep r188's guard against submitting further passes, including
    // temporary render targets inside a pending compileAsync.
    renderer._isDeviceLost=true
    recover(info)
  }
  renderer.onDeviceLost=disconnect
  device.lost.then(disconnect)
  renderer.onError=info=>{
    if(info.type!=='GPUOutOfMemoryError')return report.call(renderer,info)
    info.originalEvent?.preventDefault()
    if(lost)return
    disconnect(info)
    device.destroy()
  }
}

export function offerRestart(station,detail){
  const dialog=document.querySelector('#recover')
  dialog.oncancel=e=>e.preventDefault()
  if(detail)dialog.querySelector('p').textContent=detail+' Restart here with reduced graphics memory use.'
  dialog.querySelector('button').onclick=()=>location.replace(lowRetryURL(location.href,station))
  dialog.showModal()
}
