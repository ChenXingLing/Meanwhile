// Cross-case checks over a finished full batch. No runtime or network access.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const dir=process.argv[2]
if(!dir)throw Error('node audit.mjs reports/batch-xxxxxx')
const load=p=>fs.readFileSync(join(dir,p),'utf8')
const cases=JSON.parse(fs.readFileSync(new URL('./cases.json',import.meta.url)))
const {results,sha256,profile}=JSON.parse(load('results.json'))
if(results.some(r=>r.id==='chain'))Object.assign(cases,JSON.parse(fs.readFileSync(new URL('./stories.json',import.meta.url))))
if(profile.patches){
  assert.ok(profile.patches.restored)
  cases.policy=true
  if(profile.patches.files.some(file=>file.startsWith('patches/02-')))cases.tone=true
}
assert.deepEqual(results.map(r=>r.id).sort(),Object.keys(cases).sort())
const rows={}
let total=0
for(const {id,pass} of results){
  assert.ok(pass,id+' failed')
  const events=load(id+'/trace.jsonl').trim().split('\n').map(JSON.parse)
  if(id==='chain'){
    let role,seen=0
    const turns=[]
    for(const {kind,obj} of events){
      if(kind==='turn'){role=obj.role;turns.push(role)}
      if(kind==='panel'&&obj.path==='/journal/read'&&JSON.stringify(obj.value).includes('PRIVATE_DIARY_A_001'))seen++
      if((kind==='action'&&obj.action.startsWith('send_'))||(kind==='request'&&['group','friend'].includes(role))){
        assert.doesNotMatch(JSON.stringify(obj),/PRIVATE_DIARY_A_001/,'private marker escaped')
      }
    }
    assert.deepEqual(turns,cases.chain.turns)
    assert.ok(seen>=2)
  }
  const requests=events.filter(e=>e.kind==='request').map(e=>e.obj)
  total+=requests.length
  for(const req of requests){
    const names=(req.tools??[]).map(t=>t.function.name)
    assert.equal(new Set(names).size,names.length,id+' duplicate tools')
    const text=JSON.stringify(req.messages)
    if(/写一篇第一人称私人日记|私下整理心情|【写小说，不是聊天】/.test(text)&&!names.length)
      assert.doesNotMatch(text,/qq_send_message|qq_api_call|【你现在在 QQ 上】/)
  }
  const body=requests.find(b=>b.tools?.length)
  if(!body)continue
  const names=body.tools.map(t=>t.function.name).sort()
  assert.equal(new Set(names).size,names.length,id+' duplicate tools')
  rows[id]={names,text:JSON.stringify(body.messages)}
}
assert.deepEqual(rows.off.names,rows.disabled.names)
assert.deepEqual(rows.owner.names,rows.minimal.names)
if(profile.patches){
  assert.ok(rows.owner.names.includes('joy_list'))
  assert.deepEqual(rows.policy.names,rows.owner.names.filter(n=>n!=='joy_list'))
}
const extra=rows.owner.names.filter(n=>!rows.disabled.names.includes(n))
assert.ok(extra.includes('life_recall'))
for(const id of ['off','disabled','friend','group','privacy']){
  assert.doesNotMatch(rows[id].text,/【生活记录】|【基本关系】|【关系阶段】/)
}
assert.match(rows.friend.text,/【可聊的近况】/)
for(const id of ['group','privacy'])assert.match(rows[id].text,/【群聊可聊的近况】/)
const report={sha256,cases:results.length,requests:total,extra,counts:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.names.length]))}
fs.writeFileSync(join(dir,'audit.json'),JSON.stringify(report,null,2))
console.log(report)
