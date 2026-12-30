import {studio,artSubjects,pickArt,artBrief,artLoras} from './lib/studio.mjs'
import {stripMetadata} from './lib/paint.mjs'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
const ideas=['read','review','dream','diary'].map(source=>({at:Date.now(),text:source,source}))
const pages=['第1章','第2章'].map(kind=>({kind,book:'小说',text:'章节'}))
const options=artSubjects({readArt:50,diaryArt:50,cover:50,illustrate:25},{ideas},pages,7)
assert.deepEqual(options.map(x=>x[2].length),[1,2,1,1])
for(const [index,type] of ['阅读灵感','日记灵感','封面','插画'].entries()){
 let n=0
 assert.equal(pickArt(options,()=>n++===index?.9:.1).type,type)
}
assert.equal(pickArt(artSubjects({readArt:0,diaryArt:0},{ideas},[],7)),null)
assert.equal(pickArt(options,()=>.5).type,'阅读灵感')
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=','base64')
const raw=Buffer.concat([png.subarray(0,8),Buffer.from('00000004744558746162636400000000','hex'),png.subarray(8)])
assert.deepEqual(stripMetadata(raw),png)
const dir=mkdtempSync(join(tmpdir(),'meanwhile-art-'))
const original=global.fetch
let route,tick,checks=0,graphs=[],sent=[],busy=false
global.fetch=async(url,options)=>{
 const path=new URL(url).pathname
 if(path==='/queue')return Response.json({queue_running:busy?[1]:[],queue_pending:[]})
 if(path==='/prompt'){graphs.push(JSON.parse(options.body).prompt);return Response.json({prompt_id:'mock'})}
 if(path==='/history/mock')return Response.json({mock:{outputs:{9:{images:[{filename:'x.png',type:'temp'}]}}}})
 if(path==='/view')return new Response(raw)
 return Response.json({})
}
import {plan,brief,creativeDefaults} from './lib/creative.mjs'
const config={enabled:true,group:{quietHours:[0,0]},ownerQQ:'1',allow:{groups:['2']},diary:{enabled:true}}
const settings={enabled:true,autoLife:true,shareGapMin:60,studio:{enabled:true,localKrea:true,autoStart:false,cover:100,draft:0,done:100,groups:'',space:true,spaceOriginal:false}}
const api={config:()=>config,onDispose(){},log:{warn(){},info(){}},every:(ms,f)=>tick=f,route:(k,f)=>route=f,
 core:{http:{body:b=>b}},rice:{economy:()=>false},lifeSpeechGuard:f=>f(),use:()=>({post:async(t,o)=>{o.beforeSend();sent.push(o.images);return {ok:true}}}),
 ask:async()=>++checks===1?'FAIL 多余的手臂':'PASS',think:async prompt=>{assert.doesNotMatch(prompt,/说话打字习惯/);assert.match(prompt,/心情：warm/);assert.match(prompt,/浪花/);return '海上\na fictional whale\n海风很温柔'},sendSegments:async(to,segs)=>{sent.push([to,segs]);return true}}
const book={title:'海上',parts:[{at:Date.now(),text:'浪花'}]}
const life={novel:book,state:{}}
try{
 const art=studio(api,()=>settings,life,dir,{enabled:()=>false,ready:()=>true,generation:()=>1},{scope:()=>'a',persona:()=>'【说话打字习惯】',recent:()=>false},{mood:()=>({band:'warm'}),shareFactor:()=>1},()=>{},()=>{})
 art.chapter(book,false,'浪花',1,book.parts[0].at)
 assert.equal(art.ready(),true)
 assert.match(art.paint().detail,/封面/)
 assert.equal(art.ready(),false)
 for(let i=0;i<65&&art.busy();i++)await delay(100)
 const list=await route({})
 assert.equal(list.error,'')
 assert.equal(list.requests,2);assert.equal(list.count,1)
 assert.equal(graphs.length,2);assert.equal(checks,2)
 assert.notEqual(graphs[0][7].inputs.seed,graphs[1][7].inputs.seed)
 for(const graph of graphs){
   assert.doesNotMatch(JSON.stringify(graph),/@self/)
   assert.equal(Object.values(graph).filter(n=>n.class_type==='LoraLoaderModelOnly').length,5)
 }
 const chain='@self Krea2\\character.safetensors:0.6\nstyle:1'
 assert.equal(artLoras(chain,artBrief('<self>1</self>').self),chain.slice(6))
 assert.equal(artLoras(chain,artBrief('<self>0</self>').self),'style:1')
 const id=list.works[0].id
 const call=(action,args={})=>route({method:'POST',action,id,...args})
 const w=(await call('view')).work
 assert.equal(art.recall('novel','group','2').length,0)
 assert.match(art.recall('painting','owner')[0].note,/fictional whale/)
 assert.doesNotMatch(w.caption,/浪花/);assert.equal(w.check,'PASS');assert.equal(w.text,'浪花');assert.deepEqual(w.targets,['private:1'])
 await tick();assert.equal(sent.length,0)
 assert.equal((await call('share',{to:'group:2'})).ok,false)
 art.finish(book)
 api.lifeSpeechGuard=(run,skipped)=>skipped
 await tick()
 assert.equal((await call('view')).work.pending,true)
 api.lifeSpeechGuard=f=>f()
 await tick();assert.equal(sent[0][0],'private:1');assert.equal(sent[0][1][1].data.file,'base64://'+png.toString('base64'))
 settings.studio.groups='2,3'
 await call('edit',{title:w.title,done:true,public:true})
 assert.equal(art.recall('novel','friend')[0].text,'浪花')
 assert.equal(art.recall('painting','group','2')[0].note,'')
 assert.equal(art.recall('painting','group','3').length,0)
 assert.deepEqual((await call('view')).work.targets,['private:1','group:2','空间'])
 assert.equal((await call('share',{to:'空间'})).ok,false)
 const realNow=Date.now
 try{
   Date.now=()=>realNow()+61*60000
   assert.equal((await call('share',{to:'空间'})).ok,true)
   assert.equal(sent[1][0],sent[0][1][1].data.file)
   Date.now=()=>realNow()+122*60000
   assert.equal((await call('share',{to:'group:2'})).ok,true)
   assert.equal(sent[2][0],'group:2')
 }finally{Date.now=realNow}
 settings.studio.enabled=false
 delete settings.studio.spaceOriginal
 await call('edit',{title:w.title,done:true,public:false})
 assert.deepEqual((await call('view')).work.targets,['private:1'])
 await call('edit',{title:w.title,done:false,public:true})
 assert.deepEqual((await call('view')).work.targets,['private:1','group:2'])
 config.allow.groups.push('3')
 const pick=groups=>{
   const people=groups.map((ids,i)=>({qq:String(i+10),name:'甲',groups:ids.map(id=>({id}))}))
   return plan({config:()=>config,use:()=>({personaGraph:()=>({nodes:people}),personaOverview:()=>people})},
     {...creativeDefaults,fanChance:100,castMin:2,castMax:2},{},{})
 }
 assert.equal(pick([['2'],['3']]).sourceGroup,'')
 assert.equal(pick([['2','3'],['2','3']]).sourceGroup,'')
 const seed=pick([['2','3'],['2']])
 assert.equal(seed.sourceGroup,'2')
 assert.ok(!brief(seed).includes('sourceGroup'))
 for(const p of [seed,{cast:seed.cast}]){
   const at=Date.now()+(p.sourceGroup?0:1000)
   art.chapter({title:'同人',plan:p},false,'测试',1,at)
   const fid=(await route({})).works[0].id
   const view=async()=> (await call('view',{id:fid})).work.targets
   settings.studio.spaceFan=false
   await call('edit',{id:fid,title:'同人',done:true,public:true})
   assert.equal(art.recall('novel','friend').some(x=>x.title==='同人'),false)
   assert.equal(art.recall('novel','group','2').some(x=>x.title==='同人'&&x.at===at),!!p.sourceGroup)
   assert.equal(art.recall('novel','group','3').some(x=>x.title==='同人'),false)
   assert.deepEqual(await view(),p.sourceGroup?['group:2']:[])
   assert.equal((await call('share',{id:fid,to:'group:3'})).ok,false)
   settings.studio.spaceFan=true
   assert.ok((await view()).includes('空间'))
   await call('edit',{id:fid,title:'同人',done:false,public:true})
   assert.ok(!(await view()).includes('空间'))
 }
 config.debug=true;assert.deepEqual((await call('view')).work.targets,[])
 let calls=0
 const gen={enabled:()=>true,generate:async(p,o)=>{calls++;assert.equal(p,'portrait');assert.equal(o.count,1);return raw}}
 const openNative=()=>studio({...api,use:key=>key==='imagegen'?gen:null},()=>({...settings,joyDebug:true,studio:{enabled:true,localKrea:false,requestLimit:2}}),life,join(dir,'native'),{ready:()=>true,generation:()=>1},{scope:()=>'a'},{},()=>{},()=>{})
 const native=openNative()
 assert.equal((await call('draw',{prompt:'portrait <self>1</self>'})).ok,true)
 for(let i=0;i<30&&native.busy();i++)await delay(10)
 const info=await route({})
 assert.equal(info.error,'')
 const preview=(await call('view',{id:info.works[0].id})).work
 assert.equal(preview.engine,'AuraBot');assert.equal(preview.self,true)
 assert.equal(preview.src,'data:image/png;base64,'+png.toString('base64'))
 assert.equal(calls,1);assert.equal(graphs.length,2)
 assert.equal(info.requests,1)
 gen.generate=async()=>{calls++;throw Error('mock failure')}
 assert.equal((await call('draw',{prompt:'test'})).ok,true)
 for(let i=0;i<30&&native.busy();i++)await delay(10)
 assert.equal((await route({})).requests,2)
 assert.match(native.blocked(),/生图请求额度/)
 assert.equal((await call('draw',{prompt:'test'})).ok,false)
 assert.equal(calls,2)
 assert.match(openNative().blocked(),/生图请求额度/)
 gen.enabled=()=>false;assert.match(native.blocked(),/原生生图未就绪/)
 console.log('PASS native routing and self tags')
 console.log('PASS local graph, redraw, PNG privacy, work preview, completion, channels and cooldown')
}finally{global.fetch=original;rmSync(dir,{recursive:true,force:true})}
