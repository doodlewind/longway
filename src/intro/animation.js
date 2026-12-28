import {projector} from './projector.js'
import {projectTitle} from './timeline.js'

// This module runs in the animation worker, or on the UI thread on a
// browser without transferable canvases. Use the document's time origin
// to keep moving while the main thread is assembling terrain batches.
export function animator({plot,solid},notify){
  let display=projector(plot,solid)
  let clock,exposure,previous=0,frame,version=null,tail,width,height,stopped=false
  const elapsed=()=>performance.timeOrigin+performance.now()
  async function paint(msg,t,motion,hold){
    if(stopped)return
    if(width!==msg.width||height!==msg.height){
      width=msg.width;height=msg.height
      display.resize(width,height)
    }
    if(t>=26)display.prepare(t)?.catch(()=>{})
    let canvas
    try{
      canvas=await display.render(t,motion,hold)
    }catch(error){
      // If WebGL cannot share the GPU, keep the raster drive moving.
      // Paint the very same frame so a paused inspection also completes.
      if(!solid)throw error
      notify({type:'fallback',message:error.message})
      display.dispose()
      solid=null
      display=projector(plot,null)
      display.resize(width,height)
      canvas=await display.render(t,motion,hold)
    }
    if(stopped)return
    if(hold||canvas!==version){
      // An offscreen draw queues a transfer to the document at the end
      // of the worker's rendering step. Keep the old surface in front
      // through that step, including after a raster-size change on seek.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      if(stopped)return
      version=canvas
      notify({type:'expose',solid:canvas!==plot,ticket:msg.ticket})
    }
  }
  function render(msg,t,motion,hold){
    // A held frame may arrive while an earlier one is compiling.
    // Serialize requested exposures, without backlogging the live clock.
    const draw=()=>paint(msg,t,motion,hold)
    const job=tail?tail.then(draw):draw()
    const done=job.finally(()=>{if(tail===done)tail=null})
    tail=done
    return done
  }
  function tick(){
    frame=requestAnimationFrame(tick)
    const now=elapsed()
    if(clock.hold||tail||now-previous<1000/clock.rate-1)return
    exposure=projectTitle(clock,now,exposure)
    previous=now-(now-previous>80?0:Math.max(0,now-previous-1000/clock.rate))
    render(clock,exposure.t,exposure.motion,false)
  }
  return {
    sync(msg){
      if(stopped)return
      clock=msg
      if(!frame)tick()
      if(msg.hold&&!msg.hidden){
        // Explicit inspection can seek back within a style.
        exposure=null
        return render(msg,msg.t,msg.motion,true)
      }
    },
    stop(){
      stopped=true
      cancelAnimationFrame(frame)
      display.dispose()
    }
  }
}
