(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useRef, useState } = React;
  const { CheckCircle2, EyeOff, Play, PlusCircle, RotateCcw, Trash2, Upload } = window.Icons;
  const {
    DEMO_BODY_BOXES,
    DEMO_BODY_SVG,
    DEMO_BOXES,
    DEMO_CELL_SVG,
    DEMO_MAP_BOXES,
    DEMO_MAP_SVG,
    buildInteractiveOcclusionCardHtml,
    fileToCompactImageDataUri,
    scheduleBackgroundCloudPush,
  } = AG;

  function ImageOcclusionBuilder({ decks = [], onRefresh, onSavedAndPractice }) {
    const [baseTitle, setBaseTitle] = useState('Anatomia Celular (Oclusão)');
    const [deckId, setDeckId] = useState(decks[0]?.id || '');
    const [occlusionMode, setOcclusionMode] = useState('hide_all_guess_one');
    const [imageUrl, setImageUrl] = useState(DEMO_CELL_SVG);
    const [boxes, setBoxes] = useState(DEMO_BOXES);
    const [draftBox, setDraftBox] = useState(null);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    const stageRef = useRef(null);
    const dragStartRef = useRef(null);

    // Permite colar qualquer print de Mapa Histórico, Esquema Corporal ou Slide com Ctrl+V!
    useEffect(() => {
      async function onWindowPaste(e) {
        const items = Array.from(e.clipboardData?.items || []);
        const imgItem = items.find((it) => it.type && it.type.startsWith('image/'));
        if (!imgItem) return;
        const file = imgItem.getAsFile();
        if (!file) return;
        e.preventDefault();
        const uri = await fileToCompactImageDataUri(file, 1150);
        setImageUrl(uri);
        setBoxes([]);
        setBaseTitle('Diagrama Colado (Ctrl+V)');
        setNotice(
          '📋 Imagem colada com Ctrl+V! Arraste com o mouse sobre os rótulos que deseja tapar.',
        );
      }
      window.addEventListener('paste', onWindowPaste);
      return () => window.removeEventListener('paste', onWindowPaste);
    }, []);
    async function handleUploadImage(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      const uri = await fileToCompactImageDataUri(file, 1150);
      setImageUrl(uri);
      setBoxes([]);
      setBaseTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '));
      setNotice(
        'Imagem carregada! Agora arraste com o mouse ou dedo sobre os nomes que deseja esconder.',
      );
      e.target.value = '';
    }
    function getRelativePct(clientX, clientY) {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0)
        return {
          x: 0,
          y: 0,
        };
      const x = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
      const y = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100));
      return {
        x,
        y,
      };
    }
    function handlePointerDown(e) {
      if (e.target.closest('[data-del-box]')) return;
      e.preventDefault();
      stageRef.current?.setPointerCapture?.(e.pointerId);
      const pt = getRelativePct(e.clientX, e.clientY);
      dragStartRef.current = pt;
      setDraftBox({
        x: pt.x,
        y: pt.y,
        w: 0,
        h: 0,
      });
    }
    function handlePointerMove(e) {
      if (!dragStartRef.current) return;
      const pt = getRelativePct(e.clientX, e.clientY);
      const x = Math.min(dragStartRef.current.x, pt.x);
      const y = Math.min(dragStartRef.current.y, pt.y);
      const w = Math.abs(pt.x - dragStartRef.current.x);
      const h = Math.abs(pt.y - dragStartRef.current.y);
      setDraftBox({
        x,
        y,
        w,
        h,
      });
    }
    function handlePointerUp(e) {
      if (!dragStartRef.current) return;
      stageRef.current?.releasePointerCapture?.(e.pointerId);
      const finalBox = draftBox;
      dragStartRef.current = null;
      setDraftBox(null);
      if (finalBox && finalBox.w >= 2.2 && finalBox.h >= 2.2) {
        setBoxes((prev) => [
          ...prev,
          {
            id: `occ-${Date.now()}-${prev.length + 1}`,
            x: finalBox.x,
            y: finalBox.y,
            w: finalBox.w,
            h: finalBox.h,
            label: '',
          },
        ]);
      }
    }
    async function handleGenerateCards(startNow = false) {
      if (!imageUrl || boxes.length === 0) return;
      setSaving(true);
      setNotice('');
      try {
        const generatedCards = boxes.map((_, idx) =>
          buildInteractiveOcclusionCardHtml({
            imageUrl,
            boxes,
            targetIndex: idx,
            mode: occlusionMode,
            baseTitle: baseTitle.trim() || 'Oclusão Visual',
          }),
        );
        const res = await fetch('/api/occlusion-cards', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            deckId: deckId || null,
            newDeckTitle: `🖼️ ${baseTitle.trim() || 'Oclusão de Imagem'}`,
            cards: generatedCards,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao salvar oclusões');
        scheduleBackgroundCloudPush();
        await onRefresh?.();
        setNotice(
          `🎉 ${data.createdCount} cartões interativos de Oclusão de Imagem criados com sucesso!`,
        );
        if (startNow && data.deckId) {
          onSavedAndPractice?.(data.deckId);
        }
      } catch (err) {
        setNotice(`⚠️ ${err.message}`);
      } finally {
        setSaving(false);
      }
    }
    return jsx`<div
  className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pop">
  <div
    className="lg:col-span-7 bg-white rounded-3xl border-2 border-indigo-100 p-5 shadow-sm space-y-4">
    <div
      className="flex flex-wrap items-center justify-between gap-2">
      <div
        className="flex items-center gap-2">
        <span
          className="px-3 py-1 rounded-full bg-pink-100 text-pink-800 text-xs font-extrabold uppercase inline-flex items-center gap-1">
          <${EyeOff}
            className="w-3.5 h-3.5" />
          Arraste sobre a imagem para tapar os nomes
        </span>
      </div>
      <div
        className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick=${() => {
            setImageUrl(DEMO_CELL_SVG);
            setBoxes(DEMO_BOXES);
            setBaseTitle('Citologia Celular (Biologia)');
          }}
          className="px-2.5 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1">
          🧬 Célula
        </button>
        <button
          type="button"
          onClick=${() => {
            setImageUrl(DEMO_BODY_SVG);
            setBoxes(DEMO_BODY_BOXES);
            setBaseTitle('Coração e Circulação (Biologia Corporal)');
          }}
          className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1">
          🫀 Corpo Humano
        </button>
        <button
          type="button"
          onClick=${() => {
            setImageUrl(DEMO_MAP_SVG);
            setBoxes(DEMO_MAP_BOXES);
            setBaseTitle('Mapa Tratado de Tordesilhas (Humanas)');
          }}
          className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1">
          🗺️ Mapa Histórico
        </button>
        <label
          className="px-3 py-1.5 rounded-xl btn-duo-primary text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5">
          <${Upload}
            className="w-3.5 h-3.5" />
          Subir / Ctrl+V
          <input
            type="file"
            accept="image/*"
            onChange=${handleUploadImage}
            className="hidden" />
        </label>
      </div>
    </div>
    <div
      className="rounded-2xl bg-slate-900 p-3 flex items-center justify-center overflow-hidden">
      <div
        ref=${stageRef}
        onPointerDown=${handlePointerDown}
        onPointerMove=${handlePointerMove}
        onPointerUp=${handlePointerUp}
        style=${{
          touchAction: 'none',
        }}
        className="relative inline-block select-none cursor-crosshair max-w-full">
        <img
          src=${imageUrl}
          alt="Base para oclusão"
          draggable=${false}
          className="block max-w-full max-h-[420px] w-auto h-auto rounded-xl pointer-events-none" />
        ${boxes.map(
          (b, idx) => jsx`<div
  key=${b.id}
  style=${{
    left: `${b.x}%`,
    top: `${b.y}%`,
    width: `${b.w}%`,
    height: `${b.h}%`,
  }}
  className="absolute bg-amber-300/90 border-2 border-rose-600 rounded-md flex items-center justify-center shadow-md">
  <span
    className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[11px] font-black">
    #
    ${idx + 1}
  </span>
</div>`,
        )}
        ${
          draftBox &&
          jsx`<div
  style=${{
    left: `${draftBox.x}%`,
    top: `${draftBox.y}%`,
    width: `${draftBox.w}%`,
    height: `${draftBox.h}%`,
  }}
  className="absolute bg-indigo-500/45 border-2 border-dashed border-white rounded-md pointer-events-none" />`
        }
      </div>
    </div>
    <div
      className="flex items-center justify-between text-xs text-slate-500">
      <span>
        💡 Dica: Funciona com mouse no PC ou arrastando o dedo na tela do celular!
      </span>
      ${
        boxes.length > 0 &&
        jsx`<button
  type="button"
  onClick=${() => setBoxes([])}
  className="text-rose-600 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer">
  <${RotateCcw}
    className="w-3.5 h-3.5" />
  Limpar todas (
  ${boxes.length}
  )
</button>`
      }
    </div>
  </div>
  <div
    className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4">
    <div
      className="space-y-4">
      <h2
        className="text-lg font-extrabold text-slate-900">
        ${'Configurar '}
        ${boxes.length}
        ${' Cartão(ões) de Oclusão'}
      </h2>
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            className="block text-xs font-bold text-slate-700 mb-1">
            Título do Esquema
          </label>
          <input
            type="text"
            value=${baseTitle}
            onChange=${(e) => setBaseTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold" />
        </div>
        <div>
          <label
            className="block text-xs font-bold text-slate-700 mb-1">
            Salvar em
          </label>
          <select
            value=${deckId}
            onChange=${(e) => setDeckId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white">
            <option
              value="">
              ✨ Nova Unidade de Oclusão
            </option>
            ${decks.map(
              (d) => jsx`<option
  key=${d.id}
  value=${d.id}>
  ${d.title}
</option>`,
            )}
          </select>
        </div>
      </div>
      <div>
        <label
          className="block text-xs font-bold text-slate-700 mb-1">
          Modo Clássico de Oclusão (estilo Anki):
        </label>
        <select
          value=${occlusionMode}
          onChange=${(e) => setOcclusionMode(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold bg-slate-50">
          <option
            value="hide_all_guess_one">
            🔒 Esconder Todos, Cobrar 1 por Vez (Mais forte p/ memória!)
          </option>
          <option
            value="hide_one_guess_one">
            👁️ Esconder Apenas 1 por Vez (Mostra o contexto ao redor)
          </option>
        </select>
      </div>
      <div
        className="space-y-2 max-h-60 overflow-y-auto pr-1">
        <div
          className="text-xs font-bold text-slate-600">
          Rótulos escondidos (opcional — se preencher 2+, gera opções clicáveis automáticas!):
        </div>
        ${
          boxes.length === 0
            ? jsx`<div
  className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500 text-center">
  Nenhuma caixa desenhada ainda. Arraste sobre a imagem ao lado!
</div>`
            : boxes.map(
                (b, idx) => jsx`<div
  key=${b.id}
  className="flex items-center gap-2">
  <span
    className="w-8 h-8 rounded-xl bg-rose-600 text-white text-xs font-black flex items-center justify-center shrink-0">
    #
    ${idx + 1}
  </span>
  <input
    type="text"
    value=${b.label}
    onChange=${(e) => {
      const val = e.target.value;
      setBoxes((prev) =>
        prev.map((item, i) =>
          i === idx
            ? {
                ...item,
                label: val,
              }
            : item,
        ),
      );
    }}
    placeholder=${`Nome oculto na caixa #${idx + 1} (opcional)...`}
    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
  <button
    type="button"
    onClick=${() => setBoxes((prev) => prev.filter((_, i) => i !== idx))}
    className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
    title="Remover caixa">
    <${Trash2}
      className="w-4 h-4" />
  </button>
</div>`,
              )
        }
      </div>
      ${
        notice &&
        jsx`<div
  className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
  <${CheckCircle2}
    className="w-4 h-4 text-emerald-600 shrink-0" />
  <span>
    ${notice}
  </span>
</div>`
      }
    </div>
    <div
      className="flex flex-wrap gap-2.5 pt-2">
      <button
        type="button"
        disabled=${boxes.length === 0 || saving}
        onClick=${() => handleGenerateCards(false)}
        className="flex-1 py-3.5 px-4 rounded-2xl btn-duo-neutral text-slate-800 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40">
        <${PlusCircle}
          className="w-4 h-4 text-indigo-600" />
        ${'Gerar '}
        ${boxes.length}
        ${' Cartões'}
      </button>
      <button
        type="button"
        disabled=${boxes.length === 0 || saving}
        onClick=${() => handleGenerateCards(true)}
        className="flex-1 py-3.5 px-4 rounded-2xl btn-duo-green font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40">
        <${Play}
          className="w-4 h-4 fill-current" />
        Gerar e Estudar!
      </button>
    </div>
  </div>
</div>`;
  }

  Object.assign(AG, { ImageOcclusionBuilder });
})((window.AG = window.AG || {}));
