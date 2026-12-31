import {Readable} from 'node:stream'
import assert from 'node:assert/strict'

// Keep the fixtures concise, but exercise the real JSON parser and route registration.
export function panelRequest(path,handler,options){
  assert.equal(options?.access,'panel',path)
  return (input={})=>{
    const {headers={},...body}=input
    const read=['/profiles','/controls','/state','/history','/inspect','/knowledge','/physiology','/native','/rice','/breeze','/studio'].includes(path)
    const method=['POST','GET'].includes(body.method)?body.method:read&&!Object.keys(body).length?'GET':'POST'
    if(body.method===method)delete body.method
    return handler(Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]),{headers,method}))
  }
}
