import {clamp,mod,rng,smooth} from './route.js'
import {media} from './media.js'

// All masters are local, original recordings generated for Endless Road.
export const playlist=[
  ['daybreak','First Light'],['drift','Slow Water'],['pass','Above the Pass'],
  ['needles','Through the Pines'],['ebb','Afterglow']
]
// The mechanical dial has one more detent than the automatic changer.
const overrun=playlist.length
const record=i=>i===overrun?['1984','First Light · 1984']:playlist[i]
const fadeTime=5.8
const preloadTime=20
const volumes={gain:.72,level:.55,nature:.82}

function envelope(param,value,time,ramp=.15) {
  param.setTargetAtTime(value,time,ramp)
}
function fader(c,destination,value=1){
  const gain=c.createGain()
  gain.gain.value=value
  gain.connect(destination)
  return gain
}
function band(c,destination,type,cutoff,q=.7){
  const filter=c.createBiquadFilter()
  filter.type=type
  filter.frequency.value=cutoff
  filter.Q.value=q
  filter.connect(destination)
  return filter
}
function loop(c,buffer,dest,offset=0){
  const node=c.createBufferSource()
  node.buffer=buffer
  node.loop=true
  node.connect(dest)
  node.start(0,offset)
  return node
}

// Cross-splice the steady section, avoiding the start-up rev and tail.
function engineLoop(c,source){
  const sr=source.sampleRate
  const from=Math.floor(sr*3.16)
  const n=Math.floor(sr*8.72)
  const blend=Math.floor(sr*.93)
  const loop=c.createBuffer(source.numberOfChannels,n,sr)
  for(let h=0;h<loop.numberOfChannels;h++){
    const p=source.getChannelData(h),out=loop.getChannelData(h)
    out.set(p.subarray(from,from+n))
    for(let j=0;j<blend;j++){
      const u=Math.PI*.5*smooth(0,blend,j)
      out[j]=p[from+n+j]*Math.cos(u)+out[j]*Math.sin(u)
    }
  }
  return loop
}

function scenery(c,destination){
  const env=fader(c,destination)
  const buffer=c.createBuffer(2,c.sampleRate*7,c.sampleRate)
  const rand=rng(73429)
  for(let h=0;h<2;h++){
    const p=buffer.getChannelData(h)
    for(let i=0;i<p.length;i++)p[i]=rand()*2-1
  }
  const wash=(cut,q,offset)=>{
    const gain=fader(c,env,0)
    const focus=band(c,gain,'bandpass',cut,q)
    const pan=c.createStereoPanner()
    pan.connect(focus)
    const source=loop(c,buffer,pan,offset)
    return {gain:gain.gain,tone:focus.frequency,pan:pan.pan,source}
  }
  const tyres=wash(890,.71,.6)
  const air=wash(200,.89,4.21)
  const river=wash(852,.36,3.2)
  const hiss=wash(2600,.64,5.58)
  const swash=wash(340,.64,2)
  const motor=fader(c,env,0)
  const head=band(c,motor,'lowpass',1450)
  const slap=c.createDelay(.3)
  slap.delayTime.value=.123
  const echo=fader(c,env,0)
  motor.connect(slap);slap.connect(band(c,echo,'lowpass',1551))
  let boxer
  return {gain:env.gain,start(buffer){
    boxer=loop(c,engineLoop(c,buffer),head)
  },drive(v,r,t){
    const speed=v.speed,run=speed/18
    const set=(p,n)=>envelope(p,n,t,.128)
    const outside=v.cockpit?(v.open?.67:.36):1
    const wind=1+.187*Math.sin(t*.41)+.045*Math.sin(t*2.86)
    if(boxer){
      set(boxer.playbackRate,clamp(v.rpm/2080,.49,2.32))
      set(motor.gain,(.157+.049*run+.1*v.throttle)*(.55+.45*outside))
    }
    set(head.frequency,533+830*outside+v.throttle*812+r.tunnel*324)
    set(echo.gain,r.tunnel*.62)
    set(tyres.gain,(.069+.094*r.falls+.029*v.brake)*run*(.36+.64*outside))
    set(tyres.tone,512+197*run+146*r.falls)
    set(air.gain,(.029+.091*run**1.59)*wind*outside*(1-r.tunnel*.78))
    set(air.tone,90+run*128)
    const distance=r.cataract?r.cataract.s-r.d:200
    const spray=1/(1+(distance/19)**2)
    const roar=r.crossing?smooth(85,4,Math.max(r.crossing.from-r.d,r.d-r.crossing.to)):0
    set(river.gain,(roar*.128+spray*.267)*outside)
    set(river.tone,497+spray*601+roar*440)
    set(river.pan,clamp(-.73*spray+(r.crossing?.flow||0)*.22*roar,-1,1))
    set(hiss.gain,(spray*.083+roar*.028)*outside)
    set(hiss.pan,-.72*spray)
    const wave=(.78+.22*Math.sin(t*1.36))
    set(swash.gain,(r.coast*.096+r.lake*.033)*outside*wave)
    set(swash.pan,.72*r.lake-.72*r.coast)
  }}
}

export class Sound {
  constructor(onSong=()=>{},error=console.warn) {
    this.onSong=onSong
    this.error=error
    this.enabled=false
    this.radio=true
    Object.assign(this,volumes)
    this.index=0
    this.offset=0
    this.version=0
    this.stopped=false
    this.tracks=new Map()
  }
  get title(){return record(this.index)[1]}
  get retro(){return this.index===overrun}
  get groove(){
    const elapsed=this.ctx.currentTime-this.live.since
    return this.retro?mod(elapsed,this.live.duration):clamp(elapsed,0,this.live.duration-.01)
  }
  async decode(name) {
    return media('sound/'+name+'.mp3',async blob=>this.ctx.decodeAudioData(await blob.arrayBuffer()))
  }
  track(i){
    if(!this.tracks.has(i)){
      const result=this.decode(record(i)[0]).catch(e=>{this.tracks.delete(i);throw e})
      this.tracks.set(i,result)
    }
    return this.tracks.get(i)
  }
  // The loading radio and the car share a single context, music bus and
  // playing source. Don't run wind, tyres and engine loops under the cover.
  openRadio(context){
    if(this.ctx)return
    const c=this.ctx=context||new AudioContext({latencyHint:'interactive'})
    const master=this.master=fader(c,c.destination,0)
    this.bus=band(c,master,'lowpass',17000)
    this.speaker=band(c,this.bus,'highpass',49)
    this.music=fader(c,this.speaker,.5)
  }
  listen(context){
    // The explicit play gesture can restore silent sliders. Don't
    // override a saved zero when deciding whether to auto-start.
    this.gain ||= volumes.gain
    this.level ||= volumes.level
    this.openRadio(context)
    this.toggle(true)
  }
  open(context){
    this.openRadio(context)
    if(this.env)return
    this.env=scenery(this.ctx,this.master)
    const engine=this.decode('boxer').then(b=>this.env.start(b)).catch(this.error)
    this.adjust()
    return engine
  }
  adjust(){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    envelope(this.master.gain,this.enabled&&!this.stopped?this.gain:0,t,.036)
    envelope(this.music.gain,this.level*.692,t)
    if(this.env)envelope(this.env.gain,this.screening?0:this.nature,t)
  }
  // The prologue and drive share a master and a single unlocked
  // AudioContext. Park a playing record at its current groove on replay.
  titles(on){
    this.screening=on
    if(on){
      this.version++
      this.pending=undefined
      if(this.live)this.offset=this.groove
      this.stopOld(.18)
    }else if(this.ctx){
      // A muted replay may have opened the shared context for the
      // first time. The next unmute must find a complete driving mix.
      this.open()
      if(this.enabled&&this.radio&&!this.live&&!this.loading)this.play(this.index,this.offset,1.7)
    }
    this.adjust()
  }
  toggle(on=!this.enabled) {
    this.enabled=on
    if(on){
      if(!this.ctx)this.open()
      if(!this.stopped&&this.ctx.state!=='running')this.ctx.resume().catch(e=>this.error(e))
      if(!this.screening&&!this.live&&this.radio&&!this.loading)this.play(this.index,this.offset,.9)
    }
    this.adjust()
    this.suspend()
  }
  suspend(){
    clearTimeout(this.idle)
    if(this.ctx&&(this.stopped||!this.enabled))this.idle=setTimeout(()=>{
      if(this.stopped||!this.enabled)this.ctx.suspend().catch(e=>this.error(e))
    },180)
  }
  pause(stop){
    this.stopped=stop
    if(!this.ctx)return
    if(!stop&&this.enabled)this.ctx.resume().catch(e=>this.error(e))
    this.adjust()
    this.suspend()
  }
  stopOld(seconds){
    const old=this.live
    if(!old)return
    this.live=null
    const now=this.ctx.currentTime
    old.gain.cancelAndHoldAtTime(now)
    old.gain.linearRampToValueAtTime(0,now+seconds)
    old.source.stop(now+seconds+.02)
  }
  async play(index,offset=0,cross=.54){
    const version=++this.version
    this.pending=index
    const c=this.ctx
    try{
      const buffer=await this.track(index)
      if(version!==this.version)return
      const now=c.currentTime
      this.stopOld(cross)
      const source=c.createBufferSource()
      source.buffer=buffer
      source.loop=index===overrun
      const channel=fader(c,this.music,0)
      source.connect(channel)
      channel.gain.linearRampToValueAtTime(1,now+cross)
      source.start(now,offset)
      this.live={source,gain:channel.gain,since:now-offset,duration:buffer.duration}
      this.offset=0;this.index=index
      this.onSong(this.title)
      // Crossfading sources keep their own references. Hold only the
      // playing master for most of the drive, especially at startup.
      for(const key of this.tracks.keys())if(key!==index)this.tracks.delete(key)
    }catch(e){
      if(version!==this.version)return
      // A failed skip shouldn't silence or relabel the playing song,
      // or trigger another download on every frame of a crossfade.
      if(this.live)this.live.retryAt=c.currentTime+10
      this.error(e)
    }finally{if(version===this.version)this.pending=undefined}
  }
  get loading(){return this.pending!==undefined}
  next(step=1){
    if(!this.enabled)this.toggle(true)
    this.radio=true
    const from=this.pending??this.index
    const to=step===1&&from===overrun-1?overrun:
      from===overrun&&step>0?0:mod(from+step,playlist.length)
    return this.play(to,0,.72)
  }
  musicToggle(){
    if(!this.enabled&&this.radio){this.toggle(true);return}
    this.radio=!this.radio
    if(this.radio){
      if(!this.enabled)this.toggle(true)
      if(!this.loading)this.play(this.index,this.offset,.35)
    }else{
      this.version++
      this.pending=undefined
      if(this.live)this.offset=this.groove
      this.stopOld(.22)
    }
  }
  // The film recorder supplies the presentation time of each picture
  // when scheduling the same mix into an OfflineAudioContext.
  update(v,r,at=this.ctx?.currentTime){
    if(!this.ctx||!this.enabled||this.stopped)return
    this.env.drive(v,r,at)
    envelope(this.speaker.frequency,v.cockpit?97:47,at)
    envelope(this.bus.frequency,v.cockpit?9130:17500,at)
    this.advanceRadio(at)
  }
  advanceRadio(at=this.ctx?.currentTime){
    if(!this.enabled||this.stopped||this.retro)return
    const live=this.live
    if(live&&this.radio&&!this.loading&&!(at<live.retryAt)){
      const remaining=live.duration-(at-live.since)
      const next=(this.index+1)%playlist.length
      if(remaining<fadeTime)this.play(next,0,fadeTime)
      else if(remaining<preloadTime&&!live.preloaded){
        live.preloaded=true
        this.track(next).catch(()=>{}) // Retry at the actual transition.
      }
    }
  }
}
