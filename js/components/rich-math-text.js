(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useMemo } = React;
  const {
    DELIMITED_MATH_REGEX,
    RICH_HTML_WITHOUT_BR_REGEX,
    cleanLatexExpr,
    normalizeAndWrapMath,
    renderLatexInsideHtml,
    repairCorruptedLatexControlChars,
    sanitizeSafeHtml,
  } = AG;

  /**
   * Converte marcações leves de Markdown fora da matemática (**negrito**, __negrito__, `código`, *itálico*)
   * sem jamais interferir em multiplicações como `a * b`!
   */
  const INLINE_MD_REGEX =
    /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+`|(?<![A-Za-z0-9*\\])\*([^\s*][^*\n]*?[^\s*])\*(?![A-Za-z0-9*]))/g;

  function renderPlainTextWithInlineMarkdown(str = '', keyPrefix = 'txt') {
    if (!str) return null;
    if (!str.includes('*') && !str.includes('`') && !str.includes('_')) {
      return str;
    }
    const nodes = [];
    let last = 0;
    let match;
    let i = 0;
    INLINE_MD_REGEX.lastIndex = 0;
    while ((match = INLINE_MD_REGEX.exec(str)) !== null) {
      const start = match.index;
      if (start > last) {
        nodes.push(str.slice(last, start));
      }
      const token = match[0];
      if (
        (token.startsWith('**') && token.endsWith('**')) ||
        (token.startsWith('__') && token.endsWith('__'))
      ) {
        nodes.push(jsx`<strong
  key=${`${keyPrefix}-b-${i++}`}
  className="font-extrabold">
  ${token.slice(2, -2)}
</strong>`);
      } else if (token.startsWith('`') && token.endsWith('`')) {
        nodes.push(jsx`<code
  key=${`${keyPrefix}-c-${i++}`}
  className="px-1.5 py-0.5 rounded-md bg-black/8 font-mono text-[0.9em]">
  ${token.slice(1, -1)}
</code>`);
      } else if (token.startsWith('*') && token.endsWith('*')) {
        nodes.push(jsx`<em
  key=${`${keyPrefix}-i-${i++}`}
  className="italic">
  ${token.slice(1, -1)}
</em>`);
      } else {
        nodes.push(token);
      }
      last = start + token.length;
    }
    if (last < str.length) {
      nodes.push(str.slice(last));
    }
    return nodes.length === 1 ? nodes[0] : nodes;
  }

  /**
   * Converte uma linha de texto + LaTeX em segmentos React alinhados exatamente na linha de base tipográfica
   * (sem margens artificiais antes de `.`, `,`, `:`, `?`!).
   */
  function parseLineIntoSegments(lineText = '', lineKey = 'L0') {
    if (!lineText) return [];
    const normalized = normalizeAndWrapMath(lineText);
    if (!normalized.includes('$') && !normalized.includes('\\(') && !normalized.includes('\\[')) {
      return [{ type: 'text', value: normalized, key: `${lineKey}-plain` }];
    }

    const matches = [...normalized.matchAll(DELIMITED_MATH_REGEX)];
    if (matches.length === 0) {
      return [{ type: 'text', value: normalized, key: `${lineKey}-plain` }];
    }

    const parts = [];
    let lastIndex = 0;

    matches.forEach((m, idx) => {
      const start = m.index ?? 0;
      if (start > lastIndex) {
        parts.push({
          type: 'text',
          value: normalized.slice(lastIndex, start),
          key: `${lineKey}-t-${idx}`,
        });
      }
      const token = m[0];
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

      const cleanedExpr = cleanLatexExpr(expr);
      const looksLikeCurrencyPair =
        /^\s*\d+([.,]\d+)?\s+[A-Za-zÀ-ÿ]+\s+\d*\s*$/.test(cleanedExpr) &&
        !/[\\^_=+\-*/{}]/.test(cleanedExpr);

      if (looksLikeCurrencyPair || !cleanedExpr) {
        parts.push({ type: 'text', value: token, key: `${lineKey}-c-${idx}` });
      } else {
        try {
          const html = katex.renderToString(cleanedExpr, {
            displayMode,
            throwOnError: false,
            strict: 'ignore',
          });
          parts.push({ type: 'math', html, displayMode, key: `${lineKey}-m-${idx}` });
        } catch {
          parts.push({ type: 'text', value: token, key: `${lineKey}-f-${idx}` });
        }
      }

      lastIndex = start + token.length;
    });

    if (lastIndex < normalized.length) {
      parts.push({
        type: 'text',
        value: normalized.slice(lastIndex),
        key: `${lineKey}-end`,
      });
    }
    return parts;
  }

  function renderSegmentsInline(segments) {
    return segments.map((seg) =>
      seg.type === 'math'
        ? jsx`<span
  key=${seg.key}
  className=${seg.displayMode ? 'block my-2.5 overflow-x-auto text-center' : 'ag-math-inline'}
  dangerouslySetInnerHTML=${{
    __html: seg.html,
  }} />`
        : jsx`<${React.Fragment}
  key=${seg.key}>
  ${renderPlainTextWithInlineMarkdown(seg.value, seg.key)}
<//>`,
    );
  }

  function RichMathText({ text = '', className = '', inline = false, inlineFlow = false }) {
    const rawInput = String(text ?? '');
    const rendered = useMemo(() => {
      if (!rawInput)
        return {
          mode: 'empty',
        };
      const repaired = repairCorruptedLatexControlChars(rawInput);

      // Modo 1: HTML rico completo (<b>, <ul>, <table>, <div>, <code>, <svg>, <img>, etc.)
      if (RICH_HTML_WITHOUT_BR_REGEX.test(repaired)) {
        const safe = sanitizeSafeHtml(repaired);
        const withMath = renderLatexInsideHtml(safe);
        return {
          mode: 'html',
          html: withMath,
        };
      }

      // Modo 2: Texto + LaTeX + Markdown + <br> simples convertido em linhas estruturadas!
      const withRealNewlines = repaired
        .replace(/<br\s*\/?>\s*\n?/gi, '\n')
        .replace(/\n{3,}/g, '\n\n');
      if (inline) {
        const compactOneLine = withRealNewlines
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .join(' · ');
        return {
          mode: 'single',
          segments: parseLineIntoSegments(compactOneLine, 'inl'),
        };
      }
      const rawLines = withRealNewlines.split('\n');
      if (inlineFlow) {
        return {
          mode: 'inlineFlow',
          lines: rawLines.map((ln, idx) => ({
            key: `fl-${idx}`,
            segments: parseLineIntoSegments(ln, `fl-${idx}`),
          })),
        };
      }

      // Remove apenas linhas vazias nas pontas externas
      while (rawLines.length > 1 && !rawLines[0].trim()) rawLines.shift();
      while (rawLines.length > 1 && !rawLines[rawLines.length - 1].trim()) rawLines.pop();
      if (rawLines.length <= 1) {
        return {
          mode: 'single',
          segments: parseLineIntoSegments(rawLines[0] || '', 's0'),
        };
      }
      const structuredLines = rawLines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return {
            kind: 'spacer',
            key: `sp-${idx}`,
          };
        }

        // Marcadores de tópico: "• item", "- item", "▪ item", "▸ item", "* item"
        const bulletMatch = trimmed.match(/^(?:[-•▪▸‣]|\*(?=\s))\s+(.*)$/);
        if (bulletMatch) {
          return {
            kind: 'bullet',
            key: `bl-${idx}`,
            segments: parseLineIntoSegments(bulletMatch[1].trim(), `bl-${idx}`),
          };
        }

        // Passos numerados: "1) ...", "2. ...", "(1) ..."
        const stepMatch = trimmed.match(/^(\(?\d+[).])\s+(.*)$/);
        if (stepMatch) {
          return {
            kind: 'step',
            key: `st-${idx}`,
            badge: stepMatch[1],
            segments: parseLineIntoSegments(stepMatch[2].trim(), `st-${idx}`),
          };
        }

        // Títulos curtos Markdown: "### ..."
        const headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
        if (headingMatch) {
          return {
            kind: 'heading',
            key: `hd-${idx}`,
            segments: parseLineIntoSegments(headingMatch[1].trim(), `hd-${idx}`),
          };
        }
        return {
          kind: 'line',
          key: `ln-${idx}`,
          segments: parseLineIntoSegments(trimmed, `ln-${idx}`),
        };
      });
      return {
        mode: 'multiline',
        lines: structuredLines,
      };
    }, [rawInput, inline, inlineFlow]);
    if (rendered.mode === 'empty') return null;
    if (rendered.mode === 'html') {
      return jsx`<span
  className=${`rich-html-content leading-relaxed ${className}`.trim()}
  dangerouslySetInnerHTML=${{
    __html: rendered.html,
  }} />`;
    }
    if (rendered.mode === 'inlineFlow') {
      return jsx`<span
  className=${className || undefined}>
  ${rendered.lines.map(
    (ln, idx) => jsx`<${React.Fragment}
  key=${ln.key}>
  ${idx > 0 && jsx`<br />`}
  ${renderSegmentsInline(ln.segments)}
<//>`,
  )}
</span>`;
    }
    if (rendered.mode === 'single') {
      const content = renderSegmentsInline(rendered.segments);
      return className
        ? jsx`<span
  className=${className}>
  ${content}
</span>`
        : jsx`<${React.Fragment}>
  ${content}
<//>`;
    }
    return jsx`<span
  className=${`ag-multiline-block block space-y-2 leading-relaxed ${className}`.trim()}>
  ${rendered.lines.map((row) => {
    if (row.kind === 'spacer') {
      return jsx`<span
  key=${row.key}
  className="block h-1" />`;
    }
    if (row.kind === 'bullet') {
      return jsx`<span
  key=${row.key}
  className="flex items-baseline gap-2 leading-relaxed">
  <span
    className="opacity-70 select-none shrink-0 font-bold">
    •
  </span>
  <span
    className="min-w-0 flex-1">
    ${renderSegmentsInline(row.segments)}
  </span>
</span>`;
    }
    if (row.kind === 'step') {
      return jsx`<span
  key=${row.key}
  className="flex items-baseline gap-2 leading-relaxed">
  <span
    className="font-extrabold text-[0.92em] opacity-80 shrink-0 tabular-nums">
    ${row.badge}
  </span>
  <span
    className="min-w-0 flex-1">
    ${renderSegmentsInline(row.segments)}
  </span>
</span>`;
    }
    if (row.kind === 'heading') {
      return jsx`<span
  key=${row.key}
  className="block font-extrabold pt-0.5 leading-snug">
  ${renderSegmentsInline(row.segments)}
</span>`;
    }
    return jsx`<span
  key=${row.key}
  className="block leading-relaxed">
  ${renderSegmentsInline(row.segments)}
</span>`;
  })}
</span>`;
  }

  Object.assign(AG, { RichMathText });
})((window.AG = window.AG || {}));
