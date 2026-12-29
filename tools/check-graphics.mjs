// Exercise the built app with real Chrome devices, including the player's
// loss at 67% and a temporarily unavailable adapter after a restart.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {watchGPU} from './browser-checks.mjs'

const {URL_BASE='http://127.0.0.1:4192/'}=process.env
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[],media=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/\/(models|terrain|textures)\//.test(r.url()))media.push(r.url())})
  await watchGPU(page)
  await page.addInitScript(()=>{
    localStorage.setItem('longway.prefs',JSON.stringify({muted:true}))
    const params=new URLSearchParams(location.search)
    const mode=params.get('fault')
    if(mode==='missing')return Object.defineProperty(navigator,'gpu',{value:undefined})
    const adapter=GPU.prototype.requestAdapter,create=GPUAdapter.prototype.requestDevice
    window.attempts=[]
    GPU.prototype.requestAdapter=function(options){
      attempts.push(options?.powerPreference||'default')
      if(mode==='empty'||sessionStorage.unavailable)return Promise.resolve(null)
      if(params.has('gpuRetry')&&options?.powerPreference==='high-performance')return Promise.resolve(null)
      return adapter.call(this,options)
    }
    GPUAdapter.prototype.requestDevice=async function(options){
      if(mode==='denied')throw Error('Driver rejected this device')
      const device=await create.call(this,options)
      if(mode==='loss'&&!params.has('gpuRetry')){
        const meter=document.querySelector('#percent')
        const observer=new MutationObserver(()=>{
          if(parseInt(meter.textContent)<67)return
          observer.disconnect()
          sessionStorage.lostAt=meter.textContent
          device.destroy()
        })
        observer.observe(meter,{childList:true})
      }
      // requestDevice can resolve with an already-lost device. Wait for
      // destruction so this case does not race the first network request.
      if(mode==='repeat'){
        device.destroy()
        await device.lost
      }
      return device
    }
  })
  const open=mode=>page.goto(new URL('?intro=0&quality=low&s=712&fault='+mode,URL_BASE).href,{waitUntil:'domcontentloaded'})
  async function failure(title,detail){
    await page.locator('#retry').waitFor()
    assert.equal(await page.locator('#journal h2').textContent(),title)
    assert.match(await page.locator('#problem').textContent(),detail)
    assert.deepEqual(errors,[])
  }
  for(const [mode,title,detail] of [
    ['missing','WebGPU needed',/WebGPU/],
    ['empty','Graphics unavailable',/adapter/i],
    ['denied','Graphics unavailable',/Driver rejected this device/],
    ['repeat','Graphics interrupted',/Low quality/]
  ]){
    await open(mode)
    await failure(title,detail)
    assert.deepEqual(media,[])
    console.log(mode,title)
  }
  await open('loss')
  await page.waitForURL('**/*gpuRetry=1*',{timeout:180000})
  await page.waitForFunction(()=>window.endlessRoad?.started||document.querySelector('#problem').textContent,null,{timeout:180000})
  assert.deepEqual(errors,[])
  assert.equal(await page.locator('#problem').textContent(),'')
  assert.equal(await page.evaluate(()=>sessionStorage.lostAt),'67%')
  assert.deepEqual(await page.evaluate(()=>attempts),['high-performance','low-power'])
  assert.ok(media.some(path=>path.includes('/terrain/mobile/')))
  assert.ok(!new URL(page.url()).searchParams.has('gpuRetry'))
  await page.waitForFunction(()=>endlessRoad.drive.state.s>720)
  assert.equal(await page.evaluate(()=>endlessRoad.quality),'low')
  console.log('Lost at 67% on Low, started driving on a fresh low-power device.')
  await page.evaluate(()=>{
    sessionStorage.unavailable='1'
    endlessRoad.rt.world.renderer.backend.device.destroy()
  })
  await page.locator('#recover button').click()
  await failure('Graphics unavailable',/adapter/i)
  assert.deepEqual(await page.evaluate(()=>attempts),['high-performance','low-power','default'])
  assert.ok(Number(new URL(page.url()).searchParams.get('s'))>=720)
  await page.evaluate(()=>delete sessionStorage.unavailable)
  await page.locator('#retry').click()
  await page.waitForFunction(()=>window.endlessRoad?.started,null,{timeout:180000})
  assert.deepEqual(errors,[])
  console.log('Mid-drive loss, unavailable adapter and manual retry passed. No console or page errors.')
}finally{
  await browser.close()
}
