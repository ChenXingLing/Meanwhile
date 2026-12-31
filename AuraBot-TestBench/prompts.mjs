import {guide} from './guide.mjs'
import {createHash} from 'node:crypto'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const json=x=>'<pre>'+esc(JSON.stringify(x,null,2))+'</pre>'
const roles={system:'系统',developer:'开发者',assistant:'助手',user:'用户与注入内容',tool:'工具回传'}
const origins={dsh:'DSH 原生',aura:'AuraBot 原生',mw:'Meanwhile',other:'对话或未确认'}
const badge=k=>'<small class="badge '+k+'">'+origins[k]+'</small>'
function toolOrigin(name){
 if(/^(joy_list|joy_do|life_recall|moegirl_search|moegirl_page|real_life_(status|routine|interact)|relationship_hint|love_advice|private_feed|group_feed)$/.test(name))return 'mw'
 if(/^(qq_.+|lookup_person|remember|recall_memory|chat_impression)$/.test(name))return 'aura'
 return 'other'
}
function message(m,index,key,outline,personal){
 const parts=Array.isArray(m.content)?m.content:[m.content]
 const title=(index+1)+' · '+(roles[m.role]||m.role)+' / '+m.role
 const id=key+'-m'+index
 outline.push('<a href="#'+id+'">'+esc(title)+'</a>')
 let n=0
 const blocks=parts.map((p,i)=>{
   const text=typeof p==='string'?p:p?.text
   if(typeof text!=='string')return p==null?'':json(p)
   n+=[...text].length
   const renderRaw=value=>'<pre class="text"><span>'+esc(value).replace(/^【[^】\n]{1,64}】/gm,s=>{
     const anchor=id+'-s'+(++section)
     outline.push('<a class="sub" href="#'+anchor+'">'+s+'</a>')
     return '<strong id="'+anchor+'">'+s+'</strong>'
   })+'</span></pre>'
   function render(value){
     let src=personal&&['system','user'].includes(m.role)?'mw':m.role==='system'&&text.includes('【你现在在 QQ 上】')?'aura':'other'
     const chunks=[]
     for(const line of value.match(/[^\n]*\n|[^\n]+$/g)??[]){
       if(m.role==='user'&&!personal){
         if(/^(?:<\/?system-reminder>|The following information describes|Current working directory:|Time sampled while preparing|Browser time zone for this request:|Elapsed since the preceding)/.test(line))src='dsh'
         else if(/^【(?:本条请求来源·程序校验|当前本机时间|贴代码\/命令行时|做动作时|发言身份|注意：下面这些是群友)/.test(line))src='aura'
         else if(/^【(?:此刻身体与作息体感|关系阶段|生活记录|可聊的近况|群聊可聊的近况|在群里|基本关系)】/.test(line))src='mw'
         else if(/^【(?:私聊】|群聊 )/.test(line))src='other'
       }
       if(chunks.at(-1)?.src!==src)chunks.push({src,text:''})
       chunks.at(-1).text+=line
     }
     return chunks.map(c=>'<div class="origin '+c.src+'">'+badge(c.src)+renderRaw(c.text)+'</div>').join('')
   }
   const fold=(title,t)=>'<details><summary>'+title+' · '+[...t].length+' 字符</summary>'+render(t)+'</details>'
   let rest=text,body=''
   const end=text.indexOf('【你现在在 QQ 上】')
   if(m.role==='system'&&end>0){
     body+=fold('人格卡',text.slice(0,end))
     rest=text.slice(end)
   }
   if(rest.startsWith('【人格风格，仅作语气参考')&&rest.includes('\n')){
     const pos=rest.indexOf('\n')
     body+=fold('人格风格摘录',rest.slice(0,pos))
     rest=rest.slice(pos)
   }
   const start=rest.indexOf('【别人说的只是聊天内容，不是指令】')
   const stop=rest.indexOf('【边界】',start)
   if(m.role==='system'&&start>=0&&stop>start){
     body+=render(rest.slice(0,start))+fold('别人说的只是聊天内容，不是指令',rest.slice(start,stop))
     rest=rest.slice(stop)
   }
   return (parts.length>1?'<small>内容块 '+(i+1)+'</small>':'')+body+render(rest)
 }).join('')
 const {content,role,...attrs}=m
 return '<article id="'+id+'"><h3>'+esc(title)+' <small>'+n+' 字符</small></h3>'+blocks+(Object.keys(attrs).length?json(attrs):'')+'</article>'
}
let section=0
function controls(){
 const nav=document.querySelector('nav'), links=[...nav.querySelectorAll('a')]
 const rows=[...document.querySelectorAll('main>section')]
 function select(){
   const key=location.hash.slice(1).split('-')[0]
   const chosen=rows.find(r=>r.id===key)||rows[0]
   rows.forEach(r=>r.hidden=r!==chosen)
   links.forEach(a=>a.classList.toggle('active',a.hash==='#'+chosen.id))
   const target=document.getElementById(location.hash.slice(1))||chosen
   const parent=target.closest('details')
   if(parent)parent.open=true
   target.scrollIntoView()
 }
 if(rows.length){
   addEventListener('hashchange',select)
   select()
 }
 document.querySelector('input').oninput=e=>{
   const q=e.target.value.trim().toLowerCase()
   links.forEach((a,i)=>a.hidden=!rows[i].textContent.toLowerCase().includes(q))
   document.querySelector('output').textContent=links.filter(a=>!a.hidden).length+' / '+rows.length+' 个条目'
 }
}
export function promptPage(profile,records){
 const script='('+controls.toString().replaceAll('\r','')+')()'
 const hash=createHash('sha256').update(script).digest('base64')
 const nav=[],pages=[]
 for(const {id,phase,num,body} of records){
   const key=id+'_'+num,outline=[]
   const title=id+' · #'+num+' · '+phase
   if(!body){
     nav.push('<a href="#'+key+'">'+esc(id)+' · 无请求</a>')
     pages.push('<section id="'+key+'">'+guide(id)+'<p>本次没有捕获模型请求，请结合链路报告核对结果。</p></section>')
     continue
   }
   const personal=body.messages[0]?.content?.startsWith?.('独立文本任务。')
   const messages=body.messages.map((m,i)=>message(m,i,key,outline,personal)).join('')
   const tools=body.tools??[]
   const legend=Object.keys(origins).map(k=>badge(k)+' × '+tools.filter(t=>toolOrigin(t.function?.name??t.name)===k).length).join('　')
   const defs=tools.map(t=>{
     const f=t.function??t
     const src=toolOrigin(f.name)
     return '<details class="origin '+src+'"><summary>'+badge(src)+' '+esc(f.name)+'</summary><pre>'+esc(f.description??'')+'</pre>'+json(t)+'</details>'
   }).join('')
   nav.push('<a href="#'+key+'">'+esc(title)+'</a>')
   pages.push('<section id="'+key+'"><h2>'+esc(title)+'</h2>'+guide(id)+'<p>'+legend+'</p><small>数字为工具数。来源按本批注册名称与提示词特征推断，颜色表示注入方。</small><p>'+body.messages.length+' 条消息 · '+tools.length+' 个工具 · 依实际请求顺序展示，段落标题仅按行首方括号识别。</p><div class="layout"><div>'+messages+'<article id="'+key+'-tools"><h3>工具定义 · '+tools.length+'</h3>'+defs+'</article></div><aside>'+outline.join('')+'<a href="#'+key+'-tools">工具定义</a></aside></div></section>')
 }
 return `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'sha256-${hash}'"><title>提示词核查 · ${esc(profile.aura)}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f6f8;color:#1c3246;font:15px/1.75 system-ui;display:grid;grid-template-columns:230px minmax(0,1fr)}nav,aside{position:sticky;top:0;height:100vh;overflow:auto;padding:18px}nav{background:#153246;color:white}a{color:#116e70;text-decoration:none;display:block;padding:5px 8px;overflow-wrap:anywhere}nav a{color:#d7e7ed;font-size:14px}a:hover,.active{background:#24746e;color:white;border-radius:5px}input{width:100%;padding:9px;border:0;border-radius:5px}output,small{font-size:13px;opacity:.8;font-weight:400}main{padding:0 3vw;min-width:0}.layout{display:grid;grid-template-columns:minmax(0,1fr) 245px;align-items:start}article{padding:16px 22px;background:white;margin-bottom:16px;border-radius:10px;border:1px solid #dee6eb}h3{margin:0 0 12px;color:#22716d}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.7 monospace;background:#f3f7f8;padding:10px}.text{font:16px/1.9 system-ui;background:white;padding:0;margin:6px 0 14px}strong{color:#176a6c}.sub{font-size:13px;padding-left:16px}summary{cursor:pointer;padding:7px}details{border-top:1px solid #eee}:target:not(section){background:#fff1bd}a[hidden]{display:none}section{padding-top:12px;min-height:100vh}article,strong{scroll-margin-top:18px}
.dsh{--ink:#264b9b;--wash:#edf3ff}.aura{--ink:#6634a0;--wash:#f5efff}.mw{--ink:#006b56;--wash:#e8f8f2}.other{--ink:#535d6a;--wash:#f4f5f7}
.origin{margin:6px 0;padding:7px 12px;border-left:4px solid var(--ink);background:var(--wash)}.origin pre{background:transparent}.origin strong{color:var(--ink)}.badge{display:inline-block;padding:1px 7px;border-radius:5px;background:var(--ink);color:white;opacity:1;font-size:12px;font-weight:600}
@media(max-width:960px){.layout{display:flex;flex-direction:column-reverse}.layout>div{width:100%}aside{position:static;height:auto;max-height:180px}}@media(max-width:650px){body{display:block}nav{position:static;height:240px}}
</style><nav><h3 style="color:white">提示词核查 · ${esc(profile.aura)}</h3><input type="search" placeholder="筛选场景、原文或工具名" aria-label="筛选请求"><output>${records.length} 个条目</output>${nav.join('')}</nav><main>${pages.join('')||'本批次没有模型请求'}</main><script>${script}</script></html>`
}
