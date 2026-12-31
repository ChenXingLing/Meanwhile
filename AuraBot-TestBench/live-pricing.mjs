import {classifyBeijingTime,costBreakdown} from '../modules/meanwhile/lib/pricing.mjs'
export * from '../modules/meanwhile/lib/pricing.mjs'

export function nextPeriodChange(at = new Date()) {
  let time = Math.floor(at.getTime() / 60000) * 60000
  const first = classifyBeijingTime(new Date(at)).period
  for (let i = 0; i < 8 * 24 * 60; i++, time += 60000) {
    if (i > 0 && classifyBeijingTime(new Date(time)).period !== first) return new Date(time)
  }
  return null
}

// tokenizer is not exposed locally; overestimate CJK as one token per character and keep a margin for budgeting.
export function estimateInputTokens(text) {
  let weight = 0
  for (const character of text) weight += character.codePointAt(0) <= 0x7f ? 0.25 : 1
  return Math.ceil(weight) + 24
}

export function budgetInputTokens(estimate) {
  return Math.ceil(estimate * 1.25)
}

export function formatCny(amount) {
  return `¥${amount.toFixed(6)}`
}

export function formatDuration(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours) return `${hours} 小时 ${minutes} 分钟`
  if (minutes) return `${minutes} 分钟`
  return `${seconds} 秒`
}

export function checkBudget(spent,reserve,limit){
  if(![spent,reserve,limit].every(n=>Number.isFinite(n)&&n>=0)||spent+reserve>limit)
    throw Error('剩余预算不足')
}
export function usageCost(usage,rates){
  if(!Number.isSafeInteger(usage?.inputTokens)||!Number.isSafeInteger(usage?.outputTokens))
    throw Error('缺少用量，停止调用')
  return costBreakdown(usage,rates).totalCost
}
