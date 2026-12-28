import {mobile} from './picture.js'

// A browser may expose navigator.gpu without a usable hardware adapter.
export class WebGPUUnavailable extends Error {
  constructor(){
    super('This browser couldn’t access the graphics hardware. Try an updated browser with WebGPU and hardware acceleration enabled.')
  }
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
export function watchGraphics(renderer,recover){
  const {device}=renderer.backend
  const report=renderer.onError
  let lost=false
  function disconnect(){
    if(lost)return
    lost=true
    // Keep r188's guard against submitting further passes, including
    // temporary render targets inside a pending compileAsync.
    renderer._isDeviceLost=true
    recover()
  }
  renderer.onDeviceLost=disconnect
  device.lost.then(disconnect)
  renderer.onError=info=>{
    if(info.type!=='GPUOutOfMemoryError')return report.call(renderer,info)
    info.originalEvent?.preventDefault()
    if(lost)return
    disconnect()
    device.destroy()
  }
}

export function offerRestart(station){
  const dialog=document.querySelector('#recover')
  dialog.oncancel=e=>e.preventDefault()
  dialog.querySelector('button').onclick=()=>{
    const url=new URL(location.href)
    url.searchParams.set('quality','low')
    url.searchParams.set('s',Math.round(station))
    location.replace(url.href)
  }
  dialog.showModal()
}
