// Exercise the released module wrapper and transaction. No boot or socket.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const root=path.join(import.meta.dirname,'reports')
fs.mkdirSync(root,{recursive:true})
const home=fs.mkdtempSync(path.join(root,'artwork-'))
process.chdir(home)
Object.assign(process.env,{HOME:home,USERPROFILE:home,DSH_HOME:home,AURABOT_DATA_DIR:home})
const {scopeCoreForModule}=await import('./.work/runtime-next/host/package/src/core/modules.js')
const {createArtworkDelivery}=await import('./.work/runtime-next/host/package/src/chat/artwork-delivery.js')
const daily=path.join(home,'modules-data/daily/images')
fs.mkdirSync(daily,{recursive:true})
const art={artworkId:'work1',image:path.join(daily,'paint-2026-1.png'),text:'测试'}
fs.writeFileSync(art.image,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'))
const other=path.join(home,'paint-2026-1.png')
fs.copyFileSync(art.image,other)
const owner='private:99000002'
let reservations=0,receipt={},calls=[]
const commits=[]
const policy={reserve(){return {ok:true,reserveId:String(++reservations)}},commit(id,{outcome}){commits.push([id,outcome])}}
const opts={enginePolicyName:'purpose',enginePolicy:policy}
const hub={subagentFor(){},deliverArtwork:createArtworkDelivery({
  getConfig:()=>({enabled:true,ownerQQ:'99000002'}),resolvePurposePolicy:()=>policy,
  dataRoot:()=>home,sendSegments:(to,segments)=>{calls.push({to,segments});return receipt}
})}
const send=id=>scopeCoreForModule({hub},id).hub.deliverArtwork
const purpose=send('purpose')
const cases={}
async function check(name,promise,status){
  const r=await promise
  assert.equal(r.status,status,name)
  cases[name]=r
}
await check('Meanwhile 模块',send('meanwhile')(owner,art,opts),'blocked')
await check('群聊',purpose('group:99000005',art,opts),'blocked')
await check('非注册策略',purpose(owner,art,{...opts,enginePolicy:{}}),'blocked')
await check('相册外图片',purpose(owner,{...art,image:other},opts),'failed')
assert.equal(reservations,0)
assert.equal(calls.length,0)
await check('缺少回执',purpose(owner,art,opts),'unknown')
receipt={message_id:12345}
await check('有效回执',purpose(owner,art,opts),'sent')
assert.equal(calls.length,2)
assert.equal(reservations,2)
for(const {to,segments} of calls){
  assert.equal(to,owner)
  assert.deepEqual(segments.map(s=>s.type),['image','text'])
}
assert.deepEqual(commits,[['1','uncertain'],['2','sent']])
fs.writeFileSync('results.json',JSON.stringify({cases,reservations,commits,calls},null,2))
console.log(home,cases)
