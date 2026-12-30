import assert from 'node:assert/strict'
import {trial} from './lib/trial.mjs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
const {parseMessageEvent}=await import(pathToFileURL(join(process.argv[2],'src/chat/inbound.js')))
const c={enabled:true,dryRun:true,ownerQQ:'10001',botQQ:'90001',allow:{private:['20002'],groups:['30003']}}
let route,send,scope='A',received=[],now=Date.now()
const settings={enabled:true}
const original=Date.now
Date.now=()=>now
try{
  const hub={onMessage:event=>{
    const m=parseMessageEvent(event,c.botQQ,{})
    received.push(m)
    const meta={chatId:m.chatId}
    for(const [type,data] of [['text',{text:'一'}],['text',{text:'二'}],['image',{file:'base64://iVBORw=='}],['record',{file:'base64://UklGRA=='}]]){
      assert.equal(send([{type,data}],meta),null)
    }
  }}
  trial({config:()=>c,nativeScope:()=>scope,route:(p,f)=>route=f,on:(p,f)=>send=f,core:{hub,http:{body:r=>r}},saveSettings:v=>Object.assign(settings,v)},()=>settings)
  const call=b=>route({method:'POST',action:'send',text:'在吗',...b})
  for(const chat of ['private:10001','private:20002','group:30003']){
    now+=2000
    const r=await call({chat,at:true,sender:'40004'})
    assert.ok(r.ok,r.message)
    const m=received.at(-1)
    assert.equal(m.chatId,chat)
    assert.equal(m.mentioned,chat.startsWith('group'))
    assert.equal(m.userId,m.mentioned?'40004':chat.split(':')[1])
    assert.equal(r.rows.length,5)
    assert.match(r.rows[3].parts[0].src,/^data:image/)
    assert.match(r.rows[4].parts[0].src,/^data:audio/)
    assert.equal((await call({action:'poll',chat,version:r.version})).rows,undefined)
  }
  now+=2000
  for(const b of [{chat:'private:666'},{chat:'group:666'},{text:'／active'},{text:'/silent'},{headers:{'sec-fetch-site':'cross-site'}}])assert.equal((await call(b)).ok,false)
  assert.equal((await call({action:'life',value:true})).life,true)
  scope='B'
  assert.deepEqual((await call({action:'poll'})).rows,[])
  c.debug=true
  assert.equal((await call({})).ok,false)
  c.debug=false;c.dryRun=false
  assert.equal((await call({})).ok,false)
  assert.equal(received.length,3)
  assert.equal(send([],{chatId:'private:10001'}),undefined)
  console.log('PASS host parser, chats, previews, modes, scope, commands and allowlist')
}finally{Date.now=original}
