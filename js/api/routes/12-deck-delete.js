(function (AG) {
  'use strict';

  const { addRoute, jsonResponse, saveStateAsync } = AG;

  addRoute(
    ({ pathname, method }) => pathname.startsWith('/api/decks/') && method === 'DELETE',
    async ({ pathname, state }) => {
      const deckId = Number(pathname.split('/')[3]);
      state.cards = state.cards.filter((c) => c.deck_id !== deckId);
      state.decks = state.decks.filter((d) => d.id !== deckId);
      await saveStateAsync(state);
      return jsonResponse({ ok: true });
    },
  );
})((window.AG = window.AG || {}));
