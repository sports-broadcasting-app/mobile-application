import * as Haptics from 'expo-haptics';
import { fireEvent, render, screen } from '@/test/utils';
import { FavoriteStar } from './FavoriteStar';

describe('FavoriteStar', () => {
  beforeEach(() => jest.clearAllMocks());

  it('picks the team with a firm haptic', () => {
    const onChange = jest.fn();
    render(
      <FavoriteStar
        active={false}
        onChange={onChange}
        teamName="Flamengo"
        testID="star"
      />,
    );
    const star = screen.getByRole('switch', { name: 'Flamengo é o seu time' });
    expect(star).not.toBeChecked();
    fireEvent.press(star);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(Haptics.notificationAsync).toHaveBeenCalled();
  });

  it('unpicks it with a light tap', () => {
    const onChange = jest.fn();
    render(<FavoriteStar active onChange={onChange} teamName="Flamengo" />);
    const star = screen.getByRole('switch');
    expect(star).toBeChecked();
    fireEvent.press(star);
    expect(onChange).toHaveBeenCalledWith(false);
    expect(Haptics.impactAsync).toHaveBeenCalled();
  });
});
