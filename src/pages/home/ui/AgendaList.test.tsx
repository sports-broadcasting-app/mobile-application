import { fireEvent, render, screen } from '@/test/utils';
import { AgendaList } from './AgendaList';
import { buildAgenda } from '../lib/agenda';
import {
  awayTeam,
  finishedMatch,
  homeTeam,
  raceSessions,
  scheduledMatch,
} from '@/test/fixtures';
import type { Match } from '@/shared/api/snapshot';

const teamsById = new Map([homeTeam, awayTeam].map((t) => [t.id, t]));
const live: Match = {
  ...scheduledMatch,
  id: 'live',
  startsAt: '2026-11-28T18:30:00-03:00',
  status: 'live',
  homeScore: 1,
  awayScore: 1,
};
const later: Match = {
  ...scheduledMatch,
  id: 'later',
  startsAt: '2026-11-28T21:00:00-03:00',
  channels: [],
};
const done = { ...finishedMatch, startsAt: '2026-11-28T11:00:00-03:00' };
const [, qualifying] = raceSessions;

function renderAgenda(onMatch = jest.fn(), onSession = jest.fn()) {
  const agenda = buildAgenda(
    [
      {
        key: 'masculina',
        title: '',
        matches: [done, live, later],
        sessions: [qualifying!],
      },
    ],
    Date.parse('2026-11-28T18:45:00-03:00'),
    true,
  );
  render(
    <AgendaList
      agenda={agenda}
      teamsById={teamsById}
      isFavoriteMatch={(match) => match.id === 'later'}
      nowLabel="18:45"
      onMatch={onMatch}
      onSession={onSession}
    />,
  );
}

describe('AgendaList', () => {
  it('shows the hours, the score of the live game and a line at now', () => {
    renderAgenda();
    expect(screen.getByText('18:30')).toBeTruthy();
    expect(screen.getByText('1 × 1 · ao vivo')).toBeTruthy();
    expect(screen.getByLabelText('Agora, 18:45')).toBeTruthy();
    // No channel yet and not started: "a definir".
    expect(screen.getByText('a definir')).toBeTruthy();
  });

  it('folds the finished games until asked', () => {
    renderAgenda();
    expect(screen.queryByTestId('agenda-m-101')).toBeNull();
    fireEvent.press(screen.getByText('1 encerrado'));
    expect(screen.getByTestId('agenda-m-101')).toBeTruthy();
  });

  it('opens a game or the Grand Prix', () => {
    const onMatch = jest.fn();
    const onSession = jest.fn();
    renderAgenda(onMatch, onSession);
    fireEvent.press(screen.getByTestId('agenda-m-later'));
    expect(onMatch).toHaveBeenCalledWith(later);
    fireEvent.press(screen.getByTestId('agenda-s-7237'));
    expect(onSession).toHaveBeenCalledWith(qualifying);
  });

  it('reads a game as the cards do, favorite included', () => {
    renderAgenda();
    expect(
      screen.getByTestId('agenda-m-later').props.accessibilityLabel,
    ).toMatch(/jogo do seu time, transmissão a definir/);
  });
});
