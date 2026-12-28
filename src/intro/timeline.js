// The time axis is in seconds of foreground playback. The year identifies
// a style, not a release date for a particular game.
export const eras=[
  {at:0,   year:'1976', title:'White phosphor', ink:2.8},
  {at:15,  year:'1984', title:'Eight-bit sprites'},
  {at:31,  year:'1989', title:'Raster highways'},
  {at:48,  year:'1992', title:'Flat polygons'},
  {at:64,  year:'1995', title:'Texture mapping'},
  {at:80,  year:'2001', title:'Filtered textures'},
  {at:97,  year:'2010', title:'Real-time lighting'}
]
export const glass=[
  {at:114, title:'Physical materials'},
  {at:118, title:'Glass & chrome'},
  {at:122, title:'Alpine shadows'},
  {at:126, title:'Haze & lake shimmer'},
  {at:130, title:'Film colour'}
]
export const modern=glass[0].at, pullback=135, length=pullback+15
export const contacts={
  touch:5.92,unlock:6.39,ignition:6.79,crank:7.27,fire:8.525,release:8.69
}
export const captions=eras.concat(glass.map((g,i)=>({...g,year:'TODAY',number:i+1})))
export const limit=(x,min=0,max=1)=>Math.max(min,Math.min(max,x))
export function ease(start,end,t){
  const a=limit((t-start)/(end-start))
  return a*a*(3-2*a)
}
// Quantise the absolute playhead, never the time since the last paint.
// A 60 Hz display then presents a steady 3:2 cadence at 24 exposures/s.
export const fps=24,maxStep=.191
// Milliseconds in the animation worker's clock. Absorb ordinary jitter,
// recover up to half a frame, and discard any longer time debt.
export function nextTitleDeadline(now,due){
  const period=1000/fps
  return now-due>=period*2?now+period:Math.max(now+period*.5,due+period)
}
export const liveFrame=t=>modern+Math.floor((limit(t,modern,length)-modern+.0008)*fps)/fps
// Recover one missed frame if the GPU is free or the latest interval
// has only just begun. Longer stalls return directly to the audio clock.
export function nextExposure(t,painted,pending){
  const current=liveFrame(t)
  const due=Math.round((current-painted)*fps)
  const fresh=t-current<.35/fps
  return due===2&&(!pending||fresh)?current-1/fps:current
}
export const chapter=t=>eras.findLastIndex(c=>t>=c.at)
export const layer=t=>glass.findLastIndex(c=>t>=c.at)+1
export function caption(t){
  const index=captions.findLastIndex(c=>t>=c.at)
  const card=captions[index]||captions[0],age=t-(card.ink??card.at)
  const duration=card.number?3.62:7.85
  return {...card,index,opacity:ease(0,card.number?.28:.73,age)*ease(duration,duration-.87,age)}
}
// The detent is the instant of maximum defocus. A small rebound of the
// focus helicoid follows it. No screen shake or white flash.
export function snap(t){
  const hit=glass.find(c=>t>=c.at-.17&&t<c.at+.48)
  if(!hit)return {blur:0,zoom:1}
  const d=t-hit.at
  const blur=ease(-.17,0,d)*ease(.29,.015,d)
  return {blur,zoom:1+.021*blur-.0038*ease(.05,.23,d)*ease(.47,.23,d)}
}

// On a slow transfer the road keeps moving even if the edit must wait.
// There is no timer that can unlock a skip or expose an unfinished frame.
export function playhead(seconds,progress,warm=false){
  if(warm)return Math.min(seconds,modern)
  return Math.min(seconds,41+limit(progress/100)*68)
}
// The road keeps moving through a long browser stall. Only the document
// can cut to a new era, since it also owns that era's title and sound.
export function projectionLimit(t,progress,warm){
  const next=eras[chapter(t)+1]?.at??modern
  return Math.min(next-.001,playhead(modern,progress,warm))
}
// The worker keeps drawing through long main-thread tasks. On the next
// message the caption clock may have advanced only maxStep. Keep the
// drawing already on screen and spend new motion on the same style.
// At a download ceiling discard the excess instead of banking it for a
// jump when the next bytes arrive. Only the document can change styles.
export function projectTitle(clock,now,previous){
  const dt=Math.max(0,(now-clock.at)*.001)
  const motion=Math.max(previous?.motion??0,clock.motion+dt)
  let t=clock.t+dt
  if(previous&&chapter(previous.t)===chapter(clock.t))
    t=Math.max(t,previous.t+(motion-previous.motion))
  return {t:Math.min(t,clock.limit),motion}
}
export function advanceTitle(t,dt,progress,warm,prepared){
  const ceiling=prepared?modern:modern-.33
  return Math.min(ceiling,playhead(t+limit(dt,0,maxStep),progress,warm))
}
export function wantsIntro(params,reduced=false){
  if(params.has('rehearse'))return true
  if(params.has('intro'))return params.get('intro')!=='0'
  return !reduced&&!['s','view','paused','clean','debug'].some(k=>params.has(k))
}
