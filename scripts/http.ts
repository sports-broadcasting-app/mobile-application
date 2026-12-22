const USER_AGENT =
  'WhereToWatchCollector/1.0 (+https://github.com/sports-broadcasting-app/mobile-application)';
const REQUEST_INTERVAL_MS = 2000;
const TIMEOUT_MS = 30_000;
/** Waits before the 2nd and 3rd attempts; a source hiccup rarely lasts more. */
export const RETRY_WAITS_MS = [5_000, 15_000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const pause = () => sleep(REQUEST_INTERVAL_MS);

/** 5xx and 429 are worth another try; any other status will not change. */
const isTransient = (status: number) => status >= 500 || status === 429;

/**
 * Per host, the request in progress and the pause after it. Each site still
 * gets one request at a time, two seconds apart, while different sites (the
 * ge table service, its GraphQL, the CBV, YouTube) are read at the same time.
 */
const hostTurns = new Map<string, Promise<unknown>>();

/** Runs `task` once the host's previous request and pause are over. */
function inTurn<T>(url: string, task: () => Promise<T>): Promise<T> {
  const host = new URL(url).host;
  const turn = (hostTurns.get(host) ?? Promise.resolve()).then(task);
  // The pause follows a failure too; the chain itself never rejects.
  hostTurns.set(host, turn.then(pause, pause));
  return turn;
}

/**
 * Fetches with the collector's manners (identified, one request at a time
 * per site, two seconds apart) and retries timeouts, network errors and
 * transient statuses.
 */
export function fetchText(
  url: string,
  init: RequestInit = {},
  waits: number[] = RETRY_WAITS_MS,
): Promise<string> {
  return inTurn(url, () => fetchWithRetries(url, init, waits));
}

async function fetchWithRetries(
  url: string,
  init: RequestInit,
  waits: number[],
): Promise<string> {
  const method = init.method ?? 'GET';
  for (let attempt = 0; ; attempt++) {
    // Timeouts and network errors come back as an Error instead of throwing.
    const result = await fetch(url, {
      ...init,
      headers: { 'User-Agent': USER_AGENT, ...init.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((error: unknown) =>
      error instanceof Error ? error : new Error(String(error)),
    );

    let failure: Error;
    if (result instanceof Error) {
      failure = result;
    } else {
      console.log(`${method} ${url} -> ${result.status}`);
      if (result.ok) return result.text();
      failure = new Error(`${url} returned ${result.status}`);
      if (!isTransient(result.status)) throw failure;
    }

    const wait = waits[attempt];
    if (wait === undefined) throw failure;
    console.log(`${method} ${url} failed (${failure.message}), retrying`);
    await sleep(wait);
  }
}

/** Posts a JSON body and returns the response text. */
export function postJson(url: string, body: unknown): Promise<string> {
  return fetchText(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Downloads a page politely: one request per site every two seconds, identified. */
export function download(url: string): Promise<string> {
  return fetchText(url);
}
