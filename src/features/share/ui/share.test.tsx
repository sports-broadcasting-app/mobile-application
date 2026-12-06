import { Share } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@/test/utils';
import { APP_SHARE_MESSAGE } from '../lib/shareText';
import { ShareAppRow } from './ShareAppRow';
import { ShareButton } from './ShareButton';

describe('sharing', () => {
  let share: jest.SpyInstance;

  beforeEach(() => {
    share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  });

  afterEach(() => share.mockRestore());

  it('shares the app from its Configurações line', async () => {
    render(<ShareAppRow />);
    fireEvent.press(screen.getByTestId('share-app'));
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({ message: APP_SHARE_MESSAGE }),
    );
  });

  it('builds the message when the header button is tapped', async () => {
    const message = jest.fn(() => 'Flamengo x Palmeiras');
    render(
      <ShareButton
        message={message}
        accessibilityLabel="Compartilhar o jogo"
        testID="share-match"
      />,
    );
    expect(message).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Compartilhar o jogo'));
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({ message: 'Flamengo x Palmeiras' }),
    );
  });

  it('ignores a share sheet that fails', async () => {
    share.mockRejectedValue(new Error('dismissed'));
    render(<ShareAppRow />);
    fireEvent.press(screen.getByTestId('share-app'));
    await waitFor(() => expect(share).toHaveBeenCalled());
  });
});
