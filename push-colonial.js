/* Colonial V11 - registro Android, independente da autenticação e carteirinha. */
(()=>{
  'use strict';
  if(window.parent!==window) return;
  const cap=window.Capacitor;
  if(!cap||cap.getPlatform?.()!=='android') return;
  const push=cap.Plugins?.PushNotifications;
  if(!push) return;
  let account=null, client=null, generation=0, lastAttempt=0, timer=null;
  let token=null, registered=false, listeners=null, queue=Promise.resolve();
  let asked=false, pending=null, lastState='idle';
  const status=(value)=>{lastState=value; console.info('[Colonial Push]',value);};
  const serial=fn=>{queue=queue.then(fn,fn).catch(()=>status('falha'));return queue;};
  const valid=(g,uid)=>g===generation&&account===uid;
  async function deactivate(sb,t){
    if(!sb||!t)return;
    try{await sb.rpc('desativar_dispositivo_push',{p_token:t});}catch(_){}
  }
  function cancelPending(){if(pending){const p=pending;pending=null;p.resolve(null);}}
  function stop(){
    if(!account&&!pending&&!token)return;
    const old=client, oldToken=token;
    ++generation;account=null;client=null;token=null;registered=false;lastAttempt=0;
    clearTimeout(timer);timer=null;cancelPending();
    // Nunca bloqueia a saída. O token é invalidado também no SDK nativo.
    if(oldToken)void deactivate(old,oldToken);
    serial(async()=>{
      try{await push.unregister();}catch(_){}
      try{await push.removeAllDeliveredNotifications();}catch(_){}
      status('desativado');
    });
  }
  function ensureListeners(){
    if(!listeners) listeners=(async()=>{
      const handles=[];
      try{
        handles.push(await push.addListener('registration',event=>{
          if(pending){const p=pending;pending=null;p.resolve(typeof event?.value==='string'?event.value:null);}
        }));
        handles.push(await push.addListener('registrationError',()=>{cancelPending();status('erro-registro');}));
        handles.push(await push.addListener('pushNotificationReceived',()=>{
          if(!account)return;
          // Aviso genérico em primeiro plano; nenhum dado privado é exibido.
          const el=document.createElement('div');el.setAttribute('role','status');
          el.textContent='Colonial: você recebeu uma notificação.';
          el.style.cssText='position:fixed;z-index:10000;top:calc(env(safe-area-inset-top) + 12px);left:12px;right:12px;max-width:520px;margin:auto;padding:14px;background:#123c70;color:white;border-radius:10px;text-align:center;font:14px Arial;box-shadow:0 4px 16px #0003;pointer-events:none';
          document.body.append(el);setTimeout(()=>el.remove(),4500);
        }));
      }catch(e){for(const h of handles){try{await h.remove();}catch(_){}}throw e;}
    })().catch(e=>{listeners=null;throw e;});
    return listeners;
  }
  async function run(g,uid,sb){
    if(!valid(g,uid)||registered)return;
    try{
      await ensureListeners();if(!valid(g,uid))return;
      let perm=await push.checkPermissions();if(!valid(g,uid))return;
      if(perm.receive==='prompt'||perm.receive==='prompt-with-rationale'){
        if(asked)return;asked=true;perm=await push.requestPermissions();
      }
      if(!valid(g,uid))return;
      if(perm.receive!=='granted'){status('permissao-negada');return;}
      let timeout;
      const got=new Promise(resolve=>{pending={resolve};timeout=setTimeout(()=>cancelPending(),12000);});
      try{await push.register();}catch(_){cancelPending();}
      const next=await got;clearTimeout(timeout);
      if(!valid(g,uid))return;
      if(!next){status('token-indisponivel');return;}
      const s=await sb.auth.getSession();
      if(!valid(g,uid)||s.error||s.data?.session?.user?.id!==uid)return;
      const r=await sb.rpc('registrar_dispositivo_push',{p_token:next});
      if(!valid(g,uid)){void deactivate(sb,next);return;}
      if(r.error||r.data!==true){status('erro-supabase');return;}
      token=next;registered=true;status('registrado');
    }catch(_){cancelPending();status('falha');}
  }
  function start(sb,uid){
    if(!sb||!uid)return;
    if(account&&account!==uid)stop();
    account=uid;client=sb;
    if(registered||timer||Date.now()-lastAttempt<55000)return;
    lastAttempt=Date.now();const g=generation;
    // A tela principal e a preparação da foto já foram iniciadas.
    timer=setTimeout(()=>{timer=null;serial(()=>run(g,uid,sb));},1800);
  }
  window.colonialPush={start,stop,status:()=>lastState};
})();
