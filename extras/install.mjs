// Run only with DSH stopped. Patch the selected module, never the host.
import {existsSync,readFileSync,writeFileSync,renameSync,unlinkSync,lstatSync,realpathSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {homedir} from 'node:os'
import {createHash,randomUUID} from 'node:crypto'
const local=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const hash=s=>createHash('sha256').update(s).digest('hex')
const hooks=local('trial/hooks.inc'), page=local('trial/page.inc')
const trial=local('trial/trial.mjs')
const edits={
  'index.mjs':[
    ["import {createSocialReader}", "import {trial} from './lib/trial.mjs'\nimport {createSocialReader}"],
    ['    api.lifeSpeechGuard=speechGuard','    trial(api,cfg)\n    api.lifeSpeechGuard=speechGuard'],
    ["dryRun?'试运行暂停后台生活'","dryRun&&!cfg().trialLife?'试运行未开启后台生活'"]
  ],
  'lib/journal.mjs':[['host.dryRun||api.runtime.modelBlocked()', 'host.dryRun&&!cfg().trialLife||api.runtime.modelBlocked()']],
  'lib/runtime.mjs':[['host.debug||host.dryRun)', 'host.debug||host.dryRun&&!cfg().trialLife)']],
  'panel.js':[
    ["source!=='状态预览')debugLoad","source!=='状态预览'&&source!=='试运行对话')debugLoad"],
    ["'状态预览','诊断'","'状态预览','试运行对话','诊断'"],
    ["状态预览:'🔍',诊断:","状态预览:'🔍',试运行对话:'🧪',诊断:"],
    ['  function debugPage(){',hooks+'  function debugPage(){'],
    ["    if(source==='状态预览'){",page+"    if(source==='状态预览'){"]
  ]
}
function convert(name,text,reverse){
  for(const [a,b] of edits[name]){
    const [from,to]=reverse?[b,a]:[a,b]
    if(text.split(from).length!==2)throw Error('无法唯一定位增强项，请核对版本及本地修改：'+name)
    text=text.replace(from,()=>to)
  }
  return text
}
function write(file,text){
  if(text===null)return unlinkSync(file)
  const tmp=file+'.'+randomUUID()+'.tmp'
  writeFileSync(tmp,text,{flag:'wx'})
  try{renameSync(tmp,file)}finally{if(existsSync(tmp))unlinkSync(tmp)}
}
function main(){
  const [mode,path]=process.argv.slice(2)
  if(!['install','remove','check'].includes(mode)||process.argv.length>4)throw Error('用法 node install.mjs check|install|remove [模块目录]')
  const root=realpathSync(resolve(path||join(homedir(),'.dsh/plugins-data/aurabot/modules/meanwhile')))
  const manifest=JSON.parse(local('base.json'))
  const module=JSON.parse(readFileSync(join(root,'module.json'),'utf8'))
  if(module.id!=='meanwhile'||module.version!==manifest.version||module.api!==1)throw Error('仅支持 Meanwhile '+manifest.version+' 市场版')
  if(lstatSync(join(root,'lib')).isSymbolicLink())throw Error('不支持链接目录 lib')
  const plan=[]
  for(const name of ['lib/trial.mjs','lib/runtime.mjs','lib/journal.mjs','panel.js','index.mjs']){
    const file=join(root,name)
    if(existsSync(file)&&!lstatSync(file).isFile())throw Error('非常规文件 '+file)
    const before=existsSync(file)?readFileSync(file,'utf8'):null
    let after,enhanced
    if(name==='lib/trial.mjs'){
      if(before!==null&&before!==trial)throw Error('已有不同版本的 '+name)
      enhanced=before!==null
      after=mode==='remove'?null:trial
    }else{
      if(before===null)throw Error('缺少 '+name)
      enhanced=hash(before)!==manifest.files[name]
      const base=enhanced?convert(name,before,true):before
      if(hash(base)!==manifest.files[name])throw Error('文件不匹配，未覆盖 '+name)
      const full=convert(name,base,false)
      if(enhanced&&before!==full||convert(name,full,true)!==base)throw Error('补丁校验失败 '+name)
      if(name==='panel.js')new Function(full)
      after=mode==='remove'?base:full
    }
    plan.push({file,before,after,enhanced})
  }
  console.log(root)
  if(mode==='check'){
    console.log(plan.every(p=>p.enhanced)?'已安装增强':plan.some(p=>p.enhanced)?'部分安装，请重新安装或移除':'市场版，可安装增强')
    return
  }
  const applied=[]
  try{
    for(const p of mode==='remove'?plan.reverse():plan){
      if(p.before===p.after)continue
      write(p.file,p.after)
      applied.push(p)
    }
  }catch(e){
    for(const p of applied.reverse())write(p.file,p.before)
    throw e
  }
  console.log(mode==='remove'?'已恢复市场版':'已启用试运行增强')
}
try{main()}catch(e){console.error(e.message);process.exitCode=1}
