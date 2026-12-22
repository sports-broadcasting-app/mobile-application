import { asObject, objectsOf, parseJson } from '../../src/shared/lib/json.ts';
import type { CompetitionData } from '../../src/shared/api/snapshot';
import { applyStreams, keepStreamChannels, type Stream } from './match.ts';

/**
 * The YouTube channels that stream games the ge does not list (La Liga,
 * part of the Italian league and the Premier League, more over time), by
 * channel id (from `channels?forHandle=`, checked on 2026-12-06; the CBF and
 * FPF ones from their channel pages on 2026-12-22).
 */
export const YOUTUBE_CHANNELS = [
  { name: 'CazéTV', id: 'UCZiYbVptd3PVPf4f6eR6UaQ' },
  { name: 'SportyNet', id: 'UCMcc9elPZGpg6eU4i3YaCpA' },
  // CBF TV (@brasil, linked as "CBF TV" from cbf.com.br): the Copa do Brasil
  // games no partner picked. Not @CBFTV, an unrelated boxing channel.
  { name: 'CBF TV', id: 'UCdQuDaRww5NkKpQQ1BJBWww' },
  // FPF TV (@federacaopr, Federação Paranaense de Futebol, linked from
  // federacaopr.com.br): the Paranaense games off RIC from 2027.
  { name: 'FPF TV', id: 'UCb74ViTMFgndOaTehM5PVdg' },
] as const;

const API = 'https://www.googleapis.com/youtube/v3';
/** Recent uploads read per channel and run: 50 a page, 1 quota unit each. */
const UPLOAD_PAGES = 2;

const text = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** The uploads playlist of a channel: its id with "UU" for "UC". */
const uploadsOf = (channelId: string) => `UU${channelId.slice(2)}`;

function answer(json: string): ReturnType<typeof asObject> {
  const body = asObject(parseJson(json));
  const error = asObject(body.error);
  if (Object.keys(error).length > 0) {
    throw new Error(`YouTube: ${text(error.message) || 'error'}`);
  }
  return body;
}

/** Video ids of a `playlistItems` or `search` answer, and the next page. */
export function parseIds(json: string): { ids: string[]; next: string } {
  const body = answer(json);
  const ids = objectsOf(body.items)
    .map((item) => {
      const content = asObject(item.contentDetails);
      const id = item.id;
      return text(content.videoId) || text(asObject(id).videoId);
    })
    .filter(Boolean);
  return { ids, next: text(body.nextPageToken) };
}

/** Live broadcasts of a `videos?part=snippet,liveStreamingDetails` answer. */
export function parseStreams(json: string, channel: string): Stream[] {
  const streams: Stream[] = [];
  for (const video of objectsOf(answer(json).items)) {
    const live = asObject(video.liveStreamingDetails);
    // Only broadcasts: uploads (highlights, full replays) have no details.
    if (Object.keys(live).length === 0) continue;
    const startMs = Date.parse(
      text(live.scheduledStartTime) || text(live.actualStartTime),
    );
    if (Number.isNaN(startMs)) continue;
    streams.push({
      channel,
      title: text(asObject(video.snippet).title),
      startMs,
    });
  }
  return streams;
}

export interface YouTubeOptions {
  /** `YOUTUBE_API_KEY`; none (offline runs, a fork) skips YouTube. */
  key: string | undefined;
  /** Full runs also search the scheduled broadcasts (100 units a channel). */
  full: boolean;
  /** Sends the key in the `x-goog-api-key` header: never in the URL, which
   * the run's public log prints. */
  fetchText: (url: string, key: string) => Promise<string>;
}

/** A channel's recent and, on full runs, scheduled broadcasts. */
async function channelStreams(
  channel: (typeof YOUTUBE_CHANNELS)[number],
  { key, full, fetchText }: YouTubeOptions & { key: string },
): Promise<Stream[]> {
  const ids = new Set<string>();
  let page = '';
  for (let n = 0; n < UPLOAD_PAGES; n++) {
    const found = parseIds(
      await fetchText(
        `${API}/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploadsOf(channel.id)}${page ? `&pageToken=${page}` : ''}`,
        key,
      ),
    );
    found.ids.forEach((id) => ids.add(id));
    if (!found.next) break;
    page = found.next;
  }
  // Broadcasts scheduled long ago sit deep in the uploads: ask for them once
  // a day.
  if (full) {
    parseIds(
      await fetchText(
        `${API}/search?part=id&channelId=${channel.id}&eventType=upcoming&type=video&maxResults=50`,
        key,
      ),
    ).ids.forEach((id) => ids.add(id));
  }
  const all = [...ids];
  const streams: Stream[] = [];
  for (let i = 0; i < all.length; i += 50) {
    streams.push(
      ...parseStreams(
        await fetchText(
          `${API}/videos?part=snippet,liveStreamingDetails&id=${all.slice(i, i + 50).join(',')}`,
          key,
        ),
        channel.name,
      ),
    );
  }
  return streams;
}

/**
 * Adds the channels of games streamed on YouTube (CazéTV, SportyNet), which
 * ge does not list, to every competition with teams; earlier finds are kept
 * from the published file. Never fails the run: no key or an API error
 * leaves the games as they were, with a warning. Returns a log line.
 */
export async function addYouTubeBroadcasts(
  competitions: CompetitionData[],
  previous: CompetitionData[],
  options: YouTubeOptions,
): Promise<string> {
  keepStreamChannels(
    competitions,
    previous,
    YOUTUBE_CHANNELS.map((channel) => channel.name),
  );
  const { key } = options;
  if (!key)
    return 'YouTube: no YOUTUBE_API_KEY, broadcasts from earlier runs only';
  const streams: Stream[] = [];
  const failed: string[] = [];
  for (const channel of YOUTUBE_CHANNELS) {
    try {
      streams.push(...(await channelStreams(channel, { ...options, key })));
    } catch (error) {
      failed.push(
        `${channel.name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  const added = applyStreams(competitions, streams);
  const line = `YouTube: ${streams.length} broadcasts read, ${added} games got a channel`;
  return failed.length > 0
    ? `${line}\n::warning title=YouTube broadcasts::${failed.join('; ')}`
    : line;
}
