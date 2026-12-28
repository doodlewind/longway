import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Sound,playlist} from '../src/audio.js'

function radio(){
  const sound=new Sound()
  const param={setTargetAtTime(){},cancelAndHoldAtTime(){},linearRampToValueAtTime(){}}
  sound.ctx={
    currentTime:0,
    createBufferSource:()=>({connect(){},start(){},stop(){}}),
    createGain:()=>({connect(){},gain:param})
  }
  sound.enabled=true
  const decoded=[]
  sound.decode=async name=>{decoded.push(name);return {duration:120}}
  sound.env={drive(){}}
  sound.speaker=sound.bus={frequency:param}
  return {sound,decoded,tick(time){sound.ctx.currentTime=time;sound.update({},{})}}
}

test('Audio retains one decoded song until the next crossfade approaches',async()=>{
  const {sound,decoded,tick}=radio()
  await sound.play(4)
  tick(2);tick(98)
  assert.deepEqual(decoded,[playlist[4][0]])
  tick(103);tick(104)
  await sound.tracks.get(0)
  assert.deepEqual(decoded,[playlist[4][0],playlist[0][0]])
  tick(115)
  await Promise.resolve()
  assert.equal(sound.index,0)
  assert.equal(sound.tracks.size,1)
  assert.equal(decoded.length,2)
})
test('Muting or pausing the radio never preloads music and a manual skip still starts immediately',async()=>{
  const {sound,decoded,tick}=radio()
  await sound.play(0)
  sound.enabled=false;tick(105)
  sound.enabled=true;sound.stopped=true;tick(106)
  sound.stopped=false;sound.musicToggle();tick(109)
  assert.equal(decoded.length,1)
  sound.next(-1)
  await sound.tracks.get(4)
  assert.deepEqual(decoded,[playlist[0][0],playlist[4][0]])
  assert.equal(sound.tracks.size,1)
  assert.equal(sound.live.since,109)
})
