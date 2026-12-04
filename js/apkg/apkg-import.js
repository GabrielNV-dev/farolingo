(function (AG) {
  'use strict';

  const {
    FIELD_SEPARATOR,
    getSqlEngine,
    guessMime,
    maybeDecompress,
    parseClozeSegments,
    parseProtobufFields,
    preserveStructuredHtmlIfPresent,
    queryObjects,
    splitPreservingMath,
    stripHtml,
    truncatePreservingMath,
    uint8ToBase64,
    unwrapAllClozeText,
  } = AG;

  async function importApkgInBrowser(arrayBuffer, fallbackTitle = 'Baralho Importado (.apkg)') {
    const SQL = await getSqlEngine();
    const zip = await JSZip.loadAsync(arrayBuffer);

    const chosen =
      zip.file('collection.anki21b') ||
      zip.file('collection.anki21') ||
      zip.file('collection.anki2');

    if (!chosen) {
      throw new Error('Arquivo .apkg inválido: banco SQLite interno não encontrado.');
    }

    const sqliteBytes = maybeDecompress(await chosen.async('uint8array'));
    const db = new SQL.Database(sqliteBytes);

    // Extrai imagens do manifesto media
    const mediaUrlMap = {};
    const mediaEntry = zip.file('media');
    if (mediaEntry) {
      try {
        const rawManifest = maybeDecompress(await mediaEntry.async('uint8array'));
        const text = new TextDecoder().decode(rawManifest).trim();
        let manifest = {};
        if (text.startsWith('{')) {
          manifest = JSON.parse(text);
        } else {
          const top = parseProtobufFields(rawManifest);
          (top[1] || []).forEach((entryBuf, idx) => {
            const sub = parseProtobufFields(entryBuf);
            if (sub[1]?.[0]) {
              manifest[String(idx)] = new TextDecoder().decode(sub[1][0]);
            }
          });
        }

        for (const [k, filename] of Object.entries(manifest)) {
          const mf = zip.file(String(k));
          if (!mf || !filename) continue;
          const mime = guessMime(filename);
          if (!mime.startsWith('image/')) continue;
          const bytes = maybeDecompress(await mf.async('uint8array'));
          mediaUrlMap[filename] = `data:${mime};base64,${uint8ToBase64(bytes)}`;
        }
      } catch {}
    }

    try {
      let decks = {};
      const colRows = queryObjects(db, 'SELECT models, decks FROM col LIMIT 1');
      if (colRows[0]?.decks && String(colRows[0].decks).trim().length > 2) {
        try {
          decks = JSON.parse(colRows[0].decks);
        } catch {}
      }
      if (Object.keys(decks).length === 0) {
        for (const d of queryObjects(db, 'SELECT id, name FROM decks')) {
          decks[String(d.id)] = {
            id: d.id,
            name: String(d.name || '')
              .replace(/\x1f/g, '::')
              .replace(/\s*::\s*/g, '::'),
          };
        }
      }

      const deckNames = Object.values(decks).filter(
        (d) => d.name && !['default', 'padrão'].includes(String(d.name).toLowerCase()),
      );
      const deckTitle = String(deckNames[0]?.name || fallbackTitle).replace(/\s*::\s*/g, '::');

      const rows = queryObjects(
        db,
        `SELECT c.id as cid, c.did, c.ord, c.type, c.ivl, c.factor, c.reps, c.lapses, c.data as cdata,
              n.flds, n.tags
       FROM cards c JOIN notes n ON c.nid = n.id LIMIT 15000`,
      );

      const parsed = rows.map((r) => {
        let primaryImageUrl = '';
        const flds = String(r.flds || '')
          .split(FIELD_SEPARATOR)
          .map((fld) =>
            fld.replace(/<img\b[^>]*?\bsrc=(["'])([^"']+)\1[^>]*>/gi, (m, q, src) => {
              const clean = decodeURIComponent(src.trim());
              const resolved = mediaUrlMap[clean] || mediaUrlMap[src.trim()] || src;
              if (!primaryImageUrl && resolved) primaryImageUrl = resolved;
              return `<img src="${resolved}" style="max-width:100%;border-radius:12px" />`;
            }),
          );

        const rawFront = flds[0] || 'Pergunta';
        const rawBack = flds[1] || flds[0] || 'Resposta';

        const hasInteractiveDom =
          /<(script|svg|canvas|input|button|select|iframe|audio)\b/i.test(rawFront) ||
          /<(script|svg|canvas|input|button|select)\b/i.test(rawBack);
        const customHtml = hasInteractiveDom
          ? `<div class="anki-imported-template"><div>${rawFront}</div><details style="margin-top:14px"><summary style="cursor:pointer;font-weight:700;padding:8px 12px;background:#eef2ff;border-radius:10px;display:inline-block">👁️ Revelar Resposta</summary><div style="margin-top:10px">${rawBack}</div></details></div>`
          : '';

        // Trata Cloze {{c1::termo}} com chaves LaTeX balanceadas!
        let frontClean = stripHtml(rawFront);
        let backClean = stripHtml(rawBack);
        let displayBack = preserveStructuredHtmlIfPresent(rawBack, backClean);
        let clozeSentence = '';
        const clozeSegs = parseClozeSegments(rawFront);
        const firstCloze = clozeSegs.find((s) => s.type === 'cloze');
        if (firstCloze) {
          backClean = stripHtml(firstCloze.answer);
          displayBack = backClean;
          frontClean = stripHtml(
            clozeSegs.map((s) => (s.type === 'cloze' ? '[ ______ ]' : s.value)).join(''),
          );
          clozeSentence = stripHtml(
            clozeSegs
              .map((s) => (s.type === 'cloze' ? `{{c1::${stripHtml(s.answer)}}}` : s.value))
              .join(''),
          );
        }

        const extra = flds
          .slice(2)
          .map((x) => stripHtml(x))
          .filter(Boolean)
          .join(' | ');

        const rawSub = String(decks[String(r.did)]?.name || '')
          .replace(/\x1f/g, '::')
          .replace(/\s*::\s*/g, '::')
          .trim();
        const subPath =
          rawSub && !['default', 'padrão'].includes(rawSub.toLowerCase()) ? rawSub : deckTitle;

        return {
          deck_path: subPath,
          front: frontClean || 'Observe a imagem e responda:',
          back: backClean || 'Verificado',
          displayBack: displayBack || backClean || 'Verificado',
          hasInteractiveDom,
          customHtml,
          extra,
          clozeSentence: clozeSentence || `${frontClean}: {{c1::${backClean}}}`,
          primaryImageUrl,
          ivl: Math.max(0, Number(r.ivl || 0)),
          factor: Number(r.factor || 2500) / 1000,
          reps: Number(r.reps || 0),
          lapses: Number(r.lapses || 0),
          type: Number(r.type || 0),
          tags: String(r.tags || '')
            .trim()
            .split(/\s+/)
            .filter(Boolean),
        };
      });

      const uniqueBacks = Array.from(
        new Set(parsed.map((p) => p.back).filter((b) => b && b.length <= 120)),
      );

      const cards = parsed.map((item) => {
        const distractors = uniqueBacks.filter((b) => b !== item.back).slice(0, 3);
        while (distractors.length < 3) {
          distractors.push(`Alternativa complementar #${distractors.length + 1}`);
        }
        const blocks = splitPreservingMath(item.back);
        return {
          deck_path: item.deck_path || deckTitle,
          card_type: item.hasInteractiveDom ? 'html_interactive' : 'guided_concept',
          title: truncatePreservingMath(item.front, 50),
          front: unwrapAllClozeText(item.front),
          back: unwrapAllClozeText(item.displayBack || item.back),
          image_url: item.primaryImageUrl || '',
          image_caption: '',
          match_left: unwrapAllClozeText(item.front),
          match_right: unwrapAllClozeText(item.displayBack || item.back),
          explanation:
            item.extra ||
            `Importado do Anki ("${deckTitle}"): conecte "${truncatePreservingMath(item.front, 45)}" a "${truncatePreservingMath(item.back, 55)}".`,
          mnemonic: `Foco: "${blocks.slice(0, 3).join(' ')}"`,
          hint: /[$\\]/.test(item.back)
            ? 'Lembre da expressão matemática principal!'
            : `Começa com "${item.back.slice(0, 3)}..."`,
          cloze_sentence: item.clozeSentence,
          cloze_target: item.back,
          distractors,
          word_bank: { correctBlocks: blocks, distractorBlocks: ['outro', 'nunca', 'oposto'] },
          html_content: item.customHtml || '',
          css_content: '',
          js_content: '',
          state: item.type === 2 ? 'review' : item.type === 1 ? 'learning' : 'new',
          stability: item.ivl > 0 ? item.ivl : 0,
          difficulty: 5,
          ease_factor: item.factor || 2.5,
          interval_days: item.ivl,
          reps: item.reps,
          lapses: item.lapses,
          tags: Array.from(new Set([...item.tags, 'anki-original'])),
        };
      });

      return {
        title: deckTitle,
        description: `Baralho .apkg importado diretamente no navegador via SQLite WebAssembly (${cards.length} cartões).`,
        cards,
      };
    } finally {
      db.close();
    }
  }

  Object.assign(AG, { importApkgInBrowser });
})((window.AG = window.AG || {}));
