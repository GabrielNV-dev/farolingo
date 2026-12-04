(function (AG) {
  'use strict';

  /**
   * A sincronização antiga via Supabase + Google foi removida.
   * Estas funções continuam existindo apenas para que o restante do app
   * (que as chama após salvar/revisar) não precise ser alterado.
   * O backup agora é feito por arquivo (.ankiguia.json) no modal "Backup".
   */
  const IDLE_STATE = { connected: false, syncing: false, lastSyncedAt: null, error: '' };

  function subscribeCloudSyncStatus(fn) {
    fn({ ...IDLE_STATE });
    return () => {};
  }

  function scheduleBackgroundCloudPush() {}

  async function autoPullAndMergeFromCloudOnBoot() {
    return false;
  }

  // Limpa restos da configuração antiga, se existirem neste navegador.
  try {
    localStorage.removeItem('ankiguia_cloud_config_v1');
    localStorage.removeItem('ankiguia_cloud_session_v1');
  } catch {}

  Object.assign(AG, {
    autoPullAndMergeFromCloudOnBoot,
    scheduleBackgroundCloudPush,
    subscribeCloudSyncStatus,
  });
})((window.AG = window.AG || {}));
