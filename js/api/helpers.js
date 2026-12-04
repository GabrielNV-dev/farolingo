(function (AG) {
  'use strict';

  function normDeckPath(raw = '') {
    return String(raw || '')
      .split('::')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('::');
  }

  Object.assign(AG, { normDeckPath });
})((window.AG = window.AG || {}));
