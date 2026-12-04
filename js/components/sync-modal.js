(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useState } = React;
  const { CheckCircle2, Download, RefreshCw, Smartphone, Upload, X } = window.Icons;

  /** Mantida por compatibilidade: o login OAuth antigo não existe mais. */
  function captureOAuthHashIfPresent() {
    return null;
  }

  function SyncAndMobileModal({ onClose, onSynced }) {
    const [tab, setTab] = useState('file_sync'); // 'file_sync' | 'mobile_pwa'
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [busy, setBusy] = useState(false);

    async function handleExportJsonFile() {
      setBusy(true);
      setErrorMsg('');
      try {
        const res = await fetch('/api/sync/export');
        const snapshot = await res.json();
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const day = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `meu-progresso-farolingo-${day}.farolingo.json`;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMsg('Backup baixado. Guarde o arquivo ou envie para o outro aparelho.');
      } catch (err) {
        setErrorMsg(`Não foi possível exportar: ${err.message}`);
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
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, snapshot }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Arquivo inválido');
        setStatusMsg(
          `Importação concluída: ${data.syncedDecks} baralhos e ${data.syncedCards} cartões mesclados.`,
        );
        await onSynced?.();
      } catch (err) {
        setErrorMsg(`Erro ao ler o arquivo: ${err.message}`);
      } finally {
        setBusy(false);
        e.target.value = '';
      }
    }

    const tabClass = (id) =>
      `py-2 px-3 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition ${
        tab === id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
      }`;

    return jsx`<div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
  <div className="ag-modal bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-5 my-auto animate-pop">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Dados e dispositivos</p>
        <h2 className="text-lg sm:text-xl font-semibold text-slate-900 mt-1">Backup e uso em outros aparelhos</h2>
      </div>
      <button type="button" onClick=${onClose} aria-label="Fechar" className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer">
        <${X} className="w-5 h-5" />
      </button>
    </div>

    <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
      <button type="button" onClick=${() => setTab('file_sync')} className=${tabClass('file_sync')}>
        <${RefreshCw} className="w-4 h-4 shrink-0" />
        <span>Arquivo de backup</span>
      </button>
      <button type="button" onClick=${() => setTab('mobile_pwa')} className=${tabClass('mobile_pwa')}>
        <${Smartphone} className="w-4 h-4 shrink-0" />
        <span>Uso no celular</span>
      </button>
    </div>

    ${
      statusMsg &&
      jsx`<div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2">
        <${CheckCircle2} className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>${statusMsg}</span>
      </div>`
    }
    ${
      errorMsg &&
      jsx`<div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium">${errorMsg}</div>`
    }

    ${
      tab === 'file_sync' &&
      jsx`<div className="space-y-4 text-sm">
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Leve todo o seu progresso (baralhos, imagens, módulos HTML e a memória FSRS) de um aparelho para outro
          usando um arquivo <code>.farolingo.json</code>. Seu progresso também é salvo automaticamente na sua conta: basta entrar com o mesmo login em outro aparelho. Ao importar, os dados são mesclados e a revisão mais recente
          de cada cartão é mantida.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button type="button" disabled=${busy} onClick=${handleExportJsonFile}
            className="py-3 px-4 rounded-xl btn-duo-primary font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
            <${Download} className="w-4 h-4" />
            Exportar progresso
          </button>
          <label className="py-3 px-4 rounded-xl btn-duo-neutral font-semibold text-sm text-slate-800 flex items-center justify-center gap-2 cursor-pointer text-center">
            <${Upload} className="w-4 h-4" />
            Importar e mesclar
            <input type="file" accept=".json" onChange=${(e) => handleImportJsonFile(e, 'merge')} className="hidden" />
          </label>
        </div>
      </div>`
    }

    ${
      tab === 'mobile_pwa' &&
      jsx`<div className="space-y-3 text-sm">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
          <div className="font-semibold text-slate-900">Usar no celular</div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 list-disc pl-4">
            <li>
              Publique a pasta do projeto (<code>index.html</code>, <code>css</code> e <code>js</code>) em um serviço
              de sites estáticos, como GitHub Pages ou Netlify, e abra o link no celular.
            </li>
            <li>
              O progresso é salvo na sua conta e aparece em qualquer aparelho onde você entrar com o mesmo login. O arquivo <code>.farolingo.json</code> da aba “Arquivo de backup” serve como cópia extra.
            </li>
          </ul>
        </div>
      </div>`
    }
  </div>
</div>`;
  }

  Object.assign(AG, { SyncAndMobileModal, captureOAuthHashIfPresent });
})((window.AG = window.AG || {}));
