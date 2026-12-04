(function (AG) {
  'use strict';

  const { addRoute, hydrateLocalCard, jsonResponse, normDeckPath, saveStateAsync } = AG;

  addRoute(
    ({ pathname, method }) => pathname === '/api/decks' && method === 'POST',
    async ({ body, nowMs, state }) => {
      const cleanTitle = normDeckPath(body.title || '');
      if (!cleanTitle) return jsonResponse({ error: 'Informe o nome da pasta ou baralho.' }, 400);
      const newDeck = {
        id: state.nextDeckId++,
        slug: `deck-${nowMs}`,
        title: cleanTitle,
        description: body.description || 'Baralho organizado em pastas estilo Anki.',
        category: cleanTitle.includes('::')
          ? cleanTitle.split('::')[0]
          : body.category || 'Personalizado',
        icon: body.icon || '📁',
        color: body.color || '#6366f1',
        unit_order: state.decks.length + 1,
        crowns: 0,
        created_at: nowMs,
      };
      state.decks.push(newDeck);
      await saveStateAsync(state);
      return jsonResponse({ ok: true, deck: newDeck });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/decks/move-folder' && method === 'POST',
    async ({ body, state }) => {
      const oldPrefix = normDeckPath(body.oldPrefix || '');
      const newPrefix = normDeckPath(body.newPrefix || '');
      if (!oldPrefix || !newPrefix) return jsonResponse({ error: 'Caminho inválido.' }, 400);
      let updatedCount = 0;
      for (const d of state.decks) {
        const cur = normDeckPath(d.title);
        if (cur === oldPrefix || cur.startsWith(`${oldPrefix}::`)) {
          d.title = `${newPrefix}${cur.slice(oldPrefix.length)}`;
          d.category = d.title.split('::')[0] || d.category;
          updatedCount++;
        }
      }
      await saveStateAsync(state);
      return jsonResponse({ ok: true, updatedCount });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/decks/delete-folder' && method === 'POST',
    async ({ body, state }) => {
      const prefix = normDeckPath(body.prefix || '');
      if (!prefix) return jsonResponse({ error: 'Pasta inválida.' }, 400);
      const targetIds = new Set(
        state.decks
          .filter((d) => {
            const cur = normDeckPath(d.title);
            return cur === prefix || cur.startsWith(`${prefix}::`);
          })
          .map((d) => d.id),
      );
      state.cards = state.cards.filter((c) => !targetIds.has(c.deck_id));
      state.decks = state.decks.filter((d) => !targetIds.has(d.id));
      await saveStateAsync(state);
      return jsonResponse({ ok: true, deletedDecks: targetIds.size });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/decks/folder-exam-mode' && method === 'POST',
    async ({ body, state }) => {
      const prefix = normDeckPath(body.prefix || '');
      if (!prefix) return jsonResponse({ error: 'Pasta inválida.' }, 400);
      const matched = state.decks.filter((d) => {
        const cur = normDeckPath(d.title);
        return cur === prefix || cur.startsWith(`${prefix}::`);
      });
      const nextVal =
        body.exam_mode !== undefined
          ? Boolean(body.exam_mode)
          : !matched.every((d) => Boolean(d.exam_mode));
      matched.forEach((d) => {
        d.exam_mode = nextVal;
      });
      await saveStateAsync(state);
      return jsonResponse({ ok: true, exam_mode: nextVal, updatedCount: matched.length });
    },
  );

  addRoute(
    ({ pathname, method }) =>
      pathname.startsWith('/api/decks/') && pathname.endsWith('/exam-mode') && method === 'POST',
    async ({ pathname, body, state }) => {
      const deckId = Number(pathname.split('/')[3]);
      const deck = state.decks.find((d) => d.id === deckId);
      if (!deck) return jsonResponse({ error: 'Baralho não encontrado.' }, 404);
      deck.exam_mode = body.exam_mode !== undefined ? Boolean(body.exam_mode) : !deck.exam_mode;
      await saveStateAsync(state);
      return jsonResponse({ ok: true, exam_mode: Boolean(deck.exam_mode) });
    },
  );

  addRoute(
    ({ pathname, method }) =>
      pathname.startsWith('/api/decks/') && !pathname.endsWith('/cards') && method === 'PUT',
    async ({ pathname, body, state }) => {
      const deckId = Number(pathname.split('/')[3]);
      const deck = state.decks.find((d) => d.id === deckId);
      if (!deck) return jsonResponse({ error: 'Baralho não encontrado.' }, 404);
      if (body.title !== undefined) deck.title = normDeckPath(body.title) || deck.title;
      if (body.description !== undefined) deck.description = String(body.description);
      if (body.icon !== undefined) deck.icon = String(body.icon);
      if (body.color !== undefined) deck.color = String(body.color);
      if (body.category !== undefined) {
        deck.category = String(body.category);
      } else if (deck.title.includes('::')) {
        deck.category = deck.title.split('::')[0];
      }
      await saveStateAsync(state);
      return jsonResponse({ ok: true, deck });
    },
  );

  addRoute(
    ({ pathname, method }) =>
      pathname.startsWith('/api/decks/') && pathname.endsWith('/cards') && method === 'GET',
    async ({ pathname, nowMs, state }) => {
      const deckId = Number(pathname.split('/')[3]);
      const deck = state.decks.find((d) => d.id === deckId);
      const cards = state.cards
        .filter((c) => c.deck_id === deckId)
        .map((c) => hydrateLocalCard(c, nowMs));
      return jsonResponse({ deck, cards });
    },
  );
})((window.AG = window.AG || {}));
