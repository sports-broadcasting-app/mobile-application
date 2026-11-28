import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { HOME_VIEW_KEY, useHomeView } from './useHomeView';

describe('useHomeView', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts in cards', () => {
    const { result } = renderHook(() => useHomeView());
    expect(result.current[0]).toBe('cards');
  });

  it('comes back to the view chosen before', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('agenda');
    const { result } = renderHook(() => useHomeView());
    await waitFor(() => expect(result.current[0]).toBe('agenda'));
  });

  it('ignores anything else stored and saves the new choice', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('grid');
    const { result } = renderHook(() => useHomeView());
    await act(async () => {});
    expect(result.current[0]).toBe('cards');
    act(() => result.current[1]('agenda'));
    expect(result.current[0]).toBe('agenda');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(HOME_VIEW_KEY, 'agenda');
  });
});
