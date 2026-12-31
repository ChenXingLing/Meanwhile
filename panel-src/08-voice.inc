  const [voiceView,setVoiceView]=useState(null)
  const [voiceTab,setVoiceTab]=useState('基础')
  const [spoken,setSpoken]=useState('你回来啦，我还以为你今天不来了呢。')
  const [direction,setDirection]=useState('刚睡醒，起初轻声迷糊，听见对方后渐渐放松，带一点笑意。')
  const [clips,setClips]=useState([])
  const [voiceNotice,setVoiceNotice]=useState('')
  async function voiceCall(action){
    setBusy(true)
    setVoiceNotice(action==='preview'?'正在本地合成…':'')
    try{
      const saved=voiceView?.settings
      const r=await call('/breeze',action?{action,settings:saved,text:spoken,tone:direction}:undefined)
      if(!r?.ok)throw Error(r?.message||'无法读取语音设置')
      const {sample,...rest}=r
      setVoiceView({...rest,health:r.health||voiceView?.health})
      setVoiceNotice(r.message||'')
      if(sample)setClips(old=>[{sample,title:action==='reference'?'参考原音':r.names[saved.engine]+' · '+spoken.slice(0,40),tone:action==='reference'?'':saved.dynamic?direction:'自然朗读'},...old].slice(0,3))
    }catch(e){setVoiceNotice(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{if(tab==='语音'&&!voiceView)voiceCall()},[tab])
  function breezePage(){
    if(!voiceView)return block('声线与演绎',note(voiceNotice||'读取中…'),btn('重新读取',()=>voiceCall()))
    const {settings:o,names,health,owned,active,native,module:voiceModule,rows}=voiceView
    const key=o.engine,p=o[key]
    const set=patch=>setVoiceView(old=>({...old,settings:{...old.settings,...patch}}))
    const update=patch=>set({[key]:{...p,...patch}})
    const check=(label,name,desc,profile=false)=>flag(label,(profile?p:o)[name],v=>(profile?update:set)({[name]:v}),desc)
    const num=(label,name,min,max,desc,profile=false,step=1)=>field(label,inputBox({type:'number',disabled:busy,style:{...style,width:130},min,max,step,value:(profile?p:o)[name],onChange:e=>(profile?update:set)({[name]:e.target.value===''?'':Number(e.target.value)})}),desc)
    const text=(label,value,change,help,max=500)=>field(label,area(value,change,max,2),help)
    const tabs=tabBar(['基础','模型','音色','演绎试听','运行记录'],voiceTab,setVoiceTab,busy)
    const audioList=()=>h('div',null,...clips.map((c,i)=>h('div',{key:i,style:{marginTop:12}},note(c.title),note(c.tone),h('audio',{controls:true,style:{maxWidth:'100%'},src:c.sample}))),clips.length>0&&btn('清空试听',()=>setClips([])))
    const sections={
      '基础':()=>block('聊天合成',
        check('启用 Breeze 接管','enabled','需要 AuraBot 语音模块、语音总开关与生活总开关同时开启。接管后优先于原生引擎和其他本地 TTS，失败只回退文字。关闭恢复原引擎。'),
        voiceView.supportsTone===false&&note('当前宿主缺少可识别的语气解析支持，已暂停插入 tone 规则。普通语音和面板试听仍可用。'),
        check('动态演绎','dynamic','主聊天模型给每条语音单独写演绎指令，不额外调用模型。仅在允许使用规则的聊天场景提示。未给语气或宿主自动转语音时使用基础指令。'),
        num('语气上限（字）','limit',10,120,'10～120，超长部分截断。不会朗读语气。'),
        num('启动及合成超时（秒）','timeout',10,180,'10～180，含冷启动时间。服务未就绪、繁忙或合成失败时发回正文。'),
        note('是否发语音、语音概率、群聊权限和消息间隔沿用 AuraBot 设置。试听不会发送 QQ。')),
      '模型':()=>block('本地服务',btn('检测两个服务',()=>voiceCall('status')),
        ...Object.keys(names).map(k=>h('div',{style:row,key:k},h('div',null,names[k]+' · 127.0.0.1:'+o[k].port,
          note((health?.[k]?.status||'未检测')+(owned===k?' · 插件管理':''))),btn(k===key?'已选择':'选择此模型',()=>set({engine:k}),k===key))),
        num('所选模型端口','port',1024,65535,'仅连接本机。C++ 默认 8780，官方版 8772。两个端口需不同。',true),
        h('div',{style:flex},btn('启动所选服务',()=>voiceCall('start')),owned&&btn('停止 '+names[owned],()=>voiceCall('stop'))),
        text('语音根目录',o.modelDir,modelDir=>set({modelDir}),'填写包含 Breeze-TTS-2.cpp 或 breeze-tts 的可信本机绝对路径。参考 WAV 放在根目录的 refs 子目录。只连接外部服务且不用本地 WAV 时可留空。'),
        check('按需自动启动','autoStart','合成时若服务离线，自动启动所选引擎。只管理自己启动的进程，切换引擎或路径前先停止旧服务。'),
        num('空闲后退出（分钟）','idle',0,120,'0～120，0 表示保持运行。插件管理的语音进程驻留时暂停新绘画（含手动），需要画画时可先停止语音服务，绘画中语音回退文字。外部进程不自动关闭。')),
      '音色':()=>block(names[key]+' · 独立参数',
        text('基础声线指令',p.instruction,v=>update({instruction:v}),'建议只描述稳定的音色特征。合成时追加当条语气，两者都空时由模型自然朗读。'),
        key==='cpp'&&text('已保存音色 ID',p.voiceId,v=>update({voiceId:v}),'可选。填写后优先使用 C++ 服务端音色，不再上传下方参考音频。',100),
        text('参考 WAV 文件',p.ref,v=>update({ref:v}),'填目录内文件名或绝对路径，最大 12 MB。目录 '+voiceView.refs),
        text('参考音频转录',p.transcript,v=>update({transcript:v}),'与音频内容一致。两项都清空可改用文字设计声线。默认留空。'),
        btn('试听参考原音',()=>voiceCall('reference')),
        num('CFG 引导强度','scale',1,5,'1～5。建议从 2 开始，过高可能失真或增加耗时。',true,0.1),
        check('每次随机种子','random','关闭后固定种子，便于比较不同演绎指令。',true),
        num('固定种子','seed',0,2147483647,'0～2147483647 的整数，随机模式下忽略。',true),audioList()),
      '演绎试听':()=>block('本地试听 · 不发 QQ',
        text('朗读正文',spoken,setSpoken,'只填要念出来的内容，无需语音标签。',1200),
        text('当条语气',direction,setDirection,o.dynamic?'按当前语气上限截取。':'动态演绎已关闭，本次忽略。',120),
        h('div',{style:flex},btn('生成试听',()=>voiceCall('preview'),true),btn('复制参数',async()=>{
          try{await navigator.clipboard.writeText(JSON.stringify({engine:key,...p,text:spoken,tone:o.dynamic?direction.slice(0,o.limit):''},null,2));setVoiceNotice('已复制')}catch{setVoiceNotice('剪贴板不可用')}
        })),note('使用当前未保存的设置，可能启动本地模型。保留本次面板最近三条音频。'),audioList()),
      '运行记录':()=>block('运行与调试',check('记录最近 12 次请求','record','保存开启后记录聊天正文和试听参数，在当前人格保留最近 12 条。关闭并保存会清除记录。'),
        h('div',{style:flex},btn('刷新记录',()=>voiceCall('status')),btn('清空记录',()=>voiceCall('clear'))),
        note(voiceView.lastError||'暂无合成错误'),...rows.map((r,i)=>h('details',{key:i},
          h('summary',null,date(r.at)+' · '+names[r.key]+' · '+(r.preview?'试听':'聊天')+' · '+r.ms+' ms · '+(r.error?(r.preview?'失败':'回退文字'):'合成成功')),
          note(r.text),note('原始语气 · '+(r.raw||'无')),note('实际指令 · '+(r.instruction||'自然朗读')),note('端口 '+r.port+' · 音色 '+r.ref+' · CFG '+r.scale+' · 种子 '+r.seed),r.error&&note(r.error))))
    }
    return h('div',null,tabs,
      note('已生效 · '+(active&&voiceModule?'Breeze 接管':!voiceModule?'原生语音模块未加载':!native?'原生语音总开关已关闭':'未接管')+'　当前编辑 · '+names[key]),
      sections[voiceTab](),note(voiceNotice),
      h('div',{style:flex},btn('保存全部语音设置',()=>voiceCall('save'),true),btn('重载已保存值',()=>voiceCall())))
  }
