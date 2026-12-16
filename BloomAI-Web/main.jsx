import {runQwen} from './qwen'
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {extract,local} from './questions'
import sample from './sample.txt?raw'
import './style.css'

const levels=['Remember','Understand','Apply','Analyse','Evaluate','Create']
const rubric=[
  'Recall a fact, definition or list from memory.',
  'Show meaning by explaining a concept or giving an example.',
  'Carry out a known method on the supplied inputs.',
  'Separate parts and examine relationships, patterns or causes.',
  'Make a judgement and defend it using evidence or criteria.',
  'Combine ideas to produce an original design or solution.'
]
function App(){
  const [text,setText]=useState(sample)
  const [title,setTitle]=useState('Faculty practice paper')
  const [mode,setMode]=useState('Qwen')
  const [status,progress]=useState('')
  const [rows,setRows]=useState([])
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const lines=text.split(/\n/).map(x=>x.replace(/^\s*(?:Q\s*)?\d+(?:[.):]\s*|\s+)/i,'').trim()).filter(Boolean)
  function reset(){setRows([]);setError('')}
  async function upload(file){
    if(!file)return
    reset();setBusy(true)
    try{
      const content=await extract(file)
      if(!content.trim())throw Error('No selectable text found. Paste the questions or use OCR first.')
      setText(content);setTitle(file.name)
    }catch(e){setText('');setError(e.message)}
    finally{setBusy(false);progress('')}
  }
  async function analyse(){
    reset();setBusy(true)
    try{
      let results
      if(mode==='Browser') results=lines.map(local)
      else results=await runQwen(lines,progress)
      setRows(results.map((r,i)=>({...r,original:r.level,q:lines[i]})))
    }catch(e){setError('Qwen could not finish. '+e.message+' Try again or select the lightweight classifier.')}
    finally{setBusy(false);progress('')}
  }
  function change(i,level){
    setRows(rows.map((r,j)=>i===j?{...r,level,checked:true}:r))
  }
  return <main>
    <header><strong><b>✳</b> BloomAI</strong><small>FACULTY WORKSPACE</small></header>
    <div className="intro"><small>REVISED BLOOM’S TAXONOMY</small>
    <h1>Question paper review</h1>
    <p>Identify the thinking each question asks of students.</p></div>
    <section className="editor">
      <div className="bar"><h2>01 &nbsp; Prepare questions</h2>
      <button disabled={busy} onClick={()=>{reset();setText(sample);setTitle('Faculty practice paper')}}>Load sample</button></div>
      <input aria-label="Paper title" value={title} onChange={e=>setTitle(e.target.value)}/>
      <label className="upload">↑ &nbsp; Open PDF, DOCX or TXT<input hidden disabled={busy} type="file" accept=".pdf,.docx,.txt" onChange={e=>{upload(e.target.files[0]);e.target.value=''}}/></label>
      <p>Keep one question per line. Remove headings and join wrapped lines before analysis.</p>
      <textarea disabled={busy} aria-label="Questions" value={text} onChange={e=>{reset();setText(e.target.value)}}/>
      <div className="bar"><select aria-label="Model" disabled={busy} value={mode} onChange={e=>{reset();setMode(e.target.value)}}>
      <option value="Qwen">Qwen 0.5B · on device</option><option value="Browser">Lightweight word classifier</option></select>
      <button className="primary" disabled={busy||!lines.length||lines.length>60} onClick={analyse}>{busy?'Processing…':'Analyse '+lines.length+' questions →'}</button></div>
      <p>{mode==='Qwen'?'First analysis downloads 786 MB from Hugging Face. Use a desktop browser. Each question uses up to 160 tokens.':'Quick mode uses word features only.'} Your questions stay on this device.</p>
      {status&&<strong role="status">{status}</strong>}
      {lines.length>60&&<p>Use up to 60 questions per batch.</p>}
      {error&&<p role="alert">{error}</p>}
    </section>
    {rows.length>0&&<section id="report">
      <small>{mode==='Browser'?'WORD CLASSIFIER':'QWEN 0.5B + TRAINED HEAD'} · FACULTY REVIEW</small>
      <div className="bar"><h2>{title}</h2><button className="primary" onClick={()=>window.print()}>Print / Save PDF</button></div>
      <div className="stats">{levels.map((l,i)=>{
        const count=rows.filter(r=>r.level===i+1).length
        return <div key={l}>L{i+1} · {l}<strong>{count}</strong><div className="track"><div style={{width:100*count/rows.length+'%'}}/></div></div>
      })}</div>
      <p>Check the suggested levels. The rationale is a rubric guide. “Close call” indicates a small gap between the top scores.</p>
      {rows.map((r,i)=><article key={i}>
        <div className="bar"><h3>{i+1}. {r.q}</h3>
        <select aria-label={'Level '+(i+1)} value={r.level} onChange={e=>change(i,+e.target.value)}>
        {levels.map((l,j)=><option key={l} value={j+1}>L{j+1} · {l}</option>)}</select></div>
        <p><strong>L{r.level} · {levels[r.level-1]}</strong> — {rubric[r.level-1]}</p>
        <div className="note">{r.checked?'Faculty selection · original L'+r.original:r.review?'Close call · check level':'Suggested'}
        {r.example?'  |  Similar L'+r.original+' training example — '+r.example:'  |  Original model cues — '+(r.cues.join(', ')||'no strong match')}</div>
      </article>)}
    </section>}
    <footer>BloomAI &nbsp; / &nbsp; Dr. BVN Rani · Vishnu Institute of Technology</footer>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>)
