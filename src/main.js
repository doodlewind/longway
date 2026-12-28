const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')
async function main(){
  const width=+params.get('w')||1920,height=+params.get('h')||1080
  if(params.has('film')){
    const {cinema}=await import('./film.js')
    window.film=await cinema(canvas,width,height)
  }else if(params.has('lab')){
    const {realtime}=await import('./realtime.js')
    window.lab=await realtime(canvas,width,height,undefined,params.get('quality')||'high')
  }else{
    const {game}=await import('./game.js')
    window.longway=await game(canvas,params)
  }
}
window.ready=main().catch(e=>{
  console.error(e)
  document.querySelector('pre').textContent=e.message
  document.querySelector('#loadstatus').textContent='Unable to start the drive'
  document.querySelector('#loadingline').hidden=true
  throw e
})
