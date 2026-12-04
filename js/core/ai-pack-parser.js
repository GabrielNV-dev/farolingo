(function (AG) {
  'use strict';

  const {
    buildCompleteWordBankBlocks,
    buildFallbackInteractiveHtml,
    deriveCardSmartHint,
    extractCoreAnswerOnly,
    mergeBrokenMathBlocks,
    parseClozeSegments,
    repairCorruptedLatexControlChars,
    splitPreservingMath,
    stripHtmlKeepMath,
    svgToDataUri,
    truncatePreservingMath,
    unwrapAllClozeText,
  } = AG;

  /**
   * Escapa comandos LaTeX mal escapados dentro de strings JSON antes do JSON.parse
   * (ex: "$\Delta S = \frac{a}{b}$" -> "$\\Delta S = \\frac{a}{b}$").
   */
  function sanitizeUnescapedLatexInJson(rawJson = '') {
    // Substitui \ seguido de comando LaTeX (quando não precedido por outra \) dentro do JSON
    return rawJson.replace(
      /(?<!\\)\\(Delta|Gamma|Lambda|Omega|Phi|Pi|Psi|Sigma|Theta|Upsilon|Xi|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|frac|dfrac|tfrac|sqrt|sum|prod|int|oint|lim|infty|partial|nabla|pm|mp|times|div|cdot|ast|star|circ|bullet|leq|le|geq|ge|neq|ne|approx|equiv|cong|sim|propto|rightarrow|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|to|mapsto|vec|hat|bar|tilde|dot|ddot|overline|underline|overbrace|underbrace|left|right|big|Big|text|mathrm|mathbf|mathit|mathsf|mathcal|mathbb|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|ln|log|exp|deg|det|dim|ker|hom|arg|min|max|sup|inf|binom|choose|forall|exists|in|notin|subset|subseteq|cup|cap|emptyset|therefore|because|angle|perp|parallel|triangle)\b/g,
      '\\\\$1',
    );
  }

  function tryParseAiGeneratedPack(rawText = '') {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return null;

    let candidate = '';
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      candidate = fenceMatch[1].trim();
    } else if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      candidate = trimmed;
    } else {
      const firstBrace = trimmed.indexOf('{');
      const lastBrace = trimmed.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace && trimmed.includes('"cards"')) {
        candidate = trimmed.slice(firstBrace, lastBrace + 1);
      }
    }

    if (!candidate) return null;

    let parsed;
    try {
      parsed = JSON.parse(sanitizeUnescapedLatexInJson(candidate));
    } catch {
      try {
        parsed = JSON.parse(candidate);
      } catch {
        return null;
      }
    }

    const rawCards = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.cards)
        ? parsed.cards
        : null;

    if (!rawCards || rawCards.length === 0) return null;

    const deckMeta = (!Array.isArray(parsed) && parsed.deck) || {};

    const normalizedCards = rawCards
      .filter(
        (c) =>
          c &&
          (c.front ||
            c.question ||
            c.title ||
            c.html_content ||
            c.html ||
            c.interactive_html ||
            c.content_html),
      )
      .map((c, idx) => {
        let rawHtmlContent = repairCorruptedLatexControlChars(
          String(
            c.html_content ||
              c.html ||
              c.interactive_html ||
              c.content_html ||
              c.lab_html ||
              c.html_code ||
              '',
          ).trim(),
        );
        const rawCssContent = String(c.css_content || c.css || '').trim();
        const rawJsContent = String(c.js_content || c.js || '').trim();

        let rawBackInput = String(c.back || c.answer || '').trim();
        const backHasInteractiveDom =
          /<(button|input|select|script|canvas|iframe|details)\b|data-correct\s*=|data-answer\s*=/i.test(
            rawBackInput,
          );
        const backHasAnyHtml = /<\/?[a-zA-Z][^>]*>/.test(rawBackInput);

        // Se a IA colocou HTML interativo dentro de "back" (ou marcou html_interactive e pôs o HTML em "back"),
        // transfere automaticamente para html_content e extrai um resumo limpo para "back"!
        if (
          !rawHtmlContent &&
          (backHasInteractiveDom || (c.card_type === 'html_interactive' && backHasAnyHtml))
        ) {
          rawHtmlContent = repairCorruptedLatexControlChars(rawBackInput);
          const correctMatch = rawBackInput.match(
            /<[^>]*data-correct\s*=\s*["'](?:true|1)["'][^>]*>([\s\S]*?)<\/[a-zA-Z0-9]+>/i,
          );
          rawBackInput = correctMatch
            ? stripHtmlKeepMath(correctMatch[1])
            : stripHtmlKeepMath(rawBackInput) || 'Exercício concluído com sucesso';
        }

        const isHtml =
          c.card_type === 'html_interactive' ||
          c.visual_format === 'interactive_lab' ||
          c.visual_format === 'mindmap' ||
          Boolean(rawHtmlContent);

        const front = unwrapAllClozeText(
          String(c.front || c.question || c.title || `Questão #${idx + 1}`).trim(),
        );
        const back = unwrapAllClozeText(
          String(rawBackInput || c.title || 'Concluído com sucesso').trim(),
        );
        const cleanBackPlain = stripHtmlKeepMath(back) || back;
        const title = truncatePreservingMath(
          unwrapAllClozeText(String(c.title || front).trim()),
          56,
        );

        const resolvedImage = svgToDataUri(c.image_url || c.image_svg || c.image || '');
        const imageCaption = String(c.image_caption || '').trim();

        const coreBackOnly = extractCoreAnswerOnly(back);
        const mathSafeTokens = splitPreservingMath(stripHtmlKeepMath(coreBackOnly));
        const defaultBlocks = buildCompleteWordBankBlocks(back, 10);

        const distractors = Array.isArray(c.distractors)
          ? c.distractors
              .map((d) => repairCorruptedLatexControlChars(String(d).trim()))
              .filter(Boolean)
          : [];
        while (distractors.length < 3) {
          distractors.push(`Alternativa incorreta #${distractors.length + 1}`);
        }

        const rawCorrectBlocks =
          Array.isArray(c.word_bank?.correctBlocks) && c.word_bank.correctBlocks.length > 0
            ? mergeBrokenMathBlocks(
                c.word_bank.correctBlocks.map((b) =>
                  stripHtmlKeepMath(repairCorruptedLatexControlChars(String(b))),
                ),
              )
            : defaultBlocks;

        const distractorBlocks =
          Array.isArray(c.word_bank?.distractorBlocks) && c.word_bank.distractorBlocks.length > 0
            ? mergeBrokenMathBlocks(
                c.word_bank.distractorBlocks.map((b) =>
                  stripHtmlKeepMath(repairCorruptedLatexControlChars(String(b))),
                ),
              )
            : ['porém', 'nunca', 'oposto'];

        const clozeTarget = repairCorruptedLatexControlChars(
          String(
            c.cloze_target ||
              mathSafeTokens.find((w) => w.length >= 3) ||
              mathSafeTokens[0] ||
              cleanBackPlain,
          ).trim(),
        );
        const clozeRawSentence = repairCorruptedLatexControlChars(
          String(c.cloze_sentence || `${title}: {{c1::${clozeTarget}}}`).trim(),
        );
        // Extrai o alvo real da lacuna caso cloze_sentence tenha {{c1::...}} com LaTeX e chaves aninhadas!
        const parsedCloze = parseClozeSegments(clozeRawSentence).find((s) => s.type === 'cloze');
        const finalClozeTarget = stripHtmlKeepMath(
          parsedCloze?.answer || unwrapAllClozeText(clozeTarget),
        );
        const clozeSentence = clozeRawSentence;

        const baseTags = Array.isArray(c.tags)
          ? c.tags.map((t) => String(t).toLowerCase().trim().replace(/\s+/g, '-')).filter(Boolean)
          : ['estudo'];

        if (c.visual_format === 'mindmap' && !baseTags.includes('mapa-mental')) {
          baseTags.push('mapa-mental');
        }
        if (c.visual_format === 'code_or_formula' && !baseTags.includes('codigo-formula')) {
          baseTags.push('codigo-formula');
        }

        // Normaliza variações dinâmicas de questões práticas (anti-decoreba de números!)
        const normalizedVariants = Array.isArray(c.variants)
          ? c.variants
              .map((v) => ({
                front: unwrapAllClozeText(
                  repairCorruptedLatexControlChars(String(v?.front || '').trim()),
                ),
                back: unwrapAllClozeText(
                  repairCorruptedLatexControlChars(String(v?.back || '').trim()),
                ),
                distractors: Array.isArray(v?.distractors)
                  ? v.distractors
                      .map((d) =>
                        unwrapAllClozeText(
                          repairCorruptedLatexControlChars(String(d || '').trim()),
                        ),
                      )
                      .filter(Boolean)
                      .slice(0, 3)
                  : [],
              }))
              .filter((v) => v.front && v.back)
              .slice(0, 5)
          : [];

        // Normaliza Mapa Mental de Lacunas (`mindmap_cloze`) para Humanas / Biologia / Geral
        let normalizedMindmap = null;
        if (
          c.mindmap &&
          typeof c.mindmap === 'object' &&
          Array.isArray(c.mindmap.branches) &&
          c.mindmap.branches.length > 0
        ) {
          normalizedMindmap = {
            root: repairCorruptedLatexControlChars(String(c.mindmap.root || title).trim()),
            branches: c.mindmap.branches
              .map((b, bIdx) => ({
                relation: repairCorruptedLatexControlChars(
                  String(b?.relation || `Ramo ${bIdx + 1}`).trim(),
                ),
                label: repairCorruptedLatexControlChars(String(b?.label || b?.title || '').trim()),
                subnodes: Array.isArray(b?.subnodes)
                  ? b.subnodes
                      .map((s) => repairCorruptedLatexControlChars(String(s || '').trim()))
                      .filter(Boolean)
                  : [],
              }))
              .filter((b) => b.label),
          };
          if (normalizedMindmap.branches.length === 0) normalizedMindmap = null;
        }

        // Normaliza Estrutura Espacial 3D Interativa (`molecule_3d`) para Química
        let normalizedMolecule3d = null;
        if (c.molecule_3d && typeof c.molecule_3d === 'object') {
          const rawAtoms = Array.isArray(c.molecule_3d.atoms)
            ? c.molecule_3d.atoms
                .map((a) => ({
                  el: String(a?.el || a?.element || 'C').trim(),
                  x: Number(a?.x || 0),
                  y: Number(a?.y || 0),
                  z: Number(a?.z || 0),
                  chiral: Boolean(a?.chiral),
                  label: a?.label ? String(a.label) : '',
                }))
                .slice(0, 60)
            : [];
          const rawBonds = Array.isArray(c.molecule_3d.bonds)
            ? c.molecule_3d.bonds
                .map((bd) =>
                  Array.isArray(bd)
                    ? [Number(bd[0] || 0), Number(bd[1] || 0), Number(bd[2] || 1)]
                    : [Number(bd?.a || 0), Number(bd?.b || 0), Number(bd?.order || 1)],
                )
                .filter(([a, b]) => a >= 0 && b >= 0 && a !== b)
            : [];
          if (rawAtoms.length >= 2 || c.molecule_3d.preset) {
            normalizedMolecule3d = {
              name: String(c.molecule_3d.name || title).trim(),
              formula: String(c.molecule_3d.formula || '').trim(),
              geometry_note: repairCorruptedLatexControlChars(
                String(c.molecule_3d.geometry_note || '').trim(),
              ),
              preset: String(c.molecule_3d.preset || '').trim(),
              atoms: rawAtoms,
              bonds: rawBonds,
            };
          }
        }

        const bestMode = String(c.best_mode || c.preferred_mode || '')
          .toLowerCase()
          .trim();
        if (bestMode === 'flashcard' && !baseTags.includes('modo-flashcard')) {
          baseTags.push('modo-flashcard');
        } else if (bestMode === 'cloze' && !baseTags.includes('modo-cloze')) {
          baseTags.push('modo-cloze');
        } else if (bestMode === 'quiz' && !baseTags.includes('modo-quiz')) {
          baseTags.push('modo-quiz');
        } else if (bestMode === 'word_bank' && !baseTags.includes('modo-blocos')) {
          baseTags.push('modo-blocos');
        } else if (
          (bestMode === 'mindmap_cloze' || bestMode === 'mindmap' || normalizedMindmap) &&
          !baseTags.includes('modo-mapa-lacuna')
        ) {
          if (normalizedMindmap) {
            baseTags.push('modo-mapa-lacuna');
            if (!baseTags.includes('mapa-mental')) baseTags.push('mapa-mental');
          }
        }
        if (normalizedMolecule3d && !baseTags.includes('quimica-3d')) {
          baseTags.push('quimica-3d');
        }
        if (normalizedVariants.length > 0 && !baseTags.includes('valores-dinamicos')) {
          baseTags.push('valores-dinamicos');
        }

        const looksLikePracticeQuestion =
          Boolean(c.is_question) ||
          /^(pr[áa]tica|quest[ãa]o|exerc[íi]cio|exemplo\s*pr[áa]tico|desafio)\b/i.test(title) ||
          baseTags.some((t) => /^(questao|questão|pratica|prática|exercicio|exercício)/.test(t));
        if (looksLikePracticeQuestion && !baseTags.includes('questao-pratica')) {
          baseTags.push('questao-pratica');
        }

        const explanationText = unwrapAllClozeText(
          String(c.explanation || `${title}: ${cleanBackPlain}.`),
        );

        // Garantia absoluta contra caixa branca vazia: se for html_interactive e não veio html_content,
        // sintetiza automaticamente o laboratório interativo completo a partir da pergunta e alternativas!
        const finalHtmlContent =
          isHtml && !rawHtmlContent
            ? buildFallbackInteractiveHtml({
                title,
                front,
                back: cleanBackPlain,
                distractors: distractors.slice(0, 3),
                explanation: explanationText,
              })
            : rawHtmlContent;

        return {
          card_type: isHtml ? 'html_interactive' : 'guided_concept',
          visual_format: String(c.visual_format || (isHtml ? 'interactive_lab' : 'duolingo')),
          title,
          front,
          back,
          image_url: resolvedImage,
          image_caption: imageCaption,
          match_left: unwrapAllClozeText(String(c.match_left || front || title)).trim(),
          match_right: unwrapAllClozeText(String(c.match_right || coreBackOnly)).trim(),
          explanation: explanationText,
          mnemonic: unwrapAllClozeText(String(c.mnemonic || '')),
          hint: deriveCardSmartHint(
            {
              hint: c.hint,
              mnemonic: c.mnemonic,
              back,
              explanation: c.explanation || '',
            },
            1,
          ),
          cloze_sentence: clozeSentence,
          cloze_target: finalClozeTarget,
          audio_lang: String(c.audio_lang || ''),
          audio_text: String(c.audio_text || ''),
          distractors: distractors.slice(0, 3),
          word_bank: {
            correctBlocks: rawCorrectBlocks,
            distractorBlocks: distractorBlocks.slice(0, 4),
          },
          html_content: finalHtmlContent,
          css_content: rawCssContent,
          js_content: rawJsContent,
          variants: normalizedVariants,
          mindmap: normalizedMindmap,
          molecule_3d: normalizedMolecule3d,
          tags: baseTags,
        };
      });

    if (normalizedCards.length === 0) return null;

    return {
      isAiPack: true,
      deckMeta: {
        title: deckMeta.title || '',
        description: deckMeta.description || 'Unidade simplificada com 100% de cobertura.',
        category: deckMeta.category || 'Estudo Estruturado',
        icon: deckMeta.icon || '🧠',
        color: deckMeta.color || '#7c3aed',
      },
      coverageSummary: Array.isArray(parsed?.coverage_summary) ? parsed.coverage_summary : [],
      cards: normalizedCards,
    };
  }

  Object.assign(AG, { tryParseAiGeneratedPack });
})((window.AG = window.AG || {}));
