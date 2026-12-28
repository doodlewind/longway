import {phosphor} from './phosphor.js'
import {raster} from './raster.js'
import {rasterHeight} from './inks.js'
import {chapter,eras} from './timeline.js'

export function projector(plot,solid){
  const ctx=plot.getContext('2d',{alpha:false,desynchronized:true})
  let width,height,draw,glass,current,geometry
  function resize(w,h){
    width=w;height=h;current=geometry=null
  }
  function prepare(t){
    if(t>=26&&!glass&&solid){
      glass=import('./polygons.js').then(({polygons})=>polygons(solid)).then(scene=>{
        // Allocate and present the first wireframe behind the raster.
        // A newly mounted WebGL surface can otherwise flash a blank
        // backing store before the first draw reaches the compositor.
        if(t<eras[3].at){
          scene.resize(width,height,3)
          scene.draw(3,eras[3].at,0)
          geometry=3
        }
        return scene
      })
    }
    return glass
  }
  async function render(t,seconds,rehearse=false){
    const index=chapter(t),change=current!==index
    const motion=seconds*16.2
    if(index>=3&&solid){
      const scene=await prepare(t)
      if(rehearse&&index>=5)await scene.packing
      if(geometry!==index){
        scene.resize(width,height,index)
        geometry=index
      }
      scene.draw(index,t,motion)
    }else{
      if(change){
        const aspect=width/height
        const h=index<1?height:Math.round((index===1?1:2)*rasterHeight(aspect))
        plot.width=Math.round(h*aspect)
        plot.height=h
        draw=index<1?phosphor:raster(plot.width,h,index===1)
      }
      draw(ctx,t,motion)
    }
    current=index
    return index>=3&&solid?solid:plot
  }
  return {render,resize,prepare,dispose(){glass?.then(scene=>scene.dispose(),()=>{})}}
}
