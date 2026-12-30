import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const h=process.argv[2]
if(h){
  const path=join(h,'src/chat/reply.js')
  const code=readFileSync(process.argv[3]||path,'utf8').replace(/from '([.][^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,pathToFileURL(path)).href))
  const {parseReply,hasInvalidVoiceMarkup}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
  const tagged='<voice tone="轻声">好</voice>|||<voice tone="急促">好</voice>'
  assert.equal(hasInvalidVoiceMarkup(tagged),false)
  assert.deepEqual(parseReply(tagged).items.map(x=>x.tone),['轻声','急促'])
  assert.deepEqual(parseReply('<voice>好</voice>').items,[{kind:'voice',value:'好'}])
  assert.equal(parseReply('<voice tone="低声">好|||晚安</voice>').items[0].value,'好\n晚安')
  assert.equal(parseReply('<voice tone="低声">好').items[0].value,'好')
  assert.equal(parseReply('<voice tone="低声">好</voice>',{voice:true}).items[0].value,'好')
  const src=process.argv[3]?join(process.argv[3],'..','..'):join(h,'src')
  const hub=readFileSync(join(src,'chat/hub.js'),'utf8')
  const host=readFileSync(join(src,'host.js'),'utf8')
  const {splitSpeakable}=await import(pathToFileURL(join(h,'src/chat/faces.js')))
  let sent=[],texts=[],active=true,broken=false
  const use=id=>id==='voice'?{speak:()=>{throw Error('old')}}:{breeze:{active:()=>active,speak:(text,meta)=>{
    assert.equal(meta.tone,'轻声')
    assert.equal(text,'晚安')
    if(broken)throw Error('mock failed')
    return {wav:Buffer.from('test-wav'),engine:'mock'}
  }}}
  const tts=Function('use',host.slice(host.indexOf('  const tts = {'),host.indexOf('  hub = createHub('))+';return tts')(use)
  const env={tts,splitSpeakable,cleanOutboundText:v=>v,cleaningFor:()=>({}),log:{warn(){},debug(){}},sendText:(id,text)=>texts.push(text),sendSegments:(id,seg)=>sent.push(seg),bump(){},FILE_TIMEOUT_MS:200}
  const start=hub.indexOf('  async function sendVoice(')
  const send=Function(...Object.keys(env),hub.slice(start,hub.indexOf('\n  }',start)+4)+';return sendVoice')(...Object.values(env))
  assert.equal(await send('private:1','晚安',null,null,{tone:'轻声'}),true)
  assert.equal(sent[0][0].data.file,'base64://'+Buffer.from('test-wav').toString('base64'))
  broken=true
  assert.equal(await send('private:1','晚安',null,null,{tone:'轻声'}),false)
  assert.deepEqual(texts,['晚安'])
  active=false
  await assert.rejects(tts.speak('好'),/old/)
  console.log('PASS host tone, plain, malformed, multi-bubble, send, fallback and original engine')
}
let route,dispose,busy=false,reqs=[]
const config={ownerQQ:'1',ownerLevel:'full',voice:{enabled:true}}
const settings={enabled:true}
const api={config:()=>config,core:{http:{body:b=>b}},onDispose:f=>dispose=f,route:(path,f)=>route=f,
  saveSettings:v=>Object.assign(settings,v),use:k=>k==='voice'?{}:null}
const fixture=mkdtempSync(join(tmpdir(),'meanwhile-voice-'))
process.env.MEANWHILE_VOICE_DIR=fixture
const {createBreeze}=await import('./lib/breeze.mjs')
mkdirSync(join(fixture,'refs'))
writeFileSync(join(fixture,'refs','sample.wav'),Buffer.concat([Buffer.from('RIFF0000WAVE'),Buffer.alloc(128)]))
const service=createBreeze(api,()=>settings,{ready:()=>true},{busy:()=>busy},()=>{})
const call=(action,settings)=>route({method:'POST',action,settings})
const original=global.fetch
global.fetch=async(url,opts)=>{
  if(url.endsWith('/health'))return Response.json({status:'ok',sample_rate:24000})
  reqs.push({url,data:opts.body})
  return new Response(Buffer.alloc(960),{headers:{'content-type':'audio/pcm','x-sample-rate':'22050'}})
}
try{
  assert.equal(service.active(),false)
  const o=(await route({})).settings
  o.enabled=true;o.record=true
  o.cpp.voiceId='local1'
  o.torch.instruction='自然';o.torch.ref='sample.wav';o.torch.transcript='测试'
  assert((await call('save',o)).ok)
  const where={chat:{kind:'private',userId:'1'},level:'full'}
  assert.match(service.hint(where),/tone=/)
  assert.equal(service.hint({...where,level:'chat'}),'')
  assert.equal(service.hint({chat:{kind:'system'},level:'full'}),'')
  const {wav}=await service.speak('好',{tone:'轻声'})
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.readUInt32LE(24),22050)
  assert.equal(reqs[0].data.get('instruction'),'轻声')
  assert.equal(reqs[0].data.get('voice_id'),'local1')
  assert(!reqs[0].data.has('ref_audio'))
  o.engine='torch'
  assert((await call('save',o)).ok)
  await service.speak('好',{tone:'轻快'})
  assert.equal(reqs[1].data.get('text'),'好')
  assert.equal(reqs[1].data.get('instruction'),'自然。轻快')
  assert(reqs[1].data.get('ref_audio').size>100)
  assert(reqs[1].url.includes(':8772/'))
  o.dynamic=false
  await call('save',o)
  assert.equal(service.hint(where),'')
  await service.speak('好',{tone:'不应出现'})
  assert.equal(reqs[2].data.get('instruction'),'自然')
  busy=true
  await assert.rejects(service.speak('好',{}),/画室/)
  busy=false
  global.fetch=async()=>new Response('',{status:409})
  await assert.rejects(service.speak('好',{}))
  assert.equal((await route({})).rows.length,5)
  assert.equal((await call('save',{...o,timeout:0})).ok,false)
  console.log('PASS both Breeze multipart requests, WAV, scene, drawing lock and failure handling')
}finally{global.fetch=original;dispose();rmSync(fixture,{recursive:true})}
