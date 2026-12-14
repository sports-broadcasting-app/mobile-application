import { render, screen } from '@/test/utils';
import { LiveBadge } from './LiveBadge';

describe('LiveBadge', () => {
  it('says the game is live', () => {
    render(<LiveBadge testID="live" />);
    expect(screen.getByText('AO VIVO')).toBeTruthy();
    expect(screen.getByTestId('live')).toBeTruthy();
  });
});
