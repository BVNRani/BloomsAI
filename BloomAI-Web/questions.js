import model from './browser.json'

// Same binary word features and linear scores as train.py.
export function local(q) {
  const words=q.toLowerCase().match(/[a-z]+/g)||[]
  const active=new Set([...words,'start_'+words[0]])
  const scores=model.weights.map((row,i)=>{
    const features=model.vocab.map((word,j)=>[word,active.has(word)?row[j]:0])
    const score=features.reduce((s,[,v])=>s+v,model.bias[i])
    const cues=features.filter(([,v])=>v>0.15).sort((a,b)=>b[1]-a[1])
      .map(([w])=>w.replace('start_',''))
    return {score,level:i+1,cues:[...new Set(cues)].slice(0,3)}
  }).sort((a,b)=>b.score-a.score)
  return {...scores[0],review:scores[0].score-scores[1].score<1}
}

export async function extract(file){
  const data=await file.arrayBuffer()
  if(/\.docx$/i.test(file.name)){
    const mammoth=await import('mammoth/mammoth.browser.js')
    return (await mammoth.default.extractRawText({arrayBuffer:data})).value
  }
  if(!/\.pdf$/i.test(file.name)) return new TextDecoder().decode(data)
  const pdf=await import('pdfjs-dist')
  pdf.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([(await import('pdfjs-dist/build/pdf.worker.min.mjs?raw')).default],{type:'text/javascript'}))
  const doc=await pdf.getDocument({data}).promise
  let text=''
  for(let i=1;i<=doc.numPages;i++){
    const page=await doc.getPage(i)
    const content=await page.getTextContent()
    for(const item of content.items) if(item.str) text+=item.str+(item.hasEOL?'\n':' ')
    text+='\n'
  }
  return text
}
