let worker
export function runQwen(lines,progress){
  return new Promise((resolve,reject)=>{
    worker ||= new Worker('/qwen-worker.mjs',{type:'module'})
    const fail=message=>{worker.terminate();worker=null;reject(new Error(message))}
    worker.onerror=e=>fail(e.message||'Worker unavailable')
    worker.onmessage=({data})=>{
      if(data.error)fail(data.error)
      else if(data.results)resolve(data.results)
      else progress(data.message)
    }
    worker.postMessage(lines)
  })
}
