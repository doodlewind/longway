import test from 'node:test'
import assert from 'node:assert/strict'
import * as graphics from '../src/graphics.js'

const device={name:'working device'}
function adapter(overrides={}){
  return {
    features:new Set(['core-features-and-limits','texture-compression-bc','timestamp-query','shader-f16']),
    limits:{maxSampledTexturesPerShaderStage:48,maxTextureDimension2D:16384,maxBufferSize:4294967296},
    async requestDevice(){return device},
    ...overrides
  }
}

test('Only a missing WebGPU API produces the unsupported browser message',async()=>{
  await assert.rejects(graphics.requestGraphicsDevice(undefined),graphics.WebGPUUnavailable)
  await assert.rejects(graphics.requestGraphicsDevice({requestAdapter:async()=>null}),error=>{
    assert.ok(!(error instanceof graphics.WebGPUUnavailable))
    assert.match(error.message,/adapter/i)
    return true
  })
})

test('A rejected high-performance adapter and empty low-power result reach the browser default',async()=>{
  const requests=[]
  const gpu={async requestAdapter(options){
    requests.push(options)
    if(requests.length===1)throw Error('Adapter reset')
    if(requests.length===2)return null
    return adapter()
  }}
  assert.equal(await graphics.requestGraphicsDevice(gpu),device)
  assert.deepEqual(requests,[{powerPreference:'high-performance'},{powerPreference:'low-power'},undefined])
})

test('The selected adapter supplies its own device, bounded limits and supported optional features',async()=>{
  let descriptor,calls=0
  const gpu={async requestAdapter(){
    calls++
    return adapter({async requestDevice(options){descriptor=options;return device}})
  }}
  assert.equal(await graphics.requestGraphicsDevice(gpu),device)
  assert.equal(calls,1)
  assert.deepEqual(descriptor.requiredLimits,{maxSampledTexturesPerShaderStage:21,maxTextureDimension2D:12288})
  assert.deepEqual(descriptor.requiredFeatures.sort(),['core-features-and-limits','texture-compression-bc','timestamp-query'])
})

test('A weaker second adapter never inherits the first GPU’s features or limits',async()=>{
  const requests=[]
  let descriptor
  const gpu={async requestAdapter(options){
    requests.push(options?.powerPreference)
    if(requests.length===1)return adapter({async requestDevice(){throw Error('Driver reset')}})
    return adapter({limits:{maxSampledTexturesPerShaderStage:24,maxTextureDimension2D:8192},
      features:new Set(),async requestDevice(options){descriptor=options;return device}})
  }}
  assert.equal(await graphics.requestGraphicsDevice(gpu),device)
  assert.deepEqual(requests,['high-performance','low-power'])
  assert.deepEqual(descriptor.requiredFeatures,[])
  assert.deepEqual(descriptor.requiredLimits,{maxSampledTexturesPerShaderStage:21})
})

test('A rejected optional device descriptor gets a fresh adapter and a lean retry',async()=>{
  const attempts=[]
  const gpu={async requestAdapter(options){
    if(options?.powerPreference!=='high-performance')return null
    let used=false
    return adapter({async requestDevice(descriptor){
      assert.ok(!used)
      used=true
      attempts.push(descriptor)
      if(attempts.length===1)throw Error('Optional features rejected')
      return device
    }})
  }}
  assert.equal(await graphics.requestGraphicsDevice(gpu),device)
  assert.equal(attempts.length,2)
  assert.deepEqual(attempts[1].requiredFeatures,['core-features-and-limits'])
  assert.deepEqual(attempts[1].requiredLimits,{maxSampledTexturesPerShaderStage:21})
})

test('Failures retain the device error when later adapters are unavailable',async()=>{
  const gpu={async requestAdapter(options){
    return options?.powerPreference==='high-performance'?
      adapter({async requestDevice(){throw Error('D3D device removed')}}):null
  }}
  await assert.rejects(graphics.requestGraphicsDevice(gpu),/D3D device removed/)
})

test('Recovery keeps compression but skips query readbacks and the large pavement atlas',async()=>{
  let descriptor
  await graphics.requestGraphicsDevice({requestAdapter:async()=>adapter({
    async requestDevice(options){descriptor=options;return device}
  })},true)
  assert.deepEqual(descriptor.requiredFeatures.sort(),['core-features-and-limits','texture-compression-bc'])
  assert.deepEqual(descriptor.requiredLimits,{maxSampledTexturesPerShaderStage:21})
})

test('An insufficient texture limit is explained before requesting an impossible device',async()=>{
  let calls=0
  const gpu={requestAdapter:async()=>adapter({limits:{maxSampledTexturesPerShaderStage:16},
    async requestDevice(){calls++;return device}})}
  await assert.rejects(graphics.requestGraphicsDevice(gpu),/21.*16/)
  assert.equal(calls,0)
})

test('A Low preflight loss retries once, even without storage, without moving the player',()=>{
  const href='https://example.org/?quality=low&view=2&s=712#road'
  const retry=graphics.lowRetryURL(href)
  assert.equal(retry.searchParams.get('view'),'2')
  assert.equal(retry.searchParams.get('s'),'712')
  assert.equal(retry.searchParams.get('quality'),'low')
  assert.equal(retry.hash,'#road')
  assert.equal(graphics.lowRetryURL(retry),null)
  assert.equal(graphics.lowRetryURL('https://example.org/').searchParams.has('s'),false)
  assert.equal(graphics.lowRetryURL(retry,819.7).searchParams.get('s'),'820')
})

test('Loss at init reports the original cause once, even before Three installs its backend device',async()=>{
  const lost=Promise.withResolvers(),reported=[]
  const renderer={backend:{device:null}}
  graphics.watchGraphics(renderer,info=>reported.push(info.message),{lost:lost.promise})
  lost.resolve({message:'GPU reset during camera setup'})
  await lost.promise
  renderer.onDeviceLost({message:'second signal'})
  assert.deepEqual(reported,['GPU reset during camera setup'])
  assert.equal(renderer._isDeviceLost,true)
})
