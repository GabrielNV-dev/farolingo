(function (AG) {
  'use strict';

  const { extractCoreAnswerOnly, parseClozeSegments, splitPreservingMath, truncatePreservingMath } =
    AG;

  const STOPWORDS_PT = new Set([
    'para',
    'como',
    'mais',
    'pelo',
    'pela',
    'pelos',
    'pelas',
    'isso',
    'isto',
    'este',
    'esta',
    'esse',
    'essa',
    'entre',
    'sobre',
    'quando',
    'onde',
    'qual',
    'quais',
    'porque',
    'sendo',
    'foram',
    'seria',
    'muito',
    'todos',
    'todas',
    'cada',
    'após',
    'antes',
    'durante',
    'através',
    'também',
    'assim',
    'então',
    'pode',
    'podem',
    'fazer',
    'feito',
    'uma',
    'uns',
    'umas',
    'dos',
    'das',
    'nos',
    'nas',
  ]);

  function stripHtmlTags(str = '') {
    return String(str)
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenizeWords(text = '') {
    return String(text)
      .replace(/[.,;!?()"“”[\]{}]/g, ' ')
      .split(/\s+/)
      .map((w) => w.trim())
      .filter(Boolean);
  }

  function buildMnemonic(term, answer) {
    const cleanTerm = stripHtmlTags(term).trim();
    const cleanAns = stripHtmlTags(answer).trim();
    const words = tokenizeWords(cleanAns).filter((w) => w.length >= 3);
    if (words.length >= 3) {
      const initials = words
        .slice(0, 4)
        .map((w) => w[0].toUpperCase())
        .join('·');
      return `Dica de memória: conecte "${cleanTerm.slice(0, 32)}" às iniciais chave [${initials}] (${words
        .slice(0, 3)
        .join(', ')}).`;
    }
    return `Associação rápida: sempre que pensar em "${cleanTerm.slice(0, 35)}", lembre-se da ideia central "${cleanAns.slice(0, 45)}".`;
  }

  function buildClozeFromPair(term, answer) {
    const cleanAns = stripHtmlTags(answer).trim();
    const words = tokenizeWords(cleanAns);
    if (words.length <= 4) {
      return {
        sentence: `${stripHtmlTags(term)} corresponde a {{c1::${cleanAns}}}.`,
        target: cleanAns,
      };
    }
    // Escolhe palavra-chave relevante na resposta para virar lacuna
    const candidate =
      words.find((w) => w.length >= 5 && !STOPWORDS_PT.has(w.toLowerCase())) ||
      words[Math.floor(words.length / 2)];
    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const replaced = cleanAns.replace(new RegExp(`\\b${escaped}\\b`), `{{c1::${candidate}}}`);
    if (replaced.includes('{{c1::')) {
      return {
        sentence: `${stripHtmlTags(term)}: ${replaced}`,
        target: candidate,
      };
    }
    return {
      sentence:
        `${stripHtmlTags(term)} -> {{c1::${words.slice(0, 3).join(' ')}}} ${words.slice(3).join(' ')}`.trim(),
      target: words.slice(0, 3).join(' '),
    };
  }

  function buildWordBank(answer, poolWords = []) {
    const cleanAns = stripHtmlTags(answer).trim();
    const rawTokens = splitPreservingMath(cleanAns);

    // Se a resposta for muito longa, agrupa em blocos curtos (2-3 palavras) estilo Duolingo!
    let answerBlocks = [];
    if (rawTokens.length <= 8) {
      answerBlocks = rawTokens;
    } else {
      const trimmed = rawTokens.slice(0, 12);
      for (let i = 0; i < trimmed.length; i += 2) {
        answerBlocks.push(trimmed.slice(i, i + 2).join(' '));
      }
    }

    const distractors = poolWords
      .filter(
        (w) => w && w.length >= 3 && !answerBlocks.some((b) => b.toLowerCase() === w.toLowerCase()),
      )
      .slice(0, 4);

    const fallbackDistractors = ['porém', 'nunca', 'apenas', 'inverso', 'externo', 'opcional'];
    while (distractors.length < 3) {
      const next = fallbackDistractors[distractors.length];
      if (!answerBlocks.includes(next)) distractors.push(next);
      else break;
    }

    return {
      correctBlocks: answerBlocks,
      distractorBlocks: distractors.slice(0, 3),
    };
  }

  /**
   * Extrai pares estruturados de texto livre, resumos, Markdown, Anki Cloze ou HTML
   */
  function generateStructuredCardsFromInput(rawInput = '', topicTitle = 'Meu Estudo') {
    const input = String(rawInput || '').trim();
    if (!input) return [];

    const extractedPairs = [];

    // 1. Se contiver HTML estruturado (<tr>, <dt>/<dd>, <li data-...>, .card)
    if (/<(table|dl|section|article|div|li|h2|h3)/i.test(input)) {
      // Extrai pares <tr><td>A</td><td>B</td></tr>
      const rowRegex =
        /<tr[^>]*>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let m;
      while ((m = rowRegex.exec(input)) !== null) {
        const k = stripHtmlTags(m[1]);
        const v = stripHtmlTags(m[2]);
        if (k && v && k.toLowerCase() !== 'termo' && k.toLowerCase() !== 'conceito') {
          extractedPairs.push({ term: k, definition: v });
        }
      }
      // Extrai pares <dt>A</dt><dd>B</dd>
      const dlRegex = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
      while ((m = dlRegex.exec(input)) !== null) {
        const k = stripHtmlTags(m[1]);
        const v = stripHtmlTags(m[2]);
        if (k && v) extractedPairs.push({ term: k, definition: v });
      }
    }

    const lines = input
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i].replace(/^[-*•\d.)]+\s*/, '').trim();
      if (!rawLine || rawLine.startsWith('#')) continue;

      // 2. Sintaxe Cloze nativa do Anki com chaves LaTeX balanceadas: "Em repouso, {{c1::$\vec{v} = 0$}}"
      const clozeSegs = parseClozeSegments(rawLine);
      const firstCloze = clozeSegs.find((s) => s.type === 'cloze');
      if (firstCloze) {
        const answer = firstCloze.answer.trim();
        const hint = firstCloze.hint ? ` (${firstCloze.hint.trim()})` : '';
        const question = clozeSegs
          .map((s) => (s.type === 'cloze' ? `_____${hint}` : s.value))
          .join('');
        extractedPairs.push({
          term: `Complete a lacuna: ${question}`,
          definition: answer,
          customCloze: rawLine,
          isDirectQuestion: true,
        });
        continue;
      }

      // 3. Pergunta e Resposta na mesma linha ou linha seguinte: "O que é X? É Y"
      if (rawLine.includes('?')) {
        const qIdx = rawLine.indexOf('?');
        const qPart = rawLine.slice(0, qIdx + 1).trim();
        const aPart = rawLine
          .slice(qIdx + 1)
          .replace(/^[-:—–>\s]+/, '')
          .trim();
        if (aPart.length >= 2) {
          extractedPairs.push({ term: qPart, definition: aPart, isDirectQuestion: true });
          continue;
        } else if (i + 1 < lines.length && !lines[i + 1].includes('?')) {
          const nextLine = lines[i + 1].replace(/^(R:|Resp:|Resposta:|-)\s*/i, '').trim();
          if (nextLine) {
            extractedPairs.push({ term: qPart, definition: nextLine, isDirectQuestion: true });
            i += 1;
            continue;
          }
        }
      }

      // 4. Formato "Termo: Definição", "**Termo** - Definição", "Termo = Definição", "Termo -> Definição"
      const sepMatch = rawLine.match(
        /^\*{0,2}([^:=\-—–>|]{2,70}?)\*{0,2}\s*(?::|->|=>|\s-\s|\s—\s|\s–\s|=|\||\t)\s*(.{3,})$/,
      );
      if (sepMatch) {
        const term = stripHtmlTags(sepMatch[1])
          .replace(/^\*+|\*+$/g, '')
          .trim();
        const def = stripHtmlTags(sepMatch[2])
          .replace(/^\*+|\*+$/g, '')
          .trim();
        if (term && def) {
          extractedPairs.push({ term, definition: def });
          continue;
        }
      }
    }

    // 5. Se o usuário colou um texto corrido (parágrafos de apostila/artigo), extrai sentenças-chave automaticamente!
    if (extractedPairs.length === 0) {
      const cleanProse = stripHtmlTags(input);
      const sentences = cleanProse
        .split(/(?<=[.!])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 25 && s.length <= 260);

      for (const sentence of sentences.slice(0, 12)) {
        // Procura padrões "X é Y", "X são Y", "X consiste em Y", "X tem como função Y"
        const verbMatch = sentence.match(
          /^([^,.;]{3,65}?)\s+(é|são|foi|consiste em|significa|representa|tem como função|atua como|serve para)\s+(.{8,})$/i,
        );
        if (verbMatch) {
          const subject = verbMatch[1].replace(/^(O|A|Os|As|Um|Uma)\s+/i, '').trim();
          const predicate = `${verbMatch[2]} ${verbMatch[3]}`.replace(/\.$/, '').trim();
          extractedPairs.push({
            term: subject,
            definition: predicate.charAt(0).toUpperCase() + predicate.slice(1),
          });
        } else {
          const words = tokenizeWords(sentence);
          const keyWord =
            words.find((w) => w.length >= 6 && !STOPWORDS_PT.has(w.toLowerCase())) || words[0];
          if (keyWord) {
            const blanked = sentence.replace(keyWord, '_____');
            extractedPairs.push({
              term: `Complete o conceito sobre ${topicTitle}: "${blanked}"`,
              definition: keyWord,
              customCloze: sentence.replace(keyWord, `{{c1::${keyWord}}}`),
              isDirectQuestion: true,
            });
          }
        }
      }
    }

    // Dedup e enriquecimento pedagógico (Distratores, WordBank, Explicação Guiada, Mnemônico)
    const uniquePairs = [];
    const seen = new Set();
    for (const item of extractedPairs) {
      const key = `${item.term.toLowerCase()}::${item.definition.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniquePairs.push(item);
      }
    }

    const allWordsPool = uniquePairs
      .flatMap((p) => tokenizeWords(p.definition))
      .filter((w) => w.length >= 4 && !STOPWORDS_PT.has(w.toLowerCase()));

    return uniquePairs.slice(0, 25).map((pair, idx) => {
      const question = pair.isDirectQuestion
        ? pair.term
        : pair.term.length <= 38
          ? `O que significa ou define "${pair.term}"?`
          : pair.term;

      const shortTerm = pair.isDirectQuestion
        ? truncatePreservingMath(pair.definition, 40)
        : pair.term;

      // Gera 3 alternativas incorretas plausíveis usando outras respostas do próprio material
      const siblingAnswers = uniquePairs
        .filter((_, j) => j !== idx)
        .map((other) => other.definition);

      const distractors = [];
      for (const cand of siblingAnswers) {
        if (distractors.length >= 3) break;
        if (cand.toLowerCase() !== pair.definition.toLowerCase()) {
          distractors.push(cand);
        }
      }
      const genericFallbacks = [
        `Conceito oposto que não se aplica a ${shortTerm}`,
        `Processo secundário independente de ${topicTitle}`,
        `Elemento auxiliar sem relação direta com a definição principal`,
      ];
      while (distractors.length < 3) {
        distractors.push(genericFallbacks[distractors.length]);
      }

      const clozeInfo = pair.customCloze
        ? {
            sentence: pair.customCloze,
            target: pair.definition,
          }
        : buildClozeFromPair(shortTerm, pair.definition);

      const wordBank = buildWordBank(pair.definition, allWordsPool);
      const mnemonic = buildMnemonic(shortTerm, pair.definition);

      return {
        card_type: 'guided_concept',
        title: shortTerm,
        front: question,
        back: pair.definition,
        match_left: pair.isDirectQuestion ? question : pair.term,
        match_right: extractCoreAnswerOnly(pair.definition),
        explanation: `Passo a passo: Em ${topicTitle}, "${shortTerm}" conecta-se diretamente a "${pair.definition}". Compreender essa relação evita confusões nas revisões futuras.`,
        mnemonic,
        hint: /[$\\]/.test(pair.definition)
          ? 'Lembre da relação matemática principal deste conceito!'
          : `Começa com "${pair.definition.slice(0, Math.min(3, pair.definition.length))}..." (${tokenizeWords(pair.definition).length} palavra(s))`,
        cloze_sentence: clozeInfo.sentence,
        cloze_target: clozeInfo.target,
        distractors,
        word_bank: wordBank,
        tags: ['gerado-automaticamente', topicTitle.toLowerCase().replace(/\s+/g, '-')],
      };
    });
  }

  Object.assign(AG, { generateStructuredCardsFromInput });
})((window.AG = window.AG || {}));
