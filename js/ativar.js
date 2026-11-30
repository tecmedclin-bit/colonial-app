(async () => {
  const app = window.colonial; const sb = app.client;
  if (!sb) document.getElementById('setupNotice').hidden = false;
  document.querySelectorAll('.pwd-eye').forEach(button => {
    button.addEventListener('click', () => {
      const field = document.getElementById(button.dataset.passwordTarget);
      if (!field) return;
      const show = field.type === 'password';
      field.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(show));
      button.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
      button.title = show ? 'Ocultar senha' : 'Mostrar senha';
    });
  });
  const passwordInput = document.getElementById('password');
  const confirmInput = document.getElementById('confirm');
  const specialCharacter = /[^\p{L}\p{N}\s]/u;
  function updatePasswordChecks() {
    const pwd = passwordInput.value;
    const confirmation = confirmInput.value;
    const requirements = [
      ['pwd-min-length', pwd.length >= 8],
      ['pwd-special-char', specialCharacter.test(pwd)],
      ['pwd-match', confirmation.length > 0 && pwd === confirmation]
    ];
    for (const [id, valid] of requirements) {
      const item = document.getElementById(id);
      item.classList.toggle('valid', valid);
      item.querySelector('.pwd-check').textContent = valid ? '✓' : '○';
    }
    document.getElementById('pwd-ready').hidden = !requirements.every(([, valid]) => valid);
  }
  passwordInput.addEventListener('input', updatePasswordChecks);
  confirmInput.addEventListener('input', updatePasswordChecks);
  updatePasswordChecks();
  const form=document.getElementById('passwordForm');
  const submit=form.querySelector('button[type="submit"]');
  let saving=false, saved=false;
  const next=new URL('cadastro-app.html?modo=login', location.href).href;
  async function continueToLogin(){
    app.status('passwordStatus','Senha salva. Preparando seu acesso…','note ok');
    try {
      const {error}=await sb.auth.signOut({scope:'local'});
      if(error)throw error;
      location.replace(next);
    } catch (_) {
      app.status('passwordStatus','Sua senha foi salva. Não foi possível encerrar a sessão. Toque em Continuar para tentar novamente.','error');
      submit.textContent='CONTINUAR PARA O LOGIN';
      // A senha já foi salva; não repetir a alteração de senha.
      const retry=document.createElement('button');
      retry.type='button';retry.className='btn full';retry.textContent='CONTINUAR PARA O LOGIN';
      retry.addEventListener('click',async()=>{retry.disabled=true;retry.remove();await continueToLogin();},{once:true});
      document.getElementById('passwordStatus').after(retry);
      form.hidden=true;
    }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!app.requireConfig('passwordStatus') || saving || saved) return;
    const password=passwordInput.value, confirm=confirmInput.value;
    if (password.length < 8) { app.status('passwordStatus','A senha precisa ter pelo menos 8 caracteres.','error');return; }
    if (!specialCharacter.test(password)) { app.status('passwordStatus','Inclua pelo menos um caractere especial, como @, # ou !.','error');return; }
    if (password !== confirm) { app.status('passwordStatus','As duas senhas devem ser iguais.','error');return; }
    saving=true;submit.disabled=true;submit.textContent='SALVANDO…';
    app.status('passwordStatus','Salvando sua senha…');
    try {
      const {data:{session},error:sessionError}=await sb.auth.getSession();
      if(sessionError||!session)throw Error('Abra o link de ativação ou recuperação enviado ao seu e-mail antes de definir a senha.');
      const invite=window.colonialInviteOpening;
      if(invite&&(!invite.verified||invite.expected!==session.user.id))throw Error('Convite inválido. Solicite um novo link de acesso.');
      const {data,error}=await sb.auth.updateUser({password});
      if(error||data?.user?.id!==session.user.id)throw Error('Não foi possível confirmar a alteração da senha. Confira o link ou tente novamente.');
      saved=true;form.reset();
      for(const field of [passwordInput,confirmInput])field.type='password';
      document.querySelectorAll('.pwd-eye').forEach(button=>{button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Mostrar senha');button.title='Mostrar senha';});
      updatePasswordChecks();
      await continueToLogin();
    } catch(err) {
      app.status('passwordStatus',err.message||'Não foi possível salvar a senha. Verifique a conexão e tente novamente.','error');
    } finally {saving=false;if(!saved){submit.disabled=false;submit.textContent='SALVAR SENHA';}}
  });
  document.getElementById('resetForm').addEventListener('submit', async (e) => {
    e.preventDefault();if(!app.requireConfig('resetStatus'))return;
    const email=document.getElementById('resetEmail').value.trim();
    const redirectTo=app.config.appBaseUrl.replace(/\/$/,'')+'/ativar-conta.html';
    try {
      const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo});
      if(error)throw error;
      app.status('resetStatus','Se o e-mail estiver cadastrado, você receberá instruções de recuperação.','note ok');
    }catch(_){app.status('resetStatus','Não foi possível concluir a solicitação. Tente novamente mais tarde.','error');}
  });
})();
