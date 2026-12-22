import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  competitionSlugs,
  setCompetitionCatalog,
} from '@/shared/config/competitions';
import { CompetitionProvider, useCompetition } from './CompetitionContext';

const wrapper = ({ children }: { children: ReactNode }) => (
  <CompetitionProvider>{children}</CompetitionProvider>
);

const serieB = {
  slug: 'serie-b',
  sport: 'futebol' as const,
  name: 'Brasileirão Série B',
  label: 'Série B',
};
const motoGp = {
  slug: 'motogp',
  sport: 'automobilismo' as const,
  name: 'MotoGP',
};

describe('CompetitionContext', () => {
  afterEach(() => act(() => setCompetitionCatalog([])));

  it('carries the Home filter over to the standings', () => {
    const { result } = renderHook(() => useCompetition(), { wrapper });
    expect(result.current.competition).toBe('masculina');

    act(() => result.current.setFilter('serie-a'));
    expect(result.current.filter).toBe('serie-a');
    expect(result.current.competition).toBe('serie-a');
  });

  it('keeps the standings where they were when Home shows every game', () => {
    const { result } = renderHook(() => useCompetition(), { wrapper });
    act(() => result.current.setFilter('feminina'));
    act(() => result.current.setFilter('todos'));
    expect(result.current.filter).toBe('todos');
    expect(result.current.competition).toBe('feminina');
  });

  it('filters the Home by what the standings picked', () => {
    const { result } = renderHook(() => useCompetition(), { wrapper });
    act(() => result.current.setCompetition('serie-a'));
    expect(result.current.filter).toBe('serie-a');
    expect(result.current.competition).toBe('serie-a');
  });

  it('follows everything until the user chooses', () => {
    const { result } = renderHook(() => useCompetition(), { wrapper });
    expect(result.current.followed).toEqual([
      'masculina',
      'feminina',
      'serie-a',
      'nfl',
      'nba',
      'f1',
    ]);
  });

  it('loads the stored choice, dropping unknown slugs', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(
      '["nfl","cricket","serie-a"]',
    );
    const { result } = renderHook(() => useCompetition(), { wrapper });
    await waitFor(() =>
      expect(result.current.followed).toEqual(['serie-a', 'nfl']),
    );
    expect(result.current.competition).toBe('serie-a');
  });

  it('never ends with nothing followed', () => {
    const { result } = renderHook(() => useCompetition(), { wrapper });
    act(() => result.current.setFollowed([]));
    expect(result.current.followed).toEqual(competitionSlugs());
  });

  it('leaves a filter the user stopped following', async () => {
    const { result } = renderHook(() => useCompetition(), { wrapper });
    act(() => result.current.setFilter('nfl'));
    act(() => result.current.setFollowed(['masculina', 'serie-a']));
    await waitFor(() => expect(result.current.filter).toBe('todos'));
    expect(result.current.competition).toBe('masculina');
    expect(result.current.isFollowed('nfl')).toBe(false);
  });

  it('shows a competition the file adds, following it with everything', () => {
    const { result } = renderHook(() => useCompetition(), { wrapper });
    act(() => setCompetitionCatalog([serieB]));
    expect(result.current.competitions.map((c) => c.slug)).toContain('serie-b');
    expect(result.current.followed).toContain('serie-b');
  });

  it('follows a new league of a followed sport and offers one of another', async () => {
    (AsyncStorage.getItem as jest.Mock)
      .mockResolvedValueOnce('["serie-a","nba"]')
      .mockResolvedValueOnce(
        '["masculina","feminina","serie-a","nfl","nba","f1"]',
      );
    const { result } = renderHook(() => useCompetition(), { wrapper });
    await waitFor(() =>
      expect(result.current.followed).toEqual(['serie-a', 'nba']),
    );

    act(() => setCompetitionCatalog([serieB, motoGp]));

    await waitFor(() =>
      expect(result.current.followed).toEqual(['serie-a', 'nba', 'serie-b']),
    );
    expect(result.current.news).toEqual(['motogp']);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@followed_competitions',
      JSON.stringify(['serie-a', 'nba', 'serie-b']),
    );
  });

  it('keeps a stored league the catalog has not loaded yet', async () => {
    (AsyncStorage.getItem as jest.Mock)
      .mockResolvedValueOnce('["serie-b","nba"]')
      .mockResolvedValueOnce(
        '["masculina","feminina","serie-a","nfl","nba","f1","serie-b"]',
      );
    const { result } = renderHook(() => useCompetition(), { wrapper });
    await waitFor(() => expect(result.current.followed).toEqual(['nba']));

    act(() => setCompetitionCatalog([serieB]));

    await waitFor(() =>
      expect(result.current.followed).toEqual(['nba', 'serie-b']),
    );
    expect(result.current.news).toEqual([]);
  });

  describe('offers (state championships)', () => {
    const carioca = {
      slug: 'carioca',
      sport: 'futebol' as const,
      name: 'Campeonato Carioca',
      label: 'Carioca',
      offer: 'Estaduais',
    };
    const paulista = { ...carioca, slug: 'paulista', name: 'Paulistão' };
    const ALL = '["masculina","feminina","serie-a","nfl","nba","f1"]';

    /** AsyncStorage answers by key; anything else is empty. */
    const stored = (values: Record<string, string>) =>
      (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
        Promise.resolve(values[key] ?? null),
      );

    afterEach(() => {
      (AsyncStorage.getItem as jest.Mock).mockImplementation(() =>
        Promise.resolve(null),
      );
    });

    it('never follows them by their sport: the Home offers the group', async () => {
      stored({
        '@followed_competitions': '["serie-a","nba"]',
        '@known_competitions': ALL,
      });
      const { result } = renderHook(() => useCompetition(), { wrapper });
      act(() => setCompetitionCatalog([serieB, carioca, paulista]));

      await waitFor(() =>
        expect(result.current.offers).toEqual([
          { name: 'Estaduais', competitions: ['carioca', 'paulista'] },
        ]),
      );
      expect(result.current.followed).toEqual(['serie-a', 'nba', 'serie-b']);
      expect(result.current.news).toEqual([]);
    });

    it('follows what was picked and never offers the group again', async () => {
      stored({
        '@followed_competitions': '["serie-a"]',
        '@known_competitions': ALL,
      });
      const { result } = renderHook(() => useCompetition(), { wrapper });
      act(() => setCompetitionCatalog([carioca, paulista]));
      await waitFor(() => expect(result.current.offers).toHaveLength(1));

      act(() =>
        result.current.answerOffer(['carioca', 'paulista'], ['carioca']),
      );

      expect(result.current.followed).toEqual(['serie-a', 'carioca']);
      expect(result.current.offers).toEqual([]);
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        '@answered_offers',
        JSON.stringify(['carioca', 'paulista']),
      );
    });

    it('leaves them out of "everything" until answered, even when declined', async () => {
      stored({});
      const { result } = renderHook(() => useCompetition(), { wrapper });
      act(() => setCompetitionCatalog([carioca]));
      await waitFor(() => expect(result.current.offers).toHaveLength(1));
      expect(result.current.followed).not.toContain('carioca');

      act(() => result.current.answerOffer(['carioca'], []));

      expect(result.current.followed).not.toContain('carioca');
      expect(result.current.followed).toContain('serie-a');
      expect(result.current.offers).toEqual([]);
    });

    it('drops one an older build followed by its sport until answered', async () => {
      stored({
        '@followed_competitions': '["serie-a","carioca"]',
        '@known_competitions': `${ALL.slice(0, -1)},"carioca"]`,
      });
      const { result } = renderHook(() => useCompetition(), { wrapper });
      act(() => setCompetitionCatalog([carioca]));

      await waitFor(() =>
        expect(result.current.offers).toEqual([
          { name: 'Estaduais', competitions: ['carioca'] },
        ]),
      );
      expect(result.current.followed).toEqual(['serie-a']);
    });

    it('keeps the ones answered before', async () => {
      stored({
        '@followed_competitions': '["serie-a","carioca"]',
        '@known_competitions': ALL,
        '@answered_offers': '["carioca","paulista"]',
      });
      const { result } = renderHook(() => useCompetition(), { wrapper });
      act(() => setCompetitionCatalog([carioca, paulista]));

      await waitFor(() =>
        expect(result.current.followed).toEqual(['serie-a', 'carioca']),
      );
      expect(result.current.offers).toEqual([]);
    });

    it('answers them when one is followed in the settings or onboarding', async () => {
      stored({});
      const { result } = renderHook(() => useCompetition(), { wrapper });
      act(() => setCompetitionCatalog([carioca, paulista]));
      await waitFor(() => expect(result.current.offers).toHaveLength(1));

      act(() => result.current.setFollowed(['serie-a', 'paulista']));
      expect(result.current.followed).toEqual(['serie-a', 'paulista']);
      expect(result.current.offers).toEqual([
        { name: 'Estaduais', competitions: ['carioca'] },
      ]);

      act(() => result.current.markAllKnown());
      expect(result.current.offers).toEqual([]);
      expect(result.current.followed).toEqual(['serie-a', 'paulista']);
    });
  });
});
