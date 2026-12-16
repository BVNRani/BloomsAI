import {readFileSync as read} from 'node:fs'
import {engine,encoder} from './public/infer.mjs'
const json=name=>JSON.parse(read('public/'+name+'.json'))
const file=name=>new Uint8Array(read('public/'+name))
const bytes=process.argv[2]?encoder(read(process.argv[2]),file('graph.bin')):read('encoder.onnx')
const predict=await engine(bytes,{tokens:json('tokenizer'),head:json('head'),examples:json('examples'),refs:new Float32Array(file('reference.bin').buffer)},file('ort-wasm-simd-threaded.wasm'))
for(const line of read('sample.txt','utf8').trim().split('\n'))console.log(line,await predict(line.slice(3)))
