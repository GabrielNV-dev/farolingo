(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useState } = React;
  const { CheckCircle2, Code2, EyeOff, FileCode2, Info, Play, PlusCircle, Sparkles, Upload } =
    window.Icons;
  const { HtmlSandboxRunner, ImageOcclusionBuilder, scheduleBackgroundCloudPush } = AG;

  const QUICK_SNIPPETS = [
    {
      label: '+ Quiz Puro HTML (sem JS!)',
      html: `<div class="mini-quiz">
  <h3>Qual tag HTML define o conteúdo principal único da página?</h3>
  <button data-correct="false" class="opt"> &lt;div id="top"&gt; </button>
  <button data-correct="true" class="opt"> &lt;main&gt; </button>
  <button data-correct="false" class="opt"> &lt;footer&gt; </button>
</div>`,
      css: `.mini-quiz { font-family: sans-serif; padding: 18px; background: #f8fafc; border-radius: 16px; }
.opt { display: block; width: 100%; margin-top: 8px; padding: 12px; border-radius: 10px; border: 2px solid #cbd5e1; background: white; font-weight: 700; text-align: left; }
.opt:hover { background: #eff6ff; border-color: #3b82f6; }`,
      js: '',
    },
    {
      label: '+ Input Auto-Validado (Enter)',
      html: `<div class="fill-box">
  <h3>Digite a propriedade CSS que ativa o Grid Layout e aperte Enter:</h3>
  <code>display: <input data-answer="grid" placeholder="digite aqui..." />;</code>
</div>`,
      css: `.fill-box { padding: 20px; background: #0f172a; color: #f8fafc; border-radius: 16px; }
.fill-box code { font-size: 18px; color: #38bdf8; }
.fill-box input { padding: 6px 10px; border-radius: 8px; border: 2px solid #475569; background: #1e293b; color: white; font-family: monospace; font-size: 16px; }`,
      js: '',
    },
  ];

  function HtmlStudioView({ decks, templates = [], onSavedAndPractice, onRefresh }) {
    const [studioMode, setStudioMode] = useState('html_editor'); // 'html_editor' | 'image_occlusion'
    const initialTpl = templates[0] || QUICK_SNIPPETS[0];
    const [title, setTitle] = useState('Meu Exercício Interativo em HTML/CSS');
    const [deckId, setDeckId] = useState(decks[0]?.id || '');
    const [activeCodeTab, setActiveCodeTab] = useState('html');
    const [htmlCode, setHtmlCode] = useState(initialTpl.html || '');
    const [cssCode, setCssCode] = useState(initialTpl.css || '');
    const [jsCode, setJsCode] = useState(initialTpl.js || '');
    const [testAlert, setTestAlert] = useState('');
    const [saving, setSaving] = useState(false);
    async function handleFileUpload(e) {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      let newHtml = htmlCode;
      let newCss = cssCode;
      let newJs = jsCode;
      let detectedTitle = '';
      for (const file of files) {
        const text = await file.text();
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.css')) {
          newCss = text;
        } else if (lower.endsWith('.js')) {
          newJs = text;
        } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
          detectedTitle = file.name.replace(/\.html?$/i, '').replace(/[-_]/g, ' ');
          // Extrai <title>, <style> e <script> caso seja um documento HTML completo!
          const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          if (titleMatch && titleMatch[1].trim()) {
            detectedTitle = titleMatch[1].trim();
          }
          const styles = [];
          const scripts = [];
          let bodyContent = text;
          bodyContent = bodyContent.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, cssInner) => {
            styles.push(cssInner.trim());
            return '';
          });
          bodyContent = bodyContent.replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, (_, jsInner) => {
            scripts.push(jsInner.trim());
            return '';
          });
          const bodyMatch = bodyContent.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
          newHtml = bodyMatch ? bodyMatch[1].trim() : bodyContent.trim();
          if (styles.length > 0) newCss = styles.join('\n\n');
          if (scripts.length > 0) newJs = scripts.join('\n\n');
        }
      }
      if (detectedTitle) {
        setTitle(detectedTitle.charAt(0).toUpperCase() + detectedTitle.slice(1));
      }
      setHtmlCode(newHtml);
      setCssCode(newCss);
      setJsCode(newJs);
      setTestAlert(`✅ Arquivo(s) carregado(s) com sucesso! Teste a interatividade ao lado.`);
    }
    function loadTemplate(tpl) {
      setTitle(tpl.title);
      setHtmlCode(tpl.html);
      setCssCode(tpl.css);
      setJsCode(tpl.js || '');
      setTestAlert('');
    }
    async function handleSaveCard(startImmediately = false) {
      if (!htmlCode.trim()) return;
      setSaving(true);
      try {
        const res = await fetch('/api/html-cards', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            deckId: deckId || null,
            title: title || 'Revisão HTML/CSS Interativa',
            front: 'Complete a atividade interativa abaixo:',
            back: title,
            html_content: htmlCode,
            css_content: cssCode,
            js_content: jsCode,
          }),
        });
        const data = await res.json();
        scheduleBackgroundCloudPush();
        await onRefresh?.();
        setTestAlert('🎉 Cartão HTML/CSS salvo no agendamento espaçado FSRS!');
        if (startImmediately && data.deckId) {
          onSavedAndPractice?.(data.deckId);
        }
      } finally {
        setSaving(false);
      }
    }
    return jsx`<div
  className="space-y-6 animate-pop">
  <div
    className="rounded-3xl bg-gradient-to-r from-pink-600 via-rose-600 to-orange-500 text-white p-6 sm:p-8 shadow-lg">
    <div
      className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold uppercase mb-3">
      <${FileCode2}
        className="w-3.5 h-3.5" />
      Suporte Nativo a Arquivos .HTML + .CSS + .JS Interativos
    </div>
    <h1
      className="text-2xl sm:text-3xl font-extrabold">
      Estúdio Visual: HTML/CSS Interativo & Oclusão de Imagem
    </h1>
    <p
      className="text-rose-100 mt-2 text-sm sm:text-base max-w-3xl leading-relaxed">
      ${'Crie ou importe telas interativas em '}
      <code>
        .html/.css/.js
      </code>
      ${' OU suba qualquer imagem/slide/mapa e desenhe caixas com o mouse ou dedo para gerar cartões de '}
      <strong>
        Oclusão de Imagem
      </strong>
      ${' ligados ao FSRS-5!'}
    </p>
    <div
      className="flex flex-wrap gap-2.5 mt-5">
      <button
        type="button"
        onClick=${() => setStudioMode('html_editor')}
        className=${`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer transition ${studioMode === 'html_editor' ? 'bg-white text-rose-900 shadow-md' : 'bg-white/15 text-white hover:bg-white/25'}`}>
        <${FileCode2}
          className="w-4 h-4" />
        1. Editor & Importador HTML/CSS/JS
      </button>
      <button
        type="button"
        onClick=${() => setStudioMode('image_occlusion')}
        className=${`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer transition ${studioMode === 'image_occlusion' ? 'bg-white text-rose-900 shadow-md' : 'bg-white/15 text-white hover:bg-white/25'}`}>
        <${EyeOff}
          className="w-4 h-4" />
        2. 🖼️ Oclusão de Imagem (Tapar Rótulos)
      </button>
    </div>
  </div>
  ${
    studioMode === 'image_occlusion'
      ? jsx`<${ImageOcclusionBuilder}
  decks=${decks}
  onRefresh=${onRefresh}
  onSavedAndPractice=${onSavedAndPractice} />`
      : jsx`<${React.Fragment}>
  <div
    className="grid grid-cols-1 lg:grid-cols-3 gap-4">
    <label
      className="lg:col-span-1 rounded-3xl border-2 border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 p-6 flex flex-col items-center justify-center text-center cursor-pointer transition">
      <${Upload}
        className="w-9 h-9 text-indigo-600 mb-2" />
      <span
        className="font-extrabold text-sm text-indigo-950">
        Importar arquivos .html / .css / .js
      </span>
      <span
        className="text-xs text-slate-600 mt-1">
        Selecione um HTML completo ou HTML + CSS separados de uma só vez
      </span>
      <input
        type="file"
        multiple
        accept=".html,.htm,.css,.js"
        onChange=${handleFileUpload}
        className="hidden" />
    </label>
    <div
      className="lg:col-span-2 rounded-3xl bg-white border border-slate-200 p-5 flex flex-col justify-between">
      <div
        className="text-xs font-extrabold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
        <${Sparkles}
          className="w-4 h-4 text-pink-600" />
        Ou carregue um Módulo Interativo de Exemplo para inspecionar/editar:
      </div>
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${templates.map(
          (tpl) => jsx`<button
  key=${tpl.slug}
  type="button"
  onClick=${() => loadTemplate(tpl)}
  className="text-left px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:border-pink-400 hover:bg-pink-50/50 text-xs font-bold text-slate-800 transition cursor-pointer truncate">
  ${tpl.title}
</button>`,
        )}
      </div>
    </div>
  </div>
  <div
    className="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <div
      className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            className="block text-xs font-bold text-slate-600 mb-1">
            Título do Cartão Interativo
          </label>
          <input
            type="text"
            value=${title}
            onChange=${(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold" />
        </div>
        <div>
          <label
            className="block text-xs font-bold text-slate-600 mb-1">
            Salvar em qual Unidade / Baralho?
          </label>
          <select
            value=${deckId}
            onChange=${(e) => setDeckId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white">
            ${decks.map(
              (d) => jsx`<option
  key=${d.id}
  value=${d.id}>
  ${d.title}
</option>`,
            )}
            <option
              value="">
              ✨ Criar baralho exclusivo de HTML
            </option>
          </select>
        </div>
      </div>
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <div
          className="flex gap-1.5">
          ${[
            {
              id: 'html',
              label: 'index.html',
            },
            {
              id: 'css',
              label: 'style.css',
            },
            {
              id: 'js',
              label: 'script.js (opcional)',
            },
          ].map(
            (t) => jsx`<button
  key=${t.id}
  type="button"
  onClick=${() => setActiveCodeTab(t.id)}
  className=${`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${activeCodeTab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
  ${t.label}
</button>`,
          )}
        </div>
        <div
          className="flex gap-1.5">
          ${QUICK_SNIPPETS.map(
            (sn) => jsx`<button
  key=${sn.label}
  type="button"
  onClick=${() => {
    setHtmlCode(sn.html);
    setCssCode(sn.css);
    setJsCode(sn.js);
  }}
  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold cursor-pointer">
  ${sn.label}
</button>`,
          )}
        </div>
      </div>
      <textarea
        rows=${12}
        value=${activeCodeTab === 'html' ? htmlCode : activeCodeTab === 'css' ? cssCode : jsCode}
        onChange=${(e) => {
          if (activeCodeTab === 'html') setHtmlCode(e.target.value);
          else if (activeCodeTab === 'css') setCssCode(e.target.value);
          else setJsCode(e.target.value);
        }}
        spellCheck=${false}
        className="w-full p-4 rounded-2xl bg-slate-950 text-emerald-300 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500" />
      <div
        className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1">
        <div
          className="font-bold text-slate-800 flex items-center gap-1.5">
          <${Info}
            className="w-4 h-4 text-indigo-600" />
          3 Formas Fáceis de Tornar seu HTML Interativo:
        </div>
        <div>
          ${'1. '}
          <strong>
            Sem JS (Clique):
          </strong>
          ${' coloque '}
          <code>
            data-correct="true"
          </code>
          ${' no botão/elemento certo.'}
        </div>
        <div>
          ${'2. '}
          <strong>
            Sem JS (Digitação):
          </strong>
          ${' coloque '}
          <code>
            ${'<input data-answer="resposta">'}
          </code>
          .
        </div>
        <div>
          ${'3. '}
          <strong>
            Com JS Avançado:
          </strong>
          ${' chame '}
          <code>
            window.AnkiGuia.complete({ correct: true, accuracy: 1 })
          </code>
          !
        </div>
      </div>
    </div>
    <div
      className="space-y-4">
      <div
        className="flex items-center justify-between">
        <span
          className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
          <${Code2}
            className="w-4 h-4 text-pink-600" />
          Preview Interativo em Tempo Real
        </span>
      </div>
      <${HtmlSandboxRunner}
        cardId="studio-live"
        html=${htmlCode}
        css=${cssCode}
        js=${jsCode}
        previewMode=${true}
        onHint=${(msg) => setTestAlert(`💡 Dica recebida do cartão: ${msg}`)}
        onComplete=${(payload) => setTestAlert(`✅ Evento AnkiGuia.complete() disparado! Acurácia: ${Math.round((payload.accuracy ?? 1) * 100)}% — ${payload.details || 'Pronto para o FSRS!'}`)} />
      ${
        testAlert &&
        jsx`<div
  className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-900 flex items-center gap-2 animate-pop">
  <${CheckCircle2}
    className="w-5 h-5 text-emerald-600 shrink-0" />
  <span>
    ${testAlert}
  </span>
</div>`
      }
      <div
        className="flex flex-wrap gap-3 pt-1">
        <button
          type="button"
          disabled=${saving}
          onClick=${() => handleSaveCard(false)}
          className="flex-1 py-3.5 px-4 rounded-2xl btn-duo-neutral font-extrabold text-sm text-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer">
          <${PlusCircle}
            className="w-4 h-4 text-indigo-600" />
          Salvar no Baralho
        </button>
        <button
          type="button"
          disabled=${saving}
          onClick=${() => handleSaveCard(true)}
          className="flex-1 py-3.5 px-4 rounded-2xl btn-duo-green font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
          <${Play}
            className="w-4 h-4 fill-current" />
          Salvar e Revisar Agora!
        </button>
      </div>
    </div>
  </div>
<//>`
  }
</div>`;
  }

  Object.assign(AG, { HtmlStudioView });
})((window.AG = window.AG || {}));
