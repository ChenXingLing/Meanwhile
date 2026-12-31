import test from 'node:test'
import assert from 'node:assert/strict'
import {
  checkBudget, usageCost, PRICING, budgetInputTokens, classifyBeijingTime, costBreakdown, estimateInputTokens,
  formatCny, getModelPricing, nextPeriodChange,
} from './live-pricing.mjs'

const beijing = text => new Date(text + '+08:00')
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`)

test('工作日北京时间的峰谷边界为左闭右开', () => {
  const cases = [
    ['2026-12-31T08:59:59', 'offPeak'], ['2026-12-31T09:00:00', 'peak'],
    ['2026-12-31T11:59:59', 'peak'], ['2026-12-31T12:00:00', 'offPeak'],
    ['2026-12-31T13:59:59', 'offPeak'], ['2026-12-31T14:00:00', 'peak'],
    ['2026-12-31T17:59:59', 'peak'], ['2026-12-31T18:00:00', 'offPeak'],
  ]
  for (const [time, period] of cases) assert.equal(classifyBeijingTime(beijing(time)).period, period, time)
  assert.equal(classifyBeijingTime(beijing('2026-12-31T09:00:00')).label, '高峰时段')
  assert.equal(classifyBeijingTime(beijing('2026-12-31T09:00:00')).weekday, '周四')
})

test('周末与法定节假日全天空闲，不依赖调休表', () => {
  const saturday = classifyBeijingTime(beijing('2027-01-02T10:00:00'))
  assert.equal(saturday.isWeekend, true)
  assert.equal(saturday.period, 'offPeak')
  const holiday = classifyBeijingTime(beijing('2026-10-02T10:00:00'))
  assert.equal(holiday.isHoliday, true)
  assert.equal(holiday.holiday, '国庆节')
  assert.equal(holiday.period, 'offPeak')
  assert.match(holiday.reason, /法定节假日/)
  assert.equal(classifyBeijingTime(beijing('2027-01-04T09:00:00')).period, 'peak')
  assert.equal(classifyBeijingTime(beijing('2027-06-09T15:00:00')).holiday, '端午节')
  assert.equal(classifyBeijingTime(new Date('2026-12-31T16:30:00Z')).beijingTime, '2027-01-01 00:30:00')
})

test('未知年份按工作日窗口保守判断并标记未收录', () => {
  const unknown = classifyBeijingTime(beijing('2030-01-02T10:00:00'))
  assert.equal(unknown.period, 'peak')
  assert.equal(unknown.calendarKnown, false)
  assert.match(unknown.reason, /未收录/)
})

test('下次峰谷切换对齐整分钟并跨夜、跨周末', () => {
  assert.equal(classifyBeijingTime(nextPeriodChange(beijing('2026-12-31T05:34:20'))).beijingTime, '2026-12-31 09:00:00')
  assert.equal(classifyBeijingTime(nextPeriodChange(beijing('2026-12-31T11:59:59'))).beijingTime, '2026-12-31 12:00:00')
  assert.equal(classifyBeijingTime(nextPeriodChange(beijing('2026-12-31T18:00:00'))).beijingTime, '2027-01-04 09:00:00')
  assert.equal(classifyBeijingTime(nextPeriodChange(beijing('2026-12-18T18:00:00'))).beijingTime, '2026-12-21 09:00:00')
  assert.equal(classifyBeijingTime(nextPeriodChange(beijing('2027-01-01T18:00:00'))).beijingTime, '2027-01-04 09:00:00')
})

test('官方快照：Flash 与 Pro 空闲价为高峰价一半', () => {
  const flash = getModelPricing('deepseek-flash')
  assert.deepEqual({...flash.offPeak}, {cacheHit: 0.02, cacheMiss: 1, output: 4})
  assert.deepEqual({...flash.peak}, {cacheHit: 0.04, cacheMiss: 2, output: 8})
  for (const model of Object.values(PRICING.models)) {
    for (const field of ['cacheHit', 'cacheMiss', 'output']) close(model.offPeak[field] * 2, model.peak[field])
  }
  assert.equal(PRICING.checkedAt, '2026-12-31')
})

test('费用拆分：缓存命中、未命中与输出分别计价且互斥', () => {
  const usage = {inputTokens: 80, outputTokens: 5, cacheReadTokens: 20, cacheWriteTokens: 10, reasoningTokens: 3}
  const flash = getModelPricing('deepseek-flash')
  const off = costBreakdown(usage, flash.offPeak)
  assert.equal(off.cacheHitTokens, 20)
  assert.equal(off.cacheMissTokens, 90)
  assert.equal(off.outputTokens, 5)
  close(off.totalCost, 0.0001104)
  const peak = costBreakdown(usage, flash.peak)
  close(peak.totalCost, 0.0002208)
  close(peak.totalCost, off.totalCost * 2)
  assert.equal(formatCny(off.totalCost), '¥0.000110')
  assert.equal(formatCny(peak.totalCost), '¥0.000221')
})

test('思考 tokens 不重复计费，缺少缓存字段按零处理', () => {
  const flash = getModelPricing('deepseek-flash')
  const base = costBreakdown({inputTokens: 100, outputTokens: 10}, flash.offPeak)
  const withReasoning = costBreakdown({inputTokens: 100, outputTokens: 10, reasoningTokens: 9}, flash.offPeak)
  close(base.totalCost, 0.00014)
  equalClose(withReasoning.totalCost, base.totalCost)
})

test('非法 usage 被拒绝而不是静默算成零', () => {
  const flash = getModelPricing('deepseek-flash')
  assert.throws(() => costBreakdown({inputTokens: -1, outputTokens: 1}, flash.offPeak), /无效/)
  assert.throws(() => costBreakdown({outputTokens: Number.NaN}, flash.offPeak), /无效/)
})

test('输入 token 预算保守估算与 25% 余量', () => {
  assert.equal(estimateInputTokens('1234'), 25)
  assert.equal(estimateInputTokens('你好'), 26)
  assert.equal(estimateInputTokens('你好OK'), 27)
  assert.equal(budgetInputTokens(80), 100)
  assert.equal(budgetInputTokens(81), 102)
  assert.ok(estimateInputTokens('DEEPSEEK实时接口') > 10)
})

test('32 token 输出预算的基础估算费用上限低于一分钱', () => {
  const estimate = estimateInputTokens('这是一次实时连通性测试。请只回复：OK')
  const budget = budgetInputTokens(estimate)
  const pro = getModelPricing('deepseek-v4-pro')
  const peak = costBreakdown({inputTokens: budget, outputTokens: 32}, pro.peak)
  assert.ok(peak.totalCost < 0.01)
  assert.ok(peak.totalCost > 0)
})

test('未收录模型明确报错', () => {
  assert.throws(() => getModelPricing('deepseek-chat'), /未收录/)
})

function equalClose(actual, expected) {
  close(actual, expected)
}

test('付费请求预算不足或用量不全时停止',()=>{
  assert.throws(()=>checkBudget(0.6,0.5,1),/预算/)
  assert.throws(()=>checkBudget(0,NaN,1),/预算/)
  checkBudget(0,0.25,1)
  for(const usage of [undefined,{}, {inputTokens:5}])
    assert.throws(()=>usageCost(usage,PRICING.models['deepseek-flash'].peak),/缺少用量/)
})
