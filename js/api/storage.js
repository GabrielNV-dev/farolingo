(function (AG) {
  'use strict';

  const {
    calculateRetrievability,
    extractCoreAnswerOnly,
    normalizeHydratedCardFields,
    previewCardIntervals,
    reconcileStreakFromRevlog,
    truncatePreservingMath,
  } = AG;

  const LEGACY_STORAGE_KEY = 'farolingo_portable_db_v1';

  const IDB_NAME = 'farolingo_idb_v2';

  const IDB_STORE = 'kv';

  const IDB_MAIN_KEY = 'main_state';

  /** Conta que ficou com os dados criados antes de existir o login. */
  const IDB_OWNER_KEY = 'owner_uid';

  let userKey = null;
  let ownsLegacyData = false;

  let memoryCache = null;

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        return reject(new Error('IndexedDB indisponível'));
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const r = tx.objectStore(IDB_STORE).get(key);
        r.onsuccess = () => resolve(r.result || null);
        r.onerror = () => reject(r.error);
      });
    } catch {
      return null;
    }
  }

  async function idbSet(key, value) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const r = tx.objectStore(IDB_STORE).put(value, key);
        r.onsuccess = () => resolve(true);
        r.onerror = () => reject(r.error);
      });
    } catch {
      try {
        localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(value));
      } catch {}
    }
  }

  /** Estado inicial de uma conta nova: sem baralhos, sem cartões e sem nenhum conteúdo de terceiros. */
  function buildSeedState() {
    return {
      profile: {
        id: 1,
        name: 'Explorador',
        study_goal: 'Aprender de forma guiada e interativa',
        daily_minutes: 10,
        daily_xp_goal: 60,
        xp_total: 0,
        xp_today: 0,
        streak_days: 0,
        last_study_date: '',
        hearts: 5,
        relaxed_mode: true,
        onboarding_completed: false,
        auto_grade_enabled: true,
        teach_before_test: true,
        cognitive_progression: true,
        streak_v3_fixed: true,
      },
      decks: [],
      cards: [],
      revlog: [],
      nextDeckId: 1,
      nextCardId: 1,
    };
  }

  /**
   * Define de quem são os dados. A primeira conta que entrar neste navegador herda o
   * progresso que já existia; as demais começam com os baralhos iniciais.
   */
  async function setStorageUser(uid) {
    userKey = `${IDB_MAIN_KEY}:${uid}`;
    memoryCache = null;

    let owner = await idbGet(IDB_OWNER_KEY);
    if (!owner) {
      owner = uid;
      const previous = await idbGet(IDB_MAIN_KEY);
      if (previous) await idbSet(userKey, previous);
      await idbSet(IDB_OWNER_KEY, uid);
    }
    ownsLegacyData = owner === uid;
  }

  async function loadStateAsync() {
    if (memoryCache) return memoryCache;
    if (!userKey) throw new Error('Nenhum usuário conectado.');

    const fromIdb = await idbGet(userKey);
    if (fromIdb && Array.isArray(fromIdb.decks)) {
      if (fromIdb.profile && !fromIdb.profile.streak_v3_fixed) {
        const fixed = reconcileStreakFromRevlog(fromIdb.profile, fromIdb.revlog || [], Date.now());
        Object.assign(fromIdb.profile, fixed, { streak_v3_fixed: true });
        await idbSet(userKey, fromIdb);
      }
      memoryCache = fromIdb;
      return memoryCache;
    }

    // Migração transparente de dados antigos do localStorage para IndexedDB!
    try {
      const legacyRaw = ownsLegacyData ? localStorage.getItem(LEGACY_STORAGE_KEY) : null;
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (parsed && Array.isArray(parsed.decks)) {
          if (parsed.profile) {
            if (parsed.profile.cognitive_progression === undefined) {
              parsed.profile.cognitive_progression = true;
            }
            if (!parsed.profile.streak_v3_fixed) {
              const fixed = reconcileStreakFromRevlog(
                parsed.profile,
                parsed.revlog || [],
                Date.now(),
              );
              Object.assign(parsed.profile, fixed, { streak_v3_fixed: true });
            }
          }
          memoryCache = parsed;
          await idbSet(userKey, memoryCache);
          return memoryCache;
        }
      }
    } catch {}

    memoryCache = buildSeedState();
    await idbSet(userKey, memoryCache);
    return memoryCache;
  }

  async function saveStateAsync(state) {
    memoryCache = state;
    await idbSet(userKey, state);
  }

  function shuffleList(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function hydrateLocalCard(c, nowMs = Date.now(), desiredRetention = undefined) {
    const r = calculateRetrievability(c, nowMs);
    return normalizeHydratedCardFields({
      ...c,
      variants: Array.isArray(c.variants) ? c.variants : [],
      mindmap: c.mindmap || null,
      molecule_3d: c.molecule_3d || null,
      suspended: Boolean(c.suspended),
      retrievability: Number((r * 100).toFixed(1)),
      isDue: !c.suspended && (c.state === 'new' || c.due_ms <= nowMs),
      intervalPreview: previewCardIntervals(c, nowMs, undefined, desiredRetention),
      ratingPreviews: previewCardIntervals(c, nowMs, undefined, desiredRetention),
    });
  }

  function jsonResponse(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  Object.assign(AG, {
    hydrateLocalCard,
    jsonResponse,
    loadStateAsync,
    saveStateAsync,
    setStorageUser,
    shuffleList,
  });
})((window.AG = window.AG || {}));
