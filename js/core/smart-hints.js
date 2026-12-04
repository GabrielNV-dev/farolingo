(function (AG) {
  'use strict';

  const {
    extractCoreAnswerOnly,
    mergeBrokenMathBlocks,
    splitPreservingMath,
    stripHtmlKeepMath,
    stripLatexToPlainMath,
    unwrapAllClozeText,
  } = AG;

  /**
   * Gera dicas pedagógicas reais e progressivas (Nível 1 e Nível 2) para qualquer cartão,
   * ignorando placeholders genéricos e sem quebrar fórmulas LaTeX ao meio!
   */
  function deriveCardSmartHint(card = {}, level = 1) {
    if (!card) return 'Analise as palavras-chave da pergunta e compare a estrutura de cada opção!';

    const genericHintRegex =
      /(?:lembre|pense)\s+(?:da|na)\s+(?:rela[çc][ãa]o|express[ãa]o)\s+matem[áa]tica\s+principal|siga as instru[çc][õo]es visuais|come[çc]a com\s*"\s*[$\\]/i;

    const clues = [];
    const rawHint = unwrapAllClozeText(String(card.hint || '')).trim();
    if (rawHint && !genericHintRegex.test(rawHint)) {
      clues.push(rawHint);
    }

    const rawMnemonic = unwrapAllClozeText(String(card.mnemonic || '')).trim();
    if (rawMnemonic && !clues.includes(rawMnemonic)) {
      clues.push(`🧠 Mnemônico: ${rawMnemonic}`);
    }

    // Se o verso tiver passo a passo numerado ("1) ..."), o Passo 1 é uma excelente pista sem entregar o resultado final!
    const backLines = unwrapAllClozeText(String(card.back || ''))
      .split(/<br\s*\/?>|\n/gi)
      .map((l) => l.trim())
      .filter(Boolean);
    const firstStepLine = backLines.find(
      (l, i) => i > 0 && /^(?:\(?\d+\s*[).:-]\s+|passo\s*1\b)/i.test(l),
    );
    if (firstStepLine) {
      clues.push(`🧭 Ponto de partida (${firstStepLine})`);
    }

    // Se houver explicação conceitual, mascara a resposta direta caso seja curta
    const coreAnswer = stripHtmlKeepMath(extractCoreAnswerOnly(card.back || ''));
    const rawExplanation = unwrapAllClozeText(String(card.explanation || '')).trim();
    if (rawExplanation && rawExplanation.length > coreAnswer.length + 12) {
      let maskedExp = rawExplanation;
      if (coreAnswer.length >= 2 && coreAnswer.length <= 45) {
        const escaped = coreAnswer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        maskedExp = maskedExp.replace(new RegExp(escaped, 'gi'), '[ ... ]');
      }
      // Se a explicação era apenas "Título: resposta.", evita repetir se ficou vazia
      const colonPos = maskedExp.indexOf(':');
      const usefulPart =
        colonPos > 0 && colonPos < 50 ? maskedExp.slice(colonPos + 1).trim() : maskedExp;
      if (usefulPart && usefulPart !== '[ ... ].' && usefulPart !== '[ ... ]') {
        clues.push(`💡 Pista conceitual: ${usefulPart}`);
      }
    }

    // Pista estrutural segura para LaTeX (mostra o 1º bloco/token completo sem partir cifrões!)
    const safeTokens = mergeBrokenMathBlocks(splitPreservingMath(coreAnswer));
    if (safeTokens.length > 1) {
      const previewCount = Math.min(2, Math.ceil(safeTokens.length / 3));
      clues.push(
        `🔎 Início da resposta: ${safeTokens.slice(0, previewCount).join(' ')} … (${safeTokens.length} termos no total)`,
      );
    } else if (safeTokens.length === 1 && safeTokens[0]) {
      const single = safeTokens[0];
      if (/^\$.*\$$/.test(single)) {
        clues.push(
          `🔎 A resposta é uma expressão matemática curta (${stripLatexToPlainMath(single).length} caracteres). Observe sinais e índices!`,
        );
      } else {
        const prefixLen = Math.max(1, Math.min(4, Math.floor(single.length / 2)));
        clues.push(`🔎 Começa com "${single.slice(0, prefixLen)}…" (${single.length} letras).`);
      }
    }

    if (clues.length === 0) {
      return 'Compare com calma o sinal, a condição do enunciado e a relação principal do tópico!';
    }

    const idx = Math.min(Math.max(0, level - 1), clues.length - 1);
    return clues[idx];
  }

  function extractQuizAnswerSummary(back = '', distractors = []) {
    const raw = unwrapAllClozeText(String(back ?? '')).trim();
    if (!raw) return '';
    const hasMultiLine = /<br\s*\/?>|\n/i.test(raw);
    if (!hasMultiLine) return raw;

    // Se os distratores também forem multi-linha, mantém 100% igual (normalizando <br> simples para \n)
    if (
      Array.isArray(distractors) &&
      distractors.some((d) => /<br\s*\/?>|\n/i.test(unwrapAllClozeText(String(d || ''))))
    ) {
      return /<(?:table|ul|ol|div|svg|img|pre)\b/i.test(raw)
        ? raw
        : raw
            .split(/<br\s*\/?>|\n/gi)
            .map((l) => l.trim())
            .filter(Boolean)
            .join('\n');
    }

    // Remove APENAS etapas numeradas de resolução passo a passo ("1) ...", "2) ..."),
    // preservando listas, casos e teoremas completos sem nunca cortar metade da resposta!
    return extractCoreAnswerOnly(raw);
  }

  Object.assign(AG, { deriveCardSmartHint, extractQuizAnswerSummary });
})((window.AG = window.AG || {}));
