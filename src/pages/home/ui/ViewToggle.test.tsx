import { fireEvent, render, screen } from '@/test/utils';
import { ViewToggle } from './ViewToggle';

describe('ViewToggle', () => {
  it('says which view is chosen', () => {
    render(<ViewToggle value="cards" onChange={jest.fn()} />);
    expect(
      screen.getByRole('button', { name: 'Ver em cards', selected: true }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Ver em agenda', selected: false }),
    ).toBeTruthy();
  });

  it('switches to the other view, and ignores a tap on the chosen one', () => {
    const onChange = jest.fn();
    render(<ViewToggle value="cards" onChange={onChange} />);
    fireEvent.press(screen.getByTestId('view-cards'));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('view-agenda'));
    expect(onChange).toHaveBeenCalledWith('agenda');
  });

  it('slides a lens under the chosen side', () => {
    render(<ViewToggle value="agenda" onChange={jest.fn()} />);
    expect(screen.getByTestId('view-toggle-lens')).toBeTruthy();
  });
});
