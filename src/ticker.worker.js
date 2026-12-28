// The clock sleeps on a dedicated thread. It never occupies the graphics
// device or spins on the main thread. If a host does not offer isolation,
// a basic timeout supplies the exact same fixed-step simulation.
const period=1000/120
let start,n,timer
function pulse(){
  const t=performance.now()
  const step=Math.max(n,Math.floor((t-start)/period))
  postMessage(step)
  n=step+1
  return start+n*period-performance.now()
}
function timeout(){timer=setTimeout(timeout,Math.max(0,Math.round(pulse())))}
self.onmessage=ev=>{
  clearTimeout(timer)
  if(!ev.data)return
  start=performance.now()
  n=0
  if(ev.data===true){timeout();return}
  const wake=ev.data
  while(Atomics.load(wake,0)===0){
    const delay=pulse()
    if(delay>0)Atomics.wait(wake,0,0,delay)
  }
}
