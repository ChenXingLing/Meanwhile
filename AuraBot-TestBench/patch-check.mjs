import {preparePatches} from './patches.mjs'
import fs from 'node:fs'
import path from 'node:path'
process.chdir(import.meta.dirname)
fs.mkdirSync('reports',{recursive:true})
for(const r of ['runtime-next',fs.readFileSync('.work/current','utf8').trim()]){
 if(!/^runtime-[\w-]+$/.test(r))throw Error('Run python prepare.py')
 for(const level of ['01a','01b','01c','01d','02',1,2]){
  const dir=fs.mkdtempSync(path.resolve('reports/pre-'))
  const test=await preparePatches('.work/'+r+'/dsh',dir,level)
  const result=test.restore()
  fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify({r,level,...result},null,2))
  console.log(r,level,dir)
 }
}
