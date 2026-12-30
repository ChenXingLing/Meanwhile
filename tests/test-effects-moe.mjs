import assert from 'node:assert/strict'
import {nativeLinks,joyDefaults} from './lib/native.mjs'
import moe from './lib/knowledge/moegirl.mjs'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
const life={pool:Object.keys(joyDefaults).map(id=>({id,name:id})),history:[]}
let mood=0,energy=0
const cfg={enabled:true,native:{moodCap:6}}
const native=nativeLinks({route(){},config:()=>({ownerQQ:'1'}),core:{hub:{}},use:()=>({nudge:d=>mood+=d})},()=>cfg,life,()=>{},{enabled:()=>true,body:{adjustEnergy:d=>energy+=d}})
function event(joy,event='done'){
  const h={event,joy,at:Date.now()}
  native.event(h);life.history.push(h)
}
event('paint','queued');event('novel','failed')
assert.deepEqual([mood,energy],[0,0])
event('paint');event('paint')
assert.deepEqual([mood,energy],[3,-16])
cfg.joyEffects={rest:[-2,10]}
event('rest');event('novel')
assert.deepEqual([mood,energy],[2,-11])
assert.equal(Object.keys(joyDefaults).length,12)
const dir=mkdtempSync(join(tmpdir(),'meanwhile-moe-'))
const routes={},clean=[],settings={moeCloud:true,moeLocal:true,moeHints:true}
const saved=global.fetch
let build,hint,changed=0
const api={defineTool:t=>t,core:{http:{body:r=>r}},defaults:moe.defaults,settings:()=>settings,dataDir:()=>dir,
 route:(p,f)=>routes[p]=f,onDispose:f=>clean.push(f),on:(k,f)=>hint=f,tool:f=>build=f,indexChanged:()=>changed++}
const title='初音未来',name='MoeGirlPedia_zh_cleaned_latest.jsonl'
const file=Buffer.from([{title:'长条目',text:'文'.repeat(100000)},{title,text:'虚拟歌手'},{title:'A B',text:'末行'}].map(x=>JSON.stringify(x)).join('\r\n'))
let hash=createHash('sha256').update(file).digest('hex')
global.fetch=async url=>url.includes('/api/')?Response.json([{path:name,size:file.length,lfs:{oid:hash}}]):new Response(file)
const get=async()=> (await routes['/state']()).dataset
async function download(){
 await routes['/dataset']({action:'download'})
 for(let i=0;i<100&&(await get()).busy;i++)await wait(10)
 return get()
}
try{
 writeFileSync(join(dir,'cache.json'),JSON.stringify({'search:初音':{at:Date.now(),data:{query:'初音',items:[{title,snippet:'网站模糊结果'}]}}}))
 const lib=moe.setup(api)
 assert.equal((await lib.search('初音')).cached,true)
 const d=await download()
 assert.equal(d.count,3,d.error)
 assert.equal((await lib.search('初音')).cached,true)
 assert.equal((await lib.search(title)).items[0].snippet,'虚拟歌手')
 assert.equal((await lib.search('a_b')).items[0].snippet,'末行')
 assert.match((await build()[1].execute({title})).message,/本地.*初音未来/s)
 assert.match(hint([],{queryText:'说说初音未来吧'})[0].text,/虚拟歌手/)
 settings.moeCloud=false
 assert.equal((await lib.search('初音')).ok,false)
 hash='bad'
 assert.match((await download()).error,/校验失败/)
 assert.equal((await moe.setup(api).search(title)).local,true)
 assert.equal(changed,1)
 console.log('PASS activity effects, cap, download, streaming index, exact hits, hints, cloud fallback, offline-only, checksum and reload')
}finally{global.fetch=saved;clean.forEach(f=>f());rmSync(dir,{recursive:true,force:true})}
