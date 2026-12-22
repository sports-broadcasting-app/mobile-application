import {
  BUILT_IN_COMPETITIONS,
  competitionSlugs,
  getCompetition,
  isCompetitionSlug,
  setCompetitionCatalog,
  subscribeCompetitions,
  toCatalog,
} from './competitions';

describe('competition catalog', () => {
  afterEach(() => setCompetitionCatalog([]));

  it('is the built-in list without a file', () => {
    expect(toCatalog([])).toEqual(BUILT_IN_COMPETITIONS);
  });

  it('adds the file’s leagues of a known sport after the built-in ones', () => {
    const catalog = toCatalog([
      {
        slug: 'serie-b',
        sport: 'futebol',
        name: 'Brasileirão Série B',
        label: 'Série B',
      },
      { slug: 'motogp', sport: 'automobilismo', name: 'MotoGP' },
      // Not shown: a sport this build does not know, or a slug the Home
      // filter would read as "todos" or a sport.
      { slug: 'ipl', sport: 'criquete', name: 'IPL' },
      { slug: 'todos', sport: 'futebol', name: 'Todos' },
      { slug: 'volei', sport: 'volei', name: 'Vôlei' },
    ]);
    expect(catalog.map((c) => c.slug)).toEqual([
      ...BUILT_IN_COMPETITIONS.map((c) => c.slug),
      'serie-b',
      'motogp',
    ]);
    expect(catalog.at(-2)).toEqual({
      slug: 'serie-b',
      sport: 'futebol',
      name: 'Brasileirão Série B',
      label: 'Série B',
      cuts: [],
    });
    // No short name: the full one.
    expect(catalog.at(-1)?.label).toBe('MotoGP');
  });

  it('takes the file’s names and lines for a built-in one, never its sport', () => {
    const [, , serieA] = toCatalog([
      {
        slug: 'serie-a',
        sport: 'volei',
        name: 'Brasileirão Betano',
        cuts: [{ after: 17, label: 'Rebaixamento', below: true }],
      },
    ]);
    expect(serieA).toEqual({
      slug: 'serie-a',
      sport: 'futebol',
      name: 'Brasileirão Betano',
      label: 'Brasileirão',
      cuts: [{ after: 17, label: 'Rebaixamento', below: true }],
    });
  });

  it('keeps the season the file gives, trimmed, and none when blank', () => {
    const [masculina, , serieA] = toCatalog([
      {
        slug: 'serie-a',
        sport: 'futebol',
        name: 'Brasileirão',
        season: '2027',
      },
      { slug: 'masculina', sport: 'volei', name: 'Superliga', season: ' ' },
    ]);
    expect(serieA?.season).toBe('2027');
    expect(masculina).not.toHaveProperty('season');
  });

  it('answers by slug and tells the subscribers when it changes', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeCompetitions(listener);
    expect(isCompetitionSlug('serie-b')).toBe(false);

    setCompetitionCatalog([
      { slug: 'serie-b', sport: 'futebol', name: 'Brasileirão Série B' },
    ]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(isCompetitionSlug('serie-b')).toBe(true);
    expect(getCompetition('serie-b').sport).toBe('futebol');
    expect(competitionSlugs()).toContain('serie-b');

    // The same catalog again: nobody re-renders.
    setCompetitionCatalog([
      { slug: 'serie-b', sport: 'futebol', name: 'Brasileirão Série B' },
    ]);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
