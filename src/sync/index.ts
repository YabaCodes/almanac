/** The only way into sync: a lazy chunk, so supabase-js stays out of the launch bundle. */
export const loadSync = () => import('./engine');
export type SyncModule = typeof import('./engine');
