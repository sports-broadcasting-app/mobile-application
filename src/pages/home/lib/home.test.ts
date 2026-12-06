import {
  buildSections,
  describeNext,
  onlySessions,
  scopeOf,
  sectionDetail,
} from './home';
import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import { footballMatch, raceSessions, scheduledMatch } from '@/test/fixtures';

const ALL: CompetitionSlug[] = ['masculina', 'feminina', 'serie-a', 'f1'];
const BY_SPORT: Partial<Record<Sport, CompetitionSlug[]>> = {
  volei: ['masculina', 'feminina'],
  futebol: ['serie-a'],
  automobilismo: ['f1'],
};
const followedIn = (sport: Sport) => BY_SPORT[sport] ?? [];

describe('Jogos rules', () => {
  it('scopes a filter to its competitions', () => {
    expect(scopeOf('todos', ALL, followedIn)).toEqual(ALL);
    expect(scopeOf('volei', ALL, followedIn)).toEqual([
      'masculina',
      'feminina',
    ]);
    expect(scopeOf('serie-a', ALL, followedIn)).toEqual(['serie-a']);
  });

  it('puts your teams first in "Todos", then a section per competition', () => {
    const sections = buildSections({
      filter: 'todos',
      scope: ALL,
      matches: [scheduledMatch, footballMatch],
      sessions: [raceSessions[0]!],
      isFavoriteMatch: (match) => match.id === scheduledMatch.id,
    });
    expect(sections.map((s) => s.key)).toEqual(['mine', 'serie-a', 'f1']);
    expect(sectionDetail(sections[0]!)).toBeUndefined();
    expect(sectionDetail(sections[1]!)).toBe('1 jogo');
    expect(sectionDetail(sections[2]!)).toBe('1 sessão');
  });

  it('shows one unnamed section for a single competition', () => {
    const [only] = buildSections({
      filter: 'serie-a',
      scope: ['serie-a'],
      matches: [footballMatch],
      sessions: [],
      isFavoriteMatch: () => true,
    });
    expect(only).toMatchObject({ key: 'all', title: '' });
  });

  it('tells F1-only views and the next weekend', () => {
    expect(onlySessions(['f1'])).toBe(true);
    expect(describeNext(raceSessions)).toMatch(/^O próximo é o GP do Catar/);
    expect(describeNext([])).toBeUndefined();
  });
});
