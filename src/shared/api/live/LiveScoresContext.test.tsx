import { Text } from 'react-native';
import { render, screen, waitFor } from '@testing-library/react-native';
import { LiveScoresProvider, useLiveScores } from './LiveScoresContext';
import { getMatchesBetween } from '../database';
import { scheduledMatch } from '@/test/fixtures';

jest.mock('../database', () => ({ getMatchesBetween: jest.fn() }));
jest.mock('../sync/SyncContext', () => ({
  useSync: () => ({ dataVersion: 'v1' }),
}));

function Count() {
  const scores = useLiveScores();
  return <Text testID="count">{scores.size}</Text>;
}

const liveFile = {
  version: 1,
  generatedAt: '2026-12-13T19:00:00Z',
  scores: [
    {
      competition: 'serie-a',
      id: '101',
      status: 'live',
      homeScore: 1,
      awayScore: 0,
      at: '2026-12-13T19:00:00Z',
    },
  ],
};

describe('LiveScoresProvider', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('asks for the live scores while a football game is on', async () => {
    (getMatchesBetween as jest.Mock).mockResolvedValue([
      {
        ...scheduledMatch,
        competition: 'serie-a',
        status: 'live',
        startsAt: new Date().toISOString(),
      },
    ]);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(liveFile), { headers: { etag: '"1"' } }),
    );
    render(
      <LiveScoresProvider>
        <Count />
      </LiveScoresProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('count')).toHaveTextContent('1'),
    );
    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/live\.json$/);
  });

  it('asks nothing when no followed game is on', async () => {
    (getMatchesBetween as jest.Mock).mockResolvedValue([
      // Volleyball: not followed by the live Worker.
      { ...scheduledMatch, status: 'live', startsAt: new Date().toISOString() },
    ]);
    render(
      <LiveScoresProvider>
        <Count />
      </LiveScoresProvider>,
    );
    await waitFor(() => expect(getMatchesBetween).toHaveBeenCalled());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });
});
