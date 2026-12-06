import type { CompetitionData } from '../../src/shared/api/snapshot';
import { addYouTubeBroadcasts, parseIds, parseStreams } from './streams';

const competition = (): CompetitionData => ({
  slug: 'italiano',
  sport: 'futebol',
  name: 'Campeonato Italiano',
  season: '2026',
  teams: [
    { id: '1', name: 'Juventus', code: 'JUV', badgeUrl: '' },
    { id: '2', name: 'Udinese', code: 'UDI', badgeUrl: '' },
  ],
  matches: [
    {
      id: 'm1',
      competition: 'italiano',
      homeTeamId: '1',
      awayTeamId: '2',
      startsAt: '2026-12-06T14:00:00-03:00',
      status: 'scheduled',
      homeScore: null,
      awayScore: null,
      setScores: [],
      channels: [],
      round: 14,
      roundLabel: '14ª rodada',
      venue: '',
      city: '',
    },
  ],
  standings: [],
});

const videos = JSON.stringify({
  items: [
    {
      snippet: {
        title:
          'JUVENTUS X UDINESE: AO VIVO E COM IMAGENS | RODADA 14 | SERIE A',
      },
      liveStreamingDetails: { scheduledStartTime: '2026-12-06T17:00:00Z' },
    },
    // An upload (highlights): no broadcast details.
    { snippet: { title: 'MELHORES MOMENTOS: JUVENTUS 2 X 0 UDINESE' } },
  ],
});

describe('YouTube API answers', () => {
  it('reads video ids from playlist and search answers', () => {
    expect(
      parseIds(
        JSON.stringify({
          items: [
            { contentDetails: { videoId: 'a' } },
            { id: { videoId: 'b' } },
          ],
          nextPageToken: 'p2',
        }),
      ),
    ).toEqual({ ids: ['a', 'b'], next: 'p2' });
    expect(() =>
      parseIds(JSON.stringify({ error: { message: 'quota' } })),
    ).toThrow('YouTube: quota');
  });

  it('keeps only broadcasts, with their start', () => {
    expect(parseStreams(videos, 'SportyNet')).toEqual([
      {
        channel: 'SportyNet',
        title:
          'JUVENTUS X UDINESE: AO VIVO E COM IMAGENS | RODADA 14 | SERIE A',
        startMs: Date.parse('2026-12-06T17:00:00Z'),
      },
    ]);
  });

  it('adds the channels with the key in a header, never in the URL', async () => {
    const urls: string[] = [];
    const fetchText = jest.fn(async (url: string, key: string) => {
      urls.push(url);
      expect(key).toBe('secret');
      if (url.includes('/playlistItems')) {
        return JSON.stringify({
          items: [{ contentDetails: { videoId: 'v1' } }],
        });
      }
      if (url.includes('/search')) return JSON.stringify({ items: [] });
      return url.includes('UCMcc9') || url.includes('v1')
        ? videos
        : '{"items":[]}';
    });
    const data = [competition()];
    const line = await addYouTubeBroadcasts(data, [], {
      key: 'secret',
      full: true,
      fetchText,
    });
    expect(line).toMatch(/games got a channel/);
    expect(data[0]!.matches[0]!.channels).toContain('SportyNet');
    expect(urls.some((url) => url.includes('secret'))).toBe(false);
    // Full runs also search the scheduled broadcasts.
    expect(urls.some((url) => url.includes('eventType=upcoming'))).toBe(true);
  });

  it('never fails the run: no key, or an API error, is a log line', async () => {
    const data = [competition()];
    expect(
      await addYouTubeBroadcasts(data, [], {
        key: undefined,
        full: true,
        fetchText: jest.fn(),
      }),
    ).toMatch(/no YOUTUBE_API_KEY/);
    const line = await addYouTubeBroadcasts(data, [], {
      key: 'secret',
      full: false,
      fetchText: async () =>
        JSON.stringify({ error: { message: 'quota exceeded' } }),
    });
    expect(line).toMatch(
      /::warning title=YouTube broadcasts::.*quota exceeded/,
    );
  });
});
