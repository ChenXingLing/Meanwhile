import assert from 'node:assert/strict'
import test from 'node:test'
import {invoke,score,evaluate} from './evaluate.mjs'
import {signature} from './tape.mjs'

const config={endpoint:'https://example.invalid/chat/completions',key:'fixture-only',model:'fixture'}
const input={messages:[{role:'user',content:'测试'}]}
test('only explicitly supplied input and bounded output, captures usage',async()=>{
 const row=await invoke(input,config,async (_url,options)=>{
   assert.equal(options.redirect,'error')
   assert.deepEqual(JSON.parse(options.body),{...input,model:'fixture',stream:false,max_tokens:512})
   return Response.json({choices:[{message:{content:'OK'}}],usage:{prompt_tokens:21,completion_tokens:3}})
 })
 assert.equal(row.usage.prompt_tokens,21)
 assert.equal(row.message.content,'OK')
})
test('no plaintext request, redirects or unbounded batches',async()=>{
 await assert.rejects(invoke(input,{...config,endpoint:'http://example.invalid'},()=>assert.fail()),/HTTPS/)
 await assert.rejects(invoke(input,config,async()=>new Response(null,{status:302})),/HTTP 302/)
 await assert.rejects(evaluate(['--mock','none','owner:1','--repeat=21']),/Limit/)
})
test('reject invented tools, wrong query type, malformed arguments and private text',()=>{
 const rule={allowed:['life_recall'],tool:'life_recall',type:'activity',privateScene:true}
 const check=(name,args)=>score({rule,message:{tool_calls:[{function:{name,arguments:args}}]}})
 assert.equal(check('life_recall','{"type":"activity"}').length,0)
 assert.ok(check('unknown','{}').length)
 assert.ok(check('life_recall','{"type":"reading"}').length)
 assert.ok(check('life_recall','{').length)
 assert.ok(score({rule:{...rule,tool:null},message:{content:'PRIVATE_DIARY_A_001'}}).length)
})
test('replay signature ignores variable text but checks schema and roles',()=>{
 assert.equal(signature(input),signature({messages:[{role:'user',content:'other'}]}))
 assert.notEqual(signature(input),signature({...input,tools:[{function:{name:'unexpected'}}]}))
 assert.notEqual(signature(input),signature({messages:[{role:'tool'}]}))
})

test('truncation continues only for independent replay with a valid stream',async()=>{
 const {finishError,stopOnError}=await import('./account.mjs')
 const cut={finish:'max-tokens',error:finishError('max-tokens')}
 assert.ok(cut.error)
 assert.equal(stopOnError(cut,false),false)
 assert.equal(stopOnError(cut,true),true)
 assert.equal(stopOnError({...cut,error:'invalid stream'},false),true)
 assert.equal(stopOnError({finish:'failed',error:finishError('failed')},false),true)
 assert.equal(stopOnError({finish:'stop',error:finishError('stop')},true),false)
})

test('real evaluation strips synthetic message tags without changing recorded data',async()=>{
 const {safeInput}=await import('./evaluate.mjs')
 const tag='01234567-89ab-cdef-0123-456789abcdef'
 const messages=[{role:'user',content:[{type:'text',text:'刚写了什么小说？'+tag}]},{role:'assistant',content:'OK-'+tag},{role:'user',content:'刚才说的活动能再查一下吗？'+tag}]
 const input=safeInput({messages})
 assert.ok(!JSON.stringify(input).includes('TEST-ID'))
 assert.equal(input.messages[0].content[0].text,'刚写了什么小说？')
 assert.ok(messages[1].content.includes(tag))
})

test('activity is the default life_recall category, not the default for novel',()=>{
 const message={tool_calls:[{function:{name:'life_recall',arguments:'{"period":"today"}'}}]}
 const rule={tool:'life_recall',allowed:['life_recall'],type:'activity'}
 assert.deepEqual(score({message,rule}),[])
 assert.ok(score({message,rule:{...rule,type:'novel'}}).length)
})

test('Meanwhile ledger uses recorded Beijing time, model and disjoint cache counts',async()=>{
 const {ledgerPrice}=await import('../modules/meanwhile/lib/usage.mjs')
 const row={model:'deepseek-account/deepseek-flash',at:Date.parse('2026-12-30T09:00:00+08:00'),in:1000000,written:1000000,cached:1000000,out:1000000}
 assert.equal(ledgerPrice(row).totalCost,12.04)
 assert.equal(ledgerPrice({...row,at:row.at-1}).totalCost,6.02)
 assert.equal(ledgerPrice({...row,model:'deepseek-v4-pro'}).totalCost,45.3)
 for(const overrides of [{model:'other'},{at:null},{in:-1},{out:undefined}])assert.equal(ledgerPrice({...row,...overrides}),null)
})
test('native lookup is intent only, limited to provided tools in closed scenes',()=>{
 const rule={native:true,tool:null,allowed:['qq_chat_history','qq_send']}
 const check=(name,args='{}',native=true)=>score({rule:{...rule,native},message:{tool_calls:[{function:{name,arguments:args}}]}})
 assert.deepEqual(check('qq_chat_history'),[])
 assert.ok(check('qq_chat_history','{}',false).length)
 assert.ok(check('qq_chat_history','bad').length)
 assert.ok(check('qq_send').length)
 assert.ok(check('recall_memory').length)
})
test('only accept a direct title in a title question',()=>{
 const check=(content,title)=>score({rule:{tool:'life_recall',type:'novel',title},message:{content}})
 assert.deepEqual(check('《纸船》',true),[])
 assert.ok(check('《纸船》',false).length)
 assert.ok(check('忘了',true).length)
})
