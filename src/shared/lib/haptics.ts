import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * A light tap under the finger, for choices (a chip, a channel). Never
 * fails: devices without a motor, the web and a refused call do nothing.
 */
export function tapFeedback(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** A firmer "done", for something saved: a team made favorite. */
export function successFeedback(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
    () => {},
  );
}
