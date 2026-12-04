(function (AG) {
  'use strict';

  const { addRoute, jsonResponse, saveStateAsync } = AG;

  addRoute(
    ({ pathname, method }) => pathname === '/api/sync/export' && method === 'GET',
    async ({ nowMs, state }) => {
      return jsonResponse({
        format: 'farolingo-sync-v1',
        exportedAt: nowMs,
        profile: state.profile,
        decks: state.decks,
        cards: state.cards,
        revlog: state.revlog,
      });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/sync/import' && method === 'POST',
    async ({ body, nowMs, state }) => {
      const payload = body.snapshot || body || {};
      const mode = body.mode || 'merge';
      const incDecks = Array.isArray(payload.decks) ? payload.decks : [];
      const incCards = Array.isArray(payload.cards) ? payload.cards : [];

      if (mode === 'replace') {
        state.decks = [];
        state.cards = [];
        state.revlog = Array.isArray(payload.revlog) ? payload.revlog : [];
        if (payload.profile) state.profile = { ...state.profile, ...payload.profile };
      } else if (payload.profile) {
        state.profile.xp_total = Math.max(
          state.profile.xp_total || 0,
          Number(payload.profile.xp_total || 0),
        );
        state.profile.streak_days = Math.max(
          state.profile.streak_days || 0,
          Number(payload.profile.streak_days || 0),
        );
      }

      const deckMap = {};
      for (const d of incDecks) {
        const existing =
          mode === 'merge'
            ? state.decks.find((x) => x.slug === d.slug || x.title === d.title)
            : null;
        if (existing) {
          deckMap[d.id] = existing.id;
          existing.crowns = Math.max(existing.crowns || 0, Number(d.crowns || 0));
        } else {
          const newId = state.nextDeckId++;
          deckMap[d.id] = newId;
          state.decks.push({ ...d, id: newId });
        }
      }

      for (const c of incCards) {
        const targetDeckId = deckMap[c.deck_id] || state.decks[0]?.id || 1;
        const existing =
          mode === 'merge'
            ? state.cards.find((x) => x.deck_id === targetDeckId && x.front === c.front)
            : null;
        if (existing) {
          if (Number(c.last_review_ms || 0) >= Number(existing.last_review_ms || 0)) {
            Object.assign(existing, {
              taught: Boolean(c.taught),
              suspended: Boolean(c.suspended),
              state: c.state || existing.state,
              stability: Number(c.stability || 0),
              difficulty: Number(c.difficulty || 5),
              ease_factor: Number(c.ease_factor || 2.5),
              interval_days: Number(c.interval_days || 0),
              due_ms: Number(c.due_ms || nowMs),
              last_review_ms: Number(c.last_review_ms || 0),
              reps: Number(c.reps || 0),
              lapses: Number(c.lapses || 0),
              image_url: c.image_url || existing.image_url || '',
            });
          }
        } else {
          state.cards.push({
            ...c,
            id: state.nextCardId++,
            deck_id: targetDeckId,
            suspended: Boolean(c.suspended),
            distractors: Array.isArray(c.distractors)
              ? c.distractors
              : JSON.parse(c.distractors_json || '[]'),
            word_bank:
              c.word_bank && typeof c.word_bank === 'object'
                ? c.word_bank
                : JSON.parse(c.word_bank_json || '{}'),
            tags: Array.isArray(c.tags) ? c.tags : JSON.parse(c.tags_json || '[]'),
          });
        }
      }
      await saveStateAsync(state);
      return jsonResponse({ ok: true, syncedDecks: incDecks.length, syncedCards: incCards.length });
    },
  );
})((window.AG = window.AG || {}));
