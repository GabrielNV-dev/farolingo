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
    'w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm text-slate-900';
  const LINK_CLASS = 'font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer';

  const GoogleMark = () => jsx`<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.1 5.5c4.2-3.9 7.2-9.6 7.2-16.9z"/>
    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.3.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/>
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.1-5.5c-2 1.3-4.5 2.2-8.8 2.2-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
  </svg>`;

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
        <span className="text-xs font-medium text-slate-700">${label}</span>
        <input
          type=${type}
          value=${value}
          onChange=${(e) => onChange(e.target.value)}
          autoComplete=${autoComplete}
          required
          className=${INPUT_CLASS} />
      </label>`;
    }

    return jsx`<main className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 relative">
      <div className="absolute top-4 right-4"><${AG.ThemeToggle} /></div>
      <div className="w-full max-w-sm space-y-6 animate-pop">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="ag-logo-mark" style=${{ width: '2.75rem', height: '2.75rem' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>
          </div>
          <div>
            <div className="font-semibold text-xl tracking-tight text-slate-900">Farolingo</div>
            <h1 className="text-sm text-slate-500 mt-0.5">${MODES[mode].title}</h1>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
          <form onSubmit=${handleSubmit} className="space-y-4">
            ${field('E-mail', 'email', email, setEmail, 'email')}
            ${mode !== 'reset' && field('Senha', 'password', password, setPassword, mode === 'login' ? 'current-password' : 'new-password')}
            ${mode === 'signup' && field('Confirmar senha', 'password', confirmation, setConfirmation, 'new-password')}
            ${error && jsx`<p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">${error}</p>`}
            ${notice && jsx`<p role="status" className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">${notice}</p>`}
            <button type="submit" disabled=${busy} className="w-full py-2.5 rounded-lg btn-duo-primary font-semibold text-sm cursor-pointer disabled:opacity-60">
              ${busy ? 'Aguarde...' : MODES[mode].submit}
            </button>
          </form>

          ${
            mode !== 'reset' &&
            authService.canUseGoogle &&
            jsx`<div className="space-y-4">
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
                <span className="flex-1 h-px bg-slate-200"></span>ou<span className="flex-1 h-px bg-slate-200"></span>
              </div>
              <button type="button" disabled=${busy} onClick=${() => run(authService.signInWithGoogle)} className="w-full py-2.5 rounded-lg btn-duo-neutral font-semibold text-sm text-slate-700 cursor-pointer inline-flex items-center justify-center gap-2.5 disabled:opacity-60">
                <${GoogleMark} />
                Continuar com Google
              </button>
            </div>`
          }
        </div>

        <div className="text-center text-xs text-slate-500 space-y-2">
          ${mode === 'login' && jsx`<div><button type="button" onClick=${() => changeMode('reset')} className=${LINK_CLASS}>Esqueci minha senha</button></div>`}
          <div>
            ${mode === 'login' ? 'Ainda não tem conta? ' : ''}
            <button type="button" onClick=${() => changeMode(mode === 'login' ? 'signup' : 'login')} className=${LINK_CLASS}>
              ${mode === 'login' ? 'Criar conta' : 'Voltar para o login'}
            </button>
          </div>
        </div>
      </div>
    </main>`;
  }

  AG.LoginView = LoginView;
})((window.AG = window.AG || {}));
