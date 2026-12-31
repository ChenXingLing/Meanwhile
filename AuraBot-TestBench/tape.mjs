import fs from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

export function events(dir,id){
 return fs.readFileSync(join(dir,id,'trace.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)
}
export function signature(body){
 // Stable across random tags, timestamps and ports. Tool schemas are part of the contract.
 return createHash('sha256').update(JSON.stringify([body.messages.map(m=>[m.role,m.tool_call_id]),body.tools??[]])).digest('hex')
}
export function tape(dir,id){
 const rows=[]
 let row
 for(const {kind,obj,phase} of events(dir,id)){
   if(kind==='request'){
     row={phase,body:obj,hash:signature(obj),text:'',args:''}
     rows.push(row)
   }
   if(kind!=='chunk')continue
   const {delta,finish_reason}=obj.choices[0]
   row.text+=delta.content??''
   for(const t of delta.tool_calls??[]){
     if(t.index!==0)throw Error('Unsupported multi-call recording')
     if(t.id)row.call=t.id
     row.tool??=t.function.name
     row.args+=t.function.arguments??''
   }
   if(finish_reason)row.end=finish_reason
 }
 return rows.map(({text,args,tool,end,...r})=>{
   if(!end&&id==='interrupt'&&r.phase==='seed')return {...r,interrupted:true}
   if(!end||end!==(tool?'tool_calls':'stop'))throw Error('Incomplete recording '+id)
   return {...r,reply:tool?{tool,args:JSON.parse(args)}:{answer:text}}
 })
}
