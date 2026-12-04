(function (AG) {
  'use strict';

  /**
   * Motor de Auto-Sincronização Silenciosa em Background (Supabase + Login Google)
   * Quando o usuário está logado com Google no Supabase, salva cada revisão/criação
   * automaticamente após 2 segundos de inatividade (debounce) e puxa atualizações ao abrir o app!
   */
  const CLOUD_CFG_KEY = 'ankiguia_cloud_config_v1';

  const CLOUD_AUTH_KEY = 'ankiguia_cloud_session_v1';

  let debounceTimer = null;

  let currentState = {
    connected: false,
    autoSyncEnabled: true,
    syncing: false,
    lastSyncedAt: null,
    error: '',
  };

  const listeners = new Set();

  function notify() {
    for (const fn of listeners) {
      try {
        fn({ ...currentState });
      } catch {}
    }
  }

  function getCloudCredentials() {
    try {
      const cfg = JSON.parse(localStorage.getItem(CLOUD_CFG_KEY) || '{}');
      const auth = JSON.parse(localStorage.getItem(CLOUD_AUTH_KEY) || 'null');
      const autoSyncEnabled = cfg.autoSync !== false;
      const connected = Boolean(cfg.url && cfg.anonKey && auth?.access_token);
      currentState.connected = connected;
      currentState.autoSyncEnabled = autoSyncEnabled;
      return {
        connected,
        autoSyncEnabled,
        url: (cfg.url || '').trim().replace(/\/+$/, ''),
        anonKey: (cfg.anonKey || '').trim(),
        accessToken: auth?.access_token || '',
        userId: auth?.user_id || '',
      };
    } catch {
      return {
        connected: false,
        autoSyncEnabled: false,
        url: '',
        anonKey: '',
        accessToken: '',
        userId: '',
      };
    }
  }

  function subscribeCloudSyncStatus(fn) {
    getCloudCredentials();
    listeners.add(fn);
    fn({ ...currentState });
    return () => listeners.delete(fn);
  }

  async function resolveCloudUserId(creds) {
    if (creds.userId) return creds.userId;
    const res = await fetch(`${creds.url}/auth/v1/user`, {
      headers: {
        apikey: creds.anonKey,
        Authorization: `Bearer ${creds.accessToken}`,
      },
    });
    if (!res.ok) return '';
    const user = await res.json();
    if (user?.id) {
      try {
        const auth = JSON.parse(localStorage.getItem(CLOUD_AUTH_KEY) || '{}');
        auth.user_id = user.id;
        localStorage.setItem(CLOUD_AUTH_KEY, JSON.stringify(auth));
      } catch {}
      return user.id;
    }
    return '';
  }

  async function pushSnapshotToCloudNow() {
    const creds = getCloudCredentials();
    if (!creds.connected) return false;

    currentState.syncing = true;
    currentState.error = '';
    notify();

    try {
      const userId = await resolveCloudUserId(creds);
      if (!userId) throw new Error('Sessão expirada');

      const expRes = await fetch('/api/sync/export');
      const snapshot = await expRes.json();

      const upRes = await fetch(`${creds.url}/rest/v1/ankiguia_sync`, {
        method: 'POST',
        headers: {
          apikey: creds.anonKey,
          Authorization: `Bearer ${creds.accessToken}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({
          user_id: userId,
          snapshot,
          updated_at: new Date().toISOString(),
        }),
      });

      if (!upRes.ok) throw new Error('Falha ao salvar na nuvem');
      currentState.lastSyncedAt = Date.now();
      currentState.syncing = false;
      notify();
      return true;
    } catch (err) {
      currentState.syncing = false;
      currentState.error = err.message || 'Erro de auto-sync';
      notify();
      return false;
    }
  }

  function scheduleBackgroundCloudPush(delayMs = 2000) {
    const creds = getCloudCredentials();
    if (!creds.connected || !creds.autoSyncEnabled) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      pushSnapshotToCloudNow();
    }, delayMs);
  }

  async function autoPullAndMergeFromCloudOnBoot() {
    const creds = getCloudCredentials();
    if (!creds.connected || !creds.autoSyncEnabled) return false;

    currentState.syncing = true;
    notify();

    try {
      const userId = await resolveCloudUserId(creds);
      if (!userId) {
        currentState.syncing = false;
        notify();
        return false;
      }

      const res = await fetch(
        `${creds.url}/rest/v1/ankiguia_sync?user_id=eq.${userId}&select=snapshot,updated_at`,
        {
          headers: {
            apikey: creds.anonKey,
            Authorization: `Bearer ${creds.accessToken}`,
          },
        },
      );
      if (!res.ok) {
        currentState.syncing = false;
        notify();
        return false;
      }

      const rows = await res.json();
      if (rows?.length > 0 && rows[0].snapshot) {
        await fetch('/api/sync/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'merge', snapshot: rows[0].snapshot }),
        });
        currentState.lastSyncedAt = Date.now();
      }
      currentState.syncing = false;
      notify();
      return true;
    } catch {
      currentState.syncing = false;
      notify();
      return false;
    }
  }

  Object.assign(AG, {
    autoPullAndMergeFromCloudOnBoot,
    scheduleBackgroundCloudPush,
    subscribeCloudSyncStatus,
  });
})((window.AG = window.AG || {}));
