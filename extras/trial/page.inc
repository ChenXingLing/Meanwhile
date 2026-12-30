    if(source==='试运行对话'){
      const group=trial.id?.startsWith('group:')
      const update=patch=>setTrialDraft({...trialDraft,...patch})
      const conversation=trial.rows||[]
      return block('试运行对话',intro,
        note('真实写入当前人格的会话和记忆，可能改变心情、关系并消耗模型额度。与实际 QQ 共用上下文。请保持试运行，等回复结束再切换模式。'),
        !trial.id?h('div',null,note(trial.error||'正在检查试运行状态…'),btn('重新检查',()=>trialCall('switch',{chat:''}))):
        h('div',null,
          field('会话',select(trial.id,trial.options,chat=>{setTrialDraft({text:'',sender:'',nickname:'',at:true});trialCall('switch',{chat})})),
          group&&field('群内发送者 QQ',inputBox({value:trialDraft.sender,placeholder:'留空使用主人 '+trial.owner,onChange:e=>update({sender:e.target.value})})),
          (group||trial.id!=='private:'+trial.owner)&&field('模拟昵称',inputBox({value:trialDraft.nickname,placeholder:'非主人可填，默认使用 QQ 号',onChange:e=>update({nickname:e.target.value})})),
          group&&flag('提及机器人',trialDraft.at,at=>update({at})),
          note('当前人格存档保留最近四个试运行会话，每个最多 40 条。每次发送后展示该会话 5 分钟内的发送预览，可能混入同时收到的真实消息。睡眠、消息合并和群聊规则可能导致延迟或沉默。'),
          h('div',{style:{maxHeight:360,overflow:'auto',display:'flex',flexDirection:'column-reverse'}},
            ...conversation.slice().reverse().map(row=>h('div',{key:row.id,style:{...boxStyle,margin:'4px 0',alignSelf:row.from?'flex-end':'flex-start',maxWidth:'90%',overflowWrap:'anywhere',whiteSpace:'pre-wrap'}},
              note((row.from||'机器人')+' · '+date(row.at)),
              ...row.parts.map((p,i)=>p.src?h(p.type==='image'?'img':'audio',{key:i,src:p.src,controls:true,style:{maxWidth:'100%',maxHeight:260}}):h('span',{key:i},p.text)),
              row.parts.some(p=>p.type==='record')&&note(row.note)))),
          note(trial.running?'模型或工具处理中…':trial.watching?'正在监听发送预览':'等待输入'),
          area(trialDraft.text,text=>update({text}),2000,3),
          h('div',{style:flex},btn('发送试运行消息',()=>trialCall('send',trialDraft),true),btn('查看最近一轮提示词和工具',()=>trialCall('inspect')),btn('清空窗口（不删记忆）',()=>trialCall('clear'))),
          turn&&block('会话日志 · 按最近输入文本匹配',turn.view.notice&&note(turn.view.notice),note('重复输入时可能匹配到相同内容。仅显示日志中记录的内容。'),
            h('div',{style:flex},...turn.indices.map((index,i)=>btn('请求 '+(i+1),()=>trialCall('inspect',{index}),turn.view.index===index))),
            ...Object.entries(turn.view.detail).map(([k,v])=>section(k,v,['模型返回','本轮输入'].includes(k)))),
          field('允许试运行后台生活',btn(trial.life?'已开启':'已关闭',()=>trialCall('life',{value:!trial.life}),trial.life)),
          note('默认关闭。开启后按原有作息和各项设置运行自主生活、绘画、日记、关系评估和观点归纳，可能联网、占用显存并写入存档。主动分享和米缸外发仍暂停。')))
    }
