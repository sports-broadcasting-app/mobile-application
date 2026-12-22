import { openLink } from '@/shared/lib/links';

interface ChannelApp {
  pattern: RegExp;
  url: string;
  /** The app that opens, with its article: "o Globoplay", "a Netflix". */
  app: string;
}

/** Where each broadcaster's app opens, matched on the channel name. */
const CHANNEL_APPS: ChannelApp[] = [
  { pattern: /ge tv/, url: 'https://www.youtube.com/@getv', app: 'o YouTube' },
  {
    pattern: /caz[eé]/,
    url: 'https://www.youtube.com/@CazeTV',
    app: 'o YouTube',
  },
  {
    pattern: /sportynet/,
    url: 'https://www.youtube.com/@SportyNetBrasil',
    app: 'o YouTube',
  },
  {
    pattern: /cbf tv/,
    url: 'https://www.youtube.com/@brasil',
    app: 'o YouTube',
  },
  // The Federação Paranaense's channel (the Paranaense from 2027).
  {
    pattern: /fpf tv/,
    url: 'https://www.youtube.com/@federacaopr',
    app: 'o YouTube',
  },
  // ESPN streams inside Disney+ in Brazil.
  {
    pattern: /espn|disney/,
    url: 'https://www.disneyplus.com/',
    app: 'o Disney+',
  },
  { pattern: /netflix/, url: 'https://www.netflix.com/', app: 'a Netflix' },
  // TNT and Space stream inside HBO Max in Brazil.
  {
    pattern: /hbo|tnt|space/,
    url: 'https://www.hbomax.com/',
    app: 'a HBO Max',
  },
  // Every NBA game in Brazil; nba.com hands over to the NBA app.
  {
    pattern: /league pass/,
    url: 'https://www.nba.com/league-pass',
    app: 'o NBA League Pass',
  },
  // NFL Game Pass is sold through DAZN in Brazil.
  { pattern: /game pass|dazn/, url: 'https://www.dazn.com/', app: 'o DAZN' },
  // SporTV, Premiere and TV Globo stream inside Globoplay.
  {
    pattern: /sportv|globo|premiere/,
    url: 'https://globoplay.globo.com/',
    app: 'o Globoplay',
  },
  {
    pattern: /prime video/,
    url: 'https://www.primevideo.com/',
    app: 'o Prime Video',
  },
  {
    pattern: /record|playplus/,
    url: 'https://www.playplus.com/',
    app: 'o Play Plus',
  },
  {
    pattern: /paramount/,
    url: 'https://www.paramountplus.com/',
    app: 'o Paramount+',
  },
];

function channelApp(channel: string): ChannelApp | undefined {
  const name = channel.toLowerCase();
  return CHANNEL_APPS.find(({ pattern }) => pattern.test(name));
}

export function getChannelUrl(channel: string): string | null {
  return channelApp(channel)?.url ?? null;
}

/**
 * What a channel button says while its app opens: "Abrindo o Globoplay…"
 * (SporTV), "Abrindo o YouTube…" (CazéTV). The viewer sees where the tap
 * leads before the other app takes over.
 */
export function openingLabel(channel: string): string {
  const app = channelApp(channel)?.app;
  return app ? `Abrindo ${app}…` : `Abrindo ${channel}…`;
}

/** Opens the app or site of a broadcaster; false when it has none. */
export function openChannel(channel: string): boolean {
  const url = getChannelUrl(channel);
  if (url) openLink(url);
  return url !== null;
}
