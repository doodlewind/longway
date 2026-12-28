import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {audioClock} from '../src/audio-clock.js'

test('Audio device wakes stay within one quantum at common hardware rates',()=>{
  const worklet=readFileSync(new URL('../src/drive-clock.worklet.js',import.meta.url),'utf8')
  for(const sampleRate of [44100,48000,96000]){
    let Processor
    const sent=[]
    // The mix can already have been running when the module arrives.
    const start=173184
    const context={
      currentFrame:start,sampleRate,AudioWorkletProcessor:class{
        port={postMessage(){sent.push(context.currentFrame)}}
      },
      registerProcessor(name,f){
        assert.equal(name,'longway-drive-clock')
        Processor=f
      }
    }
    runInNewContext(worklet,context)
    const clock=new Processor()
    for(let sample=start;sample<start+20*sampleRate;sample+=128){
      context.currentFrame=sample
      assert.equal(clock.process(),true)
    }
    assert.equal(sent.length,20*120)
    sent.forEach((at,i)=>{
      const lag=at-start-i*sampleRate/120
      assert.ok(lag>=0&&lag<128)
    })
  }
})

test('Unsupported or blocked worklets never take down the normal drive',async()=>{
  const calls=[]
  const master={connect:()=>calls.push('connect')}
  const post=()=>calls.push('pulse')
  await audioClock({},master,post)
  const blocked={audioWorklet:{addModule(){calls.push('load');return Promise.reject(new Error('blocked'))}}}
  await audioClock(blocked,master,post)
  assert.deepEqual(calls,['load'])
})
