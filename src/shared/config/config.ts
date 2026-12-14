const DEFAULT_DATA_URL = 'https://dados.onde-passa.app/onde-passa.json';

const envDataUrl = process.env.EXPO_PUBLIC_DATA_URL;

export const HAS_DATA_URL_ENV = Boolean(envDataUrl);
export const DATA_URL = envDataUrl || DEFAULT_DATA_URL;

/**
 * The live scores, rewritten every minute during games by the Worker
 * onde-passa-live, next to the data file.
 */
export const LIVE_URL = DATA_URL.replace(/[^/]+$/, 'live.json');
