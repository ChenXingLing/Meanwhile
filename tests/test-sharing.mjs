import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {dailySharing,pickChat,chatAllowed} from './lib/sharing.mjs'
import {cleanEntry} from './lib/knowledge/moe-local.mjs'
import {dayNotes} from './lib/daybook.mjs'
import {studio} from './lib/studio.mjs'
import {inspectView} from './lib/prompt-check.mjs'
assert.equal(cleanEntry('== 标题 ==\r\n正文\n\n下一段'),'标题 正文 下一段')
const check=inspectView({notice:'推断',detail:{系统提示:'仅测试','此前工具表（参考）':[{name:'old'}]}})
assert.ok(check.total>0&&!check.known)
const dir=mkdtempSync(join(tmpdir(),'lp-share-'))
const host={enabled:true,ownerQQ:'1',allow:{groups:['2'],private:['1','3']},group:{quietHours:[0,0],maxPerHour:1},diary:{enabled:true}}
const cfg={enabled:true,autoLife:true,shareGapMin:60,shareChance:10,groupShareChance:60,friendShareChance:80,studio:{space:true,spaceHour:0}}
const life={state:{perJoy:{rest:{}}}},log=[],messages=[],posts=[]
const body={readSettings:()=>({enabled:true,groupEnabled:true,friendEnabled:true,groupTopics:true,friendTopics:true}),ready:()=>true,generation:()=>1}
const links={scope:()=>'one',recent:()=>false,sent(){}}
const journal={shareFactor:()=>1,mood:()=>({band:'warm'})}
let tick,route,calls=0
const api={config:()=>host,onDispose(){},lifeSpeechGuard:f=>f(),core:{http:{body:b=>b},hub:{chatLogOf:()=>log}},
 sendText:(...args)=>{messages.push(args);return true},background:(n,f)=>f(),every:(ms,f)=>tick=f,route:(k,f)=>route=f,
 rice:{economy:()=>false},think:async prompt=>{calls++;assert.doesNotMatch(prompt,/秘密正文/);return JSON.stringify({id:2})},
 use:()=>({post:(text,o)=>{o.beforeSend();posts.push(text);return {ok:true}}})}
try{
 assert.equal(pickChat(api,cfg,links,body,1,()=>0.05),'private:3')
 cfg.friendShareChance=0
 assert.equal(pickChat(api,cfg,links,body,1,()=>0.05),'group:2')
 log.push({chatId:'group:2',who:'bot',t:Date.now()-120000})
 assert.equal(chatAllowed(api,links,'group:2'),false)
 assert.equal(pickChat(api,cfg,links,body,1,()=>0.05),'private:1')
 log.length=0
 cfg.shareChance=0;cfg.groupShareChance=100
 const share=dailySharing(api,()=>cfg,life,links,journal,()=>true,body,()=>{})
 await share({id:'rest'},'发呆')
 await share({id:'rest'},'不重复')
 assert.deepEqual(messages,[['group:2','发呆',{proactive:true}]])
 const art=studio(api,()=>cfg,life,dir,body,links,journal,()=>{},()=>{})
 const book={bookId:'test',title:'星星',parts:[]}
 for(const n of [1,2]){
   const at=Date.now()+n
   book.parts.push({at})
   art.chapter(book,false,'秘密正文'+n+'。'.repeat(300),n,at)
 }
 art.finish(book)
 const [second,first]=(await route({})).works
 const id=first.id
 const viewSecond=async()=>(await route({method:'POST',action:'view',id:second.id})).work
 assert.equal((await viewSecond()).spaceText,'')
 const {work}=await route({method:'POST',action:'view',id})
 assert.doesNotMatch(work.caption,/秘密正文/)
 assert.match(work.spaceText,/第1段\n秘密正文1/)
 assert.doesNotMatch(work.spaceText,/秘密正文2/)
 await tick();assert.equal(calls,0)
 life.state.lastShareAt=0
 await tick();life.state.lastShareAt=0;await tick()
 assert.equal(calls,1);assert.deepEqual(posts,[work.spaceText])
 const next=await viewSecond()
 assert.match(next.spaceText,/第2段（完结）\n秘密正文2/)
 assert.doesNotMatch(next.spaceText,/秘密正文1/)
 assert.equal((await route({method:'POST',action:'view',id})).work.spaceText,'')
 const realNow=Date.now
 try{
   Date.now=()=>realNow()+61*60000
   assert.equal((await route({method:'POST',action:'share',to:'空间',id:second.id})).ok,true)
   assert.deepEqual(posts,[work.spaceText,next.spaceText])
   assert.equal((await viewSecond()).spaceText,'')
 }finally{Date.now=realNow}
 const viewByHeading=async heading=>{
   const row=(await route({})).works.find(x=>x.heading===heading)
   return (await route({method:'POST',action:'view',id:row.id})).work.spaceText
 }
 art.chapter({title:'潮',bookId:'four',format:'four'},true,'海潮起。',1,Date.now()+20)
 art.chapter({title:'雨',bookId:'micro',format:'micro'},false,'雨停了。',1,Date.now()+21)
 assert.equal(await viewByHeading('【长篇（待续）】潮 第1章'),'【长篇（待续）】潮 第1章\n海潮起。')
 assert.equal(await viewByHeading('【短篇】雨'),'【短篇】雨\n雨停了。')
 const folder=join(dir,'dream'),id2='00000000-0000-0000-0000-000000000001'
 mkdirSync(join(folder,'art'),{recursive:true})
 const idea={scope:'one',source:'dream',at:Date.now(),text:'梦见蓝色月亮'}
 const drawing={id:id2,at:idea.at,scope:'one',image:true,done:true,ideaAt:idea.at,ideaSource:'dream',check:'PASS',title:'蓝月亮'}
 writeFileSync(join(folder,'art','works.json'),JSON.stringify({works:[drawing],attempts:[]}))
 writeFileSync(join(folder,'art',id2+'.png'),'mock')
 let pictures
 api.think=async prompt=>{
   assert.match(prompt,/梦见蓝色月亮/)
   assert.doesNotMatch(prompt,/其他人格/)
   return JSON.stringify({id:2,text:'昨晚梦见蓝色月亮～',picture:true})
 }
 api.use=()=>({post:(text,o)=>{o.beforeSend();pictures=o.images;return {ok:true}}})
 studio(api,()=>cfg,{state:{},ideas:[idea,{...idea,scope:'two',text:'其他人格'}]},folder,body,links,journal,()=>{},()=>{})
 await tick()
 assert.deepEqual(pictures,['base64://'+Buffer.from('mock').toString('base64')])
 assert.equal(idea.spaceUsed,true)
 const events=['tieba','reflect','paint','snack'].map(activity=>({activity,at:Date.now(),scope:'one',event:'done',detail:'私密内容',reflection:'私人感受'}))
 const notes=dayNotes({history:[...events,{...events[0],detail:'摘要内容',reflection:'感想内容',material:'不传原文',opinion:'新观点'}]},'one',()=>true,
   {events:['进食','自主加餐','测试预设'].map(tag=>({at:events[3].at,tag,text:'重复加餐或测试'}))})
 assert.match(notes,/摘要内容.*感想内容.*新观点/)
 assert.doesNotMatch(notes,/不传原文|重复加餐或测试/)
 const daily={state:{},history:[...events,{...events[0],scope:'two',activity:'wiki'}]}
 let publicText
 api.think=async prompt=>{
   assert.match(prompt,/纯日常/)
   assert.doesNotMatch(prompt,/私密内容|私人感受|翻了百科/)
   return JSON.stringify({id:2,text:'私密内容',items:[1,2],picture:true})
 }
 api.use=()=>({post:(text,o)=>{o.beforeSend();assert.deepEqual(o.images,[]);publicText=text;return {ok:true}}})
 studio(api,()=>cfg,daily,join(dir,'daily'),body,links,journal,()=>{},()=>{})
 await tick()
 assert.equal(publicText,'今天逛了贴吧，还画了会儿画。')
 cfg.studio={...cfg.studio,dailySpace:false,groups:'2',owner:false,draft:100}
 const news=studio(api,()=>cfg,{state:{}},join(dir,'news'),body,links,journal,()=>{},()=>{})
 news.chapter({title:'保密书名'},false,'秘密正文',1,Date.now())
 await tick()
 assert.equal(messages.length,2)
 assert.doesNotMatch(messages.at(-1)[1],/保密书名|秘密正文/)
 console.log('PASS dream pairing, persona isolation, anonymous group news')
 console.log('PASS inferred checks, channel selection, group limit, proactive send, cooldown, serial chapters and daily dedup')
}finally{rmSync(dir,{recursive:true,force:true})}
