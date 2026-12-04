(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useState } = React;
  const { Check, CheckCircle2, Cloud, Copy, Download, LogOut, RefreshCw, Smartphone, Upload, X } =
    window.Icons;

  const CLOUD_CFG_KEY = 'ankiguia_cloud_config_v1';

  const CLOUD_AUTH_KEY = 'ankiguia_cloud_session_v1';

  const SUPABASE_SETUP_SQL = `create table if not exists public.ankiguia_sync (
  user_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.ankiguia_sync enable row level security;
create policy "Usuario acessa proprio progresso" on public.ankiguia_sync
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);`;

  function captureOAuthHashIfPresent() {
    if (typeof window === 'undefined' || !window.location.hash) return null;
    if (!window.location.hash.includes('access_token=')) return null;
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken) return null;

    const session = {
      access_token: accessToken,
      refresh_token: refreshToken || '',
      saved_at: Date.now(),
    };
    try {
      localStorage.setItem(CLOUD_AUTH_KEY, JSON.stringify(session));
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {}
    return session;
  }

  function SyncAndMobileModal({ onClose, onSynced }) {
    const [tab, setTab] = useState('google_cloud'); // 'google_cloud' | 'mobile_pwa' | 'file_sync'
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [busy, setBusy] = useState(false);
    const [copiedSql, setCopiedSql] = useState(false);

    // Cloud Config (Supabase + Google Login)
    const [supabaseUrl, setSupabaseUrl] = useState('');
    const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
    const [autoSync, setAutoSync] = useState(true);
    const [cloudUser, setCloudUser] = useState(null);
    const [sessionToken, setSessionToken] = useState('');
    useEffect(() => {
      try {
        const cfg = JSON.parse(localStorage.getItem(CLOUD_CFG_KEY) || '{}');
        if (cfg.url) setSupabaseUrl(cfg.url);
        if (cfg.anonKey) setSupabaseAnonKey(cfg.anonKey);
        if (cfg.autoSync !== undefined) setAutoSync(Boolean(cfg.autoSync));
        const auth = JSON.parse(localStorage.getItem(CLOUD_AUTH_KEY) || 'null');
        if (auth?.access_token && cfg.url && cfg.anonKey) {
          setSessionToken(auth.access_token);
          fetchGoogleProfile(cfg.url, cfg.anonKey, auth.access_token);
        }
      } catch {}
    }, []);
    async function fetchGoogleProfile(url, anonKey, token) {
      try {
        const cleanUrl = url.replace(/\/+$/, '');
        const res = await fetch(`${cleanUrl}/auth/v1/user`, {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          localStorage.removeItem(CLOUD_AUTH_KEY);
          setSessionToken('');
          setCloudUser(null);
          return;
        }
        const userJson = await res.json();
        setCloudUser(userJson);
        if (userJson?.id) {
          const auth = JSON.parse(localStorage.getItem(CLOUD_AUTH_KEY) || '{}');
          auth.user_id = userJson.id;
          localStorage.setItem(CLOUD_AUTH_KEY, JSON.stringify(auth));
        }
      } catch {}
    }
    function toggleAutoSyncSetting(checked) {
      setAutoSync(checked);
      try {
        const cfg = JSON.parse(localStorage.getItem(CLOUD_CFG_KEY) || '{}');
        cfg.autoSync = checked;
        localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cfg));
      } catch {}
    }
    function saveCloudConfig() {
      const cleanUrl = supabaseUrl.trim().replace(/\/+$/, '');
      const cleanKey = supabaseAnonKey.trim();
      localStorage.setItem(
        CLOUD_CFG_KEY,
        JSON.stringify({
          url: cleanUrl,
          anonKey: cleanKey,
          autoSync,
        }),
      );
      setStatusMsg('Configuração salva! Clique em "Entrar com Google" para conectar.');
      setErrorMsg('');
    }
    function handleGoogleSignIn() {
      setErrorMsg('');
      const cleanUrl = supabaseUrl.trim().replace(/\/+$/, '');
      const cleanKey = supabaseAnonKey.trim();
      if (!cleanUrl || !cleanKey) {
        setErrorMsg(
          'Preencha primeiro a URL e a Anon Key do seu projeto Supabase gratuito abaixo.',
        );
        return;
      }
      localStorage.setItem(
        CLOUD_CFG_KEY,
        JSON.stringify({
          url: cleanUrl,
          anonKey: cleanKey,
          autoSync,
        }),
      );
      const redirectTo = encodeURIComponent(window.location.origin + window.location.pathname);
      window.location.href = `${cleanUrl}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`;
    }
    function handleSignOut() {
      localStorage.removeItem(CLOUD_AUTH_KEY);
      setCloudUser(null);
      setSessionToken('');
      setStatusMsg('Sessão Google desconectada neste aparelho.');
    }
    async function handlePushToCloud() {
      if (!cloudUser?.id || !sessionToken) return;
      setBusy(true);
      setErrorMsg('');
      setStatusMsg('');
      try {
        const expRes = await fetch('/api/sync/export');
        const snapshot = await expRes.json();
        const cleanUrl = supabaseUrl.trim().replace(/\/+$/, '');
        const upRes = await fetch(`${cleanUrl}/rest/v1/ankiguia_sync`, {
          method: 'POST',
          headers: {
            apikey: supabaseAnonKey.trim(),
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates',
          },
          body: JSON.stringify({
            user_id: cloudUser.id,
            snapshot,
            updated_at: new Date().toISOString(),
          }),
        });
        if (!upRes.ok) {
          const txt = await upRes.text();
          throw new Error(`Erro na nuvem: verifique se criou a tabela SQL (${txt.slice(0, 90)})`);
        }
        setStatusMsg(
          `☁️ Progresso salvo na sua conta Google (${snapshot.cards?.length || 0} cartões sincronizados)!`,
        );
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setBusy(false);
      }
    }
    async function handlePullFromCloud() {
      if (!cloudUser?.id || !sessionToken) return;
      setBusy(true);
      setErrorMsg('');
      setStatusMsg('');
      try {
        const cleanUrl = supabaseUrl.trim().replace(/\/+$/, '');
        const res = await fetch(
          `${cleanUrl}/rest/v1/ankiguia_sync?user_id=eq.${cloudUser.id}&select=snapshot,updated_at`,
          {
            headers: {
              apikey: supabaseAnonKey.trim(),
              Authorization: `Bearer ${sessionToken}`,
            },
          },
        );
        if (!res.ok) throw new Error('Falha ao buscar dados da nuvem.');
        const rows = await res.json();
        if (!rows.length || !rows[0].snapshot) {
          throw new Error(
            'Nenhum backup encontrado na nuvem ainda. Envie primeiro do seu aparelho principal!',
          );
        }
        const impRes = await fetch('/api/sync/import', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            mode: 'merge',
            snapshot: rows[0].snapshot,
          }),
        });
        const impData = await impRes.json();
        if (!impRes.ok) throw new Error(impData.error || 'Erro ao mesclar dados');
        setStatusMsg(
          `🎉 Progresso sincronizado e mesclado com sucesso (${impData.syncedCards} cartões verificados)!`,
        );
        await onSynced?.();
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setBusy(false);
      }
    }
    async function handleExportJsonFile() {
      setBusy(true);
      try {
        const res = await fetch('/api/sync/export');
        const snapshot = await res.json();
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const day = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `meu-progresso-ankiguia-${day}.ankiguia.json`;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMsg(
          'Arquivo de progresso completo baixado! Envie para seu Google Drive / celular.',
        );
      } finally {
        setBusy(false);
      }
    }
    async function handleImportJsonFile(e, mode = 'merge') {
      const file = e.target.files?.[0];
      if (!file) return;
      setBusy(true);
      setErrorMsg('');
      try {
        const raw = await file.text();
        const snapshot = JSON.parse(raw);
        const res = await fetch('/api/sync/import', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            mode,
            snapshot,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Arquivo inválido');
        setStatusMsg(
          `✅ Sincronização concluída! ${data.syncedDecks} baralhos e ${data.syncedCards} cartões sincronizados.`,
        );
        await onSynced?.();
      } catch (err) {
        setErrorMsg(`Erro ao ler arquivo: ${err.message}`);
      } finally {
        setBusy(false);
        e.target.value = '';
      }
    }
    return jsx`<div
  className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
  <div
    className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl border-2 border-indigo-100 space-y-5 my-auto animate-pop">
    <div
      className="flex items-start justify-between gap-3">
      <div>
        <span
          className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold uppercase">
          Celular + Desktop 100% Sincronizados
        </span>
        <h2
          className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5">
          Usar no Celular & Salvar com Login Google
        </h2>
      </div>
      <button
        type="button"
        onClick=${onClose}
        className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer">
        <${X}
          className="w-6 h-6" />
      </button>
    </div>
    <div
      className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-2xl text-xs font-extrabold">
      <button
        type="button"
        onClick=${() => setTab('google_cloud')}
        className=${`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition ${tab === 'google_cloud' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
        <${Cloud}
          className="w-4 h-4 shrink-0" />
        <span>
          Login Google
        </span>
      </button>
      <button
        type="button"
        onClick=${() => setTab('mobile_pwa')}
        className=${`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition ${tab === 'mobile_pwa' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
        <${Smartphone}
          className="w-4 h-4 shrink-0" />
        <span>
          App no Celular
        </span>
      </button>
      <button
        type="button"
        onClick=${() => setTab('file_sync')}
        className=${`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition ${tab === 'file_sync' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
        <${RefreshCw}
          className="w-4 h-4 shrink-0" />
        <span>
          Arquivo Sync
        </span>
      </button>
    </div>
    ${
      statusMsg &&
      jsx`<div
  className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
  <${CheckCircle2}
    className="w-4 h-4 text-emerald-600 shrink-0" />
  <span>
    ${statusMsg}
  </span>
</div>`
    }
    ${
      errorMsg &&
      jsx`<div
  className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold">
  ${'⚠️ '}
  ${errorMsg}
</div>`
    }
    ${
      tab === 'google_cloud' &&
      jsx`<div
  className="space-y-4 text-xs sm:text-sm">
  ${
    cloudUser
      ? jsx`<div
  className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 space-y-4">
  <div
    className="flex items-center justify-between gap-3">
    <div>
      <div
        className="text-xs font-extrabold uppercase text-emerald-700">
        ✅ Conta Google Conectada
      </div>
      <div
        className="font-extrabold text-slate-900 text-base">
        ${cloudUser.user_metadata?.full_name || cloudUser.email}
      </div>
      <div
        className="text-xs text-slate-600">
        ${cloudUser.email}
      </div>
    </div>
    <button
      type="button"
      onClick=${handleSignOut}
      className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
      <${LogOut}
        className="w-3.5 h-3.5" />
      Sair
    </button>
  </div>
  <label
    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-emerald-200 cursor-pointer">
    <div>
      <div
        className="text-xs font-extrabold text-slate-900">
        ⚡ Auto-Sync Silencioso em Background
      </div>
      <div
        className="text-[11px] text-slate-600">
        Salva automaticamente na nuvem após cada cartão respondido e sincroniza ao abrir o app!
      </div>
    </div>
    <input
      type="checkbox"
      checked=${autoSync}
      onChange=${(e) => toggleAutoSyncSetting(e.target.checked)}
      className="w-4 h-4 accent-emerald-600" />
  </label>
  <div
    className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
    <button
      type="button"
      disabled=${busy}
      onClick=${handlePushToCloud}
      className="py-3.5 px-4 rounded-2xl btn-duo-primary font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer">
      <${Upload}
        className="w-4 h-4" />
      Enviar Progresso p/ Nuvem
    </button>
    <button
      type="button"
      disabled=${busy}
      onClick=${handlePullFromCloud}
      className="py-3.5 px-4 rounded-2xl btn-duo-green font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer">
      <${Download}
        className="w-4 h-4" />
      Baixar & Mesclar na Conta
    </button>
  </div>
</div>`
      : jsx`<div
  className="space-y-3.5">
  <p
    className="text-xs text-slate-600 leading-relaxed">
    ${'Para ter '}
    <strong>
      Login com Google gratuito e privado
    </strong>
    ${' (onde os seus baralhos, imagens e intervalos FSRS ficam salvos na sua própria nuvem entre Celular e PC), conecte um projeto gratuito do '}
    <strong>
      Supabase
    </strong>
    :
  </p>
  <div
    className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <div>
      <label
        className="block text-xs font-bold text-slate-700 mb-1">
        Supabase Project URL
      </label>
      <input
        type="url"
        value=${supabaseUrl}
        onChange=${(e) => setSupabaseUrl(e.target.value)}
        placeholder="https://xxxx.supabase.co"
        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" />
    </div>
    <div>
      <label
        className="block text-xs font-bold text-slate-700 mb-1">
        Supabase Anon Public Key
      </label>
      <input
        type="password"
        value=${supabaseAnonKey}
        onChange=${(e) => setSupabaseAnonKey(e.target.value)}
        placeholder="eyJhbGciOiJIUzI1NiIsInR5..."
        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" />
    </div>
  </div>
  <details
    className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs">
    <summary
      className="font-bold text-indigo-700 cursor-pointer">
      📖 Passo a passo de 2 minutos (SQL pronto para colar no Supabase)
    </summary>
    <div
      className="mt-2 space-y-2 text-slate-600">
      <p>
        ${'1. Crie um projeto grátis em '}
        <code>
          supabase.com
        </code>
        ${' → ative '}
        <strong>
          Authentication → Providers → Google
        </strong>
        .
      </p>
      <p>
        ${'2. Em '}
        <strong>
          SQL Editor
        </strong>
        , cole e rode o comando abaixo para criar sua tabela segura de progresso:
      </p>
      <div
        className="relative">
        <pre
          className="bg-slate-900 text-slate-100 p-3 rounded-xl text-[11px] overflow-x-auto font-mono">
          ${SUPABASE_SETUP_SQL}
        </pre>
        <button
          type="button"
          onClick=${() => {
            navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
            setCopiedSql(true);
            setTimeout(() => setCopiedSql(false), 2500);
          }}
          className="mt-1.5 px-3 py-1 rounded-lg bg-indigo-100 text-indigo-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer">
          ${
            copiedSql
              ? jsx`<${Check}
  className="w-3 h-3" />`
              : jsx`<${Copy}
  className="w-3 h-3" />`
          }
          ${copiedSql ? 'SQL Copiado!' : 'Copiar SQL'}
        </button>
      </div>
    </div>
  </details>
  <div
    className="flex flex-wrap gap-2.5 pt-1">
    <button
      type="button"
      onClick=${saveCloudConfig}
      className="px-4 py-3 rounded-2xl btn-duo-neutral font-bold text-xs cursor-pointer">
      Salvar Chaves
    </button>
    <button
      type="button"
      onClick=${handleGoogleSignIn}
      className="flex-1 py-3.5 px-5 rounded-2xl btn-duo-primary font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
      <span>
        🔐 Continuar com Login Google
      </span>
    </button>
  </div>
</div>`
  }
</div>`
    }
    ${
      tab === 'mobile_pwa' &&
      jsx`<div
  className="space-y-4 text-xs sm:text-sm">
  <div
    className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
    <div
      className="font-extrabold text-slate-900">
      📲 Usar no celular
    </div>
    <ul
      className="space-y-1.5 text-xs text-slate-700">
      <li>
        • Hospede a pasta do projeto (
        <code>
          index.html
        </code>
        ${', '}
        <code>
          css
        </code>
        ${' e '}
        <code>
          js
        </code>
        ) em um serviço de sites estáticos, como GitHub Pages ou Netlify, e abra o link no celular.
      </li>
      <li>
        ${'• Para levar o seu progresso entre aparelhos, use o Login Google ou o arquivo '}
        <code>
          .ankiguia.json
        </code>
        ${' das outras abas.'}
      </li>
    </ul>
  </div>
</div>`
    }
    ${
      tab === 'file_sync' &&
      jsx`<div
  className="space-y-4 text-xs sm:text-sm">
  <p
    className="text-xs text-slate-600 leading-relaxed">
    ${'Quer passar todo o seu progresso (baralhos, imagens, labs HTML e memória FSRS) entre PC e Celular pelo '}
    <strong>
      Google Drive, WhatsApp ou Telegram
    </strong>
    ${' sem criar conta nenhuma? Use o arquivo inteligente '}
    <code>
      .ankiguia.json
    </code>
    ${' — ele mescla automaticamente mantendo sempre a revisão mais recente de cada card!'}
  </p>
  <div
    className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <button
      type="button"
      disabled=${busy}
      onClick=${handleExportJsonFile}
      className="py-4 px-4 rounded-2xl btn-duo-primary font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer">
      <${Download}
        className="w-4 h-4" />
      Exportar Meu Progresso
    </button>
    <label
      className="py-4 px-4 rounded-2xl btn-duo-green font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer text-center">
      <${Upload}
        className="w-4 h-4" />
      Importar & Mesclar Progresso
      <input
        type="file"
        accept=".json"
        onChange=${(e) => handleImportJsonFile(e, 'merge')}
        className="hidden" />
    </label>
  </div>
</div>`
    }
  </div>
</div>`;
  }

  Object.assign(AG, { SyncAndMobileModal, captureOAuthHashIfPresent });
})((window.AG = window.AG || {}));
