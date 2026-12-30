import {riceJar,emergency} from './lib/rice.mjs'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir=mkdtempSync(join(tmpdir(),'rice-'))
let now=Date.now(),value=9,queries=0,sent=0,turns=0,asleep=true,route,tick
const real=Date.now,original=global.fetch
Date.now=()=>now
global.fetch=async()=>{queries++;return {ok:true,json:async()=>({is_available:value>0,balance_infos:[{currency:'CNY',total_balance:String(value),granted_balance:'0'}]})}}
const host={enabled:true,ownerQQ:'1',allow:{groups:['3']}}
const cfg={enabled:true,rice:{enabled:true,group:true,wake:100,wait:1,text:'保底',mood:false}}
const api={runtime:{provider:()=>'deepseek'},config:()=>host,dsh:{credentials:{resolve:async()=>({value:'mock'})}},core:{http:{body:r=>r},hub:{runTurnInChat:async(id,p)=>{turns++;assert.match(p,/惊醒/);return {ok:true,silent:true}}}},
 trace:(a,b,c,f)=>f(),lifeSpeechGuard:f=>f(),onDispose(){},route:(k,f)=>route=f,every:(n,f)=>tick=f,
 sendText:async(id,t)=>{sent++;assert.equal(emergency.getStore(),id);assert.equal(t,'保底');return true}}
const init=()=>riceJar(api,()=>cfg,dir,{status:()=>asleep?'asleep':'awake',ready:()=>!asleep,body:{riceWake:()=>asleep=false}},{recent:()=>false},{},()=>{})
try{
 const saved=cfg.rice
 delete cfg.rice
 init();await tick();assert.equal(queries,0);assert.equal(sent,0)
 cfg.rice=saved
 let jar=init(),group={kind:'group',groupId:'3'}
 await tick();await tick();assert.equal(queries,1);assert.equal(turns,1);assert.equal(sent,0);assert.equal(asleep,false)
 assert.equal(jar.context(group),'')
 now+=61000;await tick();assert.match(jar.context(group),/吐槽/);assert.equal(jar.context({...group,groupId:'4'}),'')
 jar.reply({kind:'private',userId:'1'});assert.equal(jar.context(group),'')
 const query=async v=>{value=v;return route({method:'POST',action:'query'})}
 await query(NaN);assert.equal(sent,0)
 await query(0);assert.equal(sent,1);jar=init();await tick();assert.equal(sent,1)
 await query(30);assert.match(jar.context({kind:'private',userId:'1'}),/又充足/)
 assert.equal((await route({})).state.event,'恢复')
 host.debug=true;await query(0);assert.equal(sent,1);host.debug=false
 await query(0);assert.equal(sent,2);assert.equal(turns,1)
 assert.equal((await route({})).error,'')
 host.dryRun=true
 api.dsh={get:name=>name==='credentials'?{resolve:async()=>({value:'mock'})}:null}
 assert.equal((await query(18)).sample.total,18)
 assert.equal((await route({})).sample.total,18)
 assert.equal((await route({})).state.total,0)
 global.fetch=async()=>{throw Error('secret')}
 assert.match((await query(1)).error,/网络/)
 api.dsh={}
 assert.match((await query(1)).error,/服务不可用/)
 const before=readFileSync(join(dir,'rice.json'),'utf8')
 let wallet={status:'ready',value:[],bonusWallets:[{balance:'12.3500001'},{balance:15,currency:'USD'}]}
 api.runtime.provider=()=>'deepseek-account'
 api.dsh={get:name=>name==='deepseekAccount'?{async getBalance(client){
   assert.ok(client.locale&&client.version&&Number.isFinite(client.timezoneOffsetSeconds))
   return wallet
 }}:null}
 assert.equal((await query()).sample.total,12.35)
 assert.equal(readFileSync(join(dir,'rice.json'),'utf8'),before)
 host.dryRun=false
 wallet.value=[{balance:10,currency:'cny'}]
 const result=await query()
 assert.equal(result.state.total,22.35)
 assert.equal(result.state.grant,12.35)
 assert.notEqual(result.state.event,'恢复')
 for(wallet of [null,{status:'offline'},{status:'ready',value:[]},{status:'ready',bonusWallets:[{balance:''}]}]){
   const bad=await query()
   assert.ok(bad.error)
   assert.equal(bad.state.total,22.35)
 }
 wallet={status:'ready',bonusWallets:[{balance:'0'}]}
 assert.equal((await query()).state.stage,'红线')
 assert.equal(jar.empty(),false)
 assert.equal(sent,2)
 api.runtime.provider=()=>'other'
 assert.match((await query()).error,/选择余额来源/)
 cfg.rice.source='api-key'
 api.dsh={credentials:{resolve:async()=>({value:'mock'})}}
 global.fetch=async()=>({ok:true,json:async()=>({is_available:false,balance_infos:[{currency:'CNY',total_balance:'0'}]})})
 await query()
 assert.equal(jar.empty(),true)
 assert.equal(sent,2)
 console.log('PASS login wallet, bonus only, isolation, zero and API fallback prevention')
 console.log('PASS rice polling, wake, silence, group access, failure, restart, recovery and debug')
}finally{Date.now=real;global.fetch=original;rmSync(dir,{recursive:true,force:true})}

