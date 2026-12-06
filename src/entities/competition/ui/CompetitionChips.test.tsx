import { useState } from 'react';
import { fireEvent, render, screen } from '@/test/utils';
import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import type { CompetitionFilter } from '../model/CompetitionContext';
import { CompetitionChips } from './CompetitionChips';

const BY_SPORT: Partial<Record<Sport, CompetitionSlug[]>> = {
  futebol: ['serie-a'],
  volei: ['masculina', 'feminina'],
};
const competitionsOf = (sport: Sport) => BY_SPORT[sport] ?? [];

/** A screen holding the value, as the Home and the Standings do. */
function Screen({
  initial,
  allowAll,
  onChange,
}: {
  initial: CompetitionFilter;
  allowAll?: boolean;
  onChange: (value: CompetitionFilter) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <CompetitionChips
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
      allowAll={allowAll ?? false}
      sports={['futebol', 'volei']}
      competitionsOf={competitionsOf}
    />
  );
}

describe('CompetitionChips', () => {
  it('opens a sport and reports only real changes (Standings)', () => {
    const onChange = jest.fn();
    render(<Screen initial="serie-a" onChange={onChange} />);
    expect(screen.queryByText('Todos')).toBeNull();
    fireEvent.press(screen.getByText('Vôlei'));
    expect(onChange).toHaveBeenLastCalledWith('masculina');
    fireEvent.press(screen.getByText('Superliga F'));
    expect(onChange).toHaveBeenLastCalledWith('feminina');
    // Back: the sports again, the competition kept.
    fireEvent.press(screen.getByTestId('chips-back'));
    expect(screen.getByText('Brasileirão')).toBeTruthy();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('filters by sport with a "Todos" chip (Home)', () => {
    const onChange = jest.fn();
    render(<Screen initial="todos" allowAll onChange={onChange} />);
    fireEvent.press(screen.getByText('Vôlei'));
    expect(onChange).toHaveBeenLastCalledWith('volei');
    expect(screen.getByText('Superliga M')).toBeTruthy();
    // The competition again: back to its sport, both Superligas in view.
    fireEvent.press(screen.getByText('Superliga F'));
    expect(onChange).toHaveBeenLastCalledWith('feminina');
    fireEvent.press(screen.getByText('Superliga F'));
    expect(onChange).toHaveBeenLastCalledWith('volei');
    expect(screen.getByText('Superliga M')).toBeTruthy();
    fireEvent.press(screen.getByTestId('chips-back'));
    expect(onChange).toHaveBeenLastCalledWith('todos');
    // A sport of one competition, tapped again: everything.
    fireEvent.press(screen.getByText('Brasileirão'));
    expect(onChange).toHaveBeenLastCalledWith('serie-a');
    fireEvent.press(screen.getByText('Brasileirão'));
    expect(onChange).toHaveBeenLastCalledWith('todos');
  });
});
