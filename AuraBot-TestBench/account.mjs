import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=import.meta.dirname
const runtimeDir = path.join(root, '.work', 'runtime-next', 'dsh')
const runtimeUrl = pathToFileURL(runtimeDir + path.sep).href
const provider = 'deepseek-account'

export function assembleTranscript(chunks) {
  const issues = []
  const blocks = new Map()
  const counts = {totalChunks: 0, blockStarts: 0, textDeltas: 0, reasoningDeltas: 0, toolArgumentDeltas: 0, blockEnds: 0, usageChunks: 0}
  let text = '', reasoning = '', usage = null, finish = null, sawFinish = false
  const numeric = index => Number.isInteger(index) && index >= 0
  const ensure = (chunk, type) => {
    let block = blocks.get(chunk.index)
    if (!block) {
      if (!['text', 'reasoning', 'tool-call'].includes(type)) return null
      block = type === 'tool-call' ? {type, index: chunk.index, id: '', name: '', arguments: ''} : {type, index: chunk.index, text: ''}
      blocks.set(chunk.index, block)
    }
    if (block.type !== type) {
      issues.push(`index ${chunk.index}: ${chunk.type} 与已登记的 ${block.type} 块冲突`)
      return null
    }
    return block
  }
  for (const chunk of chunks) {
    counts.totalChunks++
    if (sawFinish) issues.push(`finish 之后仍收到 ${chunk?.type ?? '未知'} chunk`)
    if (!chunk || typeof chunk !== 'object') {
      issues.push('收到非对象 chunk')
      continue
    }
    if (chunk.type === 'finish') {
      if (sawFinish) issues.push('收到重复 finish')
      if (!chunk.reason?.kind) issues.push('finish 缺少 reason.kind')
      finish = {kind: chunk.reason?.kind ?? 'unknown', requestId: chunk.requestId ?? chunk.reason?.requestId ?? null, traceId: chunk.traceId ?? chunk.reason?.traceId ?? null, failure: chunk.reason?.failure ? {...chunk.reason.failure} : null, replayState: chunk.replayState}
      sawFinish = true
    } else if (chunk.type === 'usage') {
      counts.usageChunks++
      if (!chunk.usage || typeof chunk.usage !== 'object') issues.push('usage chunk 缺少 usage 对象')
      else usage = {...chunk.usage}
    } else if (chunk.type === 'block-start') {
      counts.blockStarts++
      if (!numeric(chunk.index)) issues.push(`block-start index 非法：${chunk.index}`)
      else if (blocks.has(chunk.index)) issues.push(`index ${chunk.index}: block-start 重复`)
      else blocks.set(chunk.index, chunk.blockType === 'tool-call' ? {type: 'tool-call', index: chunk.index, id: chunk.id ?? '', name: chunk.name ?? '', arguments: ''} : {type: chunk.blockType, index: chunk.index, text: ''})
    } else if (chunk.type === 'text-delta' || chunk.type === 'reasoning-delta') {
      const type = chunk.type === 'text-delta' ? 'text' : 'reasoning'
      counts[type === 'text' ? 'textDeltas' : 'reasoningDeltas']++
      if (typeof chunk.text !== 'string') issues.push(`${chunk.type}.text 不是字符串`)
      else if (type === 'text') text += chunk.text
      else reasoning += chunk.text
      if (!numeric(chunk.index)) {
        issues.push(`${chunk.type} index 非法：${chunk.index}`)
        continue
      }
      const block = ensure(chunk, type)
      if (block && typeof chunk.text === 'string') block.text += chunk.text
    } else if (chunk.type === 'tool-call-delta') {
      counts.toolArgumentDeltas++
      if (!numeric(chunk.index)) {
        issues.push(`tool-call-delta index 非法：${chunk.index}`)
        continue
      }
      if (typeof chunk.argumentsDelta !== 'string') issues.push('tool-call-delta.argumentsDelta 不是字符串')
      const block = ensure(chunk, 'tool-call')
      if (!block) continue
      for (const key of ['id', 'name']) {
        const keyInChunk = key === 'name' ? 'name' : 'id'
        const value = chunk[keyInChunk]
        if (typeof value === 'string' && value) {
          if (!block[key]) block[key] = value
          else if (block[key] !== value) issues.push(`index ${chunk.index}: tool call ${key} 改变`)
        }
      }
      if (typeof chunk.argumentsDelta === 'string') block.arguments += chunk.argumentsDelta
    } else if (chunk.type === 'block-end') {
      counts.blockEnds++
      if (!numeric(chunk.index) || !chunk.block) {
        issues.push('block-end 缺少合法 index 或 block')
        continue
      }
      const prior = blocks.get(chunk.index), ended = chunk.block
      if (!prior) issues.push(`index ${chunk.index}: block-end 前没有该块的开头`)
      else if (prior.type !== ended.type) issues.push(`index ${chunk.index}: block-end 类型 ${ended.type} 与开头 ${prior.type} 不一致`)
      else if (['text', 'reasoning'].includes(ended.type) && prior.text !== ended.text) issues.push(`index ${chunk.index}: block-end.${ended.type} 与增量拼接不一致`)
      else if (ended.type === 'tool-call' && (prior.id !== ended.id || prior.name !== ended.name || prior.arguments !== ended.arguments)) issues.push(`index ${chunk.index}: block-end.tool-call 与增量拼接不一致`)
      blocks.set(chunk.index, {...ended, index: chunk.index})
    } else issues.push(`未知 chunk 类型：${String(chunk.type)}`)
  }
  const ordered = [...blocks.values()].sort((a, b) => a.index - b.index)
  const blockText = type => ordered.filter(block => block.type === type).map(block => block.text).join('')
  if (text !== blockText('text')) issues.push('可见文本与 block-end 文本块不一致')
  if (reasoning !== blockText('reasoning')) issues.push('思考文本与 block-end 推理块不一致')
  if (!sawFinish) issues.push('流结束但没有收到 finish')
  const {replayState, ...publicFinish} = finish ?? {}
  return {text, reasoning, blocks: ordered, usage, finish: finish ? {...publicFinish, replayStatePresent: replayState !== undefined} : null, replayState, toolCalls: ordered.filter(block => block.type === 'tool-call'), counts, issues}
}


export function convert(input,model,api){
 const messages=input.messages.map(m=>{
   const content=Array.isArray(m.content)?m.content.map(b=>{
     if(b.type!=='text')throw Error('仅支持文本')
     return {type:'text',text:b.text}
   }):m.content?[{type:'text',text:m.content}]:[]
   switch(m.role){
    case 'system':return api.createSystemMessage(content.map(b=>b.text).join('\n'))
    case 'user':return api.createUserMessage({content,source:{kind:'user'}})
    case 'assistant':
     for(const c of m.tool_calls??[])content.push({type:'tool-call',id:c.id,name:c.function.name,arguments:c.function.arguments})
     return api.createAssistantMessage({content,source:{provider,model}})
    case 'tool':return api.createToolResultMessage({content,callId:m.tool_call_id,isError:false})
    default:throw Error('未知角色')
   }
 })
 return {messages,...(input.tools?.length?{tools:input.tools.map(t=>t.function)}:{})}
}

export async function connect(model,reportDir){
    if (!fs.existsSync(path.join(runtimeDir, 'node_modules', '@deepseek-ai', 'dsh-app-boot', 'lib', 'index.js'))) {
      throw new Error('未找到 .work/runtime-next/dsh，请先按 README 准备新版测试环境')
    }
    const bootModule = new URL('node_modules/@deepseek-ai/dsh-app-boot/lib/index.js', runtimeUrl).href
    const {boot} = await import(bootModule)
    const messageModule = new URL('node_modules/@deepseek-ai/dsh-llm/lib/types/message.js', runtimeUrl).href
    const api = await import(messageModule)

    const compositionPath = path.join(reportDir, 'composition.yml')
    fs.writeFileSync(compositionPath, [
      '- id: credentials', "  name: '@deepseek-ai/dsh-credentials-local'", '  config:', '    watch: false',
      '- id: authorization', "  name: '@deepseek-ai/dsh-authorization'",
      '- id: llm', "  name: '@deepseek-ai/dsh-llm'",
      '- id: deepseek-auth', "  name: '@deepseek-ai/dsh-deepseek-auth'",
      '- id: deepseek-account', "  name: '@deepseek-ai/dsh-deepseek-account'",
      '- id: llm-deepseek-account', "  name: '@deepseek-ai/dsh-llm-deepseek-account'",
      '- id: llm-deepseek-api-key', "  name: '@deepseek-ai/dsh-llm-deepseek-api-key'",
      '',
    ].join('\n'))
    const ctx = await boot('aurabot-live', compositionPath, [], undefined, runtimeUrl)

 try{
  if((await ctx.deepseekAccount.getState()).status==='signed-out')throw Error('请先登录 DSH')
  const info=await ctx.llm.resolveModelInfo(provider,model)
  if(!info.reasoning?.efforts?.some(e=>e.id==='off'))throw Error('模型不支持关闭思考')
  return {close:()=>ctx.fiber.dispose(),async send(input,maxTokens){
    const chunks=[]
    const request={...convert(input,model,api),provider,model,reasoningEffort:'off',maxTokens,signal:AbortSignal.timeout(60000)}
    for await(const c of ctx.llm.stream(request))chunks.push(c)
    const t=assembleTranscript(chunks)
    const message={content:t.text,tool_calls:t.toolCalls.map(c=>({id:c.id,function:{name:c.name,arguments:c.arguments}}))}
    return {message,usage:t.usage,finish:t.finish?.kind,error:t.issues[0]||finishError(t.finish?.kind)}
  }}
 }catch(e){await ctx.fiber.dispose();throw e}
}

export function finishError(kind){
 if(kind==='max-tokens')return '输出达到长度上限，需复核'
 if(!['stop','tool-calls'].includes(kind))return '生成异常'
}

export function stopOnError(result,chain){
 if(!result.error)return false
 return !!chain||result.finish!=='max-tokens'||result.error!==finishError('max-tokens')
}
