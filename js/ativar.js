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
  const validPassword = /^\d{6,}$/;
  function updatePasswordChecks() {
    const pwd = passwordInput.value;
    const confirmation = confirmInput.value;
    const requirements = [
      ['pwd-min-length', validPassword.test(pwd)],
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
  function withDeadline(promise, message) {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => {
      timer=setTimeout(()=>reject(new Error(message)), 15000);
    })]).finally(()=>clearTimeout(timer));
  }
  async function continueToLogin(){
    submit.disabled=true;
    submit.textContent='PREPARANDO ACESSO…';
    app.status('passwordStatus','Senha salva. Preparando seu acesso…','note ok');
    try {
      const {error}=await withDeadline(sb.auth.signOut({scope:'local'}), 'Tempo limite ao encerrar a sessão.');
      if(error)throw error;
      location.replace(next);
    } catch (_) {
      app.status('passwordStatus','Senha salva. Toque no botão para tentar abrir o login novamente.','note ok');
      submit.type='button';
      submit.textContent='CONTINUAR PARA O LOGIN';
      submit.disabled=false;
      submit.onclick=continueToLogin;
    }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!app.requireConfig('passwordStatus') || saving || saved) return;

if (!window.colonialInviteOpening?.expected) {
    app.status('passwordStatus','Abra um convite válido do Colonial ou solicite a recuperação por e-mail.','error');
    return;
}
    const password=passwordInput.value, confirm=confirmInput.value;
    if (!validPassword.test(password)) { app.status('passwordStatus','A senha deve conter pelo menos 6 números, sem letras ou símbolos.','error');return; }
    if (password !== confirm) { app.status('passwordStatus','As duas senhas devem ser iguais.','error');return; }
    saving=true;submit.disabled=true;submit.textContent='SALVANDO…';
    app.status('passwordStatus','Salvando sua senha…');
    try {
      const {data:{session},error:sessionError}=await withDeadline(sb.auth.getSession(), 'Não foi possível validar a sessão. Confira sua conexão.');
      if(sessionError||!session)throw Error('Abra o link de ativação ou recuperação enviado ao seu e-mail antes de definir a senha.');
      const invite=window.colonialInviteOpening;
      if(invite&&(!invite.expected||invite.expected!==session.user.id))throw Error('Convite inválido. Solicite um novo link de acesso.');
      const {data:verified,error:verifyError}=await withDeadline(sb.auth.getUser(session.access_token), 'A validação da conta demorou demais. Tente novamente.');
      if(verifyError||verified?.user?.id!==session.user.id)throw Error('Não foi possível validar a conta. Solicite um novo link de acesso.');
      if(invite)invite.verified=true;
      const {data,error}=await withDeadline(sb.auth.updateUser({password}), 'Não foi possível confirmar se a senha foi salva. Confira a conexão e tente novamente.');
      if(error)throw error;
      if(data?.user?.id!==session.user.id)throw Error('Não foi possível confirmar a alteração da senha.');
      saved=true;if(invite)invite.passwordSaved=true;form.reset();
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
