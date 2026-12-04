(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useMemo, useState } = React;
  const {
    Brain,
    Check,
    CheckCircle2,
    Code2,
    Copy,
    FileCode2,
    FileText,
    ImagePlus,
    ListChecks,
    Network,
    Play,
    Sparkles,
    Trash2,
    Upload,
    Wand2,
  } = window.Icons;
  const {
    HtmlSandboxRunner,
    PRESET_LOCAL_EXAMPLES,
    RichMathText,
    SAMPLE_AI_JSON_RESPONSE,
    SAMPLE_MULTIDISCIPLINARY_PACK,
    buildNeuroscienceMasterPrompt,
    cleanNotionMarkdown,
    fileToCompactImageDataUri,
    formatFolderBreadcrumb,
    hasInteractiveHtmlControls,
    scheduleBackgroundCloudPush,
  } = AG;

  function AutoGeneratorView({ decks, onCreatedAndStart, onRefresh }) {
    const [workflowTab, setWorkflowTab] = useState('ai_bridge'); // 'ai_bridge' | 'local_fast'

    // Configurador enxuto do Prompt Mestre (focado em curtíssimo tamanho + 100% cobertura simples)
    const [subjectName, setSubjectName] = useState('');
    const [subjectArea, setSubjectArea] = useState('auto'); // 'auto' | 'exatas' | 'humanas' | 'biologia' | 'quimica'
    const [exhaustiveness, setExhaustiveness] = useState('total');
    const [includeMindMaps, setIncludeMindMaps] = useState(true);
    const [includeHtmlLabs, setIncludeHtmlLabs] = useState(false);
    const [includeCodeAndFormulas, setIncludeCodeAndFormulas] = useState(true);
    const [includeImagesAndDiagrams, setIncludeImagesAndDiagrams] = useState(true);
    const [userMaterialForPrompt, setUserMaterialForPrompt] = useState('');
    const [copiedPrompt, setCopiedPrompt] = useState(false);

    // Importador de retorno da IA / Lista rápida
    const [title, setTitle] = useState('');
    const [targetDeckId, setTargetDeckId] = useState('');
    const [rawText, setRawText] = useState('');
    const [previewData, setPreviewData] = useState(null);
    const [customImagesModified, setCustomImagesModified] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const masterPrompt = useMemo(
      () =>
        buildNeuroscienceMasterPrompt({
          subjectName,
          subjectArea,
          includeHtmlLabs,
          includeMindMaps,
          includeCodeAndFormulas,
          includeImagesAndDiagrams,
          exhaustiveness,
          extraMaterial: userMaterialForPrompt,
        }),
      [
        subjectName,
        subjectArea,
        includeHtmlLabs,
        includeMindMaps,
        includeCodeAndFormulas,
        includeImagesAndDiagrams,
        exhaustiveness,
        userMaterialForPrompt,
      ],
    );
    async function handleCopyMasterPrompt() {
      try {
        await navigator.clipboard.writeText(masterPrompt);
        setCopiedPrompt(true);
        setTimeout(() => setCopiedPrompt(false), 3200);
      } catch {}
    }
    async function handleAttachMaterialFiles(e) {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      const chunks = [];
      for (const f of files) {
        if (f.type.startsWith('image/')) {
          chunks.push(
            `[IMAGEM DISPONÍVEL NAS ANOTAÇÕES: "${f.name}" — crie um cartão cobrindo este esquema visual e sinalize no image_caption para anexarmos "${f.name}"]`,
          );
        } else {
          const content = await f.text();
          chunks.push(`=== ARQUIVO: ${f.name} ===\n${content}`);
        }
      }
      setUserMaterialForPrompt((prev) => [prev.trim(), ...chunks].filter(Boolean).join('\n\n'));
      e.target.value = '';
    }
    async function handleUploadAiJsonFile(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      const content = await file.text();
      setRawText(content);
      setPreviewData(null);
      setCustomImagesModified(false);
      e.target.value = '';
    }
    async function handleAttachImageToPreviewCard(cardIdx, file) {
      if (!file || !previewData?.cards) return;
      const dataUri = await fileToCompactImageDataUri(file);
      setPreviewData((prev) => {
        const nextCards = prev.cards.map((c, i) =>
          i === cardIdx
            ? {
                ...c,
                image_url: dataUri,
                image_caption: c.image_caption || file.name.replace(/\.[^.]+$/, ''),
              }
            : c,
        );
        return {
          ...prev,
          cards: nextCards,
        };
      });
      setCustomImagesModified(true);
    }
    function handleRemoveImageFromPreviewCard(cardIdx) {
      setPreviewData((prev) => {
        if (!prev?.cards) return prev;
        const nextCards = prev.cards.map((c, i) =>
          i === cardIdx
            ? {
                ...c,
                image_url: '',
                image_caption: '',
              }
            : c,
        );
        return {
          ...prev,
          cards: nextCards,
        };
      });
      setCustomImagesModified(true);
    }
    async function handlePreview() {
      if (!rawText.trim()) return;
      setLoading(true);
      setError('');
      setCustomImagesModified(false);
      try {
        const res = await fetch('/api/autogenerate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title,
            rawText,
            previewOnly: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao analisar pacote');
        setPreviewData(data);
        if (!title && data.deckMeta?.title) {
          setTitle(data.deckMeta.title);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    async function handleCreateAndStudy() {
      if (!rawText.trim() && !previewData?.cards?.length) return;
      setLoading(true);
      setError('');
      try {
        // Se o usuário anexou/editou imagens na pré-visualização, envia o pacote enriquecido!
        const payloadRawText =
          customImagesModified && previewData?.cards?.length
            ? JSON.stringify({
                format: 'ankiguia-pack-v1',
                deck: previewData.deckMeta || {
                  title: title || 'Nova Unidade',
                },
                coverage_summary: previewData.coverageSummary || [],
                cards: previewData.cards,
              })
            : rawText;
        const res = await fetch('/api/autogenerate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title,
            rawText: payloadRawText,
            deckId: targetDeckId || null,
            previewOnly: false,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao importar unidade');
        scheduleBackgroundCloudPush();
        await onRefresh?.();
        onCreatedAndStart?.(data.deckId);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    return jsx`<div
  className="space-y-6 animate-pop">
  <div
    className="rounded-3xl bg-gradient-to-r from-indigo-700 via-violet-700 to-purple-700 text-white p-6 sm:p-8 shadow-lg">
    <div
      className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold uppercase tracking-wide mb-3">
      <${Brain}
        className="w-3.5 h-3.5" />
      Prompt Oficial do App · 100% Cobertura + Mapas Mentais + Imagens + Código
    </div>
    <h1
      className="text-2xl sm:text-3xl font-extrabold">
      Ponte com sua IA Favorita (Prompt Mestre de Neurociência)
    </h1>
    <p
      className="text-indigo-100 mt-2 text-sm sm:text-base max-w-3xl leading-relaxed">
      ${'Sempre que terminar de estudar um conteúdo, copie o '}
      <strong>
        Prompt Mestre
      </strong>
      ${' abaixo e cole junto com suas anotações no ChatGPT, Claude, Gemini ou DeepSeek. Ele analisa conceito por conceito se é melhor criar '}
      <strong>
        opções estilo Duolingo, Mapas Mentais interativos, Código/Fórmulas, Diagramas/Imagens ou HTML/CSS
      </strong>
      ${' — garantindo '}
      <strong>
        100% de cobertura
      </strong>
      ${' das suas anotações!'}
    </p>
    <div
      className="flex flex-wrap gap-2.5 mt-5">
      <button
        type="button"
        onClick=${() => setWorkflowTab('ai_bridge')}
        className=${`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition cursor-pointer flex items-center gap-2 ${workflowTab === 'ai_bridge' ? 'bg-white text-indigo-900 shadow-md' : 'bg-white/15 text-white hover:bg-white/25'}`}>
        <${Brain}
          className="w-4 h-4" />
        1. Ponte com IA Online (Prompt de Neurociência · Recomendado)
      </button>
      <button
        type="button"
        onClick=${() => setWorkflowTab('local_fast')}
        className=${`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition cursor-pointer flex items-center gap-2 ${workflowTab === 'local_fast' ? 'bg-white text-indigo-900 shadow-md' : 'bg-white/15 text-white hover:bg-white/25'}`}>
        <${Wand2}
          className="w-4 h-4" />
        2. Importar Lista Rápida (Texto Puro · Sem IA)
      </button>
    </div>
  </div>
  ${
    workflowTab === 'ai_bridge' &&
    jsx`<div
  className="grid grid-cols-1 lg:grid-cols-2 gap-6">
  <div
    className="bg-white rounded-3xl border-2 border-indigo-100 p-6 shadow-sm space-y-4">
    <div
      className="flex flex-wrap items-center justify-between gap-2">
      <span
        className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold uppercase">
        Passo 1 · Preparar Prompt para a IA
      </span>
      <label
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
        <${Upload}
          className="w-3.5 h-3.5" />
        Anexar .html / .txt / .md / img
        <input
          type="file"
          multiple
          accept=".html,.htm,.txt,.md,.csv,.py,.js,.sql,image/*"
          onChange=${handleAttachMaterialFiles}
          className="hidden" />
      </label>
    </div>
    <h2
      className="text-lg font-extrabold text-slate-900">
      Monte seu Prompt Mestre Baseado em Neurociência
    </h2>
    <p
      className="text-xs text-slate-600 leading-relaxed">
      ${'Calibrado com a arquitetura exata do AnkiGuia: instrui a IA a decidir por conceito entre '}
      <strong>
        Quiz Duolingo, Lacunas, Ordenar Blocos, Esquemas de Mapa Mental, Código/Fórmulas e Diagramas/Imagens
      </strong>
      ${' sem omitir uma única linha das suas anotações!'}
    </p>
    <div
      className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label
          className="block text-xs font-bold text-slate-700 mb-1">
          Área do Conhecimento
        </label>
        <select
          value=${subjectArea}
          onChange=${(e) => {
            const val = e.target.value;
            setSubjectArea(val);
            if (val === 'humanas' || val === 'biologia') {
              setIncludeMindMaps(true);
              setIncludeImagesAndDiagrams(true);
            } else if (val === 'quimica') {
              setIncludeImagesAndDiagrams(true);
              setIncludeCodeAndFormulas(true);
            }
          }}
          className="w-full px-3 py-2 rounded-xl border border-indigo-300 text-xs sm:text-sm font-bold bg-indigo-50/50 text-indigo-950">
          <option
            value="auto">
            🌍 Auto (Multidisciplinar)
          </option>
          <option
            value="exatas">
            📐 Exatas (Contas + Variantes)
          </option>
          <option
            value="humanas">
            🏛️ Humanas (Mapas + Lacunas)
          </option>
          <option
            value="biologia">
            🫀 Biologia (Esquema Corporal)
          </option>
          <option
            value="quimica">
            🧪 Química (Cadeias 3D Espaciais)
          </option>
        </select>
      </div>
      <div>
        <label
          className="block text-xs font-bold text-slate-700 mb-1">
          Matéria / Assunto (opcional)
        </label>
        <input
          type="text"
          value=${subjectName}
          onChange=${(e) => setSubjectName(e.target.value)}
          placeholder="Ex: História Geral, Química Orgânica..."
          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium" />
      </div>
      <div>
        <label
          className="block text-xs font-bold text-slate-700 mb-1">
          Garantia de Cobertura
        </label>
        <select
          value=${exhaustiveness}
          onChange=${(e) => setExhaustiveness(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white">
          <option
            value="total">
            🔥 100% Absoluta (Zero Omissão)
          </option>
          <option
            value="essencial">
            ⚡ Foco nos Pilares (80/20)
          </option>
        </select>
      </div>
    </div>
    <div
      className="rounded-2xl bg-pink-50/70 border border-pink-200 p-3.5 space-y-2.5">
      <div
        className="text-xs font-extrabold text-pink-950">
        🧩 Formatos Inteligentes que a IA decidirá por conteúdo (além das opções Duolingo):
      </div>
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <label
          className="flex items-center gap-2 bg-white/90 px-3 py-2 rounded-xl border border-pink-200/80 cursor-pointer font-bold text-slate-800">
          <input
            type="checkbox"
            checked=${includeMindMaps}
            onChange=${(e) => setIncludeMindMaps(e.target.checked)}
            className="w-4 h-4 accent-indigo-600" />
          <span>
            🗺️ Esquemas de Mapa Mental
          </span>
        </label>
        <label
          className="flex items-center gap-2 bg-white/90 px-3 py-2 rounded-xl border border-pink-200/80 cursor-pointer font-bold text-slate-800">
          <input
            type="checkbox"
            checked=${includeHtmlLabs}
            onChange=${(e) => setIncludeHtmlLabs(e.target.checked)}
            className="w-4 h-4 accent-pink-600" />
          <span>
            🧩 HTML/CSS & Tabelas Ativas
          </span>
        </label>
        <label
          className="flex items-center gap-2 bg-white/90 px-3 py-2 rounded-xl border border-pink-200/80 cursor-pointer font-bold text-slate-800">
          <input
            type="checkbox"
            checked=${includeCodeAndFormulas}
            onChange=${(e) => setIncludeCodeAndFormulas(e.target.checked)}
            className="w-4 h-4 accent-sky-600" />
          <span>
            💻 Código & Fórmulas
          </span>
        </label>
        <label
          className="flex items-center gap-2 bg-white/90 px-3 py-2 rounded-xl border border-pink-200/80 cursor-pointer font-bold text-slate-800">
          <input
            type="checkbox"
            checked=${includeImagesAndDiagrams}
            onChange=${(e) => setIncludeImagesAndDiagrams(e.target.checked)}
            className="w-4 h-4 accent-emerald-600" />
          <span>
            🖼️ Imagens & Diagramas SVG
          </span>
        </label>
      </div>
    </div>
    <div>
      <div
        className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <label
          className="block text-xs font-bold text-slate-700">
          Opcional: Cole suas anotações, página do Notion ou códigos
        </label>
        ${
          userMaterialForPrompt.trim().length > 0 &&
          jsx`<button
  type="button"
  onClick=${() => setUserMaterialForPrompt((prev) => cleanNotionMarkdown(prev))}
  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold cursor-pointer"
  title="Limpa propriedades, links e callouts de páginas exportadas/copiadas do Notion!">
  📓 Limpar formatação Notion
</button>`
        }
      </div>
      <textarea
        rows=${4}
        value=${userMaterialForPrompt}
        onChange=${(e) => setUserMaterialForPrompt(e.target.value)}
        placeholder="Cole aqui seu resumo do Notion, PDF ou aula (o botão abaixo já copia o Prompt Mestre + suas anotações prontos para enviar!)"
        className="w-full p-3 rounded-2xl border border-slate-300 text-xs font-mono" />
    </div>
    <details
      className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs">
      <summary
        className="font-bold text-slate-700 cursor-pointer">
        👁️ Espiar texto completo do Prompt Mestre gerado (
        ${masterPrompt.length}
        ${' caracteres)'}
      </summary>
      <pre
        className="mt-2 whitespace-pre-wrap text-[11px] text-slate-600 max-h-48 overflow-y-auto font-mono">
        ${masterPrompt}
      </pre>
    </details>
    <button
      type="button"
      onClick=${handleCopyMasterPrompt}
      className="w-full py-4 rounded-2xl btn-duo-primary font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer">
      ${
        copiedPrompt
          ? jsx`<${React.Fragment}>
  <${Check}
    className="w-5 h-5" />
  Prompt Copiado! Cole na sua IA junto com suas anotações!
<//>`
          : jsx`<${React.Fragment}>
  <${Copy}
    className="w-5 h-5" />
  Copiar Prompt Mestre de Neurociência
<//>`
      }
    </button>
  </div>
  <div
    className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-sm space-y-4 flex flex-col justify-between">
    <div
      className="space-y-4">
      <div
        className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold uppercase">
          Passo 2 · Receber Pacote da IA
        </span>
        <div
          className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick=${() => {
              setRawText(SAMPLE_MULTIDISCIPLINARY_PACK);
              setPreviewData(null);
              setCustomImagesModified(false);
              setError('');
            }}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer shadow-xs">
            🌍 Demo: Humanas + Bio + Quím 3D + Exatas
          </button>
          <button
            type="button"
            onClick=${() => {
              setRawText(SAMPLE_AI_JSON_RESPONSE);
              setPreviewData(null);
              setCustomImagesModified(false);
              setError('');
            }}
            className="px-2.5 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-extrabold cursor-pointer">
            🧠 Demo Neuro
          </button>
          <label
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1">
            <${Upload}
              className="w-3.5 h-3.5" />
            .json
            <input
              type="file"
              accept=".json,.txt"
              onChange=${handleUploadAiJsonFile}
              className="hidden" />
          </label>
        </div>
      </div>
      <h2
        className="text-lg font-extrabold text-slate-900">
        Cole a resposta da IA aqui para o AnkiGuia montar tudo!
      </h2>
      <p
        className="text-xs text-slate-600 leading-relaxed">
        ${'Cole exatamente como a IA respondeu (mesmo com '}
        <code>
          \`\`\`json
        </code>
        ${'). Clique em '}
        <strong>
          Inspecionar Pacote
        </strong>
        ${' se quiser conferir o checklist 100% ou anexar fotos/prints das suas anotações diretamente em qualquer card!'}
      </p>
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            className="block text-xs font-bold text-slate-700 mb-1">
            ${'Pasta / Subpasta / Título (opcional, aceita '}
            <code>
              ::
            </code>
            )
          </label>
          <input
            type="text"
            value=${title}
            onChange=${(e) => setTitle(e.target.value)}
            placeholder="Ex: Exatas::Física::Cinemática"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium" />
        </div>
        <div>
          <label
            className="block text-xs font-bold text-slate-700 mb-1">
            Onde salvar?
          </label>
          <select
            value=${targetDeckId}
            onChange=${(e) => setTargetDeckId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white">
            <option
              value="">
              ✨ Criar Nova Unidade / Pasta
            </option>
            ${decks.map(
              (d) => jsx`<option
  key=${d.id}
  value=${d.id}>
  ${'Adicionar em: '}
  ${formatFolderBreadcrumb(d.title)}
</option>`,
            )}
          </select>
        </div>
      </div>
      <textarea
        rows=${8}
        value=${rawText}
        onChange=${(e) => {
          setRawText(e.target.value);
          setCustomImagesModified(false);
        }}
        placeholder=${'Cole aqui o bloco JSON ("ankiguia-pack-v1") devolvido pelo ChatGPT, Claude, Gemini ou DeepSeek...'}
        className="w-full p-3.5 rounded-2xl border border-slate-300 focus:border-emerald-500 focus:outline-none text-xs font-mono leading-relaxed bg-slate-50" />
      ${
        error &&
        jsx`<div
  className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
  ${error}
</div>`
      }
    </div>
    <div
      className="flex flex-wrap gap-2.5 pt-2">
      <button
        type="button"
        disabled=${!rawText.trim() || loading}
        onClick=${handlePreview}
        className="flex-1 py-3.5 px-4 rounded-2xl btn-duo-neutral text-slate-800 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40">
        <${Sparkles}
          className="w-4 h-4 text-indigo-600" />
        Inspecionar Pacote & Imagens
      </button>
      <button
        type="button"
        disabled=${(!rawText.trim() && !previewData?.cards?.length) || loading}
        onClick=${handleCreateAndStudy}
        className="flex-1 py-3.5 px-4 rounded-2xl btn-duo-green font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40">
        <${Play}
          className="w-4 h-4 fill-current" />
        Importar e Estudar!
      </button>
    </div>
  </div>
</div>`
  }
  ${
    workflowTab === 'local_fast' &&
    jsx`<div
  className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
  <div
    className="flex flex-wrap items-center justify-between gap-2">
    <span
      className="text-xs font-extrabold uppercase text-slate-500 flex items-center gap-1.5">
      <${FileText}
        className="w-4 h-4 text-indigo-600" />
      Importador Direto de Pares "Termo: Definição" (Sem usar IA):
    </span>
    <div
      className="flex flex-wrap gap-2">
      ${PRESET_LOCAL_EXAMPLES.map(
        (p) => jsx`<button
  key=${p.label}
  type="button"
  onClick=${() => {
    setTitle(p.title);
    setRawText(p.text);
    setPreviewData(null);
  }}
  className="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs cursor-pointer">
  ${p.label}
</button>`,
      )}
    </div>
  </div>
  <div
    className="grid grid-cols-1 sm:grid-cols-3 gap-3">
    <div
      className="sm:col-span-2">
      <label
        className="block text-xs font-bold text-slate-700 mb-1">
        Nome da Unidade
      </label>
      <input
        type="text"
        value=${title}
        onChange=${(e) => setTitle(e.target.value)}
        placeholder="Ex: Vocabulário Técnico, Fórmulas..."
        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium" />
    </div>
    <div>
      <label
        className="block text-xs font-bold text-slate-700 mb-1">
        Destino
      </label>
      <select
        value=${targetDeckId}
        onChange=${(e) => setTargetDeckId(e.target.value)}
        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white">
        <option
          value="">
          ✨ Nova Unidade na Trilha
        </option>
        ${decks.map(
          (d) => jsx`<option
  key=${d.id}
  value=${d.id}>
  ${'Adicionar em: '}
  ${d.title}
</option>`,
        )}
      </select>
    </div>
  </div>
  <textarea
    rows=${7}
    value=${rawText}
    onChange=${(e) => setRawText(e.target.value)}
    placeholder=${`Termo: Definição\nPergunta? Resposta\nOu frase com {{c1::lacuna}}`}
    className="w-full p-4 rounded-2xl border border-slate-300 text-sm font-mono" />
  <div
    className="flex justify-end gap-3">
    <button
      type="button"
      disabled=${!rawText.trim() || loading}
      onClick=${handlePreview}
      className="px-5 py-3 rounded-2xl btn-duo-neutral font-bold text-sm cursor-pointer disabled:opacity-40">
      Pré-visualizar
    </button>
    <button
      type="button"
      disabled=${!rawText.trim() || loading}
      onClick=${handleCreateAndStudy}
      className="px-6 py-3 rounded-2xl btn-duo-green font-extrabold text-sm cursor-pointer disabled:opacity-40">
      Importar e Estudar Agora!
    </button>
  </div>
</div>`
  }
  ${
    previewData &&
    previewData.cards?.length > 0 &&
    jsx`<div
  className="bg-white rounded-3xl border-2 border-indigo-200 p-6 shadow-sm space-y-5 animate-pop">
  <div
    className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <span
        className="text-xs font-extrabold uppercase text-indigo-600">
        ${previewData.isAiPack ? '🧠 Pacote Multimodal `ankiguia-pack-v1` Validado!' : '⚡ Lista Rápida Reconhecida'}
      </span>
      <h3
        className="text-xl font-extrabold text-slate-900 mt-0.5 flex items-center gap-2">
        <${CheckCircle2}
          className="w-5 h-5 text-emerald-600" />
        ${previewData.cards.length}
        ${' Cartões Prontos (Você pode anexar imagens em qualquer card abaixo!)'}
      </h3>
    </div>
    <button
      type="button"
      disabled=${loading}
      onClick=${handleCreateAndStudy}
      className="px-5 py-3 rounded-2xl btn-duo-green font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer">
      <${Play}
        className="w-4 h-4 fill-current" />
      Confirmar e Estudar (
      ${previewData.cards.length}
      ${' cards)'}
    </button>
  </div>
  ${
    previewData.coverageSummary?.length > 0 &&
    jsx`<div
  className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
  <div
    className="text-xs font-extrabold uppercase text-emerald-800 flex items-center gap-1.5">
    <${ListChecks}
      className="w-4 h-4" />
    Auditoria de Cobertura 100% das Anotações (
    ${previewData.coverageSummary.length}
    ${' tópicos verificados):'}
  </div>
  <ul
    className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-semibold text-emerald-950">
    ${previewData.coverageSummary.map(
      (item, i) => jsx`<li
  key=${i}
  className="flex items-start gap-1.5">
  <span
    className="text-emerald-600 font-black">
    ✓
  </span>
  <${RichMathText}
    text=${item} />
</li>`,
    )}
  </ul>
</div>`
  }
  <div
    className="grid grid-cols-1 md:grid-cols-2 gap-4">
    ${previewData.cards.map((c, idx) => {
      const isMindMap = c.visual_format === 'mindmap' || (c.tags || []).includes('mapa-mental');
      const isCode =
        c.visual_format === 'code_or_formula' || (c.tags || []).includes('codigo-formula');
      return jsx`<div
  key=${idx}
  className="rounded-2xl border border-slate-200 p-4 bg-slate-50/70 space-y-2.5 flex flex-col justify-between">
  <div
    className="space-y-2">
    <div
      className="flex flex-wrap items-center justify-between gap-2">
      <span
        className="text-xs font-extrabold uppercase text-indigo-600">
        #
        ${idx + 1}
        ${' · '}
        <${RichMathText}
          text=${c.title} />
      </span>
      ${
        isMindMap
          ? jsx`<span
  className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold inline-flex items-center gap-1">
  <${Network}
    className="w-3 h-3" />
  Mapa Mental
</span>`
          : isCode
            ? jsx`<span
  className="text-[11px] px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 font-extrabold inline-flex items-center gap-1">
  <${Code2}
    className="w-3 h-3" />
  Código / Fórmula
</span>`
            : c.card_type === 'html_interactive'
              ? jsx`<span
  className="text-[11px] px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-800 font-extrabold inline-flex items-center gap-1">
  <${FileCode2}
    className="w-3 h-3" />
  Lab HTML/CSS
</span>`
              : jsx`<span
  className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
  Opções Duolingo
</span>`
      }
    </div>
    ${
      c.image_url &&
      jsx`<div
  className="relative rounded-xl bg-white border border-slate-200 p-2 text-center">
  <img
    src=${c.image_url}
    alt=${c.title}
    className="max-h-36 mx-auto rounded-lg object-contain" />
  <button
    type="button"
    onClick=${() => handleRemoveImageFromPreviewCard(idx)}
    title="Remover imagem deste cartão"
    className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/90 hover:bg-rose-50 text-rose-600 border border-slate-200 cursor-pointer">
    <${Trash2}
      className="w-3.5 h-3.5" />
  </button>
  ${
    c.image_caption &&
    jsx`<div
  className="text-[11px] text-slate-500 mt-1">
  <${RichMathText}
    text=${c.image_caption} />
</div>`
  }
</div>`
    }
    <div
      className="font-bold text-slate-900 text-sm">
      <${RichMathText}
        text=${c.front} />
    </div>
    ${
      c.card_type === 'html_interactive' || hasInteractiveHtmlControls(c.back)
        ? jsx`<${HtmlSandboxRunner}
  cardId=${`prev-${idx}`}
  html=${c.html_content || c.back}
  css=${c.css_content || ''}
  js=${c.js_content || ''}
  fallbackTitle=${c.title}
  fallbackFront=${c.front}
  fallbackBack=${c.back}
  fallbackDistractors=${c.distractors}
  fallbackExplanation=${c.explanation}
  compact
  previewMode />`
        : jsx`<div
  className="text-emerald-700 font-semibold text-sm">
  ${'✓ '}
  <${RichMathText}
    text=${c.back} />
</div>`
    }
    ${
      c.mnemonic &&
      jsx`<div
  className="text-xs text-amber-800">
  ${'🧠 '}
  <${RichMathText}
    text=${c.mnemonic} />
</div>`
    }
  </div>
  <div
    className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
    <div
      className="flex flex-wrap gap-1">
      ${(c.tags || []).map(
        (t) => jsx`<span
  key=${t}
  className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-[10px] font-bold">
  #
  ${t}
</span>`,
      )}
    </div>
    <label
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-slate-300 text-[11px] font-bold text-indigo-700 cursor-pointer">
      <${ImagePlus}
        className="w-3.5 h-3.5" />
      ${c.image_url ? 'Trocar Imagem' : '+ Imagem'}
      <input
        type="file"
        accept="image/*"
        onChange=${(e) => {
          const f = e.target.files?.[0];
          if (f) handleAttachImageToPreviewCard(idx, f);
          e.target.value = '';
        }}
        className="hidden" />
    </label>
  </div>
</div>`;
    })}
  </div>
</div>`
  }
</div>`;
  }

  Object.assign(AG, { AutoGeneratorView });
})((window.AG = window.AG || {}));
