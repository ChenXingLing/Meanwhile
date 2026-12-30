import assert from 'node:assert/strict'
import {createReader,choosePost,digest} from './lib/reader.mjs'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const feed=[1,2,3].map(i=>({title:'标题'+i,url:'https://tieba.baidu.com/p/12345'+i}))
assert.equal(await choosePost('tieba',feed,[{id:'123451'}],async()=>2,()=>0.99),2)
assert.equal(await choosePost('tieba',feed,[],async()=>99,()=>0.99),0)
assert.equal(await choosePost('tieba',feed.slice(0,1),[{id:'123451',at:Date.now()}]),-1)
let count=0
const api={personaStyle:()=>'',ask:async({text})=>{
  count++
  assert.equal(JSON.parse(text).正文.length,4000)
  return JSON.stringify({summary:'简述',feeling:'感想',opinion:'想法'})
}}
assert.equal((await digest(api,{title:'标题',body:'长'.repeat(5000)},false)).opinion,'')
assert.equal(count,1)
console.log('PASS selection, fallback, cooldown and digest limit')
if(process.argv.includes('--electron')){
  const dir=mkdtempSync(join(tmpdir(),'meanwhile-reader-'))
  mkdirSync(join(dir,'lib'))
  const src=readFileSync(new URL('./lib/browser.cjs',import.meta.url),'utf8')
  const fixture=function(){
    ses.protocol.handle('https',request=>{
      const u=new URL(request.url)
      let html=''
      if(u.pathname.startsWith('/mo/'))return new Response('{}')
      if(u.pathname==='/f')html='<div class="u_username">已登录</div><li class="j_thread_list"><span title="置顶">顶</span><a href="/p/123456">PINNED</a></li><a href="/p/111111">A</a><a href="/p/222222">B</a>'
      else if(u.pathname==='/')html='<div class="AppHeader-profileEntry"><div class="Avatar">登录态</div></div><a href="/question/12345/answer/12346">C</a>'
      else if(u.pathname==='/explore')html='<div class="side-bar"><div class="user-avatar">用户</div></div><section class="note-item"><a href="/explore/abc123456789?xsec_token=secret"><div class="title">D</div></a></section>'
      else if(site==='tieba')html='<div class="d_post_content">贴吧正文</div>'
      else if(site==='zhihu')html='<div class="AnswerItem"><div class="RichText">回答正文</div></div>'
      else if(u.searchParams.get('xsec_token')==='secret')html='<div style="display:none" id="detail-desc">隐藏</div><div class="note-container"><div class="desc">笔记正文</div></div>'
      return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8'}})
    })
  }
  writeFileSync(join(dir,'lib/browser.cjs'),src.replace('ses=session.defaultSession','ses=session.defaultSession;('+fixture.toString()+')()'))
  const routes={},calls=[],ideas=[],opinions=[],selections=[]
  const reader=createReader({dir,log:console,route:(p,f)=>routes[p]=f,core:{http:{body:r=>r}},nativeScope:()=>1,personaStyle:()=>'',ask:async(o,title)=>{
    calls.push(title)
    if(title.includes('选帖')){
      selections.push(o.text)
      return '1'
    }
    assert.match(o.text,/正文/)
    return JSON.stringify({summary:'简述',feeling:'感想',opinion:'想法'})
  }},dir,()=>({interestRead:true,readOpinion:true}),()=>{},{inspire:x=>ideas.push(x),opinion:x=>{opinions.push(x);return {item:{}}}})
  for(const site of ['tieba','zhihu','xhs']){
    const result=await reader.read(site,'自主生活')
    assert.ok(result.ok,site+result.detail)
    assert.equal(result.titles.length,1)
    assert.equal(result.thought,'感想')
  }
  const log=await routes['/readings']({method:'POST'})
  assert.equal(log.total,3)
  assert.ok(log.entries.every(e=>e.opinionSaved&&e.items.length===1&&e.items[0].body.includes('正文')))
  assert.doesNotMatch(JSON.stringify(log),/secret|PINNED/)
  assert.equal(calls.length,4)
  assert.equal(selections.length,1)
  assert.doesNotMatch(selections[0],/PINNED/)
  assert.equal(ideas.length,3)
  assert.equal(opinions.length,3)
  console.log('PASS isolated Electron: three sites, one post per read, IPC choice, opinions, ideas and archives')
}
