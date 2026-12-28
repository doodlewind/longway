import test from 'node:test'
import assert from 'node:assert/strict'
import {soundtrack} from '../src/intro/sound.js'
import {glass,contacts,pullback,length,maxStep} from '../src/intro/timeline.js'

// Record every start on a silent graph, including its source slice.
// Use a non-zero context origin to check the distinction between the two clocks.
async function cueSheet(){
  const starts=[],levels=[]
  const control={setTargetAtTime(){},linearRampToValueAtTime(){},setValueAtTime(){}}
  const node=()=>({connect(other){return other},gain:{...control},frequency:{...control},Q:{},playbackRate:{...control},
    start(when,offset,duration){if(this.buffer)starts.push({name:this.buffer.name,rate:this.playbackRate.value,when,offset,duration})},
    stop(){},disconnect(){}})
  const ctx={currentTime:63,createGain:node,createBufferSource:node,createOscillator:node,createBiquadFilter:node}
  ctx.createGain=()=>({...node(),context:ctx,gain:{...control,setTargetAtTime(value,at){levels.push({value,at})}}})
  const audio={ctx,master:node(),enabled:true,titles(){},pause(){},async decode(name){return {name}}}
  const actual=globalThis.document
  let track
  try{
    globalThis.document={hidden:false}
    track=soundtrack(audio,new AbortController().signal,()=>{})
  }finally{
    if(actual)globalThis.document=actual
    else delete globalThis.document
  }
  await track.prepare()
  return {starts,levels,mix:t=>track.mix(t,t,t+ctx.currentTime)}
}

test('Without the optional film loop, the arcade bed fades with the phone and clears the key sounds',async()=>{
  const {starts,levels,mix}=await cueSheet()
  for(const t of [23,83,132,pullback+2,pullback+4]){
    mix(t)
  }
  const [early,middle,late,away,gone]=[23,83,132,pullback+2,pullback+4].map(t=>
    Math.max(...levels.filter(p=>p.at===63+t).map(p=>p.value)))
  assert.ok(early>middle&&middle===late&&late>away&&away>0)
  assert.equal(gone,0)
  assert.ok(starts.every(voice=>voice.name!=='boxer'))
})

test('Each modern lens and ignition movement has one detent, including late exposures',async()=>{
  const times=[...glass.map(g=>g.at),...['touch','unlock','ignition','crank','release'].map(k=>pullback+contacts[k])]
  for(const dt of [1/60,1/24,maxStep]){
    const {starts,mix}=await cueSheet()
    for(let i=0;i*dt<length;i++)mix(i*dt)
    const clicks=starts.filter(({name})=>name==='detents')
    assert.equal(clicks.length,times.length)
    for(let i=0;i<times.length;i++){
      const {when,rate}=clicks[i]
      const impact=when+.034/rate-63
      assert.ok(impact>=times[i]-.0001&&impact<times[i]+dt+.0001,'impact '+impact+' for '+times[i])
    }
    assert.equal(starts.filter(({name})=>name==='turnover').length,1)
  }
})
