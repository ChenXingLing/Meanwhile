import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'

if (+process.versions.node.split('.')[0] !== 24) throw Error('Use Node 24')
process.chdir(import.meta.dirname)
const args=process.argv.slice(2)
const next=args[0]==='--next'
if(next)args.shift()
const level=/^--patch=[12]$/.test(args[0])?Number(args.shift().at(-1)):0
const name = next?'runtime-next':fs.readFileSync('.work/current','ascii').trim()
if (!/^runtime-[\w-]+$/.test(name)) throw Error('Run python prepare.py')
const runtime = path.resolve('.work', name, 'dsh')
const version=p=>JSON.parse(fs.readFileSync(path.join(runtime,p,'package.json'))).version
const dsh=version('node_modules/@deepseek-ai/dsh-app-boot')
const aura=version('../host/package')
if(dsh!==(next?'0.4.0-rc.2':'0.3.0-rc.4')||aura!==(next?'1.3.5':'1.3.4'))throw Error('Unexpected runtime')
const profile={dsh,aura,source:next?'npm':'app.asar',node:process.version}
console.log(profile)
const zip = '../dist/meanwhile-v1.0.0.zip'
const sha256 = createHash('sha256').update(fs.readFileSync(zip)).digest('hex')
fs.mkdirSync('reports',{recursive:true})
const cases=JSON.parse(fs.readFileSync('cases.json'))
if(level)cases.policy='01 工具策略监听'
if(level===2)cases.tone='02 动态语气合成'
const queue=args.length?args:Object.keys(cases)
if(queue.some(id=>!Object.hasOwn(cases,id))||new Set(queue).size!==queue.length)throw Error('Invalid case')
const suite=fs.mkdtempSync(path.resolve('reports/batch-'))
console.log(suite)
const patches=level?await (await import('./patches.mjs')).preparePatches(runtime,suite,level):null
const results=[]
async function test(id){
const home=path.join(suite,id)
const data = path.join(home,'aura')
const target = path.join(data,'modules','meanwhile')
fs.mkdirSync(target,{recursive:true})
const env = {
  ...(patches?{BENCH_HOST:patches.host}:{}),
  HOME:home, USERPROFILE:home, DSH_HOME:path.join(home,'.dsh'),
  AURABOT_DATA_DIR:data, TEMP:home, TMP:home, APPDATA:home,
  LOCALAPPDATA:home, TEST_KEY:'dummy', NODE_NO_WARNINGS:'1'
}
for (const key of ['SystemRoot','WINDIR','PATH','COMSPEC','PATHEXT']) env[key]=process.env[key]
const unzip = spawnSync('tar',['xf',zip,'-C',target])
if (unzip.status!==0) throw unzip.error ?? Error(unzip.stderr)
if(id==='policy'){
 const probe=path.join(data,'modules','bench-policy')
 fs.mkdirSync(probe)
 fs.writeFileSync(path.join(probe,'index.mjs'),"export default {id:'bench-policy',name:'Bench',api:1,version:'1.0.0',setup(api){api.on('tool/policy',(policy,info)=>({...policy,denyOwn:info.sessionId?['joy_list']:[]}))}}")
}
if(id==='tone'){
 const dest=path.join(home,'.dsh/profiles/desktop/node_modules/dsh-aurabot-qq/src/chat')
 fs.mkdirSync(dest,{recursive:true})
 fs.copyFileSync(path.join(patches.host,'src/chat/reply.js'),path.join(dest,'reply.js'))
}
console.log(home)
const script = path.join(runtime,path.basename(suite)+'-'+id+'.mjs')
fs.writeFileSync(script,fs.readFileSync('bench.mjs'))
let pass=true
for(const phase of id==='restart'?['seed','resume']:['main']){
 const log=fs.openSync(path.join(home,'console.log'),'a')
 const child=spawn(process.execPath,[script],{cwd:home,env:{...env,CASE:id,PHASE:phase},stdio:['ignore',log,log],timeout:40000})
 fs.closeSync(log)
 const [code]=await once(child,'close')
 if(code!==0||!fs.existsSync(path.join(home,phase==='seed'?'seed.json':'verified.json'))){pass=false;break}
}
const details=pass?JSON.parse(fs.readFileSync(path.join(home,'verified.json'))):{}
results.push({id,pass,...details})
console.log(pass?'PASS':'FAIL',id)
}
async function worker(){while(queue.length)await test(queue.shift())}
await Promise.all([worker(),worker(),worker()])
if(patches)profile.patches=patches.restore()
fs.writeFileSync(path.join(suite,'results.json'),JSON.stringify({profile,sha256,results},null,2))
const total=results.filter(r=>r.pass).length
fs.writeFileSync(path.join(suite,'report.md'),[
 '# Meanwhile '+(level===2?'01+02 补丁':level?'01 补丁':'市场版')+'自动验收 · '+total+'/'+results.length+' 通过','',
 'DSH '+dsh+' ('+profile.source+') 精简服务组合 · AuraBot '+aura+' · 模拟 QQ 和模型','',
 '市场包 SHA-256 '+sha256,'',...(level?['增强包 SHA-256 '+profile.patches.extrasSha256,'','补丁应用、语法、倍率及逐文件还原均通过。','']:[]),
 '| 用例 | 结果 | 工具数 | 证据 |','|---|---|---:|---|',
 ...results.map(r=>'| '+cases[r.id]+' | '+(r.pass?'通过':'失败')+' | '+(r.tools?.length||'—')+' | [事件]('+r.id+'/trace.jsonl) · [日志]('+r.id+'/console.log) |'),
 '', '拦截用例观察 3.5 秒。未验证桌面 UI、完整继承工具、真实模型或真实 QQ。'
].join('\n'))
process.exitCode=total===results.length?0:1



