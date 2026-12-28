import {lakes} from './basin.js'
import {LENGTH,TILE} from './route.js'

// Plan from the same list for prefetch and for actual installation.
// The coast crosses station zero. Choose by basin centre, not car lap.
export function neighborhood(s,brief=false){
  const jobs=[]
  for(const [water,[from,to]] of lakes.entries()){
    const middle=(from+to)*.5
    const lap=Math.round((s-middle)/LENGTH)
    if(Math.abs(s-middle-lap*LENGTH)-(to-from)*.5>3850)continue
    jobs.push({water,lap,key:'water'+water+'/'+lap})
  }
  const id=Math.floor(s/TILE)
  for(let i=id-(brief?1:4);i<=id+(brief?1:11);i++)jobs.push(i)
  return jobs
}

// Keep one pending request per tile or basin. Worker start and decode
// failures can precede the first request. Remember them for new callers
// too so the loading screen never waits on an abandoned promise.
export function requests(worker,install){
  const pending=new Map()
  let failure
  function stop(message){
    if(failure)return
    failure=new Error(message||'The terrain worker failed.')
    worker.terminate()
    for(const job of pending.values())job.reject(failure)
    pending.clear()
  }
  worker.onerror=e=>stop(e.message)
  worker.onmessageerror=()=>stop('Could not read the terrain data.')
  function finish(key,job,data){
    pending.delete(key)
    try{
      install(data)
      job.resolve()
    }catch(err){job.reject(err)}
  }
  worker.onmessage=({data})=>{
    const key=data.key??data.id,job=pending.get(key)
    if(!job)return
    if(job.wanted)finish(key,job,data)
    else job.result=data
  }
  function enqueue(data,wanted){
    if(failure)return Promise.reject(failure)
    const key=data.key??data
    let job=pending.get(key)
    if(!job){
      job=Promise.withResolvers()
      job.wanted=wanted
      pending.set(key,job)
      try{worker.postMessage(data)}
      catch(err){stop(err.message)}
    }else if(wanted&&!job.wanted){
      job.wanted=true
      if(job.result)finish(key,job,job.result)
    }
    return job.promise
  }
  const request=data=>enqueue(data,true)
  request.stop=stop
  // Only the transferable arrays are prefetched. Installing future
  // meshes here would evict them on the next warmup jump. stop() keeps
  // early failures for the first call that needs the result.
  request.prefetch=data=>{enqueue(data,false).catch(()=>{})}
  return request
}
