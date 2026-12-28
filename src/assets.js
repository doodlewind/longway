import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {pressSurfaces,surfaceMaps} from './press.js'
import {media,mediaSize,compactPath} from './media.js'
import {mobile} from './picture.js'

export async function assets({progress,film,rendererReady,manager,onSurvey}){
  const {signal}=manager.abortController
  const loader=new T.TextureLoader(manager),gltf=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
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
  const a={},jobs=new Map(),queue=[]
  let loaded=0,total=0,decoded=0,cached=0
  const report=()=>progress?.({loaded,total,decoded,count:jobs.size+(rendererReady?surfaceMaps.length:0),cached})
  function put(name,path,decode){
    if(mobile&&!film)path=compactPath(path)
    const size=mediaSize(path)
    total+=size
    const job=Promise.withResolvers()
    jobs.set(name,job.promise)
    queue.push(async()=>{
      let previous=0,fromCache=0
      const value=await media(path,decode,(value,hit)=>{
        const bytes=Math.min(size,value)
        loaded+=bytes-previous
        cached-=fromCache
        fromCache=hit?bytes:0
        cached+=fromCache
        previous=bytes
        report()
      },signal)
      if(signal.aborted){
        value.image?.close?.()
        signal.throwIfAborted()
      }
      if(name==='massif')onSurvey(value)
      a[name]=value
      job.resolve(value)
      decoded++
      report()
    })
  }
  // Stream the landscape into the worker while the GPU is packing maps.
  put('massif','terrain/massif.bin',async blob=>new Uint16Array(await blob.arrayBuffer()))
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
  put('needles','terrain/needles.bin',async blob=>new Uint16Array(await blob.arrayBuffer()))
  put('sight','terrain/sight.bin',blob=>new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  report()
  // Keep the sources immutable until their corresponding GPU uploads.
  // Mobile devices need a tighter in-flight limit for decompression.
  let next=0
  async function load(){
    while(next<queue.length){
      signal.throwIfAborted()
      await queue[next++]()
    }
  }
  const step=(count=1)=>{decoded+=count;report()}
  const packing=rendererReady?.then(renderer=>pressSurfaces(renderer,jobs,step,signal))
  const readers=Array.from({length:mobile&&!film?4:12},load)
  try{
    const [compressed]=await Promise.all([packing,...readers])
    return Object.assign(a,compressed)
  }catch(error){
    next=queue.length
    throw error
  }
}
