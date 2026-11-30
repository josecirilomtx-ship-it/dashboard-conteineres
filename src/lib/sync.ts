export const AUTO_SYNC_KEY = "dashboard-entregas:autosync:v1";
/** Sinaliza ao Dashboard que a montagem atual veio de um login bem-sucedido. */
export const LOGIN_SYNC_KEY = "dashboard-entregas:login-sync:v1";

export type AutoSyncSettings = { enabled: boolean; intervalMin: number };

/** Padrão aplicado a todos os usuários a cada login. */
export const DEFAULT_AUTO_SYNC: AutoSyncSettings = { enabled: true, intervalMin: 1 };
