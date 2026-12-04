(function (AG) {
  'use strict';

  const {
    addRoute,
    cleanNotionMarkdown,
    generateStructuredCardsFromInput,
    jsonResponse,
    saveStateAsync,
    truncatePreservingMath,
    tryParseAiGeneratedPack,
  } = AG;

  addRoute(
    ({ pathname, method }) => pathname === '/api/autogenerate' && method === 'POST',
    async ({ body, nowMs, state }) => {
      const aiPack = tryParseAiGeneratedPack(body.rawText);
      const cleaned = aiPack ? body.rawText : cleanNotionMarkdown(body.rawText);
      const finalTitle =
        (body.title || '').trim() || aiPack?.deckMeta?.title || 'Novo Estudo Automático';
      const generated = aiPack
        ? aiPack.cards
        : generateStructuredCardsFromInput(cleaned, finalTitle);

      if (generated.length === 0) {
        return jsonResponse({ error: 'Cole o JSON da IA ou pelo menos 2 frases/definições.' }, 400);
      }
      if (body.previewOnly) {
        return jsonResponse({
          ok: true,
          isAiPack: Boolean(aiPack),
          deckMeta: aiPack?.deckMeta || null,
          coverageSummary: aiPack?.coverageSummary || [],
          cards: generated,
        });
      }

      let deckId = body.deckId ? Number(body.deckId) : null;
      if (!deckId) {
        deckId = state.nextDeckId++;
        state.decks.push({
          id: deckId,
          slug: `auto-${nowMs}`,
          title: finalTitle,
          description: aiPack?.deckMeta?.description || 'Gerado automaticamente no AnkiGuia',
          category: aiPack?.deckMeta?.category || 'Personalizado',
          icon: aiPack?.deckMeta?.icon || body.icon || '🧠',
          color: aiPack?.deckMeta?.color || body.color || '#6366f1',
          unit_order: state.decks.length + 1,
          crowns: 0,
          created_at: nowMs,
        });
      }
      for (const c of generated) {
        state.cards.push({
          ...c,
          id: state.nextCardId++,
          deck_id: deckId,
          suspended: false,
          taught: c.card_type === 'html_interactive',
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
      return jsonResponse({
        ok: true,
        isAiPack: Boolean(aiPack),
        deckId,
        createdCount: generated.length,
        coverageSummary: aiPack?.coverageSummary || [],
        cards: generated,
      });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname === '/api/html-cards' && method === 'POST',
    async ({ body, nowMs, state }) => {
      let deckId = body.deckId ? Number(body.deckId) : null;
      if (!deckId && body.newDeckTitle) {
        deckId = state.nextDeckId++;
        state.decks.push({
          id: deckId,
          slug: `html-${nowMs}`,
          title: String(body.newDeckTitle).trim(),
          description: 'Arquivos HTML/CSS interativos personalizados',
          category: String(body.newDeckTitle).includes('::')
            ? String(body.newDeckTitle).split('::')[0].trim()
            : 'HTML Interativo',
          icon: '🧩',
          color: '#ec4899',
          unit_order: state.decks.length + 1,
          crowns: 0,
          created_at: nowMs,
        });
      } else if (!deckId) {
        deckId = state.decks[0]?.id;
        if (!deckId) {
          deckId = state.nextDeckId++;
          state.decks.push({
            id: deckId,
            slug: `html-${nowMs}`,
            title: '🧩 Módulos HTML/CSS',
            description: 'Arquivos interativos',
            category: 'HTML Interativo',
            icon: '🧩',
            color: '#ec4899',
            unit_order: state.decks.length + 1,
            crowns: 0,
            created_at: nowMs,
          });
        }
      }
      const cardId = state.nextCardId++;
      state.cards.push({
        id: cardId,
        deck_id: deckId,
        card_type: 'html_interactive',
        title: body.title || 'Módulo HTML/CSS',
        front: body.front || 'Complete a atividade interativa abaixo:',
        back: body.back || body.title || 'Concluído',
        match_left: truncatePreservingMath(body.title || 'HTML', 45),
        match_right: truncatePreservingMath(body.back || 'Exercício interativo HTML/CSS', 65),
        explanation: body.explanation || 'Módulo HTML/CSS agendado pelo FSRS.',
        hint: body.hint || 'Interaja diretamente com os controles da tela.',
        html_content: body.html_content || '',
        css_content: body.css_content || '',
        js_content: body.js_content || '',
        image_url: '',
        image_caption: '',
        distractors: [],
        word_bank: { correctBlocks: [], distractorBlocks: [] },
        tags: ['html-custom'],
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
      await saveStateAsync(state);
      return jsonResponse({ ok: true, cardId, deckId });
    },
  );

  addRoute(
    ({ pathname, method }) => pathname.startsWith('/api/html-cards/') && method === 'PUT',
    async ({ pathname, body, state }) => {
      const cardId = Number(pathname.split('/')[3]);
      const target = state.cards.find((c) => c.id === cardId);
      if (!target) return jsonResponse({ error: 'Não encontrado' }, 404);
      if (body.title !== undefined) target.title = String(body.title);
      if (body.front !== undefined) target.front = String(body.front);
      if (body.back !== undefined) target.back = String(body.back);
      if (body.explanation !== undefined) target.explanation = String(body.explanation);
      if (body.hint !== undefined) target.hint = String(body.hint);
      if (body.html_content !== undefined) target.html_content = String(body.html_content);
      if (body.css_content !== undefined) target.css_content = String(body.css_content);
      if (body.js_content !== undefined) target.js_content = String(body.js_content);
      await saveStateAsync(state);
      return jsonResponse({ ok: true });
    },
  );
})((window.AG = window.AG || {}));
