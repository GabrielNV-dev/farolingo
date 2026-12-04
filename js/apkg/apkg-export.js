(function (AG) {
  'use strict';

  const { FIELD_SEPARATOR, getSqlEngine, stripHtml } = AG;

  /**
   * Exporta um baralho para um arquivo binário `.apkg` válido diretamente no navegador (Modo Portátil / Mobile)!
   */
  async function exportDeckToApkgInBrowser(deck, cards = []) {
    const SQL = await getSqlEngine();
    const db = new SQL.Database();

    try {
      db.run(`
      CREATE TABLE col (id integer PRIMARY KEY, crt integer NOT NULL, mod integer NOT NULL, scm integer NOT NULL, ver integer NOT NULL, dty integer NOT NULL, usn integer NOT NULL, ls integer NOT NULL, conf text NOT NULL, models text NOT NULL, decks text NOT NULL, dconf text NOT NULL, tags text NOT NULL);
      CREATE TABLE notes (id integer PRIMARY KEY, guid text NOT NULL, mid integer NOT NULL, mod integer NOT NULL, usn integer NOT NULL, tags text NOT NULL, flds text NOT NULL, sfld integer NOT NULL, csum integer NOT NULL, flags integer NOT NULL, data text NOT NULL);
      CREATE TABLE cards (id integer PRIMARY KEY, nid integer NOT NULL, did integer NOT NULL, ord integer NOT NULL, mod integer NOT NULL, usn integer NOT NULL, type integer NOT NULL, queue integer NOT NULL, due integer NOT NULL, ivl integer NOT NULL, factor integer NOT NULL, reps integer NOT NULL, lapses integer NOT NULL, left integer NOT NULL, odue integer NOT NULL, odid integer NOT NULL, flags integer NOT NULL, data text NOT NULL);
      CREATE TABLE revlog (id integer PRIMARY KEY, cid integer NOT NULL, usn integer NOT NULL, ease integer NOT NULL, ivl integer NOT NULL, lastIvl integer NOT NULL, factor integer NOT NULL, time integer NOT NULL, type integer NOT NULL);
      CREATE TABLE graves (usn integer NOT NULL, oid integer NOT NULL, type integer NOT NULL);
    `);

      const nowSec = Math.floor(Date.now() / 1000);
      const nowMs = Date.now();
      const deckId = nowMs;
      const modelId = nowMs + 10;

      const models = {
        [modelId]: {
          id: modelId,
          name: `${deck.title} (Farolingo)`,
          type: 0,
          mod: nowSec,
          usn: -1,
          sortf: 0,
          did: deckId,
          tmpls: [
            {
              name: 'Card 1',
              ord: 0,
              qfmt: '<div class="front">{{Front}}</div>',
              afmt: '{{FrontSide}}<hr id="answer"><div class="back">{{Back}}</div>{{#Explanation}}<div class="explain">{{Explanation}}</div>{{/Explanation}}',
              bqfmt: '',
              bafmt: '',
              did: null,
            },
          ],
          flds: [
            { name: 'Front', ord: 0, sticky: false, rtl: false, font: 'Inter', size: 20 },
            { name: 'Back', ord: 1, sticky: false, rtl: false, font: 'Inter', size: 18 },
            { name: 'Explanation', ord: 2, sticky: false, rtl: false, font: 'Inter', size: 15 },
          ],
          css: '.card { font-family: sans-serif; font-size: 18px; text-align: center; padding: 20px; } .front { font-weight: 700; } .back { color: #059669; font-weight: 600; margin-top: 12px; }',
          latexPre: '',
          latexPost: '',
          tags: [],
          vers: [],
        },
      };

      const decks = {
        1: {
          id: 1,
          name: 'Default',
          mod: nowSec,
          usn: -1,
          lrnToday: [0, 0],
          revToday: [0, 0],
          newToday: [0, 0],
          timeToday: [0, 0],
          collapsed: false,
          desc: '',
          dyn: 0,
          conf: 1,
        },
        [deckId]: {
          id: deckId,
          name: deck.title,
          mod: nowSec,
          usn: -1,
          lrnToday: [0, 0],
          revToday: [0, 0],
          newToday: [0, 0],
          timeToday: [0, 0],
          collapsed: false,
          desc: deck.description || '',
          dyn: 0,
          conf: 1,
        },
      };

      const conf = {
        nextPos: 1,
        estTimes: true,
        activeDecks: [deckId],
        sortType: 'noteFld',
        timeLim: 0,
        sortBackwards: false,
        addToCur: true,
        curDeck: deckId,
        newBury: true,
        newSpread: 0,
        dueCounts: true,
        curModel: String(modelId),
        collapseTime: 1200,
      };
      const dconf = {
        1: {
          id: 1,
          name: 'Default',
          replayq: true,
          lapse: { leechFails: 8, minInt: 1, delays: [10], leechAction: 0, mult: 0 },
          rev: {
            perDay: 200,
            fuzz: 0.05,
            ivlFct: 1,
            maxIvl: 36500,
            ease4: 1.3,
            bury: true,
            minSpace: 1,
          },
          timer: 0,
          maxTaken: 60,
          usn: 0,
          new: {
            perDay: 20,
            delays: [1, 10],
            separate: true,
            ints: [1, 4, 7],
            initialFactor: 2500,
            bury: true,
            order: 1,
          },
          mod: 0,
          autoplay: true,
        },
      };

      db.run('INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, "{}")', [
        nowSec,
        nowSec,
        nowMs,
        JSON.stringify(conf),
        JSON.stringify(models),
        JSON.stringify(decks),
        JSON.stringify(dconf),
      ]);

      cards.forEach((c, idx) => {
        const nid = nowMs + 100 + idx;
        const cid = nowMs + 50000 + idx;
        const guid = `ag${nid.toString(36)}`;
        const backField =
          c.card_type === 'html_interactive' && c.html_content ? c.html_content : c.back;
        const flds = [c.front || '', backField || '', c.explanation || ''].join(FIELD_SEPARATOR);
        const stateType =
          c.state === 'review' ? 2 : c.state === 'learning' || c.state === 'relearning' ? 1 : 0;
        const ivl = Math.max(0, Math.round(c.interval_days || 0));
        const factor = Math.round((c.ease_factor || 2.5) * 1000);
        const fsrsData = JSON.stringify({ s: c.stability || 0, d: c.difficulty || 5 });

        db.run('INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, 0, 0, "")', [
          nid,
          guid,
          modelId,
          nowSec,
          ` ${(c.tags || []).join(' ')} `,
          flds,
          stripHtml(c.front).slice(0, 60),
        ]);
        db.run('INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?)', [
          cid,
          nid,
          deckId,
          nowSec,
          stateType,
          stateType,
          stateType === 0 ? idx + 1 : Math.max(1, ivl),
          ivl,
          factor,
          c.reps || 0,
          c.lapses || 0,
          fsrsData,
        ]);
      });

      const sqliteBytes = db.export();
      const zip = new JSZip();
      zip.file('collection.anki2', sqliteBytes);
      zip.file('media', '{}');
      return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    } finally {
      db.close();
    }
  }

  Object.assign(AG, { exportDeckToApkgInBrowser });
})((window.AG = window.AG || {}));
