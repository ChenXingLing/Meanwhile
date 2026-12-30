// Documentation only. Import defaults without starting the module or reading user data.
import {readFileSync, writeFileSync, statSync} from 'node:fs'
import {resolve, dirname, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import plugin from '../modules/meanwhile/index.mjs'
import {joyEffects} from '../modules/meanwhile/lib/native.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const core = resolve(root,'modules/meanwhile')
const read = path => readFileSync(path,'utf8').replaceAll('\r\n','\n')
const {nodes, views, links, activities} = JSON.parse(read(resolve(root,'docs/mechanisms.json')))
const check = process.argv.includes('--check')
const assert = (ok,msg) => {if (!ok) throw Error(msg)}
const index = rows => {
  const result = new Map()
  for (const row of rows) {
    assert(/^[a-z][a-z0-9_]*$/.test(row.id) && !result.has(row.id),'Invalid or duplicate ID '+row.id)
    result.set(row.id,row)
  }
  return result
}
const byId = index(nodes), topics = index(views)
const colors = {
  '自主生活':['#e0f2fe','#0284c7'], '阅读与创作':['#fef3c7','#b45309'],
  '记忆与关系':['#fce7f3','#be185d'], '交流与分享':['#dcfce7','#15803d'],
  '管理与宿主':['#ede9fe','#7c3aed']
}
const safe = s => typeof s==='string' && s.trim() && !/[\r\n"<>|&`\\]/.test(s)
for (const n of nodes) {
  assert(safe(n.name)&&safe(n.summary)&&Object.hasOwn(colors,n.group),'Invalid node '+n.id)
  const path=resolve(core,n.source)
  assert(/^[\w./-]+$/.test(n.source)&&path.startsWith(core+sep)&&statSync(path).isFile(),'Bad source '+n.source)
}
const pairs = new Set(), connected = new Set()
for (const [a,b,label,ids] of links) {
  const key=a+' -> '+b
  assert(byId.has(a)&&byId.has(b)&&a!==b&&!pairs.has(key)&&safe(label),'Invalid or duplicate link '+key)
  assert(Array.isArray(ids)&&ids.length&&ids.every(k=>topics.has(k))&&new Set(ids).size===ids.length,'Bad views for '+key)
  pairs.add(key)
  connected.add(a).add(b)
}
for(const n of nodes) assert(connected.has(n.id),'Unlinked '+n.id)
const name = id=>byId.get(id).name
function diagram(view) {
  const edges=links.filter(e=>e[3].includes(view.id))
  assert(edges.length&&['TD','LR'].includes(view.direction)&&safe(view.title)&&safe(view.note),'Bad view '+view.id)
  const ids=new Set(edges.flatMap(([a,b])=>[a,b]))
  const out=['```mermaid','flowchart '+view.direction]
  for (const id of ids) {
    const [fill,stroke]=colors[byId.get(id).group]
    out.push('    n_'+id+'["'+name(id)+'"]','    style n_'+id+' fill:'+fill+',stroke:'+stroke+',color:#172033')
  }
  for (const [a,b,label] of edges) out.push('    n_'+a+(a==='patch'?' -.->':' -->')+'|'+label+'| n_'+b)
  return [...out,'```'].join('\n')
}
const guide='Mechanisms.md'
const tag='<!-- generated from docs/mechanisms.json by scripts/docs.mjs -->'
const sections=[tag,'# 此间 · 机制联动图',
  '箭头表示前一项如何影响后一项。每条路径都受开关、场景和运行状态限制，不代表每次都会触发。',
  views.map(v=>'['+v.title+'](#'+v.id+')').concat('[功能索引](#list)','[乐子数值](#effects)','[全部联动](#links)').join(' · ')]
for(const v of views) sections.push('<a id="'+v.id+'"></a>\n\n## '+v.title,v.note,diagram(v))
sections.push('<a id="list"></a>\n\n## 功能索引','选择功能名可以查看对应源码入口。')
for(const group of Object.keys(colors)){
  const rows=nodes.filter(n=>n.group===group)
  if(rows.length) sections.push('### '+group,['| 功能 | 如何运作 |','|---|---|',...rows.map(n=>'| ['+n.name+']('+n.source+') | '+n.summary+' |')].join('\n'))
}
const effects=joyEffects(plugin.defaults)
assert(JSON.stringify(Object.keys(effects).sort())===JSON.stringify(Object.keys(activities).sort()),'Update activity names in docs/mechanisms.json')
assert(Object.values(activities).every(safe),'Invalid activity name')
const signed=n=>n>0?'+'+n:String(n)
sections.push('<a id="effects"></a>\n\n## 乐子默认数值',
  '完成活动时才结算。心情受冷却和每日限额影响，精力需启用生理系统。可在「概览 → 乐子清单 → 高级设置」调整。以下为新配置的默认值。',
  ['| 活动 | 心情 | 精力 |','|---|---:|---:|',...Object.entries(effects).map(([id,[m,e]])=>'| '+activities[id]+' | '+signed(m)+' | '+signed(e)+' |')].join('\n'))
sections.push('<a id="links"></a>\n\n## 全部联动',
  ['| 来源 | 影响 | 去向 | 对应图 |','|---|---|---|---|',...links.map(([a,b,text,ids])=>'| '+name(a)+' | '+text+' | '+name(b)+' | '+ids.map(id=>'['+topics.get(id).title+'](#'+id+')').join('、')+' |')].join('\n'),
  '[返回使用说明](README.md)')
const path=resolve(core,guide)
const output=sections.join('\n\n')+'\n'
if(!statSync(path,{throwIfNoEntry:false})||read(path)!==output){
  if(check) throw Error('Stale '+path+' - run node scripts/docs.mjs')
  writeFileSync(path,output)
}
console.log('Docs OK:',nodes.length,'nodes,',links.length,'links,',views.length,'views')
