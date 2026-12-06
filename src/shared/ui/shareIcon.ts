import { Platform } from 'react-native';
import type { IconName } from './icons';

/** The share glyph each system uses: a box with an arrow on iOS, dots on Android. */
export const SHARE_ICON: IconName =
  Platform.OS === 'ios' ? 'export-variant' : 'share-variant';
