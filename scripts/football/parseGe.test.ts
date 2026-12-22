import {
  eventsMatchScore,
  parseChannels,
  parseEvents,
  parseRound,
  parseStandings,
  parseTablePage,
  seasonLabel,
  toInstant,
} from './parseGe';

const NOW = Date.parse('2026-11-12T20:00:00-03:00');

const tablePage = `
  <script>
    const contentResource = {
      tUUID: "d1a37fa4-e948-43a6-ba53-ab24ab3a45b1",
      esporte: "futebol",
    }
    const fase = {"disclaimer":"","slug":"fase-unica-campeonato-brasileiro-2026","tipo":{"descricao":"Pontos Corridos"}};
    const classificacao = {"classificacao":[],"edicao":{"data_fim":"2026-12-02","nome":"Campeonato Brasileiro 2026"},"rodada":{"atual":35,"ultima":38}};
  </script>`;

function rawMatch(overrides: Record<string, unknown> = {}) {
  return {
    id: 346365,
    data_realizacao: '2026-11-14T18:30',
    hora_realizacao: '18:30',
    placar_oficial_mandante: null,
    placar_oficial_visitante: null,
    equipes: {
      mandante: {
        id: 2305,
        nome_popular: 'Mirassol',
        sigla: 'MIR',
        escudo: 'https://s.sde.globo.com/mirassol.svg',
      },
      visitante: {
        id: 282,
        nome_popular: 'Atlético-MG',
        sigla: 'CAM',
        escudo: 'https://s.sde.globo.com/cam.svg',
      },
    },
    sede: { nome_popular: 'Maião' },
    transmissao: {
      url: 'https://ge.globo.com/jogo/14-11-2026/mirassol-atletico-mg.ghtml',
      broadcast: { id: 'PRE_DIA', label: 'fique por dentro' },
    },
    jogo_ja_comecou: false,
    ...overrides,
  };
}

const standingsJson = JSON.stringify({
  classificacao: [
    {
      ordem: 2,
      pontos: 73,
      nome_popular: 'Palmeiras',
      sigla: 'PAL',
      vitorias: 21,
      escudo: 'https://s.sde.globo.com/palmeiras.svg',
      equipe_id: 275,
      jogos: 34,
      derrotas: 3,
      gols_pro: 62,
      gols_contra: 23,
      empates: 10,
    },
    {
      ordem: 1,
      pontos: 76,
      nome_popular: 'Flamengo',
      sigla: 'FLA',
      vitorias: 23,
      escudo: 'https://s.sde.globo.com/flamengo.svg',
      equipe_id: 262,
      jogos: 34,
      derrotas: 4,
      gols_pro: 71,
      gols_contra: 29,
      empates: 7,
    },
  ],
});

describe('parseGe', () => {
  it('reads the table ids and rounds from the championship page', () => {
    expect(parseTablePage(tablePage)).toEqual({
      tableId: 'd1a37fa4-e948-43a6-ba53-ab24ab3a45b1',
      phaseSlug: 'fase-unica-campeonato-brasileiro-2026',
      phaseType: 'Pontos Corridos',
      editionName: 'Campeonato Brasileiro 2026',
      currentRound: 35,
      lastRound: 38,
    });
  });

  it('refuses a phase that is not round-robin, as the Série B playoff', () => {
    const playoff = tablePage.replace(
      '"slug":"fase-unica-campeonato-brasileiro-2026","tipo":{"descricao":"Pontos Corridos"}',
      '"slug":"playoff-de-acesso-2026","tipo":{"descricao":"Mata Mata","tipo_id":"2"}',
    );
    expect(() => parseTablePage(playoff)).toThrow(
      'ge phase "Mata Mata" (playoff-de-acesso-2026) is not round-robin',
    );
  });

  it('keeps reading a league phase once ge moves on to the knockouts', () => {
    const ucl = (current: 'liga' | 'playoffs') => `
      <script>
        const contentResource = { tUUID: "18a2ea40-9c94-4098-a183-ca69f79c5548" }
        const fase = ${
          current === 'liga'
            ? '{"slug":"primeira-fase-liga-dos-campeoes-2026-2027","tipo":{"descricao":"Pontos Corridos"}}'
            : '{"slug":"playoffs-oitavas-liga-dos-campeoes-2026-2027","tipo":{"descricao":"Mata Mata"}}'
        };
        const x = {"edicao":{"nome":"Liga dos Campeões 2026/2027"},"rodada":{"atual":${current === 'liga' ? 6 : 1},"ultima":${current === 'liga' ? 8 : 2}},
          "fases_navegacao":[{"atual":${current === 'liga'},"nome":"Primeira fase","slug":"primeira-fase-liga-dos-campeoes-2026-2027"},
            {"atual":${current !== 'liga'},"nome":"Playoffs de Oitavas de Final","slug":"playoffs-oitavas-liga-dos-campeoes-2026-2027"}]};
      </script>`;
    const phase = { slugStart: 'primeira-fase', rounds: 8 };
    expect(parseTablePage(ucl('liga'), phase)).toMatchObject({
      phaseSlug: 'primeira-fase-liga-dos-campeoes-2026-2027',
      currentRound: 6,
      lastRound: 8,
    });
    // February: ge shows the playoffs, the league phase is still read.
    expect(parseTablePage(ucl('playoffs'), phase)).toMatchObject({
      phaseSlug: 'primeira-fase-liga-dos-campeoes-2026-2027',
      phaseType: 'pontos corridos',
      currentRound: 8,
      lastRound: 8,
    });
    // Without it, the knockouts are refused as before.
    expect(() => parseTablePage(ucl('playoffs'))).toThrow(/not round-robin/);
    expect(() =>
      parseTablePage(ucl('liga'), { slugStart: 'fase-de-grupos', rounds: 6 }),
    ).toThrow(/no phase "fase-de-grupos…"/);
  });

  it('refuses a page without the table ids', () => {
    expect(() => parseTablePage('<html></html>')).toThrow(/table ids/);
  });

  it('gives Brasília times their offset', () => {
    expect(toInstant('2026-11-14T18:30')).toBe('2026-11-14T18:30:00-03:00');
    expect(toInstant('a definir')).toBeNull();
  });

  it('parses a scheduled match with its page link', () => {
    const { matches, teams } = parseRound(
      JSON.stringify([rawMatch()]),
      35,
      'serie-a',
      NOW,
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]!.match).toEqual({
      id: '346365',
      competition: 'serie-a',
      startsAt: '2026-11-14T18:30:00-03:00',
      round: 35,
      roundLabel: '35ª rodada',
      homeTeamId: '2305',
      awayTeamId: '282',
      status: 'scheduled',
      homeScore: null,
      awayScore: null,
      setScores: [],
      channels: [],
      venue: 'Maião',
      city: null,
    });
    expect(matches[0]!.pageUrl).toContain('mirassol-atletico-mg');
    expect(teams.map((team) => team.code)).toEqual(['MIR', 'CAM']);
  });

  it('marks finished and live matches with their score', () => {
    const finished = rawMatch({
      data_realizacao: '2026-11-06T20:00',
      placar_oficial_mandante: 0,
      placar_oficial_visitante: 3,
      transmissao: { url: null, broadcast: { id: 'ENCERRADA' } },
      jogo_ja_comecou: true,
    });
    const live = rawMatch({
      id: 2,
      data_realizacao: '2026-11-12T19:00',
      placar_oficial_mandante: 1,
      placar_oficial_visitante: 1,
      transmissao: null,
      jogo_ja_comecou: true,
    });
    const longOver = rawMatch({
      id: 3,
      data_realizacao: '2026-11-11T19:00',
      placar_oficial_mandante: 2,
      placar_oficial_visitante: 0,
      transmissao: null,
      jogo_ja_comecou: true,
    });
    const { matches } = parseRound(
      JSON.stringify([finished, live, longOver]),
      34,
      'serie-a',
      NOW,
    );
    expect(matches.map(({ match }) => [match.status, match.homeScore])).toEqual(
      [
        ['finished', 0],
        ['live', 1],
        ['finished', 2],
      ],
    );
  });

  it('skips a match without a date or a team', () => {
    const noDate = rawMatch({ data_realizacao: null });
    const noTeam = rawMatch({ id: 2, equipes: { mandante: null } });
    expect(
      parseRound(JSON.stringify([noDate, noTeam]), 1, 'serie-a', NOW).matches,
    ).toEqual([]);
  });

  it('orders the standings and keeps the goals', () => {
    const { teams, standings } = parseStandings(standingsJson);
    expect(teams.map((team) => team.name)).toEqual(['Palmeiras', 'Flamengo']);
    expect(teams[1]).toEqual({
      id: '262',
      name: 'Flamengo',
      code: 'FLA',
      badgeUrl: 'https://s.sde.globo.com/flamengo.svg',
    });
    expect(standings[0]).toEqual({
      teamId: '262',
      position: 1,
      points: 76,
      matches: 34,
      wins: 23,
      draws: 7,
      losses: 4,
      scoredFor: 71,
      scoredAgainst: 29,
    });
  });

  it('keeps only the broadcasters of a match page', () => {
    const page = `window.trv2 = { transmission: {"id":1,"liveWatchSources":[
      {"__typename":"EventsLiveWatchSource","name":"Premiere","url":"https:\\/\\/premiere.globo.com\\/"},
      {"__typename":"EventsLiveWatchSource","name":"globoplay","description":"Plano Premium"},
      {"__typename":"EventsLiveWatchSource","name":"Cartola","description":"Seja PRO"},
      {"__typename":"EventsLiveWatchSource","name":"Prime V\\u00eddeo"},
      {"__typename":"EventsLiveWatchSource","name":"Premiere"}
    ],"location":{}} }`;
    expect(parseChannels(page)).toEqual([
      'Premiere',
      'Globoplay',
      'Prime Video',
    ]);
  });

  it('has no channels for a page without the list', () => {
    expect(parseChannels('<html>sem transmissão</html>')).toEqual([]);
  });
});

/** A post of the ge live feed, trimmed to what the parser reads. */
function play(
  id: string,
  kind: string,
  teamId: number,
  player: string,
  period: string,
  moment: string,
) {
  return {
    body: { blocks: [{ text: 'texto do lance que não é copiado' }] },
    details: {
      athlete: { popularName: player, name: `${player} Nome Completo` },
      kind,
      team: { abbreviation: 'XXX', id: teamId },
    },
    id,
    isPinned: false,
    moment,
    period: { abbreviation: period, id: 'X', label: 'x' },
    playType: { id: 'GOAL', label: 'Gol' },
  };
}

function feedPage(plays: object[]) {
  return `<script>window.x = { plays: Array.from(${JSON.stringify(plays)}), other: 1 };</script>`;
}

describe('parseEvents', () => {
  const page = feedPage([
    play('c', 'RED', 293, 'Zagueiro', '2T', '48:16'),
    play('a', 'REGULAR_GOAL', 293, 'Vargas', '1T', '10:05'),
    play('b', 'OWN_GOAL', 262, 'Léo', '2T', '03:15'),
    play('a', 'REGULAR_GOAL', 293, 'Vargas', '1T', '10:05'),
    play('d', 'YELLOW', 262, 'Pulgar', '1T', '20:00'),
    play('e', 'MAIN', 262, 'Ninguém', '1T', '00:00'),
  ]);

  it('keeps goals, own goals and red cards in match order', () => {
    expect(parseEvents(page, '262', '293')).toEqual([
      {
        type: 'goal',
        side: 'away',
        player: 'Vargas',
        period: '1T',
        minute: 11,
      },
      // Filed under Léo's team (home): it counts for the away side.
      {
        type: 'own-goal',
        side: 'away',
        player: 'Léo',
        period: '2T',
        minute: 4,
      },
      {
        type: 'red-card',
        side: 'away',
        player: 'Zagueiro',
        period: '2T',
        minute: 49,
      },
    ]);
  });

  it('copies only the whitelisted fields', () => {
    const [event] = parseEvents(page, '262', '293') ?? [];
    expect(Object.keys(event!).sort()).toEqual([
      'minute',
      'period',
      'player',
      'side',
      'type',
    ]);
  });

  it('is null for a page without a feed', () => {
    expect(parseEvents('<html>sem lances</html>', '262', '293')).toBeNull();
  });

  it('checks the goals against the final score', () => {
    const events = parseEvents(page, '262', '293') ?? [];
    expect(eventsMatchScore(events, 0, 2)).toBe(true);
    expect(eventsMatchScore(events, 1, 1)).toBe(false);
  });
});

describe('seasonLabel', () => {
  const now = Date.parse('2026-12-22T12:00:00-03:00');

  it('writes the season as fans do', () => {
    expect(seasonLabel('Campeonato Brasileiro 2027', now)).toBe('2027');
    expect(seasonLabel('Campeonato Espanhol 2026/27', now)).toBe('2026/27');
    expect(seasonLabel('Liga dos Campeões 2026/2027', now)).toBe('2026/27');
    expect(seasonLabel('Campeonato Inglês 2026-2027', now)).toBe('2026/27');
  });

  it('falls back to the current year without one', () => {
    expect(seasonLabel('', now)).toBe('2026');
  });
});
