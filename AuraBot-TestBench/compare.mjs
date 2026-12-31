import fs from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {isDeepStrictEqual as equal} from 'node:util'
import assert from 'node:assert/strict'

const [before,after]=process.argv.slice(2)
if(!before||!after)throw Error('node compare.mjs <old batch> <new batch>')
function load(dir){
  execFileSync(process.execPath,[join(import.meta.dirname,'audit.mjs'),dir])
  const {profile,sha256,results}=JSON.parse(fs.readFileSync(join(dir,'results.json')))
  const cases={}
  for(const r of results){
    const requests=fs.readFileSync(join(dir,r.id,'trace.jsonl'),'utf8').trim().split('\n')
      .map(JSON.parse).filter(e=>e.kind==='request').map(({obj})=>{
        const tools=Object.fromEntries((obj.tools??[]).map(({function:f})=>[f.name,f.parameters]))
        assert.equal(Object.keys(tools).length,obj.tools?.length??0)
        return tools
      })
    cases[r.id]={requests,checks:r.checks,sends:r.sends,main:r.main,personal:r.personal}
  }
  return {profile,sha256,cases}
}
if(process.argv[4]==='--visual'){(await import('./report.mjs')).sideBySide(before,after);process.exit(0)}
const a=load(before),b=load(after)
assert.equal(a.sha256,b.sha256)
assert.deepEqual(a.profile.patches,b.profile.patches)
assert.equal(a.profile.aura,'1.3.4')
assert.equal(b.profile.aura,'1.3.5')
const {sideBySide}=await import('./report.mjs')
sideBySide(before,after)
const differences={}
for(const [id,left] of Object.entries(a.cases)){
  const right=b.cases[id]
  if(!equal(left,right)){
    const delta={}
    for(const key of ['checks','sends','main','personal'])if(!equal(left[key],right[key]))delta[key]=[left[key],right[key]]
    for(let i=0;i<Math.max(left.requests.length,right.requests.length);i++){
      const l=left.requests[i],r=right.requests[i]
      if(!equal(l,r))delta['request'+(i+1)]=!l||!r?'请求数量不同':{
        removed:Object.keys(l).filter(k=>!(k in r)),added:Object.keys(r).filter(k=>!(k in l)),
        schema:Object.keys(l).filter(k=>k in r&&!equal(l[k],r[k]))
      }
    }
    differences[id]=delta
  }
}
const report={before:a.profile,after:b.profile,sha256:a.sha256,cases:Object.keys(a.cases).length,differences}
fs.writeFileSync(join(after,'comparison.json'),JSON.stringify(report,null,2))
console.log(report)
if(Object.keys(differences).length)process.exitCode=1
