import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseJson } from '@/shared/lib/json';
import { toWidgetPayload, type WidgetPayload } from '../lib/widgetPayload';

/** Where the Android widgets find the payload the app last wrote. */
export const WIDGET_PAYLOAD_KEY = '@widget_payload';

export async function readWidgetPayload(): Promise<WidgetPayload | null> {
  try {
    const stored = await AsyncStorage.getItem(WIDGET_PAYLOAD_KEY);
    return stored ? toWidgetPayload(parseJson(stored)) : null;
  } catch {
    return null;
  }
}
