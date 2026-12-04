(function (AG) {
  'use strict';

  const { addRoute, jsonResponse, saveStateAsync } = AG;

  addRoute(
    ({ pathname, method }) => pathname === '/api/occlusion-cards' && method === 'POST',
    async ({ body, nowMs, state }) => {
      const incoming = Array.isArray(body.cards) ? body.cards : [];
      if (incoming.length === 0) {
        return jsonResponse({ error: 'Desenhe pelo menos 1 caixa de oclusão.' }, 400);
      }
      let deckId = body.deckId ? Number(body.deckId) : null;
      if (!deckId) {
        deckId = state.nextDeckId++;
        state.decks.push({
          id: deckId,
          slug: `occlusion-${nowMs}`,
          title: body.newDeckTitle || '🖼️ Oclusão de Imagem Interativa',
          description: 'Cartões visuais gerados com Oclusão de Imagem',
          category: 'Oclusão de Imagem',
          icon: '🖼️',
          color: '#ec4899',
          unit_order: state.decks.length + 1,
          crowns: 0,
          created_at: nowMs,
        });
      }
      for (const c of incoming) {
        state.cards.push({
          id: state.nextCardId++,
          deck_id: deckId,
          card_type: 'html_interactive',
          title: c.title || 'Oclusão de Imagem',
          front: c.front || 'Identifique o rótulo destacado:',
          back: c.back || 'Rótulo revelado',
          match_left: (c.title || 'Oclusão').slice(0, 50),
          match_right: (c.back || 'Rótulo').slice(0, 65),
          explanation: c.explanation || 'Oclusão de imagem ativa no FSRS-5.',
          mnemonic: '',
          hint: c.hint || 'Pense no nome antes de clicar para revelar!',
          html_content: c.html_content || '',
          css_content: c.css_content || '',
          js_content: c.js_content || '',
          image_url: '',
          image_caption: '',
          distractors: [],
          word_bank: { correctBlocks: [], distractorBlocks: [] },
          tags: c.tags || ['oclusao-imagem', 'visual'],
          suspended: false,
          taught: true,
          state: 'new',
          stability: 0,
          difficulty: 5,
          ease_factor: 2.5,
          interval_days: 0,
          due_ms: nowMs,
          last_review_ms: 0,
          reps: 0,
          lapses: 0,
        });
      }
      await saveStateAsync(state);
      return jsonResponse({ ok: true, deckId, createdCount: incoming.length });
    },
  );
})((window.AG = window.AG || {}));
