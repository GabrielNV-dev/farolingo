(function (AG) {
  'use strict';

  const { stripLatexToPlainMath } = AG;

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function normalizeText(str = '') {
    return String(str)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[.,;!?'"`()[\]{}]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function levenshteinRatio(s1 = '', s2 = '') {
    if (!s1 && !s2) return 1;
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1;

    const m = s1.length;
    const n = s2.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    const maxLen = Math.max(m, n);
    return (maxLen - dp[m][n]) / maxLen;
  }

  function similarityRatio(a = '', b = '') {
    const rawRatio = levenshteinRatio(normalizeText(a), normalizeText(b));
    if (rawRatio === 1) return 1;
    const plainRatio = levenshteinRatio(
      normalizeText(stripLatexToPlainMath(a)),
      normalizeText(stripLatexToPlainMath(b)),
    );
    return Math.max(rawRatio, plainRatio);
  }

  Object.assign(AG, { shuffleArray, similarityRatio });
})((window.AG = window.AG || {}));
