import type { Match, RaceSession, Team } from '@/shared/api/snapshot';
import { formatDay, formatTime } from '@/shared/lib/date';
import { getTeamName } from '@/shared/lib/teamName';

/** The site, with both store buttons: one link for iPhone and Android. */
export const SHARE_URL = 'https://onde-passa.app';

const SIGNATURE = `Pelo app Onde Passa: ${SHARE_URL}`;

/** What a friend reads when the app itself is shared. */
export const APP_SHARE_MESSAGE = `Onde Passa: em que canal passa o jogo de hoje, do vôlei e do futebol à NBA, à NFL e à F1. ${SHARE_URL}`;

/** "Premiere", "Premiere e Globoplay", "SporTV, Globoplay e GE TV". */
function channelList(channels: string[]): string {
  if (channels.length === 0) return 'transmissão a definir';
  const head = channels.slice(0, -1);
  const last = channels[channels.length - 1];
  return head.length > 0 ? `${head.join(', ')} e ${last}` : `${last}`;
}

const when = (startsAt: string) =>
  `${formatDay(new Date(startsAt))} às ${formatTime(startsAt)}`;

/**
 * A game for a group chat: who plays, when and where it is shown.
 *
 *   Flamengo x Palmeiras · Brasileirão
 *   dom, 06/12 às 16:00 · Premiere e Globoplay
 *
 *   Pelo app Onde Passa: https://onde-passa.app
 */
export function matchShareMessage(
  match: Match,
  homeTeam: Team,
  awayTeam: Team,
  competition: string,
): string {
  const home = getTeamName(homeTeam.name);
  const away = getTeamName(awayTeam.name);
  const scored = match.homeScore !== null && match.awayScore !== null;
  const teams =
    scored && match.status !== 'scheduled'
      ? `${home} ${match.homeScore} x ${match.awayScore} ${away}`
      : `${home} x ${away}`;
  const status =
    match.status === 'live'
      ? `Ao vivo agora · ${channelList(match.channels)}`
      : match.status === 'finished'
        ? 'Encerrado'
        : match.status === 'postponed'
          ? 'Adiado'
          : `${when(match.startsAt)} · ${channelList(match.channels)}`;
  return `${teams} · ${competition}\n${status}\n\n${SIGNATURE}`;
}

/**
 * A Grand Prix weekend: the session live now, else the next one, else the
 * last one.
 */
export function grandPrixShareMessage(
  sessions: RaceSession[],
  competition: string,
  now: number,
): string {
  const live = sessions.find((session) => session.status === 'live');
  const next = sessions.find(
    (session) =>
      session.status === 'scheduled' && Date.parse(session.startsAt) > now,
  );
  const [first] = sessions;
  const shown = live ?? next ?? sessions[sessions.length - 1] ?? first;
  const title = `${first?.grandPrix ?? 'Grande Prêmio'} · ${competition}`;
  if (!shown) return `${title}\n\n${SIGNATURE}`;
  const status =
    shown === live
      ? `${shown.name} ao vivo agora · ${channelList(shown.channels)}`
      : shown === next
        ? `${shown.name}: ${when(shown.startsAt)} · ${channelList(shown.channels)}`
        : // A weekend that is over: no channel to invite to.
          `${shown.name} encerrada (${formatDay(new Date(shown.startsAt))})`;
  return `${title}\n${status}\n\n${SIGNATURE}`;
}
