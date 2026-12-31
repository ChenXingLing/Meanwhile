  const [jar,setJar]=useState(null)
  const [jarMsg,setJarMsg]=useState('')
  async function loadJar(body){
    setBusy(true)
    try{
      const r=await call('/rice',body)
      if(!r?.ok)throw Error(r?.message||'读取失败')
      setJar(r);setJarMsg(body?.patch?'已保存':'')
    }catch(e){setJarMsg(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{if(tab==='米缸')loadJar()},[tab])
  function ricePage(){
    const refresh=btn('刷新米缸',()=>loadJar())
    if(!jar)return block('米缸',refresh,note(jarMsg||'读取中…'))
    const sources={auto:'自动跟随主模型','api-key':'官方 API Key','deepseek-account':'DeepSeek 登录钱包'}
    const o=jar.settings,s=jar.state,v=jar.sample||s
    const change=(k,value)=>setJar({...jar,settings:{...o,[k]:value}})
    const toggle=(k,label,help)=>flag(label,o[k],v=>change(k,v),help)
    const num=(k,label,help)=>field(label,inputBox({type:'number',value:o[k],style:{...style,width:100},onChange:e=>change(k,e.target.value===''?'':Number(e.target.value))}),help)
    return h('div',null,
      block('米缸 · '+(jar.active?'监测中':'自动监测暂停'),refresh,btn('立即查询',()=>loadJar({action:'query'})),
        note('当前主模型提供方 · '+jar.provider+'　已生效来源 · '+(sources[jar.source]||'未选择')),
        note(jar.error||jarMsg||(jar.busy?'正在查询':'充值与赠金按所选币种合计。')),
        jar.paused&&note('暂停原因 · '+jar.paused+'。可立即查询，仅读取余额，不触发预警。'),
        note(v.stage?[v.stage,v.total+' '+v.currency,'含赠金 '+(v.grant??'未知'),jar.sample?'临时读数':'上次成功',new Date(v.at).toLocaleString()].join(' · '):'尚无有效记录'),
        note('刷新或查询会重新载入已保存设置。监测开启时立即查询也会触发实际事件。')),
      block('监测与阈值',toggle('enabled','启用米缸预警','默认关闭。开启即允许定期查询余额、低余额主动联系主人和断粮时一次保底私聊。随生活总开关启停，宿主调试和试运行时暂停自动查询与发言。'),
        field('余额来源',select(o.source,sources,v=>change('source',v))),
        note('自动模式下 deepseek-account 使用 DSH 登录钱包，deepseek 和 deepseek-official 使用官方 API Key。其他提供方请手动选择。两种来源不会互相回退。修改后先保存，再立即查询。'),
        btn('保存来源和本页设置',()=>loadJar({patch:o}),true),
        num('seconds','查询间隔（秒）','15～3600，每 15 秒检查是否到期。'),
        field('账户币种',select(o.currency,{CNY:'人民币',USD:'美元'},v=>change('currency',v))),note('按所选币种的可用总额判断，不换汇。'),
        num('yellow','黄线','余额不高于此值时，偶尔在主人私聊中提供体感。'),
        num('red','红线','大于零且低于黄线。进入红线后可自主联系主人，也可沉默。')),
      block('情境与联动',num('hours','主动判断冷却（小时）','1～72，沉默也计入冷却。主人来信后本轮停止主动询问。'),
        num('wake','惊醒概率（%）','0～100，红线期间睡眠中只抽取一次。惊醒会真实结束睡眠，是否开口由 TA 决定。'),
        toggle('group','允许群聊吐槽','仅限宿主授权且已开放的群聊，随聊天提供脱敏提示，不主动群发。'),
        num('wait','等待主人（分钟）','1～1440，从首次主动判断起算，没有私聊回应才开放群聊提示。'),
        toggle('mood','心情联动','红线 −1，恢复 +1，受原生联动每日额度限制。'),
        field('断粮时暂停的请求',select(o.binding,{auto:'自动匹配余额来源',linked:'关联当前主模型',off:'只提醒，不暂停'},v=>change('binding',v))),
        note('仅 API 明确返回账户不可用时生效。自动只暂停与查询来源匹配的请求。登录钱包没有可用性标记，零余额按红线处理，不触发断粮保底或断粮停用。确认主模型共用余额时才选关联。'),
        toggle('economy','红线节流','另行开启后，处于红线时暂停定时找乐子和画室。断粮时按上方关联规则处理。聊天和断粮保底提醒不受此设置限制。')),
      block('断粮保底',note('仅官方确认账户不可用时，跳过模型和睡眠拦截，向主人私聊提交一次。仍受宿主发送限制，恢复可用后重置。'),
        area(o.text,v=>change('text',v),200,3),
        note('1～200 字。只填希望直接发给主人的文字。'),btn('保存米缸设置',()=>loadJar({patch:o}),true),note(jarMsg)),
      block('模拟预览 · 不发消息，不写状态',...jar.previews.map(t=>note(t)),note('断粮 · '+o.text)),
      block('最近事件',...s.logs.map(x=>note(new Date(x.at).toLocaleString()+' · '+x.text))))
  }
  function nativePage(){
    const n=nativeView
    const refresh=btn('刷新联动状态',()=>loadNative())
    if(!n)return block('原生联动',refresh,note(nativeMsg||'读取中…'))
    const setting=(key,label,help,max)=>field(label,max?select(n.settings[key],Object.fromEntries(Array.from({length:max+1},(_,i)=>[i,String(i)])),v=>loadNative({patch:{[key]:Number(v)}})):
        switchFor(label,n.settings[key],v=>loadNative({patch:{[key]:v}}),busy),help,key)
    const copy=()=>{if(window.confirm('按所选范围创建一个新人格，包含私人数据。不会切换人格或改变发送模式。继续吗？'))loadNative({action:'copy',current:n.current,...copyOptions})}
    return h('div',null,
      block('当前连接 · '+(n.name||'未选择人格'),refresh,note(nativeMsg),
        note('已载入接口 · '+(n.services.join(' / ')||'暂无')+' · 出站 '+n.tier+' · 主情绪 '+(n.emotion||'暂无')),
        note('睡眠或暂离拦截 · '+(n.resting?'是':'否')+'　近期发言冷却 · '+(n.recent?'是':'否')),
        note('设置即时保存。接口载入不代表功能已开启。定时让位需要配套宿主补丁。')),
      block('人格与记忆',n.warning&&note(n.warning),
        setting('persona','参考人格风格','从当前人格卡筛选简短的性格、爱好和语气描述，用于私人创作、日记、梦境、观点及军师。不会改写人格卡。'),
        setting('spaceMemory','空间发表记忆与回看复习','本插件真实发表成功后将短说说或作品标题、章节记入当前人格的自身经历，可能在聊天中被想起。回看仅加深已有匹配记忆，不导入旧帖。关闭不影响回看活动本身。'),
        setting('ownEvents','记录 TA 自己的经历','默认开启。通过 AuraBot 的经历接口记录阅读摘要、创作进度、休息与零食等，不绑定到主人的人物档案。可能出现在主人私聊的近期经历中。不会提交日记、内心独白或聊天原文。'),
        setting('diaryMemory','日记取材与回看复习','默认开启。写日记时参考宿主聊天梗概、近期私聊印象和事实，保留记忆编号。回看时仅复习确实想起的有效条目，最多两条。关闭后仍按会话从聊天流水取材，不再读取或复习记忆条目。'),
        setting('memory','记录重要照顾','仅控制照顾事件，默认开启。将真实的主人照顾事件提交给原生记忆，同一事件 24 小时内去重。面板投喂和照顾仅标记为面板操作，不写入主人照顾记忆。关闭后不影响宿主自己的聊天记忆。'),
        ...Object.entries({memory:'复制原生记忆',life:'复制生活存档',content:'包含私人日记、作品与阅读记录',logs:'包含插件调试记录'}).map(([k,label])=>
          (copyOptions.life||!['content','logs'].includes(k))&&flag(label,copyOptions[k],v=>setCopyOptions({...copyOptions,[k]:v}),null,'copy-'+k)),
        action('快速复制人格',copy,!n.canCopy),
        note('需先在 AuraBot 认领数据。复制后刷新人格列表并切换到试运行副本。不会复制外观、宿主会话、待发送消息或登录凭据。规则设置仍共用。')),
      block('主动交流与作息',
        setting('sleep','睡眠和暂离时让位','市场版在主人和白名单私聊提示系统主动搭话时只回 [沉默]，独立于工具场景开关，仍会调用模型。补丁 01a 还能提前跳过目的引擎定时搭话和部分自驱任务。关闭本项仍保留基础体感和外发拦截。'),
        setting('gap','近期发言冷却（分钟）','主人私聊近期已有回复时，推迟目的引擎定时搭话（需补丁 01a），跳过生活分享和归来续聊。好友按各自私聊活动判断。0 表示关闭本项。',60),
        setting('topics','留下闲聊话题','在生活回忆开启时，主人闲聊及目的引擎（后者需补丁 01b）可参考当天 6 小时内未主动分享的普通活动。不会自动补发。'),
        note('代发 · '+(n.queued?'等待宿主结果':'无')+'　待聊 · '+(n.pending.join('、')||'无'))),
      block('心情',
        setting('emotion','按情绪选活动','参考原生主情绪，例如好奇时更常看百科。原有心情高低和体感权重仍生效。'),
        setting('moodCap','每日生活心情变化额度','乐子清单高级设置中调整各项数值，增减均按绝对值计入。同类一小时内只算一次。0 关闭新增反馈，原有生理反馈独立。',15)),
      block('最近联动',...(n.logs.length?n.logs.map(x=>note(date(x.at)+' · '+x.kind+' · '+x.why)):[note('暂无记录')])))
  }
