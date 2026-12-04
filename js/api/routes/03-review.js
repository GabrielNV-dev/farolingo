(function (AG) {
  'use strict';

  const {
    addRoute,
    autoGradePerformance,
    hydrateLocalCard,
    jsonResponse,
    recordStudyOnProfile,
    saveStateAsync,
    scheduleCard,
  } = AG;

  addRoute(
    ({ pathname, method }) =>
      pathname.startsWith('/api/cards/') && pathname.endsWith('/taught') && method === 'POST',
    async ({ pathname, state }) => {
      const id = Number(pathname.split('/')[3]);
      const target = state.cards.find((c) => c.id === id);
      if (target) target.taught = true;
      state.profile.xp_total += 4;
      state.profile.xp_today += 4;
      await saveStateAsync(state);
      return jsonResponse({ ok: true, xpEarned: 4 });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/review' && method === 'POST',
    async ({ body, nowMs, state }) => {
      const card = state.cards.find((c) => c.id === Number(body.cardId));
      if (!card) return jsonResponse({ error: 'Não encontrado' }, 404);

      const prevCardState = {
        taught: card.taught,
        state: card.state,
        stability: card.stability,
        difficulty: card.difficulty,
        ease_factor: card.ease_factor,
        interval_days: card.interval_days,
        due_ms: card.due_ms,
        last_review_ms: card.last_review_ms,
        reps: card.reps,
        lapses: card.lapses,
        leeched: card.leeched,
      };

      const isMathOrCalc = /[$\\^_=]|<br\s*\/?>\s*1\)/i.test(
        `${card.front || ''} ${card.back || ''}`,
      );

      const autoEval = autoGradePerformance({
        ...body,
        cardState: card.state || 'new',
        manualRating: body.manualRating ? Number(body.manualRating) : null,
        forceManualRating: Boolean(body.forceManualRating),
        isMathOrCalc,
      });
      const rating = autoEval.rating;
      const deckObjForRetention = state.decks.find((x) => x.id === card.deck_id);
      const desiredRetention = deckObjForRetention?.exam_mode ? 0.95 : 0.9;
      let sched;
      if (body.consolidationOnly && body.correct !== false && !body.manualRating && card.reps > 0) {
        sched = {
          state: card.state,
          stability: card.stability,
          difficulty: card.difficulty,
          ease_factor: card.ease_factor,
          interval_days: card.interval_days,
          due_ms: card.due_ms,
          last_review_ms: nowMs,
          reps: card.reps,
          lapses: card.lapses,
          humanInterval: 'mantido do Frente → Verso',
        };
      } else {
        sched = scheduleCard(
          card,
          rating,
          nowMs,
          undefined,
          autoEval.stabilityMultiplier || 1.0,
          desiredRetention,
        );
      }
      Object.assign(card, {
        taught: true,
        state: sched.state,
        stability: sched.stability,
        difficulty: sched.difficulty,
        ease_factor: sched.ease_factor,
        interval_days: sched.interval_days,
        due_ms: sched.due_ms,
        last_review_ms: sched.last_review_ms,
        reps: sched.reps,
        lapses: sched.lapses,
      });
      const nextProf = recordStudyOnProfile(state.profile, autoEval.xpAwarded, nowMs);
      Object.assign(state.profile, nextProf);
      const revEntryId = nowMs + Math.floor(Math.random() * 1000);
      state.revlog.push({
        id: revEntryId,
        card_id: card.id,
        rating,
        correct: body.correct !== false && rating >= 2,
        response_time_ms: Number(body.responseTimeMs || 0),
        xp_earned: autoEval.xpAwarded,
        reviewed_at_ms: nowMs,
      });
      // Atualiza coroas do baralho
      const dCards = state.cards.filter((x) => x.deck_id === card.deck_id);
      const ratio =
        dCards.length > 0
          ? dCards.filter((x) => x.reps > 0 && x.state === 'review').length / dCards.length
          : 0;
      const deckObj = state.decks.find((x) => x.id === card.deck_id);
      if (deckObj) {
        const crowns = ratio >= 0.9 ? 3 : ratio >= 0.5 ? 2 : ratio >= 0.2 ? 1 : 0;
        deckObj.crowns = Math.max(deckObj.crowns || 0, crowns);
      }
      await saveStateAsync(state);
      return jsonResponse({
        ok: true,
        evaluation: autoEval,
        scheduled: sched,
        card: hydrateLocalCard(card, nowMs, desiredRetention),
        prevSnapshot: {
          ...prevCardState,
          xpAwarded: autoEval.xpAwarded,
          revlogId: revEntryId,
        },
      });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/review/undo' && method === 'POST',
    async ({ body, nowMs, state }) => {
      const card = state.cards.find((c) => c.id === Number(body.cardId));
      const snap = body.prevSnapshot;
      if (!card || !snap) return jsonResponse({ error: 'Dados insuficientes' }, 400);
      Object.assign(card, {
        taught: snap.taught ?? card.taught,
        state: snap.state ?? 'new',
        stability: snap.stability ?? 0,
        difficulty: snap.difficulty ?? 5.0,
        ease_factor: snap.ease_factor ?? 2.5,
        interval_days: snap.interval_days ?? 0,
        due_ms: snap.due_ms ?? 0,
        last_review_ms: snap.last_review_ms ?? 0,
        reps: snap.reps ?? 0,
        lapses: snap.lapses ?? 0,
        leeched: snap.leeched ?? 0,
      });
      if (snap.revlogId) {
        state.revlog = state.revlog.filter((r) => r.id !== snap.revlogId);
      }
      const xpDelta = Math.max(0, Number(snap.xpAwarded || 0));
      if (xpDelta > 0) {
        state.profile.xp_total = Math.max(0, (state.profile.xp_total || 0) - xpDelta);
        state.profile.xp_today = Math.max(0, (state.profile.xp_today || 0) - xpDelta);
      }
      await saveStateAsync(state);
      return jsonResponse({ ok: true, card: hydrateLocalCard(card, nowMs) });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/bonus-xp' && method === 'POST',
    async ({ body, nowMs, state }) => {
      const xp = Number(body.xp || 20);
      const nextProf = recordStudyOnProfile(state.profile, xp, nowMs);
      Object.assign(state.profile, nextProf, { hearts: 5 });
      await saveStateAsync(state);
      return jsonResponse({ ok: true, xpAdded: xp, streakDays: nextProf.streak_days });
    },
  );
})((window.AG = window.AG || {}));
