(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useState } = React;
  const { authService } = AG;

  const MODES = {
    login: { title: 'Entrar na sua conta', submit: 'Entrar' },
    signup: { title: 'Criar sua conta', submit: 'Cadastrar' },
    reset: { title: 'Recuperar senha', submit: 'Enviar link por e-mail' },
  };

  const INPUT_CLASS =
    'w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 outline-none text-sm font-semibold';
  const LINK_CLASS = 'font-extrabold text-indigo-600 hover:underline cursor-pointer';

  function LoginView() {
    const [mode, setMode] = useState('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    function changeMode(next) {
      setMode(next);
      setPassword('');
      setConfirmation('');
      setError('');
      setNotice('');
    }

    async function run(action) {
      setBusy(true);
      setError('');
      setNotice('');
      try {
        await action();
      } catch (err) {
        setError(authService.errorMessage(err));
      } finally {
        setBusy(false);
      }
    }

    function handleSubmit(event) {
      event.preventDefault();
      if (mode === 'signup' && password !== confirmation) {
        setError('As senhas não são iguais.');
        return;
      }
      run(async () => {
        if (mode === 'login') await authService.signIn(email.trim(), password);
        else if (mode === 'signup') await authService.signUp(email.trim(), password);
        else {
          await authService.resetPassword(email.trim());
          setNotice('Se houver uma conta com este e-mail, você receberá o link em instantes.');
        }
      });
    }

    function field(label, type, value, onChange, autoComplete) {
      return jsx`<label className="block space-y-1.5">
        <span className="text-xs font-extrabold text-slate-700">${label}</span>
        <input
          type=${type}
          value=${value}
          onChange=${(e) => onChange(e.target.value)}
          autoComplete=${autoComplete}
          required
          className=${INPUT_CLASS} />
      </label>`;
    }

    return jsx`<main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-3xl shadow-lg p-7 space-y-5 animate-pop">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-500 text-white flex items-center justify-center text-2xl">🧭</div>
          <div className="font-black text-2xl text-slate-900">AnkiGuia</div>
          <h1 className="text-sm font-bold text-slate-500">${MODES[mode].title}</h1>
        </div>

        <form onSubmit=${handleSubmit} className="space-y-3.5">
          ${field('E-mail', 'email', email, setEmail, 'email')}
          ${mode !== 'reset' && field('Senha', 'password', password, setPassword, mode === 'login' ? 'current-password' : 'new-password')}
          ${mode === 'signup' && field('Confirmar senha', 'password', confirmation, setConfirmation, 'new-password')}
          ${error && jsx`<p role="alert" className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">${error}</p>`}
          ${notice && jsx`<p role="status" className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">${notice}</p>`}
          <button type="submit" disabled=${busy} className="w-full py-3.5 rounded-2xl btn-duo-primary font-extrabold text-sm cursor-pointer disabled:opacity-60">
            ${busy ? 'Aguarde...' : MODES[mode].submit}
          </button>
        </form>

        ${
          mode !== 'reset' &&
          authService.canUseGoogle &&
          jsx`<button type="button" disabled=${busy} onClick=${() => run(authService.signInWithGoogle)} className="w-full py-3 rounded-2xl btn-duo-neutral font-extrabold text-sm text-slate-700 cursor-pointer">
            Continuar com Google
          </button>`
        }

        <div className="text-center text-xs text-slate-500 space-y-2">
          ${mode === 'login' && jsx`<div><button type="button" onClick=${() => changeMode('reset')} className=${LINK_CLASS}>Esqueci minha senha</button></div>`}
          <div>
            ${mode === 'login' ? 'Ainda não tem conta? ' : ''}
            <button type="button" onClick=${() => changeMode(mode === 'login' ? 'signup' : 'login')} className=${LINK_CLASS}>
              ${mode === 'login' ? 'Cadastre-se' : 'Voltar para o login'}
            </button>
          </div>
        </div>
      </div>
    </main>`;
  }

  AG.LoginView = LoginView;
})((window.AG = window.AG || {}));
