(function (AG) {
  'use strict';

  const {
    addRoute,
    hydrateLocalCard,
    isCalculationExerciseCard,
    jsonResponse,
    resolvePairLabels,
    shuffleList,
  } = AG;

  addRoute(
    ({ pathname, method }) => pathname === '/api/session' && method === 'GET',
    async ({ url, nowMs, state }) => {
      const deckId = url.searchParams.get('deckId') ? Number(url.searchParams.get('deckId')) : null;
      const deckIdsParam = url.searchParams.get('deckIds')
        ? url.searchParams
            .get('deckIds')
            .split(',')
            .map((x) => Number(x.trim()))
            .filter(Boolean)
        : [];
      const folderPrefix = (url.searchParams.get('folderPrefix') || '')
        .split('::')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('::');
      const blindExam = url.searchParams.get('blindExam') === '1';
      const weakOnly = url.searchParams.get('weakOnly') === '1';
      const categoryFilter = url.searchParams.get('category') || '';
      const tagsFilter = url.searchParams.get('tags')
        ? url.searchParams
            .get('tags')
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean)
        : [];
      const orderMode = url.searchParams.get('order') || (blindExam ? 'random' : 'fsrs');
      const mode = url.searchParams.get('mode') || 'guided';
      const explicitLimit = url.searchParams.get('limit')
        ? Math.min(200, Math.max(1, Number(url.searchParams.get('limit'))))
        : null;
      const isDeckScoped = Boolean(deckId || deckIdsParam.length > 0 || folderPrefix);
      const deckCatMap = Object.fromEntries(state.decks.map((d) => [d.id, d.category || 'Geral']));
      const deckTitleMap = Object.fromEntries(state.decks.map((d) => [d.id, d.title || 'Baralho']));
      const deckExamMap = Object.fromEntries(state.decks.map((d) => [d.id, Boolean(d.exam_mode)]));

      let pool = (
        deckId ? state.cards.filter((c) => c.deck_id === deckId) : [...state.cards]
      ).filter((c) => !c.suspended);
      if (folderPrefix) {
        const folderIds = new Set(
          state.decks
            .filter((d) => {
              const norm = String(d.title || '')
                .split('::')
                .map((s) => s.trim())
                .filter(Boolean)
                .join('::');
              return norm === folderPrefix || norm.startsWith(`${folderPrefix}::`);
            })
            .map((d) => d.id),
        );
        pool = pool.filter((c) => folderIds.has(c.deck_id));
      }
      if (deckIdsParam.length > 0) {
        const allowed = new Set(deckIdsParam);
        pool = pool.filter((c) => allowed.has(c.deck_id));
      }
      if (categoryFilter) {
        pool = pool.filter(
          (c) => (deckCatMap[c.deck_id] || '').toLowerCase() === categoryFilter.toLowerCase(),
        );
      }
      if (mode === 'html_only') pool = pool.filter((c) => c.card_type === 'html_interactive');
      if (tagsFilter.length > 0) {
        pool = pool.filter((c) =>
          (c.tags || []).some((t) => tagsFilter.includes(String(t).toLowerCase())),
        );
      }

      let hydrated = pool.map((c) => ({
        ...hydrateLocalCard(c, nowMs, deckExamMap[c.deck_id] ? 0.95 : 0.9),
        deck_title: deckTitleMap[c.deck_id] || 'Baralho',
      }));

      if (weakOnly) {
        const weakSet = new Set(
          (state.revlog || [])
            .filter(
              (r) =>
                r.correct === false ||
                Number(r.rating) === 1 ||
                Number(r.response_time_ms || 0) > 32000,
            )
            .map((r) => Number(r.card_id)),
        );
        hydrated = hydrated
          .filter((c) => c.lapses >= 1 || c.leeched || c.difficulty >= 7.0 || weakSet.has(c.id))
          .sort(
            (a, b) =>
              (b.lapses || 0) * 3 +
              Number(b.difficulty || 5) -
              ((a.lapses || 0) * 3 + Number(a.difficulty || 5)),
          );
      }

      let selected = [];
      if (weakOnly) {
        selected = hydrated.slice(0, explicitLimit || 15);
      } else if (orderMode === 'random') {
        if (isDeckScoped && !explicitLimit) {
          const actionable = hydrated.filter((c) => c.state === 'new' || c.due_ms <= nowMs);
          selected = shuffleList(actionable.length > 0 ? actionable : hydrated).slice(0, 200);
        } else {
          selected = shuffleList(hydrated).slice(0, explicitLimit || 15);
        }
      } else if (orderMode === 'new_only') {
        const news = hydrated.filter((c) => c.state === 'new');
        const others = hydrated.filter((c) => c.state !== 'new').sort((a, b) => a.reps - b.reps);
        if (isDeckScoped && !explicitLimit && news.length > 0) {
          selected = news.slice(0, 200);
        } else {
          selected = [...news, ...others].slice(0, explicitLimit || Math.max(12, news.length));
        }
      } else {
        const due = hydrated.filter((c) => c.state !== 'new' && c.due_ms <= nowMs);
        const news = hydrated.filter((c) => c.state === 'new');
        const actionable = [...due, ...news];
        const rest = hydrated
          .filter((c) => c.state !== 'new' && c.due_ms > nowMs)
          .sort((a, b) => a.retrievability - b.retrievability);
        if (explicitLimit) {
          selected = [...actionable, ...rest].slice(0, explicitLimit);
        } else if (isDeckScoped) {
          selected = (actionable.length > 0 ? actionable : rest).slice(0, 200);
        } else {
          selected = (actionable.length > 0 ? actionable : rest).slice(0, 30);
        }
      }

      const allPairable = selected.filter(
        (c) => (c.back || c.match_right) && c.card_type !== 'html_interactive',
      );
      const conceptualPairs = allPairable.filter((c) => !isCalculationExerciseCard(c));

      if (mode === 'match_pairs') {
        const standaloneList = (
          conceptualPairs.length >= 3
            ? conceptualPairs
            : [...conceptualPairs, ...allPairable.filter((c) => isCalculationExerciseCard(c))]
        ).slice(0, 5);
        return jsonResponse({
          deckTitle: 'Desafio Combinar Pares ⚡',
          steps:
            standaloneList.length > 0
              ? [
                  {
                    stepId: `pairs-${nowMs}`,
                    stepType: 'match_pairs',
                    instructionBanner:
                      '⚡ Conecte cada pergunta/conceito da esquerda à resposta correspondente da direita!',
                    pairs: standaloneList.map((c) => {
                      const { left, right } = resolvePairLabels(c);
                      return {
                        cardId: c.id,
                        left,
                        right,
                        hint: c.hint || '',
                        title: c.title || '',
                      };
                    }),
                  },
                ]
              : [],
        });
      }

      const steps = [];
      const otherModesYoung = ['quiz', 'word_bank', 'cloze'];
      const otherModesMature = ['typing', 'cloze', 'word_bank', 'quiz'];
      const useProgression =
        state.profile.cognitive_progression === undefined
          ? true
          : Boolean(state.profile.cognitive_progression);

      const banners = {
        quiz: '🎯 Agora fixe em Múltipla Escolha (teclas 1 a 4 ou clique)',
        word_bank: '🧱 Toque nos blocos na ordem certa para construir a resposta!',
        cloze: '✨ Complete a lacuna chave da frase para fixar o termo central!',
        mindmap_cloze:
          '🕸️ Mapa Mental com Lacunas: conecte os nós ocultos de causa, efeito ou função!',
        typing: '⌨️ Recordação Escrita: digite a resposta do zero!',
        flashcard: '🃏 Frente → Verso: formule a resposta mentalmente ANTES de virar o cartão!',
      };

      function pickFollowUp(card, idx) {
        const tags = Array.isArray(card.tags) ? card.tags : [];
        const targetHasFormula = /[$\\^_=<>]/.test(card.cloze_target || '');
        const backIsFormulaOrMultiLine =
          /<br\b|<li\b|\n|•/.test(card.back || '') || /[$\\^_]/.test(card.back || '');

        if (blindExam) return null;
        if (tags.includes('modo-mapa-lacuna') || card.mindmap?.branches?.length) {
          return 'mindmap_cloze';
        }
        if (tags.includes('modo-flashcard')) return null;
        if (tags.includes('modo-cloze') && card.cloze_sentence && !targetHasFormula) return 'cloze';
        if (tags.includes('modo-quiz')) return 'quiz';
        if (
          tags.includes('modo-blocos') &&
          card.word_bank?.correctBlocks?.length >= 2 &&
          !backIsFormulaOrMultiLine
        ) {
          return 'word_bank';
        }

        const stability = Number(card.stability || 0);
        const pool = useProgression && stability >= 5 ? otherModesMature : otherModesYoung;
        let ex = pool[idx % pool.length];
        if (ex === 'cloze' && (!card.cloze_sentence || targetHasFormula)) {
          ex = 'quiz';
        }
        if (
          ex === 'word_bank' &&
          (!card.word_bank?.correctBlocks ||
            card.word_bank.correctBlocks.length < 2 ||
            backIsFormulaOrMultiLine)
        ) {
          ex = 'quiz';
        }
        if (ex === 'typing' && ((card.back || '').length > 48 || backIsFormulaOrMultiLine)) {
          ex = !targetHasFormula && card.cloze_sentence ? 'cloze' : 'quiz';
        }
        return ex;
      }

      function countRecentErrors(cid) {
        const last3 = (state.revlog || []).filter((r) => r.card_id === cid).slice(-3);
        return last3.filter((r) => r.correct === false || Number(r.rating) === 1).length;
      }

      selected.forEach((card, idx) => {
        const hasManyErrors = countRecentErrors(card.id) >= 2;

        if (card.card_type === 'html_interactive') {
          if (mode === 'guided' && hasManyErrors && card.explanation) {
            steps.push({
              stepId: `teach-html-rescue-${card.id}-${idx}`,
              stepType: 'teach',
              instructionBanner:
                '🔁 Card Teórico de Reforço: releia a explicação antes do laboratório!',
              card,
            });
          }
          steps.push({
            stepId: `html-${card.id}-${idx}`,
            stepType: 'html_interactive',
            instructionBanner:
              '🧩 Laboratório Visual / HTML Interativo — interaja diretamente na tela abaixo!',
            card,
          });
          return;
        }

        if (mode === 'guided') {
          const isNewOrUntaught = !card.taught || card.state === 'new';
          const isPracticeQuestion = isCalculationExerciseCard(card);

          if (
            (!blindExam &&
              !isPracticeQuestion &&
              isNewOrUntaught &&
              state.profile.teach_before_test) ||
            (!blindExam && hasManyErrors)
          ) {
            steps.push({
              stepId: `teach-${card.id}-${idx}`,
              stepType: 'teach',
              instructionBanner: hasManyErrors
                ? '🔁 Card Teórico de Resgate (2+ erros anteriores): revise a resolução com calma antes de tentar de novo!'
                : '🌱 1/3 Card Teórico: entenda a ideia essencial antes do Frente → Verso.',
              card,
            });
          }

          const followUp = pickFollowUp(card, idx);
          steps.push({
            stepId: `flash-${card.id}-${idx}`,
            stepType: 'flashcard',
            instructionBanner: isPracticeQuestion
              ? '🧮 Questão Prática (Frente → Verso): resolva sem spoiler antes de virar para ver o passo a passo!'
              : followUp
                ? isNewOrUntaught
                  ? '🃏 2/3 Frente → Verso: puxe pela memória antes de virar o cartão!'
                  : '🃏 1/2 Revisão Frente → Verso: formule a resposta antes de virar!'
                : '🃏 Frente → Verso: formule a resposta mentalmente antes de virar o cartão!',
            card,
          });

          if (followUp) {
            steps.push({
              stepId: `followup-${card.id}-${followUp}-${idx}`,
              stepType: followUp,
              consolidationOnly: true,
              instructionBanner: banners[followUp] || banners.quiz,
              card,
            });
          }
          return;
        }

        let ex = mode;
        if (ex === 'mindmap_cloze' && !card.mindmap?.branches?.length) {
          const hasMultiLines =
            String(card.back || '')
              .split(/<br\s*\/?>|\n/gi)
              .filter(Boolean).length >= 2;
          if (!hasMultiLines) ex = 'quiz';
        }
        if (
          ex === 'word_bank' &&
          (!card.word_bank?.correctBlocks || card.word_bank.correctBlocks.length < 2)
        ) {
          ex = 'quiz';
        }
        if (ex === 'cloze' && !card.cloze_sentence) ex = 'quiz';

        steps.push({
          stepId: `ex-${card.id}-${idx}`,
          stepType: ex,
          instructionBanner: banners[ex] || banners.quiz,
          card,
        });
      });

      if (!blindExam && mode === 'guided' && conceptualPairs.length >= 3) {
        steps.push({
          stepId: `bonus-${nowMs}`,
          stepType: 'match_pairs',
          instructionBanner: '🔥 Rodada Final Bônus! Conecte os conceitos principais!',
          pairs: conceptualPairs.slice(0, 4).map((c) => {
            const { left, right } = resolvePairLabels(c);
            return { cardId: c.id, left, right, hint: c.hint || '', title: c.title || '' };
          }),
        });
      }

      const sessionTitle = weakOnly
        ? '🩺 Clínica de Pontos Fracos (Caderno de Erros)'
        : blindExam && folderPrefix
          ? `🔀 Modo Prova Misturado · ${folderPrefix}`
          : folderPrefix
            ? `📁 Pasta · ${folderPrefix}`
            : 'Sessão Guiada';

      return jsonResponse({ deckTitle: sessionTitle, blindExam, weakOnly, steps });
    },
  );
})((window.AG = window.AG || {}));
