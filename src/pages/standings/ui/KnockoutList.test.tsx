import { fireEvent, render, screen } from '@/test/utils';
import { KnockoutList } from './KnockoutList';
import { buildCupCompetition } from '@/test/fixtures';
import type { CompetitionPhase, Match } from '@/shared/api/snapshot';

const cup = buildCupCompetition();
const teamsById = new Map(cup.teams.map((team) => [team.id, team]));

function renderPhase(phase: CompetitionPhase, matches: Match[] = cup.matches) {
  const onOpenMatch = jest.fn();
  render(
    <KnockoutList
      phase={phase}
      matchesById={new Map(matches.map((match) => [match.id, match]))}
      teamsById={teamsById}
      isFavorite={(id) => id === '266'}
      onOpenMatch={onOpenMatch}
    />,
  );
  return onOpenMatch;
}

describe('KnockoutList', () => {
  const final = cup.phases![1]!;

  it('shows a single game, its penalties and who went through', () => {
    const matches: Match[] = [
      {
        ...cup.matches[1]!,
        homeScore: 1,
        awayScore: 1,
        penalties: { home: 3, away: 4 },
      },
    ];
    const onOpenMatch = renderPhase(
      {
        ...final,
        legs: 1,
        ties: [{ ...final.ties![0]!, matchIds: ['901'], winnerTeamId: '266' }],
      },
      matches,
    );
    const tie = screen.getByTestId('tie-open-f1');
    expect(tie).toHaveTextContent(/Flamengo\s*\(3\)\s*1/);
    expect(tie).toHaveTextContent(/Fluminense\s*\(4\)\s*1/);
    expect(tie).not.toHaveTextContent(/TOTAL/);
    expect(
      screen.getByLabelText(
        'Flamengo 1 (3 nos pênaltis) x Fluminense 1 (4 nos pênaltis), Fluminense passou',
      ),
    ).toBeTruthy();
    fireEvent.press(tie);
    expect(onOpenMatch).toHaveBeenCalledWith('901');
  });

  it('shows the live leg with its badge', () => {
    renderPhase(final, [
      cup.matches[1]!,
      { ...cup.matches[2]!, status: 'live', homeScore: 0, awayScore: 0 },
    ]);
    expect(screen.getByText('AO VIVO')).toBeTruthy();
    expect(screen.getByTestId('tie-open-f1')).toHaveTextContent(/Volta/);
  });

  it('says when no tie of the phase is known', () => {
    const draw = { teamId: null, label: 'Sorteio' };
    renderPhase({
      ...final,
      ties: [{ ...final.ties![1]!, home: draw, away: draw }],
    });
    expect(screen.getByTestId('ties-empty')).toBeTruthy();
  });
});
