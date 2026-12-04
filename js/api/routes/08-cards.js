(function (AG) {
  'use strict';

  const {
    addRoute,
    buildCompleteWordBankBlocks,
    extractCoreAnswerOnly,
    hydrateLocalCard,
    jsonResponse,
    saveStateAsync,
  } = AG;

  // Busca Global de Cartões
  addRoute(
    ({ pathname, method }) => pathname === '/api/cards/search' && method === 'GET',
    async ({ url, nowMs, state }) => {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const deckId = url.searchParams.get('deckId') ? Number(url.searchParams.get('deckId')) : null;
      const statusFilter = url.searchParams.get('filter') || 'all';
      const deckMap = Object.fromEntries(state.decks.map((d) => [d.id, d]));

      let list = [...state.cards]
        .reverse()
        .filter((c) => (!deckId ? true : c.deck_id === deckId))
        .map((c) => ({
          ...hydrateLocalCard(c, nowMs),
          deck_title: deckMap[c.deck_id]?.title || 'Baralho',
          deck_icon: deckMap[c.deck_id]?.icon || '📚',
        }));

      if (statusFilter === 'active') list = list.filter((c) => !c.suspended);
      if (statusFilter === 'suspended') list = list.filter((c) => c.suspended);
      if (statusFilter === 'html') list = list.filter((c) => c.card_type === 'html_interactive');
      if (statusFilter === 'images') list = list.filter((c) => Boolean(c.image_url));

      if (q) {
        list = list.filter((c) =>
          [c.title, c.front, c.back, c.explanation, c.mnemonic, c.deck_title, ...(c.tags || [])]
            .join(' ')
            .toLowerCase()
            .includes(q),
        );
      }

      return jsonResponse({ cards: list.slice(0, 300), totalFound: list.length });
    },
  );

  // Suspender / Reativar Cartão
  addRoute(
    ({ pathname, method }) =>
      pathname.startsWith('/api/cards/') && pathname.endsWith('/suspend') && method === 'POST',
    async ({ pathname, state }) => {
      const cardId = Number(pathname.split('/')[3]);
      const target = state.cards.find((c) => c.id === cardId);
      if (!target) return jsonResponse({ error: 'Não encontrado' }, 404);
      target.suspended = !target.suspended;
      await saveStateAsync(state);
      return jsonResponse({ ok: true, suspended: Boolean(target.suspended) });
    },
  );

  addRoute(
    ({ pathname, method }) =>
      pathname.startsWith('/api/cards/') && pathname.endsWith('/image') && method === 'PUT',
    async ({ pathname, body, state }) => {
      const cardId = Number(pathname.split('/')[3]);
      const target = state.cards.find((c) => c.id === cardId);
      if (target) {
        target.image_url = String(body.image_url || '');
        target.image_caption = String(body.image_caption || '');
        await saveStateAsync(state);
      }
      return jsonResponse({ ok: true });
    },
  );

  // Edição Completa de Cartão
  addRoute(
    ({ pathname, method }) => pathname.startsWith('/api/cards/') && method === 'PUT',
    async ({ pathname, body, nowMs, state }) => {
      const cardId = Number(pathname.split('/')[3]);
      const target = state.cards.find((c) => c.id === cardId);
      if (!target) return jsonResponse({ error: 'Não encontrado' }, 404);

      if (body.deck_id) target.deck_id = Number(body.deck_id);
      if (body.title !== undefined) target.title = String(body.title).trim();
      if (body.front !== undefined) target.front = String(body.front).trim();
      if (body.back !== undefined) {
        target.back = String(body.back).trim();
        const words = buildCompleteWordBankBlocks(target.back, 10);
        target.word_bank = body.word_bank || {
          correctBlocks: words,
          distractorBlocks: ['outro', 'nunca', 'oposto'],
        };
      }
      if (body.explanation !== undefined) target.explanation = String(body.explanation);
      if (body.mnemonic !== undefined) target.mnemonic = String(body.mnemonic);
      if (body.hint !== undefined) target.hint = String(body.hint);
      if (body.cloze_sentence !== undefined) target.cloze_sentence = String(body.cloze_sentence);
      if (body.cloze_target !== undefined) target.cloze_target = String(body.cloze_target);
      if (body.image_url !== undefined) target.image_url = String(body.image_url);
      if (body.image_caption !== undefined) target.image_caption = String(body.image_caption);
      if (Array.isArray(body.distractors)) target.distractors = body.distractors;
      if (Array.isArray(body.tags)) {
        target.tags = body.tags
          .map((t) => String(t).toLowerCase().trim().replace(/^#+/, '').replace(/\s+/g, '-'))
          .filter(Boolean);
      }
      if (body.suspended !== undefined) target.suspended = Boolean(body.suspended);
      if (body.variants !== undefined) target.variants = body.variants;
      if (body.mindmap !== undefined) target.mindmap = body.mindmap;
      if (body.molecule_3d !== undefined) target.molecule_3d = body.molecule_3d;
      target.match_left = target.title || target.front;
      target.match_right = extractCoreAnswerOnly(target.back);

      await saveStateAsync(state);
      return jsonResponse({ ok: true, card: hydrateLocalCard(target, nowMs) });
    },
  );
})((window.AG = window.AG || {}));
