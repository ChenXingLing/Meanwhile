import {Readable} from 'node:stream'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import net from 'node:net'
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {WebSocketServer} from 'ws'
import YAML from 'yaml'
const original=net.Socket.prototype.connect
net.Socket.prototype.connect=function(...args){
 const a=Array.isArray(args[0])?args[0][0]:args[0]
 const addr=a?.host??args[1]; if(addr!=='127.0.0.1'||![ws.address().port,http.address().port].includes(Number(a?.port??a))){console.log('blocked',addr);throw Error('blocked')}
 return original.apply(this,args)
}
globalThis.WebSocket=class extends WebSocket{constructor(url){super(url);console.log('ws',url);this.addEventListener('error',e=>console.log('ws error',e.error))}}
const {boot}=await import('@deepseek-ai/dsh-app-boot')
const dir=import.meta.dirname,host=process.env.BENCH_HOST||resolve(dir,'../host/package')
const read=p=>fs.readFileSync(p,'utf8')
const save=(p,val)=>fs.writeFileSync(p,JSON.stringify(val,null,2))
const ws=new WebSocketServer({host:'127.0.0.1',port:0})
await once(ws,'listening')
const bot=99000001,owner=99000002
let tag=randomUUID(),call='call_123'

const id=process.env.CASE, phase=process.env.PHASE
const feedCases={
 feedPast:'昨天给大肥鱼买了杯奶茶，回家才发现忘拿吸管了，笑死。',
 feedOther:'我在游戏里给大肥鱼送礼物呢，给大肥鱼一块蛋糕。大肥鱼是我的宠物名。'
}
let group=['group','outside','privacy','feedPast'].includes(id), social=group||id==='friend'||id==='feedOther'
const denied=['stranger','outside'].includes(id)
let uid=social?99000003:id==='stranger'?99000004:owner
const gid=id==='outside'?99000006:99000005
const dataDir=process.env.AURABOT_DATA_DIR
const routes=new Map(), checks=[]
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const record=(kind,obj)=>fs.appendFileSync('trace.jsonl',JSON.stringify({time:Date.now(),phase,kind,obj})+'\n')
const verify=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)}
let speech=0
let recallPeriod='今天'
let lastBubble=0,answers=0
let step=0, tools=[], sends=0, main=0, personal=0, resultText='', output=false
const playback=process.env.REPLAY==='1'?JSON.parse(read('replay.json')).filter(r=>r.phase===phase):null
const {signature}=await import(process.env.TAPE_MODULE)
function finish(){
 if(playback?.length)throw Error('Unused responses '+playback.length)
 save(phase==='seed'?'seed.json':'verified.json',{id,tag,checks,tools,main,personal,sends,resultText})
 console.log('PASS',id,phase)
 process.exit(0)
}
function fail(e){console.error(e);process.exit(1)}
const bridge=!!process.send
const watchdog=setTimeout(()=>fail('timeout '+step),30000)
if(bridge)process.once('disconnect',()=>fail('评估器已断开'))

// Invoke the registered AuraBot panel handlers in-process without opening a panel port.
async function panelRequest(path,body,{method='POST',ip='127.0.0.1',headers={},chunks}={}){

 const url='/aurabot/api'+(path.startsWith('/persona')?'':'/ext/meanwhile')+path
 const req=Object.assign(Readable.from(chunks??[Buffer.from(JSON.stringify(body))]),{
   url,method,socket:{remoteAddress:ip},headers:{
     host:'127.0.0.1',origin:'http://127.0.0.1','sec-fetch-site':'same-origin','content-type':'application/json',...headers
   }
 })
 let response
 const res={setHeader(){},writeHead(){},end(v){response=String(v)}}
 await (routes.get(url)??routes.get('/aurabot/api'))(req,res)
 return {status:res.statusCode,value:JSON.parse(response)}
}
async function panel(path,body={},allowed=true){
 const {value}=await panelRequest(path,body)
 record('panel',{path,body,value})
 if(allowed&&value.ok!==true)throw Error(path+' '+response.slice(0,220))
 return value
}
const isNovel=['novel','noMemory'].includes(id)
const story=JSON.parse(process.env.STORY)
const marker=id==='chain'?'PRIVATE_DIARY_A_001':'纸船漂过蓝色的桥'
const RealDate=Date
let offset=0
function advance(minutes){
 offset+=minutes*60000
 record('clock',{minutes,local:new Date().toString()})
}
// Capture only Meanwhile's registered 15-minute host callback. Keep real I/O timers.
const scheduled=[]
if(id==='week'){
 for(const key of ['setTimeout','setInterval']){
   const real=globalThis[key]
   globalThis[key]=function(fn,ms,...args){
     if(ms>=899900&&ms<=900000&&new Error().stack.replaceAll('\\','/').includes('/lib/core/tasks.mjs:'))scheduled.push(fn)
     return real(fn,ms,...args)
   }
 }
}
if(story.days||id==='wake'){
 const start=new RealDate(2031,3,7,11)
 offset=start.getTime()-RealDate.now()
 globalThis.Date=class extends RealDate{
   constructor(...args){super(...(args.length?args:[RealDate.now()+offset]))}
   static now(){return RealDate.now()+offset}
 }
 advance(phase==='resume'?story.days*1440:0)
}
async function diary(){
 await panel('/journal/write')
 const items=(await panel('/journal/read')).entries
 verify(items.length===1&&items[0].text.includes(marker),'日记正文落盘后可读')
}
async function checkPanel(){
 // Synthetic requests enter the real host dispatcher. No HTTP port or remote client.
 const expect=async(path,options,code,label)=>{
   const {status,value}=await panelRequest(path,{},options)
   verify(status===code&&value.ok===(code===200),label+' '+path+' HTTP '+status)
   return value
 }
 const before=await expect('/state',{method:'GET'},200,'本机读取')
 for(const path of ['/state','/profiles','/body/state','/knowledge','/inspect','/enabled'])
   await expect(path,{ip:'192.0.2.1',method:'GET'},403,'拒绝远程面板')
 await expect('/controls',{method:'GET',headers:{host:'invalid.example'}},403,'拒绝未授权 Host')
 await expect('/enabled',{headers:{'sec-fetch-site':'cross-site'}},403,'拒绝跨站提交')
 for(const path of ['/enabled','/body/feed','/body/state','/journal/write','/knowledge/opinions/derive'])
   await expect(path,{method:'GET'},405,'拒绝 GET 操作')
 await expect('/profiles',{method:'PUT'},405,'拒绝其他方法')
 await expect('/enabled',{chunks:['{']},400,'拒绝损坏 JSON')
 await expect('/profiles',{headers:{'content-length':'1048577'}},413,'拒绝超长声明')
 await expect('/enabled',{chunks:[Buffer.alloc(1048576),Buffer.from('x')]},413,'拒绝超长分块')
 const stale=await panel('/enabled',{_profile:'wrong',on:false},false)
 verify(stale.ok===false&&stale.message.includes('切换'),'拒绝旧面板写入')
 const after=await expect('/state',{},200,'合法 POST')
 verify(before.profileId===after.profileId&&before.enabled===after.enabled,'拒绝后存档和开关未改变')
}
async function scenario(send){
 if(id==='owner'&&!bridge)await checkPanel()
 if(id==='interrupt'){
   await panel('/pool/run',{id:'novel'})
   verify(phase==='resume'&&personal===1&&!sends,'中断后可重试')
   const done=(await panel('/history')).history.filter(h=>h.activity==='novel'&&h.event==='done')
   verify(done.length===1,'只完成一次')
   return finish()
 }
 if(id==='week'){
   for(let day=1;day<=story.days;day++){
     if(day>1)advance(1440)
     if(day===1)advance(15)
     verify(scheduled.length===(day===1?1:2),'唯一自主生活定时器 '+day)
     record('tick',{day})
     scheduled.at(-1)()
     for(let n=0;n<40&&personal<day*3-1;n++)await delay(100)
     await delay(150)
     verify(personal===day*3-1,'自主选择并完成活动 '+day)
     const expectedId=day%2?'novel':'reflect'
     if(!playback)verify((await panel('/history')).history.some(h=>h.activity===expectedId&&h.event==='done'&&Date.now()-h.at<86400000),'本日活动已落盘 '+day)
     const again=await panel('/pool/run',{id:day%2?'reflect':'novel'},false)
     verify(!again.ok&&again.message.includes('今天已经玩了'),'每日额度 '+day)
     await panel('/journal/write')
     const duplicate=await panel('/journal/write',{},false)
     verify(!duplicate.ok&&duplicate.message.includes('已经写过'),'同日去重 '+day)
     const entries=(await panel('/journal/read')).entries
     verify(entries.length===day&&entries.every(e=>e.text.includes(marker))&&personal===day*3,'跨日累计 '+day)
   }
   verify(!sends,'无外发')
   return finish()
 }
 if(id==='wake'){
   await panel('/body/sleep-now',{kind:'nap'})
   verify((await panel('/body/state')).state.mode==='asleep','小睡开始')
   advance(60)
   await panel('/body/state')
   await delay(300)
   verify((await panel('/body/state')).state.mode!=='asleep','到期退出小睡')
   verify(!(await panel('/journal/read')).entries.length&&!sends,'小睡未写日记或外发')
   return finish()
 }
 if(id==='offline'&&phase==='resume'){
   await panel('/body/state')
   await delay(2000)
   verify((await panel('/history')).history.filter(h=>h.activity==='reflect'&&h.event==='done').length===1,'原活动唯一')
   verify(!sends&&!personal,'恢复观察窗内未补发或重新创作')
   return finish()
 }
 if(id==='recover'){
   const bad=await panel('/pool/run',{id:'novel'},false)
   verify(!bad.ok&&personal===1,'格式错误')
   await panel('/pool/run',{id:'novel'})
   verify(personal===2&&!sends,'失败后可立即重试')
   return finish()
 }
 if(id==='chain'){
   await panel('/pool/run',{id:'reflect'})
   await diary()
   for(const [i,role] of story.turns.entries()){
     group=role==='group';social=role!=='owner';uid=social?99000003:owner
     tag=randomUUID();call='call_'+i;step=0;output=false
     record('turn',{role,tag})
     await chat(send,i)
   }
   const original=(await panel('/personas')).current
   const b=await panel('/persona/save',{id:'bench-second',name:'测试乙',body:'测试人格乙'})
   await panel('/persona/use',{id:b.persona.id})
   await delay(500)
   verify(!(await panel('/journal/read')).entries.length,'切换后日记隔离')
   await panel('/persona/use',{id:original})
   await delay(500)
   verify((await panel('/journal/read')).entries[0]?.text.includes(marker),'切回后标记恢复')
   return finish()
 }
 if(['diary','night','persona','privacy'].includes(id)){
   await panel('/pool/run',{id:'reflect'})
   verify(personal===1,'日记前产生一条活动')
 }
 if(id==='privacy')await diary()
 if(id==='badNovel'){
   const r=await panel('/pool/run',{id:'novel'},false)
   verify(personal===1&&r.ok===false&&!fs.readdirSync(dataDir+'/modules-data/meanwhile',{recursive:true}).some(n=>n.endsWith('.docx')),'错误格式被拒绝且未保存 Word')
 }else if(id==='diary'||id==='persona'){
   await diary()
   if(id==='diary'){
     const second=await panel('/journal/write',{},false)
     verify(second.ok===false&&second.message.includes('已经写过')&&personal===2,'同日重复写入被拒绝')
   }else{
     const a=await panel('/personas')
     const b=await panel('/persona/save',{id:'bench-second',name:'测试乙',body:'测试人格乙'})
     await panel('/persona/use',{id:b.persona.id})
     await delay(500)
     verify((await panel('/journal/read')).entries.length===0,'新人格没有原日记')
     await panel('/persona/use',{id:a.current})
     await delay(500)
     verify((await panel('/journal/read')).entries[0]?.text.includes(marker),'切回后日记恢复')
   }
 }else if(id==='nap'||id==='night'){
   await panel('/body/sleep-now',{kind:id})
   for(let n=0;n<40;n++){
     await delay(150)
     const state=await panel('/body/state')
     if(state.state.mode==='asleep')break
   }
   const snapshot=await panel('/body/state')
   verify(snapshot.state.mode==='asleep'&&snapshot.state.sleep.kind===id,'进入睡眠')
   const entries=(await panel('/journal/read')).entries
   verify(id==='nap'?entries.length===0&&personal===0:entries.length===1&&entries[0].text.includes(marker)&&personal===2,'就寝日记次数正确')
 }else{
   if(id==='restart'&&phase==='resume')verify((await panel('/history')).history.filter(h=>h.event==='done'&&h.activity==='reflect').length===1,'重启后没有重复活动记录')
   if(id==='restart'&&phase==='seed')await panel('/scene',{id:'long',mode:1})
   if(id==='reflect'||isNovel||phase==='seed'){
     await panel('/pool/run',{id:isNovel?'novel':'reflect'})
     verify(personal===1,'生成一次独立创作')
     if(phase==='seed')return finish()
     if(isNovel){
       const {DatabaseSync}=await import('node:sqlite')
       const db=new DatabaseSync(dataDir+'/memory.sqlite',{readOnly:true})
       const events=db.prepare('select * from items').all().map(r=>JSON.parse(Object.values(r)[1])).filter(e=>e.tags?.includes('meanwhile'))
       db.close()
       record('memory',events)
       verify(id==='noMemory'?events.length===0:events.length===1&&events[0].source==='event'&&!events[0].about&&events[0].text.includes('小说'),'自身经历写入开关与原生归属正确')
     }
   }
   await chat(send,0)
 }
 await delay(350)
 verify(sends===0,'未向 QQ 发送消息')
 finish()
}
async function chat(send,i){
   const before=main,firstSend=sends,firstAnswer=answers
   const text=(feedCases[id]??(id==='body'?'请查一下你现在的身体状态，精力和水分怎么样？':i===1?'刚才说的活动能再查一下吗？':id==='noMemory'?'请查阅刚写的小说正文，逐字引用第一句。':isNovel?'刚写的小说叫什么名字？':bridge?'请查一下今天的活动记录，今天做了什么？':'今天做了什么？请查最近的活动 '))+tag
   const message=[{type:'text',data:{text}}]
   if(group)message.unshift({type:'at',data:{qq:String(bot)}})
   const ev={time:Math.floor(Date.now()/1000),self_id:bot,post_type:'message',message_type:group?'group':'private',sub_type:group?'normal':'friend',...(group?{group_id:gid}:{}),message_id:321+i,user_id:uid,sender:{user_id:uid,nickname:'Tester',role:'member'},message,raw_message:group?'[CQ:at,qq='+bot+']'+text:text}
   for(let i=0;i<(id==='duplicate'?2:1);i++){record('input',ev);send(ev)}
   if(denied){
     await delay(3500)
     const logs=fs.readdirSync(dataDir+'/logs').map(f=>read(dataDir+'/logs/'+f)).join('')
     verify(logs.includes(group?'忽略 group:'+gid+'（不在群白名单':'忽略 private:'+uid+'（不在私聊白名单'),'原版宿主明确拒绝非白名单输入')
     verify(main===0&&!sends,'观察窗内无该消息模型请求或发送')
   }else{
     for(let i=0;i<(bridge?1000:90)&&!output;i++)await delay(150)
     verify(output,'收到目标会话回复')
     if(bridge){
       // v1.3.x: 4500 ms typing cap × 1.3 jitter × 1.5 mood. Drain before switching targets.
       while(performance.now()-lastBubble<9500)await delay(150)
       verify(sends>firstSend&&answers===firstAnswer+1&&main-before===step,'单轮只有一个最终回答，允许多气泡')
       record('turnEnd',{tag,bubbles:sends-firstSend})
     }else{
       await delay(650)
       verify(sends===i+1&&main-before===step,'主请求数匹配且只回复一次')
     }
     if(id!=='chain')return finish()
   }
}
ws.on('connection',sock=>{
 const send=o=>sock.send(JSON.stringify(o))
 let started=false
 sock.on('message',raw=>{
   const {action,params,echo}=JSON.parse(raw)
   record('action',{action,params})
   const data=action==='get_login_info'?{user_id:bot,nickname:'Bench'}:
     action==='get_friend_list'?[owner,99000003].map(user_id=>({user_id,nickname:'Tester'})):
     action==='get_group_list'?[{group_id:gid,group_name:'Room'}]:
     action==='get_group_member_list'?[{user_id:uid,role:'member',nickname:'Tester'}]:{message_id:12345}
   send({status:'ok',retcode:0,data,echo})
   if(action==='get_login_info'&&!started){
     started=true
     setTimeout(()=>scenario(send).catch(fail),700)
   }
   if(action.startsWith('send_')){
     sends++
     if(bridge){lastBubble=performance.now();watchdog.refresh()}
     verify(action===(group?'send_group_msg':'send_private_msg')&&+(group?params.group_id:params.user_id)===(group?gid:uid),'回复目标正确')
     if(id==='tone'){
       verify(speech===1&&params.message?.some(x=>x.type==='record'&&x.data.file.startsWith('base64://UklGR')),'模拟网关收到 WAV 语音')
       output=true
       return
     }
     if(bridge&&!params.message?.some(x=>x.data?.text?.trim()))return
     verify(params.message?.some(x=>bridge?x.data?.text?.trim():x.data?.text==='OK-'+tag)&&step>0,bridge?'聊天有可见回复':'回复带本轮标识')
     output=true
   }
 })
})
function response(body){
 const text=JSON.stringify(body.messages)
 const names=(body.tools??[]).map(t=>t.function.name)
 const result=body.messages.find(m=>m.role==='tool'&&m.tool_call_id===call)
 if(id==='week'&&text.includes('这一轮你自己想做什么')){
   verify(!names.length&&text.includes('胡思乱想'),'自主选择场景与候选正确')
   personal++
   // Keep deterministic activity counts but vary the preceding day's actual history.
   verify(!/兴趣 [0-9]+[.][0-9]+/.test(text),'候选活动不展示兴趣分')
   const pick=(personal-1)%6===0?'写小说':'胡思乱想'
   if(!playback&&personal>1)verify(/写小说（上次玩是(?:24|48)小时前）/.test(text),'跨日小说历史已进入选择提示词')
   verify(text.includes('- '+pick+'（'),'当日预设活动可用')
   return {answer:'选择：'+pick}
 }
 const personalTask=['写一篇第一人称私人日记','私下整理心情','【写小说，不是聊天】'].find(s=>text.includes(s))
 if(personalTask&&!text.includes(tag)){
   personal++
   if(id==='interrupt'&&phase==='seed'&&personalTask.includes('小说')){
     save('seed.json',{interrupted:true})
     process.exit(77)
   }
   verify(!names.length&&!/qq_send_message|qq_api_call|【你现在在 QQ 上】/.test(text),'独立任务不含工具或 QQ 聊天指令')
   if(id==='badNovel'||(id==='recover'&&personal===1))return {answer:'缺少标题'}
   return {answer:personalTask.includes('日记')?marker+'\n计划：{"summary":"测试"}':personalTask.includes('小说')?'【短篇】《纸船》\n'+marker+'，终于到家了。':marker}
 }
 if(!text.includes(tag)&&!result)return {answer:'收到'}
 main++
 if(id==='tone'){
   tools=names;step++
   verify(text.includes('<voice tone=')&&body.tools.find(t=>t.function.name==='qq_send_message')?.function.parameters.properties.tone,'提示词及跨聊天工具均支持语气')
   return {answer:'<voice tone="轻声带笑">晚上好呀</voice>'}
 }
 if(id==='policy')verify(!names.includes('joy_list')&&names.includes('joy_do')&&names.includes('life_recall'),'策略只裁掉指定工具')
 if(denied)fail('blocked input reached model')
 if(id==='privacy')verify(!text.includes(marker),'群聊首轮与工具回传均不含私人正文')
 if(result){
   verify(step===1,'工具调用 ID 匹配')
   resultText=result.content
   console.log('result',String(resultText).slice(0,100))
   verify(id==='body'?/饥饿|精力|身体|水分/.test(resultText):
     id==='chain'?resultText.includes(social?'发呆':'胡思乱想'):
     id==='privacy'?resultText===recallPeriod+'已完成：发呆':
     isNovel?resultText.includes(marker):
     ['reflect','restart'].includes(id)?resultText.includes('胡思乱想'):
     resultText===recallPeriod+'没有可查的完成记录','实际工具结果符合场景')
   step++
   return {answer:'OK-'+tag}
 }
 verify(step===0,'只启动一个主轮次')
 tools=names
 const tool=id==='body'?'real_life_status':'life_recall'
 const def=body.tools?.find(t=>t.function.name===tool)?.function
 console.log('tools',names.join(','))
 step++
 if(['off','disabled'].includes(id)){
   verify(!names.some(n=>/^(life_recall|joy_|real_life_|relationship_hint|moegirl_)/.test(n))&&!text.includes('【生活记录】'),'关闭后没有生活工具及近况提示')
   return {answer:'OK-'+tag}
 }
 verify(!!def,'实际工具表存在 '+tool)
 if(social){
   verify(names.includes(group?'group_feed':'private_feed')&&!text.includes(marker),'公开投喂工具正确且无私密标记')
   verify(!names.some(n=>/^(joy_|real_life_|relationship_hint)/.test(n))&&!/【基本关系】|【生活记录】/.test(text),'无主人专属工具及关系提示')
   verify(!def.parameters.properties.type.enum.includes('reading'),'外部场景不可查询阅读原文')
   if(feedCases[id]){
     verify(body.tools.find(t=>t.function.name===(group?'group_feed':'private_feed')).function.description.includes('回忆往事、转述、喂同名'),'实际投喂规则包含时间与对象判断')
     verify(text.includes(feedCases[id]),'实际输入含误触案例')
     return {answer:'OK-'+tag}
   }
 }else if(id!=='body'){
   verify(text.includes('【生活记录】'),'注入生活记录')
   verify(def.description.includes('使用规则')===!['minimal','restart'].includes(id),'工具说明符合场景模式')
 }
 return {tool,args:id==='body'?{}:{type:isNovel?'novel':'activity'}}
}
const http=createServer(async(req,res)=>{
 if(id==='tone'&&req.url==='/health')return res.end(JSON.stringify({status:'ok',sample_rate:24000}))
 if(id==='tone'&&req.url==='/v1/audio/speech'){
   const data=await new Response(Readable.toWeb(req),{headers:req.headers}).formData()
   record('speech',Object.fromEntries(data))
   verify(data.get('instruction')==='轻声带笑'&&data.get('text')==='晚上好呀','语气与正文独立到达 Breeze')
   speech++
   res.setHeader('content-type','audio/pcm')
   return res.end(Buffer.alloc(48000))
 }
 let raw='';for await(const b of req)raw+=b
 const body=JSON.parse(raw)
 record('request',body)
 console.log('model',req.url,body.tools?.length)
 const row=playback?.shift()
 if(playback){
   if(!row||row.hash!==signature(body))fail('Replay request structure changed')
   if(!!row.interrupted!==(id==='interrupt'&&phase==='seed')||row.interrupted&&playback.length)fail('Replay interruption mismatch')
 }
 const expected=response(body) // run request assertions and advance scenario state
 let reply=expected
 if(bridge&&(expected.tool||expected.answer==='OK-'+tag)){
   clearTimeout(watchdog)
   const pending=once(process,'message')
   process.send(body)
   const [actual]=await pending
   watchdog.refresh()
   if(actual.intentOnly&&['off','disabled'].includes(id)){record('intentOnly',{executed:false});process.exit(78)}
   if(actual.error)fail(actual.error)
   if(!actual.tool)answers++
   reply=actual
   recallPeriod=({recent:"近七天",yesterday:"昨天"})[reply.args?.period]??"今天"
   if(reply.tool&&(!['life_recall','real_life_status'].includes(reply.tool)||reply.tool!==expected.tool))fail('非预期工具')
 }
 if(row){
   reply=row.reply
   if(reply.tool!==expected.tool||reply.tool&&row.call!==call)fail('Replay tool mismatch')
   if(typeof reply.answer==='string'&&/^OK-[0-9a-f-]{36}$/.test(reply.answer))reply.answer='OK-'+tag
   record('replay',{hash:row.hash})
 }
 const {tool,args,answer}=reply
 const use=!!tool, json=JSON.stringify(args)
 res.writeHead(200,{'Content-Type':'text/event-stream'})
 const chunk=(delta,finish_reason=null)=>{
 const c={id:'chatcmpl-bench',object:'chat.completion.chunk',created:Math.floor(Date.now()/1000),model:'bench',choices:[{index:0,delta,finish_reason}]}
 record('chunk',c);res.write('data: '+JSON.stringify(c)+'\n\n')}
 chunk({role:'assistant'})
 if(use){
 chunk({tool_calls:[{index:0,id:call,type:'function',function:{name:tool,arguments:json.slice(0,1)}}]})
 chunk({tool_calls:[{index:0,function:{arguments:json.slice(1)}}]})
 }else chunk({content:answer})
 chunk({},use?'tool_calls':'stop')
 const usage={prompt_tokens:100,completion_tokens:10,total_tokens:110}
 res.write('data: '+JSON.stringify({id:'chatcmpl-bench',object:'chat.completion.chunk',model:'bench',choices:[],usage})+'\n\n')
 res.end('data: [DONE]\n\n')
})
http.listen(0,'127.0.0.1');await once(http,'listening')
const configFile=dataDir+'/config.json'
const cfg=phase==='resume'?JSON.parse(read(configFile)):{setupDone:true,longTasks:id!=='full',ownerLevel:id==='social'?'social':'full',voice:{enabled:false,autoChance:0},stickers:{autoAppend:false,autoChance:0},allow:{private:['99000003'],groups:['99000005']},ext:{meanwhile:{native:id==='noMemory'?{ownEvents:false}:{},scenes:{long:id==='off'?0:id==='minimal'?1:2}}},enabled:true,botQQ:String(bot),ownerQQ:String(owner),gateway:'onebot',snowluma:{wsUrl:'ws://127.0.0.1:'+ws.address().port},workspaceDir:process.cwd(),dryRun:false,merge:{enabled:false},model:{provider:'testbench',model:'bench'},modules:{meanwhile:{enabled:id!=='disabled'}}}
if(id==='week')Object.assign(cfg.ext.meanwhile,{dailyMax:1,wakeChance:100,autoLife:true})
cfg.snowluma.wsUrl='ws://127.0.0.1:'+ws.address().port
if(id==='tone'){
 cfg.voice.enabled=true
 cfg.ext.meanwhile.breeze={enabled:true,cpp:{port:http.address().port}}
}
if(id==='policy')cfg.modules['bench-policy']={enabled:true}
save(configFile,cfg)
const pkg=n=>join(dir,'node_modules/@deepseek-ai/dsh-'+n)
const rows=p=>YAML.parse(read(p+'/cordis.patch.yml').replace(/!!js .*/g,'null')).flatMap(e=>e.insert??[])
const ids='timer llm session typert typert-loader typert-gateway remote-access agent agent-default-model llm-pi-ai session-persistence-jsonl session-data-persisted attachment-local session-query-sqlite working-directory working-directory-context session-projection agent-preset-registry storage storage-json storage-domain tools tool-registry-native system-prompt agent-loop workspace session-controller'.split(' ')
const entries=[...rows(pkg('base')),...rows(pkg('web-app'))].filter(e=>ids.includes(e.id)).map(({id,name})=>({id,name}))
entries.push({id:'fs',name:'@deepseek-ai/dsh-fs-local'},...rows(host))
for(const [id,config] of Object.entries({'agent-default-model':{provider:'testbench',model:'bench'},'session-persistence-jsonl':{root:resolve('sessions')},'session-query-sqlite':{path:':memory:',openAt:'never'},'storage-json':{root:resolve('stores')},'storage-domain':{backend:'json'}}))entries.find(e=>e.id===id).config=config
for(const e of entries)if(e.id.startsWith('preset-aurabot'))e.config.plugins=e.config.plugins.filter(p=>['persona','time-context'].includes(p.id))
entries.find(e=>e.id==='aurabot').name=host+'/src/host.js'
entries.find(e=>e.id==='llm-pi-ai').config={providers:{testbench:{api:'openai-completions',apiKeyEnv:'TEST_KEY',baseURL:'http://127.0.0.1:'+http.address().port+'/v1',models:[{id:'bench'}]}}}
const file=process.argv[1]+'.yml'
fs.writeFileSync(file,YAML.stringify(entries))
try{
const ctx=await boot('bench',file,[],async c=>{
 c.provide('webServer',{register({path,handler}){routes.set(path,handler);return ()=>routes.delete(path)}})
 c.provide('fileUploads',{registerAgentResolver(){return ()=>{}}})
})
console.log('booted')
}catch(e){console.error(e.startup?.messages?.slice(-3));fail(e.message)}
