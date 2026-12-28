import {Drive,initial} from './drive.js'
import {Director,lenses,opening} from './director.js'
import {Cadence,pixels,Adaptive,ExposureQueue} from './cadence.js'
import {hud} from './hud.js'
import {Sound} from './audio.js'
import {audioClock} from './audio-clock.js'
import {input} from './input.js'
import {mod,clamp,chapters,chapterAt,LENGTH} from './route.js'
import {realtime} from './realtime.js'
import {compileView} from './gpu.js'

function memory(){
  try{return JSON.parse(localStorage.getItem('longway.prefs'))||{}}
  catch{return {}}
}
const valid=q=>['high','medium','low'].includes(q)
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))

export async function game(canvas,params){
  const start=performance.now(),loader=document.querySelector('#loader')
  const line=document.querySelector('#loadingline i'),status=document.querySelector('#loadstatus')
  function progress(value){
    line.style.transform='scaleX('+Math.max(.04,value)+')'
    const message=Math.floor(value*100)+'%   /   Southern Alps'
    if(status.textContent!==message)status.textContent=message
  }
  const prefs=memory()
  const selected=params.get('quality')||prefs.quality
  const quality=valid(selected)?selected:'high'
  const view=clamp(Math.floor(+params.get('view')||0),0,lenses.length-1)
  const drive=new Drive(clamp(+params.get('s')||0,0,LENGTH*10))
  const v=drive.state
  const director=new Director(view)
  const sound=new Sound(title=>ui.notice(title,'radio'),e=>{
    console.warn('Sound unavailable',e)
    ui.notice('Audio unavailable')
  })
  const cadence=new Cadence()
  v.color=+(prefs.color===1)
  v.open=!!prefs.open
  for(const key of ['level','nature','gain'])if(typeof prefs[key]==='number')sound[key]=clamp(prefs[key])
  const app={started:false,paused:params.has('paused'),drive,director,sound,quality,action,redraw,camera,preset,seek,cadence}
  const ui=hud(app)
  if(params.has('debug'))ui.debug()
  function save(){
    try{localStorage.setItem('longway.prefs',JSON.stringify({color:v.color,open:v.open,quality:app.quality,
      gain:sound.gain,nature:sound.nature,level:sound.level}))}catch{}
  }
  window.addEventListener('pagehide',save)
  function dimensions(){return pixels(Math.max(1,innerWidth),Math.max(1,innerHeight),devicePixelRatio||1,app.quality)}
  const dims=dimensions()
  const adaptive=new Adaptive(dims.scale)
  const locations=[
    [24286,opening],[17712,opening],[12053,{cockpit:true}],[6949,opening],[2715,{cockpit:true}]]
  const stations=[...locations.map(([s])=>s),v.s]
  const rt=app.rt=await realtime(canvas,dims.width,dims.height,progress,quality,stations)
  const {world,profile}=rt
  rt.scale(dims.scale)
  const controls=input(canvas,action)
  let dirty=true,busy=false,wanted,resizeTimer,priorCruise=true
  let stillView=null,renderingStill=null,epoch=0,unseen=0
  const ticker=new Worker(new URL('./ticker.worker.js',import.meta.url),{type:'module'})
  let clock
  let timer,wakeAt=Infinity
  function disarm(){
    clearTimeout(timer)
    wakeAt=Infinity
  }
  function timekeeper(){
    disarm()
    if(clock){
      Atomics.store(clock,0,1)
      Atomics.notify(clock,0)
      clock=null
    }
    const active=!document.hidden&&!app.paused
    if(active&&crossOriginIsolated)clock=new Int32Array(new SharedArrayBuffer(4))
    ticker.postMessage(clock||active)
  }
  let startupError
  const fail=e=>{
    if(!app.started){
      startupError??=e
      return
    }
    disarm()
    ticker.terminate()
    world.renderer.setAnimationLoop(null)
    app.paused=true
    controls.clear()
    sound.pause(true)
    console.error(e)
    document.querySelector('#problem').textContent='The drive stopped. '+e.message+' Reload the page to restart.'
  }
  const {device}=world.renderer.backend
  device.lost.then(e=>{if(e.reason!=='destroyed')fail(new Error('The graphics device disconnected.'))})
  function adjust(){
    const {width,height,scale}=dimensions()
    adaptive.reset(scale)
    epoch++
    rt.resize(width,height)
    rt.scale(scale)
    redraw()
  }
  function preset(q){
    if(!valid(q)||q===app.quality)return
    app.quality=q
    world.preset(q)
    adjust()
  }
  function redraw(){
    dirty=true
    ui.update();save()
  }
  function camera(i=director.next(v)){
    director.set(i)
    const active=director.active(v)
    const label=lenses[director.mode]
    ui.notice(active===director.mode?label:label+' on cruise','camera')
    redraw()
  }
  function pause(on=!app.paused){
    if(on===app.paused)return
    app.paused=on
    epoch++
    stillView=null
    dirty=true
    unseen=0
    if(!on)rt.scale(adaptive.scale)
    if(app.started)timekeeper()
    if(!on&&document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
    cadence.reset()
    controls.clear()
    sound.pause(on||document.hidden||busy)
    ui.resumeHud()
  }
  app.pause=pause
  // Submit at most one stationary exposure at a time. A new camera,
  // paint, quality or size invalidates the sequence on the next pulse.
  // A resume never waits for a sequence to finish.
  function stillFrame(shot){
    if(shot){
      dirty=false
      const count={high:16,medium:12,low:8}[app.quality]
      stillView={shot,index:0,count}
    }
    const still=stillView
    if(!still||still.index===still.count)return
    const job=rt.freeze(v,still.shot,still.index+1,still.count)
    renderingStill=job.then(()=>{
      still.index++
      renderingStill=null
    })
    return renderingStill
  }
  function arrive(shot){
    dirty=false
    stillView=null
    if(app.paused)return stillFrame(shot)
    return rt.render(v,shot,1/24,true,true)
  }
  Object.defineProperty(app,'settled',{get(){
    return app.paused&&!busy&&!dirty&&!!stillView&&stillView.index===stillView.count
  }})
  async function seek(s){
    if(!app.started||!Number.isFinite(s))return
    wanted=Math.max(0,s)
    if(busy)return
    busy=true
    disarm()
    epoch++
    unseen=0
    ui.close()
    canvas.classList.add('changing')
    sound.pause(true)
    controls.clear()
    try{
      while(wanted!==undefined){
        const pos=wanted
        wanted=undefined
        await renderingStill
        await rt.streaming
        await rt.stream(pos)
        drive.seek(pos)
        director.reset()
        const {shot}=director.frame(v,0,profile.width/profile.height)
        await arrive(shot)
      }
      priorCruise=v.cruise
      ui.wake();ui.update()
      ui.notice(chapters[chapterAt(v.s)].name,'pin')
      canvas.classList.remove('changing')
      cadence.reset()
      busy=false
      sound.pause(app.paused||document.hidden)
    }catch(err){fail(err)}
  }
  function previousNext(step){
    const d=mod(v.s,LENGTH),idx=chapterAt(d)
    const next=mod(idx+step,chapters.length)
    const lap=Math.max(0,Math.floor(v.s/LENGTH)+Math.floor((idx+step)/chapters.length))
    seek(lap*LENGTH+chapters[next].start)
  }
  function action(key,ev){
    if(!app.started)return false
    switch(key){
      case 'Space':case 'KeyP':pause();break
      case 'KeyR':
        drive.pilot()
        ui.notice(v.cruise?'Scenic Cruise':'Manual driving','steering')
        redraw();break
      case 'KeyC':camera();break
      case 'KeyM':sound.toggle();break
      case 'KeyN':sound.next();break
      case 'KeyJ':sound.musicToggle();break
      case 'KeyH':ui.toggleLock();return true
      case 'KeyG':v.open=!v.open;ui.notice(v.open?'Roof open':'Roof closed','roof');redraw();break
      case 'KeyF':
        if(document.fullscreenElement)document.exitFullscreen()
        else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>ui.notice('Full screen unavailable'))
        else ui.notice('Full screen unavailable')
        break
      case 'Escape':ui.close();break
      case 'Slash':ui.help();break
      case 'Backquote':ui.debug();break
      case 'BracketLeft':previousNext(-1);break
      case 'BracketRight':previousNext(1);break
      case 'driving':if(app.paused)pause(false);break
      case 'grab':break
      default:return false
    }
    ui.wake();ui.update()
    return true
  }
  document.addEventListener('visibilitychange',()=>{
    if(app.started)timekeeper()
    cadence.reset()
    sound.pause(document.hidden||app.paused||busy)
  })
  // Keep latency bounded if another GPU client briefly monopolises the
  // device. Input continues on the simulation clock. The next exposure
  // covers the actual distance travelled since the previous submission.
  const queue=new ExposureQueue()
  let openingUntil=0
  let observingMix=false
  function draw(dt){
    const now=performance.now()
    const age=queue.age(now,profile.gpu)
    if(age&&!app.paused){
      const change=adaptive.relieve(age,now<openingUntil)
      if(change){
        // Completions still pending at the previous scale must retire
        // their queue entries without driving this sample window.
        epoch++
        rt.scale(change)
      }
    }
    if(!app.paused&&queue.full(now)){
      unseen+=dt
      return false
    }
    dt+=unseen
    unseen=0
    const {shot,cut}=director.frame(v,dt,profile.width/profile.height)
    const reset=cut||dirty
    const version=epoch
    dirty=false
    const rendering=rt.render(v,shot,dt,reset,false,1,queue.length)
    const done=queue.submit(now)
    sound.update(v,drive.road)
    if(!observingMix&&sound.enabled&&sound.ctx){
      observingMix=true
      // Timer coalescing can leave a long gap between worker callbacks.
      // An active audio mix gets regular deadlines from the device. Its
      // messages can wake the same clock but never set simulation time.
      audioClock(sound.ctx,sound.master,()=>{
        if(sound.enabled&&!app.paused&&!busy&&!document.hidden)pulse()
      })
    }
    ui.update()
    if(priorCruise!==v.cruise){
      if(v.cruise)ui.notice('Scenic Cruise','steering')
      priorCruise=v.cruise
    }
    rendering.then(({ms,gpu,cpu})=>{
      done()
      if(reset||busy||document.hidden||app.paused||version!==epoch)return
      const load=gpu===null?ms:Math.max(gpu,cpu)
      rt.budget.sample(load)
      const change=adaptive.sample(load)
      if(change)rt.scale(change)
      if(profile.frame%6===0)ui.diagnostics(profile,cadence)
    }).catch(fail)

  }
  function frame(t){
    try{
      if(!busy&&!document.hidden){
        const sample=controls.read()
        if(!app.paused)cadence.step(t,drive,sample,draw)
        else if(!renderingStill&&!queue.length){
          const shot=dirty?director.frame(v,0,profile.width/profile.height).shot:null
          stillFrame(shot)?.catch(fail)
        }
      }
    }catch(e){fail(e)}
  }

  const onError=event=>fail(new Error(event.error.message))
  device.addEventListener('uncapturederror',onError)
  try{
    // Visit the real render targets, including materials visible only
    // in a mirror, on a bridge or inside a gallery.
    for(const [i,[s,shot]] of locations.entries()){
      await nextPaint()
      if(startupError)throw startupError
      const show=t=>progress(.57+.3*((i+t)/locations.length))
      await rt.preflight(initial(s),shot,show)
      show(1)
    }
    await rt.stream(v.s)
    progress(.91)
    // A chapter jump can evict the last mesh using a road/ground
    // pipeline. A resize also creates a new screen pass. If any draws
    // had to wait for compilation, repeat the whole cut, including
    // both reflection bounces and sample one of a paused exposure.
    for(;;){
      adjust()
      const {shot}=director.frame(v,0,profile.width/profile.height)
      const created=await compileView(world.renderer,()=>arrive(shot))
      if(startupError)throw startupError
      progress(.96)
      if(created){
        rt.temporal.discard()
        await arrive(shot)
      }
      if(!app.paused)await rt.render(v,shot)
      await nextPaint()
      if(startupError)throw startupError
      const now=dimensions()
      if(now.width===profile.width&&now.height===profile.height)break
    }
  }catch(error){
    ticker.terminate()
    controls.dispose()
    world.dispose()
    throw error
  }finally{
    device.removeEventListener('uncapturederror',onError)
  }
  // Register the live listener only when a frame of the right size is
  // ready. Resizing mid-compile would destroy its active render target.
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer)
    resizeTimer=setTimeout(adjust,168)
  })
  progress(1)
  app.started=true
  openingUntil=performance.now()+1800
  ui.enable()
  app.loadingMs=performance.now()-start
  loader.classList.add('dismissed')
  setTimeout(()=>loader.remove(),1180)
  ui.update()
  if(params.has('clean'))ui.toggleLock()
  else ui.wake(5400)
  if(app.paused)sound.pause(true)
  // On a busy desktop the compositor and OS timers can stall
  // independently. Both wake a *single* monotonic film clock. A late
  // notification cannot advance the vehicle a second time.
  // A delayed worker message and a missed animation callback can arrive
  // together. Arm one independent timer on the next exposure boundary.
  // All three wake sources still pass through the same elapsed-time gate.
  function wake(){
    wakeAt=Infinity
    pulse()
  }
  const pulse=()=>{
    const now=performance.now()
    if(cadence.last===null||now-cadence.last>=1.25||app.paused||now>=cadence.deadline-.8)frame(now)
    if(app.paused||document.hidden||busy||cadence.last===null)return
    const due=cadence.deadline
    if(Math.abs(due-wakeAt)<.1)return
    clearTimeout(timer)
    wakeAt=due
    timer=setTimeout(wake,Math.max(1,Math.ceil(due-performance.now())))
  }
  world.renderer.setAnimationLoop(pulse)
  ticker.onmessage=pulse
  timekeeper()
  return app
}
