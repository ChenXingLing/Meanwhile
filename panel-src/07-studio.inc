  const [artTab,setArtTab]=useState('小说')
  const [art,setArt]=useState(null)
  const [piece,setPiece]=useState(null)
  const [artMsg,setArtMsg]=useState('')
  const [sketch,setSketch]=useState('')
  const [filterArt,setFilterArt]=useState('')
  async function studioCall(body){
    setBusy(true)
    try{
      const r=await call('/studio',body||{})
      if(!r?.ok)throw Error(r?.message||'画室读取失败')
      if(r.work){setPiece(r.work);setArtMsg('');return}
      setArt(r);setPiece(null)
      setArtMsg(r.connection?(r.connection.installed?'本机文件就绪':r.settings.modelDir?'请检查已保存的生图根目录':'未设置生图根目录')+' · '+(r.connection.online?r.connection.idle?'已连接，队列空闲':'已连接，队列忙':'ComfyUI 未运行'):r.message||'')
    }catch(e){setArtMsg(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{if(tab==='创作')studioCall()},[tab])
  function artPage(){
    const tabs=h('div',{style:flex},tabBar(['小说','画室','作品库','分享','生图引擎'],artTab,setArtTab,busy),btn('刷新作品',()=>studioCall()))
    if(!art)return block('创作',tabs,note(artMsg||'正在读取画室…'))
    const o=art.settings,w=piece
    const set=(key,value)=>setArt({...art,settings:{...o,[key]:value}})
    const setting=(key,label,help,large=false)=>field(label,typeof o[key]==='boolean'?switchFor(label,o[key],v=>set(key,v),busy):
      large?area(o[key],v=>set(key,v),4096,key==='loraList'?8:2):
      inputBox({type:typeof o[key]==='number'?'number':'text',style:{...style,width:typeof o[key]==='number'?110:260},value:o[key],onChange:e=>set(key,typeof o[key]==='number'?Number(e.target.value):e.target.value)}),help,key)
    function gallery(){
      if(!w)return block('作品库 · '+art.works.length+' 件',field('查看',select(filterArt,{'':'全部','paint':'独立绘画','book':'小说与图文','draft':'创作中','done':'已完成'},setFilterArt)),
        note('选择作品查看正文、插图、分享预览或修改完成状态。旧书按当前存档中仍有记录的段落和章节收录。'),
        ...art.works.filter(x=>!filterArt||(filterArt==='paint'?!x.book:filterArt==='book'?x.book:filterArt==='done'?x.done:!x.done)).map(x=>h('div',{key:x.id,style:row},
          h('div',null,x.heading+(x.image?' · 有图':''),note(date(x.at)+' · '+(x.done?'已完成':'创作中')+' · '+(x.result||x.check||'未分享'))),btn('查看作品',()=>studioCall({action:'view',id:x.id})))))
      const change=(k,v)=>setPiece({...w,[k]:v})
      return block(w.heading,btn('返回列表',()=>setPiece(null)),
        field('替换图片（最大 700 KB）',inputBox({type:'file',accept:'image/png,image/jpeg,image/webp',disabled:busy,onChange:e=>{
          const file=e.target.files?.[0]
          if(!file)return
          if(file.size>700000)return toast('图片超过 700 KB')
          if(!window.confirm('替换图片并取消自动待发？'))return
          const reader=new FileReader()
          reader.onload=()=>studioCall({action:'image',id:w.id,image:String(reader.result).split(',')[1]})
          reader.readAsDataURL(file)
        }})),
        w.src&&h('img',{src:w.src,alt:w.title,style:{display:'block',maxWidth:'100%',maxHeight:640,margin:'12px auto'}}),
        h('p',{style:{whiteSpace:'pre-wrap',lineHeight:1.8}},w.text),
        w.image&&h('details',null,h('summary',null,w.type+' · 自查 '+w.check+' · 出图 '+w.attempt+' 次'),note((w.engine||'Krea2')+(w.self==null?'':w.self?' · TA 出镜':' · 未标记本人出镜')),note(w.prompt),w.engine!=='AuraBot'&&note('种子 '+w.seed+' · '+w.params.size+' · '+w.params.steps+' 步 · CFG '+w.params.cfg),w.params.loras&&h('pre',{style:{whiteSpace:'pre-wrap'}},w.params.loras)),
        w.book&&!w.withImage&&btn('为这篇补画插图',()=>studioCall({action:'illustrate',id:w.id})),
        field('展示标题',inputBox({value:w.title,maxLength:60,onChange:e=>change('title',e.target.value)})),
        flag('作品已完成',w.done,v=>change('done',v)),
        note('按单件作品或篇章标记，改为完成时未分享的作品获得一次新的分享机会。原 Word 文档不变。'),
        w.fan&&note(w.sourceGroup?'同人仅可分享到共同来源群 '+w.sourceGroup+'，仍须加入允许的群号。':'无法确定唯一共同来源群，禁止群聊分享。'),
        flag(w.fan?'允许发到来源群':'允许发到群、白名单查阅片段和完工后发空间',w.public,v=>change('public',v)),
        note('确认正文和配图适合公开后再开启。改名或补图会撤销单件授权。分享页的空间批量授权独立生效。'),
        btn('保存作品信息',()=>studioCall({action:'edit',id:w.id,title:w.title,done:w.done,public:w.public}),true),
        block('分享预览 · 按已保存内容',h('p',{style:{whiteSpace:'pre-wrap'}},w.caption),note(w.withImage?'一并发送上方图片':w.image?(w.book?'配图未通过自查，只分享文字。':'自查未通过，此画仅保存在本地。'):'仅发送文字'),note(w.reason||'未分享'),note('聊天只分享创作近况和本件可用配图，不附小说正文。'),
          w.serial&&note('空间连载 · '+w.serial),
          w.uncertain&&h('div',{style:flex},...[true,false].map(posted=>btn(posted?'确认已发表':'恢复待发',()=>{if(window.confirm(posted?'确认已在空间看到本篇？':'确认空间没有本篇？恢复后可能再次投稿。'))studioCall({action:'resolveSpace',id:w.id,posted})}))),
          w.spaceText&&h('details',null,h('summary',null,'空间投稿预览 · '+w.spaceText.length+' 字 · '+w.spacePics.length+' 张图'),note(w.spaceResult||'未投稿'),note(w.spacePics.join('、')),h('pre',{style:{whiteSpace:'pre-wrap'}},w.spaceText)),
          !w.targets.length&&note('暂无可用渠道。请检查调试与试运行、权限、作息和自查结果。'),
          ...w.targets.map(to=>btn('分享至 '+to,()=>{if(window.confirm(to==='空间'?'确认发表本次空间预览的内容和配图？':'确认将聊天近况发送到 '+to+'？'))studioCall({action:'share',id:w.id,to})}))),
        btn('移除作品',()=>{if(window.confirm('移除作品库记录并删除本地配图？原小说 Word 文件保留。'))studioCall({action:'remove',id:w.id})}))
    }
    const content=artTab==='小说'?novelPage():artTab==='作品库'?gallery():artTab==='分享'?block('所有作品共用',
      setting('owner','主人私聊','只向当前主人开放，同人作品还受小说设置限制。'),
      setting('groups','允许的群号','多个群号用逗号隔开，留空关闭。须在宿主白名单和开放场景内。未逐件授权时只可主动提及写作或画画，不带标题、正文和图片。同人仍限唯一共同来源群。',true),
      setting('space','QQ 空间总开关','默认关闭。允许自主分享后可自动发帖。须开启宿主空间日记，沿用宿主可见范围。长篇按章连载，微小说一次发完。每次只发下一篇已完成且获准的正文和本篇配图。新写的每章自动标为完成，无需等全书完结。'),
      setting('dailySpace','每日找点东西发空间','每天最多一次模型选题，可以不发。候选包括心情、近 7 天新记录的读帖感想、梦境及对应配图、获准的画作和小说下一篇。不直接发布私人日记。与宿主空间日记各自排程。'),
      setting('dailyLife','纯日常分享','默认开启。当天有适合公开的已完成活动时，加入每日空间候选。TA 可选最多三件事，只用固定短语拼成文字，不带配图、原文或人物。不会额外发一条。'),
      setting('spaceHour','每日选题起始小时','0～23，默认 20 点。睡眠、暂离或冷却时顺延到当天可用时段，跨日不补发。'),
      note(art.spaceStatus||'尚无每日选题记录'),
      setting('spaceOriginal','允许已完成原创发表到 QQ 空间','包括独立绘画和已完成的原创篇章。关闭后仅允许单独授权的已完成原创。'),
      setting('spaceFan','允许已完成同人发表到 QQ 空间','关闭后禁止同人发空间。开启后空间读者可能包括原型所在群以外的人，群聊授权不受影响。'),
      setting('done','完成后分享欲（%）','0～100。适用于独立画作、微小说和长篇结尾。'),
      setting('draft','创作中分享欲（%）','0～100。长篇前三章与未完作品使用此概率。'),
      note('开启自主生活和允许自主分享后，创作近况结合心情判断一次，最多选择一个可用渠道。24 小时内遇到冷却会延后，不重复抽取。每天最多自动提交两次聊天近况，空间独立选题，提交后送达未知也不重发。手动分享不抽概率，仍遵守冷却。')):
      artTab==='画室'?block('闲时画画',
        setting('enabled','启用画室','默认关闭。启用后可使用闲时画画、小说配图和试画。引擎在生图引擎页切换，聊天绘图委托仍走宿主。'),
        setting('limit','每日任务上限','1～30。仅成功任务计数，重画不另计。调试可跳过本项。'),
        setting('requestLimit','每日生图请求上限','1～60，默认 4。每个人格按本地日期计数，两种引擎共用。试画、失败请求和重画均计次，调试也受限。聊天委托不计入。'),
        setting('gap','间隔（分钟）','1～1440，成功后起算，失败至少暂停 15 分钟。'),
        note('每次找乐子画画只选一类。各类在 0 到对应权重之间独立抽数，最大者胜出。权重 0～100，设 0 或没有素材时跳过。写完章节不再立即出图。'),
        setting('readArt','独立画作 · 阅读权重','从有效阅读灵感中抽一条，参考摘要和感想。'),
        setting('diaryArt','独立画作 · 日记权重','从有效日记、梦境灵感中抽一条，不含重读小说。'),
        setting('cover','IP 画作 · 新书封面权重','选择尚无封面的首章或完整微小说。'),
        setting('illustrate','IP 画作 · 章节插图权重','从第二章开始选取无图篇章，每篇最多一张。'),
        setting('story','看图写故事概率（%）','开新书时参考最近完成的独立画作描述，不调用视觉模型。'),
        setting('selfCheck','视觉自查','默认开启。会把生成的完整图片交给宿主配置的视觉模型（可能在远端），重画后再检查一次，可能产生费用。明确 FAIL 且请求额度充足时用当前引擎重画一次，原生接口可能再次计费。未确认或仍失败只保存在本地。')):
      block('生图引擎',
        setting('localKrea','本地 Krea2 总开关','默认关闭。关闭并保存后，画室新任务全部使用 AuraBot 原生生图配置，画面提示词可能发给外部服务并计费。两种引擎失败均不跨引擎重试。'),
        setting('modelDir','生图根目录','填写包含 venv 和 ComfyUI 的可信本机绝对路径，保存后生效。仅连接已运行的 127.0.0.1:8188 服务可留空。检查连接使用已保存的路径，不启动服务。'),
        setting('autoStart','按需启动','服务未开启时使用本地 venv 启动，只监听本机。'),
        setting('keepRunning','画完保留进程','关闭时只退出自己启动且队列空闲的进程，释放显存。'),
        field('画布尺寸',select(o.size,{'832x1216':'竖幅 832 × 1216','1216x832':'横幅 1216 × 832','1024x1024':'方形 1024 × 1024'},v=>set('size',v))),
        ...['krea2Unet','krea2Clip','krea2Vae','krea2Sampler','krea2Scheduler'].map((k,i)=>setting(k,['底模','文本编码器','VAE','采样器','调度器'][i],'使用 ComfyUI 中已安装的名称。')),
        setting('krea2Steps','采样步数','1～40，默认 8。'),setting('krea2Cfg','CFG','0.1～15，默认 1。'),
        setting('styleFix','画风前缀','附加到每次正向提示词。',true),setting('krea2Negative','负向提示词','需要避免的内容，可留空。',true),
        setting('loraList','LoRA 链','每行一个相对模型名:强度，# 开头的行忽略。行首加 @self 和空格的 LoRA 只在构思中明确标注 TA 出镜时加载。',true),
        note('idle-paint 的大肥鱼角色权重仅供选用。DSH 自动下载失败时可手动下载，按实际路径另加一行，例如 @self Krea2/deepseek_whale_girl_outfits_krea2_character_r32_clean.safetensors:0.6'),
        h('a',{href:'https://civarchive.com/models/2697171?modelVersionId=3370723',target:'_blank',rel:'noopener noreferrer'},'下载大肥鱼角色 LoRA ↗'),
        btn('检查本地连接',()=>studioCall({action:'status'})),area(sketch,setSketch,900,3),note('试画按已保存引擎执行，可能计费，不自动分享。直接使用填写的描述，画 TA 时加上 <self>1</self>，默认不加载角色 LoRA。'),
        btn('按已保存引擎试画',()=>studioCall({action:'draw',prompt:sketch})))
    return h('div',null,tabs,note('今日成功 '+art.count+'/'+o.limit+' · 生图请求 '+art.requests+'/'+o.requestLimit+' · '+(art.job?'进行中 · '+art.job:art.error||art.last||'空闲')),note(artMsg),content,
      !['小说','作品库'].includes(artTab)&&btn('保存画室与分享设置',()=>studioCall({action:'settings',patch:o}),true))
  }

  const novelPage=()=>block('当前作品',
      note('TA 每次自己选篇幅。长篇按起承转合写四章，前三章待续，第四章完结。短篇一次写完，不打断长篇。'),
      note(state.novel.chapters?'长篇《'+state.novel.longTitle+'》 · '+state.novel.chapters+'/4 章 · '+(state.novel.chapters===4?'完结':'待续'):'长篇未动笔'),
      note(state.novel.parts?'最近短篇《'+state.novel.title+'》':'暂无短篇'),
    h('div',{style:{marginTop:10}},'灵感池 '+j.ideas+' 条 · '+(j.cast.length?'同人角色 '+j.cast.join('、'):'暂无同人角色'),
      state.novel.chapters>0&&state.novel.chapters<4&&action('暂搁当前长篇',()=>{if(window.confirm('保留当前进度和 Word 文件，新书重新抽选角色？'))manage('/novel/new',{}).then(()=>studioCall())})),
      data?.plans.map((plan,i)=>plan&&h('details',{key:i},h('summary',null,(i?'长篇':'短篇')+'角色与灵感'),plan.cast.map((c,k)=>h('p',{key:k},c.name+' · '+c.role+' · '+c.traits.join('、'))),note(plan.ideas.join(' / ')))))
