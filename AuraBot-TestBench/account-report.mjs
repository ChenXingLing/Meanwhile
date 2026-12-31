import fs from 'node:fs'
import {formatCny} from './live-pricing.mjs'
import {requestGuide} from './guide.mjs'
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function renderAccount(out,report,plan=report.rows){
 const {mode,chain}=report

 const byIndex=new Map(report.rows.map((r,i)=>[r.index??i,r]))
 const html=report.plan.map((p,i)=>{
  const r=byIndex.get(i),state=report.scenes?.[p.key.split(':')[0]]
  return '<article id="'+escape(p.key)+'-'+p.iteration+'-'+i+'">'+(p.variant?'<b>'+escape(p.variant)+' · '+escape(p.ask)+'</b>':'')+(state?escape(state.status):'')+requestGuide(p.key,r?.input??plan[i]?.input??{messages:[]},chain)+'<b>'+escape(p.key)+' · 第 '+p.iteration+' 次</b>　'+p.tokens+' 输入 · 谷/峰预留 '+formatCny(p.offPeak.reserve)+' / '+formatCny(p.peak.reserve)+
   (r?'<p>'+escape(r.reasons.join('，')||r.note||'符合剧本')+' · '+r.period+' · '+(r.cost==null?'无计费数据':formatCny(r.cost))+'</p><pre>'+escape(JSON.stringify(r.message,null,2))+'</pre>':'')+
   '<details><summary>提示词与工具</summary><pre>'+escape(JSON.stringify(r?.input??plan[i]?.input??'未执行',null,2))+'</pre></details></article>'
 }).join('')
 fs.writeFileSync(out+'/index.html','<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>body{max-width:1000px;margin:auto;background:#f3f6fa;font:16px/1.6 system-ui}article{background:white;border-radius:12px;padding:18px;margin:15px}h3{margin:0 0 8px;color:#214879}article div{margin:5px 0 10px;color:#43546b}pre{white-space:pre-wrap;overflow-wrap:anywhere}summary{cursor:pointer;color:#3265ac}</style><h2>Meanwhile · '+mode+(chain?'聊天联调':'独立回放')+'</h2><p>'+ (chain?'聊天接入隔离宿主，准备活动沿用剧本。':'每条单独回放，前序消息、工具结果和跨日经历来自录制剧本。场景背景描述原验收流程，单条回复不能证明落盘、去重或隔离成功。')+'</p>'+report.rows.length+'/'+plan.length+' · 已知费用 '+formatCny(report.spent)+' · '+escape(report.status??'')+html)
}
