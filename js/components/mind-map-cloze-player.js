(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useMemo, useState } = React;
  const { CheckCircle2, GitBranch, RotateCcw, Sparkles } = window.Icons;
  const { RichMathText, parseClozeSegments, unwrapAllClozeText } = AG;

  const BRANCH_THEMES = [
    {
      bg: 'bg-indigo-50/90',
      border: 'border-indigo-300',
      badge: 'bg-indigo-600 text-white',
      line: 'bg-indigo-300',
    },
    {
      bg: 'bg-emerald-50/90',
      border: 'border-emerald-300',
      badge: 'bg-emerald-600 text-white',
      line: 'bg-emerald-300',
    },
    {
      bg: 'bg-amber-50/90',
      border: 'border-amber-300',
      badge: 'bg-amber-600 text-white',
      line: 'bg-amber-300',
    },
    {
      bg: 'bg-rose-50/90',
      border: 'border-rose-300',
      badge: 'bg-rose-600 text-white',
      line: 'bg-rose-300',
    },
    {
      bg: 'bg-sky-50/90',
      border: 'border-sky-300',
      badge: 'bg-sky-600 text-white',
      line: 'bg-sky-300',
    },
  ];

  function shuffleDeterministic(items, seed = 1) {
    const arr = [...items];
    let s = seed || 1;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 16807) % 2147483647;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /**
   * Synthesizes a MindMap object automatically if a card was tagged as mindmap
   * without an explicit `card.mindmap` JSON structure.
   */
  function resolveCardMindMap(card) {
    if (card?.mindmap?.branches?.length) {
      return card.mindmap;
    }
    const rawLines = String(card?.back || '')
      .split(/<br\s*\/?>|\n/gi)
      .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
      .filter(Boolean);

    if (rawLines.length >= 2) {
      return {
        root: card?.title || unwrapAllClozeText(card?.front || 'Conceito Central'),
        branches: rawLines.slice(0, 5).map((line, idx) => {
          const colonIdx = line.indexOf(':');
          if (colonIdx > 0 && colonIdx < 42) {
            const rel = line.slice(0, colonIdx).trim();
            const val = line.slice(colonIdx + 1).trim();
            return {
              relation: rel,
              label: idx < 2 ? `{{c${idx + 1}::${unwrapAllClozeText(val)}}}` : val,
              subnodes: [],
            };
          }
          return {
            relation: `Eixo ${idx + 1}`,
            label: idx === 0 ? `{{c1::${unwrapAllClozeText(line)}}}` : line,
            subnodes: [],
          };
        }),
      };
    }
    return null;
  }

  function MindMapClozePlayer({
    card,
    previewMode = false,
    disabled = false,
    hintFillTrigger = 0,
    onSubmitResult,
  }) {
    const mindmap = useMemo(() => resolveCardMindMap(card), [card]);

    // Parseia todos os ramos e extrai lacunas (se nenhum ramo tiver {{c1::...}}, converte o 1º e 2º ramos em lacunas!)
    const parsedMap = useMemo(() => {
      if (!mindmap)
        return {
          root: '',
          branches: [],
          blanks: [],
        };
      const blanks = [];
      let rawBranches = mindmap.branches.map((b) => ({
        relation: b.relation || 'Conexão',
        label: b.label || '',
        subnodes: Array.isArray(b.subnodes) ? [...b.subnodes] : [],
      }));
      const anyExplicitCloze = rawBranches.some(
        (b) => /\{\{c\d+::/i.test(b.label) || b.subnodes.some((sn) => /\{\{c\d+::/i.test(sn)),
      );
      if (!anyExplicitCloze && rawBranches.length > 0) {
        rawBranches = rawBranches.map((b, idx) =>
          idx < Math.min(2, rawBranches.length)
            ? {
                ...b,
                label: `{{c${idx + 1}::${unwrapAllClozeText(b.label)}}}`,
              }
            : b,
        );
      }
      const processedBranches = rawBranches.map((b, bIdx) => {
        const labelSegs = parseClozeSegments(b.label).map((seg, sIdx) => {
          if (seg.type === 'cloze') {
            const blankId = `b-${bIdx}-lbl-${sIdx}`;
            blanks.push({
              id: blankId,
              index: blanks.length + 1,
              answer: unwrapAllClozeText(seg.answer).trim(),
              hint: seg.hint || b.relation,
            });
            return {
              ...seg,
              blankId,
              blankNumber: blanks.length,
            };
          }
          return seg;
        });
        const subSegsList = b.subnodes.map((sn, snIdx) =>
          parseClozeSegments(sn).map((seg, sIdx) => {
            if (seg.type === 'cloze') {
              const blankId = `b-${bIdx}-sub-${snIdx}-${sIdx}`;
              blanks.push({
                id: blankId,
                index: blanks.length + 1,
                answer: unwrapAllClozeText(seg.answer).trim(),
                hint: seg.hint || b.relation,
              });
              return {
                ...seg,
                blankId,
                blankNumber: blanks.length,
              };
            }
            return seg;
          }),
        );
        return {
          relation: b.relation,
          labelSegs,
          subSegsList,
        };
      });
      return {
        root: unwrapAllClozeText(mindmap.root || card?.title || 'Mapa Mental'),
        branches: processedBranches,
        blanks,
      };
    }, [mindmap, card]);
    const [answers, setAnswers] = useState({});
    const [activeBlankId, setActiveBlankId] = useState(null);
    useEffect(() => {
      if (!hintFillTrigger || disabled || previewMode || !parsedMap.blanks.length) return;
      setAnswers((prev) => {
        const nextOpen = parsedMap.blanks.find(
          (b) =>
            String(prev[b.id] || '')
              .trim()
              .toLowerCase() !==
            String(b.answer || '')
              .trim()
              .toLowerCase(),
        );
        if (!nextOpen) return prev;
        const updated = {
          ...prev,
          [nextOpen.id]: nextOpen.answer,
        };
        const afterOpen = parsedMap.blanks.find((b) => !updated[b.id]);
        if (afterOpen) setActiveBlankId(afterOpen.id);
        return updated;
      });
    }, [hintFillTrigger, disabled, previewMode, parsedMap.blanks]);
    const currentBlankId =
      activeBlankId ||
      parsedMap.blanks.find((bl) => !answers[bl.id])?.id ||
      parsedMap.blanks[0]?.id ||
      null;
    const optionBank = useMemo(() => {
      const correctAnswers = parsedMap.blanks.map((b) => b.answer);
      const distractors = (card?.distractors || [])
        .map((d) => unwrapAllClozeText(d).trim())
        .filter((d) => d && !correctAnswers.includes(d));
      const unique = Array.from(new Set([...correctAnswers, ...distractors.slice(0, 3)]));
      return shuffleDeterministic(unique, Number(card?.id || 7) + parsedMap.blanks.length);
    }, [parsedMap.blanks, card]);
    if (!mindmap || parsedMap.branches.length === 0) return null;
    function handleSelectOption(optText) {
      if (disabled || previewMode || !currentBlankId) return;
      const nextAnswers = {
        ...answers,
        [currentBlankId]: optText,
      };
      setAnswers(nextAnswers);
      const nextEmpty = parsedMap.blanks.find((b) => !nextAnswers[b.id]);
      if (nextEmpty) {
        setActiveBlankId(nextEmpty.id);
      }
    }
    function handleClearAnswers() {
      if (disabled || previewMode) return;
      setAnswers({});
      setActiveBlankId(parsedMap.blanks[0]?.id || null);
    }
    function handleVerifyMap() {
      if (disabled || previewMode || parsedMap.blanks.length === 0) return;
      let hits = 0;
      parsedMap.blanks.forEach((bl) => {
        const userVal = String(answers[bl.id] || '')
          .trim()
          .toLowerCase();
        const targetVal = String(bl.answer || '')
          .trim()
          .toLowerCase();
        if (userVal === targetVal) hits += 1;
      });
      const accuracy = hits / parsedMap.blanks.length;
      onSubmitResult?.({
        correct: hits === parsedMap.blanks.length,
        accuracy,
        details:
          hits === parsedMap.blanks.length
            ? `Mapa mental 100% conectado (${hits}/${parsedMap.blanks.length} nós)!`
            : `Você preencheu ${hits} de ${parsedMap.blanks.length} conexões corretamente.`,
      });
    }
    const allFilled =
      parsedMap.blanks.length > 0 && parsedMap.blanks.every((b) => Boolean(answers[b.id]));
    function renderSegments(segs) {
      return segs.map((seg, idx) => {
        if (seg.type !== 'cloze') {
          return jsx`<${RichMathText}
  key=${idx}
  text=${seg.value} />`;
        }
        if (previewMode) {
          return jsx`<span
  key=${idx}
  className="inline-block px-2 py-0.5 mx-0.5 rounded-lg bg-white/95 border border-indigo-300 text-indigo-900 font-extrabold shadow-xs">
  <${RichMathText}
    text=${seg.answer} />
</span>`;
        }
        const chosen = answers[seg.blankId];
        const isFocused = currentBlankId === seg.blankId && !disabled;
        const isRight =
          disabled &&
          String(chosen || '')
            .trim()
            .toLowerCase() ===
            String(seg.answer || '')
              .trim()
              .toLowerCase();
        return jsx`<button
  key=${idx}
  type="button"
  disabled=${disabled}
  onClick=${() => setActiveBlankId(seg.blankId)}
  className=${`inline-flex items-center gap-1 px-2.5 py-1 mx-0.5 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${disabled ? (isRight ? 'bg-emerald-600 text-white border-2 border-emerald-700' : 'bg-rose-600 text-white border-2 border-rose-700') : isFocused ? 'bg-indigo-600 text-white ring-3 ring-indigo-300 shadow-sm' : chosen ? 'bg-white text-indigo-950 border-2 border-indigo-400' : 'bg-white/90 text-indigo-600 border-2 border-dashed border-indigo-400 hover:bg-indigo-50'}`}>
  <span
    className="text-[10px] opacity-80">
    #
    ${seg.blankNumber}
  </span>
  <span>
    ${
      chosen
        ? jsx`<${RichMathText}
  text=${chosen} />`
        : `[ ? Completar ]`
    }
  </span>
</button>`;
      });
    }
    return jsx`<div
  className="rounded-3xl bg-white border-2 border-indigo-200 p-4 sm:p-6 shadow-sm space-y-5">
  <div
    className="flex flex-wrap items-center justify-between gap-2">
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-100 text-violet-900 text-xs font-extrabold uppercase">
      <${GitBranch}
        className="w-3.5 h-3.5" />
      ${previewMode ? 'Mapa Mental Visual Estruturado' : 'Complete o Mapa Mental (Cloze Visual)'}
    </span>
    ${
      !previewMode &&
      !disabled &&
      Object.keys(answers).length > 0 &&
      jsx`<button
  type="button"
  onClick=${handleClearAnswers}
  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
  <${RotateCcw}
    className="w-3.5 h-3.5" />
  Limpar lacunas
</button>`
    }
  </div>
  <div
    className="flex flex-col items-center">
    <div
      className="px-5 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-extrabold text-base sm:text-lg shadow-md text-center max-w-xl break-words">
      <${RichMathText}
        text=${parsedMap.root} />
    </div>
    <div
      className="w-0.5 h-5 bg-indigo-300" />
  </div>
  <div
    className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 relative">
    ${parsedMap.branches.map((branch, idx) => {
      const theme = BRANCH_THEMES[idx % BRANCH_THEMES.length];
      return jsx`<div
  key=${idx}
  className=${`rounded-2xl border-2 ${theme.border} ${theme.bg} p-3.5 space-y-2 shadow-xs`}>
  <div
    className="flex items-center gap-2">
    <span
      className=${`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wide ${theme.badge}`}>
      <${RichMathText}
        text=${branch.relation} />
    </span>
  </div>
  <div
    className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
    ${renderSegments(branch.labelSegs)}
  </div>
  ${
    branch.subSegsList.length > 0 &&
    jsx`<ul
  className="space-y-1 pl-3 border-l-2 border-slate-300/80 pt-1">
  ${branch.subSegsList.map(
    (subSegs, sIdx) => jsx`<li
  key=${sIdx}
  className="text-xs sm:text-sm font-medium text-slate-700 leading-snug">
  ${'↳ '}
  ${renderSegments(subSegs)}
</li>`,
  )}
</ul>`
  }
</div>`;
    })}
  </div>
  ${
    !previewMode &&
    !disabled &&
    jsx`<div
  className="pt-2 border-t border-slate-100 space-y-3">
  <div
    className="flex items-center justify-between text-xs font-bold text-slate-600">
    <span
      className="inline-flex items-center gap-1">
      <${Sparkles}
        className="w-3.5 h-3.5 text-indigo-600" />
      Toque em um conceito abaixo para encaixar na lacuna selecionada:
    </span>
    <span
      className="text-indigo-700">
      ${Object.keys(answers).length}
      /
      ${parsedMap.blanks.length}
      ${' preenchidas'}
    </span>
  </div>
  <div
    className="flex flex-wrap gap-2">
    ${optionBank.map((opt) => {
      const usedByCurrent = currentBlankId && answers[currentBlankId] === opt;
      const usedSomewhere = Object.values(answers).includes(opt);
      return jsx`<button
  key=${opt}
  type="button"
  onClick=${() => handleSelectOption(opt)}
  className=${`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${usedByCurrent ? 'bg-indigo-600 text-white border-2 border-indigo-700 shadow-xs' : usedSomewhere ? 'bg-indigo-50 text-indigo-800 border border-indigo-200 opacity-75' : 'btn-duo-neutral text-slate-800'}`}>
  <${RichMathText}
    text=${opt} />
</button>`;
    })}
  </div>
  <button
    type="button"
    disabled=${!allFilled}
    onClick=${handleVerifyMap}
    className=${`w-full py-3.5 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer ${allFilled ? 'btn-duo-green' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}>
    <${CheckCircle2}
      className="w-5 h-5" />
    Confirmar Mapa Mental
  </button>
</div>`
  }
</div>`;
  }

  Object.assign(AG, { MindMapClozePlayer });
})((window.AG = window.AG || {}));
