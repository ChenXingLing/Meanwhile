import {renderAccount} from './account-report.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {parseArgs} from 'node:util'
import {fork,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline/promises'
import {createHash} from 'node:crypto'
import {samples,safeInput,score,bridgeArgs} from './evaluate.mjs'
import {tape} from './tape.mjs'
import {connect,stopOnError} from './account.mjs'
import {checkBudget,usageCost,PRICING,getModelPricing,estimateInputTokens,budgetInputTokens,classifyBeijingTime,costBreakdown,formatCny} from './live-pricing.mjs'

process.chdir(import.meta.dirname)
const {values:o,positionals}=parseArgs({allowPositionals:true,options:{
 model:{type:'string',default:'deepseek-flash'},case:{type:'string',multiple:true},
 experiment:{type:'string'},jobs:{type:'string',default:'3'},repeat:{type:'string',default:'1'},budget:{type:'string'},'max-tokens':{type:'string',default:'512'},
 ...Object.fromEntries(['estimate-only','mock','live','chain','help','yes'].map(k=>[k,{type:'boolean'}]))
}})
if(o.help){
 console.log('live.cmd [reports/batch-xxx] [--case owner,group] [--experiment week|novel] [--jobs 3] [--repeat 1] [--max-tokens 512] [--model deepseek-flash] [--chain] [--estimate-only | --mock | --live --budget 元 [--yes]]')
 process.exit(0)
}
const repeat=Number(o.repeat),max=Number(o['max-tokens']),limit=Number(o.budget)
const jobs=Number(o.jobs)
if(!Number.isInteger(jobs)||jobs<1||jobs>6||o.yes&&!o.live||positionals.length>1||[o.mock,o.live,o['estimate-only']].filter(Boolean).length>1||
 !Number.isInteger(repeat)||repeat<1||repeat>20||o.chain&&repeat!==1||
 !Number.isInteger(max)||max<1||max>8192||o.live&&!(Number.isFinite(limit)&&limit>0))throw Error('参数有误。付费必须设置正数预算，联调限一次。详见 --help')
if(!Object.hasOwn(PRICING.models,o.model))throw Error('未知模型')
const rates=getModelPricing(o.model)
const dir=positionals[0]??fs.readdirSync('reports').filter(n=>/^batch-[\w-]+$/.test(n)&&fs.existsSync('reports/'+n+'/results.json'))
 .map(n=>'reports/'+n).sort((a,b)=>fs.statSync(b+'/results.json').mtimeMs-fs.statSync(a+'/results.json').mtimeMs)
 .find(d=>{const r=JSON.parse(fs.readFileSync(d+'/results.json'));return !r.profile.sourceMode&&!r.profile.bridge&&!r.profile.patches&&r.results.length===30&&r.results.every(x=>x.pass)})
if(!dir)throw Error('请指定成功的 Mock 批次目录')
const base=JSON.parse(fs.readFileSync(dir+'/results.json'))
if(base.profile.sourceMode||base.profile.bridge||base.profile.patches||!['1.3.4','1.3.5'].includes(base.profile.aura))throw Error('仅接受原版宿主 Mock 批次')
if(o.chain&&base.sha256!==createHash('sha256').update(fs.readFileSync('../dist/meanwhile-v1.0.3.zip')).digest('hex'))throw Error('市场包已变，请重新录制')
const ids=[...new Set(o.case?.flatMap(s=>s.split(','))??base.results.map(r=>r.id))]
const plan=[],skipped=[]
for(const id of ids){
 if(!/^[a-zA-Z]+$/.test(id)||!base.results.some(r=>r.id===id&&r.pass))throw Error('找不到成功场景 '+id)
 const keys=tape(dir,id).flatMap((r,i)=>r.reply&&(!o.chain||r.reply.tool||/^OK-/.test(r.reply.answer))?[id+':'+(i+1)]:[])
 if(!keys.length){skipped.push(id);continue}
 const items=samples(dir,keys)
 for(let i=1;i<=repeat;i++)for(const item of items)plan.push({...item,id,iteration:i})
}
const estimate=input=>{
 const tokens=estimateInputTokens(JSON.stringify(input))
 const charge=(period,hit,n,out)=>costBreakdown({inputTokens:hit?0:n,cacheReadTokens:hit?n:0,outputTokens:out},rates[period]).totalCost
 return {tokens,...Object.fromEntries(['offPeak','peak'].map(p=>[p,{
  cached:charge(p,true,tokens,Math.min(128,max)),normal:charge(p,false,tokens,Math.min(128,max)),
  reserve:charge(p,false,budgetInputTokens(tokens),max)
 }]))}
}
if(o.experiment!==undefined){
 if(o.chain||!['week','novel'].includes(o.experiment))throw Error('实验仅支持独立回放 week 或 novel')
 const {variants}=await import('./variants.mjs')
 const cases=variants(plan,o.experiment)
 plan.splice(0,plan.length,...cases)
}
const estimates=plan.map(r=>estimate(r.input))
const sum=(rows,f)=>rows.reduce((s,r)=>s+f(r),0)
const mode=o.live?'付费':o.mock?'模拟':'离线预估'
const out=fs.mkdtempSync('reports/account-')
const report={jobs,mode,source:dir,profile:base.profile,chain:!!o.chain,model:o.model,max,repeat,limit,skipped,
 rates,checkedAt:PRICING.checkedAt,plan:plan.map(({key,iteration,variant,ask},i)=>({key,iteration,variant,ask,...estimates[i]})),rows:[],spent:0}
console.log(mode,dir,base.profile.aura,o.model,o.chain?'聊天联调':'独立回放',plan.length,'次，跳过',skipped.join(','))
console.log('当前',classifyBeijingTime().label,'单价快照',PRICING.checkedAt,'预计输出按每次最多 128 token，预算按输入 +25% 和输出上限，无账单保证')
for(const id of ids){
 const a=estimates.filter((_,i)=>plan[i].id===id)
 if(a.length)console.log(id,a.length,'次，输入约',sum(a,r=>r.tokens),'谷/峰预算',...['offPeak','peak'].map(p=>formatCny(sum(a,r=>r[p].reserve))))
}
for(const p of ['offPeak','peak'])console.log(p==='peak'?'高峰':'空闲','全命中 / 未命中预计 / 预留',...['cached','normal','reserve'].map(k=>formatCny(sum(estimates,r=>r[p][k]))))
function save(){
 fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2))
 renderAccount(out,report,plan)
}
save()
console.log(out+'/index.html')
if(!plan.length||!o.live&&!o.mock)process.exit(0)
let account
if(o.live){
 const question='将向 DeepSeek 发送测试消息和工具定义。\n模型 '+o.model+' · '+(o.chain?'聊天联调':'独立回放')+' · 最多 '+plan.length+' 次请求。\n预算 '+limit+' 元，按估算控制，实际扣费可能超出。'
 let confirmed=!!o.yes
 if(!confirmed){
  if(process.stdin.isTTY&&process.stdout.isTTY){
   const rl=createInterface({input:process.stdin,output:process.stdout})
   try{confirmed=(await rl.question(question+'\n输入 YES 确认：')).trim()==='YES'}finally{rl.close()}
  }else if(process.platform==='win32'){
   console.log('请在 Windows 确认窗口中选择是否开始付费测试。')
   const dialog=spawnSync(path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile','-NonInteractive','-STA','-Command',`
     $ErrorActionPreference='Stop'
     Add-Type -AssemblyName System.Windows.Forms
     $result=[System.Windows.Forms.MessageBox]::Show($env:BENCH_QUESTION,'Meanwhile TestBench','YesNo','Warning','Button2')
     if($result -eq 'Yes'){exit 0}
     exit 2`],{env:{...process.env,BENCH_QUESTION:question},windowsHide:true})
   if(dialog.status!==0&&dialog.status!==2)throw Error('无法显示确认窗口，未调用模型。请使用交互终端。')
   confirmed=dialog.status===0
  }
 }
 if(!confirmed){console.log('已取消，未调用模型。');process.exit(0)}
 try{account=await connect(o.model,path.resolve(out))}catch{throw Error('账号初始化失败，请检查登录状态、新版测试环境和模型支持')}
}
let reserved=0,abort
const started=Date.now()
report.scenes={}
async function pool(tasks,fn){
 let index=0
 async function worker(){
  while(!abort&&index<tasks.length){
   try{await fn(tasks[index++])}catch(e){abort??=e}
  }
 }
 await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},worker))
 if(abort)throw abort
}
async function run(item,input){
 if(abort)throw abort
 const {key,iteration,rule,mock}=item
 const period=classifyBeijingTime().period
 const hold=o.live?estimate(input).peak.reserve:0
 if(o.live)checkBudget(report.spent+reserved,hold,limit)
 reserved+=hold
 const row={variant:item.variant,ask:item.ask,index:plan.indexOf(item),key,iteration,period,input,reasons:['请求未完成']}
 report.rows.push(row)
 report.rows.sort((a,b)=>a.index-b.index)
 save()
 const result=o.live?await account.send(input,max):{message:mock}
 Object.assign(row,result)
 row.reasons=score({...result,rule})
 if(o.live){
  row.cost=usageCost(row.usage,rates[period])
  report.spent+=row.cost
  reserved-=hold
 }
 save()
 console.log(key,row.reasons.join('，')||'符合剧本',formatCny(report.spent))
 if(stopOnError(result,o.chain))throw Error('生成异常，停止调用')
 return row
}
async function chain(scene,retry=false){
 const items=plan.filter(p=>p.id===scene)
 const state=report.scenes[scene]={status:'进行中'}
 let cursor=0,blocked=false,native=false
 const args=['--bridge',...(base.profile.aura==='1.3.5'?['--next']:[]),scene]
 const child=fork('./runner.mjs',args,{execPath:process.env.BENCH_NODE24||'node',env:Object.fromEntries(['SystemRoot','WINDIR','PATH','COMSPEC','PATHEXT','TEMP','TMP'].map(k=>[k,process.env[k]]))})
 let pending=Promise.resolve(),failure
 child.on('message',({suite,id,body})=>{
  if(suite){state.suite=suite;return}
  pending=pending.then(async()=>{
   if(!child.connected)return
   if(failure)return child.send({error:'评估停止'})
   const item=items[cursor++]
   if(!item||item.id!==id)throw Error('请求超出计划')
   const row=await run(item,safeInput(body))
   if(!child.connected)throw Error('隔离宿主已退出')
   if(!row.reasons.length&&item.rule.native&&row.message.tool_calls?.length){
    native=true
    row.note='原生查询意图符合预期，未执行'
    return child.send({intentOnly:true})
   }
   const direct=item.rule.title&&!row.reasons.length&&!row.message.tool_calls?.length
   if(direct){cursor++;row.note='直接答出书名，跳过工具回传'}
   const tool=direct?null:item.rule.tool
   const args=tool&&!row.reasons.length?JSON.parse(row.message.tool_calls[0].function.arguments):{}
   if(row.reasons.length||tool&&!bridgeArgs(row.input,item.rule,args)){
    if(!row.reasons.length)row.reasons.push('只读参数不符合当轮工具定义')
    blocked=true
    return child.send({error:'聊天偏离剧本，停止工具执行'})
   }
   child.send(tool?{tool,args}:{answer:row.message.content})
  }).catch(e=>{failure=e;abort??=e;if(child.connected)child.send({error:'评估停止'})})
 })
 const [code]=await once(child,'exit')
 await pending
 if(failure)throw failure
 if(!retry&&!cursor&&code!==0&&state.suite){
  const log=path.join(state.suite,scene,'console.log')
  if(fs.existsSync(log)&&/^timeout 0$/m.test(fs.readFileSync(log,'utf8'))){
   console.log(scene,'首次请求前超时，仅重试一次',state.suite)
   await chain(scene,true)
   report.scenes[scene].retryFrom=state.suite
   return save()
  }
 }
 state.status=native&&code===0?'原生查询未执行':blocked?'偏离剧本':code===0&&cursor===items.length?'完成':'宿主未完成'
 console.log(scene,state.status)
 save()
}
try{
 if(o.chain)await pool([...new Set(plan.map(p=>p.id))],chain)
 else await pool(plan,item=>run(item,item.input))
 const nativeCount=Object.values(report.scenes).filter(s=>s.status==='原生查询未执行').length
 const stops=Object.values(report.scenes).filter(s=>s.status!=='完成').length-nativeCount
 if(stops)process.exitCode=1
 report.status=(o.chain?'仅核验原生查询意图 '+nativeCount+' 项，场景中止 '+stops+' 项，':'已完成，')+'偏离剧本 '+report.rows.filter(r=>r.reasons.length).length+' 条，需人工复核'
}catch(e){
 report.status='停止 · '+(o.live&&!/^(剩余预算|缺少用量|聊天偏离|生成异常|聊天联调)/.test(e.message)?'账号调用或运行异常':e.message)
 process.exitCode=1
}finally{
 report.durationMs=Date.now()-started
 save()
 console.log(report.status,out)
 await account?.close()
}

