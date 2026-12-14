import { LIVE_URL } from '@/shared/config/config';
import { toLiveFile } from '@/shared/lib/guards';
import type { LiveFile } from '../snapshot';

const REQUEST_TIMEOUT_MS = 10_000;

export type LiveFetch =
  { kind: 'unchanged' } | { kind: 'file'; file: LiveFile; etag: string | null };

/**
 * Downloads `live.json`. With the last ETag a file that has not changed
 * comes back as a 304, with no body. Throws on a network error or a file
 * that is not the live file.
 */
export async function fetchLiveScores(etag: string | null): Promise<LiveFetch> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(LIVE_URL, {
      signal: controller.signal,
      ...(etag ? { headers: { 'If-None-Match': etag } } : {}),
    });
    if (response.status === 304) return { kind: 'unchanged' };
    if (!response.ok) throw new Error(`live.json: ${response.status}`);
    const file = toLiveFile(JSON.parse(await response.text()));
    if (!file) throw new Error('live.json: not a live file');
    return { kind: 'file', file, etag: response.headers.get('etag') };
  } finally {
    clearTimeout(timeout);
  }
}
