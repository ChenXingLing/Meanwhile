import {guide} from './guide.mjs'
import {promptPage} from './prompts.mjs'
import fs from 'node:fs'
import {join,basename} from 'node:path'
import {events} from './tape.mjs'
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const pretty=x=>'<pre>'+esc(JSON.stringify(x,null,2))+'</pre>'
const estimate=x=>Math.ceil(Buffer.byteLength(JSON.stringify(x))/3)
const total=m=>m.messages+m.tools
function page(title){
 return `<!doctype html><html lang="zh"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(title)}</title>
<style>body{max-width:1300px;margin:3vw auto;padding:0 2%;font:15px/1.65 system-ui;color:#183347;background:#f6f8fb}summary{cursor:pointer;font-weight:600}details,article{padding:10px 16px;margin:6px 0;background:white;border-left:3px solid #388984}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;background:#f4f7fa;padding:1em;max-height:60vh;overflow:auto}small{color:#526678}section{display:grid;grid-template-columns:1fr 1fr;gap:1em}section>*{min-width:0}b{color:#aa431e}a{color:#176f75}nav{display:flex;flex-wrap:wrap;gap:12px} @media(max-width:720px){section{display:block}}</style><h1>${esc(title)}</h1>`
}
function requests(dir,id){
 return events(dir,id).filter(e=>e.kind==='request').map(e=>e.obj)
}
function measure(body){
 const messages=estimate(body.messages),tools=body.tools?.length?estimate(body.tools):0
 const roles={}
 for(const m of body.messages)roles[m.role]=(roles[m.role]||0)+estimate(m)
 return {messages,tools,roles,definitions:Object.fromEntries((body.tools??[]).map(t=>[t.function.name,estimate(t)]))}
}
function details(label,content){return '<details><summary>'+esc(label)+'</summary>'+content+'</details>'}
function view(body){
 if(!body)return '本侧没有对应请求'
 return body.messages.map(m=>details(m.role+' · ≈'+estimate(m),pretty(m))).join('')+details('工具定义 '+(body.tools?.length||0),pretty(body.tools??[]))
}
export function report(dir){
 const file=name=>join(dir,name)
 const {profile,results}=JSON.parse(fs.readFileSync(file('results.json')))
 const metrics={},records=[]
 const html=[page('Meanwhile · AuraBot '+profile.aura+' · '+(profile.replay?'离线回放':'模拟验收')), '<a href="prompts.html">查看完整提示词</a><p>输入按 JSON 字节粗估，模拟 usage 不计费。点击场景和事件展开证据。</p>']
 const lines=['','## 请求开销与链路','','[提示词核查](prompts.html) · [展开事件明细](trace.html) · JSON UTF-8 字节数除以 3 粗估输入 Token，不含输出，不可用于计费。重复项为同场景内再次出现的相同消息与工具定义，包含正常历史上下文。','','| 剧本 | 请求 | 消息 | 工具定义 | 重复项约 |','|---|---:|---:|---:|---:|']
 for(const {id,pass,intentOnly} of results){
   const path=file(id+'/trace.jsonl')
   if(!fs.existsSync(path))continue
   const m=metrics[id]={requests:0,messages:0,tools:0,repeated:0,steps:[]}
   const seen=new Set(),items=[]
   for(const line of fs.readFileSync(path,'utf8').split('\n').filter(Boolean)){
     let e
     try{e=JSON.parse(line)}catch(err){if(pass)throw err;continue}
     const {obj,kind,phase,time}=e
     let info=obj.action??obj.path??obj.role??''
     if(kind==='request'){
       const row=measure(obj)
       m.steps.push(row)
       m.requests++
       records.push({id,phase,num:m.requests,body:obj})
       items.push('<a href="prompts.html#'+id+'_'+m.requests+'">阅读请求 #'+m.requests+' 的提示词</a>')
       m.messages+=row.messages
       m.tools+=row.tools
       for(const x of [...obj.messages,...(obj.tools??[])]){
         const key=JSON.stringify(x)
         if(seen.has(key))m.repeated+=estimate(x)
         seen.add(key)
       }
       info='#'+m.requests+' · 消息 ≈'+row.messages+' · 工具 ≈'+row.tools
       if(obj.messages.at(-1)?.role==='tool')info+=' · 工具回传'
     }
     const label=[new Date(time).toISOString().slice(11,23)+' UTC',phase,kind,info].join(' · ')
     items.push(details(label,(kind==='request'?pretty(m.steps.at(-1)):'')+pretty(obj)))
   }
   if(!m.requests)records.push({id,num:0,phase:'main'})
   items.unshift(guide(id))
   html.push(details(id+' · '+(intentOnly?'仅核验意图':pass?'通过':'失败')+' · '+m.requests+' 次请求 · 输入 ≈'+total(m),items.join('')))
   lines.push('| '+[id,m.requests,m.messages,m.tools,m.repeated].join(' | ')+' |')
 }
 if(metrics.owner?.steps.length&&metrics.disabled?.steps.length){
   const delta=total(metrics.owner)-total(metrics.disabled)
   lines.push('','主人私聊首个请求增量约 '+(total(metrics.owner.steps[0])-total(metrics.disabled.steps[0]))+'，含工具回传的整段请求增量约 '+delta+'。')
 }
 if(metrics.week?.requests===21)lines.push('','按七天剧本相同活动密度外推，30 天约 90 次请求，输入约 '+Math.round(total(metrics.week)*30/7)+' Token。仅涵盖每天一次选择、胡思乱想、日记，不含聊天或其他后台任务。')
 fs.writeFileSync(file('prompts.html'),promptPage(profile,records))
 fs.writeFileSync(file('trace.html'),html.join('\n'))
 fs.writeFileSync(file('metrics.json'),JSON.stringify(metrics,null,2))
 const base=fs.readFileSync(file('report.md'),'utf8').split('\n## 请求开销与链路')[0].trimEnd()
 fs.writeFileSync(file('report.md'),base+'\n'+lines.join('\n')+'\n')
}
export function sideBySide(before,after){
 const load=d=>JSON.parse(fs.readFileSync(join(d,'results.json')))
 const a=load(before),b=load(after)
 const html=[page('请求对比 · '+a.profile.aura+' → '+b.profile.aura),'<p>左 '+esc(basename(before))+'　右 '+esc(basename(after))+'。同一剧本按请求序号对齐，时间与随机标识保留原样。差值为输入粗估。</p>']
 const ids=r=>r.results.map(x=>x.id)
 const delta={}
 for(const id of new Set([...ids(a),...ids(b)])){
   const left=ids(a).includes(id)?requests(before,id):[],right=ids(b).includes(id)?requests(after,id):[]
   const steps=[]
   let diff=0
   for(let i=0;i<Math.max(left.length,right.length);i++){
     const x=left[i],y=right[i]
     const size=o=>o?total(measure(o)):0
     const names=o=>o?.tools?.map(t=>t.function.name)??[]
     const add=names(y).filter(n=>!names(x).includes(n)),remove=names(x).filter(n=>!names(y).includes(n))
     diff+=size(y)-size(x)
     steps.push('<article>请求 '+(i+1)+' · '+size(x)+' → '+size(y)+'　<b>'+esc([...add.map(n=>'+'+n),...remove.map(n=>'-'+n)].join(' '))+'</b><section><div>'+view(x)+'</div><div>'+view(y)+'</div></section></article>')
   }
   delta[id]={before:left.length,after:right.length,inputDelta:diff}
   html.push(details(id+' · '+left.length+' → '+right.length+' 次 · Δ '+diff,steps.join('')))
 }
 fs.writeFileSync(join(after,'delta.json'),JSON.stringify(delta,null,2))
 fs.writeFileSync(join(after,'diff.html'),html.join('\n'))
}
