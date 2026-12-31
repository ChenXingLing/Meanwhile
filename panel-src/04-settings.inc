return function Panel({ toast }) {
  const call=profileCall
  const [effects,setEffects]=useState(null)
  async function saveEffects(){
    setBusy(true)
    try{
      const r=await call('/pool/effects',{effects})
      if(!r?.ok)return toast(r?.message||'保存失败')
      setEffects(null);reload();toast('活动联动已保存')
    }catch(e){toast(e.message)}finally{setBusy(false)}
  }
  const [state, setState] = useState(null)
  const [history, setHistory] = useState([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const reload = () => {
    call('/state').then((s) => { if (s?.ok) setState(s); else setErr('state 接口不对') }).catch((e) => setErr(String(e.message || e)))
    call('/history').then((r) => setHistory(r?.ok ? r.history || [] : [])).catch(() => {})
  }
  useEffect(() => { reload(); const t = setInterval(reload, 30000); return () => clearInterval(t) }, [])

  const setEnabled = async (on) => {
    setBusy(true)
    try {
      const r = await call('/enabled', { on })
      if (r?.ok) { toast(on ? '她的日子开起来了' : '先让她歇着'); reload() } else toast(r?.message || '没切成功')
    } catch (e) { toast('出错了：' + (e.message || e)) }
    setBusy(false)
  }

  async function changeLimit(delta){
    setBusy(true)
    try{
      const dailyMax=state.today.max+delta
      const r=await call('/configure',{patch:{dailyMax}})
      if(!r?.ok)return toast(r?.message||'保存失败')
      setDraft(old=>{const next={...old};delete next.dailyMax;return next})
      setState(s=>({...s,today:{...s.today,max:dailyMax}}))
      await controls()
    }catch(e){toast(e.message)}finally{setBusy(false)}
  }
  async function playJoy(id){
    setBusy(true)
    try{
      const r=await call('/pool/run',{id})
      toast(r?.message||'活动未执行')
    }catch(e){setErr(e.message)}finally{setBusy(false);reload()}
  }
  const toggle = async (id) => {
    try {
      const r = await call('/pool/toggle', { id })
      if (r?.ok) { toast(r.on ? '记回来了' : '先歇了这项'); reload() } else toast(r?.message || '没切成功')
    } catch (e) { toast('出错了：' + (e.message || e)) }
  }
  const action=(text,fn,disabled=false)=>button(text,fn,false,{disabled:busy||disabled})


  const rowStyle = { display: 'flex', gap: 8, alignItems: 'baseline', borderBottom: '1px dashed rgba(128,128,128,.25)', padding: '3px 0' }

  const browsing=!!state?.browsers?.some(b=>b.busy)
  useEffect(()=>{
    if(!browsing)return
    const t=setInterval(reload,2500)
    return ()=>clearInterval(t)
  },[browsing])
  async function readingOption(key,value){
    setBusy(true)
    try{
      const r=await call('/reading-options',{key,value})
      if(!r?.ok)throw Error(r?.message||'保存失败')
      reload()
    }catch(e){setErr(e.message)}finally{setBusy(false)}
  }
  async function browser(id,action){
    if(action==='clear'&&!window.confirm('清除此站点的登录状态？已保存的标题会保留。'))return
    setBusy(true)
    try{
      const res=await call('/browser',{id,action})
      if(!res?.ok)throw Error(res?.message||'浏览器忙，请稍后重试')
      setErr('')
      reload()
    }catch(e){setErr(e.message)}finally{setBusy(false)}
  }
  const shareText = (it) => it.state === 'queued' ? '已交宿主代发' : it.state === 'sent' ? '分享了' : it.state === 'failed' ? '分享失败' : '偷着乐，没发'

  const j=state?.journal
  async function manage(path,body={}){
    setBusy(true)
    try{
      const result=await call(path,body)
      if(!result?.ok)throw Error(result?.message||'操作失败')
      if(result.message)toast(result.message)
      setErr('')
      if(path==='/configure'){
        if(body.template)setOverrides(old=>{const next={...old};delete next[body.template];return next})
        else setDraft({})
        await controls()
      }
      setEdit(null)
      if(['关系','日记','灵感','创作','调试'].includes(tab))await inspect()
      reload()
    }catch(e){setMessage(e.message);setErr(e.message)}finally{setBusy(false)}
  }
  const [rulesDraft,setRulesDraft]=useState(null)
  async function saveRules(reset=false){
    const current=state.groupRules
    if(reset&&!window.confirm('恢复默认「在群里」文案并立即保存？开关保持已保存的状态。'))return
    setBusy(true)
    try{
      const r=await call('/group-rules',reset?{enabled:current.enabled,reset:true}:rulesDraft)
      if(!r?.ok)throw Error(r?.message||'保存失败')
      setRulesDraft(null);reload();toast('群聊专属规则已保存')
    }catch(e){toast(e.message)}finally{setBusy(false)}
  }
  const [tab,setTab]=useState('主页')
  const [readLog,setReadLog]=useState(null)
  async function loadReadLog(page=0,id){
    try{
      const r=await call('/readings',{page,id,action:id?'delete':'list'})
      if(!r?.ok)throw Error(r?.message||'读取失败')
      setReadLog(r)
    }catch(e){setReadLog(null);setErr(e.message)}
  }
  useEffect(()=>{
    if(tab==='阅读'&&!browsing)loadReadLog()
  },[tab,browsing])
  function readingHistory(){
    const log=readLog
    const plain=text=>h('div',{style:{whiteSpace:'pre-wrap',overflowWrap:'anywhere',userSelect:'text',lineHeight:1.65,margin:'6px 0'}},text)
    return block('阅读记录'+(log?' · '+log.total+' 次':''),
      note('只记录选中的帖子。保留详情页读到的文字，总结最多使用前 4000 字。旧记录可能只有推荐卡片。'),
      h('div',{style:flex},btn('刷新最近阅读',()=>loadReadLog()),log?.page>0&&btn('上一页',()=>loadReadLog(log.page-1)),log?.total>0&&note('第 '+(log.page+1)+' / '+Math.ceil(log.total/10)+' 页'),log&&(log.page+1)*10<log.total&&btn('下一页',()=>loadReadLog(log.page+1))),
      log&&!log.entries.length&&note('还没有阅读记录。可点击上方「试读」，完成后在这里查看。'),
      ...(log?.entries||[]).map(entry=>h('details',{key:entry.id,style:{...boxStyle,marginTop:8}},
        h('summary',{style:{cursor:'pointer',overflowWrap:'anywhere'}},!entry.items?entry.error:date(entry.at)+' · '+entry.site+' · '+entry.source+' · '+entry.items.length+' 条 · '+entry.items[0].title.slice(0,36)),
        ...(entry.items||[]).map((item,i)=>h('div',{key:i,style:{borderBottom:'1px solid var(--ab-line)',padding:'8px 0'}},
          h('strong',null,(i+1)+' · '+item.title),
          item.card&&item.card!==item.title&&plain(item.card),
          item.body&&block('正文 · 页面可见文字',plain(item.body)),
          plain(item.url))),
        entry.summary&&block('内容总结',plain(entry.summary)),
        entry.error&&note(entry.error),
        entry.opinion&&note((entry.opinionSaved?'已写入或合并观点 · ':'未写入观点库 · ')+entry.opinion),
        entry.material&&h('details',null,h('summary',null,'实际提交的阅读材料'),plain(entry.material)),
        entry.text?block(entry.source==='自主生活'?'用于回味的阅读材料':entry.source==='面板玩一次'?'手动执行结果（面板）':'返回给聊天工具的内容',plain(entry.text)):entry.summary||entry.error?null:note(entry.source==='面板试读'?'仅试读，没有发送给模型。':'尚未使用或本次活动中断。'),
        entry.reflection&&block('TA 的感想',plain(entry.reflection)),
        btn('删除这次记录',()=>{if(window.confirm('仅删除本次阅读记录，保留标题缓存、灵感、观点与会话。'))loadReadLog(log.page,entry.id)}))))
  }
  const [config,setConfig]=useState(null)
  const [draft,setDraft]=useState({})
  const [data,setData]=useState(null)
  const [edit,setEdit]=useState(null)
  const [template,setTemplate]=useState('stageWrap')
  const [message,setMessage]=useState('')
  const [nativeView,setNativeView]=useState(null)
  const [nativeMsg,setNativeMsg]=useState('')
  async function loadNative(body){
    setBusy(true)
    try{
      const r=await call('/native',body)
      if(!r?.ok)throw Error(r?.message||'读取失败')
      if(body?.action==='copy')setNativeMsg('已创建 '+r.name+'（'+r.id+'），尚未切换。')
      else {setNativeView(r);setNativeMsg(body?'设置已保存':'')}
    }catch(e){setNativeMsg(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{if(tab==='原生联动')loadNative()},[tab])
  const inspect=()=>call('/inspect').then(setData).catch(e=>setErr(e.message))
  const controls=()=>call('/controls').then(setConfig).catch(e=>setErr(e.message))
  useEffect(()=>{controls()},[])
  useEffect(()=>{if(['关系','日记','创作','灵感','调试'].includes(tab))inspect()},[tab])
  const date=t=>t?new Date(t).toLocaleString():'暂无'
  const dirty=Object.keys(draft).length>0
  const block=(name,...items)=>card(icons[tab],name,...items)
  const flag=(label,on,change,hint,key)=>field(label,switchFor(label,on,change,busy),hint,key)
  const select=(value,choices,onChange)=>h('select',{className:'ab-select',style,disabled:busy,value,onChange:e=>onChange(e.target.value)},Object.entries(choices).map(([k,v])=>h('option',{key:k,value:k},v)))
  const area=(v,change,maxLength,rows=4)=>h('textarea',{className:'ab-textarea',value:v||'',disabled:busy,rows,maxLength,onChange:e=>change(e.target.value)})
  const btn=(text,fn,primary=false)=>button(text,fn,primary,{disabled:busy})
  const open=(kind,original)=>{setMessage('');setEdit({kind,original,value:{...original,text:kind==='emotion'?original.summary:original.text}})}
  const update=(key,value)=>setEdit({...edit,value:{...edit.value,[key]:value}})
  function editor(){
    if(!edit)return null
    const {kind,value:v}=edit
    const emotion=kind==='emotion',diary=kind==='diary'
    return h('dialog',{ref:el=>{if(el&&!el.open)el.showModal()},onCancel:e=>{e.preventDefault();if(!busy)setEdit(null)},style:{...boxStyle,background:'var(--ab-card, Canvas)',color:'var(--ab-text, CanvasText)',width:'min(540px,94vw)',maxHeight:'84vh',padding:20,overflow:'auto'}},
      h('h3',null,emotion?'编辑情感记录':diary?'编辑日记 · '+v.day:'编辑创作灵感'),
      note(emotion?'升级意图和暧昧程度是评估线索，不会直接更改阶段。「有点暧昧」起可记录冲突，修复中也暂停主动分享。':diary?'同时填写愿望和目标活动后，次日该活动权重翻倍。勾选已完成会取消加权。修改正文不自动重写摘要或灵感。':'只影响以后开书。'),
      area(v.text,t=>update('text',t),emotion?240:diary?3000:70,diary?10:4),
      emotion&&field('升级意图',select(v.upgradeIntent,config.intent,t=>update('upgradeIntent',t))),
      emotion&&field('暧昧程度',select(v.flirt,config.flirt,t=>update('flirt',t))),
      emotion&&field('冲突状态',select(v.conflict,config.conflicts,t=>update('conflict',t))),
      emotion&&v.conflict!=='none'&&field('冲突备注',area(v.conflictNote,t=>update('conflictNote',t),180,2)),
      diary&&field('摘要',area(v.summary,t=>update('summary',t),70,2)),
      diary&&field('次日愿望',area(v.wish,t=>update('wish',t),70,2)),
      diary&&field('目标活动',select(v.next||'',{'':'无',...Object.fromEntries(state.joys.map(x=>[x.id,x.name]))},t=>update('next',t))),
      diary&&flag('已完成',v.done,on=>update('done',on)),
      message&&h('p',{role:'alert'},message),
      h('div',{style:{...flex,marginTop:12,justifyContent:'flex-end'}},btn('取消',()=>setEdit(null)),btn('保存记录',()=>manage('/edit',edit),true)))
  }
  const filtered=config?.list.filter(f=>f.group===tab)||[]
  const settings=filtered.length>0&&block(tab+'设置',
    ...filtered.map(f=>{
      const value=draft[f.key]??config.values[f.key]
      const change=v=>setDraft(old=>({...old,[f.key]:v}))
      const input=f.options?select(value,Object.fromEntries(f.options.map(o=>[o.value,o.label])),change):
        f.type==='switch'?switchFor(f.label,value,change,busy):
        inputBox({style:{...style,width:f.type==='number'?92:'100%'},disabled:busy,type:f.type,min:f.min,max:f.max,value:value??'',onChange:e=>change(f.type==='number'&&e.target.value!==''?Number(e.target.value):e.target.value)})
      return field(f.label+(f.type==='number'?' · '+f.min+'–'+f.max:''),input,state?.bodySleep&&f.key.startsWith('quiet')?'已由生理作息接管，关闭睡眠功能后此设置生效。':fieldHelp[f.key] || f.hint,f.key)
    }),h('div',{style:{...flex,marginTop:12}},btn('恢复本页默认值',()=>setDraft(old=>({...old,...Object.fromEntries(filtered.map(f=>[f.key,config.defaults[f.key]]))}))),note('修改后点击保存，切换分页会保留草稿。')))
  const [overrides,setOverrides]=useState({})
  const tplDirty=Object.keys(overrides).length>0
  const templates=config&&tab==='关系'&&block('关系提示词 · '+Object.keys(config.templates).length+' 项',
    select(template,config.labels,setTemplate),
    note('花括号内的变量会自动替换，例如 {stageName} 会变成当前关系阶段。请沿用下方原始模板的变量，不要填入工具名。恢复默认后仍需保存当前模板。'),
    area(overrides[template]??config.custom?.[template]??config.templates[template],v=>setOverrides({...overrides,[template]:v}),4000,8),
    h('div',{style:flex},btn('恢复默认',()=>setOverrides({...overrides,[template]:config.templates[template]})),
      Object.hasOwn(overrides,template)&&btn('保存当前模板',()=>manage('/configure',{template,text:overrides[template]}),true)),
    tplDirty&&note('待保存 · '+Object.keys(overrides).map(k=>config.labels[k]).join('、')),
    h('details',null,h('summary',null,'原始模板'),note(config.templates[template])))
  const changeTab=name=>{setTab(name);setErr('')}
  const nav=h('nav',{'aria-label':'设置分类',style:{display:'grid',gap:6,paddingBottom:10,borderBottom:'1px solid var(--ab-line)'}},
    Object.entries(groups).map(([group,names])=>h('div',{key:group,style:{display:'flex',gap:10,alignItems:'baseline'}},
      h('b',{className:'ab-small ab-muted',style:{flexShrink:0}},group),
      h('div',{style:{...tabStyle,marginTop:0,border:0}},names.map(name=>tabButton(name,tab,changeTab))))))
