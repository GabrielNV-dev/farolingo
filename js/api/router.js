(function (AG) {
  'use strict';

  const { jsonResponse, loadStateAsync } = AG;

  /** Rotas registradas pelos arquivos em js/api/routes, avaliadas na ordem de registro. */
  const routes = [];

  function addRoute(match, handle) {
    routes.push({ match, handle });
  }

  async function handleApiRequest(urlStr, options = {}) {
    const url = new URL(urlStr, 'http://localhost');
    const context = {
      url,
      options,
      pathname: url.pathname,
      method: (options.method || 'GET').toUpperCase(),
      body: options.body && typeof options.body === 'string' ? JSON.parse(options.body) : {},
      nowMs: Date.now(),
      state: await loadStateAsync(),
    };
    const route = routes.find((r) => r.match(context));
    return route ? route.handle(context) : jsonResponse({ error: 'Rota não encontrada.' }, 404);
  }

  /** Faz com que fetch('/api/...') seja atendido aqui mesmo, no navegador, sem servidor. */
  function setupLocalApi() {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      const urlStr = typeof input === 'string' ? input : input?.url || '';
      return urlStr.startsWith('/api/')
        ? handleApiRequest(urlStr, init)
        : originalFetch(input, init);
    };
  }

  Object.assign(AG, { addRoute, setupLocalApi });
})((window.AG = window.AG || {}));
