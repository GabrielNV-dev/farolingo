(function (AG) {
  'use strict';

  const {
    INTERACTIVE_HTML_TEMPLATES,
    addRoute,
    getLocalDateKey,
    hydrateLocalCard,
    jsonResponse,
    normalizeProfileDailyState,
    saveStateAsync,
  } = AG;

  addRoute(
    ({ pathname, method }) => pathname === '/api/bootstrap' && method === 'GET',
    async ({ nowMs, state }) => {
      const norm = normalizeProfileDailyState(state.profile, nowMs);
      if (norm.changed) {
        state.profile.streak_days = norm.streak_days;
        state.profile.xp_today = norm.xp_today;
        state.profile.last_study_date = norm.last_study_date;
        await saveStateAsync(state);
      }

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
      const deckExamMap = Object.fromEntries(state.decks.map((d) => [d.id, Boolean(d.exam_mode)]));
      const hydratedAll = state.cards.map((c) =>
        hydrateLocalCard(c, nowMs, deckExamMap[c.deck_id] ? 0.95 : 0.9),
      );
      const activeAll = hydratedAll.filter((c) => !c.suspended);
      const weakCardsCount = activeAll.filter(
        (c) => c.lapses >= 1 || c.leeched || c.difficulty >= 7.0 || weakSet.has(c.id),
      ).length;

      const decks = state.decks.map((d) => {
        const allDeck = hydratedAll.filter((c) => c.deck_id === d.id);
        const dCards = allDeck.filter((c) => !c.suspended);
        const suspendedCount = allDeck.length - dCards.length;
        const totalCards = dCards.length;
        const newCount = dCards.filter((c) => c.state === 'new').length;
        const dueCount = dCards.filter((c) => c.state !== 'new' && c.due_ms <= nowMs).length;
        const weakCount = dCards.filter(
          (c) => c.lapses >= 1 || c.leeched || c.difficulty >= 7.0 || weakSet.has(c.id),
        ).length;
        const htmlCount = dCards.filter((c) => c.card_type === 'html_interactive').length;
        const learnedCount = dCards.filter((c) => c.reps > 0 && c.state === 'review').length;
        const studiedCount = dCards.filter(
          (c) => c.state !== 'new' || Number(c.reps || 0) > 0,
        ).length;
        const masteryPercent = totalCards > 0 ? Math.round((learnedCount / totalCards) * 100) : 0;
        const isFullyReviewed = totalCards > 0 && newCount === 0 && dueCount === 0;
        const lastReviewMs = dCards.reduce(
          (mx, c) => Math.max(mx, Number(c.last_review_ms || 0)),
          0,
        );
        const futureDues = dCards
          .filter((c) => c.state !== 'new' && Number(c.due_ms || 0) > nowMs)
          .map((c) => Number(c.due_ms));
        const nextDueMs =
          dueCount > 0 ? nowMs : futureDues.length > 0 ? Math.min(...futureDues) : null;

        return {
          ...d,
          exam_mode: Boolean(d.exam_mode),
          totalCards,
          suspendedCount,
          newCount,
          dueCount,
          weakCount,
          actionableCount: newCount + dueCount,
          htmlCount,
          learnedCount,
          studiedCount,
          isFullyReviewed,
          lastReviewMs,
          nextDueMs,
          masteryPercent,
        };
      });

      const deckCategoryMap = Object.fromEntries(decks.map((d) => [d.id, d.category || 'Geral']));
      const categoriesSet = new Set(decks.map((d) => d.category || 'Geral').filter(Boolean));
      const tagsSet = new Set();
      const cardSummaries = activeAll.map((c) => {
        (c.tags || []).forEach((t) => tagsSet.add(t));
        return {
          id: c.id,
          deck_id: c.deck_id,
          category: deckCategoryMap[c.deck_id] || 'Geral',
          tags: c.tags || [],
          card_type: c.card_type,
          state: c.state,
          isDue: c.isDue,
        };
      });

      const nextUnit =
        decks.find((d) => d.dueCount > 0) || decks.find((d) => d.newCount > 0) || null;
      const upcomingDecks = decks
        .filter((d) => d.nextDueMs && d.dueCount === 0 && d.newCount === 0)
        .sort((a, b) => a.nextDueMs - b.nextDueMs);
      const nextScheduled = upcomingDecks[0] || null;
      const totalDue = decks.reduce((acc, d) => acc + d.dueCount, 0);
      const totalNew = decks.reduce((acc, d) => acc + d.newCount, 0);

      const mentor = nextUnit
        ? totalDue > 0
          ? {
              headline: `Momento perfeito! Você tem ${totalDue} revisão(ões) no ponto ideal da memória ✨`,
              body: `O algoritmo FSRS detectou itens prontos para revisar em "${nextUnit.title}". Concluindo a revisão, o baralho sai da fila principal até a próxima data agendada!`,
              ctaLabel: `Revisar Baralho (${nextUnit.actionableCount} itens)`,
              recommendedDeckId: nextUnit.id,
              allReviewed: false,
              nextScheduledDeckTitle: null,
              nextScheduledDueMs: null,
            }
          : {
              headline:
                nextUnit.newCount === nextUnit.totalCards
                  ? `Novo baralho na fila! Vamos concluir 100% de "${nextUnit.title}" 🚀`
                  : `Continue de onde parou em "${nextUnit.title}"! 🚀`,
              body:
                nextUnit.newCount === nextUnit.totalCards
                  ? `Faremos todos os ${nextUnit.totalCards} cartões deste baralho agora na primeira vez! Assim que terminar 100%, ele ficará guardado na aba Baralhos até a próxima revisão.`
                  : `Faltam apenas ${nextUnit.newCount} de ${nextUnit.totalCards} cartões para concluir 100% deste baralho (${totalNew} novos na fila)!`,
              ctaLabel:
                nextUnit.newCount === nextUnit.totalCards
                  ? `Estudar 100% Agora (${nextUnit.totalCards} cartões)`
                  : `Concluir Restantes (${nextUnit.newCount} cartões)`,
              recommendedDeckId: nextUnit.id,
              allReviewed: false,
              nextScheduledDeckTitle: null,
              nextScheduledDueMs: null,
            }
        : {
            headline: `Tudo revisado por agora! Sua fila principal está 100% em dia 🏆`,
            body: `Todos os seus baralhos foram concluídos e estão organizados na aba "Baralhos & .apkg". Eles voltarão automaticamente para esta tela assim que chegar o horário FSRS da próxima revisão!`,
            ctaLabel: 'Importar Novo Baralho',
            recommendedDeckId: null,
            allReviewed: true,
            nextScheduledDeckTitle: nextScheduled?.title || null,
            nextScheduledDueMs: nextScheduled?.nextDueMs || null,
          };

      const activityHeatmap = [];
      const baseDate = new Date(nowMs);
      for (let i = 27; i >= 0; i--) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - i);
        const dayKey = getLocalDateKey(d.getTime());
        const logs = state.revlog.filter(
          (l) => getLocalDateKey(Number(l.reviewed_at_ms || 0)) === dayKey,
        );
        activityHeatmap.push({
          date: dayKey,
          label: d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
          dayNumber: d.getDate(),
          reviews: logs.length,
          xp: logs.reduce((s, l) => s + (l.xp_earned || 0), 0),
        });
      }
      const last7Days = activityHeatmap.slice(-7);

      const startOfTomorrow = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate() + 1,
      ).getTime();
      const DAY_MS = 86_400_000;
      const forecast7Days = [];
      for (let offset = 0; offset < 7; offset++) {
        const d = new Date(
          baseDate.getFullYear(),
          baseDate.getMonth(),
          baseDate.getDate() + offset,
        );
        let dueCount = 0;
        if (offset === 0) {
          dueCount = activeAll.filter(
            (c) => c.state !== 'new' && c.due_ms <= startOfTomorrow - 1,
          ).length;
        } else {
          const winStart = startOfTomorrow + (offset - 1) * DAY_MS;
          const winEnd = winStart + DAY_MS - 1;
          dueCount = activeAll.filter(
            (c) => c.state !== 'new' && c.due_ms >= winStart && c.due_ms <= winEnd,
          ).length;
        }
        forecast7Days.push({
          date: getLocalDateKey(d.getTime()),
          label:
            offset === 0
              ? 'Hoje'
              : offset === 1
                ? 'Amanhã'
                : d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
          dueCount,
          estimatedMinutes: dueCount === 0 ? 0 : Math.max(1, Math.ceil(dueCount * 0.45)),
        });
      }

      return jsonResponse({
        profile: {
          ...state.profile,
          cognitive_progression:
            state.profile.cognitive_progression === undefined
              ? true
              : Boolean(state.profile.cognitive_progression),
        },
        mentor,
        decks,
        templates: INTERACTIVE_HTML_TEMPLATES,
        arenaMeta: {
          categories: Array.from(categoriesSet),
          tags: Array.from(tagsSet).sort(),
          cardSummaries,
        },
        lanUrls: [],
        stats: {
          totalCards: activeAll.length,
          suspendedCards: hydratedAll.length - activeAll.length,
          totalHtmlCards: activeAll.filter((c) => c.card_type === 'html_interactive').length,
          totalReviews: state.revlog.length,
          weakCardsCount,
          memoryBuckets: {
            novo: activeAll.filter((c) => c.state === 'new').length,
            aprendendo: activeAll.filter((c) => c.state === 'learning' || c.state === 'relearning')
              .length,
            jovem: activeAll.filter((c) => c.state === 'review' && c.interval_days < 14).length,
            maduro: activeAll.filter((c) => c.state === 'review' && c.interval_days >= 14).length,
          },
          last7Days,
          activityHeatmap,
          forecast7Days,
        },
      });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/profile' && method === 'POST',
    async ({ body, state }) => {
      state.profile = {
        ...state.profile,
        ...body,
        daily_xp_goal: Math.max(30, Number(body.daily_minutes || 10) * 6),
        onboarding_completed: true,
      };
      await saveStateAsync(state);
      return jsonResponse({ ok: true, profile: state.profile });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/profile/reset-progress' && method === 'POST',
    async ({ state }) => {
      state.profile.xp_total = 0;
      state.profile.xp_today = 0;
      state.profile.streak_days = 0;
      state.profile.last_study_date = '';
      state.revlog = (state.revlog || []).map((r) => ({ ...r, xp_earned: 0 }));
      await saveStateAsync(state);
      return jsonResponse({ ok: true, profile: state.profile });
    },
  );
})((window.AG = window.AG || {}));
