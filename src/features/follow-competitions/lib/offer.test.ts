import { buildCupCompetition, flamengo, palmeiras } from '@/test/fixtures';
import type { Team } from '@/shared/api/snapshot';
import { setCompetitionCatalog } from '@/shared/config/competitions';
import { buildOfferChoices, followLabel, startText } from './offer';

const today = Date.parse('2027-01-10T00:00:00-03:00');
const club = (id: string, name: string): Team => ({
  id,
  name,
  code: name.slice(0, 3).toUpperCase(),
  badgeUrl: null,
});

beforeAll(() => {
  const cup = buildCupCompetition();
  setCompetitionCatalog([
    cup,
    { ...cup, slug: 'paulista', name: 'Paulistão', label: 'Paulista' },
    { ...cup, slug: 'mineiro', name: 'Mineiro', label: 'Mineiro' },
  ]);
});
afterAll(() => setCompetitionCatalog([]));

describe('startText', () => {
  it('says when it starts, or the next game once begun', () => {
    const day = Date.parse('2027-01-13T21:30:00-03:00');
    expect(startText({ first: day, next: day }, today)).toBe(
      'Começa qua, 13/01',
    );
    expect(startText({ first: today - 1, next: day }, today)).toBe(
      'Próximo jogo qua, 13/01',
    );
    expect(startText({ first: today - 1, next: null }, today)).toBeNull();
    expect(startText(undefined, today)).toBeNull();
  });
});

describe('buildOfferChoices', () => {
  const vasco = club('267', 'Vasco');
  const botafogo = club('263', 'Botafogo');
  const fluminense = club('266', 'Fluminense');
  const bangu = club('900', 'Bangu');

  it("puts the favorite's first, then by first game, with known clubs", () => {
    const choices = buildOfferChoices({
      competitions: ['paulista', 'mineiro', 'carioca'],
      teamsOf: {
        carioca: [vasco, bangu, botafogo, flamengo, fluminense],
        paulista: [club('280', 'Bragantino'), palmeiras],
        mineiro: [club('282', 'Atlético-MG'), club('901', 'Tombense')],
      },
      known: new Map([
        [fluminense.id, 0],
        [palmeiras.id, 1],
        ['280', 0],
        [vasco.id, 2],
        [botafogo.id, 3],
      ]),
      favoriteIds: new Set([flamengo.id]),
      starts: {
        paulista: {
          first: Date.parse('2027-01-11T16:00:00-03:00'),
          next: Date.parse('2027-01-11T16:00:00-03:00'),
        },
        carioca: { first: today - 1, next: null },
      },
      todayMs: today,
    });

    expect(choices.map((choice) => choice.slug)).toEqual([
      'carioca',
      'paulista',
      'mineiro',
    ]);
    const [carioca, paulista, mineiro] = choices;
    expect(carioca?.favorite).toBe(flamengo);
    // The favorite first, then by the Série A table; Bangu is not in it.
    expect(carioca?.clubs.map((team) => team.name)).toEqual([
      'Flamengo',
      'Fluminense',
      'Vasco',
    ]);
    expect(carioca?.moreClubs).toBe(1);
    expect(carioca?.region).toBe('RJ');
    expect(carioca?.start).toBe('Sem jogos pela frente');
    expect(paulista?.start).toBe('Começa seg, 11/01');
    // Palmeiras is one of the big clubs: before Bragantino, even below it.
    expect(paulista?.clubs.map((team) => team.name)).toEqual([
      'Palmeiras',
      'Bragantino',
    ]);
    expect(mineiro?.start).toBe('Datas ainda não saíram');
    // A big club shows out of the Série A too; Tombense does not.
    expect(mineiro?.clubs.map((team) => team.name)).toEqual(['Atlético-MG']);
  });
});

describe('followLabel', () => {
  it('names one competition and counts more', () => {
    const choice = {
      slug: 'carioca',
      label: 'Carioca',
      region: 'RJ',
      start: '',
      clubs: [],
      moreClubs: 0,
      favorite: null,
    };
    expect(followLabel([choice])).toBe('Acompanhar o Carioca');
    expect(followLabel([choice, { ...choice, slug: 'paulista' }])).toBe(
      'Acompanhar 2',
    );
  });
});
