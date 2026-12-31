function KnowledgePanel({toast}){
  const [page,setPage]=useState('权限')
  const [data,setData]=useState(null)
  const [config,setConfig]=useState(null)
  const [busy,setBusy]=useState(false)
  const [msg,setMsg]=useState('')
  const [q,setQ]=useState('')
  const [text,setText]=useState('')
  const [topic,setTopic]=useState('')
  const [core,setCore]=useState(false)
  const box=boxStyle
  const btn=(label,fn,on)=>button(label,fn,on,{key:label,disabled:busy})
  const searchInput=(v,set,placeholder)=>inputBox({placeholder,value:v,onChange:e=>set(e.target.value),style:{...style,flex:1}})
  const request=async(path,body)=>{
    const r=await call('/knowledge'+path,body)
    if(!r?.ok)throw Error(r?.message||r?.failure||'请求未完成')
    return r
  }
  const load=async()=>{
    const base=await request('')
    const next={...base}
    if(!base.errors.local){
      next.manual=(await request('/local/manual')).items
      next.importing=await request('/local/import-status')
    }
    if(!base.errors.online)next.moe=await request('/online/state')
    if(!base.errors.opinions)next.op=await request('/opinions/list')
    setData(next)
    setConfig(old=>old||base.settings)
  }
  const action=async fn=>{
    setBusy(true);setMsg('')
    try{await fn()}catch(e){setMsg(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{action(load)},[])
  const sync=data?.importing
  useEffect(()=>{
    if(page!=='本地梗库'||!sync?.running)return
    const timer=setInterval(()=>request('/local/import-status').then(r=>setData(old=>({...old,total:r.total,importing:r}))).catch(e=>setMsg(e.message)),3000)
    return ()=>clearInterval(timer)
  },[page,sync?.running])
  const dataset=data?.moe?.dataset
  useEffect(()=>{
    if(page!=='萌娘百科'||!dataset?.busy)return
    const t=setInterval(()=>request('/online/state').then(moe=>setData(old=>({...old,moe}))).catch(e=>setMsg(e.message)),1800)
    return ()=>clearInterval(t)
  },[page,dataset?.busy])
  const datasetAction=kind=>action(async()=>{
    const r=await request('/online/dataset',{action:kind})
    setData(old=>({...old,moe:{...old.moe,dataset:r.dataset}}))
  })
  const change=patch=>setConfig(c=>({...c,...patch}))
  function toggle(k,label,hint){
    return field(label,switchFor(label,config[k],on=>change({[k]:on}),busy),hint,k)
  }
  const num=(k,label,min,max,step=1)=>field(label,inputBox({type:'number',style:{...style,width:100},min,max,step,value:config[k],onChange:e=>change({[k]:e.target.value===''?'':Number(e.target.value)})}),min+' ~ '+max,k)
  const run=(path,body)=>action(async()=>{
    const r=await request(path,body)
    setMsg(r.running?'':r.text||r.message||(path.endsWith('/match')?r.items.map(x=>x.text+' · '+x.sim).join('\n')||'没有匹配观点':r.added!==undefined?'新增 '+r.added+' 条，合并 '+(r.merged||0)+' 条':r.merged?'已合并相似观点':'已完成'))
    if(body){if(path.endsWith('/add')){setText('');setTopic('')};await load()}
  })
  const search=(label,path)=>btn(label,()=>q.trim()&&run(path+encodeURIComponent(q.trim()),{}))
  const del=(path,body)=>btn('删除',()=>window.confirm('确定删除这条记录？')&&run(path,body))
  const list=(items,render)=>h('div',{style:{maxHeight:380,overflow:'auto'}},items.map(x=>h('div',{key:x.id||x.title,style:{...flex,borderBottom:'1px solid var(--ab-line)',paddingBottom:6}},...render(x))))
  if(!data||!config)return h('div',null,note(msg||'正在读取知识库…'),btn('刷新',()=>action(load)))
  const dirty=JSON.stringify(data.settings)!==JSON.stringify(config)
  const intro=h('div',{style:flex},tabBar(['权限','本地梗库','萌娘百科','观点库'],page,k=>{setPage(k);setMsg('');setQ('');setText('');setTopic('')},busy),btn('刷新',()=>action(load)),
    btn(dirty?'保存设置 *':'保存设置',()=>action(async()=>{await request('',{patch:config});await load();toast('知识库设置已保存')}),dirty))
  const tools=h('div',null,intro,...Object.entries(data.errors).map(([k,v])=>note(k+' · '+v)),msg&&h('div',{style:{...box,maxHeight:280,overflow:'auto'}},note(msg)))
  if(page==='权限')return card(icons[page],page,tools,
    note('主人私聊使用总开关。两个群聊场景共用群聊权限，白名单私聊独立。仅工具模式不自动附加梗解释和观点。后台、无工具会话及其他私聊均不开放。'),
    toggle('local','本地梗库','至少有一条词条才提供查询。'),toggle('localGroup','群聊 · 本地查梗','含主人权限群。'),toggle('localFriend','白名单私聊 · 本地查梗','关闭后同时停止自动提示。'),
    toggle('online','萌娘百科','总开关，控制本地和云端百科。数据源在萌娘百科页设置。'),toggle('onlineGroup','群聊 · 查萌娘百科','每个聊天每分钟最多查询 6 次，搜索与正文共用。'),toggle('onlineFriend','白名单私聊 · 查萌娘百科','包括本地命中提示、搜索和读条目。'),
    toggle('opinions','观点库','在启用使用规则的聊天中匹配核心和普通观点。只提供匹配的观点短句，不附带来源记忆。'),
    toggle('opinionsGroup','群聊 · 观点匹配','普通群和主人权限群共用。观点可能来自私人经历，留意手动填写的内容。'),
    toggle('opinionsFriend','白名单私聊 · 观点匹配','独立于群聊。只用于聊天表达，不开放查看、增删或归纳工具。'))
  if(page==='本地梗库')return card(icons[page],page,tools,data.errors.local?null:h('div',null,
    h('h4',null,'本地 '+data.total+' 条'+(data.importing.running?' · 同步中':'')),
    sync.progress&&note((sync.progress.since?'增量':'全量')+' · 已读取 '+sync.progress.fetched+' 条，新增 '+sync.progress.inserted+' 条'+(sync.running?'':sync.progress.done?' · 已完成':' · 已暂停，点击对应按钮继续 '+(sync.progress.error||''))),
    note('从梗站分页读取全部公开词条的摘要、标签和别名，不下载图片。中断后可继续，手动添加的词条不会被覆盖。'),
    toggle('hints','自动提示命中的梗','聊天命中后最多附两条简短解释。关闭仍可手动调用查询工具。'),
    toggle('autoSync','定时补充新梗','完成新版全量导入后，启动约 30 秒后和每 12 小时检查一次。默认开启。'),
    h('div',{style:flex},btn('从梗站全量导入',()=>run('/local/import',{})),btn('增量同步',()=>run('/local/sync',{}))),
    h('div',{style:flex},searchInput(q,setQ,'关键词或缩写'),search('本地试查','/local/peek?q=')),
    h('div',{style:flex},searchInput(topic,setTopic,'梗名'),searchInput(text,setText,'梗的含义或用法'),btn('添加词条',()=>run('/local/add',{title:topic,text}))),
    list(data.manual,x=>[h('span',{style:{flex:1}},x.title+' · '+x.preview),del('/local/del',{title:x.title})])))
  if(page==='萌娘百科')return card(icons[page],page,tools,data.moe&&h('div',null,
    toggle('moeLocal','本地命中','按条目名匹配，忽略大小写、全半角、空格和下划线。命中后不联网。'),
    toggle('moeCloud','云搜索','没有数据集或标题未命中时，使用网站搜索或读取条目。云端结果沿用网络缓存。两项都关闭时不挂载百科工具。'),
    toggle('moeHints','聊天中提示本地词条','仅工具及规则模式，命中时最多附一条短摘要，不会自动联网。'),
    dataset&&h('div',{style:box},
      h('strong',null,'本地数据集 · '+dataset.count.toLocaleString()+' 条'),
      note('YCWTG / MoeGirlPedia_zh_cleaned_latest · 约 745 MiB。来自 hf-mirror，首次下载后自动建索引。已有同名 JSONL 可直接选择所在目录。'),
      note('缓存目录 · '+dataset.root),
      dataset.error&&note(dataset.error),
      dataset.busy?h('div',{style:flex},dataset.phase+' '+dataset.pct+'%',btn('取消任务',()=>datasetAction('cancel'))):
        h('div',{style:flex},btn('选择缓存目录',()=>datasetAction('choose')),btn('默认目录',()=>datasetAction('default')),
          btn(dataset.exists?'重新下载':'拉取数据集',()=>{if(!dataset.exists||window.confirm('校验完成后将替换该目录里的同名数据集，继续吗？'))datasetAction('download')},true),
          dataset.exists&&btn('重建索引',()=>datasetAction('index')))),
    h('h4',null,'云端已缓存 '+data.moe.cacheEntries+' 条'),
    num('maxChars','聊天工具正文上限（字）',200,6000),num('cacheMinutes','缓存时间（分钟，0 关闭）',0,43200),
    h('div',{style:flex},searchInput(q,setQ,'公开关键词或准确条目名'),search('搜索','/online/search?q='),search('读正文','/online/page?title='),btn('清空云端缓存',()=>run('/online/clearcache',{})))))
  const op=data.op
  return card(icons[page],page,tools,op&&h('div',null,
    h('h4',null,'活跃 '+op.items.length+' 条 · 已归档 '+op.archived+' 条 · '+op.model),
    note('默认开启。向量服务可收到观点、主题及待匹配文本末尾最多 400 字。优先复用 AuraBot 记忆向量，否则请求配置的向量地址，远端服务会收到这些内容。普通观点由记忆归纳，核心观点手动指定。归纳和重排可能调用模型，可在调试页记录。'),
    toggle('rerank','用模型重排','默认关闭，仅按向量门槛匹配。开启可能增加模型调用和等待。明确询问看法、语境平稳且相似度至少为 0.85 和所设门槛时，直接取第一条。其他候选由模型筛选。关闭或调用失败时只按门槛选取，等待超过 8 秒则本轮跳过。'),
    note('门槛越高，匹配越严格。重排候选最低相似度为门槛减 0.12，最低 0.45。纯表情和简单应答跳过。每日归纳只在材料变化后请求模型。'),
    num('threshold','相似度门槛',0.3,0.95,0.01),num('maxInject','每轮最多注入（0 关闭匹配）',0,4),
    field('每日归纳时间',searchInput(config.deriveTime,v=>change({deriveTime:v}),'HH:MM，留空关闭'),'默认 11:00。到点后在清醒且可用时归纳。'),
    note('按电脑本地时间。到点后如正在睡觉或暂离，等恢复清醒再检查。每天自动尝试一次。'),
    h('div',{style:flex},btn('从记忆归纳',()=>run('/opinions/derive',{})),btn('更新向量索引',()=>run('/opinions/reindex',{}))),
    h('div',{style:flex},searchInput(q,setQ,'模拟对话内容'),search('试匹配','/opinions/match?q=')),
    h('div',{style:flex},searchInput(topic,setTopic,'主题'),searchInput(text,setText,'一句完整的看法'),switchFor('核心观点',core,setCore,busy),'核心',btn('添加观点',()=>run('/opinions/add',{topic,text,core}))),
    list(op.items,x=>[h('span',{style:{flex:1}},(x.core?'核心':'普通')+' · '+(x.topic||'其他')+' · '+x.text+(x.indexed?'':'（待索引）')),btn(x.private?'私人 · 设为公开':'公开 · 设为私人',()=>run('/opinions/visibility',{id:x.id,hidden:!x.private})),del('/opinions/del',{id:x.id})])))
}

