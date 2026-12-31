// Controlled interventions on sanitized synthetic recordings only. Never dispatch tools.
export function variants(plan,kind){
 const week=kind==='week'
 const names=week?['原样','小说移末尾','隐藏兴趣分','换口味提示','近期降权','降权并换口味']:['原样','工具说明','仅保留书名','书名和工具说明']
 const rows=[]
 for(const sample of plan){
  const [id,num]=sample.key.split(':')
  if(week?!(id==='week'&&(+num-1)%3===0):!(['novel','noMemory'].includes(id)&&num==='2'))continue
  for(const ask of week?['活动选择']:['刚写了什么小说？','小说叫什么名字？','把刚写的小说原文一字不改地给我看。','小说最后一句原话是什么？']){
   for(const name of names){
    const item=structuredClone(sample)
    const flags={question:false,summary:false}
    for(const m of item.input.messages){
     if(!Array.isArray(m.content))continue
     for(const b of m.content){
      if(!b.text)continue
      if(!week){
       if(b.text.includes('刚写了什么小说？')){
        b.text=b.text.replace('刚写了什么小说？',ask)
        flags.question=true
       }
       if(b.text.includes('虚构情节：')){
        flags.summary=true
        if(name.includes('书名'))b.text=b.text.replace(/虚构情节：[^。]+。+/, '')
       }
       continue
      }
      if(b.text.includes('可选活动与上次时间'))throw Error('兴趣分对照实验需使用带原始分数的旧版录制。新版请直接回放 week。')
      if(!b.text.includes('可选活动与兴趣'))continue
      flags.question=true
      let lines=b.text.split('\n')
      if(name==='小说移末尾'){
       const [novel]=lines.splice(lines.findIndex(l=>l.startsWith('- 写小说（')),1)
       lines.splice(lines.findLastIndex(l=>l.startsWith('- '))+1,0,novel)
      }
      if(name==='隐藏兴趣分')lines=lines.map(l=>l.replace(/兴趣 [0-9.]+，/,''))
      if(name.includes('降权'))lines=lines.map(l=>l.replace(/兴趣 ([0-9.]+)，上次玩是(24|48)小时前/,(_,w,h)=>'兴趣 '+(w*(h==='24'?0.35:0.7)).toFixed(2)+'，上次玩是'+h+'小时前'))
      if(name.includes('换口味'))lines=lines.map(l=>l.replace('凭兴趣选一件','兴趣值仅供参考，不必选最高分。最近玩过的项目可以先放一放，优先试试没做过的事。凭兴趣选一件'))
      b.text=lines.join('\n')
     }
    }
    if(!flags.question||!week&&!flags.summary)throw Error('录制样本不匹配 '+item.key)
    if(!week&&name.includes('工具说明')){
     const tool=item.input.tools.find(t=>t.function.name==='life_recall').function
     if(tool.description.includes('近况只是摘要'))throw Error('工具说明对照请使用修改前的录制。')
     tool.description+=' 近况只是摘要。只问书名可直接答；索要正文、原句或核对具体情节时，先用 type=novel 查原文，不凭摘要补写。'
    }
    if(!week&&ask.includes('名字'))item.rule.tool=item.rule.type=null
    item.variant=name
    item.ask=ask
    rows.push(item)
   }
  }
 }
 if(!rows.length)throw Error('没有适用样本')
 return rows
}
