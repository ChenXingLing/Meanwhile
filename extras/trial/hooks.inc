  const [trial,setTrial]=useState({})
  const [trialDraft,setTrialDraft]=useState({text:'',sender:'',nickname:'',at:true})
  const [turn,setTurn]=useState(null)
  const [trialSeq]=useState({n:0})
  async function trialCall(action='poll',extra={}){
    const token=++trialSeq.n
    if(action!=='poll')setBusy(true)
    try{
      const r=await call('/trial',{action,chat:trial.id,version:action==='poll'?trial.version:null,...extra})
      if(token!==trialSeq.n)return
      if(!r?.ok)throw Error(r?.message||'试运行接口不可用')
      if(action==='inspect'){setTurn(r);setErr('');return}
      setTrial({...r,rows:r.rows||trial.rows||[]})
      if(action!=='poll'){setErr('');setTurn(null)}
      if(action==='send')setTrialDraft({...trialDraft,text:''})
    }catch(e){
      if(token!==trialSeq.n)return
      if(action==='poll'||action==='switch'){setTrial({error:e.message});setTurn(null)}
      else setErr(e.message)
    }finally{if(action!=='poll')setBusy(false)}
  }
  useEffect(()=>{
    if(tab!=='调试'||source!=='试运行对话'||busy)return
    if(!trial.id&&!trial.error){trialCall();return}
    const t=setTimeout(()=>trialCall(),trial.watching?1800:6000)
    return ()=>clearTimeout(t)
  },[tab,source,trial,busy])
