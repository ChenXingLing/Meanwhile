import {listQQSessionsAsync,readSessionAsync,requestView,requestRecords,visible} from './debug-session.mjs'
import {read,put} from './core/storage.mjs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

const qq=v=>/^[1-9]\d{0,14}$/.test(String(v))
function choices(c){
  const list={}
  if(qq(c.ownerQQ))list['private:'+c.ownerQQ]='主人 · '+c.ownerQQ
  for(const id of c.allow?.private||[])if(qq(id)&&String(id)!==String(c.ownerQQ))list['private:'+id]='白名单私聊 · '+id
  for(const id of c.allow?.groups||[])if(qq(id))list['group:'+id]='群聊 · '+id
  return list
}
function segment({type,data={}}){
  if(type==='text')return {text:String(data.text||'').slice(0,8000)}
  if(type==='at')return {text:'@'+data.qq}
  if(type==='image'||type==='record'){
    const file=String(data.file||'')
    if(file.startsWith('base64://')&&file.length<8*1024*1024){
      const b=file.slice(9)
      const mime=type==='record'?(b.startsWith('UklG')?'audio/wav':b.startsWith('T2dn')?'audio/ogg':'audio/mpeg'):
        b.startsWith('iVBOR')?'image/png':b.startsWith('R0lG')?'image/gif':b.startsWith('UklG')?'image/webp':'image/jpeg'
      return {type,src:'data:'+mime+';base64,'+b}
    }
    return {text:type==='record'?'[语音无法预览]':'[图片无法预览]'}
  }
  return {text:'['+type+']'}
}

export function trial(api,cfg){
  const file=api.sharedDir&&join(api.dataDir(),'trial.json'),saved=file&&read(file)
  const rooms=new Map(saved?.rooms||[]),hub=api.core?.hub
  let serial=saved?.serial||0,posting=false,last=0
  const persist=()=>{if(file&&api.alive())put(file,{serial,rooms:[...rooms].map(([id,{scope,rows,bytes,input}])=>[id,{scope,rows,bytes,input}])})}
  const active=()=>api.config().enabled&&api.config().dryRun===true&&!api.config().debug&&cfg().enabled
  function push(room,row){
    room.rows.push({...row,at:Date.now(),id:++serial})
    room.bytes+=row.parts.reduce((n,p)=>n+(p.src?.length||0),0)
    while(room.rows.length>40||room.bytes>12*1024*1024){
      for(const p of room.rows.shift().parts)room.bytes-=p.src?.length||0
    }
    persist()
  }
  // Observe only the selected QQ conversation. Never copy a preview into the away queue.
  api.on?.('send',(message,info)=>{
    const r=rooms.get(info?.chatId)
    if(!r||r.scope!==api.nativeScope()||Date.now()>r.until)return
    if(!active()){
      if(posting||r.running&&hub?.turnRunning?.(info.chatId))return null
      rooms.delete(info.chatId)
      return
    }
    r.running=!!hub?.turnRunning?.(info.chatId)
    if(!info.force&&Array.isArray(message))push(r,{parts:message.map(segment),note:info.note})
    return null
  })
  api.route('/trial',async req=>{
    try{
      if(req?.method!=='POST'||req.headers?.['sec-fetch-site']==='cross-site')throw Error('请从本地设置面板访问')
      const b=await api.core.http.body(req),c=api.config()
      if(!active()||!hub?.onMessage){
        for(const id of rooms.keys())if(!posting&&!hub?.turnRunning?.(id))rooms.delete(id)
        throw Error('请开启 AuraBot 和生活总开关，关闭调试并开启试运行')
      }
      const options=choices(c),id=b.chat||Object.keys(options)[0]
      if(!Object.hasOwn(options,id))throw Error('请先配置主人或白名单，并重新打开试运行对话')
      const scope=api.nativeScope(),[kind,target]=id.split(':'),group=kind==='group'
      let r=rooms.get(id)
      if(r&&r.scope!==scope){rooms.delete(id);r=null;serial++}
      if(b.action==='life'){
        if(typeof b.value!=='boolean')throw Error('开关无效')
        api.saveSettings({trialLife:b.value})
      }
      if(b.action==='clear'&&r){r.rows=[];r.bytes=0;r.input=null;serial++;persist()}
      if(b.action==='send'){
        const text=String(b.text||'').trim(),self=String(hub.selfId||c.botQQ||'')
        const sender=group?String(b.sender||c.ownerQQ):target
        if(!qq(sender)||sender===self)throw Error('请填写有效的发送者 QQ，不能是 TA 自己')
        if(!text||text.length>2000||/^[／/]/.test(text))throw Error('请输入 1～2000 字普通消息，不支持斜杠命令')
        if(group&&b.at&&!qq(self))throw Error('请先配置 TA 的 QQ 或连接网关')
        if(posting||Date.now()-last<900||hub.turnRunning?.(id))throw Error('当前仍在处理，请稍后再发')
        const owner=sender===String(c.ownerQQ)
        const nickname=owner?c.ownerName||'主人':String(b.nickname||'').trim().slice(0,30)||sender
        const message=[{type:'text',data:{text}}]
        if(group&&b.at)message.unshift({type:'at',data:{qq:self}})
        r||={scope,rows:[],bytes:0}
        rooms.set(id,r)
        if(rooms.size>4)rooms.delete(rooms.keys().next().value)
        last=Date.now();posting=true;r.until=last+300000
        r.input={text,at:last}
        push(r,{from:nickname,parts:[{text:(message.length>1?'@TA ':'')+text}]})
        try{
          await hub.onMessage({post_type:'message',message_type:kind,sub_type:group?'normal':'friend',
            user_id:sender,group_id:group?target:undefined,message_id:'trial-'+randomUUID(),
            sender:{user_id:sender,nickname,role:'member'},time:Math.floor(last/1000),message})
        }finally{posting=false}
      }
      if(b.action==='inspect'){
        const input=r?.input
        if(!input)throw Error('先发一条试运行消息')
        const session=(await listQQSessionsAsync(undefined,c.persona)).find(s=>s.chatKey===id)
        if(!session||session.mtimeMs<input.at-1000)throw Error('还没有新的会话记录')
        const records=requestRecords((await readSessionAsync(session.file)).records)
        const pos=records.findIndex(x=>x.type==='user/message'&&x.data?.source?.kind==='aurabot'&&Number(x.time)>=input.at-1000&&visible(x.data?.message?.content??x.data?.content).includes(input.text))
        if(pos<0)throw Error('未找到本条输入，可能仍在合并、被拦截或没有触发回复')
        const start=records.slice(0,pos+1).findLastIndex(x=>x.type==='turn/start')
        if(start<0)throw Error('缺少回合标记，请在宿主会话查看')
        let index=0
        const indices=[],tools=[]
        for(const [i,x] of records.entries()){
          if(i>pos&&x.type==='turn/start')break
          if(i>=start&&['tool/message','tool/result','assistant/message'].includes(x.type)){
            const content=x.data?.message?.content??x.data?.content??x.data?.text
            if(x.type!=='assistant/message')tools.push({role:'工具结果',text:visible(content)||JSON.stringify(x.data)})
            else if(Array.isArray(content))for(const part of content)if(/tool|function_call/.test(part?.type))tools.push({role:'调用',text:JSON.stringify(part)})
          }
          if(x.type==='request/header'){if(i>=start)indices.push(index);index++}
        }
        if(!indices.length)throw Error('已找到消息，尚无模型调用或返回记录，请在回复后重试')
        const view=requestView(records,indices.includes(b.index)?b.index:indices.at(-1))
        view.detail['整轮工具调用与结果']=tools
        return {ok:true,view,indices}
      }
      if(r)r.running=!!hub.turnRunning?.(id)
      return {ok:true,options,id,life:!!cfg().trialLife,owner:String(c.ownerQQ||''),running:!!hub.turnRunning?.(id),
        watching:!!r&&r.until>Date.now(),version:serial,rows:b.version===serial?undefined:r?.rows||[]}
    }catch(e){return {ok:false,message:e.message}}
  })
}
