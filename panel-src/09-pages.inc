  const installPrompt=`请帮我安装「此间 · Meanwhile」个人增强补丁。先只做下载和说明，等我选择后再安装。
1. 只读核对本机 DSH、AuraBot、Meanwhile 版本和已装补丁。仅从作者仓库的 GitHub Releases（https://github.com/ChenXingLing/Meanwhile/releases）自行下载与市场版匹配的 meanwhile-extras-v<版本>.zip，解压到模块目录之外。展示来源和版本。若仓库尚未发布增强包，请提醒我等待发布。没有匹配包或校验不符就停下，不要用同名项目替代。
2. 阅读增强包 README.md，把「选哪项补丁？」中每项的详细说明完整发给我，包括不装的影响、安装效果、依赖、风险及还原方式。说明试运行会写入真实会话，01a 至 01d 和 02 会改宿主源码。逐项讲清 01 的作息与冷却、生活话题、工具策略和多气泡间隔。01c 只提供工具过滤接口，另配策略模块和名单才会限制继承工具。
3. 分别询问我是否安装「试运行增强」「01a 作息与冷却」「01b 生活话题」「01c 工具策略」「01d 多气泡间隔」「02 Breeze 动态语气」，等我明确回复。六项独立可选，每项单独确认，按文件名只应用选定的完整补丁，不能打包默认同意。未同意的项目一律不装，不额外安装策略模块或改权限。
4. 我选好后请按增强包 README 的「一键安装」生成器说明操作。把增强包解压到桌面上全新、长期保留的独立文件夹。你负责查找可独立运行的 Node.js 22.2+、Git（仅宿主补丁需要）和实际安装路径。只对已同意且未安装的项目运行 one-click.mjs prepare 生成「一键安装.bat」，全部跳过则不生成。不要直接安装，不要运行 bat 或 apply，不要关闭 DSH。检查失败先说明原因，不绕过检查，不擅自安装依赖。
5. 告诉我已选项目、跳过项目、桌面文件夹和脚本的准确位置。只需引导我从托盘完全退出 DSH，双击「一键安装.bat」，看到成功后重新打开 DSH。不要让我手动输入命令。提醒我保留文件夹和备份，失败时保留提示并发给你。`
  const copyInstallPrompt=async()=>{
    try{await navigator.clipboard.writeText(installPrompt)}
    catch{return toast('无法访问剪贴板，请展开下方提示词手动复制')}
    toast('已复制，请粘贴到 DSH 对话中')
  }
  const masterSwitch=()=>flag('插件总开关',state.enabled,setEnabled,
        state?.enabled
          ? `开着 · 今天自己玩了 ${state.today.done}/${state.today.max} 次 · 下次活动检查 ${state.nextWakeAt ? fmt(state.nextWakeAt) + '（' + state.nextWakeBy + '）' : '还没定'}`
          : '总开关已关闭，聊天提示、工具和自主活动均暂停。可在调试页模拟启用。')
  const pages={
    '主页':()=>h('div',null,
      block('🐳 当你不在的时候，你的 AI 在做什么？',
        h('p',null,'她会赖床、读小说、画画、写日记，也会主动与你分享今天的趣事。集自主生活、拟人作息、长期记忆、情感关系与创作分享于一体，让 AI 在日复一日的经历中，逐渐拥有属于自己的人生。'),
        h('p',null,h('em',null,'「在你与我交谈的间隙，生活从未停止。」')),
        masterSwitch(),
        note('初次使用已有的人格，建议先备份原生记忆。主动分享和自动发表需另行授权。'),
        h('div',{style:flex},...['概览','生活','场景','原生联动'].map(name=>btn(name,()=>changeTab(name))))),
      block('🧩 个人补丁建议',
        note('市场版可独立使用。以下增强均为可选项，面板不会自动安装或修改宿主。'),
        field('🌙 01a · 作息与冷却',note('市场版在睡眠和暂离时提示模型主动搭话只回 [沉默]，仍有调用消耗，也可能误发。01a 可提前跳过定时搭话，兼顾近期发言冷却。')),
        field('💭 01b · 生活话题',note('让目的引擎在主动找主人时参考近期未分享的生活片段。')),
        field('🛠️ 01c · 限制继承的 DSH 工具',note('QQ 会话可能继承 DSH 的文件操作、命令执行等工具。即使关闭 Meanwhile 的场景工具，这些工具仍可能可用。长任务的进度、日志和多条回复可能增加 QQ 风控风险。')),
        note('只想日常聊天？建议安装 01c 并另配支持 tool/policy 的策略模块，按场景只保留需要的工具。还想通过 QQ 指挥大肥鱼干活？给主人私聊保留相应工具。'),
        note('01c 只提供过滤接口，不附带策略模块。未配置策略或留空允许名单不会自动屏蔽全部工具。配置后到「调试 → 宿主会话」查看新请求的实际工具表。'),
        field('💬 01d · 多气泡间隔',note('默认将间隔调至原来的 5 倍，减少密集连发，可自行调整。')),
        field('🎙️ 02 · Breeze 动态语气',note('普通语音可沿用宿主。想让语气随对话变化，可单装 02 并配置 Breeze。')),
        field('试运行增强 · 可单独安装',note('在调试页模拟 QQ 消息。会进入宿主会话，可能调用工具、消耗额度和写入记忆。')),
        note('把提示词发给大肥鱼，选好项目后等它生成「一键安装.bat」。从托盘退出 DSH → 双击安装 → 成功后重新打开 DSH。保留安装文件夹和备份。'),
        btn('点我复制提示词让大肥鱼帮你安装',copyInstallPrompt),
        h('details',null,h('summary',null,'查看或手动复制安装提示词'),
          h('textarea',{className:'ab-textarea',rows:8,readOnly:true,value:installPrompt,onFocus:e=>e.target.select()})))),
    '语音':breezePage,'用量':usagePage,'原生联动':nativePage,'米缸':ricePage,
    '知识库':()=>h(KnowledgePanel,{toast}),
    '调试':debugPage,
    '生理':()=>h('div',null,note('生理设置独立保存，请在离开此页前点击本页保存。总开关关闭时停止生理接管。主动晚安、饥饿提醒及暂离续聊等需先在生活页允许生理事件主动私聊。睡眠或暂离时收到的消息仍可在恢复后回复。睡眠启用后将替代生活页的固定安静时段。'),h(PhysiologyPage,{toast,reload})),
    '关系':()=>block('当前关系 · '+j.stages.find(s=>s.id===j.stage)?.name,
      field('手动调整（即时生效）',select(j.stage,Object.fromEntries(j.stages.map(s=>[s.id,s.name])),stage=>{if(window.confirm('确定调整关系阶段？较低阶段会清除冲突记录。'))manage('/set-stage',{stage})})),
      data&&note('始于 '+date(data.stageSince)+' · '+config.conflicts[data.emotion.conflict]+' · '+config.intent[data.emotion.upgradeIntent]+' · '+config.flirt[data.emotion.flirt]),
      h('p',null,data?.emotion.summary||'尚无情感摘要'),note(data?.emotion.conflictNote),
      h('div',{style:flex},btn('评估关系',()=>manage('/check')),data&&btn('编辑情感记录',()=>open('emotion',data.emotion)),btn('刷新',inspect)),note(j.check),note('升级与降级难度越高，需要的证据和停留时间越多。自动评估不消耗生活活动额度。')),
    '表达':()=>note('性别与 MBTI 跟随当前人格存档，其余表达规则全局共享。只对已开放的主人私聊生效。MBTI 随语气提示注入，心情阈值也影响生活分享。'),
    '日记':()=>block('私人日记 · '+j.count+' 篇',h('div',{style:flex},btn('写今日日记',()=>manage('/journal/write')),btn('刷新',inspect)),
      h('details',null,h('summary',null,'今天的日记从哪里取材？'),
        note('从上次正式就寝取材至本次睡前，首次从当日零点开始。跨零点仍算同一晚，半夜被叫醒和后续活动留给下一篇。仅写一次，手动提前写也算。'),
        note('交流 · 主人私聊、各白名单私聊、各允许群聊分开取材，包含双方发言。优先采用已有完整日梗概，没有时结合近期印象、事实和聊天流水。消息过多时每个会话分别节选，跳过已遗忘和拒绝记忆的对象。试运行预览标为未发送。'),
        note('自身经历与感受 · 补充宿主记录的其他自身经历。参考当前心情、关系背景与最近一次当日关系变化。可以记流水账，也可以只写最重要的一件事，由机器人决定。'),
        note('回看旧日记 · 随机选一篇，记下当下感想。允许分享时仅用心情短句，不发送日记或聊天原文。记忆联动见原生联动页。'),
        note('阅读与思考 · 贴吧、知乎、小红书（含群聊与白名单现场阅读，不含面板试读）用标题、摘要、感想和已采纳观点，不放帖子原文。百科记词条，重读和胡思乱想记感受。'),
        note('创作 · 小说记篇名、进度和少量虚构片段，画作记成功出图的类型、标题和感想。排队和失败不算完成。'),
        note('身体与生活 · 休息、正餐、零食、投喂、照顾、不适、暂离归来、睡醒、梦境和米缸预警。梦单独标明，加餐合并去重。'),
        note('分享 · 记录已确认的活动分享和作品、空间发布。跳过调度、测试改值和未确认的发送。'),
        note('公开范围 · 纯日常只取逛平台、翻百科、写作、绘画、重读、休息和零食的固定短语。不会读取私人日记正文。其他空间选题仍按各自规则取材。')),
      data?.entries.map(e=>h('details',{key:e.day,style:{padding:'10px 0'}},h('summary',null,e.day+'  '+(e.summary||e.text.slice(0,22))),h('p',{style:{whiteSpace:'pre-wrap'}},e.text),note(e.wish),btn('编辑日记与计划',()=>open('diary',e))))),
    '灵感':()=>block('灵感池 · 有效 '+j.ideas+' 条',note('过期内容不参与创作，下次添加素材时清理。'),
      data?.ideas.slice().reverse().map((v,i)=>h('div',{key:i,style:row},h('div',{style:{flex:1}},v.text,v.summary&&note('原帖摘要 · '+v.summary),note((({read:'阅读',dream:'梦境',review:'重读自己的小说'})[v.source]||'日记')+' · '+date(v.at))),btn('编辑',()=>open('idea',v))))),
    '诊断':()=>block('最近一次主人私聊注入',btn('刷新记录',inspect),note(date(data?.last?.at)),h('pre',{style:{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}},data?.last?.text||'本次运行尚无记录'),
      note('上次关系评估 · '+date(data?.auto.lastDoneAt)+' · '+(data?.auto.day||'')+' 尝试 '+(data?.auto.attemptsToday||0)+' 次'),note('最近工具构建（过滤前） · '+(state.lastBuild?.names.join('、')||'无'))),

    '创作':artPage,
    '存档':vaultPage,
    '阅读':()=>    state && h('div',{style:{marginBottom:14}},
      block('读帖方式',
        h('div',{style:flex},btn('随机选一篇',()=>readingOption('interestRead',false),!state.interestRead),btn('机器人按兴趣选',()=>readingOption('interestRead',true),state.interestRead)),
        note('优先未读，跳过可识别的置顶。兴趣模式最多将 10 个候选标题交给模型选编号，通常多一次调用，失败改为随机。候选不进记忆和阅读记录。'),
        flag('允许形成新观点',state.readOpinion,on=>readingOption('readOpinion',on)),
        note('每次读到正文后调用一次模型，将摘要和个人感想存入灵感，创作时使用感想。开启后可在同一次调用中形成一条非核心私人观点，需开启观点库。试读和聊天工具也遵循这些规则。')),
      h('strong',null,'阅读账号'),
      h('p',{className:'ab-small ab-muted'},'在官网窗口点击登录并扫码，确认成功后自动关闭。状态来自上次检查。'),
      (state.browsers||[]).map(b=>h('div',{key:b.id,style:{padding:'8px 0',borderBottom:'1px solid var(--ab-line)'}},
        h('div',{style:{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}},
          h('strong',null,b.label),
          h('span',{style:{flex:1,color:['login','verify','unknown','error'].includes(b.status)?'var(--ab-warn)':'inherit'}},b.message),
          ...[['login','扫码登录'],['read','试读'],['clear','清除登录']].map(([action,label])=>
            button(label,()=>browser(b.id,action),false,{key:action,disabled:b.busy||busy}))),
        b.titles?.length>0&&h('div',{className:'ab-small ab-muted'},b.titles.join(' · ')))),readingHistory()),
    '场景':()=>{
      const rules=rulesDraft??state.groupRules
      return h('div',null,block('💬 群聊专属规则 · 在群里',
        flag('启用群聊专属规则',rules.enabled,enabled=>setRulesDraft({...rules,enabled}),'普通群聊和主人权限群共用，不进入私聊或后台。独立于下方工具开关，受插件总开关控制。'),
        note('所有人格和群共用，请勿填写私人信息。留空不注入。若人格卡已有相同内容，请只保留一份。'),
        area(rules.text,text=>setRulesDraft({...rules,text}),8000,12),
        h('div',{style:flex},button('保存群聊规则',()=>saveRules(),true,{disabled:busy||!rulesDraft}),btn('恢复默认文案',()=>saveRules(true)))),
      block('场景工具控制 · 修改后立即保存',
      h('p',null,'关闭会移除该场景的生活工具，并停用该场景的主人私聊关系提示与生活回忆。仅工具保留基础描述，工具及使用规则会附加操作建议。'),
      note('纯聊天、无工具和内部思考等场景锁定关闭。群聊和白名单私聊开放限额投喂、现场阅读与百科查询。小说创作仅限主人私聊和自主活动。'),
      Object.entries(state.scenes).map(([id,label])=>h(ui.Row,{key:id,label},
        h('select',{className:'ab-select',style,disabled:busy||id==='blocked',value:state.selected[id],onChange:async e=>{
          setBusy(true)
          try{
            const r=await call('/scene',{id,mode:Number(e.target.value)})
            if(!r?.ok) throw Error('保存失败')
            setErr(r.count===null?'请重建会话刷新工具':'')
            reload()
          }catch(e){setErr(e.message)}finally{setBusy(false)}
        }},state.modes.map((m,i)=>h('option',{key:i,value:i},m))))),
      state.lastBuild && h('p',null,'最近构建（过滤前） '+state.scenes[state.lastBuild.id]+' · '+(state.lastBuild.names.join(', ')||'无工具'))))},
    '概览':()=>block('今日生活',
    masterSwitch(),
      state.activityPause&&note('定时活动暂停 · '+state.activityPause+'。面板手动调用仍可能产生用量。'),
      block('今日状态 · '+state.bodyStatus,note(j.stages.find(s=>s.id===j.stage)?.name+' · 心情 '+(j.mood.available?j.mood.value:'未知')+' · 日记 '+j.count+' 篇 · 灵感 '+j.ideas+' 条'),
        j.wish&&h('p',null,'今天的小愿望 · '+j.wish),
        state.browsers.filter(b=>['login','verify','error','unknown'].includes(b.status)).map(b=>h('p',{key:b.id},b.label+' · '+b.message)),
        h('div',{style:flex},btn('关系管理',()=>changeTab('关系')),btn('阅读账号',()=>changeTab('阅读')),btn('保存进度',()=>changeTab('存档')))),
    state && card('🎡','乐子清单',
      h('p', { className: 'ab-small ab-muted', style: { marginBottom: 4 } }, '乐子清单（点「歇了」暂停这项，点错了再点「记回来」就恢复）'),
      note('闲时自主找乐子 · '+(state.enabled&&state.autoLife?'开启':'关闭')),
      field('今日找乐子 '+state.today.done+' / '+state.today.max+' 次',h('div',{style:flex},
        action('−1',()=>changeLimit(-1),state.today.max<=1),action('+1',()=>changeLimit(1),state.today.max>=100))),
      flag('调试 · 忽略乐子次数和间隔',state.joyDebug,on=>manage('/pool/debug',{on})),
      note('重载后关闭。无法绕过每日生图请求上限。仍计数，包含自主活动、绘画和加餐。继续遵守作息、饥饿状态和发言冷却。'),
      note('🌌 回看自己的空间读取当前账号旧帖，仅生成私人感想。候选概率在生活页调整，记忆开关见原生联动。'),
      note('回看旧日记默认低概率进入候选。到日记页设置出现和分享概率。'),
      note('每日上限 1～100 次，点击即保存。自主活动、聊天找乐子和玩一次共享额度。'),
      note('「玩一次」直接执行指定项目，跳过空闲等待和工具冷却。成功计入每日额度，仍遵守作息和项目限制。'),
      state.joys.map((j) => h('div', { key: j.id, style: { ...flex, background: 'var(--ab-hover)', borderRadius: 8, padding: '5px 10px', marginBottom: 4, opacity: j.on === false ? 0.45 : 1 } },
        h('span', { style: { flex:'1 1 150px', fontSize:13 } }, ({paint:'🎨',novel:'✍️',tieba:'📖',zhihu:'💬',xhs:'📕',wiki:'📚',rest:'☁️',snack:'🍪',review:'🔖',spaceReview:'🌌',reread:'📔'}[j.id]||'🌱')+' '+j.name, j.on === false && h('span', { className: 'ab-small ab-muted', style: { marginLeft: 6 } }, '（歇了）'), j.ok === false && h('span', { className: 'ab-small ab-muted', style: { marginLeft: 6 } }, j.blocked?'（暂不可用 · '+j.blocked+'）':'（暂不可用）')),
        h('span', { className: 'ab-small ab-muted' }, `兴趣 ${j.weight} · ${j.reason||""} · 上次 ${ago(j.lastAt)}`),
        action('玩一次',()=>playJoy(j.id),busy||!j.on||!j.ok||!state.enabled||(!state.joyDebug&&state.today.done>=state.today.max)),
        btn(j.on===false?'记回来':'歇了',()=>toggle(j.id)),
      )),
      btn(effects?'收起高级设置':'高级设置',()=>setEffects(effects?null:state.joyEffects)),
      effects&&block('活动完成后的变化',
        note('心情 −5～5，精力 −20～20，正数增加，负数消耗，0 关闭。画画通过自查后才结算。精力需开启生理精力系统。心情受原生联动的每日额度和同项一小时冷却限制。'),
        ...state.joys.filter(j=>effects[j.id]).map(j=>h('div',{key:j.id,style:row},j.name,
          ...['心情','精力'].map((k,i)=>h('label',{key:k},k+' ',inputBox({type:'number',style:{...style,width:78},min:i?-20:-5,max:i?20:5,value:effects[j.id][i],onChange:e=>{
            const pair=[...effects[j.id]];pair[i]=e.target.value===''?'':Number(e.target.value)
            setEffects({...effects,[j.id]:pair})
          }}))))),
        h('div',{style:flex},btn('保存联动',saveEffects,true),btn('恢复默认值',()=>setEffects(state.joyDefaults))))),

    h('p', { className: 'ab-small ab-muted', style: { marginBottom: 4 } }, '她这一天的痕迹（每道闸的判定都在，能回答"她今天为什么没醒"）'),
    !history.length && h('p', { className: 'ab-small ab-muted' }, '还没有痕迹——她可能还在睡'),
    h('div', { style: { maxHeight: 320, overflowY: 'auto' } },
      history.map((it, i) => {
        const dot = it.event === 'share' ? shareText(it) : (GATE_DOT[it.event]?.text || it.event)
        const color = GATE_DOT[it.event]?.color
        return h('div', { key: i, style: rowStyle },
          h('span', { className: 'ab-small ab-muted', style: { flexShrink: 0 } }, fmt(it.at)),
          h('span', { style: { color, flexShrink: 0, fontSize: 13 } }, dot),
          h('span', { className: 'ab-small', style: { color: 'var(--ab-sub)' } },
            [it.joy, it.gate && `（${it.gate}）`, it.detail && `：${String(it.detail).slice(0, 60)}`].filter(Boolean).join('') || ''))
      })))
  }
  return h(ui.Card,{title:'🐳 此间 · Meanwhile · '+tab},nav,
    err&&h('p',{role:'alert',style:{color:'var(--ab-err)'}},err),
    dirty&&h('div',{style:{...flex,padding:'12px 0'}},note('待保存设置 '+Object.keys(draft).length+' 项（含其他分页）'),btn('放弃草稿',()=>setDraft({})),btn('保存所有设置',()=>manage('/configure',{patch:draft}),true)),
    state&&config?h('div',{key:tab,style:{paddingTop:12}},pages[tab]?.(),tab==='创作'&&artTab!=='小说'?null:settings,templates,editor()):note('正在读取设置…'))
}
