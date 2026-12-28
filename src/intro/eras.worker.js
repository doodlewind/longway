import {animator} from './animation.js'
let reel
self.onmessage=({data})=>{
  if(data.plot)reel=animator(data,msg=>postMessage(msg))
  else if(data.beats)data.beats.onmessage=reel.beat
  else reel.sync(data)
}
