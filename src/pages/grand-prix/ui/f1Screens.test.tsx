import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { fireEvent, render, screen, waitFor } from '@/test/utils';
import HomeScreen from '@/pages/home/ui/HomeScreen';
import GrandPrixScreen from './GrandPrixScreen';
import StandingsScreen from '@/pages/standings/ui/StandingsScreen';
import { SessionRemindersSheet } from '@/features/reminders/ui/SessionRemindersSheet';
import { useSync } from '@/shared/api/sync/SyncContext';
import { useNotifications } from '@/features/reminders/model/NotificationsContext';
import {
  getGrandPrix,
  getNextSessions,
  getRankings,
  getSessionsBetween,
} from '@/shared/api/database';
import { raceSessions } from '@/test/fixtures';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useIsFocused: () => true,
  useLocalSearchParams: jest.fn(),
  Stack: { Screen: () => null },
}));
jest.mock('expo-linking', () => ({
  openURL: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/shared/api/sync/SyncContext', () => ({ useSync: jest.fn() }));
jest.mock('@/features/reminders/model/NotificationsContext', () => ({
  useNotifications: jest.fn(),
}));
jest.mock('@/shared/api/database', () => ({
  deleteFavorite: jest.fn(async () => {}),
  getFavorites: jest.fn(async () => ({})),
  getMatchesBetween: jest.fn(async () => []),
  getSessionsBetween: jest.fn(async () => []),
  getNextSessions: jest.fn(async () => []),
  getGrandPrix: jest.fn(async () => []),
  getStandings: jest.fn(async () => []),
  getRankings: jest.fn(async () => []),
  getTeams: jest.fn(async () => []),
  countTransfers: jest.fn(async () => 0),
  saveFavorite: jest.fn(async () => {}),
}));

const setEnabled = jest.fn(async () => true);
const setSessionKind = jest.fn();

function mockNotifications(enabled: boolean) {
  (useNotifications as jest.Mock).mockReturnValue({
    supported: true,
    enabled,
    setEnabled,
    exactAlarms: true,
    requestExactAlarms: jest.fn(async () => true),
    sessionKinds: ['race', 'qualifying'],
    setSessionKind,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
  (useSync as jest.Mock).mockReturnValue({
    lastSyncAt: Date.now(),
    dataVersion: 'v1',
    refreshing: false,
    refreshFailed: false,
    refresh: jest.fn(),
  });
  mockNotifications(true);
});

describe('Formula 1 on the Home', () => {
  it('shows the day sessions as one weekend card that opens it', async () => {
    (getSessionsBetween as jest.Mock).mockResolvedValue([raceSessions[0]]);
    render(<HomeScreen />);
    expect(await screen.findByTestId('section-f1')).toHaveTextContent(
      /Fórmula 1.*1 sessão/,
    );
    fireEvent.press(screen.getByTestId('grand-prix-card-gp-do-catar-2026'));
    expect(mockPush).toHaveBeenCalledWith('/grand-prix/gp-do-catar-2026');
  });

  it('filters by F1, the only competition of its sport', async () => {
    (getSessionsBetween as jest.Mock).mockResolvedValue([raceSessions[0]]);
    render(<HomeScreen />);
    fireEvent.press(await screen.findByText('F1'));
    expect(
      await screen.findByTestId('grand-prix-card-gp-do-catar-2026'),
    ).toBeTruthy();
  });

  it('keeps an empty day empty: other days are on the strip', async () => {
    (getSessionsBetween as jest.Mock).mockResolvedValue([]);
    (getNextSessions as jest.Mock).mockResolvedValue([raceSessions[2]]);
    render(<HomeScreen />);
    expect(await screen.findByText('Nenhum jogo neste dia')).toBeTruthy();
    expect(screen.queryByTestId('session-row-7238')).toBeNull();
  });

  it('offers Formula 1 once to installs that chose before it existed', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key) =>
      key === '@followed_competitions' ? '["serie-a"]' : null,
    );
    (getNextSessions as jest.Mock).mockResolvedValue(raceSessions);
    render(<HomeScreen />);
    expect(await screen.findByText('Agora tem Fórmula 1')).toBeTruthy();
    expect(
      await screen.findByText(/O próximo é o GP do Catar, de 27 a 29\/11\./),
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId('news-follow-f1'));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@followed_competitions',
      JSON.stringify(['serie-a', 'f1']),
    );
    await waitFor(() =>
      expect(screen.queryByText('Agora tem Fórmula 1')).toBeNull(),
    );
  });

  it('leaves Formula 1 off when the offer is declined', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key) =>
      key === '@followed_competitions' ? '["serie-a"]' : null,
    );
    render(<HomeScreen />);
    fireEvent.press(await screen.findByTestId('news-dismiss-f1'));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@known_competitions',
      JSON.stringify(['masculina', 'feminina', 'serie-a', 'nfl', 'nba', 'f1']),
    );
    expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(
      '@followed_competitions',
      expect.stringContaining('f1'),
    );
    await waitFor(() => expect(screen.queryByTestId('news-f1')).toBeNull());
  });
});

describe('GrandPrixScreen', () => {
  beforeEach(() => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      id: 'gp-do-catar-2026',
    });
    (getGrandPrix as jest.Mock).mockResolvedValue(raceSessions);
  });

  it('shows the next session with its channels and every session by day', async () => {
    render(<GrandPrixScreen />);
    expect(await screen.findByTestId('next-session')).toHaveTextContent(
      /Próxima sessão.*10:30.*1º treino livre/,
    );
    fireEvent.press(screen.getByText('Assistir no SporTV'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://globoplay.globo.com/',
    );
    expect(screen.getByTestId('session-7238')).toHaveTextContent(
      /Corrida.*Transmissão a definir/,
    );
  });

  it('turns a kind of session on or off from its bell', async () => {
    render(<GrandPrixScreen />);
    const raceBell = await screen.findByTestId('bell-7238');
    expect(raceBell.props.accessibilityState.checked).toBe(true);
    expect(raceBell.props.accessibilityLabel).toBe(
      'Avisar antes de as corridas',
    );
    fireEvent.press(raceBell);
    expect(setSessionKind).toHaveBeenCalledWith('race', false);
    fireEvent.press(screen.getByTestId('bell-7234'));
    expect(setSessionKind).toHaveBeenCalledWith('practice', true);
  });

  it('asks for the permission when a bell is turned on with reminders off', async () => {
    mockNotifications(false);
    render(<GrandPrixScreen />);
    fireEvent.press(await screen.findByTestId('bell-7238'));
    expect(setSessionKind).toHaveBeenCalledWith('race', true);
    expect(setEnabled).toHaveBeenCalledWith(true);
  });

  it('explains exact alarms after a bell turned the reminders on', async () => {
    (useNotifications as jest.Mock).mockReturnValue({
      supported: true,
      enabled: false,
      setEnabled,
      exactAlarms: false,
      requestExactAlarms: jest.fn(async () => true),
      sessionKinds: ['race', 'qualifying'],
      setSessionKind,
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    render(<GrandPrixScreen />);
    fireEvent.press(await screen.findByTestId('bell-7238'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        'Avisos na hora certa',
        expect.any(String),
        expect.any(Array),
        expect.any(Object),
      ),
    );
  });

  it('says so when the weekend is not in the data', async () => {
    (getGrandPrix as jest.Mock).mockResolvedValue([]);
    render(<GrandPrixScreen />);
    expect(await screen.findByText('GP não encontrado')).toBeTruthy();
  });
});

describe('SessionRemindersSheet', () => {
  it('switches reminders by kind of session', () => {
    render(<SessionRemindersSheet visible onClose={jest.fn()} />);
    expect(screen.getByTestId('session-kind-race').props.value).toBe(true);
    expect(screen.getByTestId('session-kind-practice').props.value).toBe(false);
    fireEvent(screen.getByTestId('session-kind-sprint'), 'valueChange', true);
    expect(setSessionKind).toHaveBeenCalledWith('sprint', true);
  });
});

describe('Formula 1 standings', () => {
  it('explains that there is no table yet', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key) =>
      key === '@followed_competitions' ? '["f1"]' : null,
    );
    render(<StandingsScreen />);
    expect(
      await screen.findByTestId('standings-unavailable'),
    ).toHaveTextContent(/Fórmula 1 ainda não está no app/);
  });

  it('shows the drivers and teams once the file has them', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key) =>
      key === '@followed_competitions' ? '["f1"]' : null,
    );
    (getRankings as jest.Mock).mockResolvedValue([
      {
        id: 'pilotos',
        title: 'Pilotos',
        rows: [
          { position: 1, name: 'Lando Norris', team: 'McLaren', points: 408 },
        ],
      },
      {
        id: 'equipes',
        title: 'Equipes',
        rows: [{ position: 1, name: 'McLaren', team: null, points: 800 }],
      },
    ]);
    render(<StandingsScreen />);
    expect(await screen.findByText('Lando Norris')).toBeTruthy();
    expect(screen.queryByTestId('standings-unavailable')).toBeNull();
    fireEvent.press(screen.getByText('Equipes'));
    expect(screen.getByText('800')).toBeTruthy();
  });
});
