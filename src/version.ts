export const APP_VERSION = '1.0.0';

declare const __BUILD__: { sha: string; at: string } | undefined;
/** The commit and time this copy was built from; null where the build did not say. */
export const BUILD: { sha: string; at: string } | null = typeof __BUILD__ === 'undefined' ? null : __BUILD__;
