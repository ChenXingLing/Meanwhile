// 统一导航、卡片和控件。图标独立于业务值，避免改变标签及存档键。
const groups={日常:['主页','概览','生理','生活','日记'],交流:['关系','表达','语音','场景'],内容:['阅读','知识库','灵感','创作'],管理:['原生联动','米缸','存档','用量','调试']}
const icons={
  主页:'🏡',概览:'📋',生理:'💗',生活:'🌱',日记:'📔',关系:'💞',表达:'💬',语音:'🎙️',场景:'🎭',
  阅读:'📖',知识库:'📚',灵感:'💡',创作:'🎨',原生联动:'🔗',米缸:'🍚',存档:'🗃️',用量:'📊',调试:'🧪',
  小说:'✍️',画室:'🖌️',作品库:'🖼️',分享:'📤',生图引擎:'⚙️',权限:'🔐',本地梗库:'🤣',萌娘百科:'🌸',观点库:'💭',
  基础:'🎙️',模型:'⚙️',音色:'🎵',演绎试听:'🎧',运行记录:'📋',插件调用:'🧩',宿主会话:'💬',状态预览:'🔍',诊断:'🩺',
  快照与导入导出:'📦',数据管理:'🗂️',当前人格:'👤',其他人格与复制:'👥',断粮保底:'🛟',监测与阈值:'📉',
  最近事件:'🕒',最近联动:'🔗',关系提示词:'📝',闲时画画:'🖌️',阅读记录:'📑',正文:'📄','TA 的感想':'🐳',心情:'🌈'
}
const iconFor=name=>Object.hasOwn(icons,name)?h('span',{'aria-hidden':true},icons[name]+' '):null
const style={minWidth:0,maxWidth:'100%',boxSizing:'border-box'}
const boxStyle={...style,padding:'10px 12px',border:'1px solid var(--ab-line)',borderRadius:8}
const flex={display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}
const row={...flex,justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid var(--ab-line)'}
const note=t=>h('div',{className:'ab-small ab-muted',style:{lineHeight:1.65,overflowWrap:'anywhere',whiteSpace:'pre-wrap'}},t)
const button=(text,fn,active,props)=>h('button',{type:'button',className:active?'ab-btn primary':'ab-btn',onClick:fn,...props},iconFor(text),text)
const tabStyle={...flex,gap:2,borderBottom:'1px solid var(--ab-line)',marginTop:6}
const tabButton=(item,current,onChange,disabled=false)=>{
  const {id,label}=typeof item==='string'?{id:item,label:item}:item
  return h('button',{
    key:id,type:'button',className:'ab-tab'+(current===id?' on':''),'aria-pressed':current===id,
    disabled,onClick:()=>onChange(id)
  },iconFor(label),label)
}
const tabBar=(names,current,onChange,disabled)=>h('div',{style:{...tabStyle,width:'100%',marginBottom:10}},
  names.map(name=>tabButton(name,current,onChange,disabled)))
const card=(icon,name,...items)=>h('div',{style:{margin:'12px 0',minWidth:0,overflowWrap:'anywhere'}},
  h(ui.Card,{title:name,icon:icons[String(name).split(' · ')[0]]||icon},...items))
const field=(label,input,hint,key)=>h(ui.Row,{key,label,hint},input)
const switchFor=(label,on,onChange,disabled)=>h(ui.Switch,{label,on:!!on,onChange,disabled})
const inputBox=props=>h('input',{className:'ab-input',style,...props})

