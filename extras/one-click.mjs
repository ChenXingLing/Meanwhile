import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {homedir} from 'node:os'
const here=import.meta.dirname
const join=path.join
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const digest=p=>fs.existsSync(p)?createHash('sha256').update(fs.readFileSync(p)).digest('hex'):null
const patches={'01a':'01a-rest','01b':'01b-topics','01c':'01c-tools','01d':'01d-bubbles','02':'02-meanwhile-breeze'}
const trial=['module.json','index.mjs','panel.js','lib/runtime.mjs','lib/journal.mjs','lib/trial.mjs']
function prepare(ids='',moduleDir=join(homedir(),'.dsh/plugins-data/aurabot/modules/meanwhile'),hostDir=join(homedir(),'.dsh/profiles/desktop/node_modules/dsh-aurabot-qq')){
 const choices=[...new Set(ids.split(','))]
 if(choices.some(k=>k!=='trial'&&!Object.hasOwn(patches,k)))throw Error('请选择 trial,01a,01b,01c,01d,02 中的一项或多项')
 const roots={module:fs.realpathSync(moduleDir)}
 const mod=json(join(roots.module,'module.json'))
 if(mod.id!=='meanwhile'||mod.version!==json(join(here,'base.json')).version)throw Error('市场版不匹配')
 const files=new Set(['module/module.json'])
 const list=choices.filter(k=>k!=='trial').map(k=>join(here,'patches',patches[k]+'.patch'))
 if(list.length){
   roots.host=fs.realpathSync(hostDir)
   const pkg=json(join(roots.host,'package.json'))
   if(pkg.name!=='dsh-aurabot-qq'||!['1.3.4','1.3.5'].includes(pkg.version))throw Error('不支持的 AuraBot 版本')
   files.add('host/package.json')
   for(const p of list)for(const m of fs.readFileSync(p,'utf8').matchAll(/^--- a\/([\w./-]+)$/gm))files.add('host/'+m[1])
 }
 if(choices.includes('trial'))for(const name of trial)files.add('module/'+name)
 const folder=fs.mkdtempSync(join(here,'plan-'))
 const rows=[]
 for(const name of files){
   const [key,...parts]=name.split('/')
   const target=join(roots[key],...parts),after=join(folder,'new',name)
   if(parts.includes('..')||fs.realpathSync(path.dirname(target))!==path.dirname(target)||fs.existsSync(target)&&!fs.lstatSync(target).isFile())throw Error('不支持链接或异常路径 '+target)
   fs.mkdirSync(path.dirname(after),{recursive:true})
   const before=digest(target)
   if(before)fs.copyFileSync(target,after)
   else if(name!=='module/lib/trial.mjs')throw Error('缺少 '+name)
   rows.push({name,target,before,after})
 }
 if(list.length){
   const git=(...args)=>execFileSync('git',['-c','core.autocrlf=false','apply',...args,...list],{cwd:join(folder,'new/host'),env:{...process.env,GIT_CEILING_DIRECTORIES:folder}})
   git('--check')
   git()
 }
 if(choices.includes('trial'))execFileSync(process.execPath,[join(here,'install.mjs'),'install',join(folder,'new/module')])
 for(const r of rows){
   r.hash=digest(r.after)
   if(!r.hash)throw Error('准备失败 '+r.name)
   if(r.hash!==r.before&&r.name.startsWith('host/'))execFileSync(process.execPath,['--check',r.after])
 }
 const plan=join(folder,'plan.json')
 fs.writeFileSync(plan,JSON.stringify({choices,rows},null,2))
 const quote=s=>'"'+s.replaceAll('%','%%')+'"'
 const cmd=[process.execPath,import.meta.filename,'apply',plan,digest(plan)].map(quote).join(' ')
 const bat=join(here,'一键安装.bat')
 fs.writeFileSync(bat,['@echo off','setlocal DisableDelayedExpansion','chcp 65001 >nul','echo Meanwhile '+choices.join(' '),cmd,'if errorlevel 1 goto failed','echo 安装成功，请重新打开 DSH。','pause','exit /b 0',':failed','echo 安装未完成，请将上方提示发给大肥鱼。','pause','exit /b 1',''].join('\r\n'),{flag:'wx'})
 console.log(bat)
}
function apply(plan,hash){
 if(!hash||digest(plan)!==hash)throw Error('安装清单已变化，请重新生成')
 const {rows,choices}=json(plan)
 const ps=join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe')
 const active=execFileSync(ps,['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; @(Get-Process | Where-Object { $_.ProcessName -in @('DeepSeek Harness','DSH') }).Count"],{encoding:'utf8'}).trim()
 if(active!=='0')throw Error('请从托盘完全退出 DSH，稍后再双击安装。')
 console.log('所选项目',choices.join(', '))
 const folder=path.dirname(plan)
 const changed=rows.filter(r=>r.hash!==r.before)
 if(!changed.length)return console.log('已安装，无需重复操作')
 for(const r of rows){
   if(digest(r.target)!==r.before||digest(r.after)!==r.hash)throw Error('文件已变化或已安装，请重新核对 '+r.name)
 }
 const backup=join(folder,'backup')
 fs.mkdirSync(backup)
 console.log('备份目录',backup)
 for(const r of changed)if(r.before){
   const dest=join(backup,r.name)
   fs.mkdirSync(path.dirname(dest),{recursive:true})
   fs.copyFileSync(r.target,dest)
   if(digest(dest)!==r.before)throw Error('备份校验失败 '+r.name)
 }
 const done=[]
 function replace(src,dst,want){
   const tmp=dst+'.'+randomUUID()+'.tmp'
   try{
     fs.copyFileSync(src,tmp,fs.constants.COPYFILE_EXCL)
     if(digest(tmp)!==want)throw Error('校验失败 '+dst)
     fs.renameSync(tmp,dst)
   }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
 }
 try{
   for(const r of changed){
     if(digest(r.target)!==r.before)throw Error('文件已变化 '+r.name)
     replace(r.after,r.target,r.hash)
     done.push(r)
   }
   for(const r of done)if(digest(r.target)!==r.hash)throw Error('安装校验失败 '+r.name)
 }catch(e){
   for(const r of done.reverse()){
     try{if(r.before)replace(join(backup,r.name),r.target,r.before);else fs.unlinkSync(r.target)}
     catch(err){console.error('自动还原失败，请使用备份恢复',r.name,err.message)}
   }
   throw e
 }
}
try{
 const [mode,...args]=process.argv.slice(2)
 if(mode==='prepare')prepare(...args)
 else if(mode==='apply')apply(...args)
 else throw Error('用法 node one-click.mjs prepare trial,01a,01b,01c,01d,02 [模块目录] [宿主目录]')
}catch(e){console.error(e.message);process.exitCode=1}
