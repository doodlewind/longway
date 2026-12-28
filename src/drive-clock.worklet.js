// Run as a tap on the real-time mix. There is no audio output and no
// feedback into the mix. One small message per 1/120 s of source time,
// even when the device's sample rate isn't a multiple of 120.
class DriveClock extends AudioWorkletProcessor {
  next=currentFrame
  process(){
    if(currentFrame>=this.next){
      this.next+=sampleRate/120
      this.port.postMessage(0)
    }
    return true
  }
}
registerProcessor('longway-drive-clock',DriveClock)
