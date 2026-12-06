import type { Match } from '@/shared/api/snapshot';
import {
  flamengo,
  footballMatch,
  palmeiras,
  raceSessions,
} from '@/test/fixtures';
import {
  APP_SHARE_MESSAGE,
  grandPrixShareMessage,
  matchShareMessage,
  SHARE_URL,
} from './shareText';

const game = (over: Partial<Match>): Match => ({
  ...footballMatch,
  homeTeamId: flamengo.id,
  awayTeamId: palmeiras.id,
  startsAt: '2026-12-06T16:00:00-03:00',
  status: 'scheduled',
  homeScore: null,
  awayScore: null,
  channels: ['Premiere', 'Globoplay'],
  ...over,
});

const share = (match: Match) =>
  matchShareMessage(match, flamengo, palmeiras, 'Brasileirão');

describe('share texts', () => {
  it('says who plays, when and on which channels, with the link', () => {
    expect(share(game({}))).toBe(
      'Flamengo x Palmeiras · Brasileirão\n' +
        'dom, 06/12 às 16:00 · Premiere e Globoplay\n\n' +
        `Pelo app Onde Passa: ${SHARE_URL}`,
    );
  });

  it('lists three channels with commas and says when none is known', () => {
    expect(
      share(game({ channels: ['SporTV', 'Globoplay', 'GE TV'] })),
    ).toContain('SporTV, Globoplay e GE TV');
    expect(share(game({ channels: [] }))).toContain('transmissão a definir');
  });

  it('gives the score of a live or finished game', () => {
    const live = share(game({ status: 'live', homeScore: 1, awayScore: 0 }));
    expect(live).toMatch(
      /^Flamengo 1 x 0 Palmeiras · Brasileirão\nAo vivo agora · Premiere e Globoplay/,
    );
    expect(
      share(game({ status: 'finished', homeScore: 2, awayScore: 2 })),
    ).toMatch(/^Flamengo 2 x 2 Palmeiras · Brasileirão\nEncerrado/);
    expect(share(game({ status: 'postponed' }))).toContain('\nAdiado\n');
  });

  it('shares a Grand Prix by its next session', () => {
    const now = Date.parse('2026-11-27T09:00:00-03:00');
    expect(grandPrixShareMessage(raceSessions, 'F1', now)).toMatch(
      /^GP do Catar · F1\n1º treino livre: sex, 27\/11 às 10:30 · SporTV e Globoplay\n\nPelo app Onde Passa/,
    );
    const live = raceSessions.map((session, index) =>
      index === 1 ? { ...session, status: 'live' as const } : session,
    );
    expect(grandPrixShareMessage(live, 'F1', now)).toContain(
      `${raceSessions[1]!.name} ao vivo agora`,
    );
    // Over: the last session, with no channel to invite to.
    const after = Date.parse('2026-12-31T12:00:00-03:00');
    const last = raceSessions[raceSessions.length - 1]!;
    expect(grandPrixShareMessage(raceSessions, 'F1', after)).toContain(
      `\n${last.name} encerrada (`,
    );
  });

  it('describes the app with its link', () => {
    expect(APP_SHARE_MESSAGE).toContain(SHARE_URL);
  });
});
