import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {surfaceMaps} from './press.js'
import {media,mediaSize,compactPath} from './media.js'
import {mobile} from './picture.js'

export async function assets(progress,film=true,signal){
  const loader=new T.TextureLoader(),gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  // Keep the aerial survey as on-demand images so its full-resolution
  // pixels never have to coexist in the bitmap cache.
  async function texture(blob,bitmap){
    if(bitmap){
      const t=new T.Texture(await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))
      t.needsUpdate=true
      return t
    }
    const src=URL.createObjectURL(blob)
    try{return await loader.loadAsync(src)}
    finally{URL.revokeObjectURL(src)}
  }
  const a={},jobs=[]
  let loaded=0,total=0,decoded=0,cached=0
  const report=()=>progress?.({loaded,total,decoded,count:jobs.length,cached})
  function put(name,path,decode){
    if(mobile&&!film)path=compactPath(path)
    const size=mediaSize(path)
    total+=size
    jobs.push(async()=>{
      let previous=0,fromCache=0
      a[name]=await media(path,decode,(value,hit)=>{
        const bytes=Math.min(size,value)
        loaded+=bytes-previous
        cached-=fromCache
        fromCache=hit?bytes:0
        cached+=fromCache
        previous=bytes
        report()
      })
      decoded++
      report()
    })
  }
  for(const name of ['targa','coat','portrait','honey','claret','gravel','basalt','granite']){
    put(name,'models/'+name+'.glb',async blob=>(await gltf.parseAsync(await blob.arrayBuffer(),'')).scene)
  }
  for(const name of ['chip','chip-n','seal','foam','powder','powder-n','scree','scree-n','talus','beds','splits','asphalt','asphalt-n','grass','meadow','pasture','rock','rock-n','ground','shale','shale-n','hide','flora','sprays','scrub','contact','slopes','ice','horizon','clouds','cirrus','karst','gorge','deposition','channels','firn','bars','soundings']){
    const relief=['slopes','ice','horizon','karst','gorge','deposition','channels','firn','bars','soundings'].includes(name)
    const path=(relief?'terrain/':'textures/')+name+(relief&&name!=='horizon'&&name!=='soundings'?'.jpg':'.webp')
    put(name,path,async blob=>{
      const t=await texture(blob,!relief&&surfaceMaps.includes(name))
      t.wrapS=t.wrapT=T.RepeatWrapping
      // The negative bias and travelling sample grid already resolve the
      // broad faces. Keep grazing-angle filtering on the road and alpha
      // tested silhouettes where the loss of coverage changes the shape.
      const paving=name.startsWith('asphalt')||name.startsWith('chip')||name==='seal'
      const crowns=['flora','scrub','sprays'].includes(name)
      t.anisotropy=paving?12:crowns?4:film?(relief?2:4):1
      t.flipY=!relief&&name!=='contact'
      if(name==='contact')t.wrapS=t.wrapT=T.ClampToEdgeWrapping
      t.name=name
      // Immutable surface samples are never re-uploaded on a preset
      // change. WebKit without BC compression otherwise retains both
      // the decoded bitmap and the GPU texture for the whole drive.
      if(mobile&&!film&&t.image.close)t.onUpdate=map=>{
        const {width,height}=map.image
        map.image.close()
        map.image={width,height}
        map.source.dataReady=false
        map.onUpdate=null
      }
      return t
    })
  }
  for(const name of ['massif','needles'])put(name,'terrain/'+name+'.bin',async blob=>new Uint16Array(await blob.arrayBuffer()))
  put('sight','terrain/sight.bin',blob=>new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  report()
  // Leave bandwidth for a requested song or photograph. With the whole
  // survey in flight, a tap can otherwise wait behind dozens of images.
  let next=0
  async function load(){
    while(next<jobs.length){
      signal?.throwIfAborted()
      await jobs[next++]()
    }
  }
  try{await Promise.all(Array.from({length:3},load))}
  catch(error){
    next=jobs.length
    throw error
  }
  return a
}
