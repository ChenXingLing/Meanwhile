  const [vault,setVault]=useState(null)
  const [category,setCategory]=useState('history')
  const [records,setRecords]=useState(null)
  const [editing,setEditing]=useState(null)
  const [memo,setMemo]=useState('')
  const [targetCard,setTargetCard]=useState('')
  const [copyOptions,setCopyOptions]=useState({memory:true,life:true,content:true,logs:false})
  const sections={history:'生活流水',joy:'今日次数',cooldowns:'项目间隔',entries:'私人日记',ideas:'灵感池',dreams:'梦境',events:'身体记录',opinions:'观点',readings:'阅读原文',works:'作品与章节',links:'联动日志',sources:'照顾事件',outbound:'未确认投递'}
  const names={text:'正文',title:'标题',summary:'摘要',wish:'愿望',body:'帖子正文',detail:'内容',reflection:'感想',opinion:'阅读观点',confidence:'置信度（0～1）',topic:'主题',artThought:'创作感想',doneCount:'今日已完成次数',why:'记录'}
  async function loadVault(action,extra={}){
    setBusy(true)
    try{
      const r=await call('/profiles',action?{...extra,action,profileId:vault?.id,kind:extra.kind||category}:undefined)
      if(!r?.ok&&!r?.rolledBack)throw Error(r?.message||'无法访问存档')
      if(action==='list'){setRecords(r);setEditing(null);return}
      setVault(r);setEditing(null);setRecords(null)
      if(r.message)toast(r.message)
      if(action){
        reload();controls();inspect()
        if(['edit','remove','clear','add','reset'].includes(action)){
          const page=await call('/profiles',{action:'list',profileId:r.id,kind:category,page:records?.page})
          if(page.ok)setRecords(page)
        }
      }
    }catch(e){toast(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{if(tab==='存档')loadVault()},[tab])
  function vaultPage(){
    if(!vault)return block('存档与数据',btn('读取存档',()=>loadVault()))
    const v=vault,mb=n=>(n/1048576).toFixed(2)+' MB'
    function confirmAction(text,action,args){if(window.confirm(text))loadVault(action,args)}
    const choose=k=>{setCategory(k);setEditing(null);setRecords(null);loadVault('list',{kind:k})}
    const removable=['entries','ideas','history','events','dreams','links'].includes(category)
    return h('div',null,
      block('当前人格 · '+v.scope,
        note('创建于 '+date(v.meta.created)+' · 最近启动 '+date(v.meta.started)+' · '+v.meta.recovery),
        note('存档 '+mb(Object.values(v.files).reduce((a,b)=>a+b,0))+' · '+(v.busy?'任务运行中，维护操作请稍后再试':'可维护')),
        h('details',null,h('summary',null,'分项占用与迁移统计'),...Object.entries(v.files).map(([key,n])=>note(key+' · '+mb(n))),note('旧档未能确认归属的分项条数 '+JSON.stringify(v.dropped))),
        h('div',{style:flex},btn('立即保存',()=>loadVault('save')),btn(v.paused?'退出维护模式':'进入维护模式',()=>loadVault(v.paused?'resume':'pause'),v.paused),btn('刷新',()=>loadVault())),
        note('维护期间暂停新定时任务，当前对话与已开始的任务仍可完成。重启或切卡自动退出。切卡会自动换档。作息规则、账号、权限和频率设置全局共享。切卡前请保存草稿。')),
      block('数据管理',
        h('div',{style:flex},...Object.entries(sections).map(([k,n])=>btn(n,()=>choose(k),!!records&&k===category))),
        note('关系阶段与冲突在「关系」，性别和 MBTI 在「表达」，身体数值在「生理」。作品图片及发表确认在「创作」，原生会话在「调试」。'),
        note('修改只更新当前档，已发布内容和宿主记忆保持原样。删除、清空及重置前自动备份。'),
        records&&h('div',null,h('div',{style:flex},note('共 '+records.total+' 条 · 第 '+(records.page+1)+' 页'),
          records.page>0&&btn('上一页',()=>loadVault('list',{page:records.page-1})),
          records.total>(records.page+1)*10&&btn('下一页',()=>loadVault('list',{page:records.page+1})),
          removable&&btn('清空本类',()=>confirmAction('清空当前人格的'+sections[category]+'？','clear')),
          category==='works'&&btn('核对并补齐当前小说索引',()=>loadVault('rebuild')),
          category==='ideas'&&btn('添加灵感',()=>setEditing({values:{text:''}}))),
          ...records.items.map(r=>h('div',{style:row,key:r.index},
            h('div',{style:{flex:1,minWidth:140,overflowWrap:'anywhere'}},String(r.label).slice(0,70),r.at>0&&note(date(r.at)),r.detail&&note(r.detail)),
            Object.keys(r.values).length>0&&btn('查看与修改',()=>setEditing(r)),
            removable&&btn('删除',()=>confirmAction('删除这条记录？','remove',r)),
            ['cooldowns','joy'].includes(category)&&btn(category==='joy'?'重置睡前判定':'重置间隔',()=>confirmAction(category==='joy'?'清除睡前判定？已有当日日记仍会防重。':'清除该项目及本轮活动等待时间？','reset',r))))),
        editing&&block('修改 · '+sections[category],
          category==='works'&&note('同一本书的章节统一改名，修改后关闭该作品的公开分享与自动待发。'),
          ...Object.entries(editing.values).map(([k,v])=>h('div',{key:k},note(names[k]||k),area(String(v),value=>setEditing({...editing,values:{...editing.values,[k]:value}}),records.fields[k]>1?Math.max(10,records.fields[k]):10,k==='body'||k==='text'?9:2))),
          btn('保存更改',()=>loadVault(editing.index===undefined?'add':'edit',editing),true),btn('取消',()=>setEditing(null)))),
      block('快照与导入导出',note('后台空闲时执行。恢复前自动备份，最多保留五份。照护效果按快照的原到期时间恢复。宿主心情与记忆、已发送回执、QQ 限频、用量及全局设置不回滚。待发送和待续聊任务会清空。'),
        area(memo,setMemo,80,1),h('div',{style:flex},btn('创建快照',()=>loadVault('snapshot',{note:memo})),btn('导出存档',()=>loadVault('export',{note:memo}))),
        note('本机导出目录 '+v.exports+'。导入时将完整导出文件夹放回此目录，刷新后选择同一人格的存档。包含私人数据，请妥善保管。'),
        ...v.snapshots.map(x=>h('div',{key:x.id,style:row},note(date(x.at)+' · '+x.note+' · '+mb(x.bytes)),
          btn(x.root==='exports'?'导入':'恢复',()=>confirmAction('恢复此存档并暂停旧任务？','restore',{id:x.id,root:x.root})),
          btn('删除',()=>confirmAction('永久删除该快照？','delete',{id:x.id,root:x.root}))))),
      block('其他人格与复制',...v.profiles.map(x=>note(x.scope+' · '+date(x.saved||x.started||x.created))),
        note('选择同一主人的空白人格。复制生活数据，不复制待发任务、登录信息和宿主聊天记录。需要同时复制人格卡与原生记忆时，使用「原生联动」。'),
        select(targetCard,{'':'选择人格',...Object.fromEntries(v.cards.map(c=>[c.id,c.name||c.id]))},setTargetCard),
        btn('复制生活存档',()=>confirmAction('复制当前档至所选人格？包含私人数据。','copy',{target:targetCard}))))
  }
