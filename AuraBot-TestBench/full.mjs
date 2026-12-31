import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import {join,basename} from 'node:path'

export async function run(){
 const root=fs.mkdtempSync('reports/full-')
 const lines=['# 双版本市场包验收','','仅使用模拟 QQ 和模型。七天剧本按日推进，每天调度一次自主生活回调，手动触发日记与限额检查。','']
 function runNode(...args){
   const r=spawnSync(process.execPath,args,{encoding:'utf8',maxBuffer:8e6})
   if(r.error)throw r.error
   process.stdout.write(r.stdout)
   process.stderr.write(r.stderr)
   if(r.status!==0)process.exitCode=1
   return r
 }
 const dirs=[]
 for(const flag of [[],['--next']]){
   const result=runNode('runner.mjs',...flag)
   const dir=result.stdout.split(/\r?\n/).find(s=>/[/\\]batch-[\w-]+$/.test(s))
   if(!dir||!fs.existsSync(join(dir,'metrics.json'))){lines.push('批次未完成');process.exitCode=1;continue}
   const {profile,results}=JSON.parse(fs.readFileSync(join(dir,'results.json')))
   const audit=runNode('audit.mjs',dir)
   const link='../'+basename(dir)
   lines.push('- AuraBot '+profile.aura+' · '+results.filter(r=>r.pass).length+'/'+results.length+' · 审计'+(audit.status===0?'通过':'失败')+' · [报告]('+link+'/report.md) · [提示词]('+link+'/prompts.html) · [链路]('+link+'/trace.html)')
   dirs.push(dir)
 }
 if(!process.exitCode&&dirs.length===2){
   const diff=runNode('compare.mjs',...dirs)
   lines.push('', '跨版本结构比较'+(diff.status===0?'通过':'失败')+' · [差异](../'+basename(dirs[1])+'/comparison.json) · [左右对照](../'+basename(dirs[1])+'/diff.html)')
 }else lines.push('批次未全部通过，跳过跨版本比较。')
 fs.writeFileSync(join(root,'report.md'),lines.join('\n'))
 console.log(root+'/report.md')
}

