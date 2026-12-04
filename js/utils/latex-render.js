(function (AG) {
  'use strict';

  const { repairCorruptedLatexControlChars, unwrapAllClozeText } = AG;

  const NAKED_LATEX_CMDS =
    'Delta|Gamma|Lambda|Omega|Phi|Pi|Psi|Sigma|Theta|Upsilon|Xi|' +
    'alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|' +
    'frac|dfrac|tfrac|sqrt|sum|prod|int|oint|lim|infty|partial|nabla|' +
    'pm|mp|times|div|cdot|ast|star|circ|bullet|degree|' +
    'leq|le|geq|ge|neq|ne|approx|equiv|cong|sim|propto|' +
    'rightarrow|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|to|mapsto|' +
    'overrightarrow|overleftarrow|vec|hat|widehat|bar|overline|underline|tilde|widetilde|dot|ddot|' +
    'text|mathrm|mathbf|mathit|mathsf|mathcal|mathbb|ce|' +
    'sin|cos|tan|cot|sec|csc|ln|log|exp|binom|' +
    'forall|exists|in|notin|subset|subseteq|cup|cap|emptyset|therefore|because|angle|perp|parallel|triangle';

  const NAKED_CMD_REGEX = new RegExp(
    `(\\\\(?:${NAKED_LATEX_CMDS})(?![A-Za-z])(?:\\s*\\{(?:[^{}]|\\{[^{}]*\\})*\\})*(?:\\s*[_^]\\s*(?:\\{(?:[^{}]|\\{[^{}]*\\})*\\}|[A-Za-z0-9+\\-]+))*(?:\\s*(?:=|!=|<=|>=|<|>|\\\\(?:neq|leq|geq|approx|equiv|to|rightarrow))\\s*(?:\\\\(?:${NAKED_LATEX_CMDS})(?:\\s*\\{(?:[^{}]|\\{[^{}]*\\})*\\})*|[+\\-]?[A-Za-z0-9]+(?:[_^](?:\\{[^{}]+\\}|[A-Za-z0-9]+))?))*)`,
    'g',
  );

  /**
   * Detecta tags HTML ricas (exceto <br> simples, que é convertido para quebra estruturada `\n` quando isolado).
   */
  const RICH_HTML_WITHOUT_BR_REGEX =
    /<\/?(?:b|strong|i|em|u|s|p|div|span|ul|ol|li|dl|dt|dd|table|thead|tbody|tfoot|tr|th|td|code|pre|blockquote|mark|small|sub|sup|hr|h[1-6]|details|summary|img|svg|ruby|rt|rp|kbd|section|article|header|footer|figure|figcaption)\b[^>]*>/i;

  /**
   * Detecta se uma resposta contém controles HTML interativos que devem rodar no Sandbox Interativo.
   */
  function hasInteractiveHtmlControls(str = '') {
    const s = String(str ?? '');
    return /<(?:button|input|select|textarea|canvas|script|iframe)\b|data-correct\s*=|data-answer\s*=/i.test(
      s,
    );
  }

  /**
   * Sanitiza HTML de respostas/perguntas preservando formatação rica (negrito, listas, tabelas, código, SVG, imagens)
   * e bloqueando vetores XSS (<script>, <iframe>, on* handlers, javascript:).
   */
  function sanitizeSafeHtml(rawHtml = '') {
    return String(rawHtml ?? '')
      .replace(/<(script|iframe|object|embed|form|meta|link|base)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<(script|iframe|object|embed|form|meta|link|base)\b[^>]*\/?>/gi, '')
      .replace(/\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\b(href|src|xlink:href)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, '$1=$2#$2');
  }

  /**
   * Decodifica entidades HTML comuns que o Anki Desktop ou HTML escapado inserem dentro de fórmulas ($v &gt; 0$).
   */
  function cleanLatexExpr(expr = '') {
    return String(expr || '')
      .replace(/&gt;/gi, '>')
      .replace(/&lt;/gi, '<')
      .replace(/&amp;/gi, '&')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  /**
   * Normaliza subscritos/sobrescritos científicos, comandos LaTeX "soltos" (sem cifrão $),
   * marcações {{c1::...}} residuais, quebras `\n` literais e cifrões órfãos para blocos $...$ limpos.
   */
  function normalizeAndWrapMath(input = '') {
    const repaired = unwrapAllClozeText(String(input ?? ''));
    if (!repaired) return '';

    const placeholders = [];
    const maskToken = (match) => {
      const idx = placeholders.length;
      placeholders.push(match);
      return `\uE000MATH${idx}\uE001`;
    };

    let masked = repaired.replace(
      /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|R\$\s*\d+(?:[.,]\d+)?|\$(?:\\.|[^$])+?\$)/g,
      maskToken,
    );

    // Resgate automático de cifrão órfão (ex: "Fórmula: $\Delta S = S_f - S_0" sem fechar o $)
    if (/(?<!\\)\$/.test(masked)) {
      masked = masked.replace(
        /(?<!\\)\$\s*([^$\n.;!?]+?(?:\\[A-Za-z]+|[_^=])[A-Za-z0-9\\{}^_+\-*/=<> ]*)/g,
        (_, body) => maskToken(`$${body.trim()}$`),
      );
    }

    // 1. Envolve comandos LaTeX soltos fora de $...$ (suporta chaves aninhadas como \frac{\Delta S}{\Delta t} e \vec{v} = 0)
    masked = masked.replace(NAKED_CMD_REGEX, (m) => maskToken(`$${m.trim()}$`));

    // 2. Envolve variáveis científicas com subscrito/sobrescrito curtos fora de $...$
    masked = masked.replace(
      /(?<![A-Za-z0-9_\\])([A-Za-z]{1,2}(?:_(?:\{[^{}]+\}|[A-Za-z0-9]{1,3})|\^(?:\{[^{}]+\}|[A-Za-z0-9+\-]{1,3}))+|\d+\^(?:\{[^{}]+\}|[+\-]?\d+))(?![A-Za-z0-9_])/g,
      (m) => maskToken(`$${m}$`),
    );

    return masked.replace(/\uE000MATH(\d+)\uE001/g, (_, idx) => placeholders[Number(idx)]);
  }

  const DELIMITED_MATH_REGEX =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$])+?\$)/g;

  /**
   * Renderiza LaTeX num trecho de texto puro (sem tags HTML) retornando HTML com KaTeX.
   */
  function renderLatexInTextChunk(textChunk = '') {
    if (!textChunk) return '';
    const normalized = normalizeAndWrapMath(textChunk);
    if (!normalized.includes('$') && !normalized.includes('\\(') && !normalized.includes('\\[')) {
      return normalized;
    }

    return normalized.replace(DELIMITED_MATH_REGEX, (token) => {
      let expr = token;
      let displayMode = false;
      if (token.startsWith('$$') && token.endsWith('$$')) {
        expr = token.slice(2, -2);
        displayMode = true;
      } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
        expr = token.slice(2, -2);
        displayMode = true;
      } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
        expr = token.slice(2, -2);
      } else if (token.startsWith('$') && token.endsWith('$')) {
        expr = token.slice(1, -1);
      }

      const cleaned = cleanLatexExpr(expr);
      const looksLikeCurrencyPair =
        /^\s*\d+([.,]\d+)?\s+[A-Za-zÀ-ÿ]+\s+\d*\s*$/.test(cleaned) &&
        !/[\\^_=+\-*/{}]/.test(cleaned);
      if (!cleaned || looksLikeCurrencyPair) return token;

      try {
        return katex.renderToString(cleaned, {
          displayMode,
          throwOnError: false,
          strict: 'ignore',
        });
      } catch {
        return token;
      }
    });
  }

  /**
   * Pré-renderiza fórmulas LaTeX dentro de uma string HTML preservando 100% intactos:
   * 1) blocos <script>, <style>, <pre> e <svg>
   * 2) TODAS as tags e atributos HTML (<button data-answer="v_1">, <div class="box_2">, etc.)!
   */
  function renderLatexInsideHtml(htmlString = '') {
    const raw = repairCorruptedLatexControlChars(String(htmlString ?? ''));
    if (!raw) return '';

    // 1. Protege blocos completos <script>, <style>, <pre> e <svg>
    const savedBlocks = [];
    const blockMasked = raw.replace(/<(script|style|svg|pre)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
      const idx = savedBlocks.length;
      savedBlocks.push(m);
      return `\uE002HTMLBLOCK${idx}\uE003`;
    });

    // 2. Evita duplicar quebra quando há `<br>\n`
    const brNormalized = blockMasked.replace(/<br\s*\/?>\s*\n/gi, '<br />');

    // 3. Divide pelos marcadores de tags HTML (<...> e comentários <!--...-->), processando SOMENTE nós de texto!
    const tagSplitRegex = /(<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>)/g;
    const parts = brNormalized.split(tagSplitRegex);

    let blockContainerDepth = 0;

    const processed = parts
      .map((part, idx) => {
        if (idx % 2 === 1) {
          if (/^<(?:table|thead|tbody|tr|ul|ol)\b/i.test(part)) blockContainerDepth++;
          else if (/^<\/(?:table|thead|tbody|tr|ul|ol)\b/i.test(part)) {
            blockContainerDepth = Math.max(0, blockContainerDepth - 1);
          }
          return part;
        }
        if (!part) return part;

        return part
          .split(/(\uE002HTMLBLOCK\d+\uE003)/g)
          .map((sub, sIdx) => {
            if (sIdx % 2 === 1) return sub;
            const withLatex =
              sub.includes('$') ||
              sub.includes('\\') ||
              sub.includes('_') ||
              sub.includes('^') ||
              sub.includes('{{c')
                ? renderLatexInTextChunk(sub)
                : sub;
            return blockContainerDepth === 0 ? withLatex.replace(/\n/g, '<br />') : withLatex;
          })
          .join('');
      })
      .join('');

    return processed.replace(/\uE002HTMLBLOCK(\d+)\uE003/g, (_, idx) => savedBlocks[Number(idx)]);
  }

  Object.assign(AG, {
    DELIMITED_MATH_REGEX,
    RICH_HTML_WITHOUT_BR_REGEX,
    cleanLatexExpr,
    hasInteractiveHtmlControls,
    normalizeAndWrapMath,
    renderLatexInsideHtml,
    sanitizeSafeHtml,
  });
})((window.AG = window.AG || {}));
