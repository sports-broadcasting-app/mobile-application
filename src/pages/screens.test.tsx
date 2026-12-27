import { act, fireEvent, render, screen, waitFor } from '@/test/utils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import SettingsScreen from '@/pages/settings/ui/SettingsScreen';
import HomeScreen from '@/pages/home/ui/HomeScreen';
import MatchDetailScreen from '@/pages/match/ui/MatchDetailScreen';
import StandingsScreen from '@/pages/standings/ui/StandingsScreen';
import { setCompetitionCatalog } from '@/shared/config/competitions';
import TransfersScreen from '@/pages/transfers/ui/TransfersScreen';
import { useSync } from '@/shared/api/sync/SyncContext';
import {
  countTransfers,
  deleteFavorite,
  getCompetitionMatches,
  getCompetitionStarts,
  getFavorites,
  getPhasedCompetitions,
  getTeamsOf,
  getMatch,
  getMatchesBetween,
  getPhases,
  getSeasonActivity,
  getStandings,
  getTeams,
  getTransfers,
  saveFavorite,
} from '@/shared/api/database';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import {
  awayTeam,
  buildCupCompetition,
  buildSnapshot,
  finishedMatch,
  flamengo,
  footballMatch,
  footballCompetition,
  homeTeam,
  palmeiras,
  scheduledMatch,
  transfers,
} from '@/test/fixtures';
import { Match } from '@/shared/api/snapshot';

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
jest.mock('@/shared/api/database', () => ({
  deleteFavorite: jest.fn(async () => {}),
  getFavorites: jest.fn(async () => ({})),
  getMatch: jest.fn(),
  getMatchesBetween: jest.fn(async () => []),
  getSessionsBetween: jest.fn(async () => []),
  getNextSessions: jest.fn(async () => []),
  getGrandPrix: jest.fn(async () => []),
  getUpcomingSessions: jest.fn(async () => []),
  getStandings: jest.fn(async () => []),
  getSeasonActivity: jest.fn(async () => []),
  getRankings: jest.fn(async () => []),
  getTeams: jest.fn(async () => []),
  getTransfers: jest.fn(async () => []),
  countTransfers: jest.fn(async () => 0),
  saveFavorite: jest.fn(async () => {}),
  getPhases: jest.fn(async () => []),
  getCompetitionMatches: jest.fn(async () => []),
  getCompetitionStarts: jest.fn(async () => ({})),
  getTeamsOf: jest.fn(async () => ({})),
  getPhasedCompetitions: jest.fn(async () => []),
}));

function mockDayMatches(matches: Match[]) {
  (getMatchesBetween as jest.Mock).mockResolvedValue(matches);
}

beforeEach(() => {
  jest.clearAllMocks();
  (useSync as jest.Mock).mockReturnValue({
    lastSyncAt: Date.now(),
    dataVersion: 'v1',
    refreshing: false,
    refreshFailed: false,
    refresh: jest.fn(),
  });
  (getTeams as jest.Mock).mockResolvedValue([homeTeam, awayTeam]);
  (getFavorites as jest.Mock).mockResolvedValue({});
  (getSeasonActivity as jest.Mock).mockResolvedValue([]);
  mockDayMatches([]);
  (getTransfers as jest.Mock).mockResolvedValue([]);
  (countTransfers as jest.Mock).mockResolvedValue(0);
  (getPhases as jest.Mock).mockResolvedValue([]);
  (getCompetitionMatches as jest.Mock).mockResolvedValue([]);
  (getCompetitionStarts as jest.Mock).mockResolvedValue({});
  (getTeamsOf as jest.Mock).mockResolvedValue({});
  (getPhasedCompetitions as jest.Mock).mockResolvedValue([]);
  (getStandings as jest.Mock).mockResolvedValue([]);
});

describe('HomeScreen', () => {
  it('asks where to watch when a match is tapped', async () => {
    mockDayMatches([scheduledMatch]);
    render(<HomeScreen />);
    fireEvent.press(await screen.findByTestId('match-card-100'));
    expect(
      screen.getByText('Quer abrir o app onde o jogo vai passar?'),
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId('watch-open-GE TV'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://www.youtube.com/@getv',
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shares a game from the where-to-watch sheet', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    mockDayMatches([scheduledMatch]);
    render(<HomeScreen />);
    fireEvent.press(await screen.findByTestId('match-card-100'));
    fireEvent.press(screen.getByTestId('watch-share'));
    await waitFor(() => expect(share).toHaveBeenCalled());
    const [[{ message }]] = share.mock.calls as [[{ message: string }]];
    expect(message).toMatch(/ x .* · Superliga Masculina\n.*GE TV/);
    expect(message).toContain('https://onde-passa.app');
    share.mockRestore();
  });

  it('lists the day by time in Agenda, and keeps the choice', async () => {
    mockDayMatches([scheduledMatch]);
    render(<HomeScreen />);
    await screen.findByTestId('match-card-100');
    fireEvent.press(screen.getByRole('button', { name: 'Ver em agenda' }));
    expect(await screen.findByTestId('agenda-m-100')).toBeTruthy();
    expect(screen.queryByTestId('match-card-100')).toBeNull();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@home_view', 'agenda');
    // The agenda opens the same where-to-watch sheet.
    fireEvent.press(screen.getByTestId('agenda-m-100'));
    expect(
      screen.getByText('Quer abrir o app onde o jogo vai passar?'),
    ).toBeTruthy();
  });

  it('opens the detail from the where-to-watch sheet', async () => {
    mockDayMatches([scheduledMatch]);
    render(<HomeScreen />);
    fireEvent.press(await screen.findByTestId('match-card-100'));
    fireEvent.press(screen.getByTestId('watch-details'));
    expect(mockPush).toHaveBeenCalledWith('/match/100');
  });

  it('filters by competition', async () => {
    mockDayMatches([scheduledMatch]);
    render(<HomeScreen />);
    await screen.findByTestId('match-card-100');
    // Two volleyball competitions: the sport chip, then one of them.
    fireEvent.press(screen.getByText('Vôlei'));
    fireEvent.press(await screen.findByText('Superliga F'));
    await waitFor(() =>
      expect(screen.queryByTestId('match-card-100')).toBeNull(),
    );
  });

  it('swaps the row for the competitions of a sport, with a way back', async () => {
    render(<HomeScreen />);
    fireEvent.press(await screen.findByText('Vôlei'));
    expect(await screen.findByText('Superliga F')).toBeTruthy();
    expect(screen.queryByText('Todas')).toBeNull();
    expect(screen.queryByText('Brasileirão')).toBeNull();
    // The picked competition again shows the whole sport.
    fireEvent.press(screen.getByText('Superliga F'));
    // Its row stays, with the way back.
    expect(screen.getByTestId('chips-back')).toBeTruthy();
    // The picked one again: the whole sport, its row stays.
    fireEvent.press(screen.getByText('Superliga F'));
    expect(screen.getByText('Superliga M')).toBeTruthy();
    fireEvent.press(screen.getByTestId('chips-back'));
    expect(await screen.findByText('Brasileirão')).toBeTruthy();
    expect(screen.queryByTestId('chips-back')).toBeNull();
  });

  it('changes the day with the arrows, and back to today on the date', async () => {
    render(<HomeScreen />);
    await screen.findByText('Nenhum jogo neste dia');
    // No title: the tab says Jogos, the day is the heading.
    expect(screen.queryByText('Jogos')).toBeNull();
    expect(screen.getByTestId('day-label')).toHaveTextContent(/Hoje/);
    const calls = (getMatchesBetween as jest.Mock).mock.calls.length;
    fireEvent.press(screen.getByTestId('day-next'));
    expect(screen.getByTestId('day-label')).toHaveTextContent(/Amanhã/);
    await waitFor(() =>
      expect(
        (getMatchesBetween as jest.Mock).mock.calls.length,
      ).toBeGreaterThan(calls),
    );
    fireEvent.press(screen.getByTestId('day-today'));
    expect(screen.getByTestId('day-label')).toHaveTextContent(/Hoje/);
    fireEvent.press(screen.getByTestId('day-previous'));
    expect(screen.getByTestId('day-label')).toHaveTextContent(/Ontem/);
    // Yesterday is as far back as it goes.
    expect(screen.getByTestId('day-previous')).toBeDisabled();
  });

  it('says an empty day is empty, with nothing from other days', async () => {
    render(<HomeScreen />);
    expect(await screen.findByText('Nenhum jogo neste dia')).toBeTruthy();
    expect(screen.queryByText(/^Próxim/)).toBeNull();
  });

  it('tells when the data is not fresh', async () => {
    (useSync as jest.Mock).mockReturnValue({
      lastSyncAt: 1,
      refreshing: false,
      refreshFailed: true,
      refresh: jest.fn(),
    });
    render(<HomeScreen />);
    expect(await screen.findByText(/dados salvos/)).toBeTruthy();
  });

  it('groups "Todos" into your teams and one section per competition', async () => {
    (getFavorites as jest.Mock).mockResolvedValue({ masculina: '1' });
    (getTeams as jest.Mock).mockResolvedValue([
      homeTeam,
      awayTeam,
      flamengo,
      palmeiras,
    ]);
    mockDayMatches([
      scheduledMatch,
      {
        ...footballMatch,
        status: 'scheduled',
        homeScore: null,
        awayScore: null,
      },
    ]);
    render(<HomeScreen />);
    expect(await screen.findByTestId('section-mine')).toHaveTextContent(
      /Seus times/,
    );
    expect(await screen.findByTestId('section-serie-a')).toHaveTextContent(
      /Brasileirão Série A.*1 jogo/,
    );
    // The favorite's game sits in "Seus times" only.
    expect(screen.queryByTestId('section-masculina')).toBeNull();
    expect(screen.queryByTestId('favorite-pill')).toBeNull();
  });

  it('shows only the competitions the user follows', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key) =>
      key === '@followed_competitions' ? '["serie-a"]' : null,
    );
    mockDayMatches([scheduledMatch]);
    render(<HomeScreen />);
    await waitFor(() => expect(screen.queryByText('Superliga M')).toBeNull());
    expect(screen.getByText('Brasileirão')).toBeTruthy();
    expect(screen.queryByTestId('match-card-100')).toBeNull();
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => null);
  });

  it('leaves a competition out of the chips once its season is over', async () => {
    (getSeasonActivity as jest.Mock).mockResolvedValue([
      {
        competition: 'serie-a',
        lastStartMs: Date.now() - 3 * 24 * 60 * 60 * 1000,
        pending: 0,
      },
    ]);
    render(<HomeScreen />);
    await waitFor(() => expect(screen.queryByText('Brasileirão')).toBeNull());
    expect(screen.getByText('Vôlei')).toBeTruthy();
  });

  it('edits the followed competitions from the chips', async () => {
    render(<HomeScreen />);
    fireEvent.press(await screen.findByTestId('edit-competitions'));
    expect(screen.getByText('Suas competições')).toBeTruthy();
    fireEvent.press(screen.getByTestId('follow-feminina'));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@followed_competitions',
      JSON.stringify(['masculina', 'serie-a', 'nfl', 'nba', 'f1']),
    );
    // Volleyball is down to one competition: its chip names it.
    expect(await screen.findByText('Superliga M')).toBeTruthy();
    expect(screen.queryByText('Superliga F')).toBeNull();
  });

  it('offers the state championships full screen, nothing marked', async () => {
    const cup = buildCupCompetition();
    setCompetitionCatalog([
      cup,
      { ...cup, slug: 'paulista', name: 'Paulistão', label: 'Paulista' },
    ]);
    (getCompetitionStarts as jest.Mock).mockResolvedValue({
      carioca: {
        first: Date.parse('2027-01-13T21:30:00-03:00'),
        next: Date.parse('2027-01-13T21:30:00-03:00'),
      },
    });
    render(<HomeScreen />);
    expect(await screen.findByText('Os estaduais chegaram')).toBeTruthy();
    expect(screen.getByText('Carioca e Paulista: você escolhe')).toBeTruthy();
    fireEvent.press(screen.getByTestId('offer-next'));

    expect(screen.getByText('Quais estaduais você quer ver?')).toBeTruthy();
    expect(screen.getByText('Começa qua, 13/01')).toBeTruthy();
    expect(screen.getByText('Datas ainda não saíram')).toBeTruthy();
    expect(screen.queryByTestId('offer-follow')).toBeNull();

    fireEvent.press(screen.getByTestId('offer-carioca'));
    fireEvent.press(screen.getByText('Acompanhar o Carioca'));

    await waitFor(() =>
      expect(screen.queryByTestId('offer-screen')).toBeNull(),
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@answered_offers',
      JSON.stringify(['carioca', 'paulista']),
    );
    act(() => setCompetitionCatalog([]));
  });

  it("marks the favorite's state championship and shows the new cups", async () => {
    const cup = buildCupCompetition();
    setCompetitionCatalog([
      cup,
      { ...cup, slug: 'paulista', name: 'Paulistão', label: 'Paulista' },
      { ...cup, slug: 'libertadores', name: 'Libertadores', offer: undefined },
    ]);
    (getFavorites as jest.Mock).mockResolvedValue({ 'serie-a': flamengo.id });
    (getPhasedCompetitions as jest.Mock).mockResolvedValue([
      'libertadores',
      'carioca',
      'paulista',
    ]);
    (getTeamsOf as jest.Mock).mockResolvedValue({
      carioca: [flamengo, palmeiras],
      paulista: [palmeiras],
    });
    (getStandings as jest.Mock).mockImplementation(async (slug: string) =>
      slug === 'serie-a'
        ? [palmeiras, flamengo].map((team, index) => ({
            teamId: team.id,
            position: index + 1,
          }))
        : [],
    );
    (getCompetitionStarts as jest.Mock).mockResolvedValue({
      libertadores: {
        first: Date.parse('2027-02-02T21:30:00-03:00'),
        next: Date.parse('2027-02-02T21:30:00-03:00'),
      },
    });
    render(<HomeScreen />);
    expect(
      await screen.findByText('O futebol com mata-mata chegou'),
    ).toBeTruthy();
    expect(screen.getByTestId('offer-featured-libertadores')).toBeTruthy();
    expect(screen.getByText('Começa ter, 02/02')).toBeTruthy();
    fireEvent.press(screen.getByTestId('offer-next'));

    expect(screen.getByText('Seu time: Flamengo')).toBeTruthy();
    expect(screen.getAllByTestId('team-circle-275')).toHaveLength(2);
    expect(screen.getByTestId('offer-carioca')).toBeChecked();
    expect(screen.getByTestId('offer-paulista')).not.toBeChecked();
    fireEvent.press(screen.getByTestId('offer-follow'));

    await waitFor(() =>
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        '@answered_offers',
        JSON.stringify(['carioca', 'paulista']),
      ),
    );
    act(() => setCompetitionCatalog([]));
  });

  it('shows only the day picked, even with few games', async () => {
    mockDayMatches([scheduledMatch]);
    render(<HomeScreen />);
    expect(await screen.findByTestId('match-card-100')).toBeTruthy();
    expect(screen.queryByText(/^Próxim/)).toBeNull();
  });
});

describe('StandingsScreen', () => {
  it('shows the selected competition in order', async () => {
    (getStandings as jest.Mock).mockResolvedValue(
      buildSnapshot([]).competitions[0]!.standings,
    );
    render(<StandingsScreen />);
    expect(await screen.findByTestId('standing-row-2')).toBeTruthy();
    // One chip per sport, as on the Home: Vôlei opens the Superligas.
    expect(screen.queryByText('Superliga F')).toBeNull();
    fireEvent.press(screen.getByText('Vôlei'));
    fireEvent.press(screen.getByText('Superliga F'));
    await waitFor(() => expect(getStandings).toHaveBeenCalledWith('feminina'));
    expect(screen.getByText('Superliga Feminina')).toBeTruthy();
    // ‹ goes back to the sports, the table stays.
    fireEvent.press(screen.getByTestId('chips-back'));
    expect(screen.queryByText('Superliga M')).toBeNull();
    expect(screen.getByText('Brasileirão')).toBeTruthy();
    expect(screen.getByText('Superliga Feminina')).toBeTruthy();
  });

  it('leaves out a competition whose season is over', async () => {
    const day = 24 * 60 * 60 * 1000;
    (getSeasonActivity as jest.Mock).mockResolvedValue([
      { competition: 'serie-a', lastStartMs: Date.now() - 3 * day, pending: 0 },
      { competition: 'masculina', lastStartMs: Date.now() + day, pending: 4 },
    ]);
    render(<StandingsScreen />);
    await waitFor(() => expect(screen.queryByText('Brasileirão')).toBeNull());
    expect(screen.getByText('Vôlei')).toBeTruthy();
  });

  it('links to transfers only when there are some', async () => {
    (getStandings as jest.Mock).mockResolvedValue([]);
    const { unmount } = render(<StandingsScreen />);
    await screen.findByTestId('standings-header');
    expect(screen.queryByTestId('open-transfers')).toBeNull();
    unmount();

    (countTransfers as jest.Mock).mockResolvedValue(3);
    render(<StandingsScreen />);
    fireEvent.press(await screen.findByTestId('open-transfers'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/transferencias',
      params: { competition: 'masculina' },
    });
  });

  it('names the table after the competition and explains the columns on tap', async () => {
    (getStandings as jest.Mock).mockResolvedValue([]);
    render(<StandingsScreen />);
    expect(await screen.findByText('Superliga Masculina')).toBeTruthy();
    expect(screen.queryByTestId('standings-legend')).toBeNull();
    fireEvent.press(screen.getByTestId('standings-header'));
    const legend = screen.getByTestId('standings-legend');
    expect(legend).toHaveTextContent(/PTS pontos/);
    expect(legend).toHaveTextContent(/SETS saldo de sets/);
  });

  it('says which season the table is', async () => {
    (getStandings as jest.Mock).mockResolvedValue([]);
    setCompetitionCatalog([
      {
        slug: 'masculina',
        sport: 'volei',
        name: 'Superliga Masculina',
        season: '2026/27',
      },
    ]);
    render(<StandingsScreen />);
    expect(await screen.findByTestId('standings-season')).toHaveTextContent(
      'Temporada 2026/27',
    );
    setCompetitionCatalog([]);
  });

  it('opens a competition with phases on the current one, tie by tie', async () => {
    const cup = buildCupCompetition();
    // Not offered here: followed like any league.
    setCompetitionCatalog([{ ...cup, offer: undefined }]);
    (getPhases as jest.Mock).mockResolvedValue(cup.phases);
    (getStandings as jest.Mock).mockResolvedValue(cup.standings);
    (getTeams as jest.Mock).mockResolvedValue(cup.teams);
    (getCompetitionMatches as jest.Mock).mockResolvedValue(cup.matches);
    render(<StandingsScreen />);
    fireEvent.press(screen.getByText('Futebol'));
    fireEvent.press(await screen.findByText('Carioca'));

    // The final: first leg 1 x 0, the return leg still to play.
    const final = await screen.findByTestId('tie-open-f1');
    expect(final).toHaveTextContent(/IDA\s*VOLTA\s*TOTAL/);
    expect(final).toHaveTextContent(/Flamengo\s*1\s*–\s*1/);
    expect(final).toHaveTextContent(/Volta · dom, 14\/03 - 16:00/);
    expect(screen.getByTestId('tie-f2')).toHaveTextContent(/Perdedor semi 1/);
    fireEvent.press(final);
    expect(mockPush).toHaveBeenCalledWith('/match/902');

    fireEvent.press(screen.getByTestId('phase-tab-taca-guanabara'));
    expect(await screen.findByTestId('standing-row-262')).toBeTruthy();
    expect(screen.getByText('Grupo B')).toBeTruthy();
    expect(screen.getAllByTestId('standing-cut-2')).toHaveLength(2);
    setCompetitionCatalog([]);
  });

  it('switches to the football columns for the Brasileirão', async () => {
    (getTeams as jest.Mock).mockResolvedValue([flamengo, palmeiras]);
    (getStandings as jest.Mock).mockResolvedValue(
      footballCompetition.standings,
    );
    render(<StandingsScreen />);
    fireEvent.press(screen.getByText('Brasileirão'));
    const row = await screen.findByTestId('standing-row-262');
    // J, V, SG and the points last.
    expect(row).toHaveTextContent(/Flamengo\s*34\s*23\s*\+42\s*76$/);
    fireEvent.press(screen.getByTestId('standings-header'));
    const legend = screen.getByTestId('standings-legend');
    expect(legend).toHaveTextContent(/SG saldo de gols/);
    expect(legend).not.toHaveTextContent(/sets/);
  });
});

describe('TransfersScreen', () => {
  beforeEach(() => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
    (getTransfers as jest.Mock).mockResolvedValue(transfers);
  });

  it('lists every transfer without a favorite', async () => {
    render(<TransfersScreen />);
    expect(
      await screen.findByTestId('transfers-section-Todas'),
    ).toHaveTextContent(/Todas.*· 3/);
    expect(screen.getByTestId('transfer-card-t2')).toBeTruthy();
    expect(screen.queryByText(/^Seu time/)).toBeNull();
  });

  it('opens the news article a transfer came from', async () => {
    render(<TransfersScreen />);
    fireEvent.press(await screen.findByTestId('transfer-source-t1'));
    expect(screen.getByText('Fonte: lance.com.br')).toBeTruthy();
    expect(Linking.openURL).toHaveBeenCalledWith(transfers[0]!.sourceUrl);
  });

  it('puts the favorite team first and marks arrivals and departures', async () => {
    (getFavorites as jest.Mock).mockResolvedValue({ masculina: '1' });
    render(<TransfersScreen />);
    expect(
      await screen.findByTestId('transfers-section-Seu time'),
    ).toHaveTextContent(/Seu time.*· 2/);
    expect(
      screen.getByTestId('transfers-section-Demais times'),
    ).toHaveTextContent(/Demais times.*· 1/);
    expect(screen.getByText('Chegou ao seu time')).toBeTruthy();
    expect(screen.getByText('Saiu do seu time')).toBeTruthy();
  });

  it('searches and says when nothing matches', async () => {
    render(<TransfersScreen />);
    await screen.findByTestId('transfer-card-t1');
    fireEvent.changeText(screen.getByTestId('transfer-search'), 'modena');
    expect(screen.queryByTestId('transfer-card-t1')).toBeNull();
    expect(screen.getByTestId('transfer-card-t2')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('transfer-search'), 'xyz');
    expect(screen.getByText('Nenhuma transferência encontrada')).toBeTruthy();
  });

  it('suggests a team and groups its arrivals and departures', async () => {
    render(<TransfersScreen />);
    await screen.findByTestId('transfer-card-t1');
    fireEvent.changeText(screen.getByTestId('transfer-search'), 'sada');
    fireEvent.press(screen.getByTestId('team-suggestion-1'));

    expect(screen.getByTestId('selected-team')).toBeTruthy();
    expect(screen.getByTestId('transfers-section-Chegaram')).toHaveTextContent(
      /Chegaram.*· 1/,
    );
    expect(screen.getByTestId('transfers-section-Saíram')).toHaveTextContent(
      /Saíram.*· 1/,
    );
    expect(screen.queryByTestId('transfer-card-t2')).toBeNull();

    fireEvent.press(screen.getByTestId('clear-team'));
    expect(screen.getByTestId('transfer-card-t2')).toBeTruthy();
  });

  it('filters by athlete without suggesting teams', async () => {
    render(<TransfersScreen />);
    await screen.findByTestId('transfer-card-t1');
    fireEvent.changeText(screen.getByTestId('transfer-search'), 'bruno');
    expect(screen.queryByText('Times')).toBeNull();
    expect(screen.getByTestId('transfer-card-t2')).toBeTruthy();
    expect(screen.queryByTestId('transfer-card-t1')).toBeNull();
  });

  it('opens on the competition it was given', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      competition: 'feminina',
    });
    (getTransfers as jest.Mock).mockResolvedValue([]);
    render(<TransfersScreen />);
    expect(
      await screen.findByText(
        'Nenhuma transferência registrada nesta temporada',
      ),
    ).toBeTruthy();
    expect(getTransfers).toHaveBeenCalledWith('feminina');
  });
});

describe('SettingsScreen', () => {
  it('closes the team sheet with the X, keeping the favorite as it was', async () => {
    render(<SettingsScreen />);
    fireEvent.press(await screen.findByTestId('pick-team-masculina'));
    await screen.findByTestId('team-option-1');
    fireEvent.press(screen.getByLabelText('Fechar'));
    // Closed at once (the sheet then slides out before it unmounts).
    await waitFor(() => expect(screen.queryByTestId('team-sheet')).toBeNull());
    expect(saveFavorite).not.toHaveBeenCalled();
    expect(deleteFavorite).not.toHaveBeenCalled();
  });

  it('names the competitions of football and motorsport, not the NBA and NFL', async () => {
    render(<SettingsScreen />);
    // Even alone in their sport, the Brasileirão and F1 have their own row.
    expect(await screen.findByTestId('follow-serie-a')).toBeTruthy();
    expect(screen.getByTestId('follow-f1')).toBeTruthy();
    expect(screen.getByText('Esporte a motor')).toBeTruthy();
    expect(screen.queryByText('Automobilismo')).toBeNull();
    expect(screen.getByTestId('follow-masculina')).toBeTruthy();
    // Basketball and American football are one league: the sport row says it.
    expect(screen.queryByTestId('follow-nba')).toBeNull();
    expect(screen.queryByTestId('follow-nfl')).toBeNull();
    // Their team is a plain "Seu time" line under the sport.
    expect(screen.getByLabelText('Escolher seu time em NBA')).toBeTruthy();
    expect(screen.getAllByText('Seu time').length).toBeGreaterThan(0);
  });

  it('picks and removes a favorite from the team sheet', async () => {
    render(<SettingsScreen />);
    fireEvent.press(await screen.findByTestId('pick-team-masculina'));
    fireEvent.press(await screen.findByTestId('team-option-1'));
    await waitFor(() =>
      expect(saveFavorite).toHaveBeenCalledWith('masculina', '1'),
    );
    expect(
      await screen.findByLabelText(/Seu time em Superliga Masculina/),
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId('pick-team-masculina'));
    fireEvent.press(await screen.findByTestId('team-none'));
    await waitFor(() =>
      expect(deleteFavorite).toHaveBeenCalledWith('masculina'),
    );
  });

  it('stops following a competition, but never the last one', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key) =>
      key === '@followed_competitions' ? '["masculina","nfl"]' : null,
    );
    render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.queryByTestId('pick-team-feminina')).toBeNull(),
    );
    // The NFL is the only competition of its sport: its switch is the sport's.
    fireEvent(
      screen.getByTestId('follow-sport-futebol-americano'),
      'valueChange',
      false,
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@followed_competitions',
      JSON.stringify(['masculina']),
    );
    await waitFor(() =>
      expect(screen.getByTestId('follow-sport-volei').props.disabled).toBe(
        true,
      ),
    );
    expect(
      screen.getByTestId('follow-masculina').props.accessibilityState.disabled,
    ).toBe(true);
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => null);
  });
});

describe('SettingsScreen search and theme', () => {
  it('finds a team ignoring case and accents', async () => {
    (getTeams as jest.Mock).mockResolvedValue([
      homeTeam,
      { ...awayTeam, name: 'VÔLEI RENATA' },
    ]);
    render(<SettingsScreen />);
    fireEvent.press(await screen.findByTestId('pick-team-masculina'));
    await screen.findByTestId('team-option-2');
    fireEvent.changeText(screen.getByTestId('team-search'), 'volei');
    await waitFor(() =>
      expect(screen.queryByTestId('team-option-1')).toBeNull(),
    );
    expect(screen.getByTestId('team-option-2')).toBeTruthy();
  });

  it('says when no team matches', async () => {
    render(<SettingsScreen />);
    fireEvent.press(await screen.findByTestId('pick-team-masculina'));
    await screen.findByTestId('team-option-1');
    fireEvent.changeText(screen.getByTestId('team-search'), 'xyz');
    expect(await screen.findByText('Nenhum time encontrado')).toBeTruthy();
  });

  it('saves the chosen appearance', async () => {
    render(<SettingsScreen />);
    expect(
      (await screen.findByTestId('appearance-system')).props.accessibilityState
        .selected,
    ).toBe(true);
    fireEvent.press(screen.getByTestId('appearance-dark'));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@theme_mode', 'dark');
    await waitFor(() =>
      expect(
        screen.getByTestId('appearance-dark').props.accessibilityState.selected,
      ).toBe(true),
    );
  });
});

describe('MatchDetailScreen', () => {
  beforeEach(() => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: '101' });
  });

  it('shows the result, sets and channel link', async () => {
    (getMatch as jest.Mock).mockResolvedValue(finishedMatch);
    render(<MatchDetailScreen />);
    expect(await screen.findByLabelText('3 x 1')).toBeTruthy();
    expect(screen.getByTestId('set-scores')).toBeTruthy();
    expect(screen.getByLabelText(/^Sada Cruzeiro, 1º set: 25,/)).toBeTruthy();
    fireEvent.press(screen.getByText('Assistir no SporTV 2'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      expect.stringContaining('globoplay'),
    );
  });

  it('makes a team "your team" with its star', async () => {
    (getMatch as jest.Mock).mockResolvedValue(finishedMatch);
    render(<MatchDetailScreen />);
    fireEvent.press(await screen.findByTestId('favorite-1'));
    await waitFor(() =>
      expect(saveFavorite).toHaveBeenCalledWith(finishedMatch.competition, '1'),
    );
    expect(await screen.findByTestId('favorite-picked')).toBeTruthy();
    expect(screen.getByTestId('favorite-1')).toBeChecked();
  });

  it('shows the score by half and the goals and red cards of a football match', async () => {
    (getMatch as jest.Mock).mockResolvedValue({
      ...finishedMatch,
      competition: 'serie-a',
      homeScore: 2,
      awayScore: 1,
      setScores: [],
      events: [
        {
          type: 'goal',
          side: 'away',
          player: 'Vargas',
          period: '1T',
          minute: 10,
        },
        {
          type: 'own-goal',
          side: 'home',
          player: 'Léo',
          period: '1T',
          minute: 26,
        },
        {
          type: 'red-card',
          side: 'away',
          player: 'Zagueiro',
          period: '2T',
          minute: 48,
        },
        {
          type: 'goal',
          side: 'home',
          player: 'Jorginho',
          period: '2T',
          minute: 50,
        },
      ],
    });
    render(<MatchDetailScreen />);
    expect(await screen.findByLabelText('2 x 1')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Sada Cruzeiro, 1º tempo: 1, 2º tempo: 1, final: 2',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Léo (contra)')).toBeTruthy();
    expect(screen.getByText("45+3'")).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Cartão vermelho para Zagueiro, Vôlei Renata, aos 45 mais 3 minutos do 2º tempo',
      ),
    ).toBeTruthy();
  });

  it('shows no timeline for a match without collected events', async () => {
    (getMatch as jest.Mock).mockResolvedValue({
      ...finishedMatch,
      competition: 'serie-a',
      setScores: [],
    });
    render(<MatchDetailScreen />);
    expect(await screen.findByLabelText('3 x 1')).toBeTruthy();
    expect(screen.queryByTestId('match-timeline')).toBeNull();
    expect(screen.queryByTestId('half-scores')).toBeNull();
  });

  it('shows the quarter scores of a basketball game', async () => {
    (getMatch as jest.Mock).mockResolvedValue({
      ...finishedMatch,
      competition: 'nba',
      homeScore: 97,
      awayScore: 96,
      setScores: [],
      periodScores: [
        { home: 20, away: 24 },
        { home: 25, away: 26 },
        { home: 30, away: 20 },
        { home: 22, away: 26 },
      ],
    });
    render(<MatchDetailScreen />);
    expect(await screen.findByLabelText('97 x 96')).toBeTruthy();
    expect(screen.getByTestId('quarter-scores')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Sada Cruzeiro, 1º quarto: 20, 2º quarto: 25, 3º quarto: 30, 4º quarto: 22, final: 97',
      ),
    ).toBeTruthy();
  });

  it('labels the running total of a live game as Total', async () => {
    (getMatch as jest.Mock).mockResolvedValue({
      ...finishedMatch,
      competition: 'nfl',
      status: 'live',
      homeScore: 3,
      awayScore: 17,
      setScores: [],
      periodScores: [
        { home: 3, away: 3 },
        { home: 0, away: 14 },
      ],
    });
    render(<MatchDetailScreen />);
    expect(
      await screen.findByLabelText(
        'Sada Cruzeiro, 1º quarto: 3, 2º quarto: 0, total: 3',
      ),
    ).toBeTruthy();
  });

  it('hides "Onde assistir" for a started game without a channel', async () => {
    (getMatch as jest.Mock).mockResolvedValue({
      ...finishedMatch,
      channels: [],
    });
    render(<MatchDetailScreen />);
    expect(await screen.findByLabelText('3 x 1')).toBeTruthy();
    expect(screen.queryByText('Onde assistir')).toBeNull();
    expect(screen.queryByText('Transmissão a definir')).toBeNull();
  });

  it('keeps "Transmissão a definir" before kickoff', async () => {
    (getMatch as jest.Mock).mockResolvedValue({
      ...finishedMatch,
      status: 'scheduled',
      homeScore: null,
      awayScore: null,
      setScores: [],
      channels: [],
    });
    render(<MatchDetailScreen />);
    expect(await screen.findByText('Transmissão a definir')).toBeTruthy();
  });

  it('shows the penalties of a knockout game', async () => {
    (getMatch as jest.Mock).mockResolvedValue({
      ...footballMatch,
      homeScore: 1,
      awayScore: 1,
      penalties: { home: 4, away: 3 },
    });
    (getTeams as jest.Mock).mockResolvedValue([flamengo, palmeiras]);
    render(<MatchDetailScreen />);
    expect(await screen.findByTestId('penalties')).toHaveTextContent(
      'Pênaltis: 4 x 3',
    );
  });

  it('handles an unknown match', async () => {
    (getMatch as jest.Mock).mockResolvedValue(null);
    render(<MatchDetailScreen />);
    expect(await screen.findByText('Jogo não encontrado')).toBeTruthy();
  });
});
