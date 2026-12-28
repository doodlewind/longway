// This clock is optional. Only use the context the driver opened for
// sound. Suspension and resumption then follow the mix automatically.
export async function audioClock(context,master,pulse){
  if(!context.audioWorklet)return
  try{
    await context.audioWorklet.addModule(new URL('./drive-clock.worklet.js',import.meta.url))
    const node=new AudioWorkletNode(context,'longway-drive-clock',{
      numberOfInputs:1,numberOfOutputs:0,channelCount:1,channelCountMode:'explicit'
    })
    master.connect(node)
    node.port.onmessage=pulse
  }catch{
    // The worker, animation callbacks and frame timer remain available
    // when a browser or content policy disallows worklets.
  }
}
