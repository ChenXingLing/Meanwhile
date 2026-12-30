import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {installAudit,auditInput,auditResult} from './lib/ai-audit.mjs'
const dir=mkdtempSync(join(tmpdir(),'meanwhile-audit-'))
const config={ownerQQ:'1',allow:{private:['2']},group:{ownerTools:'owner',ownerToolsGroups:['4']}}
const settings={enabled:true}
let route,tick,scope='a',calls=0,dispose
const sessions=['private:1','private:2','private:3','group:4','group:5','group:6','system:ext:reflect','system:ext:diary','group:7','system:empty'].map((chatKey,i)=>({chatKey,preset:i===8?'aurabot-other':'aurabot-social',sessionId:String(i),file:i}))
const api={config:()=>config,saveSettings:p=>Object.assign(settings,p),nativeScope:()=>scope,runtime:{modelBlocked:()=>false},route:(k,f)=>route=f,every:(ms,f)=>tick=f,onDispose:f=>dispose=f,core:{http:{body:r=>r}},log:console,
 ask:async input=>{
   assert.doesNotMatch(input.text,/SECRET/)
   assert.match(input.text,/工具甲/)
   calls++
   return JSON.stringify({issues:[{level:3,conflict:'矛盾',impact:'影响',fix:'建议'}]})
 }}
const io={list:async()=>sessions,read:async file=>({records:file===9?[]:[
 {type:'system/message',data:{content:'工具甲'}},{type:'user/message',data:{content:'SECRET'}},
 {type:'request/header',seq:8,data:{header:{tools:[]}}},{type:'assistant/message',data:{content:'SECRET'}}]})}
const call=(action,args={})=>route({method:'POST',action,...args})
async function end(){
 for(let i=0;i<100;i++){const s=await call('status');if(!s.progress)return s;await delay(5)}
 throw Error('job timeout')
}
try{
 installAudit(api,()=>settings,dir,io)
 tick();assert.equal(calls,0)
 assert.equal((await call('set',{hours:-1})).ok,false)
 await call('set',{hours:6});tick();tick()
 const s=await end()
 assert.equal(calls,8);assert.equal(s.reports.length,9)
 assert.equal(s.reports.filter(x=>x.error).length,1)
 assert.equal(s.reports.find(x=>x.id==='4').level,3)
 tick();assert.equal(calls,8)
 await call('one',{id:'5',index:0,seq:8})
 assert.equal((await end()).single.id,'5')
 assert.equal(calls,9)
 await call('one',{id:'5',index:0,seq:9})
 assert.ok((await end()).single.error);assert.equal(calls,9)
 scope='b';assert.equal((await call('status')).reports.length,0)
 await call('set',{hours:0});tick();assert.equal(calls,9)
 assert.throws(()=>auditResult('没有问题'))
 assert.equal(auditResult('结果 [{"level":"2","conflict":"a","impact":"b","fix":"c"}]').level,2)
 assert.throws(()=>auditResult(''),/空内容/)
 assert.equal(auditResult('{"issues":[]}').level,0)
 assert.match(auditInput({detail:{系统提示:'x'.repeat(20000)}}).notice,/缺少本次实际工具表.*截断/)
 console.log('PASS manual, schedule, all session classes, missing headers, severity, privacy and isolation')
}finally{dispose();rmSync(dir,{recursive:true,force:true})}
