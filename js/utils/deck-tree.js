(function (AG) {
  'use strict';

  /**
   * Construtor de Árvore Infinita de Pastas, Subpastas e Sub-subpastas estilo Anki (`Pasta::Subpasta::Subsubpasta`).
   */
  function normalizeFolderPath(raw = '') {
    return String(raw || '')
      .split('::')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('::');
  }

  function formatFolderBreadcrumb(raw = '') {
    return normalizeFolderPath(raw).split('::').join(' › ');
  }

  function getDeckLeafName(raw = '') {
    const parts = normalizeFolderPath(raw).split('::').filter(Boolean);
    return parts[parts.length - 1] || raw;
  }

  function getDeckParentFolder(raw = '') {
    const parts = normalizeFolderPath(raw).split('::').filter(Boolean);
    if (parts.length <= 1) return '';
    return parts.slice(0, -1).join('::');
  }

  /**
   * Extrai todos os caminhos de pastas e subpastas existentes para seletores rápidos.
   */
  function extractAllFolderPaths(decks = []) {
    const set = new Set();
    for (const d of decks) {
      const parts = normalizeFolderPath(d.title).split('::').filter(Boolean);
      for (let i = 1; i <= parts.length; i++) {
        // Inclui prefixos de pastas e também baralhos que podem virar pastas-pai (igual ao Anki!)
        if (i < parts.length || parts.length >= 1) {
          set.add(parts.slice(0, i).join('::'));
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  /**
   * Constrói uma árvore recursiva de nós:
   * Cada nó pode ter `deck` (baralho direto naquele nível), `children` (subpastas/subbaralhos)
   * e estatísticas agregadas de toda a ramificação!
   */
  function buildDeckHierarchyTree(decks = []) {
    const rootMap = new Map();

    function getOrCreateNode(map, segmentName, fullPath, depth) {
      if (!map.has(segmentName)) {
        map.set(segmentName, {
          name: segmentName,
          fullPath,
          depth,
          deck: null,
          childrenMap: new Map(),
        });
      }
      return map.get(segmentName);
    }

    for (const d of decks) {
      const parts = normalizeFolderPath(d.title).split('::').filter(Boolean);
      if (parts.length === 0) continue;

      let currentMap = rootMap;
      let currentPath = '';
      let lastNode = null;

      parts.forEach((seg, idx) => {
        currentPath = currentPath ? `${currentPath}::${seg}` : seg;
        lastNode = getOrCreateNode(currentMap, seg, currentPath, idx);
        currentMap = lastNode.childrenMap;
      });

      if (lastNode) {
        lastNode.deck = d;
      }
    }

    function finalizeNode(node) {
      const children = Array.from(node.childrenMap.values()).map(finalizeNode);
      const ownDeckIds = node.deck ? [node.deck.id] : [];
      const allDeckIds = [...ownDeckIds, ...children.flatMap((ch) => ch.allDeckIds)];

      const totalCards =
        (node.deck?.totalCards || 0) + children.reduce((s, ch) => s + ch.totalCards, 0);
      const newCount = (node.deck?.newCount || 0) + children.reduce((s, ch) => s + ch.newCount, 0);
      const dueCount = (node.deck?.dueCount || 0) + children.reduce((s, ch) => s + ch.dueCount, 0);
      const suspendedCount =
        (node.deck?.suspendedCount || 0) + children.reduce((s, ch) => s + ch.suspendedCount, 0);
      const htmlCount =
        (node.deck?.htmlCount || 0) + children.reduce((s, ch) => s + ch.htmlCount, 0);
      const learnedCount =
        (node.deck?.learnedCount || 0) + children.reduce((s, ch) => s + ch.learnedCount, 0);
      const studiedCount =
        (node.deck?.studiedCount || 0) + children.reduce((s, ch) => s + (ch.studiedCount || 0), 0);
      const masteryPercent = totalCards > 0 ? Math.round((learnedCount / totalCards) * 100) : 0;
      const isFullyReviewed = totalCards > 0 && newCount === 0 && dueCount === 0;

      const lastReviewMs = Math.max(
        Number(node.deck?.lastReviewMs || 0),
        ...children.map((ch) => Number(ch.lastReviewMs || 0)),
      );

      const candidateNextDues = [node.deck?.nextDueMs, ...children.map((ch) => ch.nextDueMs)]
        .map((x) => Number(x || 0))
        .filter((x) => x > 0);
      const nextDueMs =
        dueCount > 0
          ? Date.now()
          : candidateNextDues.length > 0
            ? Math.min(...candidateNextDues)
            : null;

      return {
        name: node.name,
        fullPath: node.fullPath,
        depth: node.depth,
        deck: node.deck,
        isFolder: children.length > 0,
        children,
        allDeckIds,
        totalCards,
        newCount,
        dueCount,
        suspendedCount,
        htmlCount,
        learnedCount,
        studiedCount,
        isFullyReviewed,
        lastReviewMs,
        nextDueMs,
        masteryPercent,
      };
    }

    return Array.from(rootMap.values()).map(finalizeNode);
  }

  /**
   * Formata a data/hora da próxima revisão agendada pelo FSRS em português amigável.
   */
  function formatFutureDueHuman(nextDueMs, nowMs = Date.now()) {
    const ts = Number(nextDueMs || 0);
    if (!ts) return '';
    const diffMs = ts - nowMs;
    if (diffMs <= 30_000) return 'agora mesmo';

    const dueDate = new Date(ts);
    const nowDate = new Date(nowMs);
    const hhmm = dueDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const ddmm = dueDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

    const diffMin = Math.round(diffMs / 60_000);
    if (diffMin < 60) {
      return `em ${Math.max(1, diffMin)} min (${hhmm})`;
    }

    const startOfToday = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
    ).getTime();
    const startOfDueDay = new Date(
      dueDate.getFullYear(),
      dueDate.getMonth(),
      dueDate.getDate(),
    ).getTime();
    const calendarDays = Math.round((startOfDueDay - startOfToday) / 86_400_000);

    if (calendarDays === 0) {
      return `hoje às ${hhmm}`;
    }
    if (calendarDays === 1) {
      return `amanhã (${ddmm})`;
    }
    if (calendarDays < 30) {
      return `em ${calendarDays} dias (${ddmm})`;
    }
    const months = Math.max(1, Math.round(calendarDays / 30));
    return `em ~${months} ${months === 1 ? 'mês' : 'meses'} (${ddmm})`;
  }

  /**
   * Formata quando o baralho foi revisado pela última vez.
   */
  function formatLastReviewedHuman(lastReviewMs, nowMs = Date.now()) {
    const ts = Number(lastReviewMs || 0);
    if (!ts) return '';
    const diffMs = Math.max(0, nowMs - ts);
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 2) return 'Revisado agora';
    if (diffMin < 60) return `Revisado há ${diffMin} min`;

    const revDate = new Date(ts);
    const nowDate = new Date(nowMs);
    const startToday = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
    ).getTime();
    const startRev = new Date(
      revDate.getFullYear(),
      revDate.getMonth(),
      revDate.getDate(),
    ).getTime();
    const daysAgo = Math.round((startToday - startRev) / 86_400_000);

    if (daysAgo === 0) return 'Revisado hoje';
    if (daysAgo === 1) return 'Revisado ontem';
    return `Revisado há ${daysAgo} dias`;
  }

  Object.assign(AG, {
    buildDeckHierarchyTree,
    extractAllFolderPaths,
    formatFolderBreadcrumb,
    formatFutureDueHuman,
    formatLastReviewedHuman,
    getDeckLeafName,
    getDeckParentFolder,
    normalizeFolderPath,
  });
})((window.AG = window.AG || {}));
