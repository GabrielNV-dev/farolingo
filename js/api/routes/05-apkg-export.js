(function (AG) {
  'use strict';

  const { addRoute, exportDeckToApkgInBrowser, jsonResponse } = AG;

  addRoute(
    ({ pathname, method }) => pathname.startsWith('/api/export/apkg/') && method === 'GET',
    async ({ pathname, state }) => {
      const deckId = Number(pathname.split('/')[4]);
      const deck = state.decks.find((d) => d.id === deckId);
      if (!deck) return jsonResponse({ error: 'Baralho não encontrado' }, 404);
      const deckCards = state.cards.filter((c) => c.deck_id === deckId);
      const apkgBlob = await exportDeckToApkgInBrowser(deck, deckCards);
      return new Response(apkgBlob, {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
        },
      });
    },
  );
})((window.AG = window.AG || {}));
