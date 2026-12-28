import {animator} from './animation.js'
let reel
self.onmessage=({data})=>{
  if(data.plot)reel=animator(data,msg=>postMessage(msg))
  else reel.sync(data)
}
