// Run only in the temporary profile created by preparePatches.
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const host=path.resolve('../host')
const selected=process.argv[2]
const full=['1','2'].includes(selected)
const voice=['02','2'].includes(selected)
assert.equal(process.env.AURABOT_DATA_DIR,process.cwd())
 const {normalize}=await import(pathToFileURL(path.join(host,'src/core/config.js')))
 if(full||selected==='01d')for(const [value,want] of [[undefined,5],[1,1],[0,0.5],[8,5]])assert.equal(normalize({chat:{bubbleGapScale:value}}).chat.bubbleGapScale,want)
 if(voice){
   const {parseReply}=await import(pathToFileURL(path.join(host,'src/chat/reply.js')))
   assert.equal(parseReply('<voice>你好</voice>').items[0].kind,'voice')
   assert.ok(!JSON.stringify(parseReply('<voice tone="坏|标签">你好</voice>')).includes('坏|标签'))
 }

const {createPurpose}=await import(pathToFileURL(path.join(host,'src/purpose/module.js')))
const cfg={enabled:true,ownerQQ:'99000002',speakUp:{allow:['99000003']},allow:{private:['99000003'],groups:[]}}
const paused=[]
const use=id=>id==='meanwhile'?{pauseNative(friend){paused.push(friend);return true},breeze:{hint:()=>true}}:null
if(full||selected==='01a'){
await createPurpose({log:{},getConfig:()=>cfg,use}).tick()
assert.deepEqual(paused,['','99000003'])
}
if(voice){
 const {default:qq}=await import(pathToFileURL(path.join(host,'src/modules/qq-tools/index.js')))
 const out=[]
 const hub={deliver(...args){out.push(args);return {sentTypes:['record']}}}
 let build
 qq.setup({config:()=>cfg,use,core:{hub},tool(fn){build=fn}})
 const send=build({chat:{kind:'private',chatId:'private:99000002'},level:'full'}).find(t=>t.name==='qq_send_message')
 const msg={text:'晚安',voice:true,tone:'轻声'}
 await send.execute({...msg,target:'private:99000004'})
 assert.equal(out.length,0)
 await send.execute({...msg,target:'private:99000003'})
 assert.deepEqual(out,[['private:99000003','晚安',{voice:true,tone:'轻声'}]])
}

