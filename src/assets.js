import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {surfaceMaps} from './press.js'
const root=import.meta.env?.BASE_URL||'/'
export async function assets(progress=()=>{},film=true){
  const loader=new T.TextureLoader(),gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  // Decode the local WebP maps while the terrain worker is running.
  // The large aerial survey stays on demand so its full-resolution
  // images never have to coexist in the bitmap cache.
  const bitmap=new T.ImageBitmapLoader().setOptions({premultiplyAlpha:'none'})
  const image=async url=>{
    const pixels=await bitmap.loadAsync(url)
    const t=new T.Texture(pixels)
    t.needsUpdate=true
    return t
  }
  const a={},jobs=[]
  const put=(name,p)=>jobs.push(p.then(value=>{a[name]=value;progress(Object.keys(a).length/jobs.length)}))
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
  for(const file of ['massif','needles'])put(file,fetch(root+'terrain/'+file+'.bin').then(r=>r.arrayBuffer()).then(b=>new Uint16Array(b)))
  put('sight',fetch(root+'terrain/sight.bin').then(r=>
    new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
  await Promise.all(jobs)
  return a
}
