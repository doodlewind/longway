import {defineConfig} from 'vite'
import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'

// Isolate the local, entirely self-hosted game for the dedicated high-
// resolution simulation clock. Static hosts can also use timer mode.
const headers={
  'Cross-Origin-Opener-Policy':'same-origin',
  'Cross-Origin-Embedder-Policy':'require-corp'
}
// Vite fingerprints its bundles, but copies public/ unchanged. Version
// each master separately so changing a song never expires the terrain.
function file(path){
  const data=readFileSync('public/'+path)
  return {bytes:data.length,version:createHash('sha256').update(data).digest('hex').slice(0,16)}
}
export default defineConfig(({command})=>{
  const media={}
  for(const folder of ['terrain','models','textures','sound']){
    for(const name of readdirSync('public/'+folder)){
      if(!name.startsWith('.'))media[folder+'/'+name]=file(folder+'/'+name)
    }
  }
  const cover=file('cover.webp')
  return {
    server:{headers},
    preview:{headers},
    define:{__LONGWAY_MEDIA__:JSON.stringify(media)},
    plugins:[{
      name:'version-cover',
      transformIndexHtml(html){
        return command==='build'?html.replace('/cover.webp','/cover.webp?v='+cover.version):html
      }
    }],
    build:{chunkSizeWarningLimit:1150}
  }
})
