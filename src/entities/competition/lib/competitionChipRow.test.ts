import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import { setCompetitionCatalog } from '@/shared/config/competitions';
import { competitionChipRow, openFor } from './competitionChipRow';

const BY_SPORT: Partial<Record<Sport, CompetitionSlug[]>> = {
  automobilismo: ['f1'],
  futebol: ['serie-a'],
  volei: ['masculina', 'feminina'],
};
const competitionsOf = (sport: Sport) => BY_SPORT[sport] ?? [];
const sports: Sport[] = ['automobilismo', 'futebol', 'volei'];

const home = (value: string) =>
  competitionChipRow({
    value,
    open: openFor(value, sports, competitionsOf),
    allowAll: true,
    sports,
    competitionsOf,
  });
const standings = (value: string, open: Sport | null) =>
  competitionChipRow({
    value,
    open,
    allowAll: false,
    sports,
    competitionsOf,
  });

describe('competitionChipRow', () => {
  afterEach(() => setCompetitionCatalog([]));

  it('gives one chip per sport, named after a sport’s only competition', () => {
    const row = home('todos');
    expect(row.split).toBe(false);
    expect(row.options.map((o) => o.label)).toEqual([
      'Todos',
      'F1',
      'Brasileirão',
      'Vôlei',
    ]);
    // The Standings have no "Todos".
    expect(standings('serie-a', null).options.map((o) => o.label)).toEqual([
      'F1',
      'Brasileirão',
      'Vôlei',
    ]);
  });

  it('opens a sport with several competitions on the Home, following the filter', () => {
    expect(openFor('volei', sports, competitionsOf)).toBe('volei');
    expect(openFor('feminina', sports, competitionsOf)).toBe('volei');
    expect(openFor('serie-a', sports, competitionsOf)).toBeNull();
    const volei = home('volei');
    expect(volei.split).toBe(true);
    expect(volei.options.map((o) => o.value)).toEqual([
      'masculina',
      'feminina',
    ]);
    expect(volei.pick('feminina')).toEqual({
      value: 'feminina',
      open: 'volei',
    });
    // The picked one again: the whole sport.
    expect(home('feminina').pick('feminina')).toEqual({
      value: 'volei',
      open: 'volei',
    });
    expect(home('feminina').back()).toEqual({ value: 'todos', open: null });
    expect(home('todos').pick('volei')).toEqual({
      value: 'volei',
      open: 'volei',
    });
  });

  it('lets go of the picked chip on the Home: a sport to "Todos"', () => {
    expect(home('serie-a').pick('serie-a')).toEqual({
      value: 'todos',
      open: null,
    });
    expect(home('f1').pick('f1')).toEqual({ value: 'todos', open: null });
    expect(home('todos').pick('todos')).toEqual({ value: 'todos', open: null });
    // Never on the Standings: a table is always shown.
    expect(standings('serie-a', null).pick('serie-a')).toEqual({
      value: 'serie-a',
      open: null,
    });
  });

  it('keeps a competition on the Standings, opening a sport on its first', () => {
    const top = standings('serie-a', null);
    expect(top.selected).toBe('serie-a');
    expect(top.pick('volei')).toEqual({ value: 'masculina', open: 'volei' });
    expect(top.pick('f1')).toEqual({ value: 'f1', open: null });
    // The sport in view stays on its competition.
    const inVolei = standings('feminina', null);
    expect(inVolei.selected).toBe('volei');
    expect(inVolei.pick('volei')).toEqual({ value: 'feminina', open: 'volei' });
    // Open: the picked one again, or the back chip, closes with the value kept.
    const open = standings('feminina', 'volei');
    expect(open.split).toBe(true);
    expect(open.selected).toBe('feminina');
    expect(open.pick('masculina')).toEqual({
      value: 'masculina',
      open: 'volei',
    });
    expect(open.pick('feminina')).toEqual({ value: 'feminina', open: null });
    expect(open.back()).toEqual({ value: 'feminina', open: null });
  });

  it('splits football too once it has a second league', () => {
    setCompetitionCatalog([
      {
        slug: 'premier-league',
        sport: 'futebol',
        name: 'Premier League',
        label: 'Premier League',
      },
    ]);
    const football = (sport: Sport) =>
      sport === 'futebol'
        ? ['serie-a', 'premier-league']
        : competitionsOf(sport);
    const row = competitionChipRow({
      value: 'futebol',
      open: openFor('futebol', sports, football),
      allowAll: true,
      sports,
      competitionsOf: football,
    });
    expect(row.options.map((o) => o.label)).toEqual([
      'Brasileirão',
      'Premier League',
    ]);
  });
});
