// Serve the production build locally. Hold every script and stylesheet
// to prove the white leader belongs to the first HTML response.
import {chromium} from 'playwright'
import sharp from 'sharp'
import assert from 'node:assert/strict'

const {URL_BASE='http://127.0.0.1:4192/'}=process.env
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  for(const [latency,kbps] of [[150,1600],[300,600],[450,400]]){
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
    const session=await page.context().newCDPSession(page)
    await session.send('Network.enable')
    await session.send('Network.setCacheDisabled',{cacheDisabled:true})
    await session.send('Network.emulateNetworkConditions',{
      offline:false,latency,downloadThroughput:kbps*125,uploadThroughput:100*125
    })
    const hold=Promise.withResolvers()
    try{
      await page.route(/\.(js|css)(\?|$)/,async route=>{
        await hold.promise
        await route.abort()
      })
      await page.goto(URL_BASE,{waitUntil:'commit'})
      await page.waitForFunction(()=>performance.getEntriesByName('first-paint').length,null,{timeout:6000})
      const paint=await page.evaluate(()=>performance.getEntriesByName('first-paint')[0].startTime)
      const pixels=await sharp(await page.screenshot()).greyscale().raw().toBuffer()
      const bright=pixels.reduce((n,y)=>n+(y>127),0)
      console.log({latency,kbps,paint:Math.round(paint),bright})
      assert.equal(pixels[422*390+195],255)
      assert.ok(bright>=70&&bright<=90,'Expected a single ten-pixel point of light')
      assert.ok(paint<1000,'First paint exceeded one second')
    }finally{
      hold.resolve()
      await page.close()
    }
  }
}finally{await browser.close()}
