import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import { getCompetition } from '@/shared/config/competitions';
import { standingsChipRow } from './standingsChips';

const followed: CompetitionSlug[] = ['masculina', 'feminina', 'serie-a', 'nfl'];
const sports: Sport[] = ['volei', 'futebol', 'futebol-americano'];
const competitionsOf = (sport: Sport) =>
  followed.filter((slug) => getCompetition(slug).sport === sport);

describe('standingsChipRow', () => {
  it('shows one chip per sport, named after a sport’s only competition', () => {
    const row = standingsChipRow('serie-a', false, sports, competitionsOf);
    expect(row.split).toBe(false);
    expect(row.options.map((option) => option.label)).toEqual([
      'Vôlei',
      'Brasileirão',
      'NFL',
    ]);
    expect(row.selected).toBe('serie-a');
    expect(row.pick('nfl')).toEqual({ competition: 'nfl', open: false });
  });

  it('opens a sport with several competitions on its first one', () => {
    const row = standingsChipRow('serie-a', false, sports, competitionsOf);
    expect(row.pick('volei')).toEqual({ competition: 'masculina', open: true });
    // In view already: stays on it.
    const volei = standingsChipRow('feminina', false, sports, competitionsOf);
    expect(volei.selected).toBe('volei');
    expect(volei.pick('volei')).toEqual({
      competition: 'feminina',
      open: true,
    });
  });

  it('lists the sport’s competitions once open; the picked one again closes', () => {
    const row = standingsChipRow('feminina', true, sports, competitionsOf);
    expect(row.split).toBe(true);
    expect(row.options.map((option) => option.label)).toEqual([
      'Superliga M',
      'Superliga F',
    ]);
    expect(row.selected).toBe('feminina');
    expect(row.pick('masculina')).toEqual({
      competition: 'masculina',
      open: true,
    });
    expect(row.pick('feminina')).toEqual({
      competition: 'feminina',
      open: false,
    });
  });

  it('never splits a sport with a single competition', () => {
    const row = standingsChipRow('nfl', true, sports, competitionsOf);
    expect(row.split).toBe(false);
  });
});
