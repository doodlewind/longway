import {glass,pullback,ease,limit,chapter,contacts,maxStep} from './timeline.js'

const clicks=[
  ...glass.map(({at},i)=>[at,[0,1,3,2,0][i],.67,1+.024*(i-2)]),
  [pullback+contacts.touch,4,.154,1.41],
  [pullback+contacts.unlock,5,.366,1.16],
  [pullback+contacts.ignition,6,.51,1.05],
  [pullback+contacts.crank,7,.637,.98],
  [pullback+contacts.release,4,.49,.95]
]

// All effects route into the same user-controlled audio master. A short
// scheduling horizon is important when the framebuffer is still warming.
export function soundtrack(sound,signal,update){
  let session,bus,candidate,engine,foley,last=0
  const sources=new Set()
  const before=sound.stopped
  sound.titles(true)
  sound.pause(document.hidden)
  function closeCandidate(){
    if(!candidate)return
    candidate.onstatechange=null
    candidate.close().catch(()=>{})
    candidate=null
  }
  function stop(){
    for(const node of sources)node.stop()
    sources.clear()
    engine=foley=null
  }
  function track(source){
    sources.add(source)
    source.onended=()=>sources.delete(source)
    return source
  }
  function sample(buffer,destination,offset,duration,gain,rate,wait,at){
    const {context:c}=destination
    const voice=track(c.createBufferSource()),out=c.createGain()
    voice.buffer=buffer
    voice.playbackRate.value=rate
    voice.connect(out).connect(destination)
    const when=at+Math.max(0,wait)
    const end=when+duration/rate
    out.gain.setValueAtTime(0,when)
    out.gain.linearRampToValueAtTime(gain,when+.005)
    out.gain.setValueAtTime(gain,Math.max(end-.061,when+.006))
    out.gain.linearRampToValueAtTime(0,end)
    voice.start(when,offset,duration)
    return voice
  }
  function start(){
    if(session)return session.ready
    const c=sound.ctx
    bus=c.createGain()
    bus.connect(sound.master)
    const cut=c.createBiquadFilter()
    cut.type='lowpass'
    cut.Q.value=.49
    cut.connect(bus)
    const synth=['square','sawtooth','triangle'].map(type=>{
      const osc=track(c.createOscillator()),fader=c.createGain()
      osc.type=type
      fader.gain.value=0
      osc.connect(fader).connect(cut)
      osc.start()
      return {freq:osc.frequency,volume:fader.gain}
    })
    session={c,cut,synth}
    const clips=['detents','turnover'].map(name=>
      sound.decode(name).then(buffer=>{if(!signal.aborted)session[name]=buffer}).catch(sound.error))
    // Reuse the loop boundaries already cut for the car. Only the phone
    // voice is connected here, before the live engine takes over.
    if(sound.preloadEngine)clips.push(sound.preloadEngine().then(bank=>{
      if(!signal.aborted)session.boxer=bank?.cruise
    }).catch(sound.error))
    return session.ready=Promise.all(clips)
  }
  function enable(){
    try{
      if(candidate)candidate.onstatechange=null
      sound.openRadio(candidate)
      candidate=null
      sound.gain||=.72
      sound.toggle(true)
      start()
      sound.ctx.onstatechange=update
      update()
    }catch(err){sound.error(err)}
  }
  function permitted(){
    if(sound.enabled)return enable()
    if(sound.ctx||document.hidden||!sound.gain)return
    try{
      // Observe an already-permitted browser, never await autoplay.
      candidate??=new AudioContext({latencyHint:'interactive'})
      candidate.onstatechange=()=>{
        if(candidate?.state==='running'&&!document.hidden&&!signal.aborted)enable()
      }
      candidate.onstatechange()
    }catch{closeCandidate()}
  }
  function toggle(){
    if(sound.enabled&&sound.ctx.state==='running'){
      sound.toggle(false)
      park()
      update()
    }else enable()
  }

  // Muting advances the picture while the AudioContext can stop. Retire
  // sampled voices under the master fade and re-cue at the new playhead.
  function park(){
    if(!session)return
    const {c}=session
    for(const voice of sources)if(voice.buffer)voice.stop(c.currentTime+.139)
    engine=foley=null
  }

  // An explicit audio time lets the offline film use this same mix.
  function mix(t,moving,at=session?.c.currentTime){
    const previous=last
    last=t
    if(!session||!sound.enabled||sound.stopped)return
    const {c,detents,turnover,boxer,cut,synth}=session
    if(t<previous||t-previous>.69){
      engine?.stop()
      foley?.stop()
      engine=foley=null
    }
    // The same small engine changes from a pulse counter to a filtered
    // sampled loop. No song is played on top of the ignition foley.
    const epoch=chapter(t)
    const rev=moving%6.56
    const pitch=limit(rev*.27)*.35+.78-.226*ease(5.76,6.56,rev)
    const base=(pitch+.027*Math.sin(moving*5.33))*64
    // When the optional loop isn't in the build, carry the existing
    // arcade texture quietly under the later titles until the phone
    // moves away. It must be silent before the hand reaches the key.
    const bed=boxer?0:.32*ease(pullback+3.78,pullback+.06,t)
    const on=ease(2.72,6.6,t)*(bed+(1-bed)*ease(68,46,t))
    const set=(param,x)=>param.setTargetAtTime(x,at,.052)
    set(cut.frequency,[295,518,1100,1400][Math.min(3,epoch)])
    for(const [i,voice] of synth.entries()){
      const f=base*[1,1.51,2.02][i]
      set(voice.freq,epoch===0?Math.round(f/12)*12:epoch===1?Math.round(f/4)*4:f)
      set(voice.volume,on*(i===0?.036:epoch>=i?.047:0))
    }
    if(boxer&&t>35&&t<pullback+4&&!engine){
      const speaker=c.createBiquadFilter(),gain=c.createGain()
      speaker.type='highpass'
      gain.gain.value=0
      const voice=track(c.createBufferSource())
      voice.buffer=boxer
      voice.loop=true
      voice.connect(speaker).connect(gain).connect(cut)
      voice.start(at,0)
      engine={gain:gain.gain,pitch:voice.playbackRate,small:speaker.frequency,stop:()=>{voice.stop();gain.disconnect()}}
    }
    if(engine){
      const away=ease(pullback+.06,pullback+2.71,t)
      set(engine.pitch,pitch*.84)
      set(engine.gain,.182*ease(35,56,t)*(1-.62*away)*ease(pullback+3.78,pullback+1.9,t))
      set(engine.small,42+away*771)
      set(cut.frequency,835+ease(54,111,t)*2820)
    }
    const lead=.047
    if(detents)for(const [time,i,gain,rate] of clicks){
      const wait=time-t
      if(time>previous+lead&&wait<=lead&&wait>=-maxStep){
        sample(detents,bus,i*.5,i<4?.238:.405,gain,rate,wait-.034/rate,at)
      }
    }
    const turn=t-pullback-contacts.crank
    if(turnover&&!foley&&turn>=-.04&&turn<7.26){
      const skip=Math.max(0,turn)
      foley=sample(turnover,bus,skip,7.56-skip,.82,1,-turn,at)
    }
  }
  function suspend(hidden){
    if(hidden)park()
    sound.pause(hidden)
    if(!hidden&&!session&&candidate)permitted()
  }
  function finish(){
    closeCandidate()
    if(sound.ctx)sound.ctx.onstatechange=null
    if(bus){
      bus.gain.setTargetAtTime(0,bus.context.currentTime,.052)
      setTimeout(()=>{stop();bus.disconnect()},380)
    }
    sound.pause(before||document.hidden)
    sound.titles(false)
  }
  return {toggle,permitted,mix,suspend,finish,prepare:start}
}
