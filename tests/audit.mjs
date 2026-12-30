import fs from 'node:fs'
import zlib from 'node:zlib'
import {pathToFileURL} from 'node:url'
export function audit(records,expected){
  let header,system='',context=''
  for(const r of records){
    if(r.type==='system/message'||r.type==='system/prompt') system=JSON.stringify(r.data)
    if((r.data?.source||r.source)?.kind==='runtime-context') context=JSON.stringify(r.data)
    if(r.type==='request/header') header={tools:r.data?.header?.tools,system,context}
  }
  if(!Array.isArray(header?.tools)) throw Error('最后请求没有可验证的工具表')
  const tools=header.tools.map(t=>t.function||t).filter(t=>/^(?:relationship_hint|life_recall|joy_(?:list|do)|group_feed|private_feed|social_read(?:_list)?|search_meme_wiki|moegirl_(?:search|page)|love_advice|real_life_(?:status|routine|interact))$/.test(t.name))
  const extra=/\b(?:relationship_hint|life_recall|joy_(?:list|do)|group_feed|private_feed|social_read(?:_list)?|search_meme_wiki|moegirl_(?:search|page)|love_advice|real_life_(?:status|routine|interact))\b/.test(header.system+header.context)
  const valid=tools.every(t=>typeof t.description==='string' && t.description.includes('使用规则：')===(expected==='rules') && !/(?:relationship_hint|life_recall|joy_(?:list|do)|group_feed|private_feed|social_read(?:_list)?|search_meme_wiki|moegirl_(?:search|page)|love_advice|real_life_(?:status|routine|interact))/.test(t.description))
  const names=tools.map(t=>t.name)
  return {names,extra,ok:valid&&!extra&&new Set(names).size===names.length&&(expected==='off'?!names.length:names.length>0),contextSeen:!!header.context,systemSeen:!!header.system}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [file,mode]=process.argv.slice(2)
  if(!['off','tools','rules'].includes(mode))throw Error('node audit.mjs 文件 off|tools|rules')
  const buf=fs.readFileSync(file)
  const raw=/\.zstd$/i.test(file)?zlib.zstdDecompressSync(buf):buf
  const result=audit(raw.toString().replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s)),mode)
  console.log(result)
  if(!result.ok)process.exitCode=1
}
