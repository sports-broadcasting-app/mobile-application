import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import type { WidgetPayload } from '../lib/widgetPayload';
import { renderWidget, WIDGET_TEAM, WIDGET_TODAY } from '../ui/AndroidWidgets';
import { WIDGET_PAYLOAD_KEY } from './widgetStorage';

/**
 * Keeps the payload for the widgets' own updates (widgetTaskHandler) and
 * redraws every placed widget now.
 */
export async function writeWidgets(payload: WidgetPayload): Promise<void> {
  await AsyncStorage.setItem(WIDGET_PAYLOAD_KEY, JSON.stringify(payload));
  const now = Date.now();
  for (const widgetName of [WIDGET_TODAY, WIDGET_TEAM]) {
    await requestWidgetUpdate({
      widgetName,
      renderWidget: (info) =>
        renderWidget(widgetName, payload, now, info.height),
    });
  }
}
