(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useMemo, useState } = React;
  const {
    Brain,
    CheckCircle2,
    FileCode2,
    Filter,
    Gamepad2,
    GitBranch,
    Keyboard,
    Layers,
    Puzzle,
    RotateCcw,
    Shuffle,
    Sparkles,
    Stethoscope,
    Tag,
  } = window.Icons;

  function ArenaView({ decks = [], arenaMeta = {}, onStartArenaSession }) {
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedDeckIds, setSelectedDeckIds] = useState([]);
    const [selectedTags, setSelectedTags] = useState([]);
    const [orderMode, setOrderMode] = useState('random'); // 'random' | 'fsrs' | 'new_only'
    const [roundLimit, setRoundLimit] = useState(8);
    const categories = arenaMeta?.categories || [];
    const allTags = arenaMeta?.tags || [];
    const cardSummaries = arenaMeta?.cardSummaries || [];
    const filteredDecks = useMemo(() => {
      if (!selectedCategory) return decks;
      return decks.filter(
        (d) => (d.category || 'Geral').toLowerCase() === selectedCategory.toLowerCase(),
      );
    }, [decks, selectedCategory]);
    const matchingStats = useMemo(() => {
      let list = [...cardSummaries];
      if (selectedCategory) {
        list = list.filter(
          (c) => (c.category || 'Geral').toLowerCase() === selectedCategory.toLowerCase(),
        );
      }
      if (selectedDeckIds.length > 0) {
        const setIds = new Set(selectedDeckIds);
        list = list.filter((c) => setIds.has(c.deck_id));
      }
      if (selectedTags.length > 0) {
        list = list.filter((c) =>
          (c.tags || []).some((t) => selectedTags.includes(String(t).toLowerCase())),
        );
      }
      return {
        total: list.length,
        htmlCount: list.filter((c) => c.card_type === 'html_interactive').length,
      };
    }, [cardSummaries, selectedCategory, selectedDeckIds, selectedTags]);
    function toggleDeck(id) {
      setSelectedDeckIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
      );
    }
    function toggleTag(tag) {
      const clean = tag.toLowerCase();
      setSelectedTags((prev) =>
        prev.includes(clean) ? prev.filter((t) => t !== clean) : [...prev, clean],
      );
    }
    function clearFilters() {
      setSelectedCategory('');
      setSelectedDeckIds([]);
      setSelectedTags([]);
    }
    const hasFilters =
      Boolean(selectedCategory) || selectedDeckIds.length > 0 || selectedTags.length > 0;
    function launchMode(mode) {
      if (mode === 'weak_clinic') {
        onStartArenaSession?.({
          mode: 'guided',
          weakOnly: true,
          category: selectedCategory,
          deckIds: selectedDeckIds,
          tags: selectedTags,
          limit: roundLimit,
        });
        return;
      }
      onStartArenaSession?.({
        mode,
        category: selectedCategory,
        deckIds: selectedDeckIds,
        tags: selectedTags,
        order: orderMode,
        limit: roundLimit,
      });
    }
    const arenaModes = [
      {
        mode: 'guided',
        title: '🧭 Mix Guiado (Progressão Científica)',
        desc: 'Usa Quiz/Blocos/Lacunas no início e promove para Recordação Ativa (Frente→Verso e Escrita) na maturidade!',
        icon: Sparkles,
        accent: 'text-indigo-700 bg-indigo-100',
        disabled: matchingStats.total === 0,
      },
      {
        mode: 'flashcard',
        title: '🃏 Flashcard Ativo (Frente → Verso)',
        desc: 'Recordação livre pura: formule a resposta mentalmente antes de virar e avalie nos 4 botões FSRS!',
        icon: Brain,
        accent: 'text-emerald-700 bg-emerald-100',
        disabled: matchingStats.total === 0,
      },
      {
        mode: 'word_bank',
        title: '🧱 Ordenar Blocos (Word Bank)',
        desc: 'Monte frases, fórmulas e conceitos tocando nos blocos na sequência exata.',
        icon: Layers,
        accent: 'text-indigo-600 bg-indigo-50',
        disabled: matchingStats.total === 0,
      },
      {
        mode: 'match_pairs',
        title: '⚡ Combinar Pares Rápidos',
        desc: 'Conecte conceitos da coluna esquerda com definições da direita para ganhar bônus!',
        icon: Puzzle,
        accent: 'text-amber-600 bg-amber-50',
        disabled: matchingStats.total < 2,
      },
      {
        mode: 'mindmap_cloze',
        title: '🕸️ Mapa Mental com Lacunas (Humanas & Bio)',
        desc: 'Complete os nós ausentes de causa, consequência, pensador ou função fisiológica no mapa visual!',
        icon: GitBranch,
        accent: 'text-violet-700 bg-violet-100',
        disabled: matchingStats.total === 0,
      },
      {
        mode: 'weak_clinic',
        title: '🩺 Clínica de Pontos Fracos (Caderno de Erros)',
        desc: 'Filtra automaticamente apenas cartões que você errou, demorou muito ou teve lapsos no FSRS!',
        icon: Stethoscope,
        accent: 'text-rose-700 bg-rose-100',
        disabled: matchingStats.total === 0,
      },
      {
        mode: 'cloze',
        title: '✨ Completar Lacunas (Cloze)',
        desc: 'Preencha a palavra-chave oculta dentro do contexto com sugestões rápidas.',
        icon: CheckCircle2,
        accent: 'text-emerald-600 bg-emerald-50',
        disabled: matchingStats.total === 0,
      },
      {
        mode: 'html_only',
        title: '🧩 Somente Módulos HTML/CSS',
        desc: `Pratique exclusivamente nos cartões visuais e simuladores (${matchingStats.htmlCount} no filtro)!`,
        icon: FileCode2,
        accent: 'text-pink-600 bg-pink-50',
        disabled: matchingStats.htmlCount === 0,
      },
      {
        mode: 'quiz',
        title: '🎯 Quiz Dinâmico (Teclas 1-4)',
        desc: 'Treino ágil de múltipla escolha com alternativas e pegadinhas inteligentes.',
        icon: Gamepad2,
        accent: 'text-violet-600 bg-violet-50',
        disabled: matchingStats.total === 0,
      },
      {
        mode: 'typing',
        title: '⌨️ Desafio de Escrita Assistida',
        desc: 'Digite a resposta do zero com corretor tolerante a pequenos detalhes.',
        icon: Keyboard,
        accent: 'text-sky-600 bg-sky-50',
        disabled: matchingStats.total === 0,
      },
    ];
    return jsx`<div
  className="space-y-6 animate-pop">
  <div
    className="rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 text-white p-6 sm:p-8 shadow-lg">
    <h1
      className="text-2xl sm:text-3xl font-extrabold">
      🎮 Arena Interativa com Filtro de Matérias & Sorteio Inteligente
    </h1>
    <p
      className="text-emerald-100 mt-2 text-sm sm:text-base max-w-3xl leading-relaxed">
      ${'Escolha se quer '}
      <strong>
        sortear cartões aleatoriamente
      </strong>
      ${' ou seguir a '}
      <strong>
        prioridade neurocientífica FSRS
      </strong>
      ${', filtre exatamente as matérias, baralhos ou '}
      <code>
        #tags
      </code>
      ${' desejadas e inicie sua rodada!'}
    </p>
  </div>
  <div
    className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
    <div
      className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
      <div
        className="flex items-center gap-2">
        <${Filter}
          className="w-5 h-5 text-emerald-600" />
        <span
          className="font-extrabold text-slate-900 text-base">
          Configurar Filtros e Ordem da Arena
        </span>
      </div>
      <div
        className="flex items-center gap-2.5">
        <span
          className="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
          ${'🎯 '}
          ${matchingStats.total}
          ${' cartões encontrados ('}
          ${matchingStats.htmlCount}
          ${' HTML)'}
        </span>
        ${
          hasFilters &&
          jsx`<button
  type="button"
  onClick=${clearFilters}
  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
  <${RotateCcw}
    className="w-3.5 h-3.5" />
  Limpar filtros
</button>`
        }
      </div>
    </div>
    <div
      className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div
        className="lg:col-span-2 space-y-2">
        <label
          className="block text-xs font-extrabold uppercase text-slate-500">
          1. Como sortear os cartões?
        </label>
        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          ${[
            {
              id: 'random',
              label: '🎲 Aleatório (Shuffle)',
              sub: 'Embaralha tudo a cada rodada',
              icon: Shuffle,
            },
            {
              id: 'fsrs',
              label: '🧠 Prioridade FSRS',
              sub: 'Vencidos e menor memória 1º',
              icon: Brain,
            },
            {
              id: 'new_only',
              label: '🌱 Foco em Novos',
              sub: 'Prioriza itens menos vistos',
              icon: Sparkles,
            },
          ].map((opt) => {
            const active = orderMode === opt.id;
            return jsx`<button
  key=${opt.id}
  type="button"
  onClick=${() => setOrderMode(opt.id)}
  className=${`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${active ? 'border-emerald-500 bg-emerald-50 text-emerald-950' : 'border-slate-200 hover:border-slate-300 text-slate-700'}`}>
  <div
    className="font-extrabold text-xs sm:text-sm">
    ${opt.label}
  </div>
  <div
    className="text-[11px] opacity-75 mt-0.5">
    ${opt.sub}
  </div>
</button>`;
          })}
        </div>
      </div>
      <div
        className="space-y-2">
        <label
          className="block text-xs font-extrabold uppercase text-slate-500">
          2. Tamanho da Rodada
        </label>
        <div
          className="grid grid-cols-4 gap-2">
          ${[5, 8, 15, 30].map(
            (num) => jsx`<button
  key=${num}
  type="button"
  onClick=${() => setRoundLimit(num)}
  className=${`py-3 rounded-2xl border-2 font-extrabold text-xs sm:text-sm cursor-pointer ${roundLimit === num ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
  ${num === 30 ? 'Todos' : `${num}`}
</button>`,
          )}
        </div>
      </div>
    </div>
    <div
      className="space-y-2">
      <label
        className="block text-xs font-extrabold uppercase text-slate-500">
        3. Filtrar por Matéria / Área:
      </label>
      <div
        className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick=${() => {
            setSelectedCategory('');
            setSelectedDeckIds([]);
          }}
          className=${`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${!selectedCategory ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
          Todas as Matérias
        </button>
        ${categories.map(
          (cat) => jsx`<button
  key=${cat}
  type="button"
  onClick=${() => {
    setSelectedCategory(selectedCategory === cat ? '' : cat);
    setSelectedDeckIds([]);
  }}
  className=${`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${selectedCategory === cat ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
  ${cat}
</button>`,
        )}
      </div>
    </div>
    <div
      className="space-y-2">
      <label
        className="block text-xs font-extrabold uppercase text-slate-500">
        4. Filtrar por Baralhos / Unidades específicas (pode marcar vários):
      </label>
      <div
        className="flex flex-wrap gap-2">
        ${filteredDecks.map((d) => {
          const active = selectedDeckIds.includes(d.id);
          return jsx`<button
  key=${d.id}
  type="button"
  onClick=${() => toggleDeck(d.id)}
  className=${`px-3.5 py-2 rounded-2xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${active ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}`}>
  <span>
    ${d.icon}
  </span>
  <span>
    ${d.title}
  </span>
  <span
    className="text-[10px] opacity-60">
    (
    ${d.totalCards}
    )
  </span>
</button>`;
        })}
      </div>
    </div>
    ${
      allTags.length > 0 &&
      jsx`<div
  className="space-y-2">
  <label
    className="block text-xs font-extrabold uppercase text-slate-500 flex items-center gap-1">
    <${Tag}
      className="w-3.5 h-3.5" />
    5. Filtrar por Assuntos / Tags específicas:
  </label>
  <div
    className="flex flex-wrap gap-1.5">
    ${allTags.map((tag) => {
      const active = selectedTags.includes(tag.toLowerCase());
      return jsx`<button
  key=${tag}
  type="button"
  onClick=${() => toggleTag(tag)}
  className=${`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
  #
  ${tag}
</button>`;
    })}
  </div>
</div>`
    }
  </div>
  <div
    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    ${arenaModes.map((m) => {
      const Icon = m.icon;
      return jsx`<div
  key=${m.mode}
  className="rounded-3xl bg-white border-2 border-slate-200 p-6 flex flex-col justify-between gap-4 hover:border-indigo-300 transition shadow-sm">
  <div
    className="space-y-3">
    <div
      className=${`w-12 h-12 rounded-2xl flex items-center justify-center ${m.accent}`}>
      <${Icon}
        className="w-6 h-6" />
    </div>
    <h3
      className="text-lg font-extrabold text-slate-900">
      ${m.title}
    </h3>
    <p
      className="text-xs sm:text-sm text-slate-600 leading-relaxed">
      ${m.desc}
    </p>
  </div>
  <button
    type="button"
    disabled=${m.disabled}
    onClick=${() => launchMode(m.mode)}
    className=${`w-full py-3 rounded-2xl text-xs sm:text-sm font-extrabold cursor-pointer ${m.disabled ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'btn-duo-primary'}`}>
    ${m.disabled ? 'Sem cartões neste filtro' : 'Jogar com Filtro Atual →'}
  </button>
</div>`;
    })}
  </div>
</div>`;
  }

  Object.assign(AG, { ArenaView });
})((window.AG = window.AG || {}));
