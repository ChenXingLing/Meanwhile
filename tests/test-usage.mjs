import {strict as assert} from 'node:assert'
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runtime} from './lib/runtime.mjs'
import {usage} from './lib/usage.mjs'
const host={enabled:true,model:{provider:'deepseek-account',model:'mock'}}
const settings={enabled:true,rice:{}}
const body={ready:()=>true,status:()=>'asleep'}
const gate=runtime({config:()=>host,rice:{source:()=>'api-key',empty:()=>true,economy:()=>false}},()=>settings,()=>body)
assert(gate.automatic('睡梦'))
host.dryRun=true
assert(!gate.automatic('睡梦')&&!gate.automatic('自主生活'))
settings.trialLife=true
assert.equal(!!gate.automatic('自主生活'),process.env.MEANWHILE_TEST_EXTRAS==='1')
host.debug=true
assert(!gate.automatic('自主生活'))
host.debug=false
host.dryRun=false
settings.rice.binding='linked'
assert(!gate.automatic('关系评估'))
host.model.visionModel={provider:'other',model:'vision'}
assert(!gate.modelBlocked(true))
settings.rice.binding='auto'
host.model.provider='deepseek-official'
assert(gate.modelBlocked())
const base=mkdtempSync(join(tmpdir(),'life-usage-'))
try{
  const dir=join(base,'modules-data','meanwhile')
  mkdirSync(dir,{recursive:true})
  let close,report
  const m=usage({dataDir:()=>dir,core:{http:{body:r=>r}},onDispose:f=>close=f,route:(p,f)=>report=f})
  const date=new Date(Date.now()+28800000).toISOString().slice(0,10)
  writeFileSync(join(base,'usage.json'),JSON.stringify({days:{[date]:[
    {module:'meanwhile',in:11,out:6,cached:1},
    {chat:'system:ext-meanwhile:art',in:3,out:1},
    {chat:'group:1',module:'meanwhile',in:999},
    {chat:'system:ext-meanwhile:art',module:'对话整理',in:999},
    {chat:'system:ext-meanwhile-other',in:999}
  ]}}))
  await m.measure('选择','测试文本',async()=>'好')
  await m.manual(()=>m.measure('日记','私人素材',async()=>'结果'))
  const v=await report({method:'POST',source:'手动'})
  assert.deepEqual(v.total,{records:2,in:14,out:7,cached:1,written:0})
  assert.equal(v.items.length,1)
  assert.equal(v.items[0].task,'日记')
  close()
  assert(!readFileSync(join(dir,'usage-v8.json'),'utf8').includes('私人素材'))
  console.log('PASS v8 billing scope, manual counter, privacy and job gates')
}finally{rmSync(base,{recursive:true,force:true})}
