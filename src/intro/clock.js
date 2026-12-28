// The same sleeping clock assists the historic pictures in their worker
// and the live camera on the document. Wake-ups only invite a draw. The
// film clock decides whether a frame is due, even after a delayed message.
export function wakeClock(pulse){
  let ticker,gate,unsupported=false
  function stop(){
    if(gate){
      Atomics.store(gate,0,1)
      Atomics.notify(gate,0)
      gate=null
    }
    if(ticker){
      ticker.onmessage=ticker.onerror=null
      ticker.terminate()
      ticker=null
    }
  }
  return function cadence(on){
    if(!on)return stop()
    if(ticker||unsupported)return
    // Browsers that disallow nested workers still supply rAF.
    function fallback(){unsupported=true;stop()}
    try{
      ticker=new Worker(new URL('../ticker.worker.js',import.meta.url),{type:'module'})
      if(crossOriginIsolated)gate=new Int32Array(new SharedArrayBuffer(4))
      ticker.onmessage=pulse
      ticker.onerror=event=>{event.preventDefault();fallback()}
      ticker.postMessage(gate||true)
    }catch{fallback()}
  }
}
