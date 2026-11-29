import { fireEvent, render, screen } from '@/test/utils';
import type { Ranking } from '@/shared/api/snapshot';
import { describeRankingRow, RankingsList } from './RankingsList';

const drivers: Ranking = {
  id: 'pilotos',
  title: 'Pilotos',
  rows: [
    {
      position: 1,
      name: 'Lando Norris',
      team: 'McLaren',
      points: 408,
      wins: 7,
    },
    {
      position: 2,
      name: 'Oscar Piastri',
      team: 'McLaren',
      points: 392,
      wins: 7,
    },
  ],
};
const teams: Ranking = {
  id: 'equipes',
  title: 'Equipes',
  rows: [{ position: 1, name: 'McLaren', team: null, points: 800 }],
};

describe('RankingsList', () => {
  it('shows the first table, the driver’s team under the name', () => {
    render(<RankingsList rankings={[drivers, teams]} />);
    expect(screen.getByText('Lando Norris')).toBeTruthy();
    expect(screen.getAllByText('McLaren')).toHaveLength(2);
    expect(screen.getByText('408')).toBeTruthy();
    expect(screen.getByText('V')).toBeTruthy();
  });

  it('switches table with the chips', () => {
    render(<RankingsList rankings={[drivers, teams]} />);
    fireEvent.press(screen.getByText('Equipes'));
    expect(screen.queryByText('Lando Norris')).toBeNull();
    expect(screen.getByText('800')).toBeTruthy();
    // No wins in this table: no wins column.
    expect(screen.queryByText('V')).toBeNull();
  });

  it('has no chips for a single table, and explains the columns', () => {
    render(<RankingsList rankings={[drivers]} />);
    expect(screen.queryByText('Pilotos')).toBeNull();
    fireEvent.press(screen.getByTestId('rankings-header'));
    expect(screen.getByTestId('rankings-legend')).toHaveTextContent(
      'V vitórias · PTS pontos',
    );
  });

  it('says so before the season starts', () => {
    render(<RankingsList rankings={[{ ...drivers, rows: [] }]} />);
    expect(screen.getByTestId('rankings-empty')).toBeTruthy();
  });

  it('reads each row in full to screen readers', () => {
    expect(describeRankingRow(drivers.rows[0]!)).toBe(
      '1º, Lando Norris, McLaren, 408 pontos, 7 vitórias',
    );
    expect(describeRankingRow(teams.rows[0]!)).toBe('1º, McLaren, 800 pontos');
  });

  it('says when the source last updated the table', () => {
    render(
      <RankingsList
        rankings={[{ ...drivers, updatedAt: '2026-11-22T06:06:01.595Z' }]}
      />,
    );
    expect(screen.getByTestId('rankings-updated')).toHaveTextContent(
      'Atualizada pelo ge em 22/11',
    );
  });
});
