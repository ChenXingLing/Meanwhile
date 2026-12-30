import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {dayStr} from './lib/bond/runtime.mjs'
import {rememberPost,revisitSpace,diaryChats,rememberActivity,reviewNotes,deepen} from './lib/life-memory.mjs'

const root=process.argv[2]||join(process.env.USERPROFILE,'.dsh/profiles/desktop/node_modules/dsh-aurabot-qq')
const {createMemoryStore,shouldForget}=await import(pathToFileURL(join(root,'src/features/memory.js')))
const directory=mkdtempSync(join(tmpdir(),'meanwhile-memory-'))
const cfg={ownerQQ:'1',allow:{groups:['22'],private:['3','4']},memory:{enabled:true,vector:{enabled:false},tierDays:{1:7,2:30,3:90}}}
import {createRealLifeEngine} from './lib/body/engine.mjs'
{
 const events=[],moods=[]
 const engine=createRealLifeEngine({onMemoryEvent:t=>events.push(t),onMoodNudge:(_,t)=>moods.push(t)})
 engine.state.energy=5
 engine.care({method:'暖宝宝',panel:true})
 assert.equal(events.length,0)
 assert.match(moods[0],/面板/)
 engine.state.energy=5
 engine.care({method:'暖宝宝'})
 assert.equal(events.length,1)
 engine.applyScenario('period-day1')
 const feed={item:'冰奶茶',temp:'cold'}
 assert.equal(engine.feed({...feed,panel:true}).coldTriggered,true)
 assert.equal(events.length,1)
 assert.match(moods.at(-1),/面板/)
 engine.state.hunger=70
 assert.equal(engine.feed({...feed,now:Date.now()+15*60000}).coldTriggered,true)
 assert.equal(events.length,2)
}
const now=Date.now(),day=dayStr(now)
const rows=[
 {chatId:'group:22',uid:'6',who:'甲',text:'群里讨论花园'},
 {chatId:'group:22',who:'bot',text:'我喜欢树'},
 {chatId:'group:22',uid:'4',who:'乙',text:'不能记忆'},
 {chatId:'group:22',interaction:['4'],who:'bot',text:'不能记忆'},
 {chatId:'private:3',who:'丙',text:'私聊约好登山'},
 {chatId:'private:3',who:'bot',text:'下周一起去'},
 {chatId:'private:4',text:'不能记忆'},{chatId:'private:5',text:'陌生人'},
 {chatId:'private:3',text:'已遗忘',forgottenAt:now}
].map(r=>({...r,t:now}))
const hub={chatLogOf:()=>rows,chatLogDays:()=>[]}
const store=createMemoryStore({directory,hub,getConfig:()=>cfg,log:console,blocked:x=>x==='4',fetchImpl:()=>assert.fail('network')})
const api={nativeScope:()=>'a@1',use:()=>store,config:()=>cfg,ownerRows:async()=>[{chatId:'private:1',t:now,text:'主人发言'}],core:{hub}}
try{
  const h={at:now,event:'done',activity:'novel',detail:'写完微小说《树》',scope:api.nativeScope(),excerpt:'秘密正文'}
  rememberActivity(api,h,()=>{})
  const item=store.list('').find(x=>x.id===h.memoryId)
  assert.equal(item.source,'event')
  assert.equal(item.about,'')
  assert.doesNotMatch(item.text,/秘密正文/)
  assert.equal(store.recentEvents()[0].id,item.id)
  store.add({text:'新朋友',about:'1',source:'auto',chatId:'private:1',saidAt:now})
  store.addEvent({text:'我唱了一首歌',saidAt:now})
  const chats=await diaryChats(api,[day],now-1000,now,true)
  for(const t of ['我唱了一首歌','群聊','白名单私聊','主人发言','群里讨论花园','我喜欢树','私聊约好登山','下周一起去','新朋友'])assert.ok(chats.text.includes(t),t)
  assert.doesNotMatch(chats.text,/不能记忆|陌生人|已遗忘/)
  const termApi={...api,use:()=>({personaPerson:()=>({shortTerm:{text:'聊了星星',through:now,at:now}})}),core:{hub:{chatLogOf:()=>[]}}}
  const termChats=await diaryChats(termApi,[day],now-4*3600000,now,true)
  assert.match(termChats.text,/聊了星星/)
  assert.doesNotMatch(termChats.text,/主人发言/)
  const fallback=await diaryChats(termApi,[day],now-4*3600000,now,false)
  assert.match(fallback.text,/主人发言/)
  const e={scope:api.nativeScope(),refs:[item.id,...chats.refs]}
  const shown=reviewNotes(api,e)
  assert.equal(deepen(api,e,shown,[1,1,100]),1)
  assert.equal(deepen(api,e,shown,[1]),1)
  const touched=store.list('').find(x=>x.id===item.id)
  assert.equal(touched.hits,2)
  assert.equal(touched.hitDays,1)
  assert.ok(shouldForget(touched,now+91*86400000,90))
  assert.equal(reviewNotes(api,{...e,scope:'b@1'}).length,0)
  store.remove(item.id)
  assert.equal(deepen(api,e,shown,[1]),0)
  const links={scope:api.nativeScope,opts:()=>({spaceMemory:true}),log(){}}
  const count=store.list('').length
  for(const r of [{ok:false},{ok:true,dryRun:true}])rememberPost(api,links,'a@1',r,'未发送')
  rememberPost(api,links,'b@1',{ok:true},'错档')
  assert.equal(store.list('').length,count)
  rememberPost(api,links,'a@1',{ok:true,tid:'42'},'秘密正文','【长篇】海岸 第2章')
  const post=()=>store.list('').find(x=>x.tags?.includes('空间发表'))
  assert.match(post().text,/海岸 第2章/)
  assert.doesNotMatch(post().text,/秘密正文/)
  let row={tid:'42',content:'秘密正文'}
  api.onebot=async action=>{assert.equal(action,'get_qzone_msg_list');return {msglist:[{},row]}}
  const review=ask=>revisitSpace(api,links,ask,()=>true)
  const result=await review(async prompt=>prompt.includes('秘密正文')?'私下感想':'')
  assert.equal(result.ok,true)
  assert.doesNotMatch(result.detail,/秘密正文|私下感想/)
  assert.equal(post().hits,1)
  row={tid:'99',content:'我以前发的昵称故事'}
  assert.equal((await review(async()=> '有点怀念')).ok,true)
  assert.equal(store.list('').length,count+1)
  assert.equal((await review(async()=>{links.scope=()=> 'b@1';return '切换'})).ok,false)
  console.log('PASS space publication, private review, manual posts and switch')
  console.log('PASS real temporary AuraBot store: event, chat scopes, privacy, review, deletion and expiry')
}finally{store.close();rmSync(directory,{recursive:true,force:true})}
