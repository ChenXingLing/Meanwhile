import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

export async function preparePatches(runtime,suite,level){
 const source=path.resolve(runtime,'../host/package')
 const host=path.join(suite,'host')
 fs.cpSync(source,host,{recursive:true})
 const archive=path.resolve('../dist/meanwhile-extras-v1.0.2.zip')
 const available=['01a-rest.patch', '01b-topics.patch', '01c-tools.patch', '01d-bubbles.patch', '02-meanwhile-breeze.patch']
 const files=(typeof level==='string'?available.filter(n=>n.startsWith(level+'-')):available.slice(0,level===1?4:5)).map(n=>'patches/'+n)
 assert.ok(files.length)
 execFileSync('tar',['xf',archive,'-C',suite,...files])
 const git=(...args)=>execFileSync('git',['-c','core.autocrlf=false','apply',...args],{cwd:host,env:{...process.env,GIT_CEILING_DIRECTORIES:suite}})
 const changed=new Set()
 for(const file of files){
   const p=path.join(suite,file)
   for(const m of fs.readFileSync(p,'utf8').matchAll(/^--- a\/(.+)$/gm))changed.add(m[1])
   git('--check',p)
   git(p)
 }
 for(const file of changed)execFileSync(process.execPath,['--check',path.join(host,file)])
 const probe=path.join(suite,'probe')
 fs.mkdirSync(probe)
 execFileSync(process.execPath,[path.resolve('patch-probe.mjs'),String(level)],{
   cwd:probe,env:{SystemRoot:process.env.SystemRoot,HOME:probe,USERPROFILE:probe,DSH_HOME:probe,AURABOT_DATA_DIR:probe,TEMP:probe,TMP:probe}
 })
 const restore=()=>{
   for(const f of files.slice().reverse())git('-R',path.join(suite,f))
   for(const f of changed)assert.ok(fs.readFileSync(path.join(host,f)).equals(fs.readFileSync(path.join(source,f))),f)
   return {files,changed:[...changed],extrasSha256:createHash('sha256').update(fs.readFileSync(archive)).digest('hex'),restored:true}
 }
 return {host,restore}
}
