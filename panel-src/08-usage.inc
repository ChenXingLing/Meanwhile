  const [allCards,setAllCards]=useState(false)
  const [span,setSpan]=useState(1)
  const [origin,setOrigin]=useState('')
  const [report,setReport]=useState(null)
  const [revision,refreshUsage]=useState(0)
  useEffect(()=>{
    if(tab!=='用量')return
    let live=true
    setReport(null)
    call('/usage',{days:span,source:origin,allCards}).then(r=>{
      if(live)setReport(r?.ok?r:{problem:r?.message||'无法读取用量'})
    }).catch(e=>{if(live)setReport({problem:e.message})})
    return ()=>{live=false}
  },[tab,span,origin,revision,allCards])
  function usagePage(){
    const header=h('div',{style:flex},
      ...[1,7,30].map(n=>btn(n===1?'今日':'近 '+n+' 天',()=>setSpan(n),span===n)),
      btn(allCards?'所有人格合计':'当前人格',()=>setAllCards(!allCards)),btn('刷新用量',()=>refreshUsage(v=>v+1)))
    if(!report?.ok)return block('独立请求用量',header,note(report?.problem||'读取中…'))
    const {total:t,items,fees}=report
    const yuan=n=>'¥'+n.toFixed(6)
    const vector=items.find(x=>x.task==='向量检索与索引')
    const match=items.find(x=>x.task==='观点匹配')
    const text=items.filter(x=>x!==vector&&x!==match)
    const sum=k=>text.reduce((n,r)=>n+r[k],0)
    const max=Math.max(1,...text.map(r=>r.input+r.output))
    const fmt=n=>n.toLocaleString('zh-CN')
    return h('div',null,header,
      block('宿主账本 · 所有人格的独立用量',
        report.warning?note(report.warning):!t.records?note('所选日期暂无可归属的账单记录。'):
          h('div',null,h('strong',null,'输入 '+fmt(t.in)+'　输出 '+fmt(t.out)+' Token'),
            note('缓存读取 '+fmt(t.cached)+' · 缓存写入 '+fmt(t.written)+' · '+t.records+' 条记录')),
        note('按北京时间自然日只读 AuraBot 账本。缓存单列，不重复合计。含手动调用，账本可能延迟更新或缺少记录，以下筛选只影响插件明细。')),
      fees&&block('💰 DeepSeek 参考费用 · 所有人格',
        h('div',{style:row},h('strong',null,fees.priced?yuan(fees.peak+fees.offPeak):'暂无可计价记录'),'当前'+fees.current),
        fees.priced>0&&h('div',null,
          h('p',null,'高峰 '+yuan(fees.peak)+'　空闲 '+yuan(fees.offPeak)),
          note('输入未命中及缓存写入 '+yuan(fees.miss)+' · 缓存命中 '+yuan(fees.hit)+' · 输出 '+yuan(fees.output))),
        note('已计价 '+fees.priced+' 条 · 未计价 '+fees.unpriced+' 条。仅折算账本中的 Flash / V4 Pro 独立请求，未知模型或缺少用量、时间的记录不计入金额。'),
        note(fees.schedule+'按每条记录的时间和 '+fees.snapshot+' 单价快照估算，第三方渠道可能不同，实际扣费以服务商账单为准。'),
        fees.calendarUnknown&&note('部分年份未收录节假日，按普通工作日和周末估算。')),
      block('功能明细 · 可见文本估算',
        field('请求来源',select(origin,{'':'全部','运行':'自动与聊天触发','手动':'面板操作与调试'},setOrigin)),
        note('仅统计本模块启用后额外发起的模型请求。宿主普通对话、工具续轮、米缸查询、本地出图均不计。'),
        report.error&&note(report.error),
        h('p',null,sum('calls')+' 次请求 · 失败或空返回 '+sum('failed')+' 次 · 约 '+fmt(sum('input')+sum('output'))+' Token'),
        ...text.map(r=>h('div',{key:r.task,style:{marginBottom:12}},
          h('div',{style:row},h('strong',null,r.task),r.calls+' 次 · 约 '+fmt(r.input+r.output)+' Token'),
          h('progress',{max,value:r.input+r.output,style:{width:'100%',accentColor:'var(--ab-sea)'}}),
          note('输入约 '+fmt(r.input)+' · 输出约 '+fmt(r.output)+' · 平均 '+Math.round(r.ms/Math.max(1,r.calls))+' ms · 失败或空返回 '+r.failed))),
        note('按可见字符粗估，图片、隐藏上下文及宿主内部重试不纳入估算。请求次数与账单条数可能不同。保存最近 30 个有记录的日期，仅写入汇总。')),
      block('观点匹配效率',
        note('匹配机会 '+(match?.eligible||0)+' · 实际注入 '+(match?.adopted||0)+' · 超时跳过 '+(match?.expired||0)),
        note('匹配包含缓存命中和本地筛选，手动预览不计入实际注入。超时停止等待，已发出的请求仍可能产生费用。'),
        note('向量检索与索引调用 '+(vector?.calls||0)+' 次，批处理按批次计，未折算 Token。')))
  }
