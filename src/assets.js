import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {pressSurfaces,surfaceMaps} from './press.js'
const root=import.meta.env?.BASE_URL||'/'
export async function assets({progress,film,rendererReady,manager,onSurvey}){
  const {signal}=manager.abortController
  const loader=new T.TextureLoader(manager),gltf=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  // Decode the local WebP maps while the terrain worker is running.
  // The large aerial survey stays on demand so its full-resolution
  // images never have to coexist in the bitmap cache.
  const bitmap=new T.ImageBitmapLoader(manager).setOptions({premultiplyAlpha:'none'})
  const image=async url=>{
    const pixels=await bitmap.loadAsync(url)
    const t=new T.Texture(pixels)
    t.needsUpdate=true
    return t
  }
  const a={},jobs=new Map()
  let done=0
  const step=(count=1)=>{
    if(signal.aborted)return
    done+=count
    progress(done/(jobs.size+(rendererReady?surfaceMaps.length:0)))
  }
  const put=(name,p)=>jobs.set(name,p.then(value=>{
    if(signal.aborted){
      value.image?.close?.()
      signal.throwIfAborted()
    }
    if(name==='massif')onSurvey(value)
    a[name]=value
    step()
    return value
  },error=>{throw new Error('Could not load '+name+'.',{cause:error})}))
  for(let name of ['targa','coat','portrait','honey','claret','gravel','basalt','granite']){
    put(name,gltf.loadAsync(root+'models/'+name+'.glb').then(x=>x.scene))
  }
  for(let name of ['chip','chip-n','seal','foam','powder','powder-n','scree','scree-n','talus','beds','splits','asphalt','asphalt-n','grass','meadow','pasture','rock','rock-n','ground','shale','shale-n','hide','flora','sprays','scrub','contact','slopes','ice','horizon','clouds','cirrus','karst','gorge','deposition','channels','firn','bars','soundings']){
    const relief=['slopes','ice','horizon','karst','gorge','deposition','channels','firn','bars','soundings'].includes(name)
    const url=root+(relief?'terrain/':'textures/')+name+(relief&&name!=='horizon'&&name!=='soundings'?'.jpg':'.webp')
    const request=!relief&&surfaceMaps.includes(name)?image(url):loader.loadAsync(url)
    put(name,request.then(t=>{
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
      return t
    }))
  }
  async function terrain(file){
    const response=await fetch(root+'terrain/'+file+'.bin',{signal})
    if(!response.ok)throw new Error('Terrain request failed with HTTP '+response.status)
    return response
  }
  for(const file of ['massif','needles'])put(file,terrain(file).then(r=>r.arrayBuffer()).then(b=>new Uint16Array(b)))
  put('sight',terrain('sight').then(r=>
    new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
  // Each texture can be uploaded as soon as its own request completes.
  // Keep the source promises immutable. A late loader must never replace
  // a finished GPU texture with its already disposed source.
  const packing=rendererReady?.then(renderer=>pressSurfaces(renderer,jobs,step,signal))
  const [compressed]=await Promise.all([packing,...jobs.values()])
  return Object.assign(a,compressed)
}
