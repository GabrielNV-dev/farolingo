(function (AG) {
  'use strict';

  const { addRoute, jsonResponse, saveStateAsync } = AG;

  addRoute(
    ({ pathname, method }) => pathname.startsWith('/api/cards/') && method === 'DELETE',
    async ({ pathname, state }) => {
      const cardId = Number(pathname.split('/')[3]);
      state.cards = state.cards.filter((c) => c.id !== cardId);
      await saveStateAsync(state);
      return jsonResponse({ ok: true });
    },
  );
})((window.AG = window.AG || {}));
