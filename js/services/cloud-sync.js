(function (AG) {
  'use strict';

  /**
   * Sincronização do progresso com o Firebase (Firestore), por conta de usuário.
   *
   * Onde fica: users/{uid}/backup/meta  +  users/{uid}/backup/chunk_0..N
   * O estado inteiro (perfil, baralhos, cartões e histórico FSRS) é compactado e dividido
   * em pedaços, porque cada documento do Firestore aceita no máximo ~1 MB.
   * Usa a API REST do Firestore com o token de login da pessoa, sem precisar de outro SDK.
   *
   * Fluxo: ao abrir o app (e ao voltar para a aba) baixa o que houver na nuvem;
   * a cada alteração (scheduleBackgroundCloudPush) envia o estado novo após ~1,5 s.
   */

  const CHUNK_CHARS = 250000;
  const PUSH_DELAY_MS = 1500;
  const PULL_TIMEOUT_MS = 10000;
  const PULLED_EVENT = 'farolingo:cloud-pulled';

  let status = { connected: false, syncing: false, lastSyncedAt: null, error: '' };
  const listeners = new Set();

  function emit(patch) {
    status = { ...status, ...patch };
    listeners.forEach((fn) => fn({ ...status }));
  }

  function subscribeCloudSyncStatus(fn) {
    listeners.add(fn);
    fn({ ...status });
    return () => listeners.delete(fn);
  }

  // ---------- identificação local ----------

  function currentUid() {
    try {
      return AG.authService?.currentUser()?.uid || null;
    } catch {
      return null;
    }
  }

  function deviceId() {
    try {
      let id = localStorage.getItem('farolingo_device_id');
      if (!id) {
        id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem('farolingo_device_id', id);
      }
      return id;
    } catch {
      return 'device-unknown';
    }
  }

  const metaKey = (uid) => `farolingo_cloud_v1:${uid}`;

  function readLocalMeta(uid) {
    const base = { lastSyncedCloudAt: 0, dirty: false };
    try {
      return { ...base, ...JSON.parse(localStorage.getItem(metaKey(uid)) || '{}') };
    } catch {
      return base;
    }
  }

  function writeLocalMeta(uid, patch) {
    const next = { ...readLocalMeta(uid), ...patch };
    try {
      localStorage.setItem(metaKey(uid), JSON.stringify(next));
    } catch {}
    return next;
  }

  // ---------- compactação ----------

  const canGzip =
    typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

  function bytesToBase64(bytes) {
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function encodePayload(text) {
    if (!canGzip) return { encoding: 'json', data: text };
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = new Uint8Array(await new Response(stream).arrayBuffer());
    return { encoding: 'gzip-base64', data: bytesToBase64(buf) };
  }

  async function decodePayload(data, encoding) {
    if (encoding !== 'gzip-base64') return data;
    if (!canGzip) throw new Error('Este navegador não consegue abrir o backup compactado.');
    const stream = new Blob([base64ToBytes(data)])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }

  // ---------- Firestore (REST) ----------

  const docRoot = () => `projects/${AG.firebaseConfig.projectId}/databases/(default)/documents`;
  const restBase = () => `https://firestore.googleapis.com/v1/${docRoot()}`;
  const docPath = (uid, name) => `users/${uid}/backup/${name}`;
  const isMissingDatabase = (body) =>
    /database/i.test(body?.error?.message || '') && /exist/i.test(body?.error?.message || '');

  function friendlyHttpError(httpStatus, body) {
    const msg = body?.error?.message || '';
    if (httpStatus === 403 || body?.error?.status === 'PERMISSION_DENIED') {
      return 'O Firestore recusou o acesso. Publique as regras do arquivo firestore.rules no console do Firebase.';
    }
    if (httpStatus === 404 && isMissingDatabase(body)) {
      return 'O Firestore ainda não foi criado no console do Firebase (Build → Firestore Database).';
    }
    if (httpStatus === 401) return 'Sessão expirada. Saia e entre de novo.';
    return `Falha ao falar com a nuvem (${httpStatus}${msg ? `: ${msg}` : ''}).`;
  }

  async function firestoreFetch(url, options = {}) {
    const user = AG.authService?.currentUser();
    if (!user) throw new Error('Nenhum usuário conectado.');
    const token = await user.getIdToken();
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    let body = null;
    try {
      body = await res.json();
    } catch {}
    return { res, body };
  }

  const num = (field) => Number(field?.integerValue ?? field?.doubleValue ?? 0);

  async function fetchRemoteMeta(uid) {
    const { res, body } = await firestoreFetch(`${restBase()}/${docPath(uid, 'meta')}`);
    if (res.status === 404 && !isMissingDatabase(body)) return null;
    if (!res.ok) throw new Error(friendlyHttpError(res.status, body));
    const f = body.fields || {};
    return {
      updatedAt: num(f.updatedAt),
      chunks: num(f.chunks),
      encoding: f.encoding?.stringValue || 'json',
      deviceId: f.deviceId?.stringValue || '',
    };
  }

  async function downloadState(uid, meta) {
    const names = Array.from(
      { length: meta.chunks },
      (_, i) => `${docRoot()}/${docPath(uid, `chunk_${i}`)}`,
    );
    const { res, body } = await firestoreFetch(`${restBase()}:batchGet`, {
      method: 'POST',
      body: JSON.stringify({ documents: names }),
    });
    if (!res.ok) throw new Error(friendlyHttpError(res.status, body));
    const byName = new Map();
    for (const item of Array.isArray(body) ? body : []) {
      if (item.found) byName.set(item.found.name, item.found.fields?.data?.stringValue || '');
    }
    const parts = names.map((n) => byName.get(n));
    if (parts.some((p) => p === undefined)) {
      throw new Error('Backup na nuvem incompleto. Tente de novo.');
    }
    const text = await decodePayload(parts.join(''), meta.encoding);
    const parsed = JSON.parse(text);
    if (!parsed?.state || !Array.isArray(parsed.state.decks)) {
      throw new Error('Backup na nuvem inválido.');
    }
    return parsed.state;
  }

  // ---------- mesclagem (só quando os dois lados mudaram) ----------

  function mergeStates(local, remote) {
    const lp = local.profile || {};
    const rp = remote.profile || {};
    const remoteIsNewerDay = String(rp.last_study_date || '') > String(lp.last_study_date || '');
    local.profile = {
      ...rp,
      ...lp,
      xp_total: Math.max(Number(lp.xp_total || 0), Number(rp.xp_total || 0)),
      streak_days: Math.max(Number(lp.streak_days || 0), Number(rp.streak_days || 0)),
      last_study_date: remoteIsNewerDay
        ? rp.last_study_date
        : lp.last_study_date || rp.last_study_date || '',
      xp_today: remoteIsNewerDay ? Number(rp.xp_today || 0) : Number(lp.xp_today || 0),
      onboarding_completed: Boolean(lp.onboarding_completed || rp.onboarding_completed),
    };

    const deckMap = {};
    for (const d of remote.decks || []) {
      const found = (local.decks || []).find(
        (x) => (d.slug && x.slug === d.slug) || x.title === d.title,
      );
      if (found) {
        deckMap[d.id] = found.id;
        found.crowns = Math.max(Number(found.crowns || 0), Number(d.crowns || 0));
      } else {
        const id = local.nextDeckId++;
        deckMap[d.id] = id;
        local.decks.push({ ...d, id });
      }
    }

    const PROGRESS = [
      'taught',
      'suspended',
      'state',
      'stability',
      'difficulty',
      'ease_factor',
      'interval_days',
      'due_ms',
      'last_review_ms',
      'reps',
      'lapses',
      'leeched',
    ];
    const cardMap = {};
    for (const c of remote.cards || []) {
      const deckId = deckMap[c.deck_id];
      if (!deckId) continue;
      const found = local.cards.find((x) => x.deck_id === deckId && x.front === c.front);
      if (found) {
        cardMap[c.id] = found.id;
        if (Number(c.last_review_ms || 0) > Number(found.last_review_ms || 0)) {
          for (const k of PROGRESS) if (c[k] !== undefined) found[k] = c[k];
        }
      } else {
        const id = local.nextCardId++;
        cardMap[c.id] = id;
        local.cards.push({ ...c, id, deck_id: deckId });
      }
    }

    const seen = new Set((local.revlog || []).map((r) => r.id));
    for (const r of remote.revlog || []) {
      const mapped = cardMap[r.card_id];
      if (!mapped || seen.has(r.id)) continue;
      seen.add(r.id);
      local.revlog.push({ ...r, card_id: mapped });
    }
    local.revlog.sort((a, b) => Number(a.reviewed_at_ms || 0) - Number(b.reviewed_at_ms || 0));
  }

  const localHasProgress = (state) =>
    (state.cards || []).length > 0 ||
    (state.decks || []).length > 0 ||
    (state.revlog || []).length > 0 ||
    Boolean(state.profile?.onboarding_completed);

  // ---------- baixar ----------

  let pulling = null;

  function notifyPulled() {
    try {
      window.dispatchEvent(new Event(PULLED_EVENT));
    } catch {}
  }

  /** Retorna true se o estado local foi alterado com dados da nuvem. */
  function pullFromCloud() {
    if (pulling) return pulling;
    pulling = (async () => {
      const uid = currentUid();
      if (!uid) return false;
      emit({ syncing: true, error: '' });
      try {
        const remote = await fetchRemoteMeta(uid);
        const local = readLocalMeta(uid);
        const state = await AG.loadStateAsync();
        emit({ connected: true });

        if (!remote) {
          if (local.dirty || localHasProgress(state)) schedulePush(300);
          return false;
        }

        if (remote.updatedAt === local.lastSyncedCloudAt) {
          if (local.dirty) schedulePush(300);
          emit({ lastSyncedAt: remote.updatedAt });
          return false;
        }

        const remoteState = await downloadState(uid, remote);
        const unsynced =
          local.dirty || (local.lastSyncedCloudAt === 0 && localHasProgress(state));

        if (!unsynced) {
          await AG.saveStateAsync(remoteState);
          writeLocalMeta(uid, { lastSyncedCloudAt: remote.updatedAt, dirty: false });
        } else {
          mergeStates(state, remoteState);
          await AG.saveStateAsync(state);
          writeLocalMeta(uid, { dirty: true });
          schedulePush(300);
        }
        emit({ lastSyncedAt: remote.updatedAt });
        notifyPulled();
        return true;
      } catch (err) {
        console.error('Farolingo: falha ao baixar da nuvem', err);
        emit({ error: err.message || 'Falha ao sincronizar.' });
        return false;
      } finally {
        emit({ syncing: false });
        pulling = null;
      }
    })();
    return pulling;
  }

  /** Usado na abertura do app: espera a nuvem, mas nunca trava a entrada por mais que alguns segundos. */
  function autoPullAndMergeFromCloudOnBoot() {
    return Promise.race([
      pullFromCloud(),
      new Promise((resolve) => setTimeout(() => resolve(false), PULL_TIMEOUT_MS)),
    ]);
  }

  // ---------- enviar ----------

  let pushTimer = null;
  let pushing = false;
  let pushAgain = false;
  let changeCounter = 0;

  function schedulePush(delay = PUSH_DELAY_MS) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(pushNow, delay);
  }

  /** Chamada por todo o app depois de salvar/revisar algo. */
  function scheduleBackgroundCloudPush() {
    const uid = currentUid();
    if (!uid) return;
    changeCounter++;
    writeLocalMeta(uid, { dirty: true });
    schedulePush();
  }

  async function pushNow() {
    clearTimeout(pushTimer);
    const uid = currentUid();
    if (!uid) return;
    if (pushing) {
      pushAgain = true;
      return;
    }
    pushing = true;
    emit({ syncing: true, error: '' });
    try {
      // Se outro aparelho enviou algo enquanto este tinha mudanças, mescla antes de sobrescrever.
      const remote = await fetchRemoteMeta(uid);
      const local = readLocalMeta(uid);
      if (
        remote &&
        remote.updatedAt !== local.lastSyncedCloudAt &&
        remote.deviceId !== deviceId()
      ) {
        await pullFromCloud();
      }

      const counterAtStart = changeCounter;
      const state = await AG.loadStateAsync();
      const { encoding, data } = await encodePayload(
        JSON.stringify({ format: 'farolingo-sync-v1', savedAt: Date.now(), state }),
      );

      const latest = (await fetchRemoteMeta(uid)) || remote;
      const oldChunks = latest?.chunks || 0;
      const pieces = [];
      for (let i = 0; i < data.length; i += CHUNK_CHARS) pieces.push(data.slice(i, i + CHUNK_CHARS));
      if (pieces.length === 0) pieces.push('');
      const updatedAt = Math.max(Date.now(), (latest?.updatedAt || 0) + 1);

      const writes = pieces.map((piece, i) => ({
        update: {
          name: `${docRoot()}/${docPath(uid, `chunk_${i}`)}`,
          fields: { data: { stringValue: piece } },
        },
      }));
      for (let i = pieces.length; i < oldChunks; i++) {
        writes.push({ delete: `${docRoot()}/${docPath(uid, `chunk_${i}`)}` });
      }
      writes.push({
        update: {
          name: `${docRoot()}/${docPath(uid, 'meta')}`,
          fields: {
            updatedAt: { integerValue: String(updatedAt) },
            chunks: { integerValue: String(pieces.length) },
            encoding: { stringValue: encoding },
            deviceId: { stringValue: deviceId() },
            schema: { integerValue: '1' },
          },
        },
      });

      const { res, body } = await firestoreFetch(`${restBase()}:commit`, {
        method: 'POST',
        body: JSON.stringify({ writes }),
      });
      if (!res.ok) throw new Error(friendlyHttpError(res.status, body));

      writeLocalMeta(uid, {
        lastSyncedCloudAt: updatedAt,
        dirty: changeCounter !== counterAtStart,
      });
      emit({ connected: true, lastSyncedAt: updatedAt, error: '' });
    } catch (err) {
      console.error('Farolingo: falha ao enviar para a nuvem', err);
      emit({ error: err.message || 'Falha ao sincronizar.' });
      // Continua marcado como pendente e tenta de novo mais tarde.
      pushAgain = false;
      schedulePush(30000);
    } finally {
      pushing = false;
      emit({ syncing: false });
      if (pushAgain) {
        pushAgain = false;
        schedulePush(300);
      }
    }
  }

  // ---------- voltar para a aba / fechar ----------

  document.addEventListener('visibilitychange', () => {
    const uid = currentUid();
    if (!uid) return;
    if (document.visibilityState === 'hidden') {
      if (readLocalMeta(uid).dirty) pushNow();
    } else if (!readLocalMeta(uid).dirty && !pushing) {
      pullFromCloud();
    }
  });

  window.addEventListener('online', () => {
    const uid = currentUid();
    if (uid && readLocalMeta(uid).dirty) schedulePush(500);
  });

  // Limpa restos de configurações antigas, se existirem neste navegador.
  try {
    localStorage.removeItem('farolingo_cloud_config_v1');
    localStorage.removeItem('farolingo_cloud_session_v1');
  } catch {}

  Object.assign(AG, {
    CLOUD_PULLED_EVENT: PULLED_EVENT,
    autoPullAndMergeFromCloudOnBoot,
    scheduleBackgroundCloudPush,
    subscribeCloudSyncStatus,
  });
})((window.AG = window.AG || {}));
