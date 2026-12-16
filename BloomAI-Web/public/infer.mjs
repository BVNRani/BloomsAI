import * as ort from './ort.wasm.bundle.min.mjs'
import {Tokenizer} from './tokenizers.min.mjs'
export async function engine(bytes,assets,wasm) {
  ort.env.wasm.numThreads=1
  ort.env.wasm.wasmBinary=wasm
  const tokenizer=new Tokenizer(assets.tokens,{})
  const session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'basic',enableCpuMemArena:false})
  const {weights,bias}=assets.head
  return async function predict(text) {
    const ids=tokenizer.encode(text).ids.slice(0,160)
    const n=ids.length
    if(!n)throw Error('Empty input')
    const tensor=a=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),[1,n])
    const inputs={input_ids:tensor(ids),attention_mask:tensor(ids.map(()=>1)),position_ids:tensor(ids.map((_,i)=>i))}
    for(const name of session.inputNames)if(name.startsWith('past'))inputs[name]=new ort.Tensor('float32',new Float32Array(0),[1,2,0,64])
    const output=await session.run(inputs)
    const hidden=output[session.outputNames[0]].data
    const v=new Float64Array(896)
    for(let i=0;i<hidden.length;i++)v[i%896]+=hidden[i]/n
    const norm=Math.hypot(...v)
    if(!Number.isFinite(norm)||!norm)throw Error('Invalid embedding')
    for(let i=0;i<896;i++)v[i]*=10/norm
    const scores=weights.map((row,k)=>({level:k+1,score:row.reduce((s,w,j)=>s+w*v[j],bias[k])})).sort((a,b)=>b.score-a.score)
    const level=scores[0].level
    let best=-Infinity,example=''
    assets.examples.forEach((row,i)=>{
      if(+row.level!==level)return
      const similarity=v.reduce((s,w,j)=>s+w*assets.refs[i*896+j],0)
      if(similarity>best){best=similarity;example=row.question}
    })
    return {level,example,review:scores[0].score-scores[1].score<1}
  }
}
// Exact graph transformation from setup_model.py, for the pinned model only.
// Remove final vocabulary projection and expose 896 hidden values per token.
export function encoder(bytes,graph){
  bytes.set(graph.subarray(0,24))
  bytes.copyWithin(539929,540030,785925815)
  bytes.set(graph.subarray(24),785925714)
  return bytes.subarray(0,786153033)
}
