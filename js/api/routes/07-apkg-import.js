(function (AG) {
  'use strict';

  const { addRoute, importApkgInBrowser, jsonResponse, saveStateAsync } = AG;

  // Importação .apkg 100% no navegador via SQLite WebAssembly!
  addRoute(
    ({ pathname, method }) => pathname === '/api/import/apkg' && method === 'POST',
    async ({ options, nowMs, state }) => {
      try {
        const formData = options.body;
        const file = formData?.get ? formData.get('file') : null;
        if (!file) return jsonResponse({ error: 'Arquivo .apkg não encontrado.' }, 400);
        const buf = await file.arrayBuffer();
        const parsed = await importApkgInBrowser(buf, file.name.replace(/\.apkg$/i, ''));

        const deckIdByPath = {};
        function getOrMakeSubdeck(rawPath) {
          const cleanPath = String(rawPath || parsed.title || 'Importado Anki')
            .split('::')
            .map((s) => s.trim())
            .filter(Boolean)
            .join('::');
          if (deckIdByPath[cleanPath]) return deckIdByPath[cleanPath];
          const id = state.nextDeckId++;
          state.decks.push({
            id,
            slug: `apkg-${nowMs}-${Object.keys(deckIdByPath).length}`,
            title: cleanPath,
            description: parsed.description,
            category: cleanPath.includes('::') ? cleanPath.split('::')[0] : 'Importado Anki',
            icon: '📦',
            color: '#0ea5e9',
            unit_order: state.decks.length + 1,
            crowns: 0,
            created_at: nowMs,
          });
          deckIdByPath[cleanPath] = id;
          return id;
        }

        for (const c of parsed.cards) {
          const targetId = getOrMakeSubdeck(c.deck_path || parsed.title);
          state.cards.push({
            ...c,
            id: state.nextCardId++,
            deck_id: targetId,
            suspended: false,
            taught: false,
            due_ms: nowMs,
            last_review_ms: 0,
            leeched: false,
          });
        }
        await saveStateAsync(state);
        return jsonResponse({
          ok: true,
          deckId: Object.values(deckIdByPath)[0] || null,
          title: parsed.title,
          importedCount: parsed.cards.length,
        });
      } catch (err) {
        return jsonResponse({ error: err.message || 'Erro ao abrir .apkg no navegador.' }, 400);
      }
    },
  );
})((window.AG = window.AG || {}));
