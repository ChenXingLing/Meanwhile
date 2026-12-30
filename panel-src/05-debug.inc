  const [sim,setSim]=useState({scene:'',switches:'auto',match:false,text:'你是不是还在生我的气？',stage:'',band:'',conflict:''})
  const [preview,setPreview]=useState(null)
  const [debug,setDebug]=useState(null)
  const [sessionQuery,setSessionQuery]=useState('')
  const [sessions,setSessions]=useState([])
  const [sid,setSid]=useState('')
  const [view,setView]=useState(null)
  const [filter,setFilter]=useState('')
  const [source,setSource]=useState('插件调用')
  const debugLoad=async(action='list',id,index)=>{
    setBusy(true);setErr('')
    try{
      const r=await call('/debug',{action,id,index})
      if(!r?.ok)throw Error(r?.message||'读取失败')
      if(action==='export'){toast('已导出到 '+r.path);return}
      if(action==='sessions'){
        setSessions(r.sessions);setView(null)
        setSid(r.sessions.find(s=>s.sessionId===sid)?.sessionId||r.sessions[0]?.sessionId||'')
      }else if(action==='view')setView(r)
      else setDebug(r)
    }catch(e){setErr(e.message);setView(null)}finally{setBusy(false)}
  }
  useEffect(()=>{if(tab==='调试'&&source!=='状态预览')debugLoad(source==='插件调用'?'list':'sessions')},[tab,source])
  const [audit,setAudit]=useState({})
  const [auditToken]=useState({n:0})
  async function auditCall(action='status',extra={}){
    const n=++auditToken.n
    if(action!=='status')setBusy(true)
    try{
      const r=await call('/ai-audit',{action,...extra})
      if(n!==auditToken.n)return
      if(!r?.ok)throw Error(r?.message||'审计接口不可用')
      setAudit(r)
    }catch(e){toast(e.message)}finally{if(action!=='status')setBusy(false)}
  }
  useEffect(()=>{
    if(tab==='调试'&&source==='宿主会话')auditCall()
  },[tab,source])
  useEffect(()=>{
    if(tab!=='调试'||source!=='宿主会话'||busy)return
    const timer=setInterval(()=>auditCall(),audit.progress?1800:30000)
    return ()=>clearInterval(timer)
  },[tab,source,busy,!!audit.progress])
  function debugPage(){
    const fmt=x=>typeof x==='string'?x:JSON.stringify(x,null,2)
    const mark=(word,key)=>h('mark',{key,style:{background:'#ffd584',color:'#412400',borderRadius:3,padding:'0 2px'}},word)
    function highlight(name,text){
      const report=source==='状态预览'?preview?.check:source==='宿主会话'?view?.check:null
      const needles=[...new Set((report?.issues||[]).filter(x=>x.source===name&&x.needle).map(x=>x.needle))]
      if(!needles.length)return text
      const pieces=[]
      let at=0
      for(let n=0;n<100;n++){
        let pos=-1,word=''
        for(const needle of needles){
          const i=text.indexOf(needle,at)
          if(i>=0&&(pos<0||i<pos)){pos=i;word=needle}
        }
        if(pos<0)break
        pieces.push(text.slice(at,pos),mark(word,n))
        at=pos+word.length
      }
      return [...pieces,text.slice(at)]
    }
    function checks(r,kind){
      if(!r)return null
      const hint=kind==='call'?'仅统计插件提交的提示文本。':!r.known?'未记录工具表，跳过缺失和重名检查。':kind==='preview'?'按插件构建表检查，尚未经宿主过滤。':r.baseline?'同会话最近构建于 '+date(r.baseline)+'。差异可能来自过滤、配置或状态变化。':'未做构建对照，仅核对本次请求内的工具引用。'
      return h('section',{style:{...boxStyle,padding:12,margin:'12px 0'}},
        h('strong',null,(kind==='call'?'输入估算':'轻量自检')+' · 约 '+r.total.toLocaleString()+' Token'),
        kind!=='call'&&h('span',{style:{marginLeft:10,color:r.count?'var(--ab-warn)':'inherit'}},r.count?r.count+' 项待核对':r.known?'已检查项未发现冲突':'检查信息有限'),
        note(hint+' 按可见文本和工具定义粗估，不含模型输出，不能用作计费依据。'),
        r.issues.map((x,i)=>h('div',{key:i,style:{marginTop:9,borderLeft:'3px solid var(--ab-warn)',paddingLeft:10}},
          h('b',null,x.source+' · '+x.reason),
          h('div',{style:{whiteSpace:'pre-wrap',overflowWrap:'anywhere',lineHeight:1.65}},x.before,mark(x.needle,'hit'),x.after))),
        r.count>r.issues.length&&note('仅展示前 '+r.issues.length+' 项。'),
        h('details',{style:{marginTop:9}},h('summary',{style:{cursor:'pointer'}},'分项开销 · '+r.parts.length+' 项'),
          r.parts.map(([label,n])=>h('div',{key:label,style:{display:'grid',gridTemplateColumns:'minmax(88px,1fr) 2fr auto',alignItems:'center',gap:8,marginTop:7}},
            h('span',null,label),h('progress',{max:r.total,value:n,style:{width:'100%',accentColor:'var(--ab-sea)'}}),
            h('span',null,n.toLocaleString()+' · '+(100*n/r.total).toFixed(1)+'%')))))
    }

    const section=(name,x,open=false)=>{
      const text=Array.isArray(x)?x.map(y=>y?.role?('【'+y.role+'】\n'+y.text):y?.text!==undefined?y.text+'\n'+fmt({...y,text:undefined}):fmt(y)).join('\n\n'):fmt(x)
      return h('details',{key:name,open,style:{...boxStyle,marginTop:7}},
        h('summary',{style:{cursor:'pointer',fontWeight:600}},name+' · '+(text?.length||0)+' 字符'),
        h('pre',{style:{maxHeight:400,overflow:'auto',whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:13,lineHeight:1.65,userSelect:'text'}},text?highlight(name,text):'暂无记录'))
    }
    const item=debug?.selected
    const stateText=r=>Object.values(r.state).filter(v=>v!==undefined).join(' · ')
    const rows=(debug?.rows||[]).filter(r=>[r.title,stateText(r),r.status,r.kind].join(' ').includes(filter.trim()))
    const levels=['未发现明确矛盾','1 轻微','2 中等','3 严重','4 极严重']
    function reportRow(r){
      if(!r)return null
      const selected=r.id===sid&&r.index===view?.index
      const s=sessions.find(x=>x.sessionId===r.id)
      return h('details',{style:{...boxStyle,marginTop:6},key:r.type+r.at,open:r.manual||undefined},
        h('summary',{style:{cursor:'pointer'}},h('strong',{style:{color:r.level>=3?'var(--ab-err)':r.level?'var(--ab-warn)':undefined}},r.error?'未完成':levels[r.level]),' · '+r.type),
        note(date(r.at)+(s?' · '+s.title+' · 第 '+(r.index+1)+' 次请求':'')),
        r.error&&note(r.error),r.notice&&note('核对范围受限 · '+r.notice),
        ...(r.issues||[]).map((x,i)=>h('div',{key:i,style:{margin:'10px 0',overflowWrap:'anywhere'}},
          h('b',null,levels[x.level]+' · '+x.conflict),note('影响 · '+x.impact),note('建议 · '+x.fix))),
        s&&!selected&&btn('回看对应请求',()=>{setSid(r.id);setView(null);debugLoad('view',r.id,r.index)}))
    }
    const current=sessions.find(s=>s.sessionId===sid)
    const intro=h('div',{style:flex},note('后台任务 · '+(state.background?.running||'空闲')+' · 等待 '+(state.background?.waiting.join('、')||'无')+' · 最近跳过 '+(state.background?.lastSkip||'无')),btn('刷新任务',()=>reload()),tabBar(['插件调用','宿主会话','状态预览','诊断'],source,setSource,busy))
    if(source==='诊断')return h('div',null,intro,pages.诊断())
    if(source==='状态预览'){
      const put=(k,v)=>{setSim({...sim,[k]:v});setPreview(null)}
      const choose=(key,label,options)=>select(sim[key],{'':label+' · 当前',...options},v=>put(key,v))
      const owner=['','full','long','social'].includes(sim.scene)
      const switches=sim.switches==='auto'?(state.enabled?'saved':'enabled'):sim.switches
      const locked=sim.scene==='blocked'
      return block('场景与状态预览',intro,
        h('div',{style:flex},choose('scene','主人私聊',state.scenes),
          !locked&&select(switches,{saved:'按实际开关预览',enabled:'仅本次模拟启用'},v=>put('switches',v))),
        !state.enabled&&note('插件总开关已关闭。'+(switches==='enabled'&&!locked?'当前仅模拟启用，不会开启后台任务。':'按实际开关预览时不会注入内容。')),
        note('预览插件提示词和工具表，不生成聊天回复。模拟启用只在预览中打开总开关和所选场景，其他设置保持不变。'),
        owner&&h('div',{style:flex},choose('stage','关系',Object.fromEntries(j.stages.map(s=>[s.id,s.name]))),choose('band','心情',{warm:'温暖',neutral:'平稳',low:'低落',unknown:'未知'}),choose('conflict','冲突',config.conflicts)),
        owner&&note('测试消息中明确的冲突信号优先。关系阶段也会影响军师工具是否出现。'),
        field('实际匹配观点',switchFor('实际匹配观点',sim.match,on=>put('match',on),busy),'可能调用向量服务和重排模型'),
        area(sim.text,v=>put('text',v),4000,3),
        btn('生成预览',async()=>{
          setBusy(true);setErr('');setPreview(null)
          try{const r=await call('/debug-preview',{...sim,switches});if(!r.ok)throw Error(r.message);setPreview(r)}
          catch(e){setErr(e.message)}finally{setBusy(false)}
        },true),
        preview&&h('div',null,
          preview.reasons?.length>0&&h('div',{style:{...boxStyle,borderLeft:'3px solid var(--ab-warn)',marginTop:10}},
            preview.reasons.join(' '),preview.simulated?'以下为模拟结果，实际仍关闭。':preview.id==='blocked'?'此场景不可模拟开启。':'请选择「仅本次模拟启用」后重新生成。'),
          h('h4',null,(preview.simulated?'模拟 · ':'')+state.scenes[preview.id]+' · '+state.modes[preview.mode]+' · '+preview.tools.length+' 个工具'),
          note('观点匹配 · '+(!preview.opinions?'当前不可用':!sim.match?'已开放，本次未执行':preview.layers.匹配观点?'已命中':'无匹配结果')),
          note('工具表为插件构建结果，宿主后续过滤请在「宿主会话」核对。'),
          note(preview.tools.map(t=>t.name).join('、')||'无工具'),
          preview.full&&section('插件注入汇总',preview.full,true),
          preview.mode!==0&&!preview.full&&note('本次没有额外上下文。可展开工具定义查看工具描述及使用规则。'),
          (preview.full||preview.tools.length>0)&&checks(preview.check,'preview'),
          preview.tools.length>0&&section('工具参数与使用规则',preview.tools),
          ...Object.entries(preview.layers).filter(([,v])=>v).map(([k,v])=>section(k,v))))
    }
    if(source==='宿主会话')return block('宿主会话 · 请求回看',intro,
      view?checks(view.check,'view'):note('轻量自检 · 查看请求后自动显示，无需运行 AI 审计。'),
      block('AI 审计提示词矛盾',
        note('检查系统、开发者、运行时提示及工具说明。会将这些内容提交给当前配置的文本模型，可能包含私人素材并产生费用。不附加聊天历史、用户输入或模型回复。只给建议，不自动修改。'),
        note('烈度从 1 轻微、2 中等、3 严重到 4 极严重，按最高烈度排序。没有本次工具表时，仅作有限判断。'),
        note('按当前人格的私聊权限、群权限、后台任务和预设分类，每类取最新可读请求，逐条运行。每次最多 10,000 输出 Token（含推理），按实际使用计费。当前约 '+new Set(sessions.map(x=>x.auditType)).size+' 次调用 / 轮。历史窗口也会检查，独立请求不属于宿主会话。'),
        field('定期审计间隔（选择即保存）',select(String(audit.hours||0),Object.fromEntries([0,1,2,3,6,12,24,48,72,168].map(n=>[n,n?'每 '+n+' 小时':'关闭'])),v=>auditCall('set',{hours:Number(v)}))),
        note('默认关闭。首次开启后约一分钟内开始，之后从全轮完成时计时。独立于作息和试运行，受总开关和米缸保护限制。仅本地保留每类最近一份全轮结果及最近一次单条报告。'),
        audit.paused&&note(audit.paused),audit.error&&note(audit.error),
        h('div',{style:flex},audit.progress?btn(audit.progress.cancel?'正在停止':audit.progress.auto?'停止并关闭定期审计':'停止后续审计',()=>auditCall('stop')):btn('审计全部类型',()=>auditCall('all'),true),
          btn('刷新报告',()=>auditCall()),note(audit.progress?audit.progress.done+' / '+audit.progress.total+' · '+audit.progress.type:'上轮完成 · '+date(audit.last))),
        audit.single&&block('最近一次单条审计',reportRow(audit.single)),
        ...(audit.reports||[]).slice().sort((a,b)=>(b.level??-1)-(a.level??-1)).map(reportRow)),
      note('只读当前人格登记的 QQ 与后台会话。按日志还原，历史可能包含已裁剪消息，无法保证与服务商收到的请求逐字一致。'),
      field('筛选会话',inputBox({value:sessionQuery,placeholder:'会话名、QQ 号或群号',onChange:e=>setSessionQuery(e.target.value)})),
      sid&&btn('导出所选会话',()=>{if(window.confirm('导出到本地？包含私人对话和提示词。'))debugLoad('export',sid)}),
      h('div',{style:flex},btn('刷新会话',()=>debugLoad('sessions')),sessions.length?select(sid,Object.fromEntries(sessions.filter(s=>(s.title+' '+s.chatKey).includes(sessionQuery)||s.sessionId===sid).map(s=>[s.sessionId,s.title+' · '+s.chatKey+' · '+date(s.mtimeMs)])),v=>{setSid(v);setView(null)}):note('没有可读取的会话'),sid&&btn('查看最新请求',()=>debugLoad('view',sid),true)),
      view&&h('div',{key:sid+view.index},
        view.notice&&note(view.notice),note(current?.preset+' · '+(view.model||'模型未记录')+' · 第 '+(view.index+1)+' / '+view.total+' 次请求'+(view.badLines?' · 跳过损坏行 '+view.badLines:'')),
        h('div',{style:flex},view.index>0&&btn('上一条',()=>debugLoad('view',sid,view.index-1)),view.index+1<view.total&&btn('下一条',()=>debugLoad('view',sid,view.index+1))),
        !audit.progress&&btn('AI审计提示词矛盾',()=>auditCall('one',{id:sid,index:view.index,seq:view.seq}),true),
        ...Object.entries(view.detail).map(([k,v])=>section(k,v,['本轮输入','模型返回'].includes(k)))))
    return block('插件调用 · 状态快照',intro,
      note('写小说、胡思乱想、私人日记和画画构思等独立请求在此查看，不创建宿主会话。默认不记录。开启后在当前人格存档保留最近 40 次调用，可能含私聊和日记。查看不会重新调用模型。暂停或重载后保留，可手动清空。'),
      h('div',{style:flex},btn(debug?.enabled?'暂停记录':'开始记录',()=>debugLoad(debug?.enabled?'stop':'start'),true),btn('刷新',()=>debugLoad()),btn('清空记录',()=>debugLoad('clear')),
        inputBox({value:filter,placeholder:'筛选名称、作息、关系、心情',onChange:e=>setFilter(e.target.value)})),
      h('div',{style:{maxHeight:210,overflow:'auto',marginTop:8}},rows.length?rows.map(r=>h('button',{type:'button',className:'ab-btn',key:r.id,disabled:busy,onClick:()=>debugLoad('list',r.id),style:{...style,display:'block',textAlign:'left',width:'100%',cursor:'pointer',background:r.id===item?.id?'var(--ab-foam-2)':'transparent'}},date(r.at)+' · '+r.title+' · '+r.status+' · '+(r.ms??'—')+' ms',note(stateText(r)))):note('暂无匹配记录。开启记录后可在其他页面触发评估、写日记等操作，再返回查看。')),
      item&&rows.some(r=>r.id===item.id)&&h('div',{key:item.id},
        h('h4',null,item.title+' · '+item.kind+' · '+item.status),
        note(stateText(item)),note('以下是插件提交的输入和接口返回值。独立请求不附带 QQ 聊天工具和会话历史。返回成功不代表已写入存档。'),
        checks(debug.check,'call'),
        ...Object.entries(item.input).filter(([k])=>['text','system','prompt','userText'].includes(k)).map(([k,v])=>section(({text:'用户输入',system:'系统提示',prompt:'任务提示',userText:'续聊提示'})[k],v,true)),
        section('调用参数',Object.fromEntries(Object.entries(item.input).filter(([k])=>!['text','system','prompt','userText'].includes(k)))),
        section('运行结果',item.result,true)))
  }

