import {panelRequest} from './panel-request.mjs'
import {profilePath} from './lib/core/storage.mjs'
import {readDocxText} from './lib/docx.mjs'
import mod from './index.mjs'
import {readingArchive,storeRows,sites} from './lib/reader.mjs'
import {scene} from './lib/scene.mjs'
import {groupLevel} from './lib/group.mjs'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
for(const flag of [mod.defaults.autoShare,mod.defaults.bodyContact,mod.defaults.studio.space,mod.defaults.studio.localKrea,mod.defaults.studio.autoStart,mod.defaults.breeze.enabled,mod.defaults.breeze.autoStart])assert.equal(flag,false)
const root=process.argv[2]||join(process.env.USERPROFILE,'.dsh/profiles/desktop/node_modules/dsh-aurabot-qq')
const {defineTool}=await import(pathToFileURL(join(root,'src/tools/tools.js')))
const {levelFor}=await import(pathToFileURL(join(root,'src/chat/access.js')))
for(const [ownerTools,ownerToolsGroups,expected] of [['off',[],'group'],['owner',['2'],'group'],['owner',['1'],'ownerGroup'],['owner',[''],'ownerGroup']]){
  const cfg={ownerQQ:'7',group:{ownerTools,ownerToolsGroups}}
  for(const userId of ['7','8']){
    const chat={kind:'group',groupId:'1',userId},level=levelFor(cfg,chat)
    assert.equal(groupLevel(chat,cfg),level)
    assert.equal(scene({chat,level},cfg),expected)
  }
}
const src=readFileSync(join(root,'src/chat/hub.js'),'utf8')
const body=src.slice(src.indexOf('  function mount(agent,'),src.indexOf('// ---------- 发到 QQ',src.indexOf('  function mount(agent,')))
const dir=mkdtempSync(join(tmpdir(),'meanwhile-check-'))
let build,denyOwn=[],settings={enabled:false,knowledge:{online:false},physiology:{enabled:false}},ownerLevel='full',owner=false
const table=new Map(),routes={},mounted=new Map(),mounts=new Set(),chat={kind:'private',userId:'1',chatId:'private:1'}
const agent={id:'abc',ctx:{tools:{register(t){table.set(t.name,t);return ()=>table.delete(t.name)}},systemPrompt:{context(){return ()=>{}}}}}
const hub={turnSendersAllOwner:()=>owner,remountAll(){for(const r of [...mounts]) mount(r.agent,r.chat,r.level);return mounts.size}}
const hooksBody={},commands=[]
const api={on:(k,f)=>hooksBody[k]=f,command:c=>commands.push(c),onDispose(){},defineTool,use:()=>({state:()=>({value:75})}),config:()=>({ownerQQ:'1',ownerLevel}),settings:()=>settings,saveSettings:p=>Object.assign(settings,p),log:{info(){},warn:console.warn},dataDir:(...p)=>join(dir,...p),later(){},context(fn){this.inject=fn},every(){},route:(k,f,o)=>routes[k]=panelRequest(k,f,o),tool:f=>build=f,core:{hub,http:{body:b=>b}}}
const plugin=mod.setup(api)
const env={mounted,mounts,log:console,assertActive(){},sessionKey:s=>s,buildTools:(...a)=>build(...a),hooks:{toolPolicy:p=>({...p,denyOwn})},toolDisposers:new Map(),unmount(r){r.offs.forEach(f=>f());mounted.delete('abc');mounts.delete(r)}}
const mount=Function(...Object.keys(env),body+';return mount')(...Object.values(env))
const names=['joy_list','joy_do','life_recall','relationship_hint']
mount(agent,chat,'full')
assert.equal(table.size,0)
const previewOff=await routes['/debug-preview']({scene:'full',text:'你好'})
assert.equal(previewOff.mode,0)
assert.match(previewOff.reasons.join(''),/总开关/)
const simulated=await routes['/debug-preview']({scene:'full',text:'你好',switches:'enabled'})
assert.equal(simulated.simulated,true)
assert.ok(simulated.full.length>0)
assert.deepEqual(simulated.tools.map(t=>t.name),names)
assert.equal(simulated.liveMode,0)
assert.equal((await routes['/state']()).enabled,false)
{
  const view=await routes['/state']()
  assert.equal(view.autoLife,true)
  assert.ok(view.joys.every(j=>view.joyEffects[j.id]?.length===2))
  const apply=paint=>routes['/pool/effects']({method:'POST',effects:{...view.joyDefaults,paint}})
  assert.equal((await apply([2,-21])).ok,false)
  assert.ok((await apply([2,-12])).ok)
  assert.deepEqual((await routes['/state']()).joyEffects.paint,[2,-12])
  assert.ok((await apply(view.joyDefaults.paint)).ok)
  for(const id of ['snack','rest','review','wiki','reflect'])assert.ok(view.joys.some(x=>x.id===id))
  assert.ok(!view.joys.some(x=>x.id==='water'||x.name.includes('喝口水')))
  const {createBackground}=await import('./lib/activities.mjs')
  const q=createBackground({core:{hub:{}},onDispose(){}},()=>true)
  let release
  const first=q.enqueue('日记',()=>new Promise(resolve=>{release=resolve}))
  const second=q.enqueue('观点',()=>true)
  assert.equal(await q.enqueue('观点',()=>true),false)
  assert.deepEqual(q.info().waiting,['观点'])
  q.chat()
  release(true)
  assert.equal(await first,true)
  assert.equal(await second,false)
  console.log('PASS v6 leisure pool, queue deduplication and chat priority')
}
assert.equal(table.size,0)
assert.equal(api.inject({chat,sessionId:'abc'}),'')
assert.deepEqual(build({chat,level:'full',sessionId:'abc'}),[])
const lockedPreview=await routes['/debug-preview']({scene:'blocked',switches:'enabled'})
assert.equal(lockedPreview.mode,0)
assert.deepEqual(lockedPreview.tools,[])
console.log('PASS master off, isolated preview and locked scenes')
await routes['/enabled']({on:true})
const old=table.get('joy_list')
assert.ok((await old.execute()).ok)
let checks=0
// Only hosts with optional patch 01c apply denyOwn during mount.
const policies=body.includes('hooks.toolPolicy(')?[[],names.slice(1),names.slice(0,1),names,[]]:[[]]
for(const mode of [1,2,0,2]){
 await routes['/scene']({id:'full',mode})
 for(denyOwn of policies){
  mount(agent,chat,'full')
  for(const restricted of [false,true]){
   const request=restricted?[]:[...table.values()]
   assert.deepEqual(request.map(t=>t.name),mode&&!restricted?names.filter(n=>!denyOwn.includes(n)):[])
   for(const t of request){
    assert.equal(t.description.includes('使用规则'),mode===2)
    assert.doesNotMatch(t.description,/joy_/)
   }
   checks++
  }
 }
}
for(const level of ['chat','social','full','group-full']){
 for(const kind of ['system','group','private']){
  const c={kind,userId:'2',chatId:kind+':2'}
  assert.equal(build({chat:c,level}).length,0)
  assert.equal(scene({chat:{...c,noTools:true},level},api.config()),'blocked')
 }
}
assert.equal(scene({chat,level:'full'},{...api.config(),longTasks:true}),'long')
ownerLevel='social'
assert.equal(build({chat,level:'social'}).length,4)
settings.scenes.ownerGroup=2
assert.deepEqual(build({chat:{kind:'group'},level:'group-full',sessionId:'s'}),[])
owner=true
await routes['/enabled']({on:false})
assert.equal(table.size,0)
assert.equal((await old.execute()).ok,false)
for(const [id,url] of Object.entries({tieba:'https://tieba.baidu.com/p/123456',zhihu:'https://www.zhihu.com/question/123456/answer/456',xhs:'https://www.xiaohongshu.com/explore/1234567890abcdef'})){
  for(let i=0;i<2;i++)assert.equal(storeRows(dir,id,[{title:'测试',url}]).length,1)
  assert.equal(storeRows(dir,id,[{title:'异常',url:'https://example.org'}]).length,0)
  assert.equal(JSON.parse(readFileSync(join(dir,id+'.json'))).length,1)
}
{
  let readPage,scope='owner-1'
  const archive=readingArchive({core:api.core,nativeScope:()=>scope,route:(p,f)=>readPage=f},dir)
  const raw={url:'https://tieba.baidu.com/p/123456',title:'完整标题'.repeat(80),card:'第一行\n第二行'+ '长文'.repeat(3000)}
  const list=()=>readPage({method:'POST'})
  for(let n=0;n<2;n++){
    const picked=storeRows(dir,'tieba',[raw])
    assert.equal(picked[0].title.length,100)
    archive(scope,'tieba','自主生活',[raw],picked)('回味标题','感想')
  }
  const log=await list()
  assert.equal(log.total,2)
  assert.equal(log.entries[0].items[0].card,raw.card)
  assert.equal(log.entries[0].items[0].title,raw.title)
  assert.equal(log.entries[0].items[0].selected,raw.title.slice(0,100))
  assert.equal(log.entries[0].text,'回味标题')
  scope='owner-2'
  assert.equal((await list()).total,0)
  scope='owner-1'
  assert.equal((await readPage({method:'POST',action:'delete',id:log.entries[0].id})).total,1)
  console.log('PASS repeated reading archive, uncut text, scope and deletion')
}
assert.equal((await routes['/state']()).browsers.length,3)
for(const headers of [{'sec-fetch-site':'cross-site'},{origin:'https://example.org',host:'localhost'}])
  assert.equal((await routes['/browser']({method:'POST',headers})).message,'请从本地设置面板操作')
assert.equal((await routes['/browser']({method:'POST',id:'../',action:'login'})).ok,false)
new Function(readFileSync('panel.js','utf8'))
console.log('PASS',checks,'mount/filter cases + scene, execution, cache, storage and panel syntax')
import {audit} from './audit.mjs'
const header=tools=>({type:'request/header',data:{header:{tools}}})
assert.ok(audit([header([old])],'rules').ok)
assert.ok(audit([header([old]),header([])],'off').ok)
assert.ok(!audit([{type:'system/message',data:'使用 joy_do'},header([])],'off').ok)
assert.ok(!audit([header([old])],'tools').ok)
assert.throws(()=>audit([],'off'))
console.log('PASS audit fixtures')
import {runInNewContext} from 'node:vm'
const browser=readFileSync('lib/browser.cjs','utf8')
const probe=browser.slice(browser.indexOf('async function inspect('),browser.indexOf('async function run()'))
for(const [site,href] of Object.entries({tieba:'https://tieba.baidu.com/p/123456',zhihu:'https://www.zhihu.com/question/123456',xhs:'https://www.xiaohongshu.com/explore/abc123456789'})){
  for(const expected of ['online','login','verify','unknown']){
    const el={pathname:new URL(href).pathname,search:'?token=hidden',querySelectorAll:()=>[el],href:href+'?token=hidden',innerText:'阅读标题',getClientRects:()=>[1],querySelector:()=>el}
    const document={title:expected==='verify'?'安全验证':'首页',querySelectorAll(q){
      if(q.includes('captcha'))return []
      if(q.startsWith('button,'))return expected==='login'?[{...el,innerText:'登录'}]:[]
      if(q.startsWith('a[href')||q.startsWith('section.note'))return [el]
      return expected==='online'?[el]:[]
    }}
    const result=await runInNewContext(probe+';inspect(site)',{document,location:{pathname:'/'},site})
    assert.equal(result.status,expected)
    if(expected==='online')assert.equal(result.rows[0].url,href)
  }
}
console.log('PASS 12 simulated browser states')
ownerLevel='full'
settings.enabled=true
settings.scenes.full=2
assert.ok(api.inject({chat,sessionId:'abc'}))
assert.equal(api.inject({chat:{kind:'system'}}),'')
assert.equal((await routes['/state']()).journal.mood.value,75)
import {mergeReplies} from './lib/dialogue.mjs'
const inbound={chatId:'private:1',text:'吃过饭了',t:1234}
const sampleReplies=mergeReplies([inbound],[inbound],[
  {type:'user/message',time:6000,data:{source:{kind:'aurabot'},content:'吃过饭了'}},
  {type:'assistant/message',time:7000,data:{message:{content:[{type:'reasoning',text:'不要带进来'},{type:'tool-call',name:'test'}]}}},
  {type:'assistant/message',time:9000,data:{message:{content:[{type:'text',text:'好呀'}]}}}
])
assert.equal(sampleReplies.length,2)
hub.chatLogOf=()=>[...sampleReplies.map(r=>({...r,t:Date.now()-1000})),{chatId:'private:1',who:'bot',text:'晚安'}, {chatId:'group:2',text:'不要带进来'}]
const debugRequest=(action,id)=>routes['/debug']({method:'POST',action,id})
assert.equal((await debugRequest('list')).enabled,false)
await debugRequest('start')
api.think=()=>assert.fail('意外创建宿主会话')
api.ask=async ({text,system})=>{assert.doesNotMatch(system,/qq_/);assert.ok(!text.includes('不要带进来'));assert.match(text,/对方：吃过饭了.*我（试运行预览，未发送）：好呀.*我：晚安/s);return '今天吃了晚饭。'}
assert.ok((await routes['/journal/write']()).ok)
assert.equal((await routes['/journal/write']()).ok,false)
const diaryRecord=(await debugRequest('list')).selected
assert.equal(diaryRecord.result,'今天吃了晚饭。')
assert.match(diaryRecord.input.text,/吃过饭了/)
assert.ok(diaryRecord.state.关系)
const manual=routes['/pool/run']
assert.equal((await manual({method:'POST',id:'missing'})).ok,false)
{
 const life=plugin.st(),ask=api.ask,use=api.use
 const old={scope:'@1',day:'2020-11-02',text:'日记私密内容',refs:['a']}
 life.entries.push(old)
 let touched=0
 api.use=k=>k==='memory'?{list:()=>[{id:'a',source:'event',tags:['meanwhile'],text:'我写了诗'}],touch:h=>{touched+=h.length}}:use(k)
 api.ask=async({text})=>{
   assert.match(text,/日记私密内容/)
   assert.match(text,/我写了诗/)
   return JSON.stringify({thought:'私下感想',mood:'温暖',hits:[1,1,3]})
 }
 const result=await manual({method:'POST',id:'reread'})
 assert.equal(result.ok,true)
 assert.doesNotMatch(result.message,/日记私密内容|私下感想/)
 assert.equal(touched,1)
 life.entries.pop()
 api.ask=ask;api.use=use
 assert.equal((await manual({method:'POST',id:'reread'})).ok,false)
 console.log('PASS random diary, scoped review, private thoughts')
}
{
 const state=plugin.st().state,old=state.doneCount
 state.doneCount=100
 assert.equal((await manual({method:'POST',id:'rest'})).ok,false)
 for(const on of [true,false]){
   await routes['/pool/debug']({method:'POST',on})
   assert.equal((await manual({method:'POST',id:'rest'})).ok,on)
 }
 state.doneCount=old
}
const played=plugin.st().state.doneCount
assert.ok((await manual({method:'POST',id:'rest'})).ok)
assert.equal(plugin.st().state.doneCount,played+1)
assert.equal(plugin.st().history.at(-1).via,'panel')
{
  const where={chat,level:'full',sessionId:'abc'}
  hub.lastTextOf=()=> '机器人，你今天干了什么呀？'
  assert.match(api.inject(where),/今天已完成/)
  const tools=build(where)
  const candidates=(await tools.find(t=>t.name==='joy_list').execute()).message
  assert.match(candidates,/^现在想干的/)
  assert.doesNotMatch(candidates,/已完成|兴趣/)
  hub.lastTextOf=()=> '今天做了什么？请查最近的活动'
  assert.match(api.inject(where),/今天已完成/)
  const lookup=tools.find(t=>t.name==='life_recall')
  hub.lastTextOf=()=> '再说细一点'
  const raw={url:'https://tieba.baidu.com/p/123456',title:'航海日记',body:'风'.repeat(1800)+'尾声'}
  const archive=readingArchive({core:api.core,nativeScope:()=>'@1',route(){}},profilePath(dir,'@1'))
  archive('@1','tieba','试读',[raw],storeRows(dir,'tieba',[raw]))('','好奇',{summary:'海风'})
  const read=await lookup.execute({type:'reading',query:'航海',start:1800})
  assert.match(read.message,/海风.*好奇.*尾声/s)
  settings.recallLife=false
  assert.equal((await lookup.execute()).ok,false)
  assert.ok(!build(where).includes(lookup)&&!build(where).some(t=>t.name==='life_recall'))
  settings.recallLife=true
}

api.ask=async({system,text})=>{
  assert.doesNotMatch(system,/qq_/)
  assert.match(text,/私下整理心情/)
  return '想再听一遍雨声。'
}
assert.ok((await manual({method:'POST',id:'reflect'})).ok)
assert.equal((await debugRequest('list')).selected.kind,'ask')
plugin.st().state.lastJoyAt=0
const manageSave=async(action,b={})=>routes['/profiles']({method:'POST',profileId:(await routes['/profiles']()).id,action,...b})
const saved=await manageSave('snapshot')
assert.ok(saved.ok,saved.message)
assert.ok((await routes['/set-stage']({stage:'friend'})).ok)
const restored=await manageSave('restore',saved.snapshots[0])
assert.ok(restored.ok,restored.message)
assert.equal(plugin.st().bond.stage,'close_friend')
const undo=await manageSave('restore',restored.snapshots.find(x=>x.auto))
assert.ok(undo.ok,undo.message)
assert.equal(plugin.st().bond.stage,'friend')
console.log('PASS bond, mood, private diary, slots and undo')
import {diary,plan,creativeDefaults,recall,addIdeas} from './lib/creative.mjs'
const memory={personaGraph:()=>({nodes:[{qq:'12345678'},{qq:'98765432'}]}),personaOverview:()=>[{qq:'12345678',name:'原名甲',text:'温柔，电话12345678'},{qq:'98765432',text:'冷静'}]}
api.use=k=>k==='memory'?memory:{state:()=>({value:75})}
Object.assign(settings,{fanChance:100,readChance:100,excludeCast:'98765432',selfCast:false})
const life=plugin.st()
addIdeas(life,creativeDefaults,'read',['旧时钟'],'帖子摘要')
assert.equal(life.ideas.at(-1).summary,'帖子摘要')
let drafts=0
api.ask=async ({text:prompt,maxTokens,system})=>{
  drafts++
  assert.ok(prompt.includes(drafts===1?'第1/4章，起（开局）':'第2/4章，承（发展）'))
  assert.equal(maxTokens,4096);assert.doesNotMatch(system,/qq_/)
  assert.match(prompt,/旧时钟/)
  assert.match(prompt,/温柔/)
  assert.doesNotMatch(prompt,/原名甲|12345678|冷静/)
  return '【长篇】《晚风》\n风吹动指针。'
}
const writeTool=build({chat,level:'full',sessionId:'abc'})[1]
for(let i=0;i<2;i++){
  life.state.lastJoyAt=0
  const result=await writeTool.execute({what:'novel'})
  assert.ok(result.ok,result.message)
  memory.personaGraph=()=>({nodes:[]})
}
assert.equal(drafts,2)
assert.equal(life.novelLong.total,2)
const oldMax=settings.dailyMax
settings.dailyMax=50
const firstBook=life.novelLong.bookId
const prompts=[]
api.ask=async ({text})=>{prompts.push(text);return ([4,5].includes(prompts.length)?'【短篇】':'【长篇】')+'《晚风》\n风吹动指针。'}
async function nextStory(){
  life.state.lastJoyAt=0
  const result=await writeTool.execute({what:'novel'})
  assert.ok(result.ok,result.message)
}
await nextStory();await nextStory()
assert.match(prompts[0],/第3\/4章，转（高潮）/)
assert.match(prompts[1],/第4\/4章，合（结尾）/)
assert.equal(life.novelLong.finished,true)
assert.equal(life.novelLong.chapters[3].label,'【长篇（完结）】晚风 第4章')
assert.equal(life.novelLong.chapters[0].label,'【长篇（待续）】晚风 第1章')
await nextStory()
assert.notEqual(life.novelLong.bookId,firstBook)
assert.equal(life.novelLong.total,1)
assert.match(prompts[2],/第1\/4章，起（开局）/)
const interruptedBook=life.novelLong.bookId
await nextStory()
const micro=life.novel.bookId
await nextStory()
assert.notEqual(life.novel.bookId,micro)
assert.equal(life.novel.parts.length,1)
assert.equal(life.novel.finished,true)
assert.match(prompts[4],/独立微小说/)
assert.equal(life.novel.parts[0].label,'【短篇】晚风')
for(const row of [...life.novelLong.chapters,...life.novel.parts]){
  assert.equal(readDocxText(readFileSync(join(profilePath(dir,'@1'),'novel',row.file))),row.label+'\n风吹动指针。')
}
assert.equal(life.novelLong.total,1)
await nextStory()
assert.equal(life.novelLong.bookId,interruptedBook)
assert.equal(life.novelLong.total,2)
if(oldMax===undefined)delete settings.dailyMax;else settings.dailyMax=oldMax
console.log('PASS four-part finish, rollover and standalone microfiction')
assert.equal(plan(api,{...creativeDefaults,fanChance:0},life,{}).cast.length,0)
assert.match(recall(life,'小说写到哪了'),/晚风/)
assert.equal(recall(life,'帮我调试代码'),'')
assert.equal(diary('今天。\n计划：{"wish":"写作","next":"novel"}').next,'novel')
console.log('PASS fictional cast, continuation, ideas, recall, diary')
const controls=await routes['/controls']()
assert.ok(controls.list.every(f=>controls.values[f.key]!==undefined))
assert.ok(Object.keys(controls.templates).every(key=>controls.labels[key]))
assert.equal((await routes['/configure']({patch:{onDemandWarmAt:30}})).ok,false)
assert.ok((await routes['/configure']({patch:{herMbti:'INTJ',checkIntervalHours:16}})).ok)
assert.ok((await routes['/configure']({template:'stageWrap',text:'测试关系{stageName}'})).ok)
assert.match(api.inject({chat,sessionId:'abc'}),/测试关系/)
for(const [kind,original] of [['emotion',life.bond.emotion],['diary',life.entries[0]],['idea',life.ideas[0]]]){
 const body={kind,original,value:{...original,text:'编辑后'}}
 assert.ok((await routes['/edit'](body)).ok)
 assert.equal((await routes['/edit'](body)).ok,false)
}
const hooks=[],effects=[]
let cursor=0,first=true
const react={useState(initial){const i=cursor++;if(first)hooks[i]=initial;return [hooks[i],v=>hooks[i]=typeof v==='function'?v(hooks[i]):v]},useEffect(f){if(first)effects.push(f)}}
const panel=new Function('React','h','ui','call',readFileSync('panel.js','utf8'))(react,(tag,props,...children)=>({tag,props,children}),{Card:'card',Row:'row',Switch:'switch'},async(k,b)=>routes[k](k==='/breeze'&&b?{...b,method:'POST'}:b))
function render(){cursor=0;return panel({toast(){}})}
render();first=false
const cleanups=effects.map(f=>f())
await new Promise(r=>setImmediate(r))
const nav=render().children[0].children[0].flatMap(group=>group.children[1].children[0])
assert.equal(nav.length,18)
assert.ok(JSON.stringify(render()).includes('个人补丁建议'))
{
 const prompt=findNodes(render(),'textarea').find(n=>n.props.readOnly).props.value
 assert.ok(prompt.includes("https://github.com/ChenXingLing/Meanwhile/releases"))
 assert.match(prompt,/等我明确回复/)
 assert.ok(prompt.includes('一键安装.bat')&&prompt.includes('one-click.mjs prepare'))
 for(const id of ["01a","01b","01c","01d","02 Breeze"])assert.ok(prompt.includes(id))
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator')
 let copied=''
 try{
   Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:t=>{copied=t}}}})
   await pressDebug('点我复制提示词让大肥鱼帮你安装')
   assert.equal(copied,prompt)
 }finally{
   if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor)
   else delete globalThis.navigator
 }
}
assert.ok(nav.every(b=>b.props.className.startsWith('ab-tab')))
assert.ok(findNodes(render(),'switch').some(x=>x.props.label==='插件总开关'&&typeof x.props.onChange==='function'))
for(const button of nav){
 button.props.onClick()
 const view=render()
 assert.ok(view.children.at(-1)?.children)
 assert.equal(findNodes(view,'button').filter(b=>b.props['aria-pressed']&&nav.some(n=>n.children.at(-1)===b.children.at(-1))).length,1)
 for(const tag of ['input','select','textarea'])for(const node of findNodes(view,tag))assert.equal(node.props.className,'ab-'+tag)
}
for(const f of cleanups)if(typeof f==='function')f()
console.log('PASS 18 tabs, data edits, stale record rejection, templates and settings',controls.list.length)
let asks=0
api.ask=async()=>{asks++;return JSON.stringify({candidates:[{strategy:'听听对方',kb:1}],guidance:'先确认感受'})}
hub.lastTextOf=()=> '我刚刚是不是说错话了'
const hintTool=table.get('relationship_hint')
const conflictBefore=life.bond.emotion.conflict
hub.lastTextOf=()=> '这只猫好可爱'
const cat=api.inject({chat,sessionId:'abc'})
hub.lastTextOf=()=> '行，你开心就好'
assert.equal(api.inject({chat,sessionId:'abc'}),cat)
assert.match((await hintTool.execute({situation:'tension',deep:true})).message,/别扭/)
assert.equal(life.bond.emotion.conflict,conflictBefore)
await routes['/configure']({patch:{onDemandLight:false,onDemandDeep:false}})
assert.equal(table.has('relationship_hint'),false)
assert.equal((await hintTool.execute()).ok,false)
await routes['/configure']({patch:{onDemandLight:true,onDemandDeep:true}})
let staleAdvisor
for(const stage of ['hate','friend','close_friend','ambiguous','almost_lover','new_lovers','stable_lovers']){
 await routes['/set-stage']({stage})
 const tool=table.get('love_advice')
 assert.equal(!!tool,['ambiguous','almost_lover','new_lovers'].includes(stage),stage)
 assert.doesNotMatch(api.inject({chat,sessionId:'abc'}),/love_advice/)
 if(tool)staleAdvisor=tool
}
assert.equal(asks,0)
assert.equal((await staleAdvisor.execute()).ok,false)
await routes['/set-stage']({stage:'ambiguous'})
assert.equal(build({chat:{kind:'group'},level:'social'}).some(t=>t.name==='love_advice'),false)
const advice=await table.get('love_advice').execute()
assert.match(advice.message,/参考知识/)
assert.equal(asks,1)
const debugAdvice=(await debugRequest('list')).selected
assert.match(debugAdvice.input.system,/军师/)
assert.match(debugAdvice.result,/先确认感受/)
const previewSim=await routes['/debug-preview']({text:hub.lastTextOf()})
assert.equal(previewSim.full,api.inject({chat,sessionId:'abc'}))
const previewOther=await routes['/debug-preview']({text:hub.lastTextOf(),stage:'hate',band:'low'})
assert.notEqual(previewOther.full,previewSim.full)
assert.equal(life.bond.stage,'ambiguous')
await debugRequest('stop')
assert.equal((await debugRequest('clear')).rows.length,0)
console.log('PASS debug diary, advisor, state preview equivalence and isolation')
await routes['/configure']({patch:{advisorEnabled:false}})
assert.equal(table.has('love_advice'),false)
console.log('PASS seven stages, no automatic ask, advice, refs, disable')
api.log.debug=()=>{}
const setBody=patch=>routes['/physiology']({method:'POST',patch})
await setBody({enabled:true,sleepEnabled:true,aiDream:false})
const status=async()=> (await routes['/state']()).bodyStatus
assert.equal(await status(),'清醒')
assert.ok(table.has('real_life_routine'))
assert.equal(build({chat:{kind:'system',chatId:'system:ext-x'},level:'full'}).some(t=>t.name.startsWith('real_life')),false)
{
 const interact=table.get('real_life_interact')
 const run=()=>interact.execute({action:'care',item:'暖宝宝'})
 const check=hub.turnSendersAllOwner
 try{
  for(const users of [undefined,[],['2'],['1','2']]){
   hub.turnSenders=users?()=>users:undefined
   assert.equal((await run()).ok,false)
  }
  hub.turnSenders=()=>['1']
  hub.turnSendersAllOwner=undefined
  assert.equal((await run()).ok,false)
  hub.turnSendersAllOwner=()=>{throw Error('no state')}
  assert.equal((await run()).ok,false)
  hub.turnSendersAllOwner=()=>true
  assert.equal((await run()).ok,true)
 }finally{delete hub.turnSenders;hub.turnSendersAllOwner=check}
}
const routine=table.get('real_life_routine')
const joy=table.get('joy_do')
const info={chatId:'private:1',kind:'out',userText:'好的'}
for(const activity of ['shower','nap']){
 const result=await routine.execute({activity})
 assert.ok(result.ok,result.message)
 assert.match(await status(),/准备/)
 assert.equal((await joy.execute({what:'rest'})).ok,false)
 assert.equal((await routes['/check']()).ok,false)
 assert.match((await routes['/journal/write']()).message,/暂停/)
 hooksBody.activity(info)
 assert.equal(await status(),activity==='nap'?'睡眠':'暂离')
 {
   const config=api.config,previous=ownerLevel
   try{
     ownerLevel='chat'
     api.config=()=>({...config(),allow:{private:['2']}})
     const hint=userId=>api.inject({chat:{kind:'private',userId},sessionId:'abc'})
     assert.ok(hint('1').includes('只输出 [沉默]'))
     assert.ok(hint('2').includes('暂时不便聊天'))
     assert.doesNotMatch(hint('2'),/睡觉|暂离/)
     assert.equal(hint('3'),'')
     assert.equal(api.inject({chat:{kind:'system',noTools:true}}),'')
   }finally{api.config=config;ownerLevel=previous}
 }
 assert.equal(await plugin.wake(),false)
 assert.doesNotMatch(api.inject({chat,sessionId:'abc'}),/测试关系|real_life_/)
 assert.equal(hooksBody.send([{type:'text',data:{text:'test'}}],info),null)
 assert.equal(plugin.outboundQueueCount(),1)
 const change=patch=>routes['/physiology']({method:'POST',patch})
 assert.equal((await change({awayOutboundMode:'drop',replyMissed:false})).settings.replyMissed,false)
 assert.equal(plugin.outboundQueueCount(),0)
 assert.equal(hooksBody.send([{type:'text',data:{text:'dropped'}}],info),null)
 assert.equal(plugin.outboundQueueCount(),0)
 await change({awayOutboundMode:'queue',replyMissed:true})
 await plugin.settleNow()
 assert.equal(await status(),'清醒')
}
{
 const now=Date.now,oldChat=hub.chatLogOf,oldSettings={...settings}
 try{
   let t=Date.parse('2034-03-12T23:30:00+08:00'),requests=[]
   Date.now=()=>t
   settings.diaryAuto=true
   await setBody({timeZone:'Asia/Shanghai',sleepAt:'23:00',wakeAt:'08:00'})
   hub.chatLogOf=day=>day==='2034-03-12'?[{chatId:'private:1',text:'早晨的事情',t:t0-12*3600000}]:[]
   const t0=t
   api.ask=async({text})=>{requests.push(text);return '晚安日记'}
   async function night(){
     assert.ok((await routine.execute({activity:'sleep'})).ok)
     hooksBody.activity(info)
     hooksBody.activity(info)
     await new Promise(r=>setTimeout(r,20))
     assert.equal(await status(),'睡眠')
   }
   const sleepNow=kind=>routes['/body/sleep-now']({method:'POST',kind})
   assert.ok((await sleepNow('nap')).ok)
   assert.equal(requests.length,0)
   await plugin.settleNow()
   assert.ok((await sleepNow('night')).ok)
   await new Promise(r=>setTimeout(r,20))
   assert.equal(await status(),'睡眠')
   assert.equal(requests.length,1)
   assert.match(requests[0],/早晨的事情/)
   t+=3*3600000
   await plugin.settleNow()
   await night()
   assert.equal(requests.length,1)
   t+=6*3600000
   await plugin.settleNow()
   t=t0+86400000
   await night()
   assert.equal(requests.length,2)
   assert.match(requests[1],/手动叫醒/)
   assert.doesNotMatch(requests[1],/早晨的事情/)
   await plugin.settleNow()
   life.entries.splice(0,2)
   delete life.night
   console.log('PASS bedtime, repeated goodnight, midnight wake and next diary')
 }finally{Date.now=now;hub.chatLogOf=oldChat;settings=oldSettings}
}
const before=life.state.doneCount
life.state.lastJoyAt=0
api.ask=async()=>{plugin.applyScenario('pee');return '《不应写入》'}
assert.equal((await joy.execute({what:'novel'})).ok,false)
assert.equal(life.state.doneCount,before)
await plugin.settleNow()
await setBody({enabled:false})
assert.equal(table.has('real_life_routine'),false)
console.log('PASS body transitions, pending/away/sleep, outbox, resume, interrupted writing')
await setBody({enabled:true,aiDream:false,sleepEnabled:true})
life.state.lastJoyAt=0
api.ask=async()=>{plugin.applyScenario('shower');await plugin.settleNow();return '《已过期的回答》'}
assert.equal((await table.get('joy_do').execute({what:'novel'})).ok,false)
assert.equal(await status(),'清醒')
assert.equal(life.state.doneCount,before)
const snapshot=plugin.snapshot()
assert.ok(snapshot.sleepEnabled)
assert.equal((await routes['/state']()).bodySleep,true)
await setBody({sleepEnabled:false})
assert.equal((await routes['/state']()).bodySleep,false)
assert.ok(audit([{type:'request/header',data:{header:{tools:[...table.values()]}}}],'rules').ok)
console.log('PASS late result after return, sleep fallback and integrated tool descriptions')
const gc={kind:'group',groupId:'88',chatId:'group:88'}
const gw={chat:gc,level:'social',sessionId:'g1'}
await setBody({enabled:true,groupEnabled:true,groupLimit:1,groupFeed:true})
settings.scenes.group=2
plugin.applyScenario('starving')
hub.lastTextOf=()=> '机器人，请你喝奶茶'
hub.turnSenders=()=>['12','13']
const [gift]=build(gw)
assert.deepEqual(build(gw).map(t=>t.name),['group_feed','life_recall'])
assert.deepEqual(build({...gw,level:'group-full'}).map(t=>t.name),['group_feed','life_recall'])
assert.equal((await gift.execute({item:'奶茶'})).ok,false)
hub.turnSenders=()=>['12']
for(const line of ['不给你奶茶','请你解释一下奶茶','我在喝奶茶']){
  hub.lastTextOf=()=>line
  assert.equal((await gift.execute({item:'奶茶'})).ok,false)
}
hub.lastTextOf=()=> '请你喝一杯奶茶'
const hunger=plugin.snapshot().hunger
assert.ok((await gift.execute({item:'奶茶'})).ok)
assert.ok(plugin.snapshot().hunger<hunger)
assert.match((await gift.execute({item:'奶茶'})).message,/刚收到/)
hub.turnSenders=()=>['13']
assert.match((await gift.execute({item:'奶茶'})).message,/已经够了/)
life.history.push({at:Date.now(),event:'done',joy:'刷知乎',detail:'私人标题'})
hub.lastTextOf=()=> '今天干嘛了'
assert.match(api.inject(gw),/看问答/)
const publicRecall=build(gw).find(t=>t.name==='life_recall')
assert.equal((await publicRecall.execute({type:'reading'})).ok,false)
assert.doesNotMatch((await publicRecall.execute()).message,/私人标题/)
assert.doesNotMatch((await publicRecall.execute({type:'novel'})).message,/晚风/)
assert.doesNotMatch(api.inject(gw),/私人标题|测试关系|生理期|痛经|洗澡|日记/)
hub.lastTextOf=()=> '小说更新了吗'
assert.match(api.inject(gw),/长篇写了/)
assert.doesNotMatch(api.inject(gw),/晚风|旧时钟|林岚/)
plugin.applyScenario('deep-sleep')
assert.equal(await hooksBody.message({...gc,mentioned:true,userId:'13',text:'快醒醒'}),true)
assert.equal(await status(),'睡眠')
assert.equal((await gift.execute({item:'奶茶'})).ok,false)
await plugin.settleNow()
settings.scenes.group=0
assert.match(api.inject(gw),/【在群里】/)
{
 const save=routes['/group-rules']
 assert.ok((await save({enabled:true,text:'独立群聊测试'})).ok)
 assert.equal(api.inject(gw),'独立群聊测试')
 assert.doesNotMatch(api.inject({chat}),/独立群聊测试/)
 assert.equal(api.inject({chat:{kind:'system'}}),'')
 await save({enabled:false,text:'独立群聊测试'})
 assert.equal(api.inject(gw),'')
 await save({enabled:true,reset:true})
 assert.match(api.inject(gw),/群友复读消息/)
}
assert.deepEqual(build(gw),[])
console.log('PASS group privacy, cooldown, daily cap, sleep and isolation')
const fw={chat:{kind:'private',userId:'12',chatId:'private:12'},level:'social',sessionId:'f12'}
let friends=[12,'1']
api.config=()=>({ownerQQ:'1',ownerLevel:'full',allow:{private:friends}})
await setBody({groupEnabled:false,friendLimit:1})
assert.equal(scene({chat,level:'full'},api.config()),'full')
assert.deepEqual(build(fw).map(t=>t.name),['private_feed','life_recall'])
const [pf]=build(fw)
hub.lastTextOf=()=> '今天干嘛了'
assert.match(api.inject(fw),/看问答/)
assert.doesNotMatch(api.inject(fw),/私人标题|测试关系|痛经|晚风|日记/)
hub.lastTextOf=()=> '请你喝奶茶'
hub.turnSenders=()=>['13']
assert.equal((await pf.execute({item:'奶茶'})).ok,false)
hub.turnSenders=()=>['12']
assert.match((await pf.execute({item:'奶茶'})).message,/刚吃过/)
const giftTime=Date.now
try{Date.now=()=>giftTime()+11*60000; assert.equal((await pf.execute({item:'奶茶'})).ok,true)}finally{Date.now=giftTime}
assert.match((await pf.execute({item:'奶茶'})).message,/刚收到/)
await setBody({friendFeed:false})
assert.deepEqual(build(fw).map(t=>t.name),['life_recall'])
await setBody({friendFeed:true,friendTopics:false})
hub.lastTextOf=()=> '今天干嘛了'
assert.doesNotMatch(api.inject(fw),/看问答/)
plugin.applyScenario('deep-sleep')
assert.equal(await hooksBody.message({...fw.chat,text:'醒醒！'}),true)
assert.equal(await status(),'睡眠')
await plugin.settleNow()
await setBody({friendEnabled:false})
assert.equal(api.inject(fw),'')
assert.deepEqual(build(fw),[])
await setBody({friendEnabled:true})
friends=[]
assert.deepEqual(build(fw),[])
assert.equal(api.inject(fw),'')
console.log('PASS whitelist privacy, sender checks, private cooldown, sleep and independent switches')
import {writeFileSync} from 'node:fs'
import {createSocialReader} from './lib/social-reader.mjs'
const testDir=mkdtempSync(join(tmpdir(),'meanwhile-read-'))
writeFileSync(join(testDir,'accounts.json'),JSON.stringify({tieba:{status:'online'},zhihu:{status:'online'},xhs:{status:'login'}}))
friends=[12]
settings={knowledge:{online:false},enabled:true,scenes:{group:2,friend:1},physiology:{enabled:true,groupFeed:false,friendFeed:false}}
const readPlugin=mod.setup({...api,dataDir:()=>testDir})
env.buildTools=build
const readMount=Function(...Object.keys(env),body+';return mount')(...Object.values(env))
hub.remountAll=()=>{for(const r of [...mounts])readMount(r.agent,r.chat,r.level);return mounts.size}
readPlugin.applyScenario('starving')
readMount(agent,gc,'social')
assert.deepEqual([...table.keys()],['social_read_list','social_read','life_recall'])
assert.ok(audit([header([...table.values()])],'rules').ok)
const readTool=table.get('social_read')
assert.deepEqual(readTool.parameters.properties.site.enum,['tieba','zhihu'])
assert.equal((await readTool.execute({site:'novel'})).ok,false)
await setBody({groupRead_tieba:false})
assert.equal((await readTool.execute({site:'tieba'})).ok,false)
assert.deepEqual(table.get('social_read').parameters.properties.site.enum,['zhihu'])
const [listFriend,readFriend]=build(fw)
assert.ok(audit([header(build(fw))],'tools').ok)
assert.match((await listFriend.execute()).message,/贴吧/)
friends=[]
assert.equal((await readFriend.execute({site:'tieba'})).ok,false)
readPlugin.applyScenario('deep-sleep')
await Promise.resolve()
assert.equal(table.has('social_read'),false)
assert.deepEqual(build(gw),[])
assert.equal((await readTool.execute({site:'zhihu'})).ok,false)
friends=[12]
const mockReader={online:()=>true,ready:()=>true,read:async()=>({ok:true,titles:['本次标题'],detail:'私人信息'})}
const mockLife={pool:[{id:'tieba',on:true}],state:{doneCount:2}}
const mockRead=createSocialReader(api,()=>settings,{readSettings:()=>modRead,ready:()=>true,generation:()=>1},mockReader,mockLife,()=>{},fn=>fn())
const modRead={enabled:true,groupEnabled:true,friendEnabled:true,groupRead:true,friendRead:true,groupRead_tieba:true,friendRead_tieba:true}
const browse=where=>mockRead(where,settings.scenes[where===gw?'group':'friend'])[1].execute({site:'tieba'})
const resultRead=await browse(gw)
assert.match(resultRead.message,/本次标题/)
assert.doesNotMatch(resultRead.message,/私人信息/)
assert.equal((await browse(gw)).ok,false)
assert.equal((await browse(fw)).ok,true)
assert.equal(mockLife.state.doneCount,2)
console.log('PASS social reading mount, rules, site permissions, whitelist, sleep, output and independent cooldown')
import {listQQSessionsAsync,readSessionAsync,requestView} from './lib/debug-session.mjs'
import {mkdirSync} from 'node:fs'
const fakeBase=join(testDir,'.dsh','plugins-data','aurabot')
const fakeSession=join(testDir,'.dsh','sessions','workspace','sample')
for(const folder of [fakeBase,fakeSession])mkdirSync(folder,{recursive:true})
writeFileSync(join(fakeBase,'sessions.json'),JSON.stringify({chats:{'private:1':{sessionId:'sample',preset:'aurabot-full'}}}))
const msg=(type,content,kind)=>({type,data:{message:{content},source:{kind}}})
const logRows=[{type:'turn/start'},msg('system/message','人格'),msg('developer/message','规则'),header([old]),msg('user/message','第一轮'),msg('user/message','注入A','runtime-context'),msg('assistant/message','返回A'),msg('tool/message','工具结果'),header([]),msg('assistant/message','返回B'),{type:'turn/start'},msg('user/message','第二轮'),header([]),msg('user/message','注入B','runtime-context'),msg('assistant/message','返回C')]
const lines=logRows.map(r=>JSON.stringify(r)).join('\n')+'\n{'
writeFileSync(join(fakeSession,'session.v4.jsonl'),lines)
const [mapped]=await listQQSessionsAsync(testDir)
const alt={current:'copy',dataOwner:'main'}
assert.deepEqual(await listQQSessionsAsync(testDir,alt),[])
mkdirSync(join(fakeBase,'persona-data','copy'),{recursive:true})
writeFileSync(join(fakeBase,'persona-data','copy','sessions.json'),JSON.stringify({chats:{'group:2':{sessionId:'sample',preset:'aurabot-group'}}}))
assert.equal((await listQQSessionsAsync(testDir,alt))[0].chatKey,'group:2')
assert.equal((await listQQSessionsAsync(testDir,{...alt,current:'main'}))[0].chatKey,'private:1')
const readLog=await readSessionAsync(mapped.file)
assert.equal(readLog.badLines,1)
const viewLog=i=>requestView(readLog.records,i).detail
assert.equal(viewLog(0).实际工具表[0].name,old.name)
assert.equal(viewLog(0).模型返回[0].text,'返回A')
assert.equal(viewLog(1).本轮输入[0].text,'工具结果')
assert.equal(viewLog(1).模型返回[0].text,'返回B')
assert.deepEqual(viewLog(1).运行时上下文,['注入A'])
assert.deepEqual(viewLog().运行时上下文,['注入B'])
assert.equal(viewLog().系统提示,'人格')
assert.equal(viewLog().模型返回[0].text,'返回C')
assert.throws(()=>requestView([],0))
const repeated=[...logRows,{type:'turn/start'},{type:'step/start'},msg('user/message','第三轮'),{type:'session-log-deepseek/delivery-accepted'},msg('assistant/message','调用'),msg('tool/result','结果'),{type:'step/start'},msg('assistant/message','最终')]
const latest=requestView(repeated)
assert.equal(latest.total,5)
assert.ok(latest.notice)
assert.equal(latest.detail.模型返回[0].text,'最终')
assert.equal(latest.detail.本轮输入[0].text,'结果')
assert.equal(requestView(repeated,3).detail.本轮输入[0].text,'第三轮')
const zlibTest=await import('node:zlib')
if(zlibTest.zstdCompressSync){
  const compressed=join(fakeSession,'session.v4.jsonl.zstd')
  writeFileSync(compressed,zlibTest.zstdCompressSync(Buffer.from(lines)))
  assert.deepEqual((await readSessionAsync(compressed)).records,readLog.records)
  console.log('PASS Zstd')
}
console.log('PASS debug session mapping, partial lines, context, multi-request tools and results')
import {speechGuard,speechSettings} from './lib/speech.mjs'
import {createOutboundQueue} from './lib/body/outbound-queue.mjs'
let clock=1000,attempts=0
const speak=speechGuard(()=>({}),()=>clock)
const timeoutSend=()=>{attempts++;throw Error('timeout')}
await assert.rejects(speak(timeoutSend),/timeout/)
assert.equal(await speak(timeoutSend,'blocked'),'blocked')
assert.equal(attempts,1)
clock+=300000
assert.equal(await speak(timeoutSend,'blocked'),'blocked')
clock+=300000
let release
const running=speak(()=>new Promise(resolve=>{release=resolve}))
clock+=360000
assert.equal(await speak(timeoutSend,'busy'),'busy')
release(null)
await running
assert.equal(await speak(timeoutSend,'cooldown'),'cooldown')
const pauses=[],delivered=[]
const q=createOutboundQueue({nowFn:()=>clock,pause:async ms=>pauses.push(ms)})
for(let i=0;i<6;i++)q.enqueue({chatId:'private:1',note:String(i),message:[{type:'text',data:{text:String(i)}}]})
const flush=()=>q.flush({...speechSettings(),sendFn:async item=>{delivered.push(item.note);return item.note==='3'?null:true}})
assert.equal((await flush()).remaining,4)
assert.equal(pauses.length,1)
assert.ok(pauses.every(ms=>ms>=10000&&ms<=20000))
assert.ok((await flush()).busy)
clock+=60000
assert.equal((await flush()).failed,1)
assert.equal(q.count(),2)
assert.ok((await flush()).busy)
clock+=60000
assert.equal((await flush()).sent,2)
assert.deepEqual(delivered,['0','1','2','3','4','5'])
assert.equal(speechSettings({replayMinSec:12,replayMaxSec:3}).delay(),12000)
assert.equal((await routes['/physiology']()).settings.replayBatch,2)
console.log('PASS proactive timeout, concurrency, cooldown, replay batching, jitter and rejection')
const moduleRoot=join(testDir,'modules-data')
const knowledgeDir=join(moduleRoot,'meanwhile')
mkdirSync(join(moduleRoot,'moegirl'),{recursive:true})
const cachedPage={title:'测试百科',text:'缓存正文',url:'https://zh.moegirl.org.cn/'}
writeFileSync(join(moduleRoot,'moegirl','cache.json'),JSON.stringify({
  'page:测试百科':{at:Date.now(),data:cachedPage},
  'search:测试百科':{at:Date.now(),data:{query:'测试百科',items:[cachedPage]}}
}))
settings={enabled:true,physiology:{enabled:false},scenes:{group:2,friend:2,full:2},knowledge:{deriveTime:'00:00'}}
let deriveTick,modelCalls=0
const kApi={...api,dir:process.cwd(),dataDir:()=>knowledgeDir,
  core:{...api.core,hub:{...hub,remountAll:()=>0}},
  use:k=>k==='memory'?{list:()=>[{id:1,text:'认真对待承诺'}],vector:{model:'test',embed:async xs=>xs.map(()=>[1,0])}}:null,
  every(ms,fn,label){if(label==='每天自动从记忆归纳观点')deriveTick=fn},
  ask:async o=>{modelCalls++;return o.system.includes('个人看法')?'[1]':'[{"text":"承诺值得认真对待","topic":"原则"}]'}}
const kPlugin=mod.setup(kApi)
const kSet=patch=>routes['/knowledge']({method:'POST',patch})
const kInfo=await routes['/knowledge']({})
assert.equal(mod.defaults.knowledge.rerank,false)
assert.equal(mod.defaults.studio.enabled,false)
assert.equal(mod.defaults.userGender,'')
assert.equal(mod.defaults.identityEnabled,false)
assert.equal((await kSet({rerank:true})).ok,true)
const ow={chat,level:'full',sessionId:'own'}
const hintsFor=w=>hooksBody.prompt([{type:'text',text:'测试梗词'}],{...w,sessionId:'session-'+w.sessionId,queryText:'测试梗词'})
const kNames=w=>build(w).map(t=>t.name)
assert.deepEqual(kNames(gw),['moegirl_search','moegirl_page'])
assert.ok(audit([header(build(gw))],'rules').ok)
assert.match((await build(gw)[0].execute({query:'测试百科'})).message,/测试百科/)
assert.match((await build(fw)[1].execute({title:'测试百科'})).message,/缓存正文/)
const oldOnline=build(gw)[0]
await kSet({onlineGroup:false})
assert.equal((await oldOnline.execute({query:'测试百科'})).ok,false)
assert.deepEqual(kNames(gw),[])
assert.equal(kNames(fw).length,2)
if(process.getBuiltinModule){
  assert.deepEqual(kInfo.errors,{})
  const added=await routes['/knowledge/local/add']({method:'POST',title:'测试梗词',text:'本地含义'})
  assert.ok(added.ok,added.message)
  assert.deepEqual(kNames(gw),['search_meme_wiki'])
  assert.match((await build(gw)[0].execute({query:'测试梗词'})).message,/本地含义/)
  assert.match(JSON.stringify(await hintsFor(gw)),/本地含义/)
  settings.scenes.group=1
  assert.ok(audit([header(build(gw))],'tools').ok)
  assert.equal((await hintsFor(gw)).length,1)
  settings.scenes.group=2
}
await debugRequest('start')
await deriveTick()
await deriveTick()
assert.equal(modelCalls,1)
assert.equal((await debugRequest('list')).selected.title,'观点归纳')
assert.equal((await routes['/knowledge/opinions/list']()).items.length,1)
kNames(ow)
assert.match(JSON.stringify(await hintsFor(ow)),/承诺值得认真对待/)
assert.equal((await debugRequest('list')).selected.title,'观点重排')
for(const w of [gw,fw,{...gw,level:'group-full'}]){
  kNames(w)
  assert.match(JSON.stringify(await hintsFor(w)),/承诺值得认真对待/)
}
assert.equal(modelCalls,2)
const scenePreview=(scene,opts={})=>routes['/debug-preview']({scene,text:'测试梗词',...opts})
const uses=async()=>(await routes['/knowledge/opinions/list']()).items[0].usedCount
const usedBefore=await uses()
for(const scene of Object.keys((await routes['/state']()).scenes)){
  const r=await scenePreview(scene)
  assert.ok(r.ok,r.message)
  assert.equal(r.id,scene)
  assert.ok(!r.layers.匹配观点)
  if(!r.mode)assert.deepEqual(r.tools,[])
  if(['group','ownerGroup','friend'].includes(scene)){
    assert.ok(r.opinions)
    assert.equal(r.full.includes('【在群里】'),scene!=='friend')
    assert.doesNotMatch(r.full,/关系阶段/)
    assert.deepEqual(r.tools.map(t=>t.name),kNames(scene==='friend'?fw:gw))
    assert.match((await scenePreview(scene,{match:true})).full,/承诺值得认真对待/)
  }
}
assert.equal(await uses(),usedBefore)
assert.equal(modelCalls,2)
const lastBeforePreview=(await routes['/state']()).lastBuild
await scenePreview('full')
assert.deepEqual((await routes['/state']()).lastBuild,lastBeforePreview)
assert.ok((await scenePreview('full',{stage:'ambiguous'})).tools.some(t=>t.name==='love_advice'))
assert.ok(!(await scenePreview('full',{stage:'friend'})).tools.some(t=>t.name==='love_advice'))
await kSet({opinionsGroup:false})
kNames(gw)
assert.doesNotMatch(JSON.stringify(await hintsFor(gw)),/承诺值得认真对待/)
assert.equal((await scenePreview('group',{match:true})).opinions,false)
assert.equal((await scenePreview('friend')).opinions,true)
await kSet({opinionsFriend:false,opinionsGroup:true})
assert.equal((await scenePreview('friend')).opinions,false)
assert.equal((await scenePreview('ownerGroup')).opinions,true)
settings.scenes.group=1
assert.equal((await scenePreview('group',{match:true})).opinions,false)
settings.scenes.group=2
console.log('PASS all scene previews, advisor stages, opinion switches and unchanged usage')
const removedTool=build(fw).find(t=>t.name==='moegirl_search')
friends=[]
assert.equal((await removedTool.execute({query:'测试百科'})).ok,false)
assert.equal((await hintsFor(fw)).length,1)
assert.deepEqual(kNames({...ow,chat:{...chat,noTools:true}}),[])
assert.equal((await hintsFor(ow)).length,1)
assert.equal((await kSet({deriveTime:'25:00'})).ok,false)
assert.equal((await routes['/knowledge/opinions/del']({method:'GET'})).ok,false)
assert.equal((await routes['/knowledge/opinions/derive']({method:'POST',headers:{'sec-fetch-site':'cross-site'}})).ok,false)
await setBody({enabled:true,friendEnabled:true,friendFeed:true,dietEnabled:true})
kPlugin.applyScenario('starving')
const simulatedFriend=await scenePreview('friend')
assert.ok(simulatedFriend.tools.some(t=>t.name==='private_feed'))
assert.doesNotMatch(simulatedFriend.full,/生理期|痛经|关系阶段/)
assert.deepEqual(friends,[])
assert.deepEqual(kNames(fw),[])
kPlugin.applyScenario('deep-sleep')
assert.equal((await scenePreview('group',{match:true})).opinions,false)
assert.ok(!kNames(ow).includes('moegirl_search'))
assert.equal((await hintsFor(ow)).length,1)
console.log('PASS knowledge scopes, cached search/page, automatic opinions, debug, whitelist and sleep')
import {inspectPrompt,inspectView,inspectCall} from './lib/prompt-check.mjs'
const exampleRule='需要确认最近的聊天内容时必须调用 recall_history 查询历史。'
const scanView={index:1,total:2,detail:{
  系统提示:exampleRule,开发者提示:exampleRule,运行时上下文:['必要时调用 joy_do 处理'],
  历史消息:[{role:'user',text:'love_advice'}],本轮输入:[{role:'user',text:'qq_missing'}],
  实际工具表:[{type:'function',function:{name:'joy_do',description:'执行活动'}},{name:'joy_do',description:'执行活动'}],
  模型返回:[{text:'moegirl_search'.repeat(1000)}]
}}
const baseline={at:123,names:['joy_do','joy_list']}
const checked=inspectView(scanView,baseline)
assert.equal(checked.baseline,123)
assert.ok(checked.issues.some(x=>x.source==='构建对照'&&x.needle==='joy_list'))
assert.ok(checked.issues.some(x=>x.reason.includes('名称重复')))
assert.ok(checked.issues.some(x=>x.reason.includes('重复规则')))
assert.ok(checked.issues.some(x=>x.before+x.needle+x.after===exampleRule&&x.needle==='recall_history'))
assert.ok(!checked.issues.some(x=>['love_advice','qq_missing','moegirl_search'].includes(x.needle)))
assert.equal(checked.total,checked.parts.reduce((s,x)=>s+x[1],0))
assert.ok(checked.total>0&&checked.total<500)
assert.ok(checked.parts.some(([k])=>k==='工具 · 生活'))
assert.equal(inspectView({...scanView,index:0},baseline).baseline,undefined)
const noTable=inspectView({index:0,total:1,detail:{系统提示:'调用 joy_do',实际工具表:'未记录'}},baseline)
assert.equal(noTable.known,false)
assert.equal(noTable.count,0)
assert.equal(inspectPrompt({layers:{语气:'调用 joy_do'},tools:[]}).count,1)
assert.equal(inspectPrompt({mode:2,tools:[{name:'social_read',description:'浏览'}]}).count,1)
assert.equal(inspectPrompt({mode:1,tools:[{name:'social_read',description:'浏览'}]}).count,0)
assert.equal(inspectCall({system:'你好',text:'测试',temperature:1}).total,4)
assert.ok((await scenePreview('group')).check.known)
console.log('PASS lightweight audit, tool discrepancies, duplicate rules, highlights, estimates and missing evidence')
function findNodes(node,tag){
  if(Array.isArray(node))return node.flatMap(x=>findNodes(x,tag))
  if(!node||typeof node!=='object')return []
  return [...(node.tag===tag?[node]:[]),...findNodes(node.children,tag)]
}
function pressDebug(label){
  const button=findNodes(render(),'button').find(n=>n.children.includes(label))
  assert.ok(button,label)
  return button.props.onClick()
}
pressDebug('关系')
assert.match(JSON.stringify(render()),/关系提示词/)
pressDebug('语音')
await pressDebug('重新读取')
for(const name of ['基础','模型','音色','演绎试听','运行记录']){pressDebug(name);render()}
pressDebug('用量')
hooks[hooks.length-8]=await routes['/usage']({method:'POST',days:1})
assert.ok(JSON.stringify(render()).includes('功能明细'))
pressDebug('创作')
await pressDebug('刷新作品')
for(const name of ['小说','画室','分享','生图引擎','作品库']){pressDebug(name);render()}
pressDebug('米缸')
await pressDebug('刷新米缸')
assert.ok(findNodes(render(),'button').some(n=>n.children.includes('保存米缸设置')))
pressDebug('原生联动')
await pressDebug('刷新联动状态')
assert.ok(findNodes(render(),'button').some(n=>n.children.includes('快速复制人格')))
pressDebug('调试')
pressDebug('诊断')
assert.match(JSON.stringify(render()),/最近一次主人私聊注入/)
if(process.env.MEANWHILE_TEST_EXTRAS==='1'){
 pressDebug('试运行对话')
 assert.ok(findNodes(render(),'button').some(n=>n.children.includes('重新检查')))
}else{
 assert.ok(!findNodes(render(),'button').some(n=>n.children.includes('试运行对话')))
 assert.equal(routes['/trial'],undefined)
}
pressDebug('状态预览')
settings={enabled:false,scenes:{full:0}}
kPlugin.applyScenario('starving')
const realistic=await scenePreview('full')
assert.equal(realistic.reasons.length,2)
const combo=await scenePreview('full',{switches:'enabled'})
assert.equal(combo.simulated,true)
assert.ok(combo.tools.some(t=>t.name==='real_life_status'))
assert.ok(combo.layers.体感)
assert.ok(combo.full.length>0)
assert.ok(combo.check.total>0)
assert.deepEqual(settings,{enabled:false,scenes:{full:0}})
assert.deepEqual(kNames(ow),[])
assert.equal((await routes['/state']()).enabled,false)
console.log('PASS disabled master and scene, body and prompt restored in preview only')
const debugLayers={语气:'请调用 joy_do 进行处理'}
routes['/debug-preview']=async()=>({ok:true,id:'group',mode:2,tools:[],layers:debugLayers,full:debugLayers.语气,check:inspectPrompt({layers:debugLayers,tools:[]})})
await pressDebug('生成预览')
assert.ok(findNodes(render(),'mark').filter(n=>n.children.includes('joy_do')).length>=2)
assert.ok(findNodes(render(),'progress').length)
console.log('PASS panel renders highlighted evidence, original source and token bars')
// Mount the nested component with loaded data, outside the parent panel scope.
{
 const values=['权限',{errors:{},manual:[],importing:{},moe:{},op:{items:[]}},{}]
 const child=new Function('React','h','ui','call',readFileSync('panel.js','utf8').replace('return function Panel(', 'return KnowledgePanel; function Panel('))(
   {useState(v){return [values.length?values.shift():v,()=>{}]},useEffect(){}},
   (tag,props,...children)=>({tag,props,children}),{},()=>{})
 const view=child({toast(){}})
 assert.ok(findNodes(view,'button').some(n=>n.children.includes('观点库')))
 console.log('PASS loaded knowledge panel')
}
{
  const {nativeLinks,copyPersona}=await import('./lib/native.mjs')
  const {DatabaseSync}=await import('node:sqlite')
  const {mkdirSync}=await import('node:fs')
  const temp=mkdtempSync(join(tmpdir(),'meanwhile-v7-'))
  mkdirSync(join(temp,'personas'))
  const original=new DatabaseSync(join(temp,'memory.sqlite'))
  original.exec('PRAGMA journal_mode=WAL; CREATE TABLE events(id INTEGER); INSERT INTO events VALUES(1)')
  const config={ownerQQ:'123',persona:{current:'demo',dataOwner:'demo'}}
  const copy=await copyPersona(temp,config,{id:'demo',name:'demo',body:'性格开朗'})
  const db=new DatabaseSync(join(temp,'persona-data',copy.id,'memory.sqlite'))
  assert.equal(db.prepare('SELECT count(*) n FROM events').get().n,1)
  db.exec('INSERT INTO events VALUES(2)')
  assert.equal(original.prepare('SELECT count(*) n FROM events').get().n,1)
  db.close();original.close()
  const state={history:[],pool:[{name:'写小说',id:'novel'}],state:{perJoy:{}}}
  const local={enabled:true,recallLife:true,native:{moodCap:2}}
  let ready=false,delta=0,mem=0
  const port={},service={state:()=>({emotionTop:{key:'curious',value:0.7,label:'好奇'}}),nudge:d=>delta+=d,addEvent:()=>mem++}
  const native=nativeLinks({route:(k,f)=>port[k]=f,config:()=>config,core:{hub:{}},use:()=>service,proactive:{statusOf:()=>({state:'sent'})}},()=>local,state,()=>{},{ready:()=>ready,enabled:()=>true})
  assert.ok(native.pauseNative())
  ready=true
  assert.ok(!native.pauseNative())
  assert.ok(native.rank({id:'wiki'},{weight:1,why:''}).weight>1)
  for(let i=0;i<2;i++){
    const entry={event:'done',at:Date.now(),joy:'写小说',detail:'隐私',pending:true}
    native.event(entry);state.history.push(entry)
  }
  assert.equal(delta,2)
  assert.equal(native.publicLife,undefined)
  assert.match(native.purposeLife(),/小说/)
  native.memory('护理');native.memory('护理')
  assert.equal(mem,1)
  state.delegation={at:Date.now(),id:'a',scope:native.scope(),joy:'novel'}
  native.settle()
  assert.ok(native.pauseNative())
  config.persona.current=copy.id
  assert.equal(native.purposeLife(),'')
  assert.equal((await port['/native']()).ok,true)
  console.log('PASS v7 scoped materials, cooldown, delegation, mood cap, care deduplication and independent SQLite WAL copy')
}

