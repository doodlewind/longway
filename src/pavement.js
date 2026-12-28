// A rolling 144 m book of sub-centimetre pavement wear. Each 12 m page is
// spent after the camera passes it. All six levels are made in the same
// command buffer, averaging coverage instead of re-evaluating thin cracks.
import * as T from 'three/webgpu'
import {mod} from './route.js'
import {blockPress} from './press.js'

const shader=`
@group(0) @binding(0) var canvas:texture_storage_2d<rgba8unorm,write>;
@group(0) @binding(1) var<uniform> page:vec4i;
@group(0) @binding(2) var source:texture_2d<f32>;
fn hash(p:vec2i)->f32{
  var n=u32(p.x)*239017u+u32(p.y)*376909u;
  n=(n^(n>>16))*0x7feb352du;n=(n^(n>>15))*0x846ca68bu;
  return f32(n^(n>>16))*2.3283064e-10;
}
fn noise(p:vec2f)->f32{
  let i=vec2i(floor(p));
  let f=fract(p); let u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2i(1,0)),u.x),mix(hash(i+vec2i(0,1)),hash(i+vec2i(1,1)),u.x),u.y);
}
@compute @workgroup_size(8,8)
fn pave(@builtin(global_invocation_id)id:vec3u){
  let q=page.x;
  let uv=(vec2f(id.xy)+.5)/vec2f(f32(page.z),f32(page.y));
  let p=vec2f((uv.x-.5)*8.,(uv.y+f32(q))*12.);
  let frit=noise(p*43.);
  let spots=noise(p*7.32);
  let faded=noise(p*vec2f(2.9,.79));
  let age=noise(p*vec2f(.5,.127));
  let worn=noise(p*vec2f(2.3,.235))*.34+age*.33+faded*.2+spots*.075+frit*.055;
  let centre=noise(p*vec2f(.14,.32))-.5;
  // Long sealed splits and short transverse fatigue seams.
  let a=noise(vec2f(1.7*sign(p.x),p.y*.161));
  let chips=.031*(frit-.5);
  let curve=abs(abs(p.x+.05*centre)-.14-3.28*a-.205*(spots-.5)*.3-.11*(faded-.5)+chips);
  let snake=(1.-smoothstep(.016,.049,curve))*smoothstep(.529,.6,age);
  let across=abs(fract(p.y*.083333+centre*.028+spots*.003+faded*.033)-.531)*12.;
  let stress=(1.-smoothstep(.011,.037,across))*smoothstep(.53,.692,noise(p*.55));
  let seams=(1.-smoothstep(.008,.026,abs(p.x-.036+centre*.07+chips)))*.51;
  let lane=sign(p.x);
  let cell=vec2i(i32(lane),i32(floor(p.y*.067)));
  let key=hash(cell);
  let rect=vec2f(p.x-lane*(.88+key*1.33),fract(p.y*.067)*14.92537-7.467);
  let box=abs(rect)-vec2f(.43+.54*key,1.29+3.19*hash(cell+4));
  let dist=max(box.x,box.y)+.094*(spots-.5)+.077*(faded-.5)+chips;
  let fill=smoothstep(.55,.564,hash(cell+102))*(1.-smoothstep(-.024,.009,dist));
  let repair=fill*(.19+.64*key);
  let edge=(1.-smoothstep(.011,.064,abs(dist)))*fill;
  let tar=max(seams,max(snake,stress))*(1.-fill)+.51*edge;
  textureStore(canvas,vec2i(id.xy),vec4f(worn,tar,repair,(frit+spots+age)*.333));
}
@compute @workgroup_size(8,8)
fn mip(@builtin(global_invocation_id)id:vec3u){
  let p=vec2i(id.xy);
  let s=p*2;
  let m=textureLoad(source,s,0)+textureLoad(source,s+vec2i(1,0),0)+textureLoad(source,s+vec2i(0,1),0)+textureLoad(source,s+vec2i(1,1),0);
  textureStore(canvas,p,m*.25);
}`

// GPU time between the start of baking and the last encoder block. Unlike
// queue completion latency this excludes the render work already enqueued.
function clock(device,perf){
  const gpu=device.features.has('timestamp-query')
  const querySet=gpu&&device.createQuerySet({type:'timestamp',count:2})
  const output=gpu&&device.createBuffer({size:16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
  const read=gpu&&device.createBuffer({size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
  let busy=false
  perf.timer=gpu?'gpu':'queue'
  const record=(ms,count)=>{
    perf.ms=ms/count
    perf.batch=ms
    if(count===1){
      perf.peak=Math.max(perf.peak,perf.ms)
      perf.samples++
    }
  }
  return function timer(count){
    if(busy)return
    const t=performance.now()
    busy=true
    return {
      start:gpu?{querySet,beginningOfPassWriteIndex:0}:undefined,
      stop:gpu?{querySet,endOfPassWriteIndex:1}:undefined,
      end(enc){
        if(!gpu)return
        enc.resolveQuerySet(querySet,0,2,output,0)
        enc.copyBufferToBuffer(output,0,read,0,16)
      },
      async collect(){
        try{
          if(gpu){
            await read.mapAsync(GPUMapMode.READ)
            const [a,b]=new BigUint64Array(read.getMappedRange())
            if(b>=a)record(Number(b-a)*1e-6,count)
            read.unmap()
          }else{
            await device.queue.onSubmittedWorkDone()
            record(performance.now()-t,count)
          }
        }finally{busy=false}
      }
    }
  }
}

// Recycling only one raw page keeps peak memory bounded even on a jump
// across chapters. A second set of textures is never in flight.
export function pavement(renderer,compress=true) {
  const {device}=renderer.backend
  const width=1024,height=device.limits.maxTextureDimension2D>=12288?1024:512
  const levels=6,rows=12
  const scratch=device.createTexture({label:'Road / baking surface',size:[width,height],mipLevelCount:levels,
    format:'rgba8unorm',usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC})
  const press=compress&&device.features.has('texture-compression-bc')?blockPress(renderer,scratch,levels,rows):null
  const pages=press?.pages??new T.StorageTexture(width,height*rows)
  let fallback
  if(!press){
    pages.name='Road / uncompressed'
    pages.wrapS=pages.wrapT=T.RepeatWrapping
    pages.generateMipmaps=true;pages.mipmapsAutoUpdate=false
    pages.mipmaps=Array.from({length:levels},(_,i)=>({width:width>>i,height:height*rows>>i}))
    pages.minFilter=T.LinearMipmapLinearFilter
    pages.anisotropy=8
    renderer.initTexture(pages)
    fallback=renderer.backend.get(pages).texture
  }
  const program=device.createShaderModule({code:shader,label:'Road / chipseal'})
  const pipeline=entryPoint=>device.createComputePipeline({layout:'auto',compute:{module:program,entryPoint}})
  const make=pipeline('pave'),mip=pipeline('mip')
  const params=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const views=Array.from({length:levels},(_,i)=>scratch.createView({baseMipLevel:i,mipLevelCount:1}))
  const groups=views.map((dst,i)=>device.createBindGroup({
    layout:(i?mip:make).getBindGroupLayout(0),
    entries:[{binding:0,resource:dst},i?{binding:2,resource:views[i-1]}:{binding:1,resource:{buffer:params}}]
  }))
  let newest=NaN
  const perf={ms:0,pages:0,samples:0,peak:0,format:press?'BC7/BC5/BC4':'RGBA8',
    bytes:press?.bytes??Math.ceil(4*width*height*rows*1.333008)}
  const timer=clock(device,perf)
  function update(s){
    const end=Math.floor(s/12)+6
    if(newest===end)return
    const count=Number.isFinite(newest)?Math.min(rows,Math.abs(end-newest)):rows
    const start=end<newest?end-rows+1:end-count+1
    const meter=timer(count)
    newest=end
    for(let q=start;q<start+count;q++){
      const row=mod(q,rows)
      const enc=device.createCommandEncoder({label:'Road / update'})
      device.queue.writeBuffer(params,0,new Int32Array([mod(q+12000,24000)-12000,height,width,0]))
      for(let i=0;i<levels;i++){
        const w=width>>i,h=height>>i
        const begin=q===start&&i===0,final=q===start+count-1&&i===levels-1
        const batch=enc.beginComputePass({label:'Road / build',timestampWrites:begin?meter?.start:final&&!press?meter?.stop:undefined})
        batch.setPipeline(i?mip:make);batch.setBindGroup(0,groups[i])
        batch.dispatchWorkgroups(w/8,h/8);batch.end()
        if(press)press.encode(enc,i,row,final?meter?.stop:undefined)
        else enc.copyTextureToTexture({texture:scratch,mipLevel:i},{texture:fallback,mipLevel:i,origin:[0,h*row,0]},[w,h])
        if(final)meter?.end(enc)
      }
      device.queue.submit([enc.finish()])
    }
    perf.pages+=count
    meter?.collect().catch(()=>{perf.timer='unavailable'})
  }
  return {pages,normal:press?.normal,roughness:press?.roughness,update,perf}
}
