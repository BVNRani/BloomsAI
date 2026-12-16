import {engine,encoder} from './infer.mjs'
const model='https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/resolve/22942cb7d7ba4cc81bb4673549ca4d4614469b5e/onnx/model_q4.onnx'
const size=786156820
const progress=message=>postMessage({message})
async function get(path){
  const response=await fetch(path)
  if(!response.ok)throw Error('Download failed ('+response.status+')')
  return response
}
async function setup(){
  let cache,response
  try{cache=await caches.open('bloom-qwen-v1');response=await cache.match(model)}catch{}
  const cached=!!response
  progress(cached?'Loading saved weights…':'Connecting to Hugging Face…')
  response ||= await get(model)
  const reader=response.body.getReader()
  const raw=new Uint8Array(size)
  let n=0,last=-1
  while(true){
    const {value,done}=await reader.read()
    if(done)break
    raw.set(value,n);n+=value.length
    const percent=Math.floor(n*100/size)
    if(percent!==last){progress((cached?'Reading':'Downloading')+' Qwen · '+percent+'%');last=percent}
  }
  progress('Verifying model…')
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('')
  if(n!==size||digest!=='09235a3b1c135cd04ef570e5053b5c079e028078a2cc5f76ba6a251e91bf3296'){
    await cache?.delete(model);throw Error('Incomplete model. Please retry.')
  }
  if(!cached&&cache){
    progress('Saving weights for next time…')
    try{await cache.put(model,new Response(new Blob([raw])))}catch{}
  }
  progress('Starting Qwen on this device…')
  const file=async name=>new Uint8Array(await (await get(name)).arrayBuffer())
  const json=async name=>(await get(name)).json()
  const [graph,tokens,head,examples,ref,wasm]=await Promise.all([file('graph.bin'),json('tokenizer.json'),json('head.json'),json('examples.json'),file('reference.bin'),file('ort-wasm-simd-threaded.wasm')])
  return engine(encoder(raw,graph),{tokens,head,examples,refs:new Float32Array(ref.buffer)},wasm)
}
let predict
self.onmessage=async({data})=>{
  try{
    predict ||= await setup()
    const results=[]
    for(const q of data){
      progress('Qwen · Question '+(results.length+1)+' of '+data.length)
      results.push(await predict(q))
    }
    postMessage({results})
  }catch(error){postMessage({error:error.message||'Could not load model'})}
}
