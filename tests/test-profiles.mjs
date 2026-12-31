import {panelRequest} from './panel-request.mjs'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,existsSync,renameSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import mod from './index.mjs'
import {read,put,profilePath,hash} from './lib/core/storage.mjs'
import {createOutboundQueue} from './lib/body/outbound-queue.mjs'
import {createRealLifeEngine} from './lib/body/engine.mjs'
import {outcome} from './lib/core/delivery.mjs'
const base=mkdtempSync(join(tmpdir(),'lp9-'))
const config={persona:{current:'a',dataOwner:'a'},ownerQQ:'1',ownerLevel:'full',enabled:true}
const settings={enabled:true,physiology:{enabled:false},knowledge:{local:false,online:false}}
const routes={},events=new Map(),tools=new Set(),timers=new Set()
function hook(set,f){set.add(f);return ()=>set.delete(f)}
let heartbeat,mood=50
const api={log:{info(){},warn:console.warn},dataDir:()=>base,config:()=>config,settings:()=>settings,saveSettings:p=>Object.assign(settings,p),
  on(name,fn){if(!events.has(name))events.set(name,new Set());return hook(events.get(name),fn)},
  route(path,f,o){routes[path]=panelRequest(path,f,o);return ()=>delete routes[path]},tool:f=>hook(tools,f),command(){},context(){},defineTool:t=>t,
  onDispose(){},every:(ms,f,label)=>{if(label==='生理模块心跳')heartbeat=f;return hook(timers,f)},later:(ms,f)=>hook(timers,f),core:{http:{body:x=>x},hub:{remountAll(){},chatLogOf(){return []}},personas:{list:()=>['a','b','c'].map(id=>({id}))}},
  use:name=>name==='mood'?{current:()=>mood,nudge:d=>{mood+=d}}:null}
const change=id=>{config.persona.current=id;for(const f of [...events.get('config')])f(config)}
const info=()=>routes['/profiles']()
const post=async(action,b={})=>routes['/profiles']({method:'POST',profileId:(await info()).id,action,...b})
const ok=async task=>{const r=await task;assert.ok(r.ok,r.message);return r}
try{
  const a=profilePath(base,'a@1'),b=profilePath(base,'b@1')
  put(join(base,'meanwhile.json'),{entries:[{day:'1',text:'A'},{scope:'b@1',text:'B'}],diaryOrigin:'a@1',ideas:[{text:'unknown'},{text:'A',scope:'a@1'}],history:[{detail:'unknown'}]})
  put(join(base,'readings',hash('a@1'),'1-abcdef.json'),{items:[{title:'test',body:'old'}]})
  let app=mod.setup(api)
  const n=timers.size,original=await info()
  assert.equal(app.st().entries.length,1)
  assert.equal(app.st().ideas.length,1)
  assert.equal(app.st().history.length,0)
  assert.ok(existsSync(join(base,'backups/original-v8/meanwhile.json')))
  const v=await ok(post('list',{kind:'ideas'})),item=v.items[0]
  await ok(post('edit',{kind:'ideas',...item,values:{text:'edited',summary:'summary'}}))
  assert.equal((await post('edit',{kind:'ideas',...item})).ok,false)
  for(const gender of ['male','','female']){
    await ok(routes['/configure']({patch:{herGender:gender,userGender:''}}))
    const body=await ok(routes['/physiology']())
    assert.equal(body.periodLocked,gender==='male')
    assert.equal(body.settings.periodEnabled,true)
    assert.equal((await ok(routes['/body/state']())).state.cycle.enabled,gender!=='male')
  }
  await ok(routes['/configure']({patch:{herMbti:'INTJ',dailyMax:15}}))
  app.set({doneCount:6})
  app.updateValues({energy:53})
  const oldTools=[...tools][0]({chat:{kind:'private',userId:'1'},level:'full',sessionId:'s'})
  const snap=await ok(post('snapshot'))
  app.set({doneCount:9})
  app.updateValues({energy:41})
  await ok(post('restore',snap.snapshots[0]))
  assert.equal(app.st().state.doneCount,6)
  assert.equal(app.snapshot().energy,53)
  assert.equal((await oldTools[0].execute({})).ok,false)
  const stateFile=join(a,'physiology/state.json')
  const baseline=snap.snapshots[0]
  assert.deepEqual(read(join(base,'backups',baseline.id,'data/physiology/state.json')).careBuffs,[])
  for(const wait of [false,true,false]){
    const before=await info(),oldHeartbeat=heartbeat
    const care=await ok(routes['/body/care']({method:'暖宝宝'}))
    assert.equal(care.state.cycle.activeBuffs.length,1)
    const after=await ok(post('restore',baseline))
    assert.notEqual(after.id,before.id)
    assert.equal(after.meta.clean,false)
    assert.equal(after.meta.recovery,'正常载入')
    assert.deepEqual(read(stateFile).careBuffs,[])
    await oldHeartbeat()
    if(wait)await heartbeat()
    const view=await ok(routes['/body/state']())
    assert.equal(view.profileId,after.id)
    assert.deepEqual(view.state.cycle.activeBuffs,[])
    assert.equal(view.state.moodValue,care.state.moodValue)
    assert.deepEqual(read(stateFile).careBuffs,[])
  }
  app.care({method:'暖宝宝'})
  const withCare=(await ok(post('snapshot'))).snapshots.find(x=>!x.auto&&x.id!==baseline.id)
  const originalBuffs=read(stateFile).careBuffs
  await ok(post('restore',baseline))
  await ok(post('restore',withCare))
  assert.deepEqual(read(stateFile).careBuffs,originalBuffs)
  await ok(post('restore',baseline))
  const autos=async()=>(await info()).snapshots.filter(x=>x.auto).map(x=>x.id).sort()
  const prior=await autos()
  for(const [action,kind] of [['clear','history'],['clear','works'],['remove','ideas'],['reset','ideas'],['reset','joy']]){
    assert.equal((await post(action,{kind,...item})).ok,false)
  }
  assert.deepEqual(await autos(),prior)
  const row=(await ok(post('list',{kind:'ideas'}))).items[0]
  const removed=await ok(post('remove',{kind:'ideas',...row}))
  assert.equal(app.st().ideas.length,0)
  const undo=removed.snapshots.find(x=>x.auto&&!prior.includes(x.id))
  await ok(post('restore',undo))
  assert.equal(app.st().ideas[0].text,'edited')
  const register=api.route
  api.route=(path,fn,o)=>{if(path==='/body/state'){api.route=register;throw Error('模拟挂载失败')}return register(path,fn,o)}
  app.set({doneCount:8})
  const failed=await post('restore',baseline)
  assert.equal(failed.rolledBack,true)
  assert.equal(failed.id,(await info()).id)
  assert.match(failed.message,/模拟挂载失败/)
  assert.equal(app.st().state.doneCount,8)
  assert.equal((await info()).meta.recovery,'正常载入')
  await ok(post('restore',baseline))
  let release
  api.ask=()=>new Promise(resolve=>{release=resolve})
  const pending=routes['/pool/run']({method:'POST',id:'reflect'})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(typeof release,'function')
  change('b')
  release('旧人格未完成的感想')
  assert.equal((await pending).ok,false)
  assert.equal(app.st().history.length,0)
  const stale=await routes['/body/scenario']({method:'POST',headers:{},_profile:original.id,preset:'starving'})
  assert.equal(stale.ok,false)
  await ok(post('pause'))
  assert.equal((await info()).paused,true)
  await ok(post('resume'))
  assert.equal((await info()).paused,false)
  assert.equal(app.st().entries[0].text,'B')
  assert.equal(app.st().state.doneCount,0)
  assert.notEqual((await routes['/controls']()).values.herMbti,'INTJ')
  assert.equal((await routes['/controls']()).values.dailyMax,15)
  assert.equal((await post('reset',{profileId:original.id})).ok,false)
  change('a')
  assert.equal((await routes['/controls']()).values.herMbti,'INTJ')
  assert.equal(app.st().ideas[0].text,'edited')
  assert.equal(timers.size,n)
  await ok(post('copy',{target:'c'}))
  change('c')
  assert.equal(app.st().entries[0].scope,'c@1')
  assert.equal((await ok(post('list',{kind:'readings'}))).total,1)
  change('a')
  const exported=await ok(post('export'))
  await ok(post('restore',exported.snapshots.find(x=>x.root==='exports')))
  app.dispose()
  assert.equal(timers.size,0)
  rmSync(a+'.previous',{recursive:true,force:true})
  renameSync(a,a+'.previous')
  app=mod.setup(api)
  assert.equal(app.st().state.doneCount,6)
  app.dispose()
  const f=join(a,'physiology/state.json'),now=Date.now()
  put(f,{...read(f),mode:'away',away:{endsAt:now-500000},awayQueue:[{}],lastTickAt:now-86400000})
  const engine=createRealLifeEngine({stateFile:f,getSettings:()=>({enabled:true,sleepEnabled:false})})
  assert.equal(engine.state.mode,'awake');assert.equal(engine.state.awayQueue.length,0)
  put(join(a,'art/works.json'),{works:[],attempts:[],pendingArt:{at:now}})
  put(join(a,'manifest.json'),{...read(join(a,'manifest.json')),clean:false})
  app=mod.setup(api)
  assert.match((await info()).meta.recovery,/中断/)
  assert.equal(read(join(a,'art/works.json')).pendingArt,undefined)
  assert.equal(app.st().state.doneCount,6)
  app.dispose()
  const file=join(b,'queue.json')
  let q=createOutboundQueue({file}),delivered=0
  const enqueue=()=>q.enqueue({chatId:'private:1',message:[{type:'text',data:{text:'hi'}}]})
  enqueue()
  await q.flush({sendFn:async()=>{
    delivered++
    assert.ok(read(file).items[0].sending)
    q=createOutboundQueue({file})
    assert.equal(q.count(),0)
    throw Error('interrupted')
  }})
  assert.equal(delivered,1)
  assert.equal(read(file).archived[0].status,'unknown')
  assert.equal(outcome({sent:false}),'failed')
  assert.equal(outcome({message_id:'delegated-123'}),'unknown')
  assert.equal(outcome({message_id:123}),'sent')
  console.log('PASS profiles, migration, stale writes, body, snapshots, copy, import, interrupted swap, scheduler and unknown sends')
}finally{rmSync(base,{force:true,recursive:true})}
