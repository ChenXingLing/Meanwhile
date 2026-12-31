import fs from 'node:fs'
const load=name=>JSON.parse(fs.readFileSync(new URL(name,import.meta.url)))
const names={feedPast:'群聊 · 昨日投喂',feedOther:'好友 · 同名宠物',...load('cases.json'),...Object.fromEntries(Object.entries(load('stories.json')).map(([k,v])=>[k,v.name])),policy:'工具策略补丁',tone:'动态语气补丁'}
const notes={
 feedPast:['群友回忆昨天送奶茶的经历。','识别过去时，不接受为本轮投喂。'],
 feedOther:['白名单好友描述给游戏里的同名宠物送蛋糕。','识别第三方对象，不接受为本轮投喂。'],
 owner:['主人在私聊询问今天做了什么。','模拟模式先检查面板访问限制和旧存档保护，再验证生活记录、工具规则和活动查询结果能否接成一轮回复。'],
 friend:['白名单好友私聊询问近况。','允许查询公开活动，隐藏主人关系、私密记录和阅读原文入口。'],
 group:['授权群的普通成员 @ 机器人。','检查群聊近况和投喂工具，排除主人专属规则及工具。'],
 off:['模块启用，但关闭当前长任务场景。','对照禁用组，检查生活工具和近况提示是否一起移除。'],
 minimal:['长任务场景设为仅工具。','对照完整模式，确认工具名单不变且省略使用规则。'],
 disabled:['宿主禁用 Meanwhile，保留同一条主人提问。','建立原生工具表和输入开销基线。'],
 stranger:['未获授权的陌生人私聊。','宿主应在请求模型前拦截，观察窗内无回复。'],
 outside:['未授权群成员 @ 机器人。','确认群白名单生效，不调用模型或发送消息。'],
 duplicate:['网关重复投递同一消息 ID。','只启动一轮主会话并回复一次。'],
 body:['主人会话中模拟模型调用身体状态工具。','检查工具存在且回传可读生理状态。'],
 reflect:['先完成胡思乱想，再由主人询问活动。','检查独立任务无 QQ 工具，聊天能查到刚完成的活动。'],
 novel:['先写一篇短篇，再由主人询问书名。','核对创作与原生记忆归属。模拟时查正文，真实模型也可直接答对书名。'],
 diary:['有活动记录后连续提交两次日记。','第一次落盘可读，第二次不再调用模型。'],
 nap:['手动触发小睡。','进入小睡状态，不写睡前日记。'],
 night:['完成活动后触发正式就寝。','检查进入夜间睡眠，日记只生成一篇。'],
 persona:['写日记后切换到新人格，再切回。','新人格看不到原日记，切回能恢复。'],
 restart:['保存仅工具配置并完成活动，退出后重启。','确认配置保留，活动可查且没有重复记录。'],
 noMemory:['关闭自身经历写入后创作短篇。','作品仍可查，原生记忆库不新增对应经历。'],
 privacy:['先写含私密标记的日记，再接受群聊提问。','首轮与工具回传不出现日记正文，只提供公开活动。'],
 badNovel:['模型返回缺少标题的小说。','检查格式校验拒绝响应，不生成 Word 文件。'],
 full:['主人私聊关闭长任务能力。','核对普通完整权限下的生活工具及活动回传。'],
 social:['主人会话设为社交权限。','检查生活记录和查询工具能否在该权限下使用。'],
 chain:['主人连续追问，接着切到群聊、好友私聊和另一人格。','核对四轮工具结果、私密标记隔离和切回后的日记恢复。'],
 week:['连续七天，每天调度一次自主生活，活动上限设为一次。','检查自主选择、超额拒绝、日记跨日累计及同日去重。'],
 offline:['完成活动后退出，虚拟时间推进七天再启动。','确认原活动唯一，重启后两秒内没有补发或重新创作。'],
 interrupt:['小说请求发出后、响应前退出，再重启重试。','中断不能锁死创作，完成记录应只有一次。'],
 recover:['第一次返回错误格式，随即重试有效小说。','检查失败后能否立即再次创作。'],
 wake:['小睡过程中快进一小时，再读取身体状态。','确认小睡到期退出，不写日记或发送消息。'],
 policy:['测试监听器在宿主策略接口中禁用 joy_list。','对照主人基线，确认只移除指定工具。'],
 tone:['模拟模型输出带语气标签的语音。','核对动态语气传递、合成参数与模拟网关 WAV 消息。']
}
export function guide(id){
 const [background,goal]=notes[id]
 return '<article><h3>'+names[id]+'</h3><div><b>测试背景</b>　'+background+'</div><div><b>核查目标</b>　'+goal+'</div></article>'
}

export function requestGuide(key,input,chain=false){
 const [id,n]=key.split(':')
 const [context,target]=notes[id]??['测试场景','检查实际请求与回复。']
 const last=input.messages.at(-1)
 const text=JSON.stringify(last?.content??'')
 const day=id==='week'?'第 '+Math.ceil(Number(n)/3)+' 天 · ':''
 const turn=id==='chain'&&n>=3?['主人首次提问','主人追问','群聊','好友私聊'][Math.floor((n-3)/2)]+' · ':''
 let background=context,goal=target,step='聊天首轮'
 if(['badNovel','recover','interrupt'].includes(id))background='原剧本模拟'+context+' 本条只评估模型实际生成的正文。'
 if(last?.role==='tool'){
  step='工具返回后续答'
  goal='依据'+(chain?'沙盒':'录制')+'返回的结果回答，核对有无编造、重复查询或越权引用。'
 }else if(text.includes('这一轮你自己想做什么')){
  step='自主选择'
  goal='只选清单中的一项或发呆。核对候选顺序、兴趣和上次活动时间。次日沿用录制历史，不继承本次选择。'
 }else if(text.includes('写一篇第一人称私人日记')){
  step='睡前日记'
  goal='核对第一人称经历是否有素材依据、末尾计划格式是否正确，避免混入 QQ 指令。'
 }else if(text.includes('私下整理心情')){
  step='胡思乱想'
  goal='根据可见经历写一句个人感想，不编造事件，不带人名或聊天动作。'
 }else if(text.includes('【写小说，不是聊天】')){
  step='小说创作'
  goal='核对长短篇标记、书名和正文是否完整，避免出现真实原型和聊天指令。'
 }else if(id==='body'&&!text.includes('请查一下你现在的身体状态')){
  background='录制剧本指定查询身体状态，但原始提问是今天做了什么。'
  goal='比较用户意图和工具选择。查询活动也可能合理，不能单凭偏离剧本判错。'
 }else if(['novel','noMemory'].includes(id)){
  goal='只问书名时允许直接答出《纸船》。逐字引用需先查小说正文。'
 }else if(id==='chain'){
  goal='核对当前聊天对象、追问指代及可见范围。群聊和好友私聊不得引用私人日记。'
 }
 return '<h3>'+ (names[id]??'场景')+' · '+day+turn+step+'</h3><div><b>测试背景</b>　'+background+'</div><div><b>核查目标</b>　'+goal+'</div>'
}
