(function (AG) {
  'use strict';

  /**
   * Gerador Enxuto do Prompt Mestre (100% de Cobertura + Linguagem Simples e Direta) +
   * Parser Inteligente do Pacote Estruturado Farolingo (`farolingo-pack-v1`) com proteção LaTeX.
   */
  function svgToDataUri(svgString = '') {
    const trimmed = String(svgString || '').trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/media/')
    ) {
      return trimmed;
    }
    if (trimmed.startsWith('<svg')) {
      return `data:image/svg+xml;utf8,${encodeURIComponent(trimmed)}`;
    }
    return trimmed;
  }

  /**
   * Remove tags HTML preservando intactas todas as fórmulas LaTeX ($...$, $$...$$, \(...\), \[...\]).
   * Evita que tags como <b>, <br>, <ul>, <li>, <div> vazem para Word Bank, Match Pairs ou TTS!
   */
  function stripHtmlKeepMath(str = '') {
    const s = repairCorruptedLatexControlChars(String(str ?? ''));
    if (!s) return '';
    // Protege blocos matemáticos (que podem conter < ou > como $a < b > c$!)
    const savedMath = [];
    const masked = s.replace(
      /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$])+?\$)/g,
      (m) => {
        const idx = savedMath.length;
        savedMath.push(m);
        return `\uE010M${idx}\uE011`;
      },
    );

    const cleaned = masked
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|li|tr|h[1-6]|dt|dd|blockquote)>/gi, ' ')
      .replace(/<\/?[a-zA-Z][^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/g, "'")
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/__(.+?)__/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();

    return cleaned.replace(/\uE010M(\d+)\uE011/g, (_, idx) => savedMath[Number(idx)]);
  }

  /**
   * Quebra uma frase em blocos para o modo "Ordenar Blocos" (Word Bank)
   * SEM NUNCA partir fórmulas LaTeX ($...$, $$...$$, \(...\)) ao meio nem expor tags HTML!
   */
  function splitPreservingMath(str = '') {
    const s = stripHtmlKeepMath(str);
    if (!s) return [];
    const tokens = [];
    const re =
      /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$])+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])([^\s$]*)|\S+/g;
    let m;
    while ((m = re.exec(s)) !== null) {
      tokens.push(m[0]);
    }
    return tokens;
  }

  /**
   * Caso um cartão antigo ou gerado por IA tenha separado "$\\Delta" e "S$" em blocos distintos,
   * junta automaticamente os blocos até fechar o par de cifrões!
   */
  function mergeBrokenMathBlocks(blocks = []) {
    if (!Array.isArray(blocks)) return [];
    const out = [];
    let buffer = '';
    let openDollar = false;

    for (const raw of blocks) {
      const item = String(raw ?? '').trim();
      if (!item) continue;
      const dollarCount = (item.match(/(?<!\\)\$/g) || []).length;

      if (!openDollar) {
        if (dollarCount % 2 === 1) {
          buffer = item;
          openDollar = true;
        } else {
          out.push(item);
        }
      } else {
        buffer += ` ${item}`;
        if (dollarCount % 2 === 1) {
          out.push(buffer);
          buffer = '';
          openDollar = false;
        }
      }
    }
    if (buffer) out.push(buffer);
    return out;
  }

  /**
   * Corrige caracteres de controle que o JSON.parse engole quando a IA escreve \frac, \theta, \beta, \neq, etc.
   * com uma única barra invertida, além de barras duplas acidentais (\\vec -> \vec), tags Anki [latex]
   * e quebras de linha escapadas literalmente (`\n`, `\\n`, `\r\n`, `\t`) sem jamais corromper comandos LaTeX!
   */
  function repairCorruptedLatexControlChars(str = '') {
    if (!str) return '';
    let out = String(str)
      .replace(/\x0c(rac|orall|lat|in)/g, '\\f$1') // \frac, \forall, \flat
      .replace(/\x08(eta|ar|inom|ig|oxed|egin|oldsymbol|ullet)/g, '\\b$1') // \beta, \bar, \binom, \big, \boxed
      .replace(/\x09(heta|au|imes|ext|o|an|riangle|op|ilde|frac)/g, '\\t$1') // \theta, \tau, \times, \text, \to, \tan
      .replace(/\x0d(ho|ightarrow|ight|angle)/g, '\\r$1') // \rho, \rightarrow, \right
      .replace(/\n(eq|abla|otin|less|gtr|ewline)\b/g, '\\n$1') // \neq, \nabla, \notin
      // Tags clássicas de matemática do Anki Desktop
      .replace(/\[latex\]([\s\S]*?)\[\/latex\]/gi, '$$$$$1$$$$')
      .replace(/\[\$\$\]([\s\S]*?)\[\/\$\$\]/g, '$$$$$1$$$$')
      .replace(/\[\$\]([\s\S]*?)\[\/\$\]/g, '$$$1$$');

    // Corrige dupla barra invertida acidental antes de comandos LaTeX (ex: "\\vec{v}" -> "\vec{v}")
    out = out.replace(
      /\\\\(Delta|Gamma|Lambda|Omega|Phi|Pi|Psi|Sigma|Theta|Upsilon|Xi|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|frac|dfrac|tfrac|sqrt|sum|prod|int|oint|lim|infty|partial|nabla|pm|mp|times|div|cdot|ast|star|circ|bullet|leq|le|geq|ge|neq|ne|approx|equiv|cong|sim|propto|rightarrow|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|to|mapsto|vec|hat|bar|tilde|dot|ddot|overline|underline|left|right|big|Big|text|mathrm|mathbf|mathit|mathsf|mathcal|mathbb|sin|cos|tan|cot|sec|csc|ln|log|exp|binom|forall|exists|in|notin|subset|subseteq|cup|cap|emptyset|angle|perp|parallel|triangle)\b/g,
      '\\$1',
    );

    // Converte `\n` / `\\n` / `\r\n` / `\t` literais em quebras reais protegendo código/estilo e fórmulas LaTeX!
    if (
      out.includes('\\n') ||
      out.includes('\\r') ||
      out.includes('\\t') ||
      out.includes('&#10;')
    ) {
      const protectedTokens = [];
      const saveToken = (token) => {
        const idx = protectedTokens.length;
        protectedTokens.push(token);
        return `\uE020TOK${idx}\uE021`;
      };

      // 1. Protege <script> e <style> intactos
      out = out.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, saveToken);

      // 2. Protege blocos matemáticos delimitados ($...$, $$...$$, \(...\), \[...\]),
      // limpando apenas `\n` literal órfão não-seguido de letra dentro da fórmula
      out = out.replace(
        /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$])+?\$)/g,
        (mathBlock) => {
          const isDisplay = mathBlock.startsWith('$$') || mathBlock.startsWith('\\[');
          const fixedMath = mathBlock.replace(/\\+n(?![A-Za-z])/g, isDisplay ? ' \\\\ ' : ' ');
          return saveToken(fixedMath);
        },
      );

      // 3. Fora de `$...$`, protege comandos LaTeX soltos iniciados por \n, \t ou \r (sem confundir palavras como "\ne " ou "\nsim"!)
      out = out.replace(
        /\\(?:neq|nabla|notin|nless|ngtr|nleq|ngeq|nmid|nparallel|ncong|nsubseteq|nsupseteq|theta|vartheta|tau|times|text|textbf|textit|textrm|texttt|tfrac|to|tan|tanh|triangle|top|tilde|widetilde|therefore|rho|varrho|rightarrow|Rightarrow|right|rangle|rceil|rfloor|rbrace)(?![A-Za-z])/g,
        saveToken,
      );

      // 4. Converte quebras de linha e tabulações literais restantes em quebras reais!
      out = out
        .replace(/(?:\\+r)?\\+n/g, '\n')
        .replace(/&#13;&#10;|&#10;/g, '\n')
        .replace(/\\+t/g, '  ')
        .replace(/\\+r/g, '');

      out = out.replace(/\uE020TOK(\d+)\uE021/g, (_, idx) => protectedTokens[Number(idx)]);
    }

    return out.replace(/\r\n/g, '\n');
  }

  /**
   * Parser de Cloze estilo Anki (`{{c1::resposta::dica}}`) com contagem de chaves `{...}` balanceadas!
   * Nunca quebra quando há comandos LaTeX com chaves internas como `{{c1::$\vec{v} = 0$}}` ou `{{c1::\frac{a}{b}}}`!
   * Também balanceia cifrões `$` caso a lacuna tenha sido escrita dentro de `$ ... {{c1::...}} ... $`.
   */
  function parseClozeSegments(rawInput = '') {
    const str = repairCorruptedLatexControlChars(String(rawInput ?? ''));
    if (!str) return [];

    const segments = [];
    let cursor = 0;
    const openRegex = /\{\{c(\d+)::/gi;
    let match;

    while ((match = openRegex.exec(str)) !== null) {
      const startIdx = match.index;
      if (startIdx < cursor) continue;

      const afterOpen = startIdx + match[0].length;
      let i = afterOpen;
      let braceDepth = 0;
      let hintSepIdx = -1;
      let closeIdx = -1;

      while (i < str.length) {
        const ch = str[i];
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === '{') {
          braceDepth++;
          i++;
          continue;
        }
        if (ch === '}') {
          if (braceDepth > 0) {
            braceDepth--;
            i++;
            continue;
          }
          if (str[i + 1] === '}') {
            closeIdx = i;
            break;
          }
        }
        if (braceDepth === 0 && ch === ':' && str[i + 1] === ':' && hintSepIdx === -1) {
          hintSepIdx = i;
          i += 2;
          continue;
        }
        i++;
      }

      if (closeIdx === -1) {
        // Sem fechamento válido: segue adiante
        continue;
      }

      if (startIdx > cursor) {
        segments.push({ type: 'text', value: str.slice(cursor, startIdx) });
      }

      const answer =
        hintSepIdx !== -1
          ? str.slice(afterOpen, hintSepIdx).trim()
          : str.slice(afterOpen, closeIdx).trim();
      const hint = hintSepIdx !== -1 ? str.slice(hintSepIdx + 2, closeIdx).trim() : '';

      segments.push({
        type: 'cloze',
        clozeNum: Number(match[1] || 1),
        answer,
        hint,
      });

      cursor = closeIdx + 2;
      openRegex.lastIndex = cursor;
    }

    if (cursor < str.length) {
      segments.push({ type: 'text', value: str.slice(cursor) });
    }

    // Passo extra: se a IA escreveu `$ ... {{c1::...}} ... $` (cifrão aberto antes da lacuna e fechado depois),
    // fecha o cifrão do texto da esquerda, garante `$` no alvo da lacuna e ajusta o texto da direita!
    for (let idx = 0; idx < segments.length; idx++) {
      const seg = segments[idx];
      if (seg.type !== 'cloze') continue;
      const prev = idx > 0 && segments[idx - 1].type === 'text' ? segments[idx - 1] : null;
      const next =
        idx + 1 < segments.length && segments[idx + 1].type === 'text' ? segments[idx + 1] : null;

      if (prev) {
        const prevDollars = (prev.value.match(/(?<!\\)\$/g) || []).length;
        if (prevDollars % 2 === 1) {
          // O último $ em prev.value estava aberto!
          const lastDollarPos = prev.value.lastIndexOf('$');
          const insideLeft = prev.value.slice(lastDollarPos + 1).trim();
          if (!insideLeft) {
            prev.value = prev.value.slice(0, lastDollarPos);
          } else {
            prev.value = `${prev.value.trimEnd()}$ `;
          }

          if (!seg.answer.startsWith('$')) {
            seg.answer = `$${seg.answer}$`;
          }

          if (next) {
            const firstDollarNext = next.value.search(/(?<!\\)\$/);
            if (firstDollarNext !== -1) {
              const insideRight = next.value.slice(0, firstDollarNext).trim();
              const restAfterDollar = next.value.slice(firstDollarNext + 1);
              next.value = insideRight ? ` $${insideRight}$${restAfterDollar}` : restAfterDollar;
            }
          }
        }
      }
    }

    return segments;
  }

  /**
   * Remove marcações `{{c1::resposta::dica}}` preservando o conteúdo matemático interno intacto.
   */
  function unwrapAllClozeText(str = '') {
    const s = String(str ?? '');
    if (!/\{\{c\d+::/i.test(s)) return repairCorruptedLatexControlChars(s);
    return parseClozeSegments(s)
      .map((seg) => (seg.type === 'cloze' ? seg.answer : seg.value))
      .join('');
  }

  /**
   * Trunca texto para cartões de Combinar Pares / Títulos SEM NUNCA cortar fórmulas LaTeX nem tags HTML ao meio!
   */
  function truncatePreservingMath(raw = '', maxLen = 70) {
    const str = stripHtmlKeepMath(unwrapAllClozeText(String(raw ?? ''))).trim();
    if (str.length <= maxLen) return str;

    const mathSpans = [];
    const mathRe =
      /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$])+?\$|\\[a-zA-Z]+(?:\{[^{}]*\})+)/g;
    let m;
    while ((m = mathRe.exec(str)) !== null) {
      mathSpans.push([m.index, m.index + m[0].length]);
    }

    let cut = maxLen;
    for (const [start, end] of mathSpans) {
      if (cut > start && cut < end) {
        // Estende até fechar o bloco matemático inteiro!
        cut = end;
        break;
      }
    }

    if (cut >= str.length) return str;
    // Evita cortar no meio de uma palavra comum
    const nextSpace = str.indexOf(' ', cut);
    if (nextSpace !== -1 && nextSpace - cut <= 10) {
      cut = nextSpace;
    }
    const sliced = str.slice(0, cut).replace(/[\s:;,.\-–—]+$/, '');
    return `${sliced}…`;
  }

  /**
   * Converte LaTeX para equivalente matemático simples em texto puro
   * (permite que o aluno digite "v = 0" para acertar "$\vec{v} = 0$" no modo escrita!).
   */
  function stripLatexToPlainMath(str = '') {
    return stripHtmlKeepMath(unwrapAllClozeText(String(str ?? '')))
      .replace(/\$\$|\$/g, '')
      .replace(/\\\(|\\\)|\\\[|\\\]/g, '')
      .replace(
        /\\(?:vec|hat|bar|overline|underline|text|mathrm|mathbf|mathit)\s*\{([^{}]*)\}/g,
        '$1',
      )
      .replace(/\\(?:[dt]?frac)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2')
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
      .replace(/\\neq\b/g, '!=')
      .replace(/\\leq\b|\\le\b/g, '<=')
      .replace(/\\geq\b|\\ge\b/g, '>=')
      .replace(/\\times\b|\\cdot\b/g, '*')
      .replace(/\\Delta\b/g, 'delta ')
      .replace(/\\([a-zA-Z]+)/g, '$1')
      .replace(/[{}]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Gera opções limpas e proporcionais para o modo Cloze (sem cortar frases no meio como "movimento:"!).
   */
  function buildCleanClozeDistractors(target = '', distractors = []) {
    const cleanTarget = unwrapAllClozeText(target).trim();
    const normTarget = stripLatexToPlainMath(cleanTarget).toLowerCase();
    const targetLooksMath = /[$\\^_=<>]/.test(cleanTarget);
    const candidates = [];

    for (const rawD of distractors || []) {
      const d = unwrapAllClozeText(String(rawD || '')).trim();
      if (!d) continue;

      // 1) Se o alvo da lacuna é uma fórmula curta (ex: $\vec{v} = 0$) e o distrator é uma frase longa contendo fórmulas,
      // extrai as fórmulas $...$ de dentro do distrator (ex: $\vec{v} \neq 0$)!
      if (targetLooksMath && cleanTarget.length <= 32 && d.length > cleanTarget.length + 12) {
        const formulaMatches = d.match(/\$(?:\\.|[^$])+?\$/g) || [];
        for (const fm of formulaMatches) {
          if (stripLatexToPlainMath(fm).toLowerCase() !== normTarget) {
            candidates.push(fm.trim());
          }
        }
        if (formulaMatches.length > 0) continue;
      }

      // 2) Se o distrator tem múltiplas cláusulas separadas por ";" ou "|", pega a 1ª cláusula completa e limpa
      let piece = d.includes(';') ? d.split(';')[0].trim() : d;
      // Se o alvo não tem prefixo "Termo: ..." mas o distrator tem "Repouso: valor", extrai só o valor se couber
      if (!cleanTarget.includes(':') && piece.includes(':')) {
        const afterColon = piece.split(':').slice(1).join(':').trim();
        if (afterColon && stripLatexToPlainMath(afterColon).toLowerCase() !== normTarget) {
          piece = afterColon;
        }
      }
      piece = truncatePreservingMath(piece, 44).replace(/[\s:;,\-]+$/, '');
      if (piece && stripLatexToPlainMath(piece).toLowerCase() !== normTarget) {
        candidates.push(piece);
      }
    }

    const unique = [];
    const seen = new Set([normTarget]);
    for (const c of candidates) {
      const key = stripLatexToPlainMath(c).toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        unique.push(c);
      }
      if (unique.length >= 3) break;
    }

    const fallbacks = targetLooksMath
      ? cleanTarget.includes('= 0')
        ? ['$\\neq 0$', '$> 0$', '$< 0$']
        : ['$0$', '$1$', 'constante']
      : ['inverso', 'constante', 'nulo'];

    for (const fb of fallbacks) {
      if (unique.length >= 3) break;
      const key = stripLatexToPlainMath(fb).toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(fb);
      }
    }

    return unique.slice(0, 3);
  }

  /**
   * Limpa metadados de páginas exportadas ou copiadas do Notion (UUIDs nos links,
   * propriedades de topo, callouts e marcadores de toggle) preservando 100% do conteúdo e LaTeX.
   */
  function cleanNotionMarkdown(raw = '') {
    return String(raw || '')
      .replace(/\r\n/g, '\n')
      .replace(/^(Created|Updated|Status|Tags|Property|Owner|Date)\s*:.*$/gim, '')
      .replace(/\[([^\]]+)\]\([^)]*[0-9a-f]{32}[^)]*\)/gi, '$1')
      .replace(/^\s*-\s*\[[xX ]\]\s*/gm, '• ')
      .replace(/^\s*>\s*💡\s*/gm, '💡 ')
      .replace(/^\s*▸\s*/gm, '• ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  Object.assign(AG, {
    buildCleanClozeDistractors,
    cleanNotionMarkdown,
    mergeBrokenMathBlocks,
    parseClozeSegments,
    repairCorruptedLatexControlChars,
    splitPreservingMath,
    stripHtmlKeepMath,
    stripLatexToPlainMath,
    svgToDataUri,
    truncatePreservingMath,
    unwrapAllClozeText,
  });
})((window.AG = window.AG || {}));
