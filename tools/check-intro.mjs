import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium,webkit} from 'playwright'
import {muteSpeakers,watchGPU} from './browser-checks.mjs'
import {length,modern,caption,captions} from '../src/intro/timeline.js'
import {parked} from '../src/intro/take.js'

const {URL_BASE='http://localhost:4178/',W=1440,H=Math.round(W*9/16),OUT='.cache/intro/chrome',
  QUALITY='high',TIMES='0 4 13 17 34 48.3 52 66 85 104 115 119 123 127 131 136 149',TOUCH,WEBKIT}=process.env
const trace=process.argv.includes('--trace')
const natural=trace||process.argv.includes('--watch'),rapid=process.argv.includes('--skip')
const pace=process.argv.includes('--pace'),preroll=pace||process.argv.includes('--preroll')
const stress=process.argv.includes('--stress')
const silent=process.argv.includes('--silent')
if(stress&&!preroll)throw Error('--stress needs --preroll')
const times=TIMES.split(' ').map(Number)
mkdirSync(OUT,{recursive:true})
const browser=WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome',args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:+W,height:+H},hasTouch:!!TOUCH,isMobile:!!TOUCH})
await watchGPU(page)
if(WEBKIT)await muteSpeakers(page,true)
const errors=[]
page.setDefaultTimeout(260000)
page.on('pageerror',e=>{errors.push(e.message);console.error('page',e.stack?.slice(0,730))})
page.on('console',msg=>{
  const t=msg.text()
  if(msg.type()==='error')errors.push(t)
  if(['error','warning','log'].includes(msg.type()))console.log(msg.type(),t.slice(0,550))
})
page.on('requestfailed',request=>console.log('failed',request.url().slice(0,99),request.failure()))
page.on('crash',()=>errors.push('Page crashed'))
await page.routeWebSocket(/./,()=>{})
if(stress||silent)await page.addInitScript(()=>{
  localStorage.setItem('longway.prefs',JSON.stringify({muted:true}))
})
if(natural||pace)await page.addInitScript(trace=>{
  const data=window.projection={frames:[],first:0,ready:0,end:0,gaps:[],titles:[],tasks:[]}
  if(trace&&PerformanceObserver.supportedEntryTypes.includes('longtask')){
    const tasks=new PerformanceObserver(list=>{
      for(const e of list.getEntries())if(e.duration>100)data.tasks.push([e.startTime,e.duration])
    })
    tasks.observe({type:'longtask',buffered:true})
  }
  let last,previous=0,card
  function sample(){
    const reel=window.roadIntro,t=performance.now()
    if(reel){
      data.first||=t
      if(trace){
        card??=document.querySelector('#screening .supers')
        if(previous&&t-previous>80)data.gaps.push([reel.time,t-previous])
        previous=t
        const title=card.querySelector('p').textContent
        if(+card.style.opacity>.9){
          let span=data.titles.at(-1)
          if(span?.title!==title)data.titles.push(span={title,start:reel.time})
          span.end=reel.time
        }
      }
      if(reel.ready)data.ready||=t
      if(reel.metrics&&!reel.onFrame){
        reel.onFrame=(frame,{scale,gpu,cpu,ms})=>data.frames.push([performance.now(),reel.time,frame,scale,gpu,cpu,ms])
      }
      // The worker can deliver more than one exposure per display wake.
      // --trace records the real completion callbacks as well as rAF gaps.
      if(!reel.metrics&&reel.time>=114&&last!==reel.frame){
        data.frames.push([t,reel.time,reel.frame])
        last=reel.frame
      }
    }else if(data.first){
      data.end=t
      data.clear=!document.querySelector('#ui.visible,#notice.show,#touch-hint.show')
      const v=window.longway?.drive.state
      if(v)data.drive={speed:v.speed,time:v.time,s:v.s,cruise:v.cruise,cockpit:v.cockpit}
      return
    }
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
},trace)
const paint=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const shot=async key=>{
  await paint()
  await page.screenshot({path:OUT+'/'+key+'.png'})
}
const check=async fn=>{
  await page.waitForFunction('('+fn.toString()+')()||document.querySelector("#problem")?.textContent||document.querySelector("#recover")?.open')
  assert.equal(await page.locator('#problem').textContent(),'')
  assert.equal(await page.locator('#recover').evaluate(el=>el.open),false)
}
try{
  const begin=performance.now()
  await page.goto(URL_BASE+'?quality='+QUALITY+(trace?'&introStats':natural||rapid?'':preroll?'&rehearse&preroll':'&rehearse'),{waitUntil:'domcontentloaded'})
  await check(()=>window.roadIntro)
  const readyTime=await page.evaluate(()=>performance.now())
  await paint()
  console.log('boot',Math.round(readyTime),'paint',await page.evaluate(()=>performance.getEntriesByType('paint').map(e=>[e.name,e.startTime])))
  const at=async t=>{
    if(natural)await page.waitForFunction(x=>!window.roadIntro||roadIntro.time>=x,t)
    else if(!rapid)await page.evaluate(x=>roadIntro.seek(x),t)
    await shot(t)
    if(!natural&&!rapid){
      const expected=caption(t)
      const {title,year,alpha,extent}=await page.locator('#screening .supers').evaluate(el=>({
        title:el.querySelector('p').textContent,year:el.querySelector('span').textContent,
        alpha:+getComputedStyle(el).opacity,extent:el.getBoundingClientRect().right
      }))
      assert.equal(title,expected.title)
      assert.equal(year,expected.year)
      assert.ok(Math.abs(alpha-expected.opacity)<.001&&extent<=+W)
    }
    console.log('frame',t,Math.round(performance.now()-begin),await page.evaluate(()=>[window.roadIntro?.time,document.querySelector('#loadstatus')?.textContent]))
  }
  if(natural||rapid||pace){
    await shot('dot')
    const sound=page.locator('#intro-audio')
    if(await sound.getAttribute('aria-pressed')!==String(!silent))await page.keyboard.press('m')
    await page.waitForFunction(on=>document.querySelector('#intro-audio')?.ariaPressed===on,String(!silent))
    if(natural&&!trace)for(const t of times)await at(t)
  }else{
    for(const t of times.filter(x=>x<modern))await at(t)
  }
  await check(()=>window.roadIntro?.ready||window.longway)
  console.log('ready',Math.round(performance.now()-begin))
  if(pace){
    await page.evaluate(async t=>{
      await roadIntro.seek(t)
      const {phoneBytes,phoneFrames}=roadIntro.metrics()
      console.log('Phone frames / bytes',phoneFrames,phoneBytes)
      roadIntro.play()
    },modern)
    await check(()=>window.longway?.started)
  }else if(!rapid&&!natural){
    for(const t of times.filter(x=>x>=modern))await at(t)
  }
  if(natural||pace)console.log('watch',length)
  else if(TOUCH)await page.locator('#intro-skip').tap()
  else await page.locator('#intro-skip').click()
  await check(()=>window.longway?.started)
  await shot('arrival')
  if(natural||pace){
    const report=await page.evaluate(()=>projection)
    writeFileSync(OUT+'/timing.json',JSON.stringify(report))
    const {frames,first,ready,end,drive}=report
    if(trace){
      const {titles,gaps}=report
      console.log('Visible captions (s)',titles.map(c=>[c.title,+(c.end-c.start).toFixed(2)]))
      console.log('Longest tasks (ms)',report.tasks.sort((a,b)=>b[1]-a[1]).slice(0,5))
      console.log('Largest rAF gaps (s, ms)',gaps.sort((a,b)=>b[1]-a[1]).slice(0,10))
      assert.deepEqual(titles.map(q=>q.title),captions.map(q=>q.title))
      for(const [i,{title,start,end}] of titles.entries()){
        const minimum=captions[i].number?1.75:5.5
        assert.ok(end-start>=minimum,`${title} was readable for only ${(end-start).toFixed(2)} s`)
      }
    }
    console.log('first drive sample',drive)
    assert.ok(report.clear,'Leave the first view of the road unobstructed')
    assert.ok(drive?.cruise&&drive.cockpit)
    assert.ok(drive.time>=length&&drive.time<length+1)
    assert.ok(drive.s>=parked&&drive.s<parked+2)
    await page.waitForFunction(s=>longway.drive.state.s>s+.35,parked,{timeout:5000})
    await shot('rolling')
    if(natural){
      await page.waitForFunction(()=>document.querySelector('#ui.visible'),null,{timeout:5000})
      assert.ok(await page.evaluate(()=>performance.now()-projection.end>=2100))
    }
    console.log('start, warm, handoff (ms)',[first,ready,end].map(Math.round))
    if(pace||trace){
      // Skip the held preparation frame and final handoff. Separate
      // scheduling gaps from the time spent drawing and waiting for GPU.
      const live=frames.filter(([,,t])=>t>modern&&t<length)
      const gaps=at=>live.slice(1).map((f,i)=>at(f)-at(live[i]))
      const summary=a=>{
        const data=a.filter(Number.isFinite).sort((x,y)=>x-y)
        return [.5,.95,.99,1].map(q=>data[Math.floor(q*(data.length-1))]?.toFixed(1))
      }
      console.log('Live frames',live.length,'p50 p95 p99 max (ms)',{
        submitted:summary(gaps(f=>f[0]-f[6])),completed:summary(gaps(f=>f[0])),
        gpu:summary(live.map(f=>f[4])),cpu:summary(live.map(f=>f[5]))
      })
    }
    for(const [a,b] of [[114,135],[135,139],[139,145],[145,150]]){
      const part=frames.filter(([,,t])=>t>=a&&t<b)
      const gaps=part.slice(1).map(([t],i)=>t-part[i][0]).sort((a,b)=>a-b)
      console.log('scene',a,part.length,'exposures, gaps (ms) p50 p95 max',
        [.5,.95,1].map(p=>Math.round(gaps[Math.floor(p*(gaps.length-1))])))
    }
  }
  const metrics=await page.evaluate(()=>({load:longway.loadingMs,station:longway.drive.state.s,mode:longway.director.mode,sound:longway.sound.enabled}))
  console.log(metrics)
  await page.keyboard.press('Space')
  await check(()=>longway.settled)
  await check(()=>document.querySelector('#ui.visible')!==null)
  const before=await page.evaluate(()=>longway.drive.state.s)
  await page.click('#settings')
  await page.click('#replay')
  await check(()=>window.roadIntro?.ready)
  if(stress){
    // An intro can be the first gesture to unlock a previously muted
    // drive. Muting again must not leave the return path without audio.
    await page.keyboard.press('m')
    await check(()=>longway.sound.enabled)
    await page.keyboard.press('m')
    await check(()=>!longway.sound.enabled)
    await page.evaluate(()=>roadIntro.seek(136.72))
    await shot('second-phone')
    assert.ok(await page.evaluate(()=>roadIntro.metrics().phoneBytes>0))
    await page.setViewportSize({width:+H,height:+W})
    await page.evaluate(()=>roadIntro.seek(136.84))
    await shot('rotated-phone')
    assert.equal(await page.evaluate(()=>roadIntro.metrics().phoneBytes),0)
    await page.evaluate(()=>roadIntro.seek(139.5))
    await shot('rotated-release')
    await page.setViewportSize({width:+W,height:+H})
  }
  await page.keyboard.press('Escape')
  await check(()=>window.longway?.started&&longway.settled)
  assert.equal(before,await page.evaluate(()=>longway.drive.state.s))
  if(stress){
    // The optional storage shader may be unavailable while the live
    // game and its regular phone lens still work.
    await page.evaluate(()=>{
      const create=GPUDevice.prototype.createComputePipelineAsync
      GPUDevice.prototype.createComputePipelineAsync=function(descriptor){
        if(descriptor.label==='Endless Road / phone'){
          window.rejectedCamera=true
          return Promise.reject(new Error('Simulated cache compilation failure'))
        }
        return create.call(this,descriptor)
      }
    })
    await page.keyboard.press('i')
    await check(()=>window.roadIntro?.ready)
    await page.evaluate(()=>roadIntro.seek(136.72))
    assert.equal(await page.evaluate(()=>window.rejectedCamera),true)
    assert.equal(await page.evaluate(()=>roadIntro.metrics().phoneBytes),0)
    await shot('live-fallback')
    await page.evaluate(()=>{
      const {rt}=longway,stream=rt.stream
      rt.stream=async()=>{
        rt.stream=stream
        window.rejectedRestore=true
        throw Error('Simulated interrupted restore')
      }
    })
    await page.keyboard.press('Escape')
    await check(()=>window.longway?.started&&longway.settled)
    assert.equal(await page.evaluate(()=>window.rejectedRestore),true)
    assert.equal(before,await page.evaluate(()=>longway.drive.state.s))
    await page.keyboard.press('m')
    await page.keyboard.press('Space')
    await check(()=>longway.sound.enabled&&!longway.paused&&longway.drive.state.speed>0)
    await page.waitForFunction(s=>longway.drive.state.s>s+1,before)
    console.log('Repeated pullback, resize, shader failure, restore retry and audio resume passed')
  }
  assert.deepEqual(errors.map(s=>s.slice(0,140)),[])
  console.log('Passed intro, handoff, replay, skip and return')
}finally{await browser.close()}
