// Test a keyboard launch and a running quality change on a cabin cut.
// Unlike a paused still, this can skip an entire reflection cycle.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const {W=1920,URL_BASE='http://localhost:4178/'}=process.env
const width=Number(W),height=Math.round(width*9/16)
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.routeWebSocket(/./,()=>{})
  page.setDefaultTimeout(130000)
  // Hold just one mandatory asset while testing focus on a fast reload.
  const gate=Promise.withResolvers()
  await page.route(/\/models\/targa\.glb(?:\?|$)/,async request=>{
    await gate.promise
    await request.continue()
  })
  await page.goto(URL_BASE+'?s=6110&view=2&quality=high',{waitUntil:'domcontentloaded'})
  await page.locator('#ui').waitFor({state:'attached'})
  await page.keyboard.press('Tab')
  const early=await page.evaluate(()=>document.activeElement.closest('#ui')!==null)
  gate.resolve()
  await page.evaluate(()=>window.ready)
  await page.waitForFunction(()=>!document.querySelector('#loader'))
  await page.keyboard.press('Tab')
  const active=await page.evaluate(()=>document.activeElement.closest('#ui')!==null)
  const changes=await page.evaluate(async ()=>{
    const {rt}=longway,{world}=rt
    const logs=[]
    const draw=rt.render,reflect=world.reflect
    try{
      for(const quality of ['low','medium','high']){
        const trace=[],frame=Promise.withResolvers()
        const edge=world.cube.width
        world.reflect=(face=-1)=>{
          trace.push(face)
          return reflect(face)
        }
        rt.render=(...args)=>{
          rt.render=draw
          const result=draw(...args)
          world.reflect=reflect
          logs.push({quality,edge,next:world.cube.width,cut:args[3],cockpit:!!args[1].cockpit,faces:trace})
          result.then(frame.resolve,frame.reject)
          return result
        }
        longway.preset(quality)
        await frame.promise
      }
      return logs
    }finally{
      rt.render=draw
      world.reflect=reflect
    }
  })
  console.log({early,active,changes,errors})
  assert.equal(early,false)
  assert.ok(active)
  assert.deepEqual(changes.map(c=>c.next),[256,384,512])
  for(const change of changes){
    assert.ok(change.cut&&change.cockpit)
    assert.ok(change.faces.includes(-1),'First '+change.quality+' exposure lacks a full reflection')
  }
  assert.equal(errors.length,0,errors[0])
}finally{await browser.close()}
