(function (AG) {
  'use strict';

  const {
    mergeBrokenMathBlocks,
    repairCorruptedLatexControlChars,
    splitPreservingMath,
    stripHtmlKeepMath,
    stripLatexToPlainMath,
    unwrapAllClozeText,
  } = AG;

  /**
   * Gera automaticamente um laboratório HTML/CSS interativo elegante caso a IA marque
   * `"card_type": "html_interactive"` sem enviar `"html_content"`.
   */
  function buildFallbackInteractiveHtml({
    title = '',
    front = '',
    back = '',
    distractors = [],
    explanation = '',
  } = {}) {
    const esc = (v = '') =>
      String(v || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const cleanBack = stripHtmlKeepMath(back) || 'Confirmar resposta correta';
    const cleanDistractors = (Array.isArray(distractors) ? distractors : [])
      .map((d) => stripHtmlKeepMath(d))
      .filter((d) => d && d.toLowerCase() !== cleanBack.toLowerCase())
      .slice(0, 3);

    const options = [
      { text: cleanBack, correct: true },
      ...cleanDistractors.map((d) => ({ text: d, correct: false })),
    ];
    // Embaralhamento determinístico leve baseado no texto da pergunta
    const shift = (String(front || title).length || 1) % Math.max(1, options.length);
    const rotated = [...options.slice(shift), ...options.slice(0, shift)];

    const buttonsHtml = rotated
      .map(
        (opt, idx) =>
          `<button type="button" class="ag-opt-btn" data-correct="${opt.correct ? 'true' : 'false'}"><span class="ag-badge">${String.fromCharCode(65 + idx)}</span><span>${esc(opt.text)}</span></button>`,
      )
      .join('\n    ');

    const explainHtml = explanation
      ? `<div class="ag-explain" id="ag-explain-box" style="display:none"><strong>🧭 Explicação:</strong> ${esc(stripHtmlKeepMath(explanation))}</div>`
      : '';

    return `<div class="ag-lab-card">
  <style>
    .ag-lab-card { background: linear-gradient(145deg, #f8fafc, #eef2ff); border: 2px solid #c7d2fe; border-radius: 18px; padding: 18px; font-family: Inter, system-ui, sans-serif; color: #0f172a; }
    .ag-lab-q { font-size: 15px; font-weight: 800; color: #1e1b4b; margin: 0 0 14px 0; line-height: 1.55; white-space: pre-line; }
    .ag-opts-grid { display: grid; grid-template-columns: 1fr; gap: 10px; }
    .ag-opt-btn { display: flex; align-items: flex-start; gap: 10px; width: 100%; text-align: left; padding: 12px 14px; border-radius: 14px; border: 2px solid #cbd5e1; background: #ffffff; color: #1e293b; font-size: 14px; font-weight: 700; line-height: 1.5; white-space: pre-line; cursor: pointer; transition: all 0.15s ease; }
    .ag-opt-btn:hover { border-color: #6366f1; background: #f5f3ff; transform: translateY(-1px); }
    .ag-badge { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 8px; background: #e0e7ff; color: #4338ca; font-weight: 800; font-size: 12px; flex-shrink: 0; margin-top: 1px; }
    .ag-explain { margin-top: 14px; padding: 12px 14px; border-radius: 12px; background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; font-size: 13px; line-height: 1.55; white-space: pre-line; }
  </style>
  <div class="ag-lab-q">${esc(stripHtmlKeepMath(front || title || 'Selecione a alternativa correta:'))}</div>
  <div class="ag-opts-grid">
    ${buttonsHtml}
  </div>
  ${explainHtml}
  <script>
    (function() {
      var box = document.getElementById('ag-explain-box');
      document.querySelectorAll('.ag-opt-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          if (btn.getAttribute('data-correct') === 'true' && box) {
            box.style.display = 'block';
          }
        });
      });
    })();
  </script>
</div>`;
  }

  /**
   * Normaliza todos os campos textuais de um cartão (inclusive baralhos já importados no banco!),
   * convertendo `\n` literais em quebras reais sem tocar em HTML interativo/scripts nem LaTeX.
   */
  function normalizeHydratedCardFields(card = null) {
    if (!card || typeof card !== 'object') return card;
    const cleanText = (v) => (typeof v === 'string' ? repairCorruptedLatexControlChars(v) : v);

    const out = {
      ...card,
      title: cleanText(card.title),
      front: cleanText(card.front),
      back: cleanText(card.back),
      explanation: cleanText(card.explanation),
      mnemonic: cleanText(card.mnemonic),
      hint: cleanText(card.hint),
      cloze_sentence: cleanText(card.cloze_sentence),
      cloze_target: cleanText(card.cloze_target),
      match_left: cleanText(card.match_left),
      match_right: cleanText(card.match_right),
      image_caption: cleanText(card.image_caption),
    };

    if (Array.isArray(card.distractors)) {
      out.distractors = card.distractors.map((d) => cleanText(d));
    }
    if (Array.isArray(card.variants)) {
      out.variants = card.variants.map((v) =>
        v && typeof v === 'object'
          ? {
              ...v,
              front: cleanText(v.front),
              back: cleanText(v.back),
              distractors: Array.isArray(v.distractors)
                ? v.distractors.map((d) => cleanText(d))
                : v.distractors,
            }
          : v,
      );
    }
    if (card.mindmap && typeof card.mindmap === 'object') {
      out.mindmap = {
        ...card.mindmap,
        root: cleanText(card.mindmap.root),
        branches: Array.isArray(card.mindmap.branches)
          ? card.mindmap.branches.map((b) => ({
              ...b,
              relation: cleanText(b.relation),
              label: cleanText(b.label),
              subnodes: Array.isArray(b.subnodes) ? b.subnodes.map((s) => cleanText(s)) : [],
            }))
          : [],
      };
    }
    return out;
  }

  /**
   * Caso um card de questão tenha resolução passo a passo de várias linhas em `back`
   * enquanto os `distractors` são de 1 linha curta, extrai a 1ª linha (conclusão direta)
   * para o botão de Múltipla Escolha não entregar o gabarito pelo tamanho!
   * (O passo a passo completo em LaTeX aparece no Frente → Verso e na gaveta de resolução).
   */
  /**
   * Extrai a resposta/conclusão central completa de `back` removendo APENAS etapas numeradas
   * de resolução ("1) ...", "Passo 1...", "Demonstração:") quando existirem, SEM NUNCA cortar
   * o texto com reticências ("…") e preservando quebras `<br>` e fórmulas LaTeX intactas!
   */
  function extractCoreAnswerOnly(back = '') {
    const raw = unwrapAllClozeText(String(back ?? '')).trim();
    if (!raw) return '';
    const hasComplexHtml = /<(?:table|ul|ol|div|svg|img|pre|blockquote)\b/i.test(raw);
    if (hasComplexHtml) return raw;

    if (!/<br\s*\/?>|\n/i.test(raw)) return raw;

    const lines = raw
      .split(/<br\s*\/?>|\n/gi)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length <= 1) return lines[0] || raw;

    const stepLineRegex =
      /^(?:\(?\d+\s*[).:-]\s+|passo\s*\d+\b|etapa\s*\d+\b|resolu[çc][ãa]o\s*:|demonstra[çc][ãa]o\s*:|desenvolvimento\s*:|c[áa]lculo\s*:)/i;

    const firstStepIdx = lines.findIndex((line, idx) => idx > 0 && stepLineRegex.test(line));
    if (firstStepIdx > 0) {
      return lines.slice(0, firstStepIdx).join('\n').replace(/:\s*$/, '').trim();
    }

    return lines.join('\n');
  }

  /**
   * Monta blocos para o modo "Ordenar Blocos" (Word Bank) cobrindo 100% da frase-resposta
   * SEM NUNCA cortar após a 8ª palavra! Em respostas multi-linha, agrupa naturalmente por
   * cláusulas/linhas mantendo todas as fórmulas LaTeX intactas e livres de `\n`.
   */
  function buildCompleteWordBankBlocks(back = '', maxChips = 9) {
    const coreMulti = extractCoreAnswerOnly(back);
    const rawLines = coreMulti
      .split(/\n+/)
      .map((l) => stripHtmlKeepMath(l).trim())
      .filter(Boolean);

    // Se houver várias linhas (ex: casos de Δ ou posição entre raízes), divide cada linha em 1–3 blocos lógicos!
    if (rawLines.length >= 2) {
      const clauseBlocks = [];
      for (const line of rawLines) {
        const lineTokens = mergeBrokenMathBlocks(splitPreservingMath(line));
        if (lineTokens.length <= 4) {
          clauseBlocks.push(lineTokens.join(' '));
        } else {
          const subChunks = Math.min(3, Math.ceil(lineTokens.length / 4));
          const size = Math.ceil(lineTokens.length / subChunks);
          for (let i = 0; i < lineTokens.length; i += size) {
            clauseBlocks.push(lineTokens.slice(i, i + size).join(' '));
          }
        }
      }
      if (clauseBlocks.length <= maxChips) return clauseBlocks;
      const grp = Math.ceil(clauseBlocks.length / maxChips);
      const merged = [];
      for (let i = 0; i < clauseBlocks.length; i += grp) {
        merged.push(clauseBlocks.slice(i, i + grp).join(' '));
      }
      return merged;
    }

    const corePlain = stripHtmlKeepMath(coreMulti);
    const tokens = mergeBrokenMathBlocks(splitPreservingMath(corePlain));
    if (tokens.length <= maxChips) return tokens;

    const groupSize = Math.ceil(tokens.length / maxChips);
    const grouped = [];
    for (let i = 0; i < tokens.length; i += groupSize) {
      grouped.push(tokens.slice(i, i + groupSize).join(' '));
    }
    return grouped;
  }

  /**
   * Detecta se um cartão é um exercício prático de cálculo / determinação de parâmetro numérico
   * (ex: resolver valores de $m$ numa inequação específica, ou cartão com passo a passo `1) ... 2) ...`),
   * evitando jogá-lo sem contexto numa rodada rápida de Combinar Pares!
   */
  function isCalculationExerciseCard(card = {}) {
    if (!card) return false;
    if (Boolean(card.is_question)) return true;
    if (Array.isArray(card.variants) && card.variants.length > 0) return true;

    const tags = Array.isArray(card.tags) ? card.tags.map((t) => String(t).toLowerCase()) : [];
    if (
      tags.some((t) =>
        /^(questao-pratica|questao|pratica|valores-dinamicos|calculo|exercicio)/.test(t),
      )
    ) {
      return true;
    }

    const title = unwrapAllClozeText(String(card.title || '')).trim();
    const front = unwrapAllClozeText(String(card.front || '')).trim();
    const back = unwrapAllClozeText(String(card.back || '')).trim();
    const coreRight = stripLatexToPlainMath(extractCoreAnswerOnly(back)).trim();

    // Possui etapas numeradas de resolução ("1) ...", "2) ...") no verso
    if (/(?:^|<br\s*\/?>|\n)\s*\(?\d+[).]\s+/i.test(back)) {
      return true;
    }

    // Enunciado pede cálculo/determinação específica com números ou resposta reduzida a valor/intervalo numérico ($m < -2$, $-6 < m < 6$, $x = 5$)
    const asksCalculation =
      /\b(calcule|determine|resolva|encontre|ache\s+o\s+valor|qual\s+[ée]\s+o\s+valor|para\s+quais?\s+valores?|obtenha\s+o\s+intervalo)/i.test(
        front,
      ) || /^(pr[áa]tica|quest[ãa]o|exerc[íi]cio|desafio|par[âa]metro\s+para\b)/i.test(title);

    const isBareNumericOrParamResult =
      coreRight.length > 0 &&
      coreRight.length <= 28 &&
      /\d/.test(coreRight) &&
      !/[A-Za-zÀ-ÿ]{4,}/.test(coreRight);

    if (asksCalculation || isBareNumericOrParamResult) {
      return true;
    }

    return false;
  }

  /**
   * Resolve rótulos completos e COM CONTEXTO TOTAL para o modo Combinar Pares (`match_pairs`),
   * substituindo títulos vagos ("Entre ou fora das raízes") pela pergunta completa (`front`)!
   */
  function resolvePairLabels(card = {}) {
    const cleanFront = unwrapAllClozeText(String(card?.front || '')).trim();
    const cleanTitle = unwrapAllClozeText(String(card?.title || '')).trim();
    const rawLeft = unwrapAllClozeText(String(card?.match_left || '')).trim();

    const isLeftTruncated = !rawLeft || /…$|\.\.\.$/.test(rawLeft);
    const frontHasExtraMath = /[$\\^_=<>]/.test(cleanFront) && !/[$\\^_=<>]/.test(rawLeft);
    const leftIsShortGenericHeader =
      cleanFront &&
      rawLeft === cleanTitle &&
      (cleanFront.endsWith('?') || rawLeft.split(/\s+/).length <= 6);

    const useFullFrontOnLeft =
      Boolean(cleanFront) &&
      (isLeftTruncated ||
        frontHasExtraMath ||
        leftIsShortGenericHeader ||
        isCalculationExerciseCard(card));

    const left = useFullFrontOnLeft
      ? cleanFront
      : rawLeft || cleanFront || cleanTitle || 'Conceito';

    const rawRight = unwrapAllClozeText(String(card?.match_right || '')).trim();
    const isRightTruncatedOrDirty =
      !rawRight || /…$|\.\.\.$/.test(rawRight) || /\s1\)\s+\S/.test(rawRight);
    const right = isRightTruncatedOrDirty
      ? extractCoreAnswerOnly(card?.back || rawRight)
      : extractCoreAnswerOnly(rawRight);

    return { left, right };
  }

  Object.assign(AG, {
    buildCompleteWordBankBlocks,
    buildFallbackInteractiveHtml,
    extractCoreAnswerOnly,
    isCalculationExerciseCard,
    normalizeHydratedCardFields,
    resolvePairLabels,
  });
})((window.AG = window.AG || {}));
